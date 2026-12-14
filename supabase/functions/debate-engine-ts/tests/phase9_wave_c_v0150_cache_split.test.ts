import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { buildJudgeContradictionRequests } from '../core/qr_and_contradiction.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { stageJudgeContradiction } from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';
import { buildCloseEnforcerMessages } from '../prompts/intake_prompts.ts';
import { sanitizeGrokConvId, sanitizeProviderRequest, toDeterministicGrokUuid } from '../schemas/provider_adapter.ts';

const SAMPLE_ROUNDS = {
  CR1: 'DECLARED CHAIN:\nLINK 1: [L1] 2 Samuel 7:12 seed of David.\nLINK 2: [L1] Romans 1:3 seed according to the flesh.',
  DR1: 'CHALLENGER R1: Pressing LINK 1 and LINK 2 with Luke 1:34-35.',
  CR2: 'DEFENDER R2: Answering Luke 1:34-35 with [L1] Matthew 1:20 and [L2] G1080.',
  DR2: 'CHALLENGER R2: Pressing Isaiah 7:14.',
  CR3: 'DEFENDER R3: Answering Isaiah 7:14 with [L2] H5959 and [L3] Isaiah 7:16.',
  DR3: 'LINK 1: [L1] Luke 1:35 power of the Highest.\nLINK 2: [L1] Matthew 1:18 found with child.',
  CR4: 'DEFENDER CLOSING [CR4]: LINK 1 holds via 2 Samuel 7:12 and Romans 1:3.',
  DR4: 'CHALLENGER CLOSING [DR4]: LINK 1 stands on Luke 1:35 and Matthew 1:18.',
};

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model,
    provider: fam === 'grok' ? 'xai' : fam,
    display_name: seat,
    max_tokens: 32768,
    active: true,
    is_judge: true,
    is_debater: false,
    is_enforcer: true,
  } as ModelSeatConfig;
}

function makeBaseCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  const base = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    run_token: 'ODV1-wavec-test0001',
  });
  return {
    ...base,
    stage_cursor: 'PRE_PANEL_ASSUME_AND_SYN',
    seats: {
      defender: makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4'),
      challenger: makeSeat('spark', 'meta', 'meta-llama/muse-spark'),
      panel: [
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('qwen4max', 'qwen', 'qwen4-max'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      reserve: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
      alternates: [makeSeat('neon', 'gemini', 'gemini-4-neon')],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('grok', 'grok', 'grok-4.7'),
      enforcer3: makeSeat('neon', 'gemini', 'gemini-4-neon'),
    } as DebateCheckpoint['seats'],
    rounds: { ...SAMPLE_ROUNDS },
    synthesis: 'SYNTHESIS: Defender holds LINK 1 and LINK 2; Challenger holds LINK 1 and LINK 2.',
    ...overrides,
  };
}

// ============================================================================
// 1. Fix B1: Clean hyphenated x-grok-conv-id in provider_adapter.ts
// ============================================================================

test('Wave C Fix B1: sanitizeGrokConvId strips colons, collapses separators, and caps at 64 chars', () => {
  assert.equal(
    sanitizeGrokConvId('ODV1-mxdjayas-h6dcfkin:close_enforcer_c2:grok'),
    'ODV1-mxdjayas-h6dcfkin-close_enforcer_c2-grok',
  );
  assert.equal(sanitizeGrokConvId(':::lead::mid/space::trail:::'), 'lead-mid-space-trail');
  assert.equal(sanitizeGrokConvId(''), '');

  const longRaw = 'ODV1-very-long-run-token-1234567890:close_enforcer_c2:grok-4.7-extra-suffix-here';
  const sanitized = sanitizeGrokConvId(longRaw);
  assert.ok(sanitized.length <= 64, `expected <= 64 chars, got ${sanitized.length}`);
  assert.match(sanitized, /^[A-Za-z0-9_-]+$/);
  assert.ok(!sanitized.includes(':'));
});

test('Wave K / Wave C Fix B1: sanitizeProviderRequest builds /v1/chat/completions body with deterministic UUID x-grok-conv-id and preserves 04.0 no-reasoning', () => {
  const grokOut = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: 'CLOSE_ENFORCER_DEF_COPY_2',
    cache_key: 'ODV1-mxdjayas-h6dcfkin:close_enforcer_c2:grok',
    conv_id: 'ODV1-mxdjayas-h6dcfkin:close_enforcer_c2:grok',
    body: {
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'items' },
      ],
      max_tokens: 16000,
      reasoning: { effort: 'high' },
      reasoning_effort: 'high',
      thinking: { type: 'enabled' },
    },
  });

  const expectedUuid = toDeterministicGrokUuid('ODV1-mxdjayas-h6dcfkin:close_enforcer_c2:grok');
  assert.equal(grokOut.headers?.['x-grok-conv-id'], expectedUuid);
  assert.equal(grokOut.conv_id, expectedUuid);
  assert.deepEqual(grokOut.req_body.messages, [
    { role: 'system', content: 'sys' },
    { role: 'user', content: 'items' },
  ]);
  assert.equal(grokOut.req_body.max_tokens, 16000);
  assert.equal('prompt_cache_key' in grokOut.req_body, false);
  assert.equal('store' in grokOut.req_body, false);
  assert.equal('input' in grokOut.req_body, false);
  assert.equal('max_output_tokens' in grokOut.req_body, false);
  assert.equal('reasoning' in grokOut.req_body, false);
  assert.equal('reasoning_effort' in grokOut.req_body, false);
  assert.equal('thinking' in grokOut.req_body, false);

  // Non-Grok family keeps conv_id untouched and does NOT emit x-grok-conv-id
  const qwenOut = sanitizeProviderRequest({
    fam: 'qwen',
    model: 'qwen4-max',
    stage: 'PANEL_JUDGE',
    conv_id: 'ODV1-mxdjayas-h6dcfkin:panel:qwen4max',
    body: { messages: [{ role: 'user', content: 'hi' }], max_tokens: 4096 },
  });
  assert.equal(qwenOut.conv_id, 'ODV1-mxdjayas-h6dcfkin:panel:qwen4max');
  assert.equal(qwenOut.headers?.['x-grok-conv-id'], undefined);
});

// ============================================================================
// 2. Fix B2: Judge Contradiction shares Close Enforcer prefix & cache_key
// ============================================================================

test('Wave C Fix B2: buildJudgeContradictionRequests matches Close Enforcer 2msg (OpenAI) & 4msg (Grok) prefixes byte-for-byte', () => {
  const def2 = buildCloseEnforcerMessages({
    side: 'DEFENDER',
    rounds: SAMPLE_ROUNDS,
    candidates: [],
    layout: '2msg',
  });
  const chal2 = buildCloseEnforcerMessages({
    side: 'CHALLENGER',
    rounds: SAMPLE_ROUNDS,
    candidates: [],
    layout: '2msg',
  });
  const def4 = buildCloseEnforcerMessages({
    side: 'DEFENDER',
    rounds: SAMPLE_ROUNDS,
    candidates: [],
    layout: '4msg',
  });
  const chal4 = buildCloseEnforcerMessages({
    side: 'CHALLENGER',
    rounds: SAMPLE_ROUNDS,
    candidates: [],
    layout: '4msg',
  });

  const build = buildJudgeContradictionRequests({
    run_token: 'ODV1-wavec-test0001',
    rounds: SAMPLE_ROUNDS,
    enforcer: { api_model: 'gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
    enforcer2: { api_model: 'grok-4.7', fam: 'grok', max_tokens: 32768 },
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "seed of David") -- LATER ([CR4], "LINK 1 holds via 2 Samuel 7:12")',
      },
    ],
  });

  assert.equal(build.cec_skip, false);
  assert.equal(build.copies.length, 2);

  // Copy 1 (OpenAI): 2msg layout, messages[0] byte-identical to Def & Chal Close Enforcer
  const c1 = build.copies[0];
  assert.equal(c1.messages.length, 2);
  assert.equal(c1.messages[0].role, 'system');
  assert.equal(c1.messages[0].content, def2[0].content);
  assert.equal(c1.messages[0].content, chal2[0].content);
  assert.ok(!c1.messages[1].content.includes('=== [CR1] ==='), 'final user turn must not re-dump rounds');
  assert.ok(c1.messages[1].content.includes('CANDIDATES ALREADY NAMED'));
  // Wave C v2 (`WALL-14720 F2`): explicit scope & answer-set override at top of customFinalUser
  assert.ok(
    c1.messages[1].content.startsWith('POST-PANEL JUDGE-CONTRADICTION CHECK OVERRIDE'),
    'copy 1 final user turn must begin with explicit override header',
  );
  assert.ok(c1.messages[1].content.includes('SCOPE OVERRIDE') && c1.messages[1].content.includes('BOTH sides'));
  assert.ok(
    c1.messages[1].content.includes('ANSWER-SET OVERRIDE') &&
      c1.messages[1].content.includes('ONLY CONFIRMED or NOT A CONTRADICTION') &&
      c1.messages[1].content.includes('Do NOT output REVERSED READING'),
  );

  // Copy 2 (Grok, Wave H /v1/responses 4msg): short system + shared user/assistant prefix byte-identical to Def & Chal Close Enforcer
  const c2 = build.copies[1];
  assert.equal(c2.messages.length, 4);
  assert.equal(c2.messages[0].role, 'system');
  assert.equal(c2.messages[1].role, 'user');
  assert.equal(c2.messages[2].role, 'assistant');
  assert.equal(c2.messages[3].role, 'user');
  assert.equal(c2.messages[0].content, def4[0].content);
  assert.equal(c2.messages[0].content, chal4[0].content);
  assert.equal(c2.messages[1].content, def4[1].content);
  assert.equal(c2.messages[1].content, chal4[1].content);
  assert.equal(c2.messages[2].content, def4[2].content);
  assert.equal(c2.messages[2].content, chal4[2].content);
  assert.ok(!c2.messages[3].content.includes('=== [CR1] ==='), 'final user turn must not re-dump rounds');
  assert.ok(
    c2.messages[3].content.startsWith('POST-PANEL JUDGE-CONTRADICTION CHECK OVERRIDE'),
    'copy 2 final user turn must begin with explicit override header',
  );
  assert.ok(c2.messages[3].content.includes('SCOPE OVERRIDE') && c2.messages[3].content.includes('ANSWER-SET OVERRIDE'));
  assert.equal(def4.length, 4);
  assert.equal(chal4.length, 4);
});

test('Wave C Fix B2: stageJudgeContradiction reuses close_enforcer / close_enforcer_c2 cache keys', async () => {
  const capturedCalls: Array<{
    stage: string;
    seat: string;
    fam: string;
    cache_key?: string;
    conv_id?: string;
    msgCount: number;
  }> = [];

  const cp = makeBaseCheckpoint({
    stage_cursor: 'JUDGE_CONTRADICTION',
    panel_judgments: [
      {
        seat: 'sol',
        api_model: 'gpt-6.1-sol',
        raw_text:
          'CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "seed of David") -- LATER ([CR4], "LINK 1 holds via 2 Samuel 7:12")',
      } as DebateCheckpoint['panel_judgments'][number],
    ],
  });

  const transports: OrchestratorTransports = {
    llm: {
      async call(req) {
        capturedCalls.push({
          stage: req.stage,
          seat: req.seat,
          fam: req.fam,
          cache_key: req.cache_key,
          conv_id: req.conv_id,
          msgCount: req.messages.length,
        });
        return {
          text: 'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 1 -- NOT A CONTRADICTION -- EARLIER [CR1] "seed of David" -- CLOSING [CR4] "LINK 1 holds via 2 Samuel 7:12" -- consistent',
          usage: { input_tokens: 1000, cached_input_tokens: 900, output_tokens: 50 },
        };
      },
    },
  };

  const next = await stageJudgeContradiction(cp, transports);
  assert.equal(next.stage_cursor, 'PANEL_CURING');
  const initialCalls = capturedCalls.filter(c => !c.stage.endsWith('_RETRY'));
  assert.equal(initialCalls.length, 2);

  const call1 = initialCalls.find(c => c.stage === 'JUDGE_CONTRADICTION_COPY_1')!;
  const call2 = initialCalls.find(c => c.stage === 'JUDGE_CONTRADICTION_COPY_2')!;
  assert.equal(call1.cache_key, 'ODV1-wavec-test0001:close_enforcer:sol62');
  assert.equal(call1.conv_id, 'ODV1-wavec-test0001:close_enforcer:sol62');
  assert.equal(call1.msgCount, 2);
  for (const rc of capturedCalls.filter(c => c.stage.endsWith('_RETRY'))) {
    const expectedKey = rc.stage.includes('_COPY_2_')
      ? 'ODV1-wavec-test0001:close_enforcer_c2:grok'
      : 'ODV1-wavec-test0001:close_enforcer:sol62';
    assert.equal(rc.cache_key, expectedKey);
    assert.equal(rc.conv_id, expectedKey);
  }

  assert.equal(call2.cache_key, 'ODV1-wavec-test0001:close_enforcer_c2:grok');
  assert.equal(call2.conv_id, 'ODV1-wavec-test0001:close_enforcer_c2:grok');
  assert.equal(call2.msgCount, 4);

  // Confirm Grok adapter converts Copy 2 cache_key into deterministic UUID x-grok-conv-id on Chat Completions
  const sanitized = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: call2.stage,
    cache_key: call2.cache_key,
    conv_id: call2.conv_id,
    body: { messages: [{ role: 'user', content: 'x' }], max_tokens: 16000 },
  });
  const expectedCopy2Uuid = toDeterministicGrokUuid('ODV1-wavec-test0001:close_enforcer_c2:grok');
  assert.equal(sanitized.headers?.['x-grok-conv-id'], expectedCopy2Uuid);
  assert.equal('prompt_cache_key' in sanitized.req_body, false);
});

// ============================================================================
// 3. Fix C: 3-Stage Pre-Panel Split E2E (Normal, Legacy Alias, Skip, !hasChalClose)
// ============================================================================

test('Wave C Fix C: stepDebate runs PRE_PANEL_ASSUME_AND_SYN -> PRE_PANEL_CLOSE_DEF -> PRE_PANEL_CLOSE_CHAL -> EARLY_SAVE', async () => {
  const seenStages: string[] = [];
  const transports: OrchestratorTransports = {
    llm: {
      async call(req) {
        seenStages.push(req.stage);
        return {
          text: 'NO CONTRADICTION FOUND',
          usage: { input_tokens: 500, cached_input_tokens: 400, output_tokens: 20 },
        };
      },
    },
  };

  let cp = makeBaseCheckpoint({ stage_cursor: 'PRE_PANEL_ASSUME_AND_SYN' });
  assert.equal(cp.close_enforcer_partial, null);

  // Step 1: Assume + Synthesis
  cp = await stepDebate(cp, transports);
  assert.equal(cp.stage_cursor, 'PRE_PANEL_CLOSE_DEF');
  assert.ok(cp.completed_stages.includes('PRE_PANEL_ASSUME_AND_SYN'));

  // Step 2: Defender Close Enforcer
  cp = await stepDebate(cp, transports);
  assert.equal(cp.stage_cursor, 'PRE_PANEL_CLOSE_CHAL');
  assert.ok(cp.completed_stages.includes('PRE_PANEL_CLOSE_DEF'));
  assert.ok(cp.close_enforcer_partial != null, 'close_enforcer_partial should carry DEF results to CHAL');

  // Step 3: Challenger Close Enforcer -> EARLY_SAVE
  cp = await stepDebate(cp, transports);
  assert.equal(cp.stage_cursor, 'EARLY_SAVE');
  assert.ok(cp.completed_stages.includes('PRE_PANEL_CLOSE_CHAL'));
  assert.equal(cp.close_enforcer_partial ?? null, null);
  assert.ok(cp.close_enforcer != null);
  assert.equal(cp.close_enforcer?.skipped, false);
});

test('Wave C Fix C: legacy PRE_PANEL_ENFORCERS cursor aliases cleanly to PRE_PANEL_ASSUME_AND_SYN', async () => {
  const transports: OrchestratorTransports = {
    llm: {
      async call() {
        return {
          text: 'NO CONTRADICTION FOUND',
          usage: { input_tokens: 500, cached_input_tokens: 400, output_tokens: 20 },
        };
      },
    },
  };

  let cp = makeBaseCheckpoint({
    stage_cursor: 'PRE_PANEL_ENFORCERS',
    flags: { ...createInitialCheckpoint({ topic: 't', defender: { engine: 'minimax4', profile: 'oracle' }, challenger: { engine: 'spark', profile: 'plain' } }).flags, regrade: true },
  });

  cp = await stepDebate(cp, transports);
  assert.equal(cp.stage_cursor, 'PRE_PANEL_CLOSE_DEF');

  cp = await stepDebate(cp, transports);
  assert.equal(cp.stage_cursor, 'PRE_PANEL_CLOSE_CHAL');

  cp = await stepDebate(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_BUILD', 'regrade=true must advance to PANEL_BUILD, not EARLY_SAVE');
});

test('Wave C Fix C: PRE_PANEL_CLOSE_DEF skips cleanly when no closing rounds exist', async () => {
  let llmCalls = 0;
  const transports: OrchestratorTransports = {
    llm: {
      async call() {
        llmCalls++;
        return { text: 'NONE', usage: { input_tokens: 10, output_tokens: 5 } };
      },
    },
  };

  const cp0 = makeBaseCheckpoint({
    stage_cursor: 'PRE_PANEL_CLOSE_DEF',
    rounds: { ...SAMPLE_ROUNDS, CR4: '', DR4: '' },
  });

  const cp1 = await stepDebate(cp0, transports);
  assert.equal(llmCalls, 0);
  assert.equal(cp1.stage_cursor, 'EARLY_SAVE');
  assert.equal(cp1.close_enforcer?.skipped, true);
});

test('Wave C Fix C: !hasChalClose (CR4 present, DR4 empty) finishes after PRE_PANEL_CLOSE_DEF without calling CHAL', async () => {
  const seenStages: string[] = [];
  const transports: OrchestratorTransports = {
    llm: {
      async call(req) {
        seenStages.push(req.stage);
        return { text: 'NO CONTRADICTION FOUND', usage: { input_tokens: 100, output_tokens: 10 } };
      },
    },
  };

  const cp0 = makeBaseCheckpoint({
    stage_cursor: 'PRE_PANEL_CLOSE_DEF',
    rounds: { ...SAMPLE_ROUNDS, DR4: '' },
  });

  let cp = await stepDebate(cp0, transports);
  if (cp.stage_cursor === 'PRE_PANEL_CLOSE_CHAL') {
    cp = await stepDebate(cp, transports);
  }
  assert.equal(cp.stage_cursor, 'EARLY_SAVE');
  assert.ok(!seenStages.some(s => s.includes('CHAL')), `expected zero CHAL calls, saw: ${seenStages.join(', ')}`);
  assert.equal(cp.close_enforcer?.skipped, false);
});

test('Wave C v2 Fix N6: regrade with stale prior close_enforcer.skipped=true clears stale skip in PRE_PANEL_CLOSE_DEF and executes PRE_PANEL_CLOSE_CHAL', async () => {
  const seenStages: string[] = [];
  const transports: OrchestratorTransports = {
    llm: {
      async call(req) {
        seenStages.push(req.stage);
        return { text: 'CLOSE-CONTRADICTION: NONE', usage: { input_tokens: 100, output_tokens: 10 } };
      },
    },
  };

  const cp0 = makeBaseCheckpoint({
    stage_cursor: 'PRE_PANEL_CLOSE_DEF',
    flags: {
      regrade: true,
      regrade_source_id: 999,
      close_enforcer_llm: true,
      assume_enforce: false,
      layb_resend: false,
      ply_resend: false,
      dry_run: false,
    },
    close_enforcer: {
      skipped: true,
      why: 'stale skip from prior run',
      confirmed: [],
      reversed: [],
      rows: [],
      no_answer: [],
      errors: [],
      model: '',
      model2: '',
    },
  });

  const cp1 = await stepDebate(cp0, transports);
  assert.equal(cp1.stage_cursor, 'PRE_PANEL_CLOSE_CHAL');
  assert.equal(cp1.close_enforcer, null, 'PRE_PANEL_CLOSE_DEF must clear stale close_enforcer before writing partial');
  assert.ok(cp1.close_enforcer_partial && typeof cp1.close_enforcer_partial === 'object');

  const cp2 = await stepDebate(cp1, transports);
  assert.equal(cp2.stage_cursor, 'PANEL_BUILD');
  assert.equal(cp2.close_enforcer_partial, null);
  assert.equal(cp2.close_enforcer?.skipped, false);
  assert.equal(seenStages.filter(s => /^CLOSE_ENFORCER(?:_COPY2|_CHAL|_CHAL_COPY2)?$/.test(s)).length, 4);
});

// ============================================================================
// 4. SQL Migration Static Hygiene & Balanced Parentheses (§21)
// ============================================================================

test('Wave C SQL: update_dash_queue_wave_c.sql passes §21 parens, prior-state MD5, SECURITY DEFINER, and hygiene checks', () => {
  const sqlPath = path.resolve(
    import.meta.dirname,
    '../../../../candidate/wave_c_grok_cache_and_split/update_dash_queue_wave_c.sql',
  );
  const raw = fs.readFileSync(sqlPath, 'utf8');

  assert.equal(raw.includes('\r'), false, 'SQL file must be LF-only');
  assert.equal(raw.includes('\u2014'), false, 'SQL file must have zero em dashes');
  assert.equal(raw.includes('\u2013'), false, 'SQL file must have zero en dashes');
  assert.ok(raw.startsWith('BEGIN;\nSET LOCAL truth.session_id = \'Anti_Neon_C1\';'));
  assert.ok(raw.trimEnd().endsWith('COMMIT;'));
  assert.ok(raw.includes("v_expected text := 'bdb3bcaf82cc5aaf0e14b2f5dd20087c';"));
  assert.ok(raw.includes('SECURITY DEFINER'));
  assert.ok(raw.includes("SET search_path TO 'public'"));
  assert.ok(raw.includes("WHEN 'PRE_PANEL_ENFORCERS' THEN 'Pre-Panel Checks'"));
  assert.ok(raw.includes("WHEN 'PRE_PANEL_ASSUME_AND_SYN' THEN 'Pre-Panel Checks (Assume)'"));
  assert.ok(raw.includes("WHEN 'PRE_PANEL_CLOSE_DEF' THEN 'Pre-Panel Checks (Defender Close)'"));
  assert.ok(raw.includes("WHEN 'PRE_PANEL_CLOSE_CHAL' THEN 'Pre-Panel Checks (Challenger Close)'"));

  // Balanced parentheses check outside single-quoted literals
  let depth = 0;
  let inSingle = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'" && raw[i - 1] !== '\\') {
      if (inSingle && raw[i + 1] === "'") {
        i++;
        continue;
      }
      inSingle = !inSingle;
      continue;
    }
    if (!inSingle) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      assert.ok(depth >= 0, `negative paren depth at offset ${i}`);
    }
  }
  assert.equal(depth, 0, `unbalanced parentheses: final depth ${depth}`);
});
