import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { executeHandler as executeLegacy } from '../../../../engine_service/src/handlers/index.ts';
import { SCHEMA_VERSION, sha256Hex } from '../core/contracts.ts';
import { md5Hex } from '../core/text_utils.ts';
import { executeHandler as executeEdge } from '../handlers/index.ts';
import { handleRequest } from '../index.ts';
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

  // B6: quorum < 2 seated must return NO VERDICT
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
    qd.seated_count === 1 && qd.removed_count === 2 && qd.panel_verdict === 'NO VERDICT' && qd.outcome === 'NO VERDICT',
    'T3c (B6): score-panel returns NO VERDICT when seated_count < 2 (quorum enforced)',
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
  // Procedural DG-61 (neutral chain-is-proof method citation in ported assume_check_build.ts) is excluded from doctrinal arming check;
  // all doctrinal DGs and corpus tables are strictly forbidden across all runtime files.
  const DOCTRINAL_NEUT_RX = /\b(?:DG-(?!61\b)\d+|drift_guards|kb_sights|kb_conclusions|Lo-ammi|Hellenistai|Biological Father)\b/i;
  const REASON_RX = /\b(?:reasoning_effort|thinking_budget|"reasoning"\s*:|reasoning\s*:\s*\{)/i;

  for (const f of runtimeFiles) {
    const src = fs.readFileSync(f, 'utf8');
    const rel = path.relative(EDGE_DIR, f).replace(/\\/g, '/');
    if (/from\s+['"]node:/.test(src) || /require\s*\(\s*['"]node:/.test(src)) nodeImports.push(rel);
    if (DOCTRINAL_NEUT_RX.test(src)) neutralityHits.push(rel);
    if (rel !== 'handlers/assume_check_build.ts' && /\bDG-\d+\b/i.test(src)) newModuleDgHits.push(rel);
    if (REASON_RX.test(src)) reasoningHits.push(rel);
  }
  assert(nodeImports.length === 0, `T7a: Zero node:* imports across all ${runtimeFiles.length} runtime TS files`);
  assert(neutralityHits.length === 0, `T7b1: Rulings 382/383 zero doctrinal DG/corpus exposure across all ${runtimeFiles.length} runtime TS files`);
  assert(newModuleDgHits.length === 0, `T7b2: Zero DG-* citations of any kind in all new Phase 1 modules (${runtimeFiles.length - 1} files)`);
  assert(reasoningHits.length === 0, `T7c: 04.0 NO REASONING FIELD clean across all ${runtimeFiles.length} runtime TS files`);
}

console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
