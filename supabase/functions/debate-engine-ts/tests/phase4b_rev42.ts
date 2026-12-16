import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CURE_CALL_TIMEOUT_MS,
  DIRECT_CALL_TIMEOUT_MS,
  PROVIDER_TIMEOUT_MS,
  SCHEMA_VERSION,
  SERVICE_VERSION,
  SUPPORTED_HANDLERS,
} from '../core/contracts.ts';
import {
  auditForwardQuotedAbove,
  buildChallengerR3RoleAnchor,
  extractDeclaredChainBlock,
  REV42_CHALLENGER_PROMPT_RULES,
  REV42_ORACLE_PROMPT_RULES,
} from '../core/prompt_rules.ts';
import { sbApply, syncResultTrailerLine } from '../core/sendback.ts';
import { runCallCostsCollect } from '../handlers/call_costs.ts';
import { runPanelCheck } from '../handlers/panel_check.ts';
import { collectPanelEmptyRetries, planPanelEmptyRetries } from '../handlers/panel_empty_retry.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { handleRequest } from '../index.ts';
import { appendGeminiAgreementTail, sanitizeProviderRequest } from '../schemas/provider_adapter.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string, detail?: string): void {
  if (cond) {
    passed++;
    console.log(`PASS  ${label}`);
  } else {
    failed++;
    console.error(`FAIL  ${label}${detail ? ` :: ${detail}` : ''}`);
  }
}

async function run(): Promise<void> {
  console.log('=== TRUTH Debate Engine TS — Phase 4b Rev 42 Parity Suite (v0.6.0) ===');

  // ---------------------------------------------------------------------------
  // 0. Service version & handler registration
  // ---------------------------------------------------------------------------
  assert(
    /^0\.(?:[6-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) &&
      SUPPORTED_HANDLERS.length === 20 &&
      SUPPORTED_HANDLERS.includes('panel-empty-retry') &&
      SUPPORTED_HANDLERS.includes('prompt-rules') &&
      PROVIDER_TIMEOUT_MS === 1_500_000 &&
      DIRECT_CALL_TIMEOUT_MS === 1_500_000 &&
      CURE_CALL_TIMEOUT_MS === 1_500_000,
    'P4b-0: v0.6.0 contracts expose 20 handlers and 1,500,000 ms Direct/Cure timeout parity',
  );

  // ---------------------------------------------------------------------------
  // 1. Package bug45137_1: Gemini single-part merge + parts canonicalization + 1500s timeout
  // ---------------------------------------------------------------------------
  const gemBody = {
    systemInstruction: { parts: [{ text: 'SYSTEM' }] },
    contents: [
      { role: 'user', parts: [{ text: 'FIRST PART.' }] },
      { role: 'model', parts: [{ text: 'ACK' }] },
      { role: 'user', parts: [{ text: 'ROUND TEXT.' }] },
    ],
    generationConfig: { maxOutputTokens: 4096, thinkingBudget: 1024, thinkingConfig: { foo: 1 } },
  };
  const tail = '\n\nTHE AGREEMENT YOU ACCEPTED, shown back:\nRULE 1';
  const merged1 = appendGeminiAgreementTail(gemBody, tail);
  const mergedContents1 = merged1.contents as Array<{ role: string; parts: Array<{ text: string }> }>;
  assert(
    mergedContents1[2].parts.length === 1 &&
      mergedContents1[2].parts[0].text === 'ROUND TEXT.' + tail &&
      (gemBody.contents[2].parts[0].text === 'ROUND TEXT.'),
    'P4b-1a (bug45137_1): appendGeminiAgreementTail merges into single { text } part without mutating input',
  );

  // Idempotency: calling twice does not duplicate tail
  const merged2 = appendGeminiAgreementTail(merged1, tail);
  const mergedContents2 = merged2.contents as Array<{ role: string; parts: Array<{ text: string }> }>;
  assert(
    mergedContents2[2].parts.length === 1 && mergedContents2[2].parts[0].text === 'ROUND TEXT.' + tail,
    'P4b-1b (bug45137_1): appendGeminiAgreementTail is idempotent when agreement banner already present',
  );

  // Multi-part Gemini contents canonicalization + 04.0 forbidden key strip + 1500s timeout
  const sanGem = sanitizeProviderRequest({
    fam: 'gemini',
    model: 'google/gemini-test',
    stage: 'panel_slot_1',
    body: {
      systemInstruction: { parts: [{ text: 'SYS' }] },
      contents: [
        { role: 'user', parts: [{ text: 'PART A ' }, { text: 'PART B' }] },
        { role: 'assistant', parts: [{ text: 'PART C' }, { text: ' PART D' }] },
      ],
      generationConfig: { maxOutputTokens: 8192, thinkingConfig: { thinkingBudget: 512 }, effort: 'high' },
      reasoning: { effort: 'high' },
    },
  });
  const gemOutContents = sanGem.req_body.contents as Array<{ role: string; parts: Array<{ text: string }> }>;
  const gemOutCfg = sanGem.req_body.generationConfig as Record<string, unknown>;
  assert(
    sanGem.model === 'gemini-test' &&
      sanGem.timeout_ms === 1_500_000 &&
      gemOutContents.length === 2 &&
      gemOutContents[0].role === 'user' &&
      gemOutContents[0].parts.length === 1 &&
      gemOutContents[0].parts[0].text === 'PART A PART B' &&
      gemOutContents[1].role === 'model' &&
      gemOutContents[1].parts.length === 1 &&
      gemOutContents[1].parts[0].text === 'PART C PART D' &&
      !('thinkingConfig' in gemOutCfg) &&
      !('effort' in gemOutCfg) &&
      !('reasoning' in sanGem.req_body),
    'P4b-1c (bug45137_1): sanitizeProviderRequest merges Gemini multi-part turns into 1 part, strips 04.0 keys, sets 1500s timeout',
  );

  // OpenAI-messages -> Gemini contents conversion merges consecutive same-role messages into a single { text } part (Rev 42 bug45137_1 / P1-S1-5)
  const sanGemMsgs = sanitizeProviderRequest({
    fam: 'gemini',
    model: 'models/gemini-test',
    stage: 'cure_call',
    body: {
      messages: [
        { role: 'system', content: 'SYS LINE' },
        { role: 'user', content: 'U1 ' },
        { role: 'user', content: 'U2' },
        { role: 'assistant', content: 'A1' },
      ],
      max_tokens: 2048,
    },
  });
  const gemMsgContents = sanGemMsgs.req_body.contents as Array<{ role: string; parts: Array<{ text: string }> }>;
  assert(
    sanGemMsgs.model === 'gemini-test' &&
      gemMsgContents.length === 2 &&
      gemMsgContents[0].parts.length === 1 &&
      gemMsgContents[0].parts[0].text === 'U1 \n\nU2' &&
      gemMsgContents[1].role === 'model' &&
      (sanGemMsgs.req_body.generationConfig as Record<string, unknown>).maxOutputTokens === 2048,
    'P4b-1d (Rev 42 bug45137_1 / P1-S1-5): messages->Gemini conversion merges consecutive user turns into a single { text } part',
  );

  // ---------------------------------------------------------------------------
  // 2. Package bug45137_2: LIB[1496] sbApply2024 RESULT / STANDING trailer sync
  // ---------------------------------------------------------------------------
  const twoField = syncResultTrailerLine(
    'RESULT: HELD-2, CHALLENGE STANDING COLLAPSED.',
    'BROKEN-1',
    'PROP-DEPENDENT',
    'SELF-SUPPORTED',
  );
  const threeField = syncResultTrailerLine(
    'RESULT: PARTIAL-1, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING COLLAPSED',
    'HELD-3',
    'SELF-SUPPORTED',
    'PROP-DEPENDENT',
  );
  assert(
    twoField === 'RESULT: BROKEN-1, CHALLENGE STANDING SELF-SUPPORTED.' &&
      threeField === 'RESULT: HELD-3, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING PROP-DEPENDENT',
    'P4b-2a (bug45137_2): syncResultTrailerLine updates both 2-field and 3-field RESULT trailers preserving punctuation',
  );

  const rawJudgeForSync = [
    'D1 vs C1 -- STANDS',
    'RESULT: HELD-2, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING COLLAPSED.',
  ].join('\n');
  const syncedRes = sbApply(
    rawJudgeForSync,
    [{ sid: 'S1', line: 'D1 vs C1 -- STANDS', ans: 'CHANGE', to: 'D1 vs C1 -- BROKEN' }],
    null,
    { tag: 'BROKEN-1', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED' },
  );
  assert(
    syncedRes.result_line_changed === true &&
      syncedRes.result_trailer_synced === true &&
      syncedRes.T1.includes('RESULT: BROKEN-1, DEFENSE STANDING COLLAPSED, CHALLENGE STANDING SELF-SUPPORTED.'),
    'P4b-2b (bug45137_2): sbApply syncs RESULT trailer when no explicit RESULT CHANGE or RESULT DIFFERS item exists',
  );

  // Guard 1: blocked when RESULT DIFFERS item is present
  const blockedDiffers = sbApply(
    rawJudgeForSync,
    [],
    null,
    {
      tag: 'BROKEN-1',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      has_result_differs_item: true,
    },
  );
  // Guard 2: blocked when trigger reports unreadable RESULT line
  const blockedUnread = sbApply(
    rawJudgeForSync,
    [],
    null,
    {
      tag: 'BROKEN-1',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      trigger_text: 'ENGINE RECORD: RESULT line could not be read',
    },
  );
  // Guard 3: skipped when explicit RESULT CHANGE was already applied
  const explicitResult = sbApply(
    rawJudgeForSync,
    [
      {
        sid: 'S2',
        line: 'RESULT: HELD-2, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING COLLAPSED.',
        ans: 'CHANGE',
        to: 'RESULT: PARTIAL-1, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING PROP-DEPENDENT.',
      },
    ],
    null,
    { tag: 'BROKEN-1', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED' },
  );
  assert(
    blockedDiffers.result_trailer_synced === false &&
      blockedDiffers.T1.includes('RESULT: HELD-2') &&
      blockedUnread.result_trailer_synced === false &&
      blockedUnread.T1.includes('RESULT: HELD-2') &&
      explicitResult.result_trailer_synced === false &&
      explicitResult.T1.includes('RESULT: PARTIAL-1'),
    'P4b-2c (bug45137_2): trailer auto-sync refuses on RESULT DIFFERS, unreadable trigger, or explicit RESULT CHANGE',
  );

  // Grader B1a/B1b: RESULT DIFFERS runs BEFORE trailerSync (no silent suppression, no contradictory pkgSRH mutation)
  const b1a = sbApply(
    rawJudgeForSync,
    [],
    'BROKEN',
    { tag: 'BROKEN-1', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED' },
  );
  const b1bRaw = 'D1 vs C1 -- STANDS\nRESULT: DEFENDER WINS -- recomputed: HELD-2, CHALLENGE STANDING COLLAPSED.';
  const b1b = sbApply(
    b1bRaw,
    [],
    'CHALLENGER WINS',
    { tag: 'BROKEN-1', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED' },
  );
  // Grader B2: markdown-bold explicit RESULT CHANGE is recognized and NOT overwritten by trailerSync
  const b2Raw = 'D1 vs C1 -- STANDS\n**RESULT: HELD-2, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING COLLAPSED.**';
  const b2 = sbApply(
    b2Raw,
    [
      {
        sid: 'S3',
        line: '**RESULT: HELD-2, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING COLLAPSED.**',
        ans: 'CHANGE',
        to: '**RESULT: PARTIAL-1, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING PROP-DEPENDENT.**',
      },
    ],
    null,
    { tag: 'BROKEN-1', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED' },
  );
  assert(
    b1a.result_trailer_synced === false &&
      b1a.issues.some(z => z.kind === 'RESULT DIFFERS') &&
      b1a.T1.includes('RESULT: HELD-2') &&
      b1b.result_trailer_synced === false &&
      b1b.issues.some(z => z.kind === 'RESULT DIFFERS') &&
      b1b.T1.includes('recomputed: HELD-2, CHALLENGE STANDING COLLAPSED.') &&
      b2.result_line_changed === true &&
      b2.result_trailer_synced === false &&
      b2.T1.includes('**RESULT: PARTIAL-1, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING PROP-DEPENDENT.**'),
    'P4b-2d (B1/B2 regression): RESULT DIFFERS precedes trailerSync (no suppression or pkgSRH corruption) and bold explicit RESULT CHANGE is protected',
  );

  // ---------------------------------------------------------------------------
  // 3. Package wall14197_4_4b_1189: Prompt fidelity, forward "quoted above", C3 anchor
  // ---------------------------------------------------------------------------
  assert(
    !REV42_ORACLE_PROMPT_RULES.L2_FIDELITY.includes('nomizo') &&
      REV42_ORACLE_PROMPT_RULES.L2_FIDELITY.includes('GUARDED LEXICON SELECTION') &&
      REV42_ORACLE_PROMPT_RULES.ORACLE_R41.includes('A word keeps one stated sense in every round') &&
      REV42_ORACLE_PROMPT_RULES.ORACLE_R41.includes('Never postpone a pressed verse') &&
      !/Isaiah 7:14|Matthew 1:23|Luke 1:34|Acts 10:38|Galatians 4:29/.test(
        REV42_ORACLE_PROMPT_RULES.DEF_R22_CLOSE_WITNESS_RETENTION,
      ) &&
      REV42_CHALLENGER_PROMPT_RULES.NON_ORACLE_QUOTED_ABOVE.includes('Never write "quoted above"') &&
      !/drift.?guard|served row|GUARDED LEXICON/i.test(
        Object.values(REV42_CHALLENGER_PROMPT_RULES).join('\n'),
      ),
    'P4b-3a (wall14197_4_4b_1189): Oracle rules topic-neutral & nomizo carve-out removed; Challenger rules Rulings 382/383 clean',
  );

  const sampleC1 = [
    'Opening paragraph before chain.',
    '',
    'DECLARED CHAIN',
    'C1: Primary premise on the passage.',
    '  - [L1] Supporting verse text.',
    '  - [L2] Lexical note.',
    '',
    'C2: Secondary premise.',
    '  [L3] Cross-reference.',
    '',
    'Closing summary paragraph that must not be captured.',
  ].join('\n');
  const extractedChain = extractDeclaredChainBlock(sampleC1);
  const c3Anchor = buildChallengerR3RoleAnchor('Position B (challenger)', 'Position A (defender)', sampleC1);
  assert(
    extractedChain.includes('C1: Primary premise') &&
      extractedChain.includes('C2: Secondary premise') &&
      extractedChain.includes('[L3] Cross-reference.') &&
      !extractedChain.includes('Closing summary paragraph') &&
      c3Anchor.includes('holding Position B (challenger) AGAINST Position A (defender)') &&
      c3Anchor.includes('NEVER argue or defend your opponent\'s position') &&
      c3Anchor.includes('YOUR OWN ROUND 1 DECLARED CHAIN'),
    'P4b-3b (wall14197_4_4b_1189): C3 Build extracts multi-block DECLARED CHAIN and anchors Challenger to cpos vs dpos',
  );

  const badRound = 'DECLARED CHAIN\nD1: See Romans 1:3 (quoted above) for seed.\nBody: "Made of the seed of David according to the flesh."';
  const goodRound = 'Opening: "Made of the seed of David according to the flesh" (Romans 1:3).\nD1: Romans 1:3 (quoted above) establishes the seed.';
  const badAudit = auditForwardQuotedAbove(badRound);
  const goodAudit = auditForwardQuotedAbove(goodRound);
  assert(
    !badAudit.ok && badAudit.violations.length === 1 && badAudit.violations[0].line_index === 1 && goodAudit.ok,
    'P4b-3c (wall14197_4_4b_1189): auditForwardQuotedAbove flags forward "quoted above" and passes backward reference',
  );

  // ---------------------------------------------------------------------------
  // 4. Package wall14197_5a: Single non-length empty-reply retry + Attempt 1 cost capture
  // ---------------------------------------------------------------------------
  const prepOut = planPanelEmptyRetries({
    run_token: 'run-45252',
    execution_id: 'exec-999',
    panel_build_judges: [
      { seat: 'seat_a', fam: 'openrouter', api_model: 'anthropic/test-a', body: { model: 'anthropic/test-a', messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== R1' }] } },
      { seat: 'seat_b', fam: 'openai', api_model: 'gpt-test-b', body: { model: 'gpt-test-b', messages: [{ role: 'user', content: 'T' }] } },
      { seat: 'seat_c', fam: 'gemini', api_model: 'gemini-test-c', body: { contents: [{ role: 'user', parts: [{ text: 'T' }] }] } },
    ],
    panel_judges_prep: [
      { ppj_slot: 1, ppj_provider: 'openrouter', seat: 'seat_a', run_token: 'run-45252' },
      { ppj_slot: 2, ppj_provider: 'openai', seat: 'seat_b', run_token: 'run-45252' },
      { ppj_slot: 3, ppj_provider: 'gemini', seat: 'seat_c', run_token: 'run-45252' },
    ],
    panel_judges_collect: [
      // Slot 1: non-length empty reply -> MUST RETRY
      {
        ppj_slot: 1,
        ppj_provider: 'openrouter',
        response: {
          id: 'resp-a1-empty',
          model: 'anthropic/test-a',
          choices: [{ finish_reason: 'stop', message: { content: '   ' } }],
          usage: { prompt_tokens: 1000, completion_tokens: 0, cost: 0.012 },
        },
      },
      // Slot 2: finish_reason === 'length' empty reply -> MUST SKIP RETRY (straight to reserve)
      {
        ppj_slot: 2,
        ppj_provider: 'openai',
        response: {
          id: 'resp-b1-length',
          model: 'gpt-test-b',
          choices: [{ finish_reason: 'length', message: { content: '' } }],
          usage: { prompt_tokens: 1000, completion_tokens: 8192 },
        },
      },
      // Slot 3: Gemini MAX_TOKENS empty reply -> MUST SKIP RETRY (straight to reserve)
      {
        ppj_slot: 3,
        ppj_provider: 'gemini',
        response: {
          responseId: 'resp-c1-maxtok',
          modelVersion: 'gemini-test-c',
          candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ thought: true, text: 'hidden' }] } }],
          usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 0, thoughtsTokenCount: 4000 },
        },
      },
    ],
  });
  const slot1Sys = ((prepOut.retries[0]?.body?.messages as Array<{ content?: Array<{ cache_control?: { ttl?: string } }> }>) || [])[0]?.content?.[0]?.cache_control;
  assert(
    prepOut.retry_needed === true &&
      prepOut.retried_slots.length === 1 &&
      prepOut.retried_slots[0] === 1 &&
      prepOut.retries[0].cache_key === 'run-45252:judge:seat_a' &&
      prepOut.retries[0].stage === 'panel_empty_retry' &&
      slot1Sys?.ttl === '1h',
    'P4b-4a (wall14197_5a): retries non-length empty reply with 1h Anthropic TTL and skips length / MAX_TOKENS',
  );

  // Collect retry response (slot 1 still empty on Attempt 2 -> fails over to reserve with retried:true)
  const retryCollected = collectPanelEmptyRetries({
    panel_judges_collect: [
      { ppj_slot: 1, ppj_provider: 'openrouter', response: prepOut.retries[0].attempt1_response },
      { ppj_slot: 2, ppj_provider: 'openai', response: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 2 }) } }] } },
      { ppj_slot: 3, ppj_provider: 'gemini', response: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 2 }) } }] } },
    ],
    retry_prep: prepOut.retries,
    retry_responses: [
      {
        id: 'resp-a2-empty',
        model: 'anthropic/test-a',
        choices: [{ finish_reason: 'stop', message: { content: '' } }],
        usage: { prompt_tokens: 1000, completion_tokens: 0, cost: 0.011 },
      },
    ],
  });
  assert(
    retryCollected[0].retried === true &&
      Boolean(retryCollected[0].attempt1_response) &&
      retryCollected[1].retried === false &&
      retryCollected[2].retried === false,
    'P4b-4b (wall14197_5a): collectPanelEmptyRetries marks retried slot with attempt1_response and leaves others false',
  );

  // Panel Check propagates sub.retried === true from panel_empty_retry_collect
  const pcOut = runPanelCheck({
    init_seats: { run_token: 'run-45252' },
    panel_build: {
      judges: [
        { seat: 'seat_a', api_model: 'anthropic/test-a', body: {} },
        { seat: 'seat_b', api_model: 'gpt-test-b', body: {} },
        { seat: 'seat_c', api_model: 'gemini-test-c', body: {} },
      ],
    },
    resolve_seats: { reserve: { seat: 'seat_reserve' } },
    slots: [
      [{ json: retryCollected[0].response }],
      [{ json: retryCollected[1].response }],
      [{ json: retryCollected[2].response }],
    ],
    panel_empty_retry_collect: retryCollected,
    now_iso: '2026-12-04T17:40:00.000Z',
  });
  assert(
    pcOut[0].sub !== null &&
      pcOut[0].sub.failed_seat === 'seat_a' &&
      pcOut[0].sub.substitute === 'seat_reserve' &&
      pcOut[0].sub.reason === 'empty reply' &&
      pcOut[0].sub.retried === true,
    'P4b-4c (wall14197_5a): Panel Check sets sub.retried = true when slot was retried by Panel Empty Retry Collect',
  );

  // call-costs-collect captures Attempt 1 usage & cost from Panel Empty Retry Collect without double-counting Attempt 2
  const costs = runCallCostsCollect({
    calls: [
      {
        node_name: 'Panel Judge 1 openrouter',
        item_index: 0,
        id: 'resp-a2-empty',
        model: 'anthropic/test-a',
        usage: { prompt_tokens: 1000, completion_tokens: 0, cost: 0.011 },
      },
      {
        node_name: 'Panel Empty Retry Collect',
        item_index: 0,
        ppj_slot: 1,
        retried: true,
        attempt1_response: {
          node_name: 'Panel Empty Retry Collect',
          id: 'resp-a1-empty',
          model: 'anthropic/test-a',
          usage: { prompt_tokens: 1000, completion_tokens: 0, cost: 0.012 },
        },
      },
      // Non-retried row in Panel Empty Retry Collect must be ignored
      {
        node_name: 'Panel Empty Retry Collect',
        item_index: 1,
        ppj_slot: 2,
        retried: false,
      },
    ],
  });
  assert(
    costs.calls.length === 2 &&
      costs.totals.input_tokens === 2000 &&
      Math.abs(costs.totals.billed_cost_usd - 0.023) < 1e-6,
    'P4b-4d (wall14197_5a): call-costs-collect captures Attempt 1 cost ($0.012) alongside Attempt 2 ($0.011) = $0.023',
  );

  // ---------------------------------------------------------------------------
  // 5. HTTP Route smoke tests + Static Guardrails (S3, zero CR/em-dash/node:*)
  // ---------------------------------------------------------------------------
  const reqHeaders = { authorization: 'Bearer rev42-secret', 'content-type': 'application/json' };
  const opts = { authToken: 'rev42-secret', engineSha: 'rev42-parity' };

  const rPrompt = await handleRequest(
    new Request('https://edge.local/debate-engine-ts/v1/execute/prompt-rules', {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify({
        schema_version: SCHEMA_VERSION,
        input: { operation: 'c3_anchor', cpos: 'Challenger thesis', dpos: 'Defender thesis', c1_raw: sampleC1 },
      }),
    }),
    opts,
  );
  const dPrompt = (await rPrompt.json()) as { ok: boolean; service_version: string; data: { role_anchor: string } };

  const rRetry = await handleRequest(
    new Request('https://edge.local/debate-engine-ts/v1/execute/panel-empty-retry', {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify({
        schema_version: SCHEMA_VERSION,
        input: {
          operation: 'prep',
          prep_input: {
            run_token: 'run-http',
            panel_build_judges: [],
            panel_judges_prep: [],
            panel_judges_collect: [],
          },
        },
      }),
    }),
    opts,
  );
  const dRetry = (await rRetry.json()) as { ok: boolean; data: { retry_needed: boolean } };

  assert(
    rPrompt.status === 200 &&
      dPrompt.ok === true &&
      /^0\.(?:[6-9]|[1-9]\d+)\.\d+$/.test(dPrompt.service_version) &&
      dPrompt.data.role_anchor.includes('Challenger thesis') &&
      rRetry.status === 200 &&
      dRetry.ok === true &&
      dRetry.data.retry_needed === false,
    'P4b-5a: HTTP routes /v1/execute/prompt-rules and /v1/execute/panel-empty-retry execute cleanly under v0.6.0',
  );

  const edgeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const phase4bFiles = [
    'core/contracts.ts',
    'core/prompt_rules.ts',
    'core/sendback.ts',
    'handlers/prompt_rules.ts',
    'handlers/panel_empty_retry.ts',
    'handlers/panel_check.ts',
    'handlers/call_costs.ts',
    'handlers/provider_route.ts',
    'handlers/phase3_routes.ts',
    'handlers/score_panel.ts',
    'handlers/index.ts',
    'schemas/provider_adapter.ts',
  ];
  const modelHardcodeRx = /\b(?:qwen4max|grok-4|gpt-5|gpt-6|claude-opus|claude-sonnet|gemini-2\.5|deepseek-chat|sol62|chatgpt)\b/i;
  const badFiles = phase4bFiles.filter(f => {
    const s = fs.readFileSync(path.join(edgeDir, f), 'utf8');
    return modelHardcodeRx.test(s) || /\bfrom\s+['"]node:/.test(s) || s.includes('\r') || s.includes('\u2014');
  });
  assert(
    badFiles.length === 0,
    `P4b-5b: Zero model hardcoding (S3), zero node:* imports, zero CR, zero em dashes across all ${phase4bFiles.length} touched runtime files`,
    badFiles.join(', '),
  );

  // ---------------------------------------------------------------------------
  // 6. Phase 4c: score_panel.ts BROKEN / UNDERDETERMINED parity (ASK 404 / Run 45270)
  // ---------------------------------------------------------------------------
  const run45270Score = runScorePanel({
    run_token: 'ODV1-45270-nuu5vtv7',
    judgments: [
      {
        seat: 'seat_1',
        framework_verdict: 'BROKEN',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 0,
        challenger_conceded_links: 1,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN',
        removed: false,
      },
      {
        seat: 'seat_2',
        framework_verdict: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 1,
        challenger_conceded_links: 0,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN',
        removed: true,
      },
      {
        seat: 'seat_3',
        framework_verdict: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 1,
        challenger_conceded_links: 1,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN',
        removed: false,
      },
    ],
  });
  assert(
    run45270Score.panel_verdict === 'BROKEN' &&
      run45270Score.outcome === 'CHALLENGER PREVAILS' &&
      run45270Score.seated_count === 2 &&
      run45270Score.removed_count === 1,
    'P4c-1 (Wave AR Ruling 110/112): BROKEN 2-0 with PROP-DEPENDENT challenge_standing (1 strike, survived) derives CHALLENGER PREVAILS',
  );

  const chalPrevails = runScorePanel({
    run_token: 'run-chal-wins',
    judgments: [
      {
        seat: 'seat_1',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 2,
        challenger_conceded_links: 0,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN',
      },
      {
        seat: 'seat_2',
        framework_verdict: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 1,
        challenger_conceded_links: 0,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN',
      },
      {
        seat: 'seat_3',
        framework_verdict: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 1,
        challenger_conceded_links: 1,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN',
      },
    ],
  });
  assert(
    chalPrevails.panel_verdict === 'BROKEN' && chalPrevails.outcome === 'CHALLENGER PREVAILS',
    'P4c-2 (ASK 404): BROKEN with majority SELF-SUPPORTED challenge_standing derives CHALLENGER PREVAILS',
  );

  const engineWordOverride = runScorePanel({
    run_token: 'run-kb0030-tie',
    judgments: [
      {
        seat: 'seat_1',
        framework_verdict: 'BROKEN',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: 'UNDERDETERMINED',
      },
      {
        seat: 'seat_2',
        framework_verdict: 'BROKEN',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: 'UNDERDETERMINED',
      },
    ],
  });
  assert(
    engineWordOverride.panel_verdict === 'BROKEN' && engineWordOverride.outcome === 'UNDERDETERMINED',
    'P4c-3 (engine_result_word override): explicit UNDERDETERMINED engine_result_word overrides SELF-SUPPORTED to UNDERDETERMINED',
  );

  // Grader B1 regression (Run 43866 shape): HELD majority with split engine_result_word (1 DEFENDER WINS + 1 UNDERDETERMINED) -> UNDERDETERMINED
  const heldSplit3 = runScorePanel({
    run_token: 'run-43866-shape',
    judgments: [
      {
        seat: 'seat_1',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 0,
        challenger_conceded_links: 1,
        engine_result_word: 'DEFENDER WINS',
      },
      {
        seat: 'seat_2',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: 'UNDERDETERMINED',
      },
      {
        seat: 'seat_3',
        framework_verdict: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 1,
        challenger_conceded_links: 1,
        engine_result_word: 'UNDERDETERMINED',
      },
    ],
  });
  const heldSplit2 = runScorePanel({
    run_token: 'run-held-2seat-split',
    judgments: [
      {
        seat: 'seat_1',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 0,
        challenger_conceded_links: 1,
        engine_result_word: 'DEFENDER WINS',
      },
      {
        seat: 'seat_2',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: 'UNDERDETERMINED',
      },
    ],
  });
  assert(
    heldSplit3.panel_verdict === 'HELD' &&
      heldSplit3.outcome === 'UNDERDETERMINED' &&
      heldSplit2.panel_verdict === 'HELD' &&
      heldSplit2.outcome === 'UNDERDETERMINED',
    'P4c-4 (B1 regression, Run 43866 shape): HELD majority with 1 DEFENDER WINS + 1 UNDERDETERMINED derives UNDERDETERMINED (majority-win parity)',
  );

  console.log(`\nPhase 4b Rev 42 Suite Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
