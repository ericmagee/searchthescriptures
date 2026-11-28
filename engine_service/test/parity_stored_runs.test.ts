import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { canonicalJson } from '../src/contracts.ts';
import { runAssumeCheckBuild } from '../src/handlers/assume_check_build.ts';
import { runEs2Adjudicate, runResendBuild } from '../src/handlers/enforcer_resend.ts';
import { runPanelCheck, type PanelCheckInput } from '../src/handlers/panel_check.ts';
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

interface N8nNode {
  name: string;
  parameters?: { jsCode?: string; [key: string]: unknown };
  [key: string]: unknown;
}

interface N8nWorkflow {
  nodes: N8nNode[];
  [key: string]: unknown;
}

function loadWorkflow(relPath: string): N8nWorkflow {
  const raw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8')) as
    | N8nWorkflow
    | { workflow: N8nWorkflow };
  return 'nodes' in raw && Array.isArray(raw.nodes) ? raw : raw.workflow;
}

function loadInputJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'inputs', relPath), 'utf8')) as T;
}

function nodeCode(wf: N8nWorkflow, name: string): string {
  const n = wf.nodes.find(x => x.name === name);
  if (!n || typeof n.parameters?.jsCode !== 'string') {
    throw new Error(`Workflow missing code node ${name}`);
  }
  return n.parameters.jsCode;
}

function md5Prefix8(s: string): string {
  return createHash('md5').update(s, 'utf8').digest('hex').slice(0, 8);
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
  return (await fn($, $input, { id: 'parity', customData: { set() {}, get() { return null; } } })) as Array<{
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

const RUNS = [
  'ODV1-43103-gkg7el4e',
  'ODV1-42528-dqwbcshc',
  'ODV1-42373-tg0w4edj',
  'ODV1-42071-uclot7fi',
  'ODV1-41822-nnfywk74',
] as const;

interface StoredRoundRow {
  run_token: string;
  challenger_r1?: string;
  challenger_r2?: string;
  defender_r1?: string;
  defender_r2?: string;
  defender_r3?: string;
  challenger_r3?: string;
  defender_r4?: string;
  challenger_r4?: string;
}

interface StoredJudgmentRow {
  run_token: string;
  judge_seat: string;
  judge_api_model?: string;
  verdict_tag?: string;
  defense_standing?: string;
  challenge_standing?: string;
  conceded_links?: number;
  challenger_conceded_links?: number;
  verdict_raw?: string;
}

interface StoredEnforcerRow {
  id: number;
  run_token: string;
  seat: string;
  seat_role: string;
  judge_model?: string | null;
  kind: string;
  rule: string;
  item?: string | null;
  flagged_line?: string | null;
  response_line?: string | null;
  cure_status?: string | null;
  cure_reason?: string | null;
  full_reply?: string | null;
  reply_error?: string | null;
}

const WF = {
  live: loadWorkflow('live_snapshots/wf_main_live_draft_90b28664.json'),
  pkgA: loadWorkflow('candidate/wf_main_phase4_eff_candidate.json'),
  pkgB: loadWorkflow('candidate/wf_main_phase4_3b_candidate.json'),
  pkgBChild: loadWorkflow('candidate/wf_child_phase4_3b_candidate.json'),
};

const LIB_B_RAW = nodeCode(WF.pkgB, 'Shared Library');
const MAIN_B_PARAMS = { 'Shared Library': { jsCode: LIB_B_RAW } };
const ROUNDS = loadInputJson<StoredRoundRow[]>('runs_5_rounds.json');
const JUDG = loadInputJson<StoredJudgmentRow[]>('runs_5_judgments.json');
const ELOG = loadInputJson<StoredEnforcerRow[]>('runs_5_enforcer_log.json');

const toRoundF = (r: StoredRoundRow) => ({
  gr1: r.challenger_r1,
  gr2: r.challenger_r2,
  cr1: r.defender_r1,
  cr2: r.defender_r2,
  cr3: r.defender_r3,
  dr3: r.challenger_r3,
  cr4: r.defender_r4,
  dr4: r.challenger_r4,
});

// =================================================================================================
// SUITE 1: Panel Check canonical parity + reserve fallback + exact FAIL-CLOSED messages
// =================================================================================================
test('Suite 1: panel-check achieves 100% canonical parity with Panel Check (live & pkgB)', async () => {
  const liveSrc = nodeCode(WF.live, 'Panel Check');
  const candSrc = nodeCode(WF.pkgB, 'Panel Check');
  assert.equal(liveSrc, candSrc, 'Panel Check source invariant across live and pkgB');

  const panel43103 = JUDG.filter(j => j.run_token === 'ODV1-43103-gkg7el4e').slice(0, 3);
  assert.equal(panel43103.length, 3);

  const mkValidReply = (j: StoredJudgmentRow) => ({
    choices: [
      {
        finish_reason: 'stop',
        message: {
          content: JSON.stringify({
            verdict_tag: j.verdict_tag || 'HELD',
            defense_standing: j.defense_standing || 'SELF-SUPPORTED',
            challenge_standing: j.challenge_standing || 'COLLAPSED',
            conceded_links: Number.isInteger(j.conceded_links) ? j.conceded_links : 0,
            challenger_conceded_links: Number.isInteger(j.challenger_conceded_links) ? j.challenger_conceded_links : 1,
          }),
        },
      },
    ],
  });

  const panelBuild = {
    judges: panel43103.map(j => ({
      seat: j.judge_seat,
      api_model: j.judge_api_model || 'test/model',
      body: {
        messages: [{ role: 'user', content: 'PREFIX\nDEBATE TRANSCRIPT\n\n=== [CR1] Mt 1:19' }],
      },
    })),
  };

  // Case A: Clean pass + QR Merge active
  {
    const n8nOut = (
      await runN8nNode(candSrc, {
        'Init Seats': { run_token: 'ODV1-43103-gkg7el4e' },
        'Panel Build': panelBuild,
        'Resolve Seats': { reserve: { seat: 'reserve-seat' } },
        'QR Merge': { qr_ok: true, qa_text: 'QA588 BLOCK', judges: [{}, {}, {}] },
        'Panel Judge 1 openrouter': mkValidReply(panel43103[0]),
        'Panel Judge 2 openrouter': mkValidReply(panel43103[1]),
        'Panel Judge 3 openrouter': mkValidReply(panel43103[2]),
      })
    ).map(x => x.json);

    const svcOut = runPanelCheck({
      init_seats: { run_token: 'ODV1-43103-gkg7el4e' },
      panel_build: panelBuild,
      resolve_seats: { reserve: { seat: 'reserve-seat' } },
      qr_merge: { executed: true, qr_ok: true, qa_text: 'QA588 BLOCK', judges: [{}, {}, {}] },
      slots: [[mkValidReply(panel43103[0])], [mkValidReply(panel43103[1])], [mkValidReply(panel43103[2])]],
    });
    assert.equal(canonicalJson(svcOut), canonicalJson(n8nOut));
  }

  // Case B: Gemini envelope + repairReasoning unescaped inner quote pass
  {
    const geminiReply = {
      candidates: [
        {
          finishReason: 'STOP',
          content: {
            parts: [
              { thought: true, text: 'internal thought ignored' },
              {
                text:
                  '```json\n{"verdict_tag":"PARTIAL","defense_standing":"PROP-DEPENDENT","challenge_standing":"PROP-DEPENDENT","conceded_links":1,"challenger_conceded_links":2,"reasoning":"She read "word" here"}\n```',
              },
            ],
          },
        },
      ],
    };
    const n8nOut = (
      await runN8nNode(candSrc, {
        'Init Seats': { run_token: 'PC-GEM' },
        'Panel Build': panelBuild,
        'Resolve Seats': { reserve: { seat: 'res1' } },
        'Panel Judge 1 openrouter': geminiReply,
        'Panel Judge 2 openrouter': mkValidReply(panel43103[1]),
        'Panel Judge 3 openrouter': mkValidReply(panel43103[2]),
      })
    ).map(x => x.json);
    const svcOut = runPanelCheck({
      init_seats: { run_token: 'PC-GEM' },
      panel_build: panelBuild,
      resolve_seats: { reserve: { seat: 'res1' } },
      slots: [[geminiReply], [mkValidReply(panel43103[1])], [mkValidReply(panel43103[2])]],
    });
    assert.equal(canonicalJson(svcOut), canonicalJson(n8nOut));
  }

  // Case C: Single-seat substitution on HTTP 403, ETIMEDOUT, empty length, and dry test_fail_seat
  const singleFailures: Array<[string, unknown, boolean, string?]> = [
    ['http403', { error: { httpCode: 403, message: 'Forbidden by safety filter' } }, false],
    ['timeout', { error: { code: 'ETIMEDOUT', message: 'Request timed out after 120s' } }, false],
    ['emptyLen', { choices: [{ finish_reason: 'length', message: { content: null } }], usage: { prompt_tokens: 1200, completion_tokens: 4000, completion_tokens_details: { reasoning_tokens: 4000 } } }, false],
    ['dryHook', mkValidReply(panel43103[0]), true, panel43103[0].judge_seat],
  ];

  for (const [label, slot0Raw, isDry, failSeat] of singleFailures) {
    const init = isDry
      ? { run_token: `PC-${label}`, dry: true, test_fail_seat: failSeat }
      : { run_token: `PC-${label}` };

    const n8nOut = (
      await runN8nNode(candSrc, {
        'Init Seats': init,
        'Panel Build': panelBuild,
        'Resolve Seats': { reserve: { seat: 'claude-reserve' } },
        'Panel Judge 1 openrouter': slot0Raw,
        'Panel Judge 2 openrouter': mkValidReply(panel43103[1]),
        'Panel Judge 3 openrouter': mkValidReply(panel43103[2]),
      })
    ).map(x => x.json);

    const n8nAt = (n8nOut[0].sub as { at: string }).at;
    const svcWithClock = runPanelCheck({
      init_seats: init,
      panel_build: panelBuild,
      resolve_seats: { reserve: { seat: 'claude-reserve' } },
      slots: [[slot0Raw], [mkValidReply(panel43103[1])], [mkValidReply(panel43103[2])]],
      now_iso: n8nAt,
    });
    assert.equal(canonicalJson(svcWithClock), canonicalJson(n8nOut), `exact clock parity for ${label}`);

    const svcLiveClock = runPanelCheck({
      init_seats: init,
      panel_build: panelBuild,
      resolve_seats: { reserve: { seat: 'claude-reserve' } },
      slots: [[slot0Raw], [mkValidReply(panel43103[1])], [mkValidReply(panel43103[2])]],
    });
    assert.equal(
      canonicalJson(svcLiveClock.map(x => stripAtField(x as unknown as Record<string, unknown>))),
      canonicalJson(n8nOut.map(stripAtField)),
      `stripped parity for ${label}`,
    );
  }

  // Case D: FAIL-CLOSED exact exception parity
  const failCases: Array<[string, Record<string, unknown>, PanelCheckInput]> = [
    [
      'twoSeatsFailed',
      {
        'Init Seats': { run_token: 'FC-2' },
        'Panel Build': panelBuild,
        'Resolve Seats': { reserve: { seat: 'res1' } },
        'Panel Judge 1 openrouter': { error: { code: 403, message: 'Forbidden' } },
        'Panel Judge 2 openrouter': { error: { code: 'ETIMEDOUT', message: 'timeout' } },
        'Panel Judge 3 openrouter': mkValidReply(panel43103[2]),
      },
      {
        init_seats: { run_token: 'FC-2' },
        panel_build: panelBuild,
        resolve_seats: { reserve: { seat: 'res1' } },
        slots: [
          [{ error: { code: 403, message: 'Forbidden' } }],
          [{ error: { code: 'ETIMEDOUT', message: 'timeout' } }],
          [mkValidReply(panel43103[2])],
        ],
      },
    ],
    [
      'noReserveFree',
      {
        'Init Seats': { run_token: 'FC-NORES' },
        'Panel Build': panelBuild,
        'Resolve Seats': { reserve: null },
        'Panel Judge 1 openrouter': { choices: [{ message: { content: '{"verdict_tag":"BAD"}' } }] },
        'Panel Judge 2 openrouter': mkValidReply(panel43103[1]),
        'Panel Judge 3 openrouter': mkValidReply(panel43103[2]),
      },
      {
        init_seats: { run_token: 'FC-NORES' },
        panel_build: panelBuild,
        resolve_seats: { reserve: null },
        slots: [
          [{ choices: [{ message: { content: '{"verdict_tag":"BAD"}' } }] }],
          [mkValidReply(panel43103[1])],
          [mkValidReply(panel43103[2])],
        ],
      },
    ],
    [
      'slotZeroExecuted',
      {
        'Init Seats': { run_token: 'FC-SLOT0' },
        'Panel Build': panelBuild,
        'Resolve Seats': { reserve: { seat: 'res1' } },
        'Panel Judge 2 openrouter': mkValidReply(panel43103[1]),
        'Panel Judge 3 openrouter': mkValidReply(panel43103[2]),
      },
      {
        init_seats: { run_token: 'FC-SLOT0' },
        panel_build: panelBuild,
        resolve_seats: { reserve: { seat: 'res1' } },
        slots: [
          { node_name: 'Panel Judge 1 openrouter', executed: false, items: [] },
          [mkValidReply(panel43103[1])],
          [mkValidReply(panel43103[2])],
        ],
      },
    ],
    [
      'slotZeroItems',
      {
        'Init Seats': { run_token: 'FC-ITEMS0' },
        'Panel Build': panelBuild,
        'Resolve Seats': { reserve: { seat: 'res1' } },
        'Panel Judge 1 openrouter': [],
        'Panel Judge 2 openrouter': mkValidReply(panel43103[1]),
        'Panel Judge 3 openrouter': mkValidReply(panel43103[2]),
      },
      {
        init_seats: { run_token: 'FC-ITEMS0' },
        panel_build: panelBuild,
        resolve_seats: { reserve: { seat: 'res1' } },
        slots: [[], [mkValidReply(panel43103[1])], [mkValidReply(panel43103[2])]],
      },
    ],
  ];

  for (const [label, n8nMap, svcIn] of failCases) {
    let n8nErr = '';
    try {
      await runN8nNode(candSrc, n8nMap);
    } catch (e) {
      n8nErr = (e as Error).message;
    }
    let svcErr = '';
    try {
      runPanelCheck(svcIn);
    } catch (e) {
      svcErr = (e as Error).message;
    }
    assert.ok(n8nErr.startsWith('FAIL-CLOSED:'), `${label} expected n8n throw`);
    assert.equal(svcErr, n8nErr, `${label} FAIL-CLOSED error string mismatch`);
  }
});

// =================================================================================================
// SUITE 2: Assume Check Build canonical parity across all 5 stored runs + edge/ASK-532 cases
// =================================================================================================
test('Suite 2: assume-check-build matches live & pkgB across all 5 stored runs and edge cases', async () => {
  const liveSrc = nodeCode(WF.live, 'Assume Check Build');
  const pkgBSrc = nodeCode(WF.pkgB, 'Assume Check Build');

  for (const run of RUNS) {
    const row = ROUNDS.find(r => r.run_token === run);
    assert.ok(row, `missing round row for ${run}`);
    const f = toRoundF(row);
    const rs = { enforcer: { api_model: 'deepseek/deepseek-v3.2', max_tokens: 8000 } };

    const outLive = (await runN8nNode(liveSrc, { 'Init Seats': { run_token: run }, 'Resolve Seats': rs, 'Final Output': f })).map(x => x.json);
    const outCand = (await runN8nNode(pkgBSrc, { 'Init Seats': { run_token: run }, 'Resolve Seats': rs, 'Final Output': f })).map(x => x.json);
    const outSvc = runAssumeCheckBuild({ init_seats: { run_token: run }, resolve_seats: rs, final_output: f });

    assert.equal(canonicalJson(outSvc), canonicalJson(outCand), `pkgB parity failed on ${run}`);
    assert.equal(canonicalJson(outSvc), canonicalJson(outLive), `live parity failed on ${run}`);
  }

  // Edge, NULL, regrade_load, vp525R2 STEP:, duplicate heading, and ASK 532 PRESSED WITH cases
  const makeF = (o: Record<string, string>) => ({
    gr1: '', gr2: '', cr1: '', cr2: '', cr3: '', dr3: '', cr4: '', dr4: '', ...o,
  });

  const edgeSpecs: Array<{
    name: string;
    init_seats?: Record<string, unknown> | null;
    resolve_seats?: Record<string, unknown> | null;
    regrade_load?: Record<string, unknown> | null;
    final_output?: Record<string, unknown> | null;
  }> = [
    {
      name: 'nullFinalOutput',
      init_seats: { run_token: 'EDGE-1' },
      resolve_seats: { enforcer: { api_model: 'm', max_tokens: 8000 } },
      final_output: null,
    },
    {
      name: 'noEnforcerModel',
      init_seats: { run_token: 'EDGE-2' },
      resolve_seats: {},
      final_output: makeF({}),
    },
    {
      name: 'emptyRounds',
      init_seats: { run_token: 'EDGE-3' },
      resolve_seats: { enforcer: { api_model: 'm', max_tokens: 8000 } },
      final_output: makeF({}),
    },
    {
      name: 'duplicateHeading_GR1Carry_STEP_and_ASK532Press',
      init_seats: { run_token: 'EDGE-4' },
      resolve_seats: { enforcer: { api_model: 'deepseek/deepseek-v3.2', max_tokens: 4000 } },
      final_output: makeF({
        gr1:
          '## UNSUPPORTED-L4 PREMISES\n1. LINK 1 Quote [CR1]: "Joseph her husband was a just man" -- ASSUMES: Joseph was a righteous husband -- ROWS GIVE: Mt 1:19\n\n### OTHER\ntext\n## UNSUPPORTED-L4 PREMISES\n2. ignored second section\n\n### ROUND\n"that which is conceived in her is of the Holy Ghost" (Matthew 1:20)',
        gr2:
          '### UNSUPPORTED-L4 PREMISES\n1. LINK 1 Quote [CR1]: "Joseph her husband was a just man"\n2. LINK 2 Quote [CR2]: "fear not to take unto thee Mary thy wife" -- ASSUMES: Mary was betrothed -- ROWS GIVE: Mt 1:20\nPRESSED WITH:\n- Deuteronomy 24:1 "when a man hath taken a wife" -- MEANS: divorce law applied',
        cr3:
          '## UNSUPPORTED-L4 PREMISES\n1. LINK 1: No assumes.\nPRESSED WITH:\n- Isaiah 7:14 "Behold, a virgin shall conceive" -- MEANS: virgin birth foretold\n',
        cr2: 'UNSUPPORTED-L4 PREMISES\nSTEP: Quote [CR1]: "son of David" -- ASSUMES: Joseph of David -- ROWS GIVE: Mt 1:20',
      }),
    },
    {
      name: 'regradeLoadOverridesFinalOutput',
      init_seats: { run_token: 'EDGE-5' },
      resolve_seats: { enforcer: { api_model: 'm', max_tokens: 8000 } },
      regrade_load: {
        f: makeF({
          gr2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1 -- ASSUMES: Caleb is of Judah -- ROWS GIVE: Num 13:6',
          cr3: 'Numbers 13:6 "Of the tribe of Judah, Caleb the son of Jephunneh."',
        }),
      },
      final_output: makeF({}),
    },
  ];

  for (const ec of edgeSpecs) {
    const n8nMap: Record<string, unknown> = {
      'Init Seats': ec.init_seats,
      ...(ec.resolve_seats !== undefined ? { 'Resolve Seats': ec.resolve_seats } : {}),
      ...(ec.regrade_load !== undefined ? { 'Regrade Load': ec.regrade_load } : {}),
      ...(ec.final_output != null ? { 'Final Output': ec.final_output } : {}),
    };
    const outCand = (await runN8nNode(pkgBSrc, n8nMap)).map(x => x.json);
    const outSvc = runAssumeCheckBuild({
      init_seats: ec.init_seats ?? undefined,
      resolve_seats: (ec.resolve_seats ?? null) as AssumeCheckBuildInput['resolve_seats'],
      regrade_load_executed: ec.regrade_load !== undefined,
      regrade_load: (ec.regrade_load ?? null) as AssumeCheckBuildInput['regrade_load'],
      final_output: (ec.final_output ?? null) as AssumeCheckBuildInput['final_output'],
    });
    assert.equal(canonicalJson(outSvc), canonicalJson(outCand), `Assume edge parity failed: ${ec.name}`);
  }
});

// =================================================================================================
// SUITE 3: 3-way Reread Build + 101-row Reread Record canonical parity
// =================================================================================================
test('Suite 3: reread-build & reread-record achieve 100% parity (3-way scope & 101 stored E-REREAD rows)', async () => {
  // 3A: Reread Build 3-way (panel, alternate, r2)
  const roundsTxt =
    "THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge's text; every row here counts as given to you for every item in this call):\n[CR1]\nMt 1:19\n\n";
  const ph = `[THE ROUNDS IN FULL: ${roundsTxt.length} characters, md5 ${md5Prefix8(roundsTxt)}; the same in every call of this run]\n\n`;
  const pad = 'X '.repeat(14500);
  const pts0 =
    "THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n" +
    "- for B1.1, C1.1 (D1 vs C1, the judge's own P7): DEFENDER: \"just\" ([L1]) vs CHALLENGER: \"ex\" ([L1]) AT ISSUE: \"P7 claim\"\n" +
    "- for K9.1 (D9 vs C9, the judge's own P2): DEFENDER: \"stale\" ([L1]) vs CHALLENGER: \"noise\" ([L1]) AT ISSUE: \"P2 noise\"\n\n";
  const pts1 =
    "THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n" +
    "- for C2.1 (D2 vs C2, the judge's own P9): DEFENDER: \"law\" ([L1]) vs CHALLENGER: \"grace\" ([L1]) AT ISSUE: \"P9 claim\"\n\n";

  const jbSplit = [
    {
      je_skip: false,
      run_token: 'RR-SPLIT',
      ids: [
        { id: 'B1.1', seat: 'sonnet', rule: 'E-ANS', item: 'ANS Mt 1:19 [CR1]', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS' },
        { id: 'C1.1', seat: 'gemini', rule: 'E-HOLD', item: 'COL D1 vs C1', flagged_line: 'D1 vs C1: STANDS' },
      ],
      body: {
        model: 'deepseek/deepseek-v3.2',
        max_tokens: 16000,
        messages: [
          { role: 'system', content: 'SYS' },
          { role: 'user', content: `RULES\n\n${ph}${pts0}ITEM B1 (E-ANS)\nBODY: ${pad}\nREPLY LINE DUE: B1.1\n\nITEM C1 (E-HOLD)\nBODY: one line\nREPLY LINES DUE FOR THIS ITEM: C1.1, C1.2` },
        ],
      },
    },
    {
      je_skip: false,
      run_token: 'RR-SPLIT',
      ids: [{ id: 'C2.1', seat: 'sonnet', rule: 'E-HOLD', item: 'COL D2 vs C2', flagged_line: 'D2 vs C2: STANDS' }],
      body: {
        model: 'deepseek/deepseek-v3.2',
        max_tokens: 16000,
        messages: [
          { role: 'system', content: 'SYS' },
          { role: 'user', content: `RULES\n\n${ph}${pts1}ITEM C2 (E-HOLD)\nBODY: ${pad}\nREPLY LINE DUE: C2.1` },
        ],
      },
    },
  ];
  const sbSplit = {
    run_token: 'RR-SPLIT',
    sb_items: [
      { seat: 'sonnet', sid: 'S1', rule: 'E-HOLD', item: 'COL D2 vs C2', line: 'D2 vs C2: STANDS', ans: 'CHANGE', to: 'D2 vs C2: BROKEN', reason: '(right: BROKEN): r1' },
      { seat: 'sonnet', sid: 'S2', rule: 'E-ANS', item: 'ANS Mt 1:19 [CR1]', line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS', ans: 'CHANGE', to: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MISSES', reason: '(right: MISSES): r2' },
      { seat: 'gemini', sid: 'S3', rule: 'E-RES', item: 'FORCED', line: 'FORCED: D1 vs C1', ans: 'CHANGE', to: 'RETRACTED: D1 vs C1', reason: '(right: VOID): retracted' },
    ],
  };

  const scopes = [
    { scope: 'panel' as const, wf: WF.pkgB, buildNode: 'Reread Build', recNode: 'Reread Record', sbRec: 'Send Back Record', jeb: 'Judge Enforcer Build', sbBuild: 'Send Back Build', isChild: false },
    { scope: 'alternate' as const, wf: WF.pkgB, buildNode: 'Alt Reread Build', recNode: 'Alt Reread Record', sbRec: 'Alt Send Back Record', jeb: 'Alt Judge Enforcer Build', sbBuild: 'Alt Send Back Build', isChild: false },
    { scope: 'r2' as const, wf: WF.pkgBChild, buildNode: 'R2 Alt Reread Build', recNode: 'R2 Alt Reread Record', sbRec: 'R2 Alt Send Back Record', jeb: 'R2 Alt Judge Enforcer Build', sbBuild: 'R2 Alt Send Back Build', isChild: true },
  ];

  for (const sc of scopes) {
    const env: Record<string, unknown> = { [sc.sbRec]: sbSplit, [sc.jeb]: jbSplit };
    if (sc.isChild) env['Alternate Pass In'] = { pass: { lib: LIB_B_RAW } };
    const n8nRes = (await runN8nNode(nodeCode(sc.wf, sc.buildNode), env, {}, sc.isChild ? {} : MAIN_B_PARAMS)).map(x => x.json);
    const svcRes = runRereadBuild({ scope: sc.scope, send_back_record: sbSplit, judge_enforcer_build: jbSplit });
    assert.equal(canonicalJson(svcRes), canonicalJson(n8nRes), `reread-build split parity on ${sc.scope}`);
    assert.equal(svcRes.length, 2);

    const svcSkip = runRereadBuild({
      scope: sc.scope,
      send_back_record: { run_token: 'RR-RET', sb_items: [sbSplit.sb_items[2]] },
      judge_enforcer_build: jbSplit,
    });
    const envSkip: Record<string, unknown> = {
      [sc.sbRec]: { run_token: 'RR-RET', sb_items: [sbSplit.sb_items[2]] },
      [sc.jeb]: jbSplit,
    };
    if (sc.isChild) envSkip['Alternate Pass In'] = { pass: { lib: LIB_B_RAW } };
    const n8nSkip = (await runN8nNode(nodeCode(sc.wf, sc.buildNode), envSkip, {}, sc.isChild ? {} : MAIN_B_PARAMS)).map(x => x.json);
    assert.equal(canonicalJson(svcSkip), canonicalJson(n8nSkip), `reread-build pkgRRT skip parity on ${sc.scope}`);
  }

  // 3B: All 101 stored E-REREAD rows across all 5 runs (exact reconstruction matching tools/replay_phase4_efficiency.js)
  const sbRows = ELOG.filter(
    e =>
      e.kind === 'send_back' &&
      !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(e.rule) &&
      /^SEND-BACK /.test(e.cure_reason || '') &&
      !/^SEND-BACK NOT SENT/.test(e.cure_reason || ''),
  ).sort((a, b) => a.id - b.id);

  const passes: Array<{ run: string; seat: string; role: string; rows: StoredEnforcerRow[] }> = [];
  {
    let cur: { run: string; seat: string; role: string; rows: StoredEnforcerRow[] } | null = null;
    let prev: StoredEnforcerRow | null = null;
    for (const e of sbRows) {
      const cont =
        prev &&
        prev.run_token === e.run_token &&
        prev.seat === e.seat &&
        prev.seat_role === e.seat_role &&
        ELOG.filter(
          x =>
            x.id > prev!.id &&
            x.id < e.id &&
            x.run_token === e.run_token &&
            x.kind === 'send_back' &&
            x.seat !== e.seat &&
            !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(x.rule),
        ).length === 0;
      if (!cur || !cont || e.full_reply != null) {
        cur = { run: e.run_token, seat: e.seat, role: e.seat_role, rows: [] };
        passes.push(cur);
      }
      cur.rows.push(e);
      prev = e;
    }
  }
  const fromOf = (run: string, seat: string, role: string, sid: string): string | null => {
    const p = passes.find(z => z.run === run && z.seat === seat && z.role === role);
    if (!p) return null;
    const k = +String(sid).slice(1) - 1;
    return p.rows[k] ? String(p.rows[k].flagged_line) : null;
  };

  const rrRows = ELOG.filter(e => e.rule === 'E-REREAD').sort((a, b) => a.id - b.id);
  const rrGroups: Array<{ run: string; role: string; rows: StoredEnforcerRow[] }> = [];
  {
    let cur: { run: string; role: string; rows: StoredEnforcerRow[] } | null = null;
    let prev: StoredEnforcerRow | null = null;
    for (const e of rrRows) {
      if (!cur || !(prev && prev.run_token === e.run_token && prev.seat_role === e.seat_role)) {
        cur = { run: e.run_token, role: e.seat_role, rows: [] };
        rrGroups.push(cur);
      }
      cur.rows.push(e);
      prev = e;
    }
  }

  let totalRrChecked = 0;
  for (const grp of rrGroups) {
    const made = grp.rows.filter(e => /^SECOND READING of/.test(e.cure_reason || ''));
    const nm = grp.rows.filter(e => /^SECOND READING NOT MADE/.test(e.cure_reason || ''));
    const calls: Array<{ rows: StoredEnforcerRow[]; txt: string | null; err: string | null }> = [];
    for (const e of made) {
      if (e.full_reply != null || !calls.length) {
        calls.push({ rows: [], txt: e.full_reply ?? null, err: e.reply_error ?? null });
      }
      calls[calls.length - 1].rows.push(e);
    }
    const B = calls.map(c => ({
      rr_skip: false as const,
      call: 1,
      calls: calls.length,
      model: 'm',
      run_token: grp.run,
      not_checked: [] as string[],
      ids: c.rows.map(e => {
        const m = String(e.item).match(/^(S\d+)\s+(E-[A-Z0-9]+)(?:\s+([\s\S]*))?$/);
        const fr = String(e.cure_reason).match(/ \| FIRST READING \(([^)]+)\): ([\s\S]*)$/);
        const sid = m ? m[1] : '?';
        return {
          id: fr ? fr[1] : '?',
          seat: e.seat,
          sid,
          rule: m ? m[2] : '?',
          item: m ? m[3] || null : null,
          to: String(e.flagged_line),
          from: String(fromOf(grp.run, e.seat, grp.role, sid) ?? ''),
          reason: fr ? fr[2] : '',
        };
      }),
      body: { model: 'm', max_tokens: 8000, temperature: 0, messages: [] },
    }));
    if (B.length) {
      B[0].not_checked = nm.map(e => {
        const mm = String(e.cure_reason).match(/^SECOND READING NOT MADE \(pkgVP1; RECORD-ONLY\): ([\s\S]*)$/);
        const it = String(e.item).split(' ');
        return `${e.seat} ${it[0]} (${it.slice(1).join(' ')}): ${mm ? mm[1] : ''}`;
      });
    }
    const buildPayload = B.length ? B : [{ rr_skip: true as const, rr_why: '', not_checked: [] }];
    const Rr = calls.length ? calls.map(c => (c.err ? { error: { message: c.err } } : { choices: [{ message: { content: c.txt || '' } }] })) : [{}];
    const models = [...new Set(grp.rows.map(e => e.seat))].map(s => ({
      seat: s,
      api_model: (grp.rows.find(e => e.seat === s) || {}).judge_model || null,
    }));

    const sc = grp.role === 'panel' ? scopes[0] : scopes[1];
    const n8nOut = (
      await runN8nNode(
        nodeCode(sc.wf, sc.recNode),
        { [sc.buildNode]: buildPayload, [sc.sbBuild]: models },
        Rr,
        MAIN_B_PARAMS,
      )
    )[0].json;

    const svcOut = runRereadRecord({
      scope: sc.scope,
      reread_build: buildPayload,
      reread_responses: Rr,
      send_back_build: models,
    });
    totalRrChecked += svcOut.rr_rows.length;

    const n8nStrip = { ...n8nOut, rr_rows: (n8nOut.rr_rows as Record<string, unknown>[]).map(stripAtField) };
    const svcStrip = { ...svcOut, rr_rows: svcOut.rr_rows.map(r => stripAtField(r as unknown as Record<string, unknown>)) };
    assert.equal(canonicalJson(svcStrip), canonicalJson(n8nStrip), `reread-record parity on ${grp.run} ${grp.role}`);

    if (grp.role === 'alternate') {
      const n8nR2Out = (
        await runN8nNode(
          nodeCode(scopes[2].wf, scopes[2].recNode),
          {
            [scopes[2].buildNode]: buildPayload,
            [scopes[2].sbBuild]: models,
            'Alternate Pass In': { pass: { lib: LIB_B_RAW } },
          },
          Rr,
        )
      )[0].json;
      const svcR2Out = runRereadRecord({
        scope: 'r2',
        reread_build: buildPayload,
        reread_responses: Rr,
        send_back_build: models,
      });
      const n8nR2Strip = { ...n8nR2Out, rr_rows: (n8nR2Out.rr_rows as Record<string, unknown>[]).map(stripAtField) };
      const svcR2Strip = { ...svcR2Out, rr_rows: svcR2Out.rr_rows.map(r => stripAtField(r as unknown as Record<string, unknown>)) };
      assert.equal(canonicalJson(svcR2Strip), canonicalJson(n8nR2Strip), `reread-record R2 parity on ${grp.run}`);
    }
  }
  assert.equal(totalRrChecked, 101, 'expected all 101 stored E-REREAD rows checked');

  // 3C: T1 / T2 / T3 / C2 + prompt_tokens injection parity
  {
    const B = [
      {
        rr_skip: false as const,
        call: 1,
        calls: 1,
        model: 'm',
        run_token: 'RRV-SYN',
        not_checked: [],
        ids: [
          { id: 'B1.1', seat: 'sonnet', sid: 'S1', rule: 'E-RES', item: 'RESULT', to: 'RESULT: BROKEN -- new "defect phrase"', from: 'RESULT: HELD -- old', reason: '(right: DOES NOT FOLLOW): r1' },
          { id: 'B2.1', seat: 'sonnet', sid: 'S2', rule: 'E-ANS', item: 'ANS Mt 1:19', to: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MISSES', from: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS', reason: '(right: MISSES): r2' },
          { id: 'K1.1', seat: 'gemini', sid: 'S3', rule: 'E-KEY', item: 'KEY', to: 'KEYSTONE: D1 -- BROKEN -- diff', from: 'KEYSTONE: D1 -- STANDS', reason: '(right: BROKEN): r3' },
        ],
        body: {
          model: 'm',
          max_tokens: 8000,
          temperature: 0,
          messages: [
            { role: 'system', content: 'S' },
            { role: 'user', content: '[THE ROUNDS IN FULL: 12 characters, md5 01234567; the same in every call of this run]\nBODY' },
          ],
        },
      },
    ];
    const Rr = [
      {
        usage: { prompt_tokens: 777 },
        choices: [
          {
            message: {
              content: [
                'ENFORCER: B1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- introduces "defect phrase" not in original',
                'ENFORCER: B2.1 -- DISAGREE -- RIGHT: MISSES -- still defect',
                'ENFORCER: K1.1 -- DISAGREE -- RIGHT: STANDS -- changed right',
              ].join('\n'),
            },
          },
        ],
      },
    ];
    const n8nOut = (
      await runN8nNode(
        nodeCode(WF.pkgB, 'Reread Record'),
        { 'Reread Build': B, 'Send Back Build': [{ seat: 'sonnet', api_model: 'm1' }, { seat: 'gemini', api_model: 'm2' }] },
        Rr,
        MAIN_B_PARAMS,
      )
    )[0].json;
    const svcOut = runRereadRecord({
      scope: 'panel',
      reread_build: B,
      reread_responses: Rr,
      send_back_build: [{ seat: 'sonnet', api_model: 'm1' }, { seat: 'gemini', api_model: 'm2' }],
      now_iso: (n8nOut.rr_rows as Array<{ at: string }>)[0].at,
    });
    assert.equal(canonicalJson(svcOut), canonicalJson(n8nOut));
  }
});

// =================================================================================================
// SUITE 4: 3-way Resend Build + pkgES2 Adjudication across all 5 runs (101/101 E-ANS DISAGREEs)
// =================================================================================================
test('Suite 4: resend-build & es2-adjudicate achieve 100% parity (101/101 E-ANS + confirm/hold/retry/failsafe)', async () => {
  const roundsTxt =
    "THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge's text; every row here counts as given to you for every item in this call):\n[CR1]\nMt 1:19\n\n";
  const ph = `[THE ROUNDS IN FULL: ${roundsTxt.length} characters, md5 ${md5Prefix8(roundsTxt)}; the same in every call of this run]\n\n`;

  const panelResendSrc = nodeCode(WF.pkgB, 'Judge Enforcer Resend Build');
  const altResendSrc = nodeCode(WF.pkgB, 'Alt Judge Enforcer Resend Build');
  const r2ResendSrc = nodeCode(WF.pkgBChild, 'R2 Alt Judge Enforcer Resend Build');

  let totTrig = 0;
  let totMM = 0;
  let totFM = 0;

  for (const run of RUNS) {
    const eansAll = ELOG.filter(x => x.run_token === run && x.kind === 'enforcer_check' && x.rule === 'E-ANS');
    const byVerse = new Map<string, StoredEnforcerRow[]>();
    eansAll.forEach((x, idx) => {
      const vk = String(x.item || idx).split(' [')[0];
      let arr = byVerse.get(vk);
      if (!arr) {
        arr = [];
        byVerse.set(vk, arr);
      }
      arr.push(x);
    });

    const ids: Array<{ id: string; rule: string; seat: string; grade: string; item: unknown; flagged_line: unknown; response_line: unknown }> = [];
    const blkTxts: string[] = [];
    const replyLines: string[] = [];
    let bn = 0;
    for (const [vk, arr] of byVerse) {
      bn++;
      const bKey = 'B' + bn;
      const subIds = arr.map((r, j) => {
        const id = `${bKey}.${j + 1}`;
        const gm = String(r.flagged_line || '').match(/--\s*(MEETS|MISSES|FAILS)\b/i);
        const grade = gm ? gm[1].toUpperCase() : 'MEETS';
        const rm = String(r.cure_reason || '').match(/^ENFORCER (AGREE|DISAGREE)(?: \(right: (MEETS|MISSES)\))?: ([\s\S]*)/);
        if (rm) {
          const v = rm[1].toUpperCase();
          const right = rm[2] ? rm[2].toUpperCase() : grade;
          replyLines.push(`ENFORCER: ${id} (${r.seat}) -- ${v}${right ? ' -- RIGHT: ' + right : ''} -- stored`);
        } else {
          replyLines.push(`ENFORCER: ${id} -- AGREE -- stored`);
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
        `ITEM ${bKey} (E-ANS, ${vk})\nTHE ANSWER IN FULL:\nMt 1:19\n` +
          subIds.map(y => `${y.id} (${y.seat}): ${y.flagged_line}`).join('\n') +
          (subIds.length > 1
            ? `\nREPLY LINES DUE FOR THIS ITEM: ${subIds.map(y => y.id).join(', ')} (one ENFORCER line for each; the ITEM id alone is not a label)`
            : `\nREPLY LINE DUE FOR THIS ITEM: ${subIds[0].id}`),
      );
    }

    // Decoys: H1.1 non-E-ANS, same-dir MISSES->MISSES, MEETS->MEETS
    ids.push(
      { id: 'H1.1', rule: 'E-HOLD', seat: 'sonnet', grade: 'STANDS', item: 'D1 vs C1', flagged_line: 'D1 vs C1: STANDS', response_line: 'STANDS' },
      { id: 'B998.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MISSES', item: 'D1', flagged_line: 'D1 -- MISSES', response_line: 'MISSES' },
      { id: 'B999.1', rule: 'E-ANS', seat: 'gemini', grade: 'MEETS', item: 'D2', flagged_line: 'D2 -- MEETS', response_line: 'MEETS' },
    );
    replyLines.push(
      'ENFORCER: H1.1 -- DISAGREE -- RIGHT: BROKEN -- decoy H1',
      'ENFORCER: B998.1 -- DISAGREE -- RIGHT: MISSES -- same-dir decoy',
      'ENFORCER: B999.1 -- DISAGREE -- RIGHT: MEETS -- same-dir decoy',
    );
    blkTxts.push('ITEM H1 (E-HOLD)\nD1 vs C1\nREPLY LINE DUE: H1.1', 'ITEM B998 (E-ANS)\nD1\nREPLY LINE DUE: B998.1', 'ITEM B999 (E-ANS)\nD2\nREPLY LINE DUE: B999.1');

    const hdrPts = "\n\nTHE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515): - for H1.1 (D1 vs C1, the judge's own P1): test";
    const jeb = [
      {
        je_skip: false,
        run_token: run,
        model: 'deepseek/deepseek-v3.2',
        ids,
        body: {
          model: 'deepseek/deepseek-v3.2',
          max_tokens: 16000,
          messages: [
            { role: 'system', content: 'SYS' },
            { role: 'user', content: `RULES\n\n${ph}${hdrPts}\n\n${blkTxts.join('\n\n')}` },
          ],
        },
      },
    ];
    const jec = [{ choices: [{ message: { content: replyLines.join('\n') } }] }];

    const outPanel = (
      await runN8nNode(panelResendSrc, {
        'Judge Enforcer Build': jeb,
        'Judge Enforcer Call openrouter': jec,
        'Judge Enforcer Retry Build': [{ esr_retry: false }],
      })
    ).map(x => x.json);
    const outAlt = (
      await runN8nNode(altResendSrc, {
        'Alt Judge Enforcer Build': jeb,
        'Alt Judge Enforcer Call openrouter': jec,
        'Alt Judge Enforcer Retry Build': [{ esr_retry: false }],
      })
    ).map(x => x.json);
    const outR2 = (
      await runN8nNode(r2ResendSrc, {
        'R2 Alt Judge Enforcer Build': jeb,
        'R2 Alt Judge Enforcer Call openrouter': jec,
        'R2 Alt Judge Enforcer Retry Build': [{ esr_retry: false }],
      })
    ).map(x => x.json);

    const svcPanel = runResendBuild({ scope: 'panel', retry_build: [{ esr_retry: false }], enforcer_build: jeb, enforcer_call_executed: true, enforcer_responses: jec });
    const svcAlt = runResendBuild({ scope: 'alternate', retry_build: [{ esr_retry: false }], enforcer_build: jeb, enforcer_call_executed: true, enforcer_responses: jec });
    const svcR2 = runResendBuild({ scope: 'r2', retry_build: [{ esr_retry: false }], enforcer_build: jeb, enforcer_call_executed: true, enforcer_responses: jec });

    assert.equal(canonicalJson(svcPanel), canonicalJson(outPanel), `resend panel parity on ${run}`);
    assert.equal(canonicalJson(svcAlt), canonicalJson(outAlt), `resend alt parity on ${run}`);
    assert.equal(canonicalJson(svcR2), canonicalJson(outR2), `resend r2 parity on ${run}`);

    const s2Ids = svcPanel.flatMap(x => ('ers_s2' in x && x.ers_s2 ? x.ids : []));
    totTrig += s2Ids.length;
    totMM += s2Ids.filter(x => String(x.grade).toUpperCase() === 'MEETS').length;
    totFM += s2Ids.filter(x => /MISSES|FAILS/i.test(String(x.grade))).length;
  }

  assert.equal(totTrig, 101);
  assert.equal(totMM, 51);
  assert.equal(totFM, 50);

  // Full 3-way pkgES2 end-to-end state machine parity (confirm, hold, retry coexistence, 4 fail-safes)
  const paths = [
    { scope: 'panel' as const, wf: WF.pkgB, prefix: '', seatedNode: 'Enforcer Record', isChild: false },
    { scope: 'alternate' as const, wf: WF.pkgB, prefix: 'Alt ', seatedNode: 'Alt Seated', isChild: false },
    { scope: 'r2' as const, wf: WF.pkgBChild, prefix: 'R2 Alt ', seatedNode: 'R2 Alt Seated', isChild: true },
  ];

  for (const p of paths) {
    const jeBuildNode = p.prefix + 'Judge Enforcer Build';
    const jeCallNode = p.prefix + 'Judge Enforcer Call openrouter';
    const rtBuildNode = p.prefix + 'Judge Enforcer Retry Build';
    const rtCallNode = p.prefix + 'Judge Enforcer Retry Call openrouter';
    const rsBuildNode = p.prefix + 'Judge Enforcer Resend Build';
    const rsCallNode = p.prefix + 'Judge Enforcer Resend Call openrouter';
    const jeRecNode = p.prefix + 'Judge Enforcer Record';
    const params = p.isChild ? {} : MAIN_B_PARAMS;

    const mkSeated = (ids: Array<{ seat: string }>) => {
      const judges = [...new Set(ids.map(x => x.seat))].map(seat => ({
        seat,
        fam: 'openrouter',
        api_model: 'm',
        body: { model: 'm', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR1] Mt 1:19 ===' }] },
      }));
      const bodies = judges.map(j => ({ payload: { judge_seat: j.seat, verdict_raw: 'CONTRADICTIONS: NONE FOUND.' } }));
      return {
        [p.seatedNode]: { run_token: 'SYN-1C', judges, bodies, enf421_rows: [], ...(p.isChild ? {} : { alt_seats: judges }) },
        ...(p.prefix
          ? {}
          : {
              'Panel Build': { run_token: 'SYN-1C', judges },
              'Panel Cure Check': { bodies },
              'Enforcer Record': { run_token: 'SYN-1C', enf421_rows: [] },
            }),
        ...(p.isChild ? { 'Alternate Pass In': { pass: { lib: LIB_B_RAW, run_token: 'SYN-1C' } } } : {}),
      };
    };

    const scenarios: Array<{
      label: string;
      B: Array<{ je_skip: boolean; run_token: string; model: string; ids: Array<Record<string, unknown>>; body: { model: string; max_tokens: number; messages: Array<{ role: string; content: string }> } }>;
      R0: unknown[];
      RB?: Array<Record<string, unknown>>;
      RR?: unknown[];
      runRetry?: boolean;
      S2R?: unknown[];
    }> = [
      {
        label: 'confirm_bidirectional',
        B: [
          {
            je_skip: false,
            run_token: 'SYN-1C',
            model: 'm',
            ids: [
              { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'ANSWER CHECK Mt 1:19 [CR1]', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS -- one', response_line: 'MEETS' },
              { id: 'B1.2', rule: 'E-ANS', seat: 'gemini', grade: 'FAILS', item: 'ANSWER CHECK Mt 1:19 [CR1]', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- FAILS -- two', response_line: 'FAILS' },
            ],
            body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: `RULES\n\n${ph}ITEM B1 (E-ANS)\nBODY\nREPLY LINES DUE FOR THIS ITEM: B1.1, B1.2` }] },
          },
        ],
        R0: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- s1 m\nENFORCER: B1.2 -- DISAGREE -- RIGHT: MEETS -- s1 ok' } }] }],
        S2R: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- s2 confirms\nENFORCER: B1.2 -- DISAGREE -- RIGHT: MEETS -- s2 confirms' } }] }],
      },
      {
        label: 'hold_bidirectional',
        B: [
          {
            je_skip: false,
            run_token: 'SYN-1C',
            model: 'm',
            ids: [
              { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'I1', flagged_line: 'L1 -- MEETS', response_line: 'MEETS' },
              { id: 'B2.1', rule: 'E-ANS', seat: 'gemini', grade: 'MISSES', item: 'I2', flagged_line: 'L2 -- MISSES', response_line: 'MISSES' },
            ],
            body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: `RULES\n\n${ph}ITEM B1 (E-ANS)\nA\nREPLY LINE DUE: B1.1\n\nITEM B2 (E-ANS)\nB\nREPLY LINE DUE: B2.1` }] },
          },
        ],
        R0: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- s1\nENFORCER: B2.1 -- DISAGREE -- RIGHT: MEETS -- s1' } }] }],
        S2R: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- AGREE -- RIGHT: MEETS -- flipped\nENFORCER: B2.1 -- DISAGREE -- RIGHT: MISSES -- flipped' } }] }],
      },
      {
        label: 'retry_coexistence_and_429_failsafe',
        B: [
          {
            je_skip: false,
            run_token: 'SYN-1C',
            model: 'm',
            ids: [
              { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'I1', flagged_line: 'L1 -- MEETS', response_line: 'MEETS' },
              { id: 'B2.1', rule: 'E-ANS', seat: 'gemini', grade: 'MISSES', item: 'I2', flagged_line: 'L2 -- MISSES', response_line: 'MISSES' },
            ],
            body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: `RULES\n\n${ph}ITEM B1 (E-ANS)\nMt 1:19\nREPLY LINE DUE: B1.1\n\nITEM B2 (E-ANS)\nMt 1:20\nREPLY LINE DUE: B2.1` }] },
          },
        ],
        R0: [{ choices: [{ finish_reason: 'length', message: { content: '' } }] }],
        RB: [
          { esr_retry: true, esr_of: 0, esr_half: 1, ids: [{ id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'I1', flagged_line: 'L1 -- MEETS', response_line: 'MEETS' }], body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: `RULES\n\n${ph}ITEM B1 (E-ANS)\nMt 1:19\nREPLY LINE DUE: B1.1` }] }, model: 'm', run_token: 'SYN-1C' },
          { esr_retry: true, esr_of: 0, esr_half: 2, ids: [{ id: 'B2.1', rule: 'E-ANS', seat: 'gemini', grade: 'MISSES', item: 'I2', flagged_line: 'L2 -- MISSES', response_line: 'MISSES' }], body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: `RULES\n\n${ph}ITEM B2 (E-ANS)\nMt 1:20\nREPLY LINE DUE: B2.1` }] }, model: 'm', run_token: 'SYN-1C' },
        ],
        RR: [
          { choices: [{ finish_reason: 'length', message: { content: '' } }] },
          { choices: [{ message: { content: 'ENFORCER: B2.1 -- DISAGREE -- RIGHT: MEETS -- half 1 S1' } }] },
        ],
        runRetry: true,
        S2R: [
          { choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- retry resent' } }] },
          { error: { message: '429 rate limit' } },
        ],
      },
    ];

    for (const sc of scenarios) {
      const RB = sc.RB || [{ esr_retry: false }];
      const n8nResend = (
        await runN8nNode(nodeCode(p.wf, rsBuildNode), {
          [jeBuildNode]: sc.B,
          [jeCallNode]: sc.R0,
          [rtBuildNode]: RB,
          ...(sc.runRetry && sc.RR ? { [rtCallNode]: sc.RR } : {}),
        })
      ).map(x => x.json);

      const svcResend = runResendBuild({
        scope: p.scope,
        retry_build: RB as never,
        retry_call_executed: Boolean(sc.runRetry && sc.RR),
        retry_responses: sc.RR,
        enforcer_build: sc.B as never,
        enforcer_call_executed: true,
        enforcer_responses: sc.R0,
      });
      assert.equal(canonicalJson(svcResend), canonicalJson(n8nResend), `${p.scope} ${sc.label} resend parity`);

      const envBaseRec: Record<string, unknown> = {
        ...mkSeated(sc.B.flatMap(b => b.ids as Array<{ seat: string }>)),
        [jeBuildNode]: sc.B,
        [jeCallNode]: sc.R0,
        [rtBuildNode]: RB,
        ...(sc.runRetry && sc.RR ? { [rtCallNode]: sc.RR } : {}),
      };
      const retryOnlyResend = n8nResend.filter(x => x.ers_resend === true && !x.ers_s2);
      const s2Offset = svcResend.filter(x => 'ers_k' in x).length;
      const s2OnlyResponses = (sc.S2R || []).slice(s2Offset);

      // Run Judge Enforcer Record with retry-only resends (without S2) first to get exact pre-ES2 rows, then WITH S2
      const preEs2Rec = (
        await runN8nNode(
          nodeCode(p.wf, jeRecNode),
          {
            ...envBaseRec,
            [rsBuildNode]: retryOnlyResend.length ? retryOnlyResend : [{ ers_resend: false }],
            ...(retryOnlyResend.length && sc.S2R ? { [rsCallNode]: sc.S2R.slice(0, s2Offset) } : {}),
          },
          sc.R0,
          params,
        )
      )[0].json;
      const withEs2Rec = (
        await runN8nNode(
          nodeCode(p.wf, jeRecNode),
          {
            ...envBaseRec,
            [rsBuildNode]: n8nResend,
            ...(n8nResend.some(x => x.ers_resend === true) && sc.S2R ? { [rsCallNode]: sc.S2R } : {}),
          },
          sc.R0,
          params,
        )
      )[0].json;

      const s2BuildOnly = svcResend.filter((x): x is Extract<(typeof svcResend)[number], { ers_s2: true }> => 'ers_s2' in x && x.ers_s2 === true);

      const svcEs2 = runEs2Adjudicate({
        scope: p.scope,
        s2_build: s2BuildOnly,
        s2_responses: s2OnlyResponses,
        rows: preEs2Rec.enf428_rows as Array<Record<string, unknown>>,
      });

      assert.equal(
        canonicalJson(svcEs2.es2),
        canonicalJson((withEs2Rec.enf428 as Record<string, unknown>).es2),
        `${p.scope} ${sc.label} es2 metrics parity`,
      );
      assert.equal(
        canonicalJson(svcEs2.rows.map(stripAtField)),
        canonicalJson((withEs2Rec.enf428_rows as Record<string, unknown>[]).map(stripAtField)),
        `${p.scope} ${sc.label} es2 rows cure_reason parity`,
      );
    }
  }
});

// =================================================================================================
// SUITE 5: sendback-extract parity across 5 stored runs (__RL, dis, why, acx531, wnOff390, 1C E-ANS)
// =================================================================================================
test('Suite 5: sendback-extract matches Shared Library __RL / acx531 / Send Back Build filters across all 5 runs', () => {
  // Decode raw lines from pkgB Shared Library /*LIB*/ section cleanly
  const libA = LIB_B_RAW.indexOf('\n/*LIB*/') + 8;
  const libB = LIB_B_RAW.lastIndexOf('\n/*MAP*/');
  const libLines = JSON.parse(LIB_B_RAW.slice(libA, libB)) as string[];

  const rlStart = libLines.findIndex(l => l.startsWith('const __RL=(function(){'));
  const rlEnd = libLines.findIndex((l, idx) => idx > rlStart && l === 'return module.exports;})();');
  assert.ok(rlStart >= 0 && rlEnd > rlStart, 'locate __RL inside pkgB Shared Library');
  const liveRL = new Function(`${libLines.slice(rlStart, rlEnd + 1).join('\n')}\nreturn __RL;`)() as {
    readStored: (raw: unknown) => unknown[];
  };

  for (const j of JUDG) {
    if (!j.verdict_raw) continue;
    const expected = liveRL.readStored(j.verdict_raw);
    const actual = runSendbackExtract({ operation: 'read_verdict_lines', raw_text: j.verdict_raw });
    assert.equal(
      canonicalJson(actual.stored),
      canonicalJson(expected),
      `__RL.readStored parity on ${j.run_token} ${j.judge_seat}`,
    );
  }

  // Filter disagreements + format why parity on stored ELOG rows
  const panelElogDis = ELOG.filter(
    x =>
      x &&
      x.seat_role === 'panel' &&
      x.rule !== 'K-W' &&
      x.rule !== 'K-CON' &&
      /^ENFORCER (?:DISAGREE|NO ANSWER)\b/.test(String(x.cure_reason || '')),
  );
  const svcDis = filterSendBackDisagreements([], ELOG as unknown as Array<Record<string, unknown>>, 'panel');
  assert.equal(canonicalJson(svcDis), canonicalJson(panelElogDis));
  for (const r of svcDis.slice(0, 50)) {
    const n8nWhy = String(r.cure_reason || '')
      .replace(/^ENFORCER (?:DISAGREE|NO ANSWER)\s*:?\s*/, '')
      .replace(/\s*\((?:judge cure [A-Z]+; )?(?:RECORD-ONLY )?TRIAL[^)]*\)\s*$/, '')
      .trim();
    assert.equal(formatSendBackWhy(r.cure_reason), n8nWhy);
  }

  // acx531Items parity check against Shared Library acx531* block
  const sbbStart = libLines.findIndex(l => l.startsWith('function acx531Norm('));
  assert.ok(sbbStart >= 0 && libLines[sbbStart].includes('function acx531Items('));
  const liveAcx = new Function(`${libLines[sbbStart]}\nreturn { acx531Items };`)() as {
    acx531Items: (acx: unknown, raw: string) => unknown[];
  };
  const acxSample = {
    m524: true,
    facts: [
      { side: 'DEFENDER' as const, n: 1, k: 1, fact: 'Joseph was of Nazareth', both_not_stated: true, r2: false },
      { side: 'CHALLENGER' as const, n: 2, k: 1, fact: 'Herod died early', both_not_stated: true, r2: false },
    ],
  };
  const rawVerdict = 'CONCEDED LINKS: 1 -- premise 1 NARROWED (not counted); premise 2 VOID.\nCHALLENGER CONCEDED LINKS: 0 -- none counted';
  assert.equal(
    canonicalJson(extractAcxItems(acxSample, rawVerdict)),
    canonicalJson(liveAcx.acx531Items(acxSample, rawVerdict)),
  );

  // Bidirectional 1C helper & balanced working notes
  assert.deepEqual(classifyEansDirection('FAILS', 'meets'), { grade_norm: 'MISSES', right_norm: 'MEETS', qualifies_1c: true });
  assert.deepEqual(classifyEansDirection('MEETS', 'MISSES'), { grade_norm: 'MEETS', right_norm: 'MISSES', qualifies_1c: true });
  assert.deepEqual(classifyEansDirection('MISSES', 'MISSES'), { grade_norm: 'MISSES', right_norm: 'MISSES', qualifies_1c: false });
  assert.deepEqual(
    runSendbackExtract({
      operation: 'strip_working_notes',
      working_note_text: 'Keep this [working note: drop [nested] text] and keep this.',
    }),
    { text: 'Keep this drop [nested] text and keep this.' },
  );
});
