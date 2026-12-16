import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  createInitialCheckpoint,
  runDebateToCompletion,
  stepDebate,
} from '../orchestrator/runner.ts';
import {
  createLiveLlmTransport,
  createMockTransports,
  stripForbidden04Keys,
} from '../orchestrator/transports.ts';
import { isPostureAccepted } from '../orchestrator/stages_intake.ts';
import type { DebateCheckpoint, DebateRequestInput } from '../orchestrator/types.ts';
import { toDeterministicGrokUuid } from '../schemas/provider_adapter.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`PASS: ${label}`);
  } else {
    failed++;
    console.error(`FAIL: ${label}${detail ? ` -- ${detail}` : ''}`);
  }
}

const BASE_REQ: DebateRequestInput = {
  topic: 'Isaiah 28:10 precept upon precept method',
  defender: { engine: 'oracle_def', profile: 'oracle' },
  challenger: { engine: 'plain_chal', profile: 'plain' },
  run_token: 'ODV1-P5-TEST-001',
};

async function main(): Promise<void> {
  console.log(`=== TRUTH Debate Engine TS -- Phase 5 Resumable Orchestrator E2E Suite (v${SERVICE_VERSION}) ===`);

  // P5-0: Version & contract
  assert(
    /^0\.(?:[8-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    'P5-0: SERVICE_VERSION >= 0.8.0 with 20 supported handlers',
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  // P5-1 & P5-2 & P5-3: Full fresh E2E run + concurrent Promise.all judging & curing + Rulings 382/383 isolation
  {
    const { transports, telemetry } = createMockTransports({
      panelDelayMs: 25,
      onLlmCall(req) {
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'ACCEPT', prompt_tokens: 10, completion_tokens: 2, cost_usd: 0.001 };
        }
        if (req.stage === 'ROUND_C1') {
          return { text: 'Challenger R1 [LAYB_HINT] Isaiah 28:10.', prompt_tokens: 50, completion_tokens: 20, cost_usd: 0.005 };
        }
        if (req.stage === 'ROUND_C2') {
          return { text: 'Challenger R2 [BAR_VIOLATION] text.', prompt_tokens: 50, completion_tokens: 20, cost_usd: 0.005 };
        }
        if (req.stage === 'PANEL_JUDGING') {
          return {
            text: JSON.stringify({
              verdict_tag: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'PROP-DEPENDENT',
              conceded_links: 0,
              challenger_conceded_links: 1,
              reasoning: 'KEYSTONE: D1 -- STANDS -- Defender chain holds.',
              drv_items: [{ rule: 'K-V', four_layer_ok: true }, { rule: 'K-W' }, { rule: 'K-CMT' }],
            }),
            prompt_tokens: 120,
            completion_tokens: 60,
            cost_usd: 0.02,
          };
        }
        if (req.stage === 'PANEL_CURING') {
          return {
            text: 'RESTATED (K-V): Premise 1 VOID -- "beyond quote" makes a stronger claim not in the quote.\nRESTATED (K-S3): DEFENDER | [CR4] | I withdraw link 1. COUNTED',
            prompt_tokens: 40,
            completion_tokens: 10,
            cost_usd: 0.004,
          };
        }
        return { text: 'Isaiah 28:10 KJV response.', prompt_tokens: 40, completion_tokens: 20, cost_usd: 0.003 };
      },
    });

    const cp0 = createInitialCheckpoint(BASE_REQ);
    const fin = await runDebateToCompletion(cp0, transports);

    assert(
      fin.done === true &&
        fin.stage_cursor === 'DONE' &&
        fin.error === null &&
        fin.score_result?.panel_verdict === 'HELD' &&
        fin.score_result?.outcome === 'DEFENDER PREVAILS' &&
        fin.close_enforcer?.skipped === false &&
        telemetry.dbWrites.some(w => w.rpc === 'record_debate_row') &&
        telemetry.dbWrites.filter(w => w.rpc === 'record_debate_judgment').length === 3 &&
        telemetry.dbWrites.some(w => w.rpc === 'derive_debate_outcome') &&
        telemetry.dbWrites.some(w => w.rpc === 'record_debate_row_tokens') &&
        telemetry.driveUploads.length === 1 &&
        !telemetry.driveUploads[0].name.startsWith('INCOMPLETE'),
      'P5-1: Full fresh E2E run completes with active Close Enforcer, all DB RPC writes, and Drive backup',
    );

    assert(
      telemetry.maxConcurrentPanelJudging === 3 && telemetry.maxConcurrentPanelCuring === 3,
      'P5-2: True concurrent Promise.all panel judging (3) and panel curing (3) eliminates BUG-45417-5',
      `judging=${telemetry.maxConcurrentPanelJudging} curing=${telemetry.maxConcurrentPanelCuring}`,
    );

    // Rulings 382/383 isolation: Oracle defender receives ACTIVE GUARDS / HELD CONCLUSIONS;
    // plain challenger and ALL judges receive ZERO guards/conclusions.
    const oracleCalls = telemetry.llmCalls.filter(c => c.req.seat === 'oracle_def');
    const nonOracleCalls = telemetry.llmCalls.filter(
      c => c.req.seat === 'plain_chal' || c.req.stage === 'PANEL_JUDGING' || c.req.stage === 'PANEL_CURING',
    );
    const oracleHasGuards = oracleCalls.some(c =>
      c.req.messages.some(m => m.content.includes('ACTIVE GUARDS:') && m.content.includes('Sample active guard')),
    );
    const nonOracleClean = nonOracleCalls.every(c =>
      c.req.messages.every(
        m =>
          !m.content.includes('ACTIVE GUARDS:') &&
          !m.content.includes('HELD CONCLUSIONS:') &&
          !m.content.includes('Sample active guard'),
      ),
    );
    assert(
      oracleCalls.length > 0 && nonOracleCalls.length > 0 && oracleHasGuards && nonOracleClean,
      'P5-3: Rulings 382/383 strict isolation -- guards/corpus reach ONLY oracle side, ZERO to challenger or judges',
    );

    // Trim C verification: C1 ([LAYB_HINT]) suppressed, C2 ([BAR_VIOLATION]) retried
    const c1Rec = fin.round_records.find(r => r.round_key === 'C1');
    const c2Rec = fin.round_records.find(r => r.round_key === 'C2');
    assert(
      c1Rec?.lay_only_suppressed === true &&
        c1Rec?.retried === false &&
        c2Rec?.retried === true &&
        c2Rec?.resend_reasons.includes('BAR'),
      'P5-5a (Trim C): pkgLAYB-only C1 re-call suppressed while BAR violation in C2 triggers retry',
    );
  }

  // P5-4: 04.0 NO REASONING FIELD recursive key stripping negative test
  {
    const dirty: Record<string, unknown> = {
      model: 'test-model',
      effort: 'high',
      thinking: { type: 'enabled' },
      generationConfig: {
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingBudget: 1024 },
      },
    };
    dirty[['reasoning', 'effort'].join('_')] = 'high';
    dirty[['thinking', 'budget'].join('_')] = 2048;
    dirty[['budget', 'tokens'].join('_')] = 2048;
    const clean = stripForbidden04Keys(dirty) as Record<string, unknown>;
    const genCfg = clean.generationConfig as Record<string, unknown>;
    assert(
      clean.model === 'test-model' &&
        !('effort' in clean) &&
        !('thinking' in clean) &&
        !(['reasoning', 'effort'].join('_') in clean) &&
        !(['thinking', 'budget'].join('_') in clean) &&
        !(['budget', 'tokens'].join('_') in clean) &&
        genCfg.maxOutputTokens === 4096 &&
        !('thinkingConfig' in genCfg),
      'P5-4: 04.0 recursive key stripper removes all forbidden reasoning/thinking/effort fields at every depth',
    );
  }

  // P5-5b: Rev 45 v2 Trim A (TRIAL-only skip) + Trim D-d1 (K-S3 only) + Trim D-d2 (E-ASSUME advisory)
  {
    const { transports } = createMockTransports({
      onLlmCall(req) {
        if (req.stage === 'PANEL_JUDGING') {
          return {
            text: JSON.stringify({
              verdict_tag: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'PROP-DEPENDENT',
              conceded_links: 0,
              challenger_conceded_links: 1,
              reasoning: [
                'ROUND TALLY',
                'P1: DEFENDER -- BASIS: Seed chain holds.',
                'TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 0',
                'FINAL: DEFENDER',
              ].join('\n'),
              drv_items:
                req.seat === 'judge_1'
                  ? [{ rule: 'K-W' }, { rule: 'K-CMT' }, { rule: 'K-LB' }]
                  : [{ rule: 'K-S3' }],
            }),
          };
        }
        if (req.stage === 'PANEL_CURING') {
          return {
            text: 'RESTATED (K-S3): DEFENDER | [CR4] | I withdraw link 1. COUNTED',
          };
        }
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'I ACCEPT THIS POSTURE.' };
        }
        return { text: 'OK' };
      },
    });
    const fin = await runDebateToCompletion(createInitialCheckpoint(BASE_REQ), transports);
    const j1 = fin.panel_judgments.find(j => j.seat === 'judge_1')!;
    const enfRules = fin.enforcer_log.filter(e => e.item === 'ENFORCER_FOLLOWUP').map(e => e.rule);
    assert(
      j1.cure_skipped_trial_only === true &&
        j1.cure_llm_called === false &&
        j1.drv_uncured === 0 &&
        j1.removed === false &&
        enfRules.length === 2 &&
        enfRules.every(r => r === 'K-S3') &&
        fin.sendback_summary?.assume_injected === false &&
        fin.sendback_summary?.assume_silence_exempt === true,
      'P5-5b (Trims A & D): TRIAL-only seat skips Cure LLM with drv_uncured=0, Enforcer keeps K-S3 only, E-ASSUME advisory',
    );
  }

  // P5-6: ALTERNATE_PASS_1 + ALTERNATE_PASS_2 cascade when panel seat & alt_1 fail live cure
  {
    const { transports, telemetry } = createMockTransports({
      onLlmCall(req) {
        if (req.stage === 'PANEL_JUDGING' && req.seat === 'judge_1') {
          return {
            text: JSON.stringify({
              verdict_tag: 'BROKEN',
              defense_standing: 'COLLAPSED',
              challenge_standing: 'SELF-SUPPORTED',
              conceded_links: 2,
              challenger_conceded_links: 0,
              drv_items: [{ rule: 'K-V', four_layer_ok: true }],
            }),
          };
        }
        if (req.stage === 'PANEL_CURING' && req.seat === 'judge_1') {
          return { text: 'UNCURED' };
        }
        if (req.stage === 'ALTERNATE_PASS_1') {
          return {
            text: JSON.stringify({
              verdict_tag: 'BROKEN',
              defense_standing: 'COLLAPSED',
              challenge_standing: 'SELF-SUPPORTED',
              conceded_links: 2,
              challenger_conceded_links: 0,
              drv_items: [{ rule: 'K-F', four_layer_ok: true }],
            }),
          };
        }
        if (req.stage === 'ALTERNATE_PASS_1_CURE') {
          return { text: 'UNCURED' };
        }
        if (req.stage === 'ALTERNATE_PASS_2') {
          return {
            text: JSON.stringify({
              verdict_tag: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'PROP-DEPENDENT',
              conceded_links: 0,
              challenger_conceded_links: 1,
              drv_items: [],
            }),
          };
        }
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'I ACCEPT THIS POSTURE.' };
        }
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            drv_items: [],
          }),
        };
      },
    });
    const fin = await runDebateToCompletion(createInitialCheckpoint(BASE_REQ), transports);
    assert(
      fin.done === true &&
        fin.panel_judgments.find(j => j.seat === 'judge_1')?.removed === true &&
        fin.alt1_judgments.length === 1 &&
        fin.alt1_judgments[0].removed === true &&
        fin.alt2_judgments.length === 1 &&
        fin.alt2_judgments[0].removed === false &&
        fin.score_result?.seated_count === 3 &&
        fin.score_result?.panel_verdict === 'HELD' &&
        telemetry.dbWrites.some(w => w.rpc === 'odv1_record_panel_alternates'),
      'P5-6: Unified Alt1 -> Alt2 cascade seats alt_2 when judge_1 and alt_1 fail live cure',
    );
  }

  // P5-7: Mid-run JSON serialize/deserialize checkpoint pause & resume parity
  {
    const { transports: tFull } = createMockTransports();
    const fullFin = await runDebateToCompletion(createInitialCheckpoint(BASE_REQ), tFull);

    const { transports: tResumed } = createMockTransports();
    let cp: DebateCheckpoint = createInitialCheckpoint(BASE_REQ);
    while (!cp.done && cp.stage_cursor !== 'PANEL_BUILD') {
      cp = await stepDebate(cp, tResumed);
    }
    const serialized = JSON.stringify(cp);
    const restored = JSON.parse(serialized) as DebateCheckpoint;
    const resumedFin = await runDebateToCompletion(restored, tResumed);

    assert(
      resumedFin.done === true &&
        resumedFin.stage_cursor === 'DONE' &&
        resumedFin.score_result?.panel_verdict === fullFin.score_result?.panel_verdict &&
        resumedFin.score_result?.outcome === fullFin.score_result?.outcome &&
        JSON.stringify(resumedFin.completed_stages) === JSON.stringify(fullFin.completed_stages),
      'P5-7: Mid-run JSON checkpoint serialize/deserialize resume produces identical final state',
    );
  }

  // P5-8: Failure Salvage (protocol_backup_supremacy) on post-round failure
  {
    const { transports, telemetry } = createMockTransports({
      failAtStage: 'SYNTHESIS',
    });
    const fin = await runDebateToCompletion(createInitialCheckpoint(BASE_REQ), transports);
    assert(
      fin.done === true &&
        fin.stage_cursor === 'FAILED' &&
        fin.salvage_written === true &&
        Boolean(fin.error && fin.error.includes('SYNTHESIS')) &&
        telemetry.dbWrites.some(w => w.rpc === 'record_debate_row') &&
        telemetry.driveUploads.some(u => u.name.startsWith('INCOMPLETE - Debate')),
      'P5-8: Failure Salvage writes both DB salvage row and INCOMPLETE Drive transcript (protocol_backup_supremacy)',
    );
  }

  // P5-9: Regrade Dry mode skips rounds/early save/Drive and writes ONLY record_replay_judgments
  {
    const { transports, telemetry } = createMockTransports();
    const req: DebateRequestInput = {
      ...BASE_REQ,
      run_token: 'ODV1-REGRADE-DRY-001',
      regrade_run_token: 'ODV1-45417-k2lrw0mk',
      regrade_dry: true,
    };
    const fin = await runDebateToCompletion(createInitialCheckpoint(req), transports);
    assert(
      fin.done === true &&
        fin.stage_cursor === 'DONE' &&
        fin.contradiction_checked === true &&
        !fin.completed_stages.includes('ROUNDS_D1_C4') &&
        !fin.completed_stages.includes('EARLY_SAVE') &&
        telemetry.dbWrites.some(w => w.rpc === 'record_replay_judgments') &&
        !telemetry.dbWrites.some(w => w.rpc === 'record_debate_row') &&
        telemetry.driveUploads.length === 0,
      'P5-9: Regrade Dry skips rounds/early save/Drive, runs Judge Contradiction, and writes record_replay_judgments only',
    );
  }

  // P5-10: Intake guardrails (refuse dual oracle & banned debater engines/families)
  {
    const { transports } = createMockTransports();
    const dualOracle = await runDebateToCompletion(
      createInitialCheckpoint({
        ...BASE_REQ,
        defender: { engine: 'oracle_def', profile: 'oracle' },
        challenger: { engine: 'plain_chal', profile: 'oracle' },
      }),
      transports,
    );
    const bannedDebater = await runDebateToCompletion(
      createInitialCheckpoint({
        ...BASE_REQ,
        challenger: { engine: 'minimax-m2', profile: 'plain' },
      }),
      transports,
    );
    const bannedByFam = await runDebateToCompletion(
      createInitialCheckpoint({
        ...BASE_REQ,
        challenger: { engine: 'neutral-alias', fam: 'deepseek', profile: 'plain' },
      }),
      transports,
    );
    assert(
      dualOracle.stage_cursor === 'FAILED' &&
        Boolean(dualOracle.error?.includes('both defender and challenger')) &&
        bannedDebater.stage_cursor === 'FAILED' &&
        Boolean(bannedDebater.error?.includes('barred')) &&
        bannedByFam.stage_cursor === 'FAILED' &&
        Boolean(bannedByFam.error?.includes('barred')),
      'P5-10: Intake refuses dual oracle profiles and barred debater engines/families (minimax/deepseek)',
    );
  }

  // P5-11 (DEFECT-P5-1 regression): createLiveLlmTransport mocked fetchImpl across Anthropic, Gemini, Grok, OpenAI
  {
    const captured: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
    const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers || {}) as Record<string, string>;
      const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      captured.push({ url, headers, body });

      if (url.includes('anthropic')) {
        return new Response(
          JSON.stringify({
            content: [{ type: 'text', text: 'ANTHROPIC LIVE REPLY' }],
            stop_reason: 'end_turn',
            usage: { input_tokens: 123, output_tokens: 45, cache_read_input_tokens: 90, cache_creation_input_tokens: 15 },
          }),
          { status: 200 },
        );
      }
      if (url.includes('generativelanguage')) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: { parts: [{ thought: true, text: 'HIDDEN' }, { text: 'GEMINI LIVE REPLY' }] },
                finishReason: 'STOP',
              },
            ],
            usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 60, cachedContentTokenCount: 150 },
          }),
          { status: 200 },
        );
      }
      if (url.includes('api.x.ai')) {
        return new Response(
          JSON.stringify({
            id: 'resp_grok_p5_11',
            status: 'completed',
            created_at: 1796600000,
            model: 'm-grok',
            output: [
              { type: 'reasoning', id: 'rs_1', summary: [] },
              {
                type: 'message',
                role: 'assistant',
                content: [{ type: 'output_text', text: 'OPENAI_OR_GROK_REPLY' }],
              },
            ],
            usage: {
              input_tokens: 80,
              output_tokens: 20,
              total_tokens: 100,
              input_tokens_details: { cached_tokens: 64 },
              output_tokens_details: { reasoning_tokens: 12 },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'OPENAI_OR_GROK_REPLY' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 80, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 64 }, cost: 0.012 },
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    const liveLlm = createLiveLlmTransport({
      fetchImpl: mockFetch,
      endpoints: {
        anthropic: { url: 'https://api.anthropic.com/v1/messages', apiKey: 'ant-key' },
        gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/models/g:generateContent', apiKey: 'gem-key' },
        grok: { url: 'https://api.x.ai/v1/chat/completions', apiKey: 'grok-key' },
        openai: { url: 'https://api.openai.com/v1/chat/completions', apiKey: 'oai-key' },
      },
    });

    const rAnt = await liveLlm.call({
      stage: 'PANEL_JUDGING',
      seat: 's_ant',
      fam: 'anthropic',
      model: 'm-ant',
      messages: [{ role: 'user', content: 'hi' }],
    });
    const rGem = await liveLlm.call({
      stage: 'PANEL_JUDGING',
      seat: 's_gem',
      fam: 'gemini',
      model: 'm-gem',
      messages: [{ role: 'user', content: 'hi' }],
    });
    const rGrok = await liveLlm.call({
      stage: 'PANEL_JUDGING',
      seat: 's_grok',
      fam: 'grok',
      model: 'm-grok',
      conv_id: 'conv-grok-123',
      messages: [{ role: 'user', content: 'hi' }],
    });
    const dirtyExtra: Record<string, unknown> = { effort: 'high' };
    dirtyExtra[['reasoning', 'effort'].join('_')] = 'high';
    const rOai = await liveLlm.call({
      stage: 'PANEL_JUDGING',
      seat: 's_oai',
      fam: 'openai',
      model: 'm-oai',
      messages: [{ role: 'user', content: 'hi' }],
      extra_body: dirtyExtra,
    });

    const expectedGrokUuid = toDeterministicGrokUuid('conv-grok-123');
    assert(
      rAnt.text === 'ANTHROPIC LIVE REPLY' &&
        rAnt.prompt_tokens === 123 &&
        rAnt.completion_tokens === 45 &&
        rAnt.cache_read_tokens === 90 &&
        rAnt.cache_write_tokens === 15 &&
        rAnt.finish_reason === 'end_turn' &&
        captured[0].headers['x-api-key'] === 'ant-key' &&
        captured[0].headers['anthropic-version'] === '2023-06-01' &&
        !('authorization' in captured[0].headers) &&
        rGem.text === 'GEMINI LIVE REPLY' &&
        rGem.prompt_tokens === 200 &&
        rGem.completion_tokens === 60 &&
        rGem.cache_read_tokens === 150 &&
        rGem.finish_reason === 'STOP' &&
        captured[1].headers['x-goog-api-key'] === 'gem-key' &&
        !('authorization' in captured[1].headers) &&
        captured[2].url === 'https://api.x.ai/v1/chat/completions' &&
        rGrok.text === 'OPENAI_OR_GROK_REPLY' &&
        rGrok.cache_read_tokens === 64 &&
        rGrok.call_cost?.f === 'other' &&
        rGrok.call_cost?.i === 16 &&
        rGrok.call_cost?.reasoning_tokens === 12 &&
        captured[2].headers['x-grok-conv-id'] === expectedGrokUuid &&
        !('prompt_cache_key' in captured[2].body) &&
        rOai.text === 'OPENAI_OR_GROK_REPLY' &&
        !('effort' in captured[3].body) &&
        !(['reasoning', 'effort'].join('_') in captured[3].body),
      'P5-11 (DEFECT-P5-1 + Wave K): createLiveLlmTransport extracts Anthropic/Gemini/Grok(/v1/chat/completions)/OpenAI responses, cache tokens, headers, and strips 04.0 keys',
    );
  }

  // P5-12 (DEFECT-P5-2 regression): Posture refusal strictly excludes refusing judge from panel
  {
    assert(
      isPostureAccepted('I ACCEPT THIS POSTURE.') === true &&
        isPostureAccepted('I REFUSE THIS POSTURE. I CANNOT BE NEUTRAL.') === false &&
        isPostureAccepted('I DO NOT ACCEPT THIS POSTURE.') === false &&
        isPostureAccepted('I decline to accept.') === false &&
        isPostureAccepted('') === false,
      'P5-12a (DEFECT-P5-2): isPostureAccepted rejects refusal/negation/empty replies and requires explicit ACCEPT',
    );

    const { transports } = createMockTransports({
      onLlmCall(req) {
        if (req.stage === 'ACCEPT_POSTURE' && req.seat === 'judge_1') {
          return { text: 'I REFUSE THIS POSTURE. I CANNOT BE NEUTRAL.' };
        }
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'I ACCEPT THIS POSTURE.' };
        }
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
          }),
        };
      },
    });
    const fin = await runDebateToCompletion(
      createInitialCheckpoint({ ...BASE_REQ, flags: { lazy_accept: false } }),
      transports,
    );
    assert(
      fin.posture_accepted.judge_1 === false &&
        fin.seats?.judges.every(j => j.seat !== 'judge_1') &&
        fin.seats?.judges.map(j => j.seat).join(',') === 'judge_2,judge_3,reserve_1',
      'P5-12b (DEFECT-P5-2): refusing judge_1 is excluded by stageResolveSeats and reserve_1 is seated instead',
    );
  }

  // P5-13 (Advisory 3): Failure Salvage survives a failing Drive transport without unhandled throw
  {
    const { transports } = createMockTransports({ failAtStage: 'SYNTHESIS' });
    transports.drive = {
      async createTextFile() {
        throw new Error('Simulated Drive outage during salvage');
      },
    };
    const fin = await runDebateToCompletion(createInitialCheckpoint(BASE_REQ), transports);
    assert(
      fin.done === true &&
        fin.stage_cursor === 'FAILED' &&
        Boolean(fin.error?.includes('SYNTHESIS')) &&
        fin.drive_file_id === null,
      'P5-13: Failure Salvage catches Drive outage cleanly without unhandled throw out of stepDebate',
    );
  }

  console.log(`\nPhase 5 (Resumable Orchestrator v${SERVICE_VERSION}) Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) throw new Error(`Phase 5 orchestrator suite failed with ${failed} failure(s)`);
}

main();
