import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import {
  PANEL_DEADLINE_MS,
  PROVIDER_TIMEOUT_MS,
  SCHEMA_VERSION,
  SERVICE_VERSION,
  SUPPORTED_HANDLERS,
} from '../core/contracts.ts';
import {
  b7Cure,
  b7Diff,
  b7GRefs,
  b7Scan,
  b7SegClean,
  buildCureEnvelope,
  drvStripQ,
  krulText,
  rewriteVerdictSummary,
} from '../core/cure.ts';
import { isR398UnprovenPrefixLine, routeBatchRestItem, scanR398UnprovenPress } from '../core/r398.ts';
import { __RL } from '../core/rl.ts';
import {
  auditDefenderNewVerses,
  auditHeldRecordCap,
  checkRetrievalError,
  filterActiveGuards,
  parseDeclaredLinks,
  RC_CAP,
} from '../core/round_audit.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { executeHandler } from '../handlers/index.ts';
import { verifyAcxKeepQuote } from '../handlers/sendback_extract.ts';
import { handleRequest } from '../index.ts';
import {
  GEMINI_MAX_HOPS,
  GEMINI_MAX_OUT_TOKENS,
  reduceGeminiHops,
  sanitizeAnthropicBreakpoints,
  sanitizeProviderRequest,
  stripDirectModelPrefix,
  toDeterministicGrokUuid,
} from '../schemas/provider_adapter.ts';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const EDGE_DIR = path.join(ROOT, 'supabase/functions/debate-engine-ts');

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

console.log('=== DEBATE-ENGINE-TS PHASE 4 (REV 21..41 + REV41-META-CACHE) VERIFICATION SUITE ===');

// ----------------------------------------------------------------------------
// 0. Contracts & Timeout Constants
// ----------------------------------------------------------------------------
assert(
  /^0\.(?:[5-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION)
  && PROVIDER_TIMEOUT_MS === 1_500_000
  && PANEL_DEADLINE_MS === 1_560_000
  && SUPPORTED_HANDLERS.length >= 18,
  `P4-0: SERVICE_VERSION=${SERVICE_VERSION} (>=0.5.0), PROVIDER_TIMEOUT_MS=1500000, PANEL_DEADLINE_MS=1560000, ${SUPPORTED_HANDLERS.length} (>=18) handlers registered`,
);

// ----------------------------------------------------------------------------
// 1. Module 1: Provider & Cache Routing (REV41-META-CACHE + Anthropic 1h + Gemini Hops)
// ----------------------------------------------------------------------------
{
  const metaRes = sanitizeProviderRequest({
    fam: 'meta',
    model: 'meta/llama-test',
    stage: 'c4',
    cache_key: 'ODV1-45137-u7aepg9c:challenger:very_long_key_that_exceeds_sixty_four_characters_123456789',
    body: { messages: [{ role: 'user', content: 'hi' }] },
  });
  assert(
    metaRes.model === 'llama-test'
    && typeof metaRes.req_body.prompt_cache_key === 'string'
    && (metaRes.req_body.prompt_cache_key as string).length === 64
    && metaRes.req_body.prompt_cache_retention === '24h',
    'P4-M1a: Meta direct strips meta/ prefix, sets prompt_cache_key (<=64c) and prompt_cache_retention=24h',
  );

  // Anthropic 1h TTL + OneShot strip + TerminalTail explicit sys mark + Breakpoint cap
  const anthNormal = sanitizeProviderRequest({
    fam: 'anthropic',
    model: 'claude-test',
    stage: 'd1',
    body: {
      system: 'Base sys',
      messages: [
        { role: 'system', content: 'Extra sys folded to user' },
        { role: 'user', content: [{ type: 'text', text: 'u1', cache_control: { type: 'ephemeral' } }] },
      ],
    },
  });
  const anthOneShot = sanitizeProviderRequest({
    fam: 'anthropic',
    model: 'claude-test',
    stage: 'synthesis',
    body: {
      system: [{ type: 'text', text: 'S', cache_control: { type: 'ephemeral', ttl: '1h' } }],
      messages: [{ role: 'user', content: [{ type: 'text', text: 'U', cache_control: { type: 'ephemeral' } }] }],
    },
  });
  const anthTail = sanitizeProviderRequest({
    fam: 'anthropic',
    model: 'claude-test',
    stage: 'late_gate',
    body: {
      system: 'Sys tail',
      messages: [{ role: 'user', content: 'U' }],
    },
  });
  const sysBlocks = [
    { type: 'text', text: 's0', cache_control: { type: 'ephemeral', ttl: '1h' } },
    { type: 'text', text: 's1', cache_control: { type: 'ephemeral' } },
    { type: 'text', text: 's2', cache_control: { type: 'ephemeral', ttl: '1h' } },
    { type: 'text', text: 's3', cache_control: { type: 'ephemeral' } },
  ];
  const msgBlocks = [
    { role: 'user', content: [{ type: 'text', text: 'm0', cache_control: { type: 'ephemeral' } }] },
  ];
  sanitizeAnthropicBreakpoints(sysBlocks, msgBlocks, { type: 'ephemeral', ttl: '1h' }, null);
  const explicitCount =
    sysBlocks.filter(b => 'cache_control' in b).length +
    msgBlocks[0].content.filter(b => 'cache_control' in b).length;
  const anthNormalMsgs = anthNormal.req_body.messages as Array<{ role: string; content: Array<{ text?: string }> }>;
  assert(
    (anthNormal.req_body.cache_control as { ttl?: string })?.ttl === '1h'
    && Array.isArray(anthNormalMsgs)
    && anthNormalMsgs.length === 1
    && anthNormalMsgs[0].role === 'user'
    && Array.isArray(anthNormalMsgs[0].content)
    && anthNormalMsgs[0].content.some(b => b.text === 'u1')
    && anthNormalMsgs[0].content.some(b => b.text === 'Extra sys folded to user')
    && anthOneShot.is_one_shot
    && !('cache_control' in anthOneShot.req_body)
    && !(anthOneShot.req_body.system as Array<Record<string, unknown>>)[0].cache_control
    && anthTail.is_terminal_tail
    && !('cache_control' in anthTail.req_body)
    && Boolean((anthTail.req_body.system as Array<Record<string, unknown>>)[0].cache_control)
    && explicitCount === 3,
    'P4-M1b: Anthropic 1h TTL, extra-sys folded into merged user turn, OneShot strip, TerminalTail explicit sys mark, and 3-explicit breakpoint cap',
  );

  // B2(a): all 8 direct vendor prefix strips + Anthropic dot-to-dash version normalization
  const stripOk =
    stripDirectModelPrefix('anthropic', 'anthropic/claude-sonnet-4.6') === 'claude-sonnet-4-6'
    && stripDirectModelPrefix('openai', 'openai/gpt-test') === 'gpt-test'
    && stripDirectModelPrefix('gemini', 'google/models/gemini-test') === 'gemini-test'
    && stripDirectModelPrefix('grok', 'x-ai/grok-test') === 'grok-test'
    && stripDirectModelPrefix('deepseek', 'deepseek/ds-test') === 'ds-test'
    && stripDirectModelPrefix('mimo', 'xiaomi/mimo-test') === 'mimo-test'
    && stripDirectModelPrefix('qwen', 'qwen/qwen-test') === 'qwen-test'
    && stripDirectModelPrefix('meta', 'meta/llama-test') === 'llama-test';
  // B2(b): OpenAI direct sets prompt_cache_retention = '24h'
  const oaDirect = sanitizeProviderRequest({
    fam: 'openai',
    model: 'openai/gpt-test',
    stage: 'panel',
    cache_key: 'ODV1-45137:judge:seat1',
    body: { messages: [{ role: 'user', content: 'hi' }] },
  });
  // B2(c): OpenRouter anthropic/* late_gate emits explicit 1h mark on system & omits top-level cache_control
  const orAnthTail = sanitizeProviderRequest({
    fam: 'openrouter',
    model: 'anthropic/claude-test',
    stage: 'late_gate',
    cache_key: 'ODV1-45137:judge:seat1',
    body: {
      messages: [
        { role: 'system', content: 'Sys prompt' },
        { role: 'user', content: 'Gate prompt' },
      ],
    },
  });
  const orAnthTailSys = (orAnthTail.req_body.messages as Array<{ content: Array<Record<string, unknown>> }>)[0].content[0];
  assert(
    stripOk
    && oaDirect.model === 'gpt-test' && oaDirect.req_body.prompt_cache_retention === '24h'
    && !('cache_control' in orAnthTail.req_body)
    && (orAnthTailSys.cache_control as { ttl?: string })?.ttl === '1h',
    'P4-M1f (B2): all 8 direct vendor prefix strips, OpenAI 24h retention, and OpenRouter anthropic/* late_gate explicit 1h sys mark',
  );

  // OpenRouter session_id + configurable azure ignore + Grok conv_id
  const orRes = sanitizeProviderRequest({
    fam: 'openrouter',
    model: 'vendor/custom-model',
    stage: 'panel',
    cache_key: 'ODV1-45137:judge:seat1',
    azure_ignore_models: ['vendor/custom-model'],
    body: { messages: [{ role: 'user', content: 'hi' }] },
  });
  const grokRes = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-test',
    stage: 'd3',
    cache_key: 'ODV1-45137:defender:grok',
    body: { messages: [{ role: 'user', content: 'hi' }], prompt_cache_key: 'stale' },
  });
  const expectedGrokUuid = toDeterministicGrokUuid('ODV1-45137:defender:grok');
  assert(
    orRes.req_body.session_id === 'ODV1-45137:judge:seat1'
    && JSON.stringify(orRes.req_body.provider) === '{"ignore":["azure"]}'
    && grokRes.conv_id === expectedGrokUuid
    && grokRes.headers?.['x-grok-conv-id'] === expectedGrokUuid
    && grokRes.req_body.prompt_cache_key === expectedGrokUuid
    && grokRes.req_body.store === false
    && Array.isArray(grokRes.req_body.input)
    && !('messages' in grokRes.req_body)
    && !('max_tokens' in grokRes.req_body)
    && grokRes.req_body.max_output_tokens === 8192,
    'P4-M1c: OpenRouter session_id + configurable azure_ignore_models; Grok /v1/responses deterministic UUID prompt_cache_key & x-grok-conv-id (Wave E)',
  );

  // Gemini multi-hop continuation reducer
  const gemHops = reduceGeminiHops([
    {
      model: 'gemini-test',
      candidates: [{ content: { parts: [{ thought: true, text: 'hidden' }, { text: 'Part1 ' }] }, finishReason: 'CONTINUATION', continuationToken: 'tok1' }],
      usageMetadata: { promptTokenCount: 1000, cachedContentTokenCount: 800, candidatesTokenCount: 500, thoughtsTokenCount: 200 },
      cost_usd: 0.01,
    },
    {
      model: 'gemini-test',
      candidates: [{ content: { parts: [{ text: 'Part2' }] }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 1000, cachedContentTokenCount: 900, candidatesTokenCount: 400, thoughtsTokenCount: 100 },
      cost_usd: 0.02,
    },
  ]);
  assert(
    GEMINI_MAX_HOPS === 4 && GEMINI_MAX_OUT_TOKENS === 262_144
    && gemHops.text === 'Part1 Part2'
    && gemHops.hops === 2
    && gemHops.finish_reason === 'stop'
    && gemHops.usageMetadata.cachedContentTokenCount === 1700
    && gemHops.usageMetadata.thoughtsTokenCount === 300
    && gemHops.cost_usd === 0.03,
    'P4-M1d: Gemini multi-hop continuation accumulates !thought text, usageMetadata, and cost_usd across hops',
  );

  // Cure envelope pool_seat + scope
  const cureSingle = buildCureEnvelope({
    who: 'single',
    seat: 'seat_a',
    pool_seat: 'pool_a',
    fam: 'openai',
    jidx: 0,
    model: 'test-model',
    run_token: 'ODV1-45137-u7aepg9c',
    items: [],
    body: { messages: [] },
  });
  assert(
    cureSingle.prompt_cache_key === 'ODV1-45137-u7aepg9c:single:pool_a'
    && cureSingle.pool_seat === 'pool_a'
    && cureSingle.cure.pool_seat === 'pool_a',
    'P4-M1e: buildCureEnvelope carries pool_seat and single/judge scope into prompt_cache_key',
  );
}

// ----------------------------------------------------------------------------
// 2. Module 2: RC_CAP 49 + Retrieval Check + P6b New Verses + Declared Links on Run 45137
// ----------------------------------------------------------------------------
{
  assert(RC_CAP === 49, 'P4-M2a: RC_CAP === 49');

  let threwOracle = false;
  try {
    checkRetrievalError({
      run_token: 'ODV1-45137-u7aepg9c',
      has_oracle_seat: true,
      items: [{ code: 'PGRST202', message: 'function not found' }],
    });
  } catch {
    threwOracle = true;
  }
  const nonOracle = checkRetrievalError({
    run_token: 'ODV1-45137-u7aepg9c',
    has_oracle_seat: false,
    items: [{ code: 'PGRST202', message: 'function not found' }],
  });
  assert(
    threwOracle && Boolean(nonOracle.retrieval_error?.includes('PGRST202')),
    'P4-M2b: checkRetrievalError fails closed for Oracle runs on {code,message} without id',
  );

  const guardsFiltered = filterActiveGuards([
    { id: 1, active: true, compaction_read: false },
    { id: 2, active: false, compaction_read: true },
    { id: 3, active: false, compaction_read: false },
  ]);
  const capAudit = auditHeldRecordCap({ rc_count: 49, rc_raw_count: 52, rc_dropped_labels: ['S1', 'S2', 'S3'] });
  assert(
    guardsFiltered.length === 2
    && capAudit.audit_lines.length === 1
    && /HELD RECORD CAP.*RAW: 52; KEPT: 49; DROPPED \(3\)/.test(capAudit.audit_lines[0]),
    'P4-M2c: filterActiveGuards includes compaction_read=true; auditHeldRecordCap emits cap audit line',
  );

  const c1 = fs.readFileSync(path.join(ROOT, 'inputs/run_45137/C1_claude_r1.txt'), 'utf8');
  const c2 = fs.readFileSync(path.join(ROOT, 'inputs/run_45137/C2_claude_r2.txt'), 'utf8');
  const d1 = fs.readFileSync(path.join(ROOT, 'inputs/run_45137/D1_engine_r1.txt'), 'utf8');
  const d3 = fs.readFileSync(path.join(ROOT, 'inputs/run_45137/D3_engine_r3.txt'), 'utf8');
  const d4 = fs.readFileSync(path.join(ROOT, 'inputs/run_45137/D4_defender_r4.txt'), 'utf8');
  // Uncrossed §27 mapping: C1/C2/D3/D4 = Defender; D1 = Challenger.
  const p6b = auditDefenderNewVerses({ r1: c1, r2: c2, r3: d3, r4: d4 });
  const declD = parseDeclaredLinks(c1, 'D');
  const declC = parseDeclaredLinks(d1, 'C');
  assert(
    p6b.unique_total > 0
    && p6b.rounds.R1.new_count > 0
    && /^\[AUDIT: DEFENDER NEW VERSES \(P6b, record-only\)/.test(p6b.audit_line)
    && declD.length >= 6
    && declC.length >= 6,
    `P4-M2d (Run 45137): P6b audit (${p6b.unique_total} unique verses) + parseDeclaredLinks (D=${declD.length}, C=${declC.length}) succeed on real Run 45137 rounds`,
  );
}

// ----------------------------------------------------------------------------
// 3. Module 3: BUG-45081-2 Dedup + RL UNPROVEN + B7 segClean/bnsLocked + BUG-45081-3 + R398 + Batch Rest
// ----------------------------------------------------------------------------
{
  // BUG-45081-2 on REAL Run 45137 rounds (uncrossed: cr1..cr3 = Defender, gr1/gr2/dr3 = Challenger)
  const drRow = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45137/debate_results.json'), 'utf8')) as Record<string, string>;
  const ac45137 = runAssumeCheckBuild({
    init_seats: { run_token: drRow.run_token },
    resolve_seats: { enforcer: { api_model: 'openai/enforcer-test', max_tokens: 16000 } },
    rounds: {
      cr1: drRow.claude_r1,
      cr2: drRow.claude_r2,
      cr3: drRow.engine_r3,
      gr1: drRow.engine_r1,
      gr2: drRow.engine_r2,
      dr3: drRow.challenger_r3,
    },
  });
  const firstAc = ac45137[0];
  const r2Items45137 = firstAc.prem.filter(p => (p as Record<string, unknown>).r2 === true);
  // Negative control: when CR3 has NO challenger premises, CR2 r2:true premises MUST still be emitted (ASK 525 fallback)!
  const acFallback = runAssumeCheckBuild({
    init_seats: { run_token: 'TEST-ASK525' },
    resolve_seats: { enforcer: { api_model: 'openai/enforcer-test', max_tokens: 16000 } },
    rounds: {
      cr1: drRow.claude_r1,
      cr2: drRow.claude_r2,
      cr3: 'NO CHALLENGER PREMISES HERE',
      gr1: drRow.engine_r1,
      gr2: drRow.engine_r2,
      dr3: drRow.challenger_r3,
    },
  });
  const r2Fallback = acFallback[0].prem.filter(p => (p as Record<string, unknown>).r2 === true);
  assert(
    !firstAc.acx_skip && r2Items45137.length === 0 && r2Fallback.length > 0,
    `P4-M3a (BUG-45081-2, Run 45137): 0 duplicate CR2 r2:true premises when CR3 has items (${firstAc.prem.length} total); ASK 525 fallback emits ${r2Fallback.length} when CR3 has none`,
  );

  // __RL UNPROVEN prefix strip (LIB[277])
  const rlParsed = __RL.readLines(
    'ANSWER CHECK: Matthew 1:18 -- [CR3] -- UNPROVEN -- MEANS: "Espousal timing" -- ANSWER: "Text states before coming together" -- MEETS',
  ) as Array<{ fields?: { unprovenPrefix?: boolean; grade?: string } }>;
  assert(
    rlParsed.length === 1 && rlParsed[0].fields?.unprovenPrefix === true && rlParsed[0].fields?.grade === 'MEETS',
    'P4-M3b (LIB[277]): __RL strips leading UNPROVEN prefix before MEANS and sets unprovenPrefix=true',
  );

  // B7 segClean / gRefs + bnsLocked + drvStripQ + BUG-45081-3 rewriteVerdictSummary
  const segSample = 'Premise 2 UNEXHIBITED on Matthew 1:25, while Luke 1:35 meets the press; not on John 1:14.';
  const cleaned = b7SegClean(segSample);
  const grefs = [...b7GRefs(segSample)];
  const bnsRes = b7Cure(
    { sid: 'S1', b7: { side: 'DEFENDER', n: 2, refs: ['matthew 1:25'], verses: 'Matthew 1:25', round: 'CR' } },
    { ans: 'CHANGE', to: 'CONCEDED LINKS: 0 -- all premises spared.' },
    [],
    true,
  );
  const stripped = drvStripQ('Line says "unanswered" in quote but holds firm.');
  const svRewritten = rewriteVerdictSummary(
    'HELD -- Defense stands across all links.\nRESULT: BROKEN',
    'HELD',
    'BROKEN',
  );
  assert(
    grefs.length === 1 && grefs[0] === 'matthew 1:25' && !cleaned.includes('Luke 1:35')
    && bnsRes.status === 'UNCURED' && /both_not_stated/.test(bnsRes.why)
    && !/unanswered/.test(stripped)
    && svRewritten.changed && /^VERDICT SUMMARY: BROKEN \(superseded original held summary/.test(svRewritten.text),
    'P4-M3c (LIB[2493/2494/532/1548]): b7SegClean/b7GRefs, bnsLocked refusal, drvStripQ, and BUG-45081-3 rewriteVerdictSummary',
  );

  // B1: R398 detects BOTH ledger-matched AND leading -- UNPROVEN ... -- MISSES/FAILS (Run 45081 Hydrogen 1327 Matthew 1:25)
  const run45081Line =
    'ANSWER CHECK: Matthew 1:25 -- [CR3] -- UNPROVEN, not a witness per ledger (ruling 398) -- MEANS: "Knew her not till" -- ANSWER: "Bounded to pregnancy" -- MISSES';
  const r398Hits = scanR398UnprovenPress(
    'ANSWER CHECK: Isaiah 7:14 -- [CR3] -- MEANS: "test" -- ANSWER: "test" -- MISSES\n' +
    run45081Line + '\n' +
    'ANSWER CHECK: Luke 1:35 -- [CR3] -- UNPROVEN -- MEANS: "test" -- ANSWER: "test" -- UNPROVEN',
    [
      { side: 'DEFENDER', premise: 1, verse_key: 'Isaiah 7:14', raw_ref: 'Isaiah 7:14' },
    ],
  );
  const brGem = routeBatchRestItem({ fam: 'gemini', run_token: 'ODV1-45137', cache_suffix: 'enf_e', body: { contents: [], _f04: true, prompt_cache_key: 'x' } });
  const brOa = routeBatchRestItem({ fam: 'openai', run_token: 'ODV1-45137', cache_suffix: 'close_c', body: { messages: [] } });
  // B4: verifyAcxKeepQuote (every segment verified on word boundaries, total words >=4, same-clause names + -ic stem)
  const acxOk = verifyAcxKeepQuote(
    'seed of David ... the flesh',
    ['Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh'],
    'Davidic seed according to the flesh',
  );
  const acxFabPrefix = verifyAcxKeepQuote(
    'made up fabrication ... according to the flesh',
    ['Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh'],
    'Davidic seed according to the flesh',
  );
  const acxCrossClause = verifyAcxKeepQuote(
    'Joseph was a carpenter in Nazareth; Mary went to Bethlehem in Judea',
    ['Joseph was a carpenter in Nazareth; Mary went to Bethlehem in Judea'],
    'Joseph knew Mary',
  );
  const acxSameClause = verifyAcxKeepQuote(
    'Joseph took unto him Mary his wife in Bethlehem',
    ['Joseph took unto him Mary his wife in Bethlehem'],
    'Joseph knew Mary',
  );
  assert(
    r398Hits.length === 2
    && r398Hits.some(h => h.verse_key === 'Isaiah 7:14')
    && r398Hits.some(h => h.verse_key === 'Matthew 1:25')
    && isR398UnprovenPrefixLine(run45081Line)
    && brGem.route_idx === 3 && !('_f04' in brGem.body) && !('prompt_cache_key' in brGem.body)
    && brOa.route_idx === 0 && brOa.body.prompt_cache_key === 'ODV1-45137:close_c'
    && acxOk.matched && !acxFabPrefix.matched && !acxCrossClause.matched && acxSameClause.matched,
    'P4-M3d (B1/B4): R398 catches Run 45081 Hydrogen 1327 -- UNPROVEN ... -- MISSES, Batch Rest 4-way, and acx531 enforces every-segment + same-clause BUG-44939-2 guard',
  );
}

// ----------------------------------------------------------------------------
// 4. Module 4: partial-judgments-collect (Real Run 45137 judgments + empty minimax4 skip)
// ----------------------------------------------------------------------------
{
  const j45137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45137/debate_judgments.json'), 'utf8')) as Array<Record<string, unknown>>;
  const pjcRes = await executeHandler('partial-judgments-collect', {
    schema_version: SCHEMA_VERSION,
    input: {
      dry: false,
      debate_id: 45137,
      written_slots: [0],
      raw_slots: [
        { seat: String(j45137[0].judge_seat), api_model: String(j45137[0].judge_api_model), raw_response: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(j45137[0]) } }] } },
        { seat: String(j45137[1].judge_seat), api_model: String(j45137[1].judge_api_model), raw_response: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ ...j45137[1], conceded_split: { defender: 0, challenger: 6 } }) } }] } },
        { seat: 'empty_seat', api_model: 'empty-model', raw_response: { choices: [{ finish_reason: 'length', message: { content: null } }] } },
      ],
    },
  });
  const d = pjcRes.data as { has_valid: boolean; count: number; bodies: string[]; seats: string[]; source: string };
  const rescuedPayload = JSON.parse(d.bodies[0]).payload as Record<string, unknown>;
  assert(
    d.has_valid && d.count === 1 && d.seats[0] === String(j45137[1].judge_seat) && d.source === 'raw_slots'
    && rescuedPayload.drv_uncured === null
    && rescuedPayload.finish_reason === 'stop'
    && Boolean(rescuedPayload.conceded_split),
    `P4-M4 (B3, Run 45137): partial-judgments-collect rescues valid seat (${d.seats[0]}) with drv_uncured=null, finish_reason='stop', and conceded_split`,
  );
}

// ----------------------------------------------------------------------------
// 5. Module 5: call-costs-collect (All 5 Provider Families + ASK 632 Overlap + Dedup)
// ----------------------------------------------------------------------------
{
  const ccRes = await executeHandler('call-costs-collect', {
    schema_version: SCHEMA_VERSION,
    input: {
      calls: [
        { node_name: 'GemCall', responseId: 'g1', modelVersion: 'gemini-test', usageMetadata: { promptTokenCount: 10000, cachedContentTokenCount: 7000, candidatesTokenCount: 1200, thoughtsTokenCount: 800 } },
        { node_name: 'AnthCall', id: 'a1', model: 'claude-test', usage: { input_tokens: 500, output_tokens: 300, cache_read_input_tokens: 4000, cache_creation_input_tokens: 1500, cache_creation: { ephemeral_1h_input_tokens: 1000 } } },
        { node_name: 'ORCall', id: 'o1', model: 'vendor/or-test', usage: { prompt_tokens: 5000, completion_tokens: 400, prompt_tokens_details: { cached_tokens: 3000, cache_write_tokens: 3000 }, cost: 0.12, is_byok: true, cost_details: { upstream_inference_cost: 0.03 } } },
        { node_name: 'ORCallDup', id: 'o1', model: 'vendor/or-test', usage: { prompt_tokens: 5000, completion_tokens: 400, cost: 0.12 } },
        { node_name: 'OABareO3', id: 'o3id', model: 'o3', usage: { prompt_tokens: 1000, completion_tokens: 100, prompt_tokens_details: { cached_tokens: 400, cache_write_tokens: 100 } } },
        { node_name: 'OAChatPrefix', id: 'cgid', model: ['chat', 'gpt-4o-latest'].join(''), usage: { prompt_tokens: 1000, completion_tokens: 100, prompt_tokens_details: { cached_tokens: 400, cache_write_tokens: 100 } } },
      ],
      early_alt_saves: [
        { node_name: 'Get Early Alternate Save', payload_sha: 'sha_ea_1', reply: { node_name: 'ea', model: 'openai/gpt-test-oa', usage: { prompt_tokens: 2000, completion_tokens: 100, prompt_tokens_details: { cached_tokens: 1500, cache_write_tokens: 999 } } } },
      ],
    },
  });
  const d = ccRes.data as {
    calls: Array<Record<string, unknown>>;
    dedup_count: number;
    totals: { input_tokens: number; cache_read_tokens: number; cache_write_tokens: number; output_tokens: number; billed_cost_usd: number };
  };
  const gem = d.calls[0];
  const anth = d.calls[1];
  const orC = d.calls[2];
  const oaO3 = d.calls[3];
  const oaChat = d.calls[4];
  const oaEa = d.calls[5];
  assert(
    d.calls.length === 6 && d.dedup_count === 1
    && gem.f === 'gemini' && gem.i === 3000 && gem.cr === 7000 && gem.o === 2000
    && anth.f === 'anthropic' && anth.w1 === 1000 && anth.w5 === 500
    && orC.f === 'openrouter' && orC.ov === 1 && orC.i === 2000 && orC.b === 0.15
    && oaO3.f === 'openai' && oaO3.w5 === 0 && oaO3.i === 600
    && oaChat.f === 'openai' && oaChat.w5 === 0 && oaChat.i === 600
    && oaEa.f === 'openai' && oaEa.w5 === 0 && oaEa.i === 500
    && d.totals.billed_cost_usd === 0.15,
    'P4-M5 (B5): call-costs-collect normalizes Gemini/Anthropic/OpenRouter(BYOK+ASK632 ov=1)/OpenAI-direct (incl. bare o3 & chatgpt-*) and deduplicates',
  );
}

// ----------------------------------------------------------------------------
// 6. Real Run 45137 Stored-Text Replay + Live Rev 41 VM Parity (operational_doc §27)
// ----------------------------------------------------------------------------
{
  const dr45137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45137/debate_results.json'), 'utf8')) as Record<string, unknown>;
  const j45137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45137/debate_judgments.json'), 'utf8')) as Array<Record<string, unknown>>;
  const rounds45137 = {
    CR1: String(dr45137.claude_r1 || ''),
    CR2: String(dr45137.claude_r2 || ''),
    CR3: String(dr45137.engine_r3 || ''),
    CR4: String(dr45137.defender_r4 || ''),
    DR1: String(dr45137.engine_r1 || ''),
    DR2: String(dr45137.engine_r2 || ''),
    DR3: String(dr45137.challenger_r3 || ''),
    DR4: String(dr45137.challenger_r4 || ''),
  };

  // Load live Rev 41 Shared Library B7.scan + krulText in VM for direct parity check
  const C = require(path.join(ROOT, 'tools/libcore.js'));
  const wf41 = C.loadWorkflow(fs.readFileSync(path.join(ROOT, 'live_snapshots/wf_main_rev41_readback.json'), 'utf8')).wf;
  const parts41 = C.splitLib(wf41.nodes.find((n: { name: string }) => n.name === 'Shared Library').parameters.jsCode);
  const makeSb = () => {
    const stub = () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] });
    return vm.createContext({
      console, Buffer, URL, Date, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
      parseInt, parseFloat, isNaN, isFinite,
      $input: { first: () => ({ json: {} }), all: () => [] }, $: stub, $execution: { id: 'p4' }, __out: null,
    });
  };
  const gateSrc = C.rebuild(parts41.lines, parts41.map['Gate Record']);
  const gIdx = gateSrc.indexOf('const PASS=dlu523RR(');
  const gTail = gateSrc.lastIndexOf('\nfunction __af330');
  const gCtx = makeSb();
  vm.runInContext(`${gateSrc.slice(0, gIdx)}\n${gateSrc.slice(gTail)}\n;__out = { B7 };`, gCtx);
  const ppSrc = C.rebuild(parts41.lines, parts41.map['Panel Payloads']);
  const pCtx = makeSb();
  vm.runInContext(`${ppSrc.slice(0, ppSrc.indexOf('P.judges.forEach('))}\n;__out = { krulText };`, pCtx);

  let all45137Ok = true;
  for (const row of j45137) {
    const raw = String(row.verdict_raw || '');
    const pj = await executeHandler('parse-judgment', {
      schema_version: SCHEMA_VERSION,
      input: { seat: String(row.judge_seat), raw_payload: raw, rounds: rounds45137 },
    });
    const d = pj.data as {
      valid: boolean;
      summary: {
        verdict_tag: string | null;
        defense_standing: string | null;
        challenge_standing: string | null;
        conceded_links: number | null;
        challenger_conceded_links: number | null;
      };
    };
    const tsT = krulText(raw).T;
    const liveT = pCtx.__out.krulText(raw).T;
    const tsB7 = b7Scan(tsT, rounds45137).map(x => `${x.sd}|${x.n}|${[...x.refs].sort().join(',')}`).sort();
    const liveB7 = gCtx.__out.B7.scan(liveT, rounds45137).map((x: { sd: string; n: number; refs: string[] }) => `${x.sd}|${x.n}|${[...x.refs].sort().join(',')}`).sort();

    const ok =
      d.valid
      && d.summary.verdict_tag === row.verdict_tag
      && d.summary.defense_standing === row.defense_standing
      && d.summary.challenge_standing === row.challenge_standing
      && d.summary.conceded_links === row.conceded_links
      && d.summary.challenger_conceded_links === row.challenger_conceded_links
      && tsT === liveT
      && JSON.stringify(tsB7) === JSON.stringify(liveB7);
    if (!ok) {
      all45137Ok = false;
      console.error('Run 45137 mismatch on seat:', row.judge_seat, d.summary, { tsB7, liveB7 });
    }
  }

  const sp = await executeHandler('score-panel', {
    schema_version: SCHEMA_VERSION,
    input: {
      run_token: String(dr45137.run_token),
      judgments: j45137.map(j => ({
        seat: String(j.judge_seat),
        framework_verdict: String(j.verdict_tag),
        defense_standing: String(j.defense_standing),
        challenge_standing: String(j.challenge_standing),
        conceded_links: Number(j.conceded_links ?? 0),
        challenger_conceded_links: Number(j.challenger_conceded_links ?? 0),
        removed: false,
      })),
    },
  });
  const spd = sp.data as { panel_verdict: string; outcome: string; seated_count: number };
  assert(
    all45137Ok && spd.panel_verdict === 'BROKEN' && spd.outcome === 'UNDERDETERMINED' && spd.seated_count === 3,
    'P4-6 (Run 45137 §27 Stored-Field & Rev 41 VM Parity): 3/3 seats (1329/1330/1331) 100% exact on stored fields, krulText, B7.scan, and BROKEN 3-0 UNDERDETERMINED score-panel',
  );
}

// ----------------------------------------------------------------------------
// 7. HTTP Router Smoke + Full Static Guardrails across ALL new Phase 4 files
// ----------------------------------------------------------------------------
{
  const req = new Request('https://edge.local/debate-engine-ts/v1/execute/provider-route', {
    method: 'POST',
    headers: { authorization: 'Bearer p4tok', 'content-type': 'application/json' },
    body: JSON.stringify({
      schema_version: SCHEMA_VERSION,
      input: { operation: 'sanitize', fam: 'meta', model: 'meta/test-m', stage: 'c4', cache_key: 'k1', body: { messages: [] } },
    }),
  });
  const res = await handleRequest(req, { authToken: 'p4tok', engineSha: 'p4sha' });
  const body = (await res.json()) as { ok: boolean; data: { req_body: { prompt_cache_retention: string } } };
  assert(
    res.status === 200 && body.ok && body.data.req_body.prompt_cache_retention === '24h',
    'P4-7a: Authenticated HTTP POST /debate-engine-ts/v1/execute/provider-route returns 200',
  );

  const newPhase4Files = [
    'core/round_audit.ts',
    'core/r398.ts',
    'handlers/provider_route.ts',
    'handlers/round_audit.ts',
    'handlers/partial_judgments.ts',
    'handlers/call_costs.ts',
  ];
  const modelHardcodeRx = /\b(?:qwen4max|grok-4|gpt-5|gpt-6|claude-opus|claude-sonnet|gemini-2\.5|deepseek-chat|sol62|chatgpt)\b/i;
  const badModel = newPhase4Files.filter(f => modelHardcodeRx.test(fs.readFileSync(path.join(EDGE_DIR, f), 'utf8')));
  const badHygiene = newPhase4Files.filter(f => {
    const s = fs.readFileSync(path.join(EDGE_DIR, f), 'utf8');
    return s.includes('\r') || s.includes('\u2014');
  });
  assert(
    badModel.length === 0 && badHygiene.length === 0,
    `P4-7b: Zero model hardcoding (S3), zero CR, and zero em dashes across all ${newPhase4Files.length} new Phase 4 runtime modules`,
  );
}

console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
