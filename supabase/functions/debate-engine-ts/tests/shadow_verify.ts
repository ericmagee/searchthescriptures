import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { SCHEMA_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  return fallback;
}

const RUN_DIR = path.resolve(ROOT, getArg('--run-dir', 'scratch/run_44109'));
const DEFAULT_WF = fs.existsSync(path.join(ROOT, 'live_snapshots/wf_main_rev19_readback.json'))
  ? 'live_snapshots/wf_main_rev19_readback.json'
  : 'live_snapshots/wf_main_rev18_readback.json';
const WF_ARG = process.argv.includes('--wf')
  ? getArg('--wf', DEFAULT_WF)
  : getArg('--rev18', DEFAULT_WF);
const LIVE_WF_PATH = path.resolve(ROOT, WF_ARG);
const AUTH_TOKEN = 'shadow-verify-token';

async function callEdge(handler: string, input: Record<string, unknown>): Promise<{
  status: number;
  outputSha: string | null;
  body: Record<string, unknown>;
}> {
  const res = await handleRequest(
    new Request(`https://edge.local/debate-engine-ts/v1/execute/${handler}`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${AUTH_TOKEN}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ schema_version: SCHEMA_VERSION, input }),
    }),
    { authToken: AUTH_TOKEN, engineSha: 'rev18-shadow' },
  );
  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, outputSha: res.headers.get('x-output-sha256'), body };
}

function buildUncrossedRounds(d: Record<string, unknown>): Record<string, string> {
  // Operational Doc §27 uncrossed column mapping:
  // CR1..CR4 = DEFENDER rounds; DR1..DR4 = CHALLENGER rounds.
  return {
    CR1: String(d.claude_r1 || ''),
    CR2: String(d.claude_r2 || ''),
    CR3: String(d.engine_r3 || ''),
    CR4: String(d.defender_r4 || ''),
    DR1: String(d.engine_r1 || ''),
    DR2: String(d.engine_r2 || ''),
    DR3: String(d.challenger_r3 || ''),
    DR4: String(d.challenger_r4 || ''),
  };
}

function loadLiveWorkflowHelpers(wfPath: string): {
  B7: { scan: (t: string, r: Record<string, string>) => Array<{ sd: string; n: number; refs: string[]; verses: string; entry: string }> };
  krulText: (raw: string) => { T: string; J: Record<string, unknown> | null };
  gateForcedSegs2024: (arr: string[]) => string[];
  eclGround: (l: string) => string;
} | null {
  if (!fs.existsSync(wfPath)) return null;
  const C = require(path.join(ROOT, 'tools/libcore.js'));
  const wf = C.loadWorkflow(fs.readFileSync(wfPath, 'utf8')).wf;
  const parts = C.splitLib(wf.nodes.find((n: { name: string }) => n.name === 'Shared Library').parameters.jsCode);
  const makeSb = () => {
    const stub = () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] });
    return vm.createContext({
      console,
      Buffer,
      URL,
      Date,
      Math,
      JSON,
      Set,
      Map,
      RegExp,
      Array,
      Object,
      String,
      Number,
      Boolean,
      Error,
      parseInt,
      parseFloat,
      isNaN,
      isFinite,
      $input: { first: () => ({ json: {} }), all: () => [] },
      $: stub,
      $execution: { id: 'shadow' },
      __out: null,
    });
  };

  // Load B7, gateForcedSegs2024, ECL.ground from Gate Record
  const gateSrc = C.rebuild(parts.lines, parts.map['Gate Record']);
  const idx = gateSrc.indexOf('const PASS=dlu523RR(');
  const tailAt = gateSrc.lastIndexOf('\nfunction __af330');
  const wnAt = tailAt >= 0 ? tailAt : gateSrc.lastIndexOf('\nfunction wnOff390');
  const head = idx > 0 ? gateSrc.slice(0, idx) : gateSrc;
  const tail = idx > 0 && wnAt > idx ? gateSrc.slice(wnAt) : '';
  const gateCtx = makeSb();
  vm.runInContext(`${head}\n${tail}\n;__out = { B7, gateForcedSegs2024, eclGround: ECL.ground };`, gateCtx);

  // Load krulText (G2) from Panel Payloads so A2 verifies unwrap parity independently
  const ppSrc = C.rebuild(parts.lines, parts.map['Panel Payloads']);
  const ppIdx = ppSrc.indexOf('P.judges.forEach(');
  const ppCtx = makeSb();
  vm.runInContext(`${ppIdx > 0 ? ppSrc.slice(0, ppIdx) : ppSrc}\n;__out = { krulText };`, ppCtx);

  return {
    ...gateCtx.__out,
    krulText: ppCtx.__out.krulText,
  };
}

interface StageReport {
  passed: number;
  failed: number;
  details: string[];
}

const stages: Record<string, StageReport> = {
  parse_judgment: { passed: 0, failed: 0, details: [] },
  score_panel: { passed: 0, failed: 0, details: [] },
  cure_and_b7: { passed: 0, failed: 0, details: [] },
  sendback: { passed: 0, failed: 0, details: [] },
  gate: { passed: 0, failed: 0, details: [] },
};

function record(stage: keyof typeof stages, ok: boolean, msg: string): void {
  if (ok) {
    stages[stage].passed++;
    stages[stage].details.push(`[PASS] ${msg}`);
  } else {
    stages[stage].failed++;
    stages[stage].details.push(`[FAIL] ${msg}`);
    console.error(`[FAIL][${stage}] ${msg}`);
  }
}

const debateRow = JSON.parse(fs.readFileSync(path.join(RUN_DIR, 'debate_row.json'), 'utf8')) as Record<string, unknown>;
const judgments = JSON.parse(fs.readFileSync(path.join(RUN_DIR, 'judgments.json'), 'utf8')) as Array<Record<string, unknown>>;
const enforcerLogPath = path.join(RUN_DIR, 'enforcer_log.json');
const enforcerLog = fs.existsSync(enforcerLogPath)
  ? (JSON.parse(fs.readFileSync(enforcerLogPath, 'utf8')) as Array<Record<string, unknown>>)
  : [];

const rounds = buildUncrossedRounds(debateRow);
const runToken = String(debateRow.run_token || debateRow.id || path.basename(RUN_DIR));
const liveWf = loadLiveWorkflowHelpers(LIVE_WF_PATH);

console.log(`=== DEBATE-ENGINE-TS PHASE 3 SHADOW/DUAL-VERIFY RUNNER ===`);
console.log(`Run Dir: ${RUN_DIR} (run_token=${runToken}, judgments=${judgments.length}, enforcer_rows=${enforcerLog.length})`);
console.log(`Live Workflow Reference: ${liveWf ? LIVE_WF_PATH : 'NOT FOUND (skipping VM comparison)'}`);

// 1. Stage A: parse-judgment HTTP parity across ALL stored judgments
for (const j of judgments) {
  const seat = String(j.judge_seat || 'unknown');
  const raw = String(j.verdict_raw || '');
  const res = await callEdge('parse-judgment', { seat, raw_payload: raw, rounds });
  const data = res.body.data as {
    mode: string;
    valid: boolean;
    summary: {
      verdict_tag: string | null;
      engine_result_word: string | null;
      defense_standing: string | null;
      challenge_standing: string | null;
      conceded_links: number | null;
      challenger_conceded_links: number | null;
      answer_check_count: number;
      collision_count: number;
    };
  };
  const v61Matches = [...raw.matchAll(/\[AUDIT v61:[^\]]*?\bWORD:\s*(DEFENDER WINS|CHALLENGER WINS|HELD|BROKEN|TIE|UNDERDETERMINED)\b/gi)];
  const expectedV61 = v61Matches.length ? v61Matches[v61Matches.length - 1][1].toUpperCase() : null;

  const ok =
    res.status === 200
    && Boolean(res.outputSha)
    && data.valid
    && data.summary.verdict_tag === j.verdict_tag
    && data.summary.defense_standing === j.defense_standing
    && data.summary.challenge_standing === j.challenge_standing
    && data.summary.conceded_links === j.conceded_links
    && data.summary.challenger_conceded_links === j.challenger_conceded_links
    && (expectedV61 ? data.summary.engine_result_word === expectedV61 : true)
    && data.summary.answer_check_count > 0
    && data.summary.collision_count > 0;
  record(
    'parse_judgment',
    ok,
    `${seat}: vt=${data.summary.verdict_tag} v61=${data.summary.engine_result_word} def=${data.summary.defense_standing} chal=${data.summary.challenge_standing} cl=${data.summary.conceded_links}/${data.summary.challenger_conceded_links} ac=${data.summary.answer_check_count} col=${data.summary.collision_count}`,
  );
}

// 2. Stage B: score-panel HTTP parity against stored debate_row outcome
{
  const panelInput = judgments.map(j => ({
    seat: String(j.judge_seat || ''),
    framework_verdict: String(j.verdict_tag || ''),
    defense_standing: String(j.defense_standing || ''),
    challenge_standing: String(j.challenge_standing || ''),
    conceded_links: Number(j.conceded_links ?? 0),
    challenger_conceded_links: Number(j.challenger_conceded_links ?? 0),
    removed: false,
  }));
  const res = await callEdge('score-panel', { run_token: runToken, judgments: panelInput });
  const data = res.body.data as {
    outcome: string;
    panel_verdict: string;
    seated_count: number;
  };
  const expectedVerdict = String(debateRow.framework_verdict || '').toUpperCase();
  const ok =
    res.status === 200
    && Boolean(res.outputSha)
    && data.seated_count === judgments.length
    && (!expectedVerdict || data.panel_verdict === expectedVerdict);
  record(
    'score_panel',
    ok,
    `outcome=${data.outcome}, panel_verdict=${data.panel_verdict} (stored=${expectedVerdict || 'n/a'}), seated=${data.seated_count}`,
  );
}

// 3. Stage C: cure-unwrap (G2) + b7_scan (OBJ-18D/F7) parity vs live Rev 18 Shared Library
{
  const allVerdicts: Array<{ label: string; raw: string }> = judgments.map(j => ({
    label: `${String(j.judge_seat)} (judgments)`,
    raw: String(j.verdict_raw || ''),
  }));
  const drvRemoved = Array.isArray(debateRow.drv_removed)
    ? (debateRow.drv_removed as Array<Record<string, unknown>>)
    : [];
  for (const r of drvRemoved) {
    if (typeof r.verdict_raw === 'string' && r.verdict_raw.trim()) {
      allVerdicts.push({ label: `${String(r.seat || r.judge_seat || 'removed')} (drv_removed)`, raw: r.verdict_raw });
    }
  }

  for (const v of allVerdicts) {
    const krulRes = await callEdge('cure-unwrap', { operation: 'krul', raw_text: v.raw });
    const krulData = krulRes.body.data as { T: string; J: Record<string, unknown> | null };
    const b7Res = await callEdge('cure-unwrap', { operation: 'b7_scan', raw_text: v.raw, rounds });
    const b7Hits = (b7Res.body.data as { hits: Array<{ sd: string; n: number; refs: string[]; entry: string }> }).hits;

    let liveMatch = true;
    let krulExact = true;
    let liveCount = b7Hits.length;
    if (liveWf) {
      // Advisory A2: unwrap independently via live krulText(v.raw).T and assert exact unwrap parity before B7.scan.
      const liveT = liveWf.krulText(v.raw).T;
      krulExact = krulData.T === liveT;
      const liveHits = liveWf.B7.scan(liveT, rounds);
      liveCount = liveHits.length;
      const norm = (arr: Array<{ sd: string; n: number; refs: string[]; entry: string }>) =>
        arr.map(x => `${x.sd}|${x.n}|${[...x.refs].sort().join(',')}|entry=${Boolean(x.entry)}`).sort();
      liveMatch = JSON.stringify(norm(b7Hits)) === JSON.stringify(norm(liveHits));
    }
    record(
      'cure_and_b7',
      krulRes.status === 200 && b7Res.status === 200 && Boolean(krulData.T.trim()) && krulExact && liveMatch,
      `${v.label}: unwrapped=${krulData.T.length}c (krul_exact=${krulExact}), b7_hits=${b7Hits.length} (live=${liveCount}, exact=${liveMatch})`,
    );
  }
}

// 4. Stage D: sendback-apply HTTP parity on stored SEND-BACK rows + Ruling 428
{
  const sbRows = enforcerLog.filter(
    r => typeof r.response_line === 'string' && /SEND-?BACK\s*:?\s*S\d+/i.test(String(r.response_line)),
  );
  const sampleSb = sbRows.slice(0, 25);
  let parsedNonEmpty = 0;
  for (const r of sampleSb) {
    const res = await callEdge('sendback-apply', { operation: 'parse', raw_reply: r.response_line });
    const cnt = (res.body.data as { count: number }).count;
    if (res.status === 200 && cnt > 0) parsedNonEmpty++;
  }
  record(
    'sendback',
    sampleSb.length === 0 || parsedNonEmpty === sampleSb.length,
    `parsed ${parsedNonEmpty}/${sampleSb.length} stored SEND-BACK reply rows cleanly`,
  );

  const r428 = await callEdge('sendback-apply', {
    operation: 'ruling_428',
    item_kind: 'RESULT DIFFERS',
    answer: { ans: 'KEEP' },
  });
  const r428Data = r428.body.data as { handled: boolean; cured: boolean; why: string };
  record(
    'sendback',
    r428.status === 200 && r428Data.handled && r428Data.cured && /ruling 428/i.test(r428Data.why),
    `Ruling 428 RESULT DIFFERS KEEP -> cured=${r428Data.cured}`,
  );
}

// 5. Stage E: gate-evaluate HTTP parity on stored GATE rows + Rev 18 W1-1 & F3 VM parity
{
  const gateRows = enforcerLog.filter(
    r => typeof r.response_line === 'string' && /GATE\s*:?\s*G\d+/i.test(String(r.response_line)),
  );
  const sampleGate = gateRows.slice(0, 25);
  let parsedGate = 0;
  for (const r of sampleGate) {
    const res = await callEdge('gate-evaluate', { operation: 'read', raw_reply: r.response_line });
    const cnt = (res.body.data as { count: number }).count;
    if (res.status === 200 && cnt > 0) parsedGate++;
  }
  record(
    'gate',
    sampleGate.length === 0 || parsedGate === sampleGate.length,
    `parsed ${parsedGate}/${sampleGate.length} stored GATE reply rows cleanly`,
  );

  // If Run 44109 row 62479 (qwen4max G5) is present, verify OBJ-18A K-F parity
  const r479 = enforcerLog.find(r => r.id === 62479);
  if (r479) {
    const rd = await callEdge('gate-evaluate', { operation: 'read', raw_reply: r479.response_line });
    const g5 = (rd.body.data as { parsed: Record<string, Record<string, unknown>> }).parsed.G5;
    const fc = await callEdge('gate-evaluate', {
      operation: 'forced_check',
      forced_item: { kind: 'RULE K-G4', key: 'RULE|K-G4|CHALLENGER|D1 VS C5', lines: [String(r479.flagged_line)] },
      forced_answer: g5,
      rounds,
    });
    const fcData = fc.body.data as { matched: boolean; result: { cured: boolean; line: string } | null };
    record(
      'gate',
      fc.status === 200 && fcData.matched && Boolean(fcData.result?.cured),
      `Row 62479 qwen4max G5 OBJ-18A -> matched=${fcData.matched}, cured=${fcData.result?.cured}`,
    );
  }

  // If Run 44109 row 62493 (grok G13) is present, verify OBJ-18B ECL.ground parity vs live Rev 18
  const r493 = enforcerLog.find(r => r.id === 62493);
  if (r493) {
    const m = String(r493.cure_reason || '').match(/GATE CHANGE TO: ([\s\S]*?) -- John 1:13 says/);
    if (m) {
      const eclRes = await callEdge('gate-evaluate', {
        operation: 'ecl_check',
        line: `FORCED: X -- GROUND: ${m[1]}`,
        kjv_rows: [
          {
            book: 'John',
            chapter: 1,
            verse: 13,
            text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.',
          },
        ],
      });
      const eclData = eclRes.body.data as { ground: string; l1_check: { l1: string } };
      const liveGroundMatch = liveWf ? eclData.ground === liveWf.eclGround(`FORCED: X -- GROUND: ${m[1]}`) : true;
      record(
        'gate',
        eclRes.status === 200 && eclData.l1_check.l1 === 'COUNTED' && liveGroundMatch,
        `Row 62493 grok G13 OBJ-18B -> l1=${eclData.l1_check.l1}, live_wf_ground_exact=${liveGroundMatch}`,
      );
    }
  }
}

const totalPassed = Object.values(stages).reduce((acc, s) => acc + s.passed, 0);
const totalFailed = Object.values(stages).reduce((acc, s) => acc + s.failed, 0);
const parityPct = totalPassed + totalFailed > 0 ? ((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1) : '100.0';

console.log('\n=== SHADOW VERIFY SUMMARY ===');
console.log(
  JSON.stringify(
    {
      run_token: runToken,
      run_dir: RUN_DIR,
      total_passed: totalPassed,
      total_failed: totalFailed,
      parity_pct: Number(parityPct),
      stages: Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, { passed: v.passed, failed: v.failed }])),
    },
    null,
    2,
  ),
);

if (totalFailed > 0) process.exit(1);
