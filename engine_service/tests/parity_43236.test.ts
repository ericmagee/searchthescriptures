import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { canonicalJson } from '../src/contracts.ts';
import { runAssumeCheckBuild } from '../src/handlers/assume_check_build.ts';
import { runEs2Adjudicate, runResendBuild } from '../src/handlers/enforcer_resend.ts';
import { runPanelCheck } from '../src/handlers/panel_check.ts';
import { runRereadBuild, runRereadRecord } from '../src/handlers/reread.ts';
import {
  classifyEansDirection,
  extractAcxItems,
  filterSendBackDisagreements,
  formatSendBackWhy,
  runSendbackExtract,
} from '../src/handlers/sendback_extract.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const AUDIT_DIR = path.join(REPO_ROOT, 'inputs', 'audit_43236');
const RUN_TOKEN = 'ODV1-43236-okyqn8vo';

interface N8nNode {
  name: string;
  parameters?: { jsCode?: string; [key: string]: unknown };
  [key: string]: unknown;
}

interface N8nWorkflow {
  nodes: N8nNode[];
  [key: string]: unknown;
}

interface EnforcerRow43236 {
  id: number;
  seat: string;
  kind: string;
  rule: string;
  item: string | null;
  cure_status: string | null;
  cure_reason: string | null;
  flagged_line: string | null;
  response_line: string | null;
}

function loadWorkflow(relPath: string): N8nWorkflow {
  const raw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8')) as
    | N8nWorkflow
    | { workflow: N8nWorkflow };
  return 'nodes' in raw && Array.isArray(raw.nodes) ? raw : raw.workflow;
}

function nodeCode(wf: N8nWorkflow, name: string): string {
  const n = wf.nodes.find(x => x.name === name);
  if (!n || typeof n.parameters?.jsCode !== 'string') {
    throw new Error(`Workflow missing code node ${name}`);
  }
  return n.parameters.jsCode;
}

function mkDollar(map: Record<string, unknown>, paramsMap: Record<string, Record<string, unknown>> = {}) {
  return (name: string) => {
    const p = paramsMap[name] || {};
    if (!(name in map)) {
      const nx = () => {
        throw new Error(`Node '${name}' hasn't been executed`);
      };
      return { isExecuted: false, first: nx, all: nx, params: p };
    }
    const v = map[name];
    const items = Array.isArray(v) ? v : [v];
    return {
      isExecuted: true,
      first: () => ({ json: items[0] }),
      all: () => items.map(j => ({ json: j })),
      params: p,
    };
  };
}

async function runN8nNode(
  src: string,
  map: Record<string, unknown>,
  inputs: unknown = {},
  paramsMap: Record<string, Record<string, unknown>> = {},
): Promise<Array<{ json: Record<string, unknown> }>> {
  const $ = mkDollar(map, paramsMap);
  const inArr = Array.isArray(inputs) ? inputs : [inputs];
  const $input = {
    first: () => ({ json: inArr[0] }),
    all: () => inArr.map(j => ({ json: j })),
  };
  const fn = new Function('$', '$input', '$execution', `return (async()=>{\n${src}\n})();`);
  return (await fn($, $input, { id: 'parity-43236', customData: { set() {}, get() { return null; } } })) as Array<{
    json: Record<string, unknown>;
  }>;
}

function stripAtField<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(obj)) as Record<string, unknown>;
  delete clone.at;
  if (clone.sub && typeof clone.sub === 'object') delete (clone.sub as Record<string, unknown>).at;
  if (clone.failed_raw && typeof clone.failed_raw === 'object') {
    delete (clone.failed_raw as Record<string, unknown>).at;
  }
  return clone;
}

/**
 * Parses the initial judge JSON object out of inputs/audit_43236/judge_*.md
 * (stops right after balanced top-level JSON object so trailing [AUDIT ...] lines stay separate).
 */
function loadJudgeFile(filename: string): { rawFile: string; verdictObj: Record<string, unknown>; verdictRaw: string } {
  const rawFile = fs.readFileSync(path.join(AUDIT_DIR, filename), 'utf8');
  const start = rawFile.indexOf('{');
  assert.ok(start >= 0, `expected JSON object in ${filename}`);
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < rawFile.length; i++) {
    const ch = rawFile[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === '\\' && inStr) {
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  assert.ok(end > start, `unterminated JSON object in ${filename}`);
  const verdictJsonStr = rawFile.slice(start, end);
  const verdictObj = JSON.parse(verdictJsonStr) as Record<string, unknown>;
  // Stored verdict_raw in audit dossiers contains JSON + appended [AUDIT ...] lines (for Panel Check, JSON content is tested; for __RL, raw text is tested)
  const verdictRaw = rawFile.slice(start);
  return { rawFile, verdictObj, verdictRaw };
}

const WF_MAIN = loadWorkflow('live_snapshots/wf_main_pkgB_readback.json');
const WF_CHILD = loadWorkflow('live_snapshots/wf_child_pkgB_readback.json');
const LIB_RAW = nodeCode(WF_MAIN, 'Shared Library');
const MAIN_PARAMS = { 'Shared Library': { jsCode: LIB_RAW } };

const ENFORCER_ROWS = JSON.parse(
  fs.readFileSync(path.join(AUDIT_DIR, 'enforcer_disagrees_and_sendbacks.json'), 'utf8'),
) as EnforcerRow43236[];

const DRV_REMOVED = JSON.parse(
  fs.readFileSync(path.join(AUDIT_DIR, 'drv_removed.json'), 'utf8'),
) as Array<{ seat: string; api_model?: string; drv_uncured: number; replaced_by?: string; verdict_raw: string }>;

const JUDGE_SOL = loadJudgeFile('judge_sol.md');
const JUDGE_SOL62 = loadJudgeFile('judge_sol62.md');
const JUDGE_CHATGPT = loadJudgeFile('judge_chatgpt.md');
const JUDGE_SONNET = loadJudgeFile('judge_sonnet_removed.md');

// =================================================================================================
// 1. Panel Check parity on real Run 43236 verdicts + qwen4max empty-reply reserve substitution
// =================================================================================================
test('Run 43236 parity [1/7]: panel-check reproduces qwen4max->sonnet reserve substitution & clean pass', async () => {
  const panelCheckSrc = nodeCode(WF_MAIN, 'Panel Check');

  const panelBuildInitial = {
    judges: [
      {
        seat: 'qwen4max',
        api_model: 'qwen/qwen4-max',
        body: { messages: [{ role: 'user', content: 'PREFIX\nDEBATE TRANSCRIPT\n\n=== [CR1] Mt 1:19' }] },
      },
      {
        seat: 'sol',
        api_model: 'openai/gpt-6.1-sol',
        body: { messages: [{ role: 'user', content: 'PREFIX\nDEBATE TRANSCRIPT\n\n=== [CR1] Mt 1:19' }] },
      },
      {
        seat: 'sol62',
        api_model: 'openai/gpt-6.2-sol',
        body: { messages: [{ role: 'user', content: 'PREFIX\nDEBATE TRANSCRIPT\n\n=== [CR1] Mt 1:19' }] },
      },
    ],
  };

  const solReply = { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(JUDGE_SOL.verdictObj) } }] };
  const sol62Reply = { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(JUDGE_SOL62.verdictObj) } }] };
  const chatgptReply = { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(JUDGE_CHATGPT.verdictObj) } }] };
  const qwenEmptyReply = { choices: [{ finish_reason: 'stop', message: { content: '' } }] };

  // A. Observed Run 43236 reserve substitution: qwen4max empty reply -> reserve sonnet seated
  const n8nSub = (
    await runN8nNode(panelCheckSrc, {
      'Init Seats': { run_token: RUN_TOKEN },
      'Panel Build': panelBuildInitial,
      'Resolve Seats': { reserve: { seat: 'sonnet' } },
      'Panel Judge 1 openrouter': qwenEmptyReply,
      'Panel Judge 2 openrouter': solReply,
      'Panel Judge 3 openrouter': sol62Reply,
    })
  ).map(x => x.json);

  const subAt = (n8nSub[0].sub as { at: string }).at;
  const svcSub = runPanelCheck({
    init_seats: { run_token: RUN_TOKEN },
    panel_build: panelBuildInitial,
    resolve_seats: { reserve: { seat: 'sonnet' } },
    slots: [[qwenEmptyReply], [solReply], [sol62Reply]],
    now_iso: subAt,
  });

  assert.equal(canonicalJson(svcSub), canonicalJson(n8nSub));
  assert.equal(svcSub[0].sub?.failed_seat, 'qwen4max');
  assert.equal(svcSub[0].sub?.substitute, 'sonnet');
  assert.equal(svcSub[0].sub?.reason, 'empty reply');
  assert.equal(svcSub[0].sub?.body_chars, 0);
  assert.equal(svcSub[0].sub?.http_status, null);

  // B. Clean 3-seat pass with surviving Run 43236 final counted panel + reserve shape (chatgpt, sol, sol62)
  const panelBuildSurviving = {
    judges: [
      { ...panelBuildInitial.judges[0], seat: 'chatgpt', api_model: 'openai/gpt-6.1-terra' },
      panelBuildInitial.judges[1],
      panelBuildInitial.judges[2],
    ],
  };
  const n8nPass = (
    await runN8nNode(panelCheckSrc, {
      'Init Seats': { run_token: RUN_TOKEN },
      'Panel Build': panelBuildSurviving,
      'Resolve Seats': { reserve: null },
      'Panel Judge 1 openrouter': chatgptReply,
      'Panel Judge 2 openrouter': solReply,
      'Panel Judge 3 openrouter': sol62Reply,
    })
  ).map(x => x.json);

  const svcPass = runPanelCheck({
    init_seats: { run_token: RUN_TOKEN },
    panel_build: panelBuildSurviving,
    resolve_seats: { reserve: null },
    slots: [[chatgptReply], [solReply], [sol62Reply]],
  });

  assert.equal(canonicalJson(svcPass), canonicalJson(n8nPass));
  assert.deepEqual(svcPass, [{ run_token: RUN_TOKEN, sub: null }]);
});

// =================================================================================================
// 2. Assume Check Build parity on real Run 43236 8-round debate transcript (215 KB)
// =================================================================================================
test('Run 43236 parity [2/7]: assume-check-build matches live pkgB on full Run 43236 8-round transcript', async () => {
  const rd = (f: string) => fs.readFileSync(path.join(AUDIT_DIR, f), 'utf8');
  const f43236 = {
    cr1: rd('d1.md'),
    cr2: rd('d2.md'),
    cr3: rd('d3.md'),
    cr4: rd('d4.md'),
    gr1: rd('c1.md'),
    gr2: rd('c2.md'),
    dr3: rd('c3.md'),
    dr4: rd('c4.md'),
  };
  const rs = { enforcer: { api_model: 'deepseek/deepseek-v3.2', max_tokens: 8000 } };

  const acbSrc = nodeCode(WF_MAIN, 'Assume Check Build');
  const n8nOut = (
    await runN8nNode(acbSrc, {
      'Init Seats': { run_token: RUN_TOKEN },
      'Resolve Seats': rs,
      'Final Output': f43236,
    })
  ).map(x => x.json);

  const svcOut = runAssumeCheckBuild({
    init_seats: { run_token: RUN_TOKEN },
    resolve_seats: rs,
    final_output: f43236,
  });

  assert.equal(canonicalJson(svcOut), canonicalJson(n8nOut));
  assert.equal(svcOut.length, 1);
  // Confirm real 43236 ASSUME-CHECK/PRESS-CHECK trigger or skip matches n8n cleanly
  assert.equal(svcOut[0].acx_skip, n8nOut[0].acx_skip);
});

// =================================================================================================
// 3 & 4. Reread Build + Reread Record parity on Run 43236's real 9 E-REREAD rows (incl. DLU + 3 pkgRRT retractions)
// =================================================================================================
test('Run 43236 parity [3-4/7]: reread-build & reread-record match pkgB Main+Child and DB rows 55658..55666', async () => {
  const rrDbRows = ENFORCER_ROWS.filter(r => r.rule === 'E-REREAD').sort((a, b) => a.id - b.id);
  assert.equal(rrDbRows.length, 9, 'expected 9 E-REREAD rows in Run 43236');

  const madeDb = rrDbRows.filter(r => String(r.cure_reason).startsWith('SECOND READING of'));
  const retDb = rrDbRows.filter(r => String(r.cure_reason).startsWith('SECOND READING NOT MADE'));
  assert.equal(madeDb.length, 6);
  assert.equal(retDb.length, 3);

  // Extract Send Back Record sb_items directly from Run 43236 stored SEND-BACK rows & FIRST READING blocks
  const parseSbRow = (id: number) => {
    const r = ENFORCER_ROWS.find(x => x.id === id);
    assert.ok(r, `missing send_back row ${id}`);
    const mRl = String(r.response_line || '').match(/^SENDBACK:\s*(S\d+)\s*\|\|\s*CHANGE TO:\s*([\s\S]*?)(?:\s*\|\||\s*;;|$)/);
    assert.ok(mRl, `expected CHANGE TO in response_line of row ${id}`);
    const rrMatch = rrDbRows.find(
      x => x.seat === r.seat && String(x.item).startsWith(mRl[1] + ' ' + r.rule),
    );
    let enforcerId = 'X1.1';
    let firstReason = '(right: BROKEN): first reading';
    if (rrMatch) {
      const fr = String(rrMatch.cure_reason).match(/ \| FIRST READING \(([^)]+)\): ([\s\S]*)$/);
      if (fr) {
        enforcerId = fr[1];
        firstReason = fr[2];
      }
    } else {
      const mRet = String(r.cure_reason).match(/ \| ENFORCER: (\([^)]+\)[\s\S]*?)(?: \(judge wrote|\s*$)/);
      if (mRet) firstReason = mRet[1];
      else firstReason = '(right: BROKEN): retraction';
    }
    return {
      db: r,
      rrDb: rrMatch || null,
      enforcerId,
      sbItem: {
        seat: r.seat,
        sid: mRl[1],
        rule: r.rule,
        item: r.item,
        line: String(r.flagged_line || ''),
        ans: 'CHANGE',
        to: rrMatch && rrMatch.flagged_line ? String(rrMatch.flagged_line) : mRl[2],
        reason: firstReason,
      },
    };
  };

  // Reconstruct the 6 changed items (55658..55663) + 3 retracted items (55621, 55623, 55624 -> 55664..55666)
  // Using exact S-ids for 55658..55663 from enforcer_disagrees_and_sendbacks.json:
  // sonnet: S1=55620, S2=55621(ret), S3=55622, S4=55623(ret), S5=55624(ret), S7=55626, S10=55629
  // sol62: S1=55654, S2=55655
  const entries = [55620, 55621, 55622, 55623, 55624, 55626, 55629, 55654, 55655].map(parseSbRow);
  const sbRecord = {
    run_token: RUN_TOKEN,
    sb_items: entries.map(e => e.sbItem),
  };

  // Build synthetic Judge Enforcer Build batches matching exact id namespaces (B2.1, K4.1, K2.1.., H1.1, R1.1, H9.1, R3.1)
  const ptsHdr =
    "\n\nTHE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n" +
    "- for H1.1, H9.1 (D1 vs C1, the judge's own P1): DEFENDER: \"seed\" ([L1]) vs CHALLENGER: \"woman\" ([L1]) AT ISSUE: \"P1\"\n\n";

  const jbIds = entries.map((e, idx) => ({
    id: e.rrDb ? e.enforcerId : `K9${idx}.1`,
    seat: e.sbItem.seat,
    rule: e.sbItem.rule,
    item: e.sbItem.item,
    flagged_line: e.sbItem.line,
  }));

  const jbItemsTxt = jbIds
    .map(y => {
      const bk = y.id.split('.')[0];
      return `ITEM ${bk} (${y.rule})\nLINE: ${y.flagged_line}\nREPLY LINE DUE: ${y.id}`;
    })
    .join('\n\n');

  const jb = [
    {
      je_skip: false,
      run_token: RUN_TOKEN,
      model: 'deepseek/deepseek-v3.2',
      ids: jbIds,
      body: {
        model: 'deepseek/deepseek-v3.2',
        max_tokens: 16000,
        messages: [
          { role: 'system', content: 'SYS' },
          {
            role: 'user',
            content:
              'RULES\n\n[THE ROUNDS IN FULL: 100 characters, md5 12345678; the same in every call of this run]' +
              ptsHdr +
              jbItemsTxt,
          },
        ],
      },
    },
  ];

  // A. Reread Build parity across panel / alternate / r2
  const panelRereadBuildN8n = (
    await runN8nNode(
      nodeCode(WF_MAIN, 'Reread Build'),
      { 'Send Back Record': sbRecord, 'Judge Enforcer Build': jb },
      {},
      MAIN_PARAMS,
    )
  ).map(x => x.json);
  const altRereadBuildN8n = (
    await runN8nNode(
      nodeCode(WF_MAIN, 'Alt Reread Build'),
      { 'Alt Send Back Record': sbRecord, 'Alt Judge Enforcer Build': jb },
      {},
      MAIN_PARAMS,
    )
  ).map(x => x.json);
  const r2RereadBuildN8n = (
    await runN8nNode(
      nodeCode(WF_CHILD, 'R2 Alt Reread Build'),
      {
        'R2 Alt Send Back Record': sbRecord,
        'R2 Alt Judge Enforcer Build': jb,
        'Alternate Pass In': { pass: { lib: LIB_RAW } },
      },
      {},
    )
  ).map(x => x.json);

  const svcBuildPanel = runRereadBuild({ scope: 'panel', send_back_record: sbRecord, judge_enforcer_build: jb });
  const svcBuildAlt = runRereadBuild({ scope: 'alternate', send_back_record: sbRecord, judge_enforcer_build: jb });
  const svcBuildR2 = runRereadBuild({ scope: 'r2', send_back_record: sbRecord, judge_enforcer_build: jb });

  assert.equal(canonicalJson(svcBuildPanel), canonicalJson(panelRereadBuildN8n));
  assert.equal(canonicalJson(svcBuildAlt), canonicalJson(altRereadBuildN8n));
  assert.equal(canonicalJson(svcBuildR2), canonicalJson(r2RereadBuildN8n));
  assert.equal(svcBuildPanel.length, 1);
  assert.equal(svcBuildPanel[0].rr_skip, false);
  if (!svcBuildPanel[0].rr_skip) {
    assert.equal(svcBuildPanel[0].ids.length, 6);
    assert.equal(svcBuildPanel[0].not_checked.length, 3);
  }

  // B. Reread Record parity against wf_main_pkgB_readback.json AND exact stored Run 43236 E-REREAD behavior
  const rereadReplyContent = madeDb.map(r => String(r.response_line || '')).join('\n');
  const rereadResponses = [{ choices: [{ message: { content: rereadReplyContent } }] }];
  const sbModels = [
    { seat: 'sonnet', api_model: 'anthropic/claude-sonnet-5.5' },
    { seat: 'sol62', api_model: 'openai/gpt-6.2-sol' },
  ];

  const n8nRrRec = (
    await runN8nNode(
      nodeCode(WF_MAIN, 'Reread Record'),
      { 'Reread Build': panelRereadBuildN8n, 'Send Back Build': sbModels },
      rereadResponses,
      MAIN_PARAMS,
    )
  )[0].json;

  const atStamp = (n8nRrRec.rr_rows as Array<{ at: string }>)[0].at;
  const svcRrRec = runRereadRecord({
    scope: 'panel',
    reread_build: svcBuildPanel,
    reread_responses: rereadResponses,
    send_back_build: sbModels,
    now_iso: atStamp,
  });

  assert.equal(canonicalJson(svcRrRec), canonicalJson(n8nRrRec));
  assert.equal(svcRrRec.rr_rows.length, 9, '6 evaluated + 3 pkgRRT retractions = 9 rows matching DB');

  // Verify every stored Run 43236 cure classification & T2/T3/pkgDLU firing matches!
  if (!svcRrRec.reread.skipped) {
    assert.deepEqual(svcRrRec.reread.tally, { AGREE: 1, DISAGREE: 5, 'NO ANSWER': 0, 'NO VERDICT': 0 });
    assert.equal(svcRrRec.rr_dlu.length, 1, 'sonnet S10 E-RES must trigger pkgDLU');
    assert.equal(svcRrRec.rr_dlu[0].seat, 'sonnet');
    assert.equal(svcRrRec.rr_dlu[0].sid, 'S10');
    assert.equal(svcRrRec.rr_dlu[0].rule, 'E-RES');
    assert.equal(DRV_REMOVED[0]?.seat, 'sonnet');
    assert.equal(DRV_REMOVED[0]?.drv_uncured, 1);

    const rowS7 = svcRrRec.rr_rows.find(r => r.seat === 'sonnet' && r.item.startsWith('S7 '));
    const rowSol62S2 = svcRrRec.rr_rows.find(r => r.seat === 'sol62' && r.item.startsWith('S2 '));
    const rowS1 = svcRrRec.rr_rows.find(r => r.seat === 'sonnet' && r.item.startsWith('S1 '));
    assert.equal(rowS1?.cure_status, 'CURED');
    assert.match(String(rowS7?.cure_reason), /NOT COUNTED \(T2: GROUND CHANGED BY THE REPLACEMENT\)/);
    assert.match(String(rowSol62S2?.cure_reason), /NOT COUNTED \(T3: NEW DEFECT IN REPLACED TEXT\)/);
    for (const sid of ['S2', 'S4', 'S5']) {
      const retRow = svcRrRec.rr_rows.find(r => r.seat === 'sonnet' && r.item.startsWith(sid + ' '));
      assert.equal(retRow?.cure_status, null);
      assert.match(String(retRow?.cure_reason), /^SECOND READING NOT MADE \(pkgVP1; RECORD-ONLY\): the replaced line is a retraction/);
    }
  }

  // Also check Alternate & Child R2 Alt Reread Record parity on same Run 43236 payload
  const n8nR2RrRec = (
    await runN8nNode(
      nodeCode(WF_CHILD, 'R2 Alt Reread Record'),
      {
        'R2 Alt Reread Build': r2RereadBuildN8n,
        'R2 Alt Send Back Build': sbModels,
        'Alternate Pass In': { pass: { lib: LIB_RAW } },
      },
      rereadResponses,
    )
  )[0].json;
  const svcR2RrRec = runRereadRecord({
    scope: 'r2',
    reread_build: svcBuildR2,
    reread_responses: rereadResponses,
    send_back_build: sbModels,
    now_iso: (n8nR2RrRec.rr_rows as Array<{ at: string }>)[0].at,
  });
  assert.equal(canonicalJson(svcR2RrRec), canonicalJson(n8nR2RrRec));
});

// =================================================================================================
// 5 & 6. Resend Build + es2-adjudicate parity on all 213 Run 43236 enforcer_check rows (7 pkgES2: 2 confirmed, 5 held)
// =================================================================================================
test('Run 43236 parity [5-6/7]: resend-build & es2-adjudicate match pkgB on all 116 E-ANS / 7 pkgES2 items', async () => {
  const checkRows = ENFORCER_ROWS.filter(r => r.kind === 'enforcer_check');
  assert.equal(checkRows.length, 213);

  const eansRows = checkRows.filter(r => r.rule === 'E-ANS');
  assert.equal(eansRows.length, 116);

  // Reconstruct batched ITEM blocks + Sample 1 replies + Sample 2 replies from real Run 43236 rows
  const byVerse = new Map<string, EnforcerRow43236[]>();
  eansRows.forEach((r, idx) => {
    const k = String(r.item || idx).split(' [')[0];
    let arr = byVerse.get(k);
    if (!arr) {
      arr = [];
      byVerse.set(k, arr);
    }
    arr.push(r);
  });

  const ids: Array<Record<string, unknown>> = [];
  const blkTxts: string[] = [];
  const s1Lines: string[] = [];
  const s2Lines: string[] = [];

  let bn = 0;
  for (const [vk, arr] of byVerse) {
    bn++;
    const bKey = 'B' + bn;
    const subIds = arr.map((r, j) => {
      const id = `${bKey}.${j + 1}`;
      const gm = String(r.flagged_line || '').match(/--\s*(MEETS|MISSES|FAILS)\b/i);
      const grade = gm ? gm[1].toUpperCase() : 'MEETS';
      const cr = String(r.cure_reason || '');

      const mAgree = cr.match(/^ENFORCER AGREE(?: \(right: ([A-Z ]+?)\))?: ([\s\S]*?) \(judge wrote /);
      const mDis = cr.match(
        /^ENFORCER DISAGREE(?: \(right: ([A-Z ]+?)\))?: ([\s\S]*?) \[pkgES2 second sample confirmed DISAGREE \(right: ([A-Z ]+?)\): ([\s\S]*?)\] \(judge wrote /,
      );
      const mHeld = cr.match(
        /^ENFORCER HELD \(pkgES2, RECORD-ONLY, not sent: second sample read (AGREE|DISAGREE|NO ANSWER)(?: right: ([A-Z ]+?))?: ([\s\S]*?)\) \(right: ([A-Z ]+?)\): ([\s\S]*?) \(judge wrote /,
      );

      if (mDis) {
        s1Lines.push(`ENFORCER: ${id} (${r.seat}) -- DISAGREE -- RIGHT: ${mDis[1].toUpperCase()} -- ${mDis[2]}`);
        s2Lines.push(`ENFORCER: ${id} (${r.seat}) -- DISAGREE -- RIGHT: ${mDis[3].toUpperCase()} -- ${mDis[4]}`);
      } else if (mHeld) {
        s1Lines.push(`ENFORCER: ${id} (${r.seat}) -- DISAGREE -- RIGHT: ${mHeld[4].toUpperCase()} -- ${mHeld[5]}`);
        s2Lines.push(
          `ENFORCER: ${id} (${r.seat}) -- ${mHeld[1].toUpperCase()}${mHeld[2] ? ' -- RIGHT: ' + mHeld[2].toUpperCase() : ''} -- ${mHeld[3]}`,
        );
      } else if (mAgree) {
        s1Lines.push(
          `ENFORCER: ${id} (${r.seat}) -- AGREE${mAgree[1] ? ' -- RIGHT: ' + mAgree[1].toUpperCase() : ''} -- ${mAgree[2]}`,
        );
      } else {
        s1Lines.push(`ENFORCER: ${id} (${r.seat}) -- AGREE -- RIGHT: ${grade === 'FAILS' ? 'MISSES' : grade} -- agree`);
      }

      return {
        id,
        rule: 'E-ANS',
        seat: r.seat,
        grade,
        item: r.item,
        flagged_line: r.flagged_line,
        response_line: r.response_line,
      };
    });

    ids.push(...subIds);
    blkTxts.push(
      `ITEM ${bKey} (E-ANS, ${vk})\nTHE ANSWER:\n${vk}\n` +
        subIds.map(y => `${y.id} (${String(y.seat)}): ${String(y.flagged_line)}`).join('\n') +
        (subIds.length > 1
          ? `\nREPLY LINES DUE FOR THIS ITEM: ${subIds.map(y => y.id).join(', ')}`
          : `\nREPLY LINE DUE FOR THIS ITEM: ${subIds[0].id}`),
    );
  }

  // Add non-E-ANS Run 43236 checks to ensure Resend Build rejects non-E-ANS cleanly
  const nonEansSample = checkRows.filter(r => r.rule === 'E-COL' || r.rule === 'E-HOLD' || r.rule === 'E-RES').slice(0, 6);
  nonEansSample.forEach((r, idx) => {
    const id = `${r.rule === 'E-COL' ? 'K' : r.rule === 'E-HOLD' ? 'H' : 'R'}${idx + 1}.1`;
    ids.push({
      id,
      rule: r.rule,
      seat: r.seat,
      grade: 'STANDS',
      item: r.item,
      flagged_line: r.flagged_line,
      response_line: r.response_line,
    });
    blkTxts.push(`ITEM ${id.split('.')[0]} (${r.rule})\nLINE\nREPLY LINE DUE: ${id}`);
    s1Lines.push(`ENFORCER: ${id} -- DISAGREE -- RIGHT: BROKEN -- non-EANS`);
  });

  const userPrompt =
    "RULES\n\n[THE ROUNDS IN FULL: 100 characters, md5 12345678; the same in every call of this run]\n\nTHE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL: P1\n\n" +
    blkTxts.join('\n\n');

  const jeb = [
    {
      je_skip: false,
      run_token: RUN_TOKEN,
      model: 'deepseek/deepseek-v3.2',
      ids,
      body: {
        model: 'deepseek/deepseek-v3.2',
        max_tokens: 16000,
        messages: [
          { role: 'system', content: 'SYS' },
          { role: 'user', content: userPrompt },
        ],
      },
    },
  ];
  const jec = [{ choices: [{ message: { content: s1Lines.join('\n') } }] }];
  const s2Resp = [{ choices: [{ message: { content: s2Lines.join('\n') } }] }];

  // A. Resend Build parity (Panel, Alt, R2 Alt)
  const n8nResend = (
    await runN8nNode(nodeCode(WF_MAIN, 'Judge Enforcer Resend Build'), {
      'Judge Enforcer Build': jeb,
      'Judge Enforcer Call openrouter': jec,
      'Judge Enforcer Retry Build': [{ esr_retry: false }],
    })
  ).map(x => x.json);

  const svcResend = runResendBuild({
    scope: 'panel',
    retry_build: [{ esr_retry: false }],
    enforcer_build: jeb as never,
    enforcer_call_executed: true,
    enforcer_responses: jec,
  });

  assert.equal(canonicalJson(svcResend), canonicalJson(n8nResend));
  const s2Build = svcResend.filter((x): x is Extract<(typeof svcResend)[number], { ers_s2: true }> => 'ers_s2' in x && x.ers_s2 === true);
  assert.equal(s2Build.length, 1);
  assert.equal(s2Build[0].ids.length, 7, 'Run 43236 triggers exactly 7 pkgES2 E-ANS items');

  // B. pkgES2 Adjudication parity against Judge Enforcer Record (wf_main_pkgB_readback.json + wf_child_pkgB_readback.json)
  const seats = [...new Set(ids.map(x => String(x.seat)))];
  const judges = seats.map(seat => ({
    seat,
    fam: 'openrouter',
    api_model: 'm',
    body: { model: 'm', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR1] Mt 1:19 ===' }] },
  }));
  const bodies = seats.map(seat => ({ payload: { judge_seat: seat, verdict_raw: 'CONTRADICTIONS: NONE FOUND.' } }));

  const envBaseRec = {
    'Panel Build': { run_token: RUN_TOKEN, judges },
    'Panel Cure Check': { bodies },
    'Enforcer Record': { run_token: RUN_TOKEN, enf421_rows: [] },
    'Judge Enforcer Build': jeb,
    'Judge Enforcer Call openrouter': jec,
    'Judge Enforcer Retry Build': [{ esr_retry: false }],
  };

  const preEs2 = (
    await runN8nNode(
      nodeCode(WF_MAIN, 'Judge Enforcer Record'),
      { ...envBaseRec, 'Judge Enforcer Resend Build': [{ ers_resend: false }] },
      jec,
      MAIN_PARAMS,
    )
  )[0].json;

  const withEs2 = (
    await runN8nNode(
      nodeCode(WF_MAIN, 'Judge Enforcer Record'),
      { ...envBaseRec, 'Judge Enforcer Resend Build': n8nResend, 'Judge Enforcer Resend Call openrouter': s2Resp },
      jec,
      MAIN_PARAMS,
    )
  )[0].json;

  const svcEs2 = runEs2Adjudicate({
    scope: 'panel',
    s2_build: s2Build,
    s2_responses: s2Resp,
    rows: preEs2.enf428_rows as Array<Record<string, unknown>>,
  });

  assert.equal(canonicalJson(svcEs2.es2), canonicalJson((withEs2.enf428 as Record<string, unknown>).es2));
  assert.equal(
    canonicalJson(svcEs2.rows.map(stripAtField)),
    canonicalJson((withEs2.enf428_rows as Record<string, unknown>[]).map(stripAtField)),
  );
  assert.deepEqual(svcEs2.es2, { calls: 1, asked: 7, confirmed: 2, held: 5, fallback: 0, errors: [] });

  // Verify exact parity also on Child R2 Alt Judge Enforcer Resend Build + Record
  const r2ResendN8n = (
    await runN8nNode(nodeCode(WF_CHILD, 'R2 Alt Judge Enforcer Resend Build'), {
      'R2 Alt Judge Enforcer Build': jeb,
      'R2 Alt Judge Enforcer Call openrouter': jec,
      'R2 Alt Judge Enforcer Retry Build': [{ esr_retry: false }],
    })
  ).map(x => x.json);
  const r2ResendSvc = runResendBuild({
    scope: 'r2',
    retry_build: [{ esr_retry: false }],
    enforcer_build: jeb as never,
    enforcer_call_executed: true,
    enforcer_responses: jec,
  });
  assert.equal(canonicalJson(r2ResendSvc), canonicalJson(r2ResendN8n));
});

// =================================================================================================
// 7. Send Back Extract parity on Run 43236 full judge verdicts + 213 enforcer rows
// =================================================================================================
test('Run 43236 parity [7/7]: sendback-extract matches pkgB __RL / dis / why / acx531 on Run 43236 artifacts', () => {
  const libA = LIB_RAW.indexOf('\n/*LIB*/') + 8;
  const libB = LIB_RAW.lastIndexOf('\n/*MAP*/');
  const libLines = JSON.parse(LIB_RAW.slice(libA, libB)) as string[];

  const rlStart = libLines.findIndex(l => l.startsWith('const __RL=(function(){'));
  const rlEnd = libLines.findIndex((l, idx) => idx > rlStart && l === 'return module.exports;})();');
  assert.ok(rlStart >= 0 && rlEnd > rlStart);
  const liveRL = new Function(`${libLines.slice(rlStart, rlEnd + 1).join('\n')}\nreturn __RL;`)() as {
    readStored: (raw: unknown) => unknown[];
  };

  for (const [seat, doc] of [
    ['sol', JUDGE_SOL],
    ['sol62', JUDGE_SOL62],
    ['chatgpt', JUDGE_CHATGPT],
    ['sonnet', JUDGE_SONNET],
  ] as const) {
    const expected = liveRL.readStored(doc.verdictRaw);
    const actual = runSendbackExtract({ operation: 'read_verdict_lines', raw_text: doc.verdictRaw });
    assert.equal(canonicalJson(actual.stored), canonicalJson(expected), `__RL.readStored mismatch for ${seat}`);
    assert.ok(Array.isArray(actual.stored) && actual.stored.length > 20, `${seat} should parse >20 lines`);
  }

  // Send Back Build disagreement filter + why formatter parity on Run 43236's real enforcer rows
  // Note: enforcer_disagrees_and_sendbacks.json rows don't carry seat_role explicitly; inject seat_role='panel' for panel/reserve seats and test ChatGPT as 'alternate'
  const annotatedRows = ENFORCER_ROWS.filter(r => r.kind === 'enforcer_check').map(r => ({
    ...r,
    seat_role: r.seat === 'chatgpt' ? 'alternate' : 'panel',
  }));

  const expectedPanelDis = annotatedRows.filter(
    x =>
      x.seat_role === 'panel' &&
      x.rule !== 'K-W' &&
      x.rule !== 'K-CON' &&
      /^ENFORCER (?:DISAGREE|NO ANSWER)\b/.test(String(x.cure_reason || '')),
  );
  const actualPanelDis = filterSendBackDisagreements([], annotatedRows, 'panel');
  assert.equal(canonicalJson(actualPanelDis), canonicalJson(expectedPanelDis));

  const actualAltDis = filterSendBackDisagreements([], annotatedRows, 'alternate');
  const expectedAltDis = annotatedRows.filter(
    x =>
      x.seat_role === 'alternate' &&
      x.rule !== 'K-W' &&
      x.rule !== 'K-CON' &&
      /^ENFORCER (?:DISAGREE|NO ANSWER)\b/.test(String(x.cure_reason || '')),
  );
  assert.equal(canonicalJson(actualAltDis), canonicalJson(expectedAltDis));

  for (const row of actualPanelDis) {
    const expectedWhy = String(row.cure_reason || '')
      .replace(/^ENFORCER (?:DISAGREE|NO ANSWER)\s*:?\s*/, '')
      .replace(/\s*\((?:judge cure [A-Z]+; )?(?:RECORD-ONLY )?TRIAL[^)]*\)\s*$/, '')
      .trim();
    assert.equal(formatSendBackWhy(row.cure_reason), expectedWhy);
  }

  // Bidirectional E-ANS 1C direction classifier verified on Run 43236's two confirmed sends (55424, 55497)
  assert.deepEqual(classifyEansDirection('FAILS', 'MEETS'), { grade_norm: 'MISSES', right_norm: 'MEETS', qualifies_1c: true });
  assert.deepEqual(classifyEansDirection('MEETS', 'MISSES'), { grade_norm: 'MEETS', right_norm: 'MISSES', qualifies_1c: true });

  // acx531Items parity on sonnet's CHALLENGER CONCEDED LINKS line from Run 43236
  const acxStart = libLines.findIndex(l => l.startsWith('function acx531Norm('));
  assert.ok(acxStart >= 0 && libLines[acxStart].includes('function acx531Items('));
  const liveAcx = new Function(`${libLines[acxStart]}\nreturn { acx531Items };`)() as {
    acx531Items: (acx: unknown, raw: string) => unknown[];
  };
  const sonnetReason = String(JUDGE_SONNET.verdictObj.reasoning || '');
  const acxIn = {
    m524: true,
    facts: [{ side: 'CHALLENGER' as const, n: 1, k: 1, fact: 'Mary is of the house and seed of David', both_not_stated: true, r2: false }],
  };
  assert.equal(
    canonicalJson(extractAcxItems(acxIn, sonnetReason)),
    canonicalJson(liveAcx.acx531Items(acxIn, sonnetReason)),
  );
});
