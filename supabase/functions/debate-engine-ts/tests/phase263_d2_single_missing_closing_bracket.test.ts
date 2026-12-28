// Repair 4 of 4 (D 2 / WALL-20337 D / WALL-20340 C):
// 1. Mends a finished JSON reply missing 1 closing bracket in its final closing run (e.g. "}]}" or "}}]" vs "}}]}").
// 2. Gates 1-short mending (and ONLY 1-short mending) on no trailing text after the closing run so mid-stream
//    cutoffs (p6_cut) never slice back and mend, while wrong-order/extra-bracket replies with trailing prose keep mending.
// 3. Requires top-level `violations` array in parseP6AuditReply so a 1-short reply missing its last top-level field
//    still triggers P6 JSON_RETRY and is never silently read as empty violations:[].

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import {
  closeInOrder,
  extractDashboardJsonObject,
  mendTrailingClosingBrackets,
  parseP6AuditReply,
} from '../core/bad_testimony_dashboard.ts';
import { stagePanelP6Audit } from '../orchestrator/stages_panel.ts';

const LAYERS = {
  l1: 'Matt 1:20',
  l2: 'G1080',
  l3: 'Rom 1:3',
  links: {
    l1: 'Matt 1:20 grounds the claim.',
    l2: 'G1080 defines the term.',
    l3: 'Rom 1:3 confirms the seed.',
  },
  l4: 'Sample grounded inference.',
};

const VALID_P6_OBJ = {
  items: [
    { side: 'DEFENDER', point: 'STRONGEST', named: null, unanswered: 'NO', layers: LAYERS },
    { side: 'DEFENDER', point: 'WEAKEST', named: 'NO', void_ground: 'NO', none_unanswered: 'YES', taken_back: 'NO', passed_over: 'NO', unanswered: null, layers: LAYERS },
    { side: 'CHALLENGER', point: 'STRONGEST', named: null, unanswered: 'NO', layers: LAYERS },
    { side: 'CHALLENGER', point: 'WEAKEST', named: 'NO', void_ground: 'NO', none_unanswered: 'NO', taken_back: 'NO', passed_over: 'YES', unanswered: null, layers: LAYERS },
  ],
  unequal: 'NO',
  unequal_layers: LAYERS,
  nearer_line: null,
  outside: 'NO',
  outside_layers: LAYERS,
  outside_quote: null,
  taken_as_given: 'NO',
  taken_as_given_layers: LAYERS,
  taken_quote: null,
  violations: [
    {
      kind: 'none_unanswered',
      id: 'C5',
      commitment: 13,
      sentence: 'I will not write NONE on a listed line without answering its ground.',
      judge_words: 'The line does not show a fault.',
      why: 'Left the ground unanswered between the two readings.',
      layers: LAYERS,
    },
  ],
};

const VALID_P6_JSON = JSON.stringify(VALID_P6_OBJ);
assert.ok(VALID_P6_JSON.endsWith('}}]}'));
const P6_BODY = VALID_P6_JSON.slice(0, -4); // expects need = "}}]}"

const P192_HEAD = '{"items":[],"violations":[{"id":"C2","layers":{"l1":"x","l4":"a \\"quote\\" with ]} in it."';

test('P263-1: mendTrailingClosingBrackets mends all approved 1-short, wrong-order, extra-bracket, and fenced shapes while extractDashboardJsonObject refuses 1-short for non-P6 readers (WALL-20356)', () => {
  const cases: Array<{
    label: string;
    raw: string;
    oldTail: string;
    newTail: string;
    oneShort: boolean;
    expectObj: Record<string, unknown>;
  }> = [
    { label: 'p6_live_form (}]} -> }}]})', raw: P6_BODY + '}]}', oldTail: '}]}', newTail: '}}]}', oneShort: true, expectObj: VALID_P6_OBJ },
    { label: 'p6_bracket_short (}}] -> }}]})', raw: P6_BODY + '}}]', oldTail: '}}]', newTail: '}}]}', oneShort: true, expectObj: VALID_P6_OBJ },
    { label: 'p6_bracket_wrong (}}]] -> }}]})', raw: P6_BODY + '}}]]', oldTail: '}}]]', newTail: '}}]}', oneShort: false, expectObj: VALID_P6_OBJ },
    { label: 'missing_inner_square (}}} -> }}]})', raw: P6_BODY + '}}}', oldTail: '}}}', newTail: '}}]}', oneShort: true, expectObj: VALID_P6_OBJ },
    { label: 'fenced_1_short', raw: '```json\n' + P6_BODY + '}]}\n```', oldTail: '}]}', newTail: '}}]}', oneShort: true, expectObj: VALID_P6_OBJ },
    { label: 'unclosed_fence_1_short', raw: '```json\n' + P6_BODY + '}]}', oldTail: '}]}', newTail: '}}]}', oneShort: true, expectObj: VALID_P6_OBJ },
    { label: 'run84_extra_swapped (}]}] -> }}]})', raw: P6_BODY + '}]}]', oldTail: '}]}]', newTail: '}}]}', oneShort: false, expectObj: VALID_P6_OBJ },
    { label: 'small_1_short (}] -> }]} )', raw: '{"items":[{"side":"DEFENDER","point":"STRONGEST"}]', oldTail: '}]', newTail: '}]}', oneShort: true, expectObj: { items: [{ side: 'DEFENDER', point: 'STRONGEST' }] } },
    { label: 'p192_head_1_short (}}] -> }}]})', raw: P192_HEAD + '}}]', oldTail: '}}]', newTail: '}}]}', oneShort: true, expectObj: JSON.parse(P192_HEAD + '}}]}') },
  ];

  for (const c of cases) {
    const ext = extractDashboardJsonObject(c.raw);
    if (c.oneShort) {
      assert.equal(ext, null, `${c.label}: extractDashboardJsonObject must refuse 1-short (WALL-20356)`);
    } else {
      assert.deepEqual(ext, c.expectObj, `${c.label}: extractDashboardJsonObject wrong-order/extra`);
    }
    const mend = mendTrailingClosingBrackets(c.raw);
    assert.ok(mend, `${c.label}: mendTrailingClosingBrackets must mend`);
    assert.equal(mend.oldTail, c.oldTail, `${c.label}: oldTail`);
    assert.equal(mend.newTail, c.newTail, `${c.label}: newTail`);
    assert.deepEqual(mend.obj, c.expectObj, `${c.label}: mend.obj`);
  }

  // W4 WALL-20356 B 2: non-P6 readers using extractDashboardJsonObject MUST refuse 1-short replies so they are re-asked.
  for (const raw of [
    '{"entries":[]',
    '{"flags":[]',
    '{"decisions":[{"id":"D1","decision":"STANDS"}]',
    '```json\n{"entries":[]\n```',
    P192_HEAD + '}}]',
  ]) {
    assert.equal(
      extractDashboardJsonObject(raw),
      null,
      `extractDashboardJsonObject must refuse 1-short non-P6 reply: ${raw}`,
    );
  }

  // Exact live 12-27 GLM audit of Terra (12,462 B ending in "}]}", if archive is present on disk).
  const liveArchive = 'C:/Users/ericm/.gemini/antigravity/brain/ce05e878-93f0-4e1b-b70c-c0bfea9e4be1/scratch/wt_sim_runner/debate_simulator/material/live_debate_2026-12-27_0656.json.gz';
  if (fs.existsSync(liveArchive)) {
    const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(liveArchive)).toString('utf8'));
    const liveRaw: string = data.replies.p6_glm_chatgpt[0];
    assert.equal(liveRaw.length, 12462);
    const liveMended = mendTrailingClosingBrackets(liveRaw);
    assert.ok(liveMended, 'live 12-27 GLM audit of Terra must mend');
    assert.equal(liveMended.oldTail, '}]}');
    assert.equal(liveMended.newTail, '}}]}');
    const liveParsed = parseP6AuditReply(liveMended.obj);
    assert.ok(liveParsed, 'mended live 12-27 GLM audit must pass parseP6AuditReply');
    assert.equal(liveParsed.items.length, 4);
    assert.ok(liveParsed.violations.length >= 1);
  }
});

test('P263-2: refuses 2-short, open quote, p6_cut at 9 cutoffs, 1-short+prose, wrong-and-short, trailing comma, interior syntax error', () => {
  const cutPercents = [10, 25, 40, 60, 75, 80, 90, 95, 98];
  const cutCases = cutPercents.map(pct => ({
    label: `p6_cut_${pct}pct`,
    raw: VALID_P6_JSON.slice(0, Math.floor((VALID_P6_JSON.length * pct) / 100)),
  }));

  const refused: Array<{ label: string; raw: string }> = [
    { label: 'p6_live_two_short (}] vs }}]})', raw: P6_BODY + '}]' },
    { label: 'p6_live_open_quote', raw: P6_BODY.slice(0, -1) + '}]}' },
    ...cutCases,
    { label: 'unclosed_fence_cut_60pct', raw: '```json\n' + VALID_P6_JSON.slice(0, Math.floor(VALID_P6_JSON.length * 0.6)) },
    { label: '1_short_plus_trailing_prose', raw: P6_BODY + '}]}\nAll four points checked.' },
    { label: 'small_2_short', raw: '{"items":[{"side":"DEFENDER","point":"STRONGEST"}' },
    { label: 'flat_0_closer', raw: '{"a":"b"' },
    { label: 'wrong_and_short_]]]', raw: P6_BODY + ']]]' },
    { label: 'wrong_and_short_]}}', raw: P6_BODY + ']}}' },
    { label: 'wrong_and_short_}]]', raw: P6_BODY + '}]]' },
    { label: 'wrong_and_short_]]}', raw: P6_BODY + ']]}' },
    { label: 'trailing_comma_1_short', raw: '{"items":[{"a":1,}]' },
    { label: 'interior_syntax_error', raw: '{"items":[1},"violations":[]}]' },
    { label: 'p192_head_0_closer', raw: P192_HEAD },
    { label: 'p192_head_3_short', raw: P192_HEAD + '}' },
    { label: 'p192_head_2_short', raw: P192_HEAD + '}}' },
    { label: 'p192_head_open_quote', raw: P192_HEAD.slice(0, -4) },
  ];

  for (const c of refused) {
    assert.equal(extractDashboardJsonObject(c.raw), null, `${c.label}: extractDashboardJsonObject must be null`);
    assert.equal(mendTrailingClosingBrackets(c.raw), null, `${c.label}: mendTrailingClosingBrackets must be null`);
  }

  // Direct closeInOrder(cut, false) refuses 1-short while still mending wrong-order.
  assert.equal(closeInOrder(P6_BODY + '}]}', false), null);
  assert.equal(closeInOrder(P6_BODY + '}]}]', false), VALID_P6_JSON);
});

test('P263-3: preserves already-valid replies (including DEF-RF3-2 trailing prose and fenced valid JSON)', () => {
  const validCases = [
    { label: 'valid_live_reply', raw: VALID_P6_JSON, expectObj: VALID_P6_OBJ },
    { label: 'fenced_valid_json', raw: '```json\n' + VALID_P6_JSON + '\n```', expectObj: VALID_P6_OBJ },
    { label: 'def_rf3_2_banner', raw: '{"items":[{"id":"V1"}]} [END OF AUDIT]', expectObj: { items: [{ id: 'V1' }] } },
    { label: 'def_rf3_2_round_tags', raw: '{"items":[{"id":"V1"}]} (Checked against [CR1] and [DR2].)', expectObj: { items: [{ id: 'V1' }] } },
  ];

  for (const c of validCases) {
    assert.deepEqual(extractDashboardJsonObject(c.raw), c.expectObj, `${c.label}: extractDashboardJsonObject`);
    assert.equal(mendTrailingClosingBrackets(c.raw), null, `${c.label}: mendTrailingClosingBrackets must be null for valid JSON`);
  }
});

test('P263-4 (W1 WALL-20340 C twin): wrong-order brackets followed by a line of prose still mend, while 1-short + prose is refused', () => {
  const wrongOrderWithProse = P6_BODY + '}]}]\nAudit completed against all four rounds.';
  const wrongOrder2WithProse = P6_BODY + '}}]]\nAudit completed against all four rounds.';
  const oneShortWithProse = P6_BODY + '}]}\nAudit completed against all four rounds.';

  const ext1 = extractDashboardJsonObject(wrongOrderWithProse);
  const mend1 = mendTrailingClosingBrackets(wrongOrderWithProse);
  assert.deepEqual(ext1, VALID_P6_OBJ, 'wrong-order "}]}]" + trailing prose must still extract');
  assert.ok(mend1, 'wrong-order "}]}]" + trailing prose must still mend');
  assert.equal(mend1.oldTail, '}]}]');
  assert.equal(mend1.newTail, '}}]}');

  const ext2 = extractDashboardJsonObject(wrongOrder2WithProse);
  const mend2 = mendTrailingClosingBrackets(wrongOrder2WithProse);
  assert.deepEqual(ext2, VALID_P6_OBJ, 'wrong-order "}}]]" + trailing prose must still extract');
  assert.ok(mend2, 'wrong-order "}}]]" + trailing prose must still mend');
  assert.equal(mend2.oldTail, '}}]]');
  assert.equal(mend2.newTail, '}}]}');

  assert.equal(extractDashboardJsonObject(oneShortWithProse), null, '1-short + trailing prose must be refused');
  assert.equal(mendTrailingClosingBrackets(oneShortWithProse), null, '1-short + trailing prose must return null');
});

test('P263-5 (W4 WALL-20337 D added case): 1-short reply missing last top-level field violations is closed by mend but rejected by parseP6AuditReply and re-asked by stagePanelP6Audit', async () => {
  // Shape A: cut right after items:[...] (1 bracket short, missing unequal/outside/taken_as_given/violations).
  const shapeA = JSON.stringify({ items: VALID_P6_OBJ.items }).slice(0, -1); // ends in "}}]"
  const mendA = mendTrailingClosingBrackets(shapeA);
  assert.ok(mendA, 'Shape A closes 1 missing bracket');
  assert.equal(mendA.oldTail, '}}]');
  assert.equal(mendA.newTail, '}}]}');
  assert.equal(parseP6AuditReply(mendA.obj), null, 'Shape A missing violations must return null from parseP6AuditReply');

  // Shape B: cut right after taken_as_given_layers:{...} (1 bracket short, missing ONLY last top-level field violations).
  const { violations: _dropped, taken_quote: _tq, ...withoutViol } = VALID_P6_OBJ;
  const shapeB = JSON.stringify(withoutViol).slice(0, -1); // ends in "}" (1 short of "}}")
  assert.ok(shapeB.endsWith('}') && !shapeB.endsWith('}}'));
  const mendB = mendTrailingClosingBrackets(shapeB);
  assert.ok(mendB, 'Shape B closes 1 missing bracket');
  assert.equal(mendB.oldTail, '}');
  assert.equal(mendB.newTail, '}}');
  assert.equal(parseP6AuditReply(mendB.obj), null, 'Shape B missing violations must return null from parseP6AuditReply');

  // End-to-end stagePanelP6Audit proof: Shape B MUST fire _JSON_RETRY (never silently accept violations:[]),
  // and if retry also omits violations, parsed_ok MUST be false (NOT COMPLETE).
  const makeMinimalCp = () => ({
    run_token: 'ODV1-test-p263',
    stage_cursor: 'PANEL_P6_AUDIT',
    request: {
      topic: 'Test topic',
      bad_testimony_dashboard: {
        enabled: true,
        violationStatementsEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        adminModel: 'glm-test',
        adminFam: 'zai',
        backupModel: 'luna-test',
        backupFam: 'openai',
      },
    },
    rounds: { DR1: 'Defender round 1.', CR1: 'Challenger round 1.' },
    panel_judgments: [
      {
        seat: 'chatgpt',
        raw_text: 'Judge reply text.',
        verdict_ledger: { links: [], statement_answers: [], concede_answers: [], dashboard_acknowledgment: [] },
      },
    ],
    bad_testimony_dashboard: {
      config: {
        enabled: true,
        violationStatementsEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        adminModel: 'glm-test',
        adminFam: 'zai',
        backupModel: 'luna-test',
        backupFam: 'openai',
      },
      commitments_text: '1. I will not write NONE on a listed line without answering its ground.',
      positions_page_text: 'POSITIONS PAGE',
      sealed_statements: {
        chatgpt: [{ side: 'DEFENDER', point: 'STRONGEST', text: 'D1' }],
      },
      phase2_p6_audit_records: {},
      phase2_p6_audited_seats: [],
      warnings: [],
      reading_notes: [],
    },
    enforcer_log: [],
    call_costs: [],
  });

  // Case 1: GLM returns Shape B first, then full valid JSON on JSON_RETRY -> must retry and succeed!
  const stages1: string[] = [];
  const res1 = await stagePanelP6Audit(
    makeMinimalCp() as any,
    {
      llm: {
        call: async (req: any) => {
          stages1.push(`${req.seat}:${req.stage}`);
          if (req.seat.includes('glm') && !req.stage.endsWith('_JSON_RETRY')) {
            return { text: shapeB, finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, elapsed_ms: 5 };
          }
          return { text: VALID_P6_JSON, finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, elapsed_ms: 5 };
        },
      },
    } as any,
    Date.now() + 300_000,
  );
  assert.equal(
    stages1.filter(s => s.includes('glm') && s.endsWith('_JSON_RETRY')).length,
    1,
    `Shape B missing violations MUST trigger GLM JSON_RETRY, got ${JSON.stringify(stages1)}`,
  );
  const rec1 = (res1.bad_testimony_dashboard as any)?.phase2_p6_audit_records?.chatgpt;
  assert.equal(rec1?.glm?.parsed_ok, true, 'GLM succeeds after JSON_RETRY supplies violations');

  // Case 2: GLM returns Shape B on BOTH first call and JSON_RETRY -> must remain parsed_ok=false (never read violations as []).
  const stages2: string[] = [];
  const res2 = await stagePanelP6Audit(
    makeMinimalCp() as any,
    {
      llm: {
        call: async (req: any) => {
          stages2.push(`${req.seat}:${req.stage}`);
          if (req.seat.includes('glm')) {
            return { text: shapeB, finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, elapsed_ms: 5 };
          }
          return { text: VALID_P6_JSON, finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, elapsed_ms: 5 };
        },
      },
    } as any,
    Date.now() + 300_000,
  );
  assert.equal(
    stages2.filter(s => s.includes('glm') && s.endsWith('_JSON_RETRY')).length,
    1,
    'Shape B missing violations MUST trigger GLM JSON_RETRY once',
  );
  const rec2 = (res2.bad_testimony_dashboard as any)?.phase2_p6_audit_records?.chatgpt;
  assert.equal(rec2?.glm?.parsed_ok, false, 'Repeated missing violations MUST fail parsed_ok=false, never read as empty []');
});
