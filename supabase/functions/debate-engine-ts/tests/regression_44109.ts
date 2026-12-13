import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { executeHandler as executeLegacy } from '../../../../engine_service/src/handlers/index.ts';
import { SCHEMA_VERSION, sha256Hex } from '../core/contracts.ts';
import {
  b7Cure,
  b7Diff,
  b7Scan,
  buildCureCacheKey,
  buildCureEnvelope,
  cureUnwrap,
  krulText,
} from '../core/cure.ts';
import {
  eclCheckL1,
  eclGround,
  gateCheckPostSendBack,
  gateEvaluateReply,
  gateForcedCheck,
  gateForcedSegs2024,
  gateRead,
} from '../core/gate.ts';
import {
  evaluateResultDiffersKeep,
  parseSendBackReply,
  RULING_428_KEEP_WHY,
  sbApply,
} from '../core/sendback.ts';
import { md5Hex } from '../core/text_utils.ts';
import { executeHandler as executeEdge } from '../handlers/index.ts';
import { handleRequest } from '../index.ts';
import { buildInitSystemPrompts, EXPECTED_PLAIN_CSYS_LENGTH } from '../prompts/intake_prompts.ts';
import {
  CURE_OUTPUT_SCHEMA,
  JUDGMENT_OUTPUT_SCHEMA,
  validateCureOutput,
  validateJudgmentOutput,
  type JudgmentOutput,
} from '../schemas/judgment.ts';
import {
  auditStrictProviderSchema,
  buildProviderStructuredConfig,
  extractStructuredPayload,
} from '../schemas/provider_adapter.ts';
import { GATE_DECISION_SCHEMA, SENDBACK_DECISION_SCHEMA } from '../schemas/review_decision.ts';

let passed = 0;
let failed = 0;
function assert(cond: boolean, label: string): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}`);
  }
}

const ROOT = process.cwd();
const EDGE_DIR = path.join(ROOT, 'supabase/functions/debate-engine-ts');

console.log('=== DEBATE-ENGINE-TS PHASE 1 REGRESSION SUITE (RUN 44109 + PARITY + GUARDRAILS) ===');

// 1. Crypto parity (WebCrypto SHA-256 + pure-TS MD5 vs node:crypto)
{
  const roundsMd = fs.readFileSync(path.join(ROOT, 'scratch/run_44109/rounds.md'), 'utf8');
  const samples = ['', 'hello world', 'Isaiah 28:10 -- precept upon precept', roundsMd];
  let md5Ok = true;
  let shaOk = true;
  for (const s of samples) {
    if (md5Hex(s) !== createHash('md5').update(s, 'utf8').digest('hex')) md5Ok = false;
    if ((await sha256Hex(s)) !== createHash('sha256').update(s, 'utf8').digest('hex')) shaOk = false;
  }
  assert(md5Ok, `T1a: Pure-TS md5Hex matches node:crypto byte-for-byte (incl. 172 KB Run 44109 rounds.md)`);
  assert(shaOk, `T1b: WebCrypto sha256Hex matches node:crypto byte-for-byte`);
}

// 2. Load real Run 44109 stored artifacts
const debateRow = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/debate_row.json'), 'utf8'));
const judgments = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/judgments.json'), 'utf8'));

// 3. 100% Parity on ALL 7 ported Phase 0 handlers vs engine_service/src
{
  // (a) panel-check on all 3 seated Run 44109 judgments
  const panelInput = {
    init_seats: { run_token: debateRow.run_token, dry: false },
    panel_build: {
      judges: judgments.slice(0, 3).map((j: Record<string, unknown>) => ({
        seat: j.judge_seat,
        api_model: j.judge_api_model,
        fam: 'openai',
        max_tokens: 16000,
      })),
    },
    slots: judgments.slice(0, 3).map((j: Record<string, unknown>) => ({
      items: [{
        choices: [{
          message: {
            content: JSON.stringify({
              verdict_tag: j.verdict_tag,
              defense_standing: j.defense_standing,
              challenge_standing: j.challenge_standing,
              conceded_links: j.conceded_links,
              challenger_conceded_links: j.challenger_conceded_links,
              reasoning: String(j.verdict_raw || '').slice(0, 4000),
            }),
          },
          finish_reason: String(j.finish_reason || 'stop'),
        }],
      }],
    })),
  };
  const leg = executeLegacy('panel-check', { schema_version: SCHEMA_VERSION, input: panelInput });
  const edg = await executeEdge('panel-check', { schema_version: SCHEMA_VERSION, input: panelInput });
  assert(leg.output_sha256 === edg.output_sha256, `T2a: panel-check 100% sha256 parity on Run 44109 (${edg.output_sha256.slice(0, 16)})`);
}

{
  // (b) assume-check-build on Run 44109 rounds
  const acInput = {
    init_seats: { run_token: debateRow.run_token },
    resolve_seats: { enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 16000 } },
    rounds: {
      cr1: debateRow.challenger_r1 || '',
      dr1: debateRow.engine_r1 || '',
      cr2: debateRow.challenger_r2 || '',
      dr2: debateRow.engine_r2 || '',
      cr3: debateRow.challenger_r3 || '',
      dr3: debateRow.engine_r3 || '',
      cr4: debateRow.challenger_r4 || '',
      dr4: debateRow.engine_r4 || '',
    },
  };
  const leg = executeLegacy('assume-check-build', { schema_version: SCHEMA_VERSION, input: acInput });
  const edg = await executeEdge('assume-check-build', { schema_version: SCHEMA_VERSION, input: acInput });
  assert(leg.output_sha256 === edg.output_sha256, `T2b: assume-check-build 100% sha256 parity on Run 44109 (${edg.output_sha256.slice(0, 16)})`);
}

{
  // (c) reread-build + reread-record + resend-build + es2-adjudicate + sendback-extract parity
  const sampleJB = [{
    je_skip: false,
    model: 'openai/gpt-6-luna',
    run_token: debateRow.run_token,
    ids: [{ id: 'R1.1', seat: 'sol', rule: 'E-ANS', grade: 'MEETS', item: 'Luke 1:35', flagged_line: 'Luke 1:35 -- MEETS' }],
    body: {
      model: 'openai/gpt-6-luna',
      max_tokens: 16000,
      messages: [
        { role: 'system', content: 'SYS' },
        { role: 'user', content: 'RULES\n\nITEM R1 (E-ANS, Luke 1:35):\nSample item' },
      ],
    },
  }];
  const rrBuildIn = {
    scope: 'panel',
    send_back_record: {
      run_token: debateRow.run_token,
      sb_items: [{ seat: 'sol', sid: 'S1', rule: 'E-ANS', item: 'Luke 1:35', line: 'Luke 1:35 -- MEETS', to: 'Luke 1:35 -- MISSES', reason: 'test', ans: 'CHANGE', applied: true }],
    },
    judge_enforcer_build: sampleJB,
  };
  const legRrb = executeLegacy('reread-build', { schema_version: SCHEMA_VERSION, input: rrBuildIn });
  const edgRrb = await executeEdge('reread-build', { schema_version: SCHEMA_VERSION, input: rrBuildIn });
  assert(legRrb.output_sha256 === edgRrb.output_sha256, `T2c: reread-build 100% sha256 parity (${edgRrb.output_sha256.slice(0, 16)})`);

  const rrRecIn = {
    scope: 'panel',
    reread_build: Array.isArray(edgRrb.data) ? edgRrb.data : [],
    reread_responses: [{ choices: [{ message: { content: 'ENFORCER: R1.1 -- AGREE -- sample reason' } }], usage: { prompt_tokens: 12345 } }],
    now_iso: '2026-12-02T00:00:00.000Z',
  };
  const legRrr = executeLegacy('reread-record', { schema_version: SCHEMA_VERSION, input: rrRecIn });
  const edgRrr = await executeEdge('reread-record', { schema_version: SCHEMA_VERSION, input: rrRecIn });
  assert(legRrr.output_sha256 === edgRrr.output_sha256, `T2d: reread-record 100% sha256 parity (${edgRrr.output_sha256.slice(0, 16)})`);

  const resendIn = {
    scope: 'panel',
    enforcer_build: sampleJB,
    enforcer_call_executed: true,
    enforcer_responses: [{ choices: [{ message: { content: 'ENFORCER: R1.1 -- DISAGREE -- RIGHT: MISSES -- sample' } }] }],
    retry_build: [],
    retry_call_executed: false,
    retry_responses: [],
  };
  const legRsb = executeLegacy('resend-build', { schema_version: SCHEMA_VERSION, input: resendIn });
  const edgRsb = await executeEdge('resend-build', { schema_version: SCHEMA_VERSION, input: resendIn });
  assert(legRsb.output_sha256 === edgRsb.output_sha256, `T2e: resend-build 100% sha256 parity (${edgRsb.output_sha256.slice(0, 16)})`);

  const es2In = {
    scope: 'panel',
    s2_build: Array.isArray(edgRsb.data) ? edgRsb.data : [],
    s2_responses: [{ choices: [{ message: { content: 'ENFORCER: R1.1 -- DISAGREE -- RIGHT: MISSES -- confirmed' } }] }],
    rows: [{ seat: 'sol', rule: 'E-ANS', item: 'Luke 1:35', cure_reason: 'ENFORCER DISAGREE (right: MISSES): sample' }],
  };
  const legEs2 = executeLegacy('es2-adjudicate', { schema_version: SCHEMA_VERSION, input: es2In });
  const edgEs2 = await executeEdge('es2-adjudicate', { schema_version: SCHEMA_VERSION, input: es2In });
  assert(legEs2.output_sha256 === edgEs2.output_sha256, `T2f: es2-adjudicate 100% sha256 parity (${edgEs2.output_sha256.slice(0, 16)})`);

  const sbExtIn = {
    operation: 'bundle',
    scope: 'panel',
    e428_rows: [{ seat: 'sol', kind: 'enforcer_check', rule: 'E-ANS', item: 'Luke 1:35', flagged_line: 'Luke 1:35 -- MEETS', cure_reason: 'ENFORCER DISAGREE (right: MISSES): sample' }],
    raw_text: String(judgments[2]?.verdict_raw || ''),
  };
  const legSbe = executeLegacy('sendback-extract', { schema_version: SCHEMA_VERSION, input: sbExtIn });
  const edgSbe = await executeEdge('sendback-extract', { schema_version: SCHEMA_VERSION, input: sbExtIn });
  assert(legSbe.output_sha256 === edgSbe.output_sha256, `T2g: sendback-extract 100% sha256 parity (${edgSbe.output_sha256.slice(0, 16)})`);
}

// 4. Phase 1 Handler: score-panel on Run 44109 seated + removed judgments + KB-0030 negative control
{
  const seatedInput = judgments.map((j: Record<string, unknown>) => ({
    seat: String(j.judge_seat || ''),
    framework_verdict: String(j.verdict_tag || ''),
    defense_standing: String(j.defense_standing || ''),
    challenge_standing: String(j.challenge_standing || ''),
    conceded_links: Number(j.conceded_links || 0),
    challenger_conceded_links: Number(j.challenger_conceded_links || 0),
    removed: false,
  }));
  const res = await executeEdge('score-panel', {
    schema_version: SCHEMA_VERSION,
    input: { run_token: debateRow.run_token, judgments: seatedInput },
  });
  const d = res.data as Record<string, unknown>;
  assert(
    d.outcome === 'DEFENDER PREVAILS' && d.panel_verdict === 'HELD' && d.seated_count === 3,
    `T3a: score-panel matches Run 44109 live outcome (DEFENDER PREVAILS / HELD, seated=3)`,
  );

  const badRes = await executeEdge('score-panel', {
    schema_version: SCHEMA_VERSION,
    input: {
      run_token: 'TEST-KB0030',
      judgments: [
        { seat: 'bad1', framework_verdict: 'HELD', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 2, challenger_conceded_links: 0 },
        { seat: 'bad2', framework_verdict: 'BROKEN', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 2 },
      ],
    },
  });
  const flags = (badRes.data as { consistency_flags: unknown[] }).consistency_flags;
  assert(flags.length === 3, `T3b (B1): score-panel catches KB-0030 HELD-on-COLLAPSED, >=2 conceded_links, and BROKEN-on-SELF-SUPPORTED`);

  // B6 / P2-S1-3: quorum < 2 seated (1 seated judge) returns UNGRADED / UNGRADED -- REVIEW matching live derive_debate_outcome
  const quorumRes = await executeEdge('score-panel', {
    schema_version: SCHEMA_VERSION,
    input: {
      run_token: 'TEST-QUORUM',
      judgments: [
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 1, removed: false },
        { seat: 'qwen', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 1, removed: true },
        { seat: 'grok', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 1, removed: true },
      ],
    },
  });
  const qd = quorumRes.data as Record<string, unknown>;
  assert(
    qd.seated_count === 1 && qd.removed_count === 2 && qd.panel_verdict === 'UNGRADED' && qd.outcome === 'UNGRADED \u2014 REVIEW',
    'T3c (B6 / P2-S1-3): score-panel returns UNGRADED / UNGRADED -- REVIEW when seated_count === 1 (quorum enforced)',
  );
}

// 5. Phase 1 Handlers: validate-sendback-decision & validate-gate-decision + E-B7 + B3/B4/B5 adversarial probes
{
  const sampleJudgment: JudgmentOutput = {
    points_at_issue: [{ id: 'P1', pair: 'D1 vs C1', summary: 'Davidic seed' }],
    answer_checks: [{
      round: 'CR3',
      side: 'DEFENDER',
      verse_ref: 'Luke 1:35',
      kjv_quote: 'The Holy Ghost shall come upon thee',
      means_claimed: 'covenant origin',
      grade: 'MISSES',
      round_answer_quote: 'Luke 1:35 connects back to verse 32 throne promise',
      layers: { l1_kjv_quote: 'Luke 1:35', l2_word_and_gloss: 'dio kai (therefore)', l3_cross_ref_quote: '2 Sam 7:14', l4_inference: 'covenant title' },
    }],
    collision_points: [{
      defender_link: 'D1',
      challenger_link: 'C1',
      point_id: 'P1',
      status: 'STANDS',
      forced: false,
      layers: { l1_kjv_quote: 'Rom 1:3', l2_word_and_gloss: 'sperma (seed)', l3_cross_ref_quote: 'Acts 2:30', l4_inference: 'flesh lineage' },
      reason: 'Seed rows hold.',
    }],
    premises: [{
      side: 'DEFENDER',
      premise_num: 4,
      grade: 'UNEXHIBITED',
      step_quote: 'Luke 1:35 reading',
      rows_give: 'Luke 1:35',
      assumes_fact: 'covenant title',
    }],
    keystone: { link_id: 'D1', status: 'STANDS', reason: 'Unbroken' },
    standing: { defense: 'SELF-SUPPORTED', challenge: 'PROP-DEPENDENT', which_holds: 'DEFENDER' },
    result: { verdict: 'HELD', reason: 'Defense stands.' },
  };
  assert(validateJudgmentOutput(sampleJudgment).valid, 'T4a (B1): validateJudgmentOutput passes valid JudgmentOutput with live standing enums');
  assert(validateCureOutput({ repairs: [{ target_path: 'answer_checks[0]', patched_entry_json: JSON.stringify({ grade: 'MEETS' }) }] }).valid, 'T4b (B2): validateCureOutput passes strict patched_entry_json');

  // B5 adversarial probe: missing keystone, invalid standing/which_holds, non-string result.reason
  const b5Bad = validateJudgmentOutput({
    points_at_issue: [],
    answer_checks: [],
    collision_points: [],
    premises: [],
    keystone: undefined,
    standing: { defense: 'INTACT', challenge: 'DAMAGED', which_holds: 'BOGUS' },
    result: { verdict: 'HELD', reason: 123 },
  });
  assert(
    !b5Bad.valid && b5Bad.errors.length >= 5,
    `T4b2 (B5): validateJudgmentOutput rejects missing keystone, invented standing enums, bogus which_holds, non-string reason (${b5Bad.errors.length} errors)`,
  );

  // Send-back upgrades answer_checks[0] to MEETS -> post-apply E-B7 detects contradiction with premises[0] UNEXHIBITED!
  const sbRes = await executeEdge('validate-sendback-decision', {
    schema_version: SCHEMA_VERSION,
    input: {
      seat: 'sol62',
      expected_ids: ['S1'],
      judgment: sampleJudgment,
      decision_payload: {
        decisions: [{ item_id: 'S1', action: 'CHANGE', target_path: 'answer_checks[0]', updated_entry_json: JSON.stringify({ grade: 'MEETS' }), keep_justification: '' }],
      },
    },
  });
  const sbData = sbRes.data as { valid: boolean; applied_count: number; post_apply_b7_hits: Array<{ verse_ref: string }>; patched_judgment: JudgmentOutput };
  assert(
    sbData.valid && sbData.applied_count === 1 && sbData.post_apply_b7_hits.length === 1 && sbData.post_apply_b7_hits[0].verse_ref === 'luke 1:35',
    'T4c: validate-sendback-decision applies CHANGE and detects post-apply E-B7 contradiction on Luke 1:35',
  );

  // Gate resolves premises[0] to SPARED -> post-apply E-B7 clears to 0!
  const gRes = await executeEdge('validate-gate-decision', {
    schema_version: SCHEMA_VERSION,
    input: {
      seat: 'sol62',
      expected_ids: ['G1'],
      judgment: sbData.patched_judgment,
      decision_payload: {
        decisions: [{ item_id: 'G1', action: 'CHANGE', target_path: 'premises[0]', updated_entry_json: JSON.stringify({ grade: 'SPARED' }), keep_justification: '' }],
      },
    },
  });
  const gData = gRes.data as { valid: boolean; applied_count: number; post_apply_b7_hits: unknown[] };
  assert(gData.valid && gData.applied_count === 1 && gData.post_apply_b7_hits.length === 0, 'T4d: validate-gate-decision clears E-B7 contradiction deterministically');

  // B3 adversarial probe: John 1:1 MEETS must NOT false-positive on John 1:12 UNEXHIBITED
  const b3J: JudgmentOutput = JSON.parse(JSON.stringify(sampleJudgment));
  b3J.answer_checks[0].verse_ref = 'John 1:1';
  b3J.answer_checks[0].grade = 'MISSES';
  b3J.premises[0].step_quote = 'John 1:12 reading';
  b3J.premises[0].rows_give = 'John 1:12';
  const b3Res = await executeEdge('validate-sendback-decision', {
    schema_version: SCHEMA_VERSION,
    input: {
      seat: 'sol',
      expected_ids: ['S1'],
      judgment: b3J,
      decision_payload: {
        decisions: [{ item_id: 'S1', action: 'CHANGE', target_path: 'answer_checks[0]', updated_entry_json: JSON.stringify({ grade: 'MEETS' }), keep_justification: '' }],
      },
    },
  });
  const b3Data = b3Res.data as { valid: boolean; post_apply_b7_hits: unknown[] };
  assert(b3Data.valid && b3Data.post_apply_b7_hits.length === 0, 'T4e (B3): detectB7Contradictions does NOT false-positive John 1:1 against John 1:12');

  // B4 adversarial probes: lowercase 'keep' rejected; invalid post-patch grade rejected; __proto__ rejected
  const b4Lower = await executeEdge('validate-sendback-decision', {
    schema_version: SCHEMA_VERSION,
    input: {
      seat: 'sol',
      judgment: sampleJudgment,
      decision_payload: {
        decisions: [{ item_id: 'S1', action: 'keep', target_path: 'answer_checks[0]', updated_entry_json: '', keep_justification: 'Sufficiently long keep justification text.' }],
      },
    },
  });
  const b4BadGrade = await executeEdge('validate-sendback-decision', {
    schema_version: SCHEMA_VERSION,
    input: {
      seat: 'sol',
      judgment: sampleJudgment,
      decision_payload: {
        decisions: [{ item_id: 'S1', action: 'CHANGE', target_path: 'answer_checks[0]', updated_entry_json: JSON.stringify({ grade: 'TOTALLY_INVALID_GRADE' }), keep_justification: '' }],
      },
    },
  });
  const b4Proto = await executeEdge('validate-sendback-decision', {
    schema_version: SCHEMA_VERSION,
    input: {
      seat: 'sol',
      judgment: sampleJudgment,
      decision_payload: {
        decisions: [{ item_id: 'S1', action: 'CHANGE', target_path: 'answer_checks[0]', updated_entry_json: '{"__proto__":{"polluted":true}}', keep_justification: '' }],
      },
    },
  });
  assert(
    !(b4Lower.data as { valid: boolean }).valid
    && !(b4BadGrade.data as { valid: boolean }).valid
    && !(b4Proto.data as { valid: boolean }).valid,
    'T4f (B4): rejects lowercase action, invalid post-patch enum grade, and __proto__ keys',
  );
}

// 6. Provider adapter (OpenAI, Gemini, Anthropic) + strict schema compliance audit (B2)
{
  const allSchemas = [
    ['JudgmentOutput', JUDGMENT_OUTPUT_SCHEMA as unknown as Record<string, unknown>],
    ['CureOutput', CURE_OUTPUT_SCHEMA as unknown as Record<string, unknown>],
    ['SendBackDecision', SENDBACK_DECISION_SCHEMA as unknown as Record<string, unknown>],
    ['GateDecision', GATE_DECISION_SCHEMA as unknown as Record<string, unknown>],
  ] as const;

  let oaStrictOk = true;
  let gemSchemaOk = true;
  for (const [name, schema] of allSchemas) {
    const oa = buildProviderStructuredConfig('openai', { name, schema });
    const gm = buildProviderStructuredConfig('gemini', { name, schema });
    const oaIssues = auditStrictProviderSchema(oa.response_format!.json_schema.schema, 'openai_strict');
    const gmIssues = auditStrictProviderSchema(gm.generationConfig!.responseSchema, 'gemini');
    if (oaIssues.length) { oaStrictOk = false; console.error(`OpenAI strict issues in ${name}:`, oaIssues); }
    if (gmIssues.length) { gemSchemaOk = false; console.error(`Gemini schema issues in ${name}:`, gmIssues); }
  }
  assert(oaStrictOk, 'T5a (B2): All 4 schemas pass recursive OpenAI strict:true compliance audit (0 violations)');
  assert(gemSchemaOk, 'T5b (B2): All 4 schemas pass recursive Gemini responseSchema compliance audit (0 violations)');

  const an = buildProviderStructuredConfig('anthropic', { name: 'GateDecision', schema: GATE_DECISION_SCHEMA as unknown as Record<string, unknown> });
  assert(an.tool_choice?.type === 'tool' && an.tools?.[0].name === 'GateDecision', 'T5c: Anthropic provider adapter emits forced strict tool_use');

  const exOa = extractStructuredPayload({ choices: [{ message: { content: '{"decisions":[]}' } }] });
  const exGm = extractStructuredPayload({ candidates: [{ content: { parts: [{ text: '{"decisions":[]}' }] } }] });
  const exAn = extractStructuredPayload({ content: [{ type: 'tool_use', name: 'GateDecision', input: { decisions: [] } }] });
  assert(exOa.ok && exGm.ok && exAn.ok, 'T5d: extractStructuredPayload decodes OpenAI, Gemini, and Anthropic structured responses');
}

// 7. Deno.serve HTTP router (handleRequest) tests + fail-closed auth Advisory
{
  const hRes = await handleRequest(new Request('https://edge.local/debate-engine-ts/health', { method: 'GET' }), { engineSha: 'testsha' });
  const hJson = await hRes.json() as Record<string, unknown>;
  assert(hRes.status === 200 && hJson.ok === true && hRes.headers.get('x-schema-version') === SCHEMA_VERSION && hRes.headers.get('x-engine-sha') === 'testsha', 'T6a: GET /debate-engine-ts/health returns 200 + headers');

  const failClosed = await handleRequest(new Request('https://edge.local/v1/execute/score-panel', { method: 'POST', body: '{}' }), { authToken: null });
  assert(failClosed.status === 503, 'T6b1 (Advisory): POST fails closed (503 AUTH_NOT_CONFIGURED) when ENGINE_AUTH_TOKEN is unset');

  const unauth = await handleRequest(new Request('https://edge.local/v1/execute/score-panel', { method: 'POST', body: '{}' }), { authToken: 'secret123' });
  assert(unauth.status === 401, 'T6b2: POST without valid Bearer token returns 401');

  const execRes = await handleRequest(
    new Request('https://edge.local/debate-engine-ts/v1/execute/score-panel', {
      method: 'POST',
      headers: { authorization: 'Bearer secret123', 'content-type': 'application/json' },
      body: JSON.stringify({ schema_version: SCHEMA_VERSION, input: { judgments: [] } }),
    }),
    { authToken: 'secret123', engineSha: 'testsha' },
  );
  assert(execRes.status === 200 && Boolean(execRes.headers.get('x-output-sha256')), 'T6c: Authenticated POST /debate-engine-ts/v1/execute/score-panel returns 200 + x-output-sha256');
}

// 8. Static Guardrails on index.ts, core/, schemas/, handlers/:
//    (b) zero node:* imports, (c) Rulings 382/383 neutrality, (d) 04.0 NO REASONING FIELD + zero em dashes
{
  const runtimeFiles: string[] = [];
  function walk(dir: string): void {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === 'tests') continue;
        walk(full);
      } else if (ent.name.endsWith('.ts')) {
        runtimeFiles.push(full);
      }
    }
  }
  walk(EDGE_DIR);

  const nodeImports: string[] = [];
  const neutralityHits: string[] = [];
  const newModuleDgHits: string[] = [];
  const reasoningHits: string[] = [];
  // Rulings 382/383:
  // - Oracle-only prompt constants live exclusively in `prompts/intake_prompts.ts` (`dsys` only; NEVER `csys`).
  // - Oracle-only guarded arsenal SQL loader (`readGuardedArsenal`) queries `drift_guards` in `orchestrator/transports.ts`.
  // - ALL judge, panel (`prompts/panel_prompts.ts`), Challenger (`csys`), core, schema, and handler modules MUST have ZERO doctrinal DG/corpus exposure.
  const DOCTRINAL_NEUT_RX = /\b(?:DG-(?!61\b)\d+|drift_guards|kb_sights|kb_conclusions|Lo-ammi|Hellenistai|Biological Father)\b/i;
  const REASON_RX = /\b(?:reasoning_effort|thinking_budget|"reasoning"\s*:|reasoning\s*:\s*\{)/i;
  const ORACLE_ONLY_FILES = new Set(['prompts/intake_prompts.ts', 'orchestrator/transports.ts']);

  for (const f of runtimeFiles) {
    const src = fs.readFileSync(f, 'utf8');
    const rel = path.relative(EDGE_DIR, f).replace(/\\/g, '/');
    if (/from\s+['"]node:/.test(src) || /require\s*\(\s*['"]node:/.test(src)) nodeImports.push(rel);
    if (!ORACLE_ONLY_FILES.has(rel) && DOCTRINAL_NEUT_RX.test(src)) neutralityHits.push(rel);
    if (rel !== 'handlers/assume_check_build.ts' && rel !== 'prompts/intake_prompts.ts' && /\bDG-\d+\b/i.test(src)) {
      newModuleDgHits.push(rel);
    }
    if (REASON_RX.test(src)) reasoningHits.push(rel);
  }
  const plainPrompts = buildInitSystemPrompts({
    topic: 'neutrality-check',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  const csysClean =
    plainPrompts.csys.length === EXPECTED_PLAIN_CSYS_LENGTH && !DOCTRINAL_NEUT_RX.test(plainPrompts.csys);
  const panelPromptsPath = path.join(EDGE_DIR, 'prompts/panel_prompts.ts');
  const panelPromptsClean =
    !fs.existsSync(panelPromptsPath) || !/\bDG-\d+\b/i.test(fs.readFileSync(panelPromptsPath, 'utf8'));

  assert(nodeImports.length === 0, `T7a: Zero node:* imports across all ${runtimeFiles.length} runtime TS files`);
  assert(
    neutralityHits.length === 0 && csysClean && panelPromptsClean,
    `T7b1: Rulings 382/383 zero doctrinal DG/corpus exposure across all judge/panel/shared modules & plain Challenger csys (${EXPECTED_PLAIN_CSYS_LENGTH}c)`,
  );
  assert(
    newModuleDgHits.length === 0 && panelPromptsClean,
    `T7b2: Zero DG-* citations of any kind in prompts/panel_prompts.ts and all non-Oracle runtime modules (${runtimeFiles.length - 2} files)`,
  );
  assert(reasoningHits.length === 0, `T7c: 04.0 NO REASONING FIELD clean across all ${runtimeFiles.length} runtime TS files`);

  // S3 zero model hardcoding check across new Phase 2/3 modules
  const phase2Files = ['core/cure.ts', 'core/sendback.ts', 'core/gate.ts', 'handlers/parse_judgment.ts', 'handlers/phase3_routes.ts'];
  const modelHardcodeRx = /\b(?:qwen4max|grok-4|gpt-5|gpt-6|claude-opus|claude-sonnet|gemini-2\.5|deepseek-chat|sol62|chatgpt)\b/i;
  const modelHardcodeHits = phase2Files.filter(rel => modelHardcodeRx.test(fs.readFileSync(path.join(EDGE_DIR, rel), 'utf8')));
  assert(modelHardcodeHits.length === 0, `T7d (S3): Zero model hardcoding across all ${phase2Files.length} new Phase 2/3 modules`);
}

// ============================================================================
// 9. PHASE 2 & PHASE 3 REGRESSION SUITE (Live Rev 18 OBJ-18A..18D + G1 + G2 + Ruling 428 + HTTP routes)
// ============================================================================
{
  const D44109 = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/debate_row.json'), 'utf8')) as Record<string, string>;
  const J44109 = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/judgments.json'), 'utf8')) as Array<Record<string, unknown>>;
  const E44109 = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/enforcer_log.json'), 'utf8')) as Array<Record<string, unknown>>;
  // §27 uncrossed round mapping: CR1..CR4 = DEFENDER rounds; DR1..DR4 = CHALLENGER rounds.
  const R44109 = {
    CR1: D44109.claude_r1,
    CR2: D44109.claude_r2,
    CR3: D44109.engine_r3,
    CR4: D44109.defender_r4,
    DR1: D44109.engine_r1,
    DR2: D44109.engine_r2,
    DR3: D44109.challenger_r3,
    DR4: D44109.challenger_r4,
  };

  // P2-1: OBJ-18A (Row 62479 qwen4max G5 + sentence-start/newline-start + negative controls)
  const r479 = E44109.find(r => r.id === 62479)!;
  const parsed479 = gateRead(r479.response_line);
  const x479 = { kind: 'RULE K-G4', key: 'RULE|K-G4|CHALLENGER|D1 VS C5', lines: [String(r479.flagged_line)] };
  const out479 = gateForcedCheck(x479, parsed479.G5, R44109);
  assert(
    out479 !== null && /^FORCED: D1 vs C5/i.test(out479.line) && /K-F test/.test(out479.why),
    'P2-1a (OBJ-18A): Row 62479 qwen4max G5 extracts FORCED: at sentence start and runs K-F test',
  );

  // P2-1b / P2-11 note: with §27 uncrossed rounds (CR3=engine_r3 DEFENDER, DR3=challenger_r3 CHALLENGER),
  // Row 62479's real FORCED: D1 vs C5 quotes CR3 (defender) and DR3 (challenger) verbatim!
  const realForced =
    'FORCED: D1 vs C5 -- MEANS [CR3]: "Joseph and Mary are named husband and wife in the espousal" -- ANSWER [DR3]: "Requires male Davidic seed according to the flesh, defined as fruit of the loins." -- FAILS: "Requires male Davidic seed according to the flesh"';
  const posSeg = gateForcedCheck(x479, { ans: 'KEEP', to: '', why: realForced, line: '' }, R44109);
  const posDot = gateForcedCheck(x479, { ans: 'KEEP', to: '', why: `Prose intro. ${realForced}`, line: '' }, R44109);
  const posNl = gateForcedCheck(x479, { ans: 'KEEP', to: '', why: `Intro.\n  ${realForced}`, line: '' }, R44109);
  const negStraight = gateForcedCheck(x479, { ans: 'KEEP', to: '', why: `I reject "${realForced.replace(/"/g, '\\"')}".`, line: '' }, R44109);
  const negCurly = gateForcedCheck(x479, { ans: 'KEEP', to: '', why: `See \u201c${realForced}\u201d`, line: '' }, R44109);
  const negMid = gateForcedCheck(x479, { ans: 'KEEP', to: '', why: `This line discusses ${realForced}`, line: '' }, R44109);
  const negWrongPair = gateForcedCheck(x479, { ans: 'KEEP', to: '', why: `Note. ${realForced.replace('D1 vs C5', 'D2 vs C5')}`, line: '' }, R44109);
  const negFake = gateForcedCheck(
    x479,
    { ans: 'KEEP', to: '', why: 'Note. FORCED: D1 vs C5 -- MEANS [CR3]: "Fabricated quote not in CR3" -- ANSWER [DR3]: "Also fake quote" -- FAILS: "Also fake"', line: '' },
    R44109,
  );
  assert(
    Boolean(posSeg?.cured && posDot?.cured && posNl?.cured)
    && negStraight === null && negCurly === null && negMid === null && negWrongPair === null
    && negFake !== null && negFake.cured === false
    && gateForcedSegs2024([`Intro. ${realForced}`]).length === 1,
    'P2-1b (OBJ-18A): gateForcedSegs2024 + gateForcedCheck pass positive (seg/dot/nl) and reject negative (quoted/mid/wrongPair/fake) controls',
  );

  // P2-2: OBJ-18B (Row 62493 grok G13 ECL.ground strips -- MEANS: and preserves [L1])
  const kjvRows = [
    { book: 'John', chapter: 1, verse: 12, text: 'But as many as received him, to them gave he power to become the sons of God, [even] to them that believe on his name:' },
    { book: 'John', chapter: 1, verse: 13, text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.' },
    { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
  ];
  const r493 = E44109.find(r => r.id === 62493)!;
  const grokLine = String(r493.cure_reason).match(/GATE CHANGE TO: ([\s\S]*?) -- John 1:13 says/)![1];
  const g493 = eclGround(grokLine);
  const chk493 = eclCheckL1(`FORCED: X -- GROUND: ${grokLine}`, kjvRows);
  const meansToL1 = 'ANSWER CHECK: John 1:12 -- [CR3] -- MEANS: "Matching John 1:12." -- [L1] John 1:13 "Which were born, not of blood, nor of the will of the flesh" -- MISSES';
  const meansToQuotedL1 = 'ANSWER CHECK: John 1:12 -- [CR3] -- MEANS: "Matching John 1:12." -- "[L1] John 1:13 "Which were born, not of blood, nor of the will of the flesh"" -- MISSES';
  const badL1 = 'FORCED: X -- GROUND: ANSWER CHECK: John 1:13 -- [DR3] -- MEANS: "Matches John 1:12 to them gave he power" -- ANSWER: "abc" -- MISSES -- [L1] John 1:13 "totally fabricated quote never in the KJV text"';
  const onlyMeansRef = 'FORCED: X -- GROUND: ANSWER CHECK: John 1:13 -- [DR3] -- MEANS: "Matches John 1:12." -- ANSWER: "abc" -- MISSES -- [L4] mere assertion with no verses quoted';
  assert(
    !/matching John 1:12/.test(g493) && chk493.l1 === 'COUNTED'
    && eclCheckL1(`FORCED: X -- GROUND: ${meansToL1}`, kjvRows).l1 === 'COUNTED'
    && eclCheckL1(`FORCED: X -- GROUND: ${meansToQuotedL1}`, kjvRows).l1 === 'COUNTED'
    && eclCheckL1(badL1, kjvRows).l1 === 'NOT COUNTED'
    && eclCheckL1(onlyMeansRef, kjvRows).l1 === 'NONE',
    'P2-2 (OBJ-18B): Row 62493 grok G13 ECL.ground strips -- MEANS:, preserves -- [L1] and -- "[L1], rejects bad/missing L1',
  );

  // P2-3: OBJ-18C (Cure cache key <run_token>:judge:<seat>)
  const TOK = 'ODV1-44109-81fsx3wp';
  const cureEnv = buildCureEnvelope({
    who: 'panel',
    seat: 'sol',
    fam: 'openai',
    jidx: 1,
    model: 'openai/gpt-6.1-sol',
    run_token: TOK,
    parent_exec: '44109',
    items: [{ rule: 'K-F' }],
    body: { messages: [{ role: 'user', content: 'test' }] },
  });
  const fallbackKey = buildCureCacheKey(null, 'sol', '44109');
  assert(
    cureEnv.prompt_cache_key === `${TOK}:judge:sol`
    && cureEnv.run_token === TOK
    && cureEnv.cure.run_token === TOK
    && cureEnv.cure.body.prompt_cache_key === `${TOK}:judge:sol`
    && fallbackKey === '44109:judge:sol',
    'P2-3 (OBJ-18C): buildCureEnvelope sets exact <run_token>:judge:<seat> cache key and preserves run_token',
  );

  // P2-4: OBJ-18D + G1 (sol62 S3/G5 Luke 1:35 E-GATE B7 + G1 ascending numeric order + zero FP on sol/chatgpt)
  const s62Row = J44109.find(j => j.judge_seat === 'sol62')!;
  const extractSup = (label: string): string[] => {
    const out: string[] = [];
    for (const l of String(s62Row.verdict_raw).split('\n')) {
      const m = l.match(new RegExp(`\\[AUDIT v27: SUPERSEDED LINE -- SEAT: sol62; LABEL: ${label}; ORIGINAL: ([\\s\\S]*?) ; END\\]`));
      if (m) out.push(m[1].trim().replace(/\(([CD]R\d)\)/g, '[$1]').replace(/\((L[1-4])\)/g, '[$1]'));
    }
    return out;
  };
  const supCL = extractSup('CONCEDED LINKS')[0];
  const supCCL = extractSup('CHALLENGER CONCEDED LINKS')[0];
  const acLines = extractSup('LINE').filter(x => /^ANSWER CHECK:/.test(x));
  const acLuke35Cr3Orig = acLines.find(x => /^ANSWER CHECK: Luke 1:35 -- \[CR3\]/.test(x))!;
  const acLuke35Cr4Orig = acLines.find(x => /^ANSWER CHECK: Luke 1:35 -- \[CR4\]/.test(x))!;
  const acLuke27Dr3Orig = acLines.find(x => /^ANSWER CHECK: Luke 1:27 -- \[DR3\].*Assigns/.test(x))!;
  const T0_sol62 = [
    supCL,
    supCCL,
    acLuke35Cr3Orig,
    acLuke35Cr4Orig,
    acLuke27Dr3Orig,
    acLines.find(x => /^ANSWER CHECK: Galatians 4:4/.test(x)) || 'ANSWER CHECK: Galatians 4:4 -- [DR3] -- MEANS: "Uses the human mortality idiom alongside placement under the law of paternal pedigree." -- ANSWER: "woman-bearing carries true humanity and Davidic flesh, not paternal pedigree requirement" -- MEETS',
    'ANSWER CHECK: Luke 2:4 -- [DR3] -- MEANS: "Identifies Joseph as the one of the house and lineage of David." -- ANSWER: "Joseph supplies Davidic house for the woman-born child" -- MEETS',
  ].join('\n');

  const scanT0 = b7Scan(T0_sol62, R44109);
  const r62749 = String(E44109.find(r => r.id === 62749)!.cure_reason).match(/SEND-BACK CHANGE TO: ([\s\S]*?) \| ENFORCER/)![1];
  const r62775 = 'ANSWER CHECK: Luke 1:27 -- [DR3] -- MEANS: "Assigns \\"of the house of David\\" to Joseph while naming Mary as the virgin espoused to him." -- ANSWER: "the virgin espoused to a house-of-David man" -- MEETS -- [L1] Luke 1:27 "a man whose name was Joseph, of the house of David"';
  const postSb = gateCheckPostSendBack(
    T0_sol62,
    [
      { sid: 'S3', rule: 'E-ANS', ans: 'CHANGE', line: acLuke35Cr3Orig, to: r62749 },
      { sid: 'S29', rule: 'E-LAY', ans: 'CHANGE', line: acLuke27Dr3Orig, to: r62775 },
    ],
    R44109,
  );
  assert(
    scanT0.some(x => x.sd === 'C' && x.n === 5 && x.refs.includes('galatians 4:4'))
    && !scanT0.some(x => x.sd === 'D' && x.n === 4)
    && postSb.b7_items.length === 1
    && postSb.b7_items[0].key === 'E-B7|C|5'
    && postSb.b7_items[0].b7.refs[0] === 'luke 1:27',
    'P2-4a (OBJ-18D): sol62 T0 scan + post-Send-Back diff raises ONLY C5 Luke 1:27 (not D4 yet)',
  );

  const g1To = gateRead(E44109.find(r => r.id === 62803)!.response_line).G1.to;
  const g5To = gateRead(E44109.find(r => r.id === 62807)!.response_line).G5.to;
  const p24FourLayer =
    '[L1] Luke 1:35 "that holy thing which shall be born of thee" | [L2] episkiazo (G1982) | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] Because Luke 1:35 and Romans 1:3 stand together in the record, the corrected line reflects the quoted witness.';
  const postGate = gateEvaluateReply(
    postSb.T1,
    [
      { gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY S20', key: 'NOT APPLIED|S20', lines: [supCL], live: true },
      { gid: 'G5', kind: 'CONTRADICTION', src: 'E-GATE M', key: 'M|CR4|Luke 1:35', lines: [acLuke35Cr4Orig], live: true },
    ],
    `GATE: G1 || CHANGE TO: ${g1To} || ${p24FourLayer} Premise 4 counts Luke 1:35.\nGATE: G5 || CHANGE TO: ${g5To} || ${p24FourLayer} The CR3 answer fits Luke 1:35.`,
    R44109,
  );
  const d4Late = postGate.late.flatMap(z => z.items).find(x => x.key === 'E-B7|D|4');
  assert(
    Boolean(d4Late && d4Late.b7.refs.includes('luke 1:35'))
    && postGate.res.find(r => r.gid === 'G5')?.cured === false
    && postGate.late.some(z => z.g === 'G5' && z.items.some(i => i.key === 'E-B7|D|4')),
    'P2-4b (OBJ-18D): sol62 Gate G1+G5 raises new E-GATE B7 on D4 (Luke 1:35) routed to Late Gate under G5',
  );

  // G1 ascending numeric order tests on d4Late.b7
  const g1B7 = d4Late!.b7;
  const acMisses = 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon and overshadowing..." -- ANSWER: "..." -- MISSES';
  const acMeets = 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon and overshadowing..." -- ANSWER: "..." -- MEETS';
  const clSpared = 'CONCEDED LINKS: 0 -- Premises 1-6 are spared.';
  assert(
    b7Cure({ sid: 'S15', b7: g1B7 }, { ans: 'KEEP', why: 'Regraded under S3.' }, [{ sid: 'S3', to: acMisses }]).status === 'CURED'
    && b7Cure({ sid: 'S15', b7: g1B7 }, { ans: 'KEEP', why: 'Updated in S20.' }, [{ sid: 'S20', to: clSpared }]).status === 'CURED'
    && b7Cure({ sid: 'S15', b7: g1B7 }, { ans: 'NO ANSWER' }, [{ sid: 'S3', to: acMisses }]).status === 'UNCURED'
    && b7Cure({ sid: 'S15', b7: g1B7 }, { ans: 'KEEP', why: 'Regraded' }, [{ sid: 'S3', to: acMisses }, { sid: 'S40', to: acMeets }]).status === 'UNCURED'
    && b7Cure({ sid: 'S10', b7: g1B7 }, { ans: 'CHANGE', to: acMeets }, [{ sid: 'S3', to: acMisses }]).status === 'UNCURED'
    && b7Cure({ gid: 'G10', b7: g1B7 }, { ans: 'CHANGE', to: acMeets }, [{ sid: 'G2', to: acMisses }]).status === 'UNCURED'
    && b7Cure({ sid: 'S3', b7: g1B7 }, { ans: 'CHANGE', to: acMeets }, [{ sid: 'S10', to: acMisses }]).status === 'CURED',
    'P2-4c (G1): b7Cure enforces ascending numeric item order (same-reply cure, NO ANSWER block, later overwrite wins)',
  );

  const solT = krulText(J44109.find(j => j.judge_seat === 'sol')!.verdict_raw).T;
  const chatT = krulText(J44109.find(j => j.judge_seat === 'chatgpt')!.verdict_raw).T;
  const chatT0 = `${chatT}\nANSWER CHECK: Hebrews 7:14 -- [DR3] -- MEANS: "Declares our Lord's Judahite descent" -- ANSWER: "x" -- MEETS`;
  assert(
    b7Scan(solT, R44109).length === 0 && !b7Diff(chatT0, chatT, R44109).some(x => x.key === 'E-B7|C|6'),
    'P2-4d (OBJ-18D): Zero false-positive E-B7 on Run 44109 sol and chatgpt final verdicts',
  );

  // P2-5: G2 (krulText + cureUnwrap on fenced, reason-keyed, loose truncated, and trailing [AUDIT {brace}])
  const fencedJson = '```json\n{"reasoning":"RULING -- keystone -- STANDS\\n\\n[AUDIT v1: x]","counted_premises_defender":[1,4]}\n```';
  const reasonKeyJson = '{"reason":"RULING -- premise 1 -- SPARED","counted_premises_challenger":[2]}';
  const looseTruncJson = '{"reasoning":"Line 1\\nLine 2","verdict_tag":"BROKEN"';
  const auditBraceJson = '{"reasoning":"Main body text","verdict_tag":"BROKEN","counted_premises_defender":[4]}\n\n[AUDIT v21: test {brace}]\n[AUDIT v50: COUNTED PREMISES]';
  const kFenced = krulText(fencedJson);
  const kReason = krulText(reasonKeyJson);
  const kLoose = krulText(looseTruncJson);
  const kAudit = krulText(auditBraceJson);
  assert(
    kFenced.T === 'RULING -- keystone -- STANDS' && Array.isArray(kFenced.J?.counted_premises_defender)
    && kReason.T === 'RULING -- premise 1 -- SPARED'
    && kLoose.T.includes('Line 1\nLine 2')
    && kAudit.T === 'Main body text' && (kAudit.J?.counted_premises_defender as number[])?.[0] === 4
    && cureUnwrap(reasonKeyJson) === 'RULING -- premise 1 -- SPARED',
    'P2-5 (G2): krulText + cureUnwrap handle fenced, reason-keyed, loose truncated, and trailing [AUDIT {brace}] JSON',
  );

  // P2-6: Generic Send-Back parser (JSON-wrapped + plain text) + Ruling 428 KEEP on sol/chatgpt
  const sbJsonReply = '```json\n{"reasoning":"SEND-BACK: S1 || KEEP || Stays per Ruling 428.\\nSEND-BACK: S2 || CHANGE TO: RESULT: BROKEN || Updated."}\n```';
  const sbPlainReply = 'SENDBACK S3: KEPT -- stays as written\nS4 RESPONSE: KEEP written result stands';
  const parsedJsonSb = parseSendBackReply(sbJsonReply);
  const parsedPlainSb = parseSendBackReply(sbPlainReply);
  const r428Check = evaluateResultDiffersKeep('RESULT DIFFERS', parsedJsonSb.S1);
  const solResultGate = gateEvaluateReply(
    solT,
    [{ gid: 'G1', kind: 'RESULT DIFFERS', src: 'E-APPLY RESULT', key: 'RESULT DIFFERS', lines: ['RESULT: DEFENDER WINS'], live: true }],
    'GATE: G1 || KEEP || Written RESULT stays in text.',
    R44109,
  );
  const chatResultGate = gateEvaluateReply(
    chatT,
    [{ gid: 'G1', kind: 'RESULT DIFFERS', src: 'E-APPLY RESULT', key: 'RESULT DIFFERS', lines: ['RESULT: CHALLENGER WINS'], live: true }],
    '{"reasoning":"GATE: G1 || KEEP || Written RESULT stays in text."}',
    R44109,
  );
  assert(
    parsedJsonSb.S1?.ans === 'KEEP' && parsedJsonSb.S2?.ans === 'CHANGE' && parsedJsonSb.S2?.to === 'RESULT: BROKEN'
    && parsedPlainSb.S3?.ans === 'KEEP' && parsedPlainSb.S4?.ans === 'KEEP'
    && r428Check.handled && r428Check.cured && r428Check.why === RULING_428_KEEP_WHY
    && solResultGate.res[0].cured && solResultGate.res[0].why === RULING_428_KEEP_WHY
    && chatResultGate.res[0].cured && chatResultGate.res[0].why === RULING_428_KEEP_WHY,
    'P2-6 (Ruling 428 + Generic SB): JSON-wrapped & plain-text Send-Back/Gate parsers + Ruling 428 RESULT DIFFERS KEEP on sol & chatgpt',
  );

  // P2-7: parse-judgment handler (structured + legacy Run 44109 §27 stored-field parity on all 3 seats + HTTP auth route)
  let allStoredMatch = true;
  for (const row of J44109) {
    const pj = await executeEdge('parse-judgment', {
      schema_version: SCHEMA_VERSION,
      input: { seat: String(row.judge_seat), raw_payload: row.verdict_raw, rounds: R44109 },
    });
    const d = pj.data as {
      mode: string;
      valid: boolean;
      summary: {
        verdict_tag: string | null;
        defense_standing: string | null;
        challenge_standing: string | null;
        conceded_links: number | null;
        challenger_conceded_links: number | null;
        answer_check_count: number;
        collision_count: number;
      };
    };
    const ok =
      d.mode === 'legacy_text'
      && d.valid
      && d.summary.verdict_tag === row.verdict_tag
      && d.summary.defense_standing === row.defense_standing
      && d.summary.challenge_standing === row.challenge_standing
      && d.summary.conceded_links === row.conceded_links
      && d.summary.challenger_conceded_links === row.challenger_conceded_links
      && d.summary.answer_check_count > 0
      && d.summary.collision_count > 0;
    if (!ok) allStoredMatch = false;
  }
  const pjHttp = await handleRequest(
    new Request('https://edge.local/debate-engine-ts/v1/execute/parse-judgment', {
      method: 'POST',
      headers: { authorization: 'Bearer secret123', 'content-type': 'application/json' },
      body: JSON.stringify({
        schema_version: SCHEMA_VERSION,
        input: {
          seat: 'structured_seat',
          raw_payload: {
            points_at_issue: [{ id: 'P1', pair: 'D1 vs C1', summary: 'Seed line' }],
            answer_checks: [],
            collision_points: [],
            premises: [],
            keystone: { link_id: 'D1', status: 'STANDS', reason: 'Unbroken' },
            standing: { defense: 'SELF-SUPPORTED', challenge: 'COLLAPSED', which_holds: 'DEFENDER' },
            result: { verdict: 'DEFENDER WINS', reason: 'Keystone stands.' },
          },
        },
      }),
    }),
    { authToken: 'secret123', engineSha: 'testsha' },
  );
  const pjHttpJson = await pjHttp.json() as { ok: boolean; data: { mode: string; valid: boolean; summary: { verdict_tag: string } } };
  assert(
    allStoredMatch
    && pjHttp.status === 200 && pjHttpJson.ok && pjHttpJson.data.mode === 'structured' && pjHttpJson.data.valid && pjHttpJson.data.summary.verdict_tag === 'DEFENDER WINS',
    'P2-7 (parse-judgment): 100% §27 stored-field parity on all 3 Run 44109 seats (sol62, chatgpt, sol) + authenticated HTTP structured JSON',
  );

  // P2-8..P2-12: Adversarial regression tests for Grader B1..B5 + Rev 18 v2 F2/W1-1/F3
  // B1 (Rule 2243): bare KEEP on RULE K-G4 / CONTRADICTION must fail (cured=false); NOT APPLIED KEEP still passes
  const b1Kg4 = gateEvaluateReply(
    'D1 vs C5: UNDERDETERMINED',
    [{ gid: 'G5', kind: 'RULE K-G4', src: 'K re-read', key: 'RULE|K-G4|CHALLENGER|D1 VS C5', lines: ['D1 vs C5: UNDERDETERMINED'], live: true }],
    'GATE: G5 || KEEP || Just prose with no FORCED line at all.',
    R44109,
  );
  const b1NotApplied = gateEvaluateReply(
    'D1 vs C5: UNDERDETERMINED',
    [{ gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY S1', key: 'NOT APPLIED|S1', lines: ['D1 vs C5: UNDERDETERMINED'], live: true }],
    'GATE: G1 || KEEP || Leave unapplied.',
    R44109,
  );
  assert(
    b1Kg4.res[0].cured === false && /2243/.test(b1Kg4.res[0].why) && b1NotApplied.res[0].cured === true,
    'P2-8 (B1 Rule 2243): bare KEEP rejected on RULE K-G4 (cured=false) and accepted on NOT APPLIED',
  );

  // B2 (gateLineFor + forced_add): multi-line E-GATE B7 ANSWER CHECK change must preserve CONCEDED LINKS and replace ANSWER CHECK
  const b2Base = `${supCL}\n${r62749}`;
  const b2AcChange =
    'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon and overshadowing toward called Son of God names divine cause at birth." -- ANSWER: "which operates alongside biological Davidic fatherhood" -- MISSES -- [L1] Luke 1:35 "the power of the Highest shall overshadow thee" | [L2] episkiazo (G1982) | [L3] Acts 1:8 "after that the Holy Ghost is come upon you" | [L4] Because Luke 1:35 and Acts 1:8 use empowerment language rather than paternal denial, the answer fails to meet the press.';
  const b2Eval = gateEvaluateReply(
    b2Base,
    [{ gid: 'G1', kind: 'SELF-CONTRADICTION', src: 'E-GATE B7', key: 'E-B7|D|4', lines: [supCL, r62749], live: true, b7: g1B7 }],
    `GATE: G1 || CHANGE TO: ${b2AcChange} || Regraded MISSES.`,
    R44109,
  );
  const b2ForcedBase = 'D1 vs C5: CHALLENGER LINK BROKEN -- POINT: P1';
  const b2ForcedEval = gateEvaluateReply(
    b2ForcedBase,
    [{ gid: 'G5', kind: 'RULE K-G4', src: 'K re-read', key: 'RULE|K-G4|CHALLENGER|D1 VS C5', lines: [b2ForcedBase], live: true }],
    `GATE: G5 || KEEP || Prose. ${realForced}`,
    R44109,
  );
  assert(
    b2Eval.res[0].cured === true
    && b2Eval.T1.includes('CONCEDED LINKS:')
    && b2Eval.T1.includes('-- MISSES')
    && !b2Eval.T1.includes('-- MEETS')
    && b2ForcedEval.res[0].cured === true
    && b2ForcedEval.T1.includes(b2ForcedBase)
    && b2ForcedEval.T1.includes('FORCED: D1 vs C5'),
    'P2-9 (B2 gateLineFor + forced_add): E-GATE B7 ANSWER CHECK change preserves CONCEDED LINKS, and RULE K-G4 appends FORCED without clobbering collision line',
  );

  // B3 (pkgGDC dash normalization): dash-formatted CHANGE TO with internal `--` does NOT truncate on first `--`
  const b3SbLine = 'SENDBACK S3 -- CHANGE TO: ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS -- Reason here';
  const b3GateLine = 'GATE G5 -- CHANGE TO: ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES -- Gate reason';
  const b3Sb = parseSendBackReply(b3SbLine);
  const b3Gate = gateRead(b3GateLine);
  assert(
    b3Sb.S3?.to === 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS'
    && b3Sb.S3?.why === 'Reason here'
    && b3Gate.G5?.to === 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES'
    && b3Gate.G5?.why === 'Gate reason',
    'P2-10 (B3 pkgGDC): dash-formatted SENDBACK/GATE CHANGE TO preserves all internal `--` structural fields and splits only trailing reason',
  );

  // B4 (Ruling 411): FAILS checked directly against cited round rAns (independent verbatim phrase passes; fake phrase fails)
  const b4Indep = gateForcedCheck(
    x479,
    {
      ans: 'KEEP',
      to: '',
      why: 'FORCED: D1 vs C5 -- MEANS [CR3]: "Joseph and Mary are named husband and wife in the espousal" -- ANSWER [DR3]: "Requires male Davidic seed according to the flesh" -- FAILS: "fruit of the loins"',
      line: '',
    },
    R44109,
  );
  const b4FakeFails = gateForcedCheck(
    x479,
    {
      ans: 'KEEP',
      to: '',
      why: 'FORCED: D1 vs C5 -- MEANS [CR3]: "Joseph and Mary are named husband and wife in the espousal" -- ANSWER [DR3]: "Requires male Davidic seed according to the flesh" -- FAILS: "completely fabricated fails text not in DR3"',
      line: '',
    },
    R44109,
  );
  assert(
    b4Indep !== null && b4Indep.cured === true
    && b4FakeFails !== null && b4FakeFails.cured === false && /FAILS quote not found verbatim in DR3/.test(b4FakeFails.why),
    'P2-11 (B4 Ruling 411): gateForcedCheck verifies FAILS directly against cited round rAns (not substring of ANSWER)',
  );

  // B5 ([AUDIT v61] WORD precedence) + Rev 18 v2 F2/W1-1/F3 sync
  const b5Plain = 'RESULT: UNDERDETERMINED\n\n[AUDIT v61: ENGINE RESULT -- SEAT: sol; WORD: DEFENDER WINS; BROKEN LINES: 0]';
  const b5Parsed = await executeEdge('parse-judgment', {
    schema_version: SCHEMA_VERSION,
    input: { seat: 'sol', raw_payload: b5Plain },
  });
  const b5Data = b5Parsed.data as { summary: { verdict_tag: string | null; engine_result_word: string | null } };
  const b5Vt = b5Data.summary.verdict_tag;
  const f2Apostrophe = gateForcedSegs2024([`The defender's claim fails. ${realForced}`]);
  const f2SingleQuoted = gateForcedSegs2024([`Note. '${realForced}'`]);
  const f2CurlySingle = gateForcedSegs2024([`Note. \u2018${realForced}\u2019`]);
  const f2QuestionMark = gateForcedSegs2024([`Does this hold? ${realForced}`]);
  const f3Custom = eclGround('ANSWER CHECK: John 1:13 -- [DR3] -- MEANS: "foo" -- CUSTOM: bar');
  assert(
    b5Vt === 'DEFENDER WINS'
    && b5Data.summary.engine_result_word === 'DEFENDER WINS'
    && f2Apostrophe.length === 1
    && f2SingleQuoted.length === 0
    && f2CurlySingle.length === 0
    && f2QuestionMark.length === 0
    && /--\s*CUSTOM:\s*bar/.test(f3Custom) && !/"foo"/.test(f3Custom),
    'P2-12 (B5 + Rev 18 v2 F2/W1-1/F3): [AUDIT v61] WORD wins over raw RESULT:; apostrophe-safe single-quote & `. ` boundary; eclGround stops at next `--`',
  );

  // P3-1: Live Rev 18 W1-1 v5 plural-possessive + single-quote regression controls
  const w1Cases: Array<[string, number]> = [
    [`The word 'begotten' doesn't prove agency. ${realForced}`, 1],
    [`The phrase 'only Son' is the defender's anchor. ${realForced}`, 1],
    [`Both \u2018firstborn\u2019 and \u2018begotten\u2019 fail. ${realForced}`, 1],
    [`The word \u2018begotten\u2019 is the defender\u2019s anchor. ${realForced}`, 1],
    [`The judges' view fails. ${realForced}`, 1],
    [`'the judges' view. ${realForced}'`, 0],
    [`'the judges' View. ${realForced}'`, 0],
    [`\u2018the judges\u2019 view. ${realForced}\u2019`, 0],
  ];
  const w1AllOk = w1Cases.every(([txt, exp]) => gateForcedSegs2024([txt]).length === exp);
  assert(w1AllOk, `P3-1 (Rev 18 W1-1 v5): All ${w1Cases.length}/${w1Cases.length} plural-possessive and single-quote controls match live Rev 18 LIB[1776]`);

  // P3-2: Phase 3 HTTP Edge Function routes (cure-unwrap, sendback-apply, gate-evaluate) with fail-closed auth & x-output-sha256
  const p3Call = async (route: string, input: Record<string, unknown>) =>
    handleRequest(
      new Request(`https://edge.local/debate-engine-ts/v1/execute/${route}`, {
        method: 'POST',
        headers: { authorization: 'Bearer secret123', 'content-type': 'application/json' },
        body: JSON.stringify({ schema_version: SCHEMA_VERSION, input }),
      }),
      { authToken: 'secret123', engineSha: 'phase3-sha' },
    );
  const rCure = await p3Call('cure-unwrap', { operation: 'krul', raw_text: fencedJson });
  const rSb = await p3Call('sendback-apply', { operation: 'ruling_428', item_kind: 'RESULT DIFFERS', answer: { ans: 'KEEP' } });
  const rGate = await p3Call('gate-evaluate', { operation: 'ecl_check', line: `FORCED: X -- GROUND: ${grokLine}`, kjv_rows: kjvRows });
  const jCure = (await rCure.json()) as { ok: boolean; data: { T: string } };
  const jSb = (await rSb.json()) as { ok: boolean; data: { cured: boolean } };
  const jGate = (await rGate.json()) as { ok: boolean; data: { l1_check: { l1: string } } };
  assert(
    rCure.status === 200 && Boolean(rCure.headers.get('x-output-sha256')) && jCure.data.T === 'RULING -- keystone -- STANDS'
    && rSb.status === 200 && Boolean(rSb.headers.get('x-output-sha256')) && jSb.data.cured === true
    && rGate.status === 200 && Boolean(rGate.headers.get('x-output-sha256')) && jGate.data.l1_check.l1 === 'COUNTED',
    'P3-2 (HTTP Routes): cure-unwrap, sendback-apply, and gate-evaluate respond 200 + x-output-sha256 via index.ts',
  );

  // P3-3 (Advisory A1): non-array optional array fields return 422 INVALID_INPUT (never 500)
  const badSbItems = await p3Call('sendback-apply', { operation: 'parse', raw_reply: 'S1 || KEEP', items: 'not-an-array' });
  const badGateItems = await p3Call('gate-evaluate', { operation: 'evaluate_reply', base_text_t1: 'x', gate_items: 123 });
  const badKjvRows = await p3Call('gate-evaluate', { operation: 'ecl_check', line: 'x', kjv_rows: { bad: true } });
  const badB7Others = await p3Call('cure-unwrap', { operation: 'b7_cure', b7_item: { sid: 'S1', b7: g1B7 }, b7_answer: { ans: 'KEEP', why: 'x' }, b7_others: 'bad' });
  assert(
    badSbItems.status === 422 && badGateItems.status === 422 && badKjvRows.status === 422 && badB7Others.status === 422,
    'P3-3 (Advisory A1): non-array items/gate_items/kjv_rows/b7_others return 422 INVALID_INPUT cleanly',
  );
}

console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
