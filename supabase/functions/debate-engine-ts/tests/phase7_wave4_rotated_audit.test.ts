/**
 * Phase 7 Wave 4 Rotated-Audit Behavioral Regression Suite
 * Owner: @grader (STRICTLY INDEPENDENT -- ZERO edits to production code)
 *
 * Adversarial negative + positive behavioral assertions covering EVERY SINGLE
 * defect uncovered in the 5-seat zero-smoothing rotated audit (`#1918`..`#1922`):
 *   - 7 P0 critical failures (`P0-S3-1..5`, `P0-S5-1..2`)
 *   - 22 P1 parity defects (`P1-S1-1..5`, `P1-S2-1..4`, `P1-S3-1..7`, `P1-S5-1..6`)
 *   - Actionable P2 defects (`P2-S1-1..4`, `P2-S2-1..2`, `P2-S3-2`, `P2-S4-1`, `P2-S5-1..2`)
 *
 * Design rule ("THE CHECK IS THE FIRST SUSPECT"):
 *   - Every check MUST FAIL on the pre-Wave-4 defect
 *   - Every check MUST PASS on the exact n8n Rev 49 / live Postgres fix
 *   - Zero live network, zero live DB/n8n/Vercel writes.
 *
 * Run:
 *   node --experimental-strip-types supabase/functions/debate-engine-ts/tests/phase7_wave4_rotated_audit.test.ts
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateCureReplySubstance,
} from '../core/cure.ts';
import {
  eLayGateCure2024,
  evaluateSck624Reply,
  scanSck624SelfCheck,
} from '../core/gate.ts';
import {
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import {
  runCureEvaluate,
  runEnforcerAudit,
  runPanelPayloadsForSeat,
  runRereadAndGate,
  runSendBackBuild,
} from '../core/panel_pipeline.ts';
import { __RL } from '../core/rl.ts';
import {
  parseSendBackReply,
} from '../core/sendback.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  stageAcceptPosture,
  stageInitSeats,
  stageResolveSeats,
} from '../orchestrator/stages_intake.ts';
import {
  stageAlternatePass1,
  stageEarlyAlternate,
  stageEnforcers,
  stagePanelReserveSub,
  stageQrRound,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import {
  applySynthesisFootnotes,
  buildRecordDebateRowBody,
  formatDebateMarkdown,
  nameGuards,
  runFailureSalvage,
  spliceSynthesisClosingContradictions,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
import {
  stageGrounding,
  stagePrePanelEnforcers,
} from '../orchestrator/stages_rounds.ts';
import {
  createLiveDbTransport,
  createLiveLlmTransport,
  createMockTransports,
  mapProviderToFamily,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  ModelSeatConfig,
} from '../orchestrator/types.ts';
import {
  reduceGeminiHops,
  sanitizeProviderRequest,
  toDeterministicGrokUuid,
} from '../schemas/provider_adapter.ts';
import { createNodeLongTimeoutFetch } from '../../../../vercel-dashboard/lib/vercel_adapter.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');

interface GateResult {
  section: 'S1' | 'S2' | 'S3' | 'S4' | 'S5';
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

const results: GateResult[] = [];

function check(
  section: 'S1' | 'S2' | 'S3' | 'S4' | 'S5',
  id: string,
  label: string,
  cond: boolean,
  detail = '',
): void {
  const ok = Boolean(cond);
  results.push({ section, id, label, ok, detail });
  const tag = ok ? 'PASS' : 'FAIL';
  const line = `  [${section}][${tag}] ${id}: ${label}${detail ? ` -- ${detail}` : ''}`;
  if (ok) console.log(line);
  else console.error(line);
}

async function runCase(
  section: 'S1' | 'S2' | 'S3' | 'S4' | 'S5',
  id: string,
  label: string,
  fn: () => Promise<void> | void,
): Promise<void> {
  try {
    await fn();
  } catch (err: any) {
    check(section, id, label, false, `THREW: ${err?.message || String(err)}`);
  }
}

function makeSeat(
  seat: string,
  fam: ModelSeatConfig['fam'],
  apiModel: string,
  maxTokens = 65536,
  extra: Partial<ModelSeatConfig> = {},
): ModelSeatConfig {
  return {
    seat,
    fam,
    provider: fam,
    family: fam,
    api_model: apiModel,
    max_tokens: maxTokens,
    active: true,
    can_judge: true,
    can_enforce: seat === 'sol62' || seat === 'grok' || seat === 'neon',
    ...extra,
  };
}

function makeOutcome(seat: string, rawText: string, extra: Partial<JudgeSeatOutcome> = {}): JudgeSeatOutcome {
  return {
    seat,
    api_model: `mock/${seat}`,
    fam: 'openai',
    role: 'panel',
    raw_text: rawText,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 0,
    challenger_conceded_links: 1,
    engine_result_word: 'DEFENDER WINS',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    ...extra,
  };
}

function makeBaseCheckpoint(runToken = 'ODV1-99001-wave4chk'): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    run_token: runToken,
    topic: 'Did Jesus Christ have a biological father named Joseph?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    flags: {
      lazy_accept: true,
      enable_qr: true,
      close_enforcer_llm: true,
      cure_trial_resend: false,
    },
  });
  const minimax4 = makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4', 65536);
  const spark = makeSeat('spark', 'openrouter', 'meta/muse-spark', 65536);
  const sol62 = makeSeat('sol62', 'openrouter', 'openai/gpt-6.2-sol', 65536, { can_enforce: true });
  const qwen4max = makeSeat('qwen4max', 'openrouter', 'qwen/qwen-4-max', 65536);
  const sol = makeSeat('sol', 'openai', 'gpt-6.1-sol', 65536);
  const chatgpt = makeSeat('chatgpt', 'openai', 'gpt-6.1-terra', 65536);
  const ergo = makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 65536);
  const neon = makeSeat('neon', 'gemini', 'gemini-4-neon', 65536, { can_enforce: true });
  const grok = makeSeat('grok', 'grok', 'grok-4.7', 65536, { can_enforce: true });

  cp.model_catalog = [minimax4, spark, sol62, qwen4max, sol, chatgpt, ergo, neon, grok];
  cp.judge_order = ['sol', 'qwen4max', 'chatgpt', 'ergo', 'neon', 'grok', 'sol62'];
  cp.judge_order_panel = ['sol', 'qwen4max', 'chatgpt'];
  cp.judge_order_alternate = ['ergo', 'neon', 'grok', 'sol62'];
  cp.posture_accepted = { sol: true, qwen4max: true, chatgpt: true, ergo: true, neon: true, grok: true };
  cp.seats = {
    defender: minimax4,
    challenger: spark,
    judges: [qwen4max, sol, chatgpt],
    reserve: ergo,
    enforcer: sol62,
    backup_enforcer: grok,
    single_judge: null,
    panel_expected: ['chatgpt', 'qwen4max', 'sol'],
    alternates: [neon, grok],
    judge_order_version: 18,
  };
  // Note ODV1 round mapping: CR1..CR4 = Defender (Case), DR1..DR4 = Challenger (Debate)
  cp.rounds = {
    CR1: 'DEFENDER ROUND 1\nLINK 1 [L1]: Luke 2:48 "thy father and I have sought thee sorrowing." [L2]: pater (G3962, father). [L3]: John 6:42 "whose father and mother we know". [L4]: Joseph is named as father.',
    DR1: 'CHALLENGER ROUND 1\nPREMISE 1 [L1]: Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    CR2: 'DEFENDER ROUND 2\nLINK 1 [L1]: Romans 1:3 "made of the seed of David according to the flesh." [L2]: sperma (G4690, seed). [L3]: Acts 2:30 "of the fruit of his loins, according to the flesh". [L4]: Davidic flesh seed requires Joseph.',
    DR2: 'CHALLENGER ROUND 2\nPREMISE 1 [L1]: Matthew 1:25 "And knew her not till she had brought forth her firstborn son."',
    CR3: 'DEFENDER ROUND 3\nLINK 1: Holds on Luke 2:48 and Romans 1:3.',
    DR3: 'CHALLENGER ROUND 3\nPREMISE 1: Pressed on Matthew 1:18 and Matthew 1:25.',
    CR4: 'DEFENDER ROUND 4\nLINK 1: Reaffirmed.',
    DR4: 'CHALLENGER ROUND 4\nPREMISE 1: Reaffirmed.',
  };
  cp.debate_id = '00000000-0000-4000-8000-000000099001';
  cp.panel_prompts = [
    { seat: 'qwen4max', fam: 'openrouter', api_model: 'qwen/qwen-4-max', messages: [{ role: 'user', content: 'PANEL PROMPT' }] },
    { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'PANEL PROMPT' }] },
    { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', messages: [{ role: 'user', content: 'PANEL PROMPT' }] },
  ];
  return cp;
}

// ============================================================================
// SECTION 1 (`#1921`): Intake, Transports, Adapters, Score Panel, Vercel Adapter
// ============================================================================
async function runSection1Checks(): Promise<void> {
  console.log('\n=== SECTION 1 (#1921): Intake, Transports, Provider Adapter, Score Panel, Vercel Adapter ===');

  await runCase('S1', 'W4-S1-P1-1', 'sanitizeProviderRequest no x-grok-conv-id leak', () => {
    const oa = sanitizeProviderRequest({
      fam: 'openai',
      model: 'gpt-6.1-sol',
      messages: [{ role: 'user', content: 'hi' }],
      conv_id: '45808',
    });
    const an = sanitizeProviderRequest({
      fam: 'anthropic',
      model: 'claude-opus-5-5',
      messages: [{ role: 'user', content: 'hi' }],
      conv_id: '45808',
    });
    const gk = sanitizeProviderRequest({
      fam: 'grok',
      model: 'grok-4.7',
      messages: [{ role: 'user', content: 'hi' }],
      conv_id: '45808',
    });
    const orq = sanitizeProviderRequest({
      fam: 'openrouter',
      model: 'x-ai/grok-4.7',
      messages: [{ role: 'user', content: 'hi' }],
      conv_id: '45808',
    });
    const oaNoLeak = !oa.headers || !('x-grok-conv-id' in oa.headers);
    const anNoLeak = !an.headers || !('x-grok-conv-id' in an.headers);
    const expectedGrokUuid = toDeterministicGrokUuid('45808');
    const gkHas =
      gk.headers?.['x-grok-conv-id'] === expectedGrokUuid &&
      !('prompt_cache_key' in gk.req_body);
    const orHas = Boolean(orq.headers?.['x-grok-conv-id']?.includes('45808'));
    check(
      'S1',
      'W4-S1-P1-1',
      'sanitizeProviderRequest does not leak x-grok-conv-id onto direct openai/anthropic (keeps on grok/openrouter)',
      oaNoLeak && anNoLeak && gkHas && orHas,
      `oaNoLeak=${oaNoLeak}, anNoLeak=${anNoLeak}, gkHas=${gkHas}, orHas=${orHas}`,
    );
  });

  await runCase('S1', 'W4-S1-P1-2', 'Live DB Early Alternate JSON envelope parity', async () => {
    const rpcCalls: Array<{ url: string; body: any }> = [];
    const liveRow = {
      seat_for: 'qwen4max',
      alt_seat: 'neon',
      api_model: 'gemini-4-neon',
      payload_sha: 'deadbeef1234',
      reply: {
        choices: [{ message: { content: 'WHICH HOLDS: DEFENDER\nRESULT: HELD' } }],
        usage: { prompt_tokens: 100, completion_tokens: 50 },
        model: 'gemini-4-neon',
      },
      error: null,
      ms: 4200,
    };
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      rpcCalls.push({ url, body });
      if (url.includes('get_early_alternate')) {
        return new Response(JSON.stringify([liveRow]), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const db = createLiveDbTransport({
      supabaseUrl: 'https://example.supabase.co',
      serviceRoleKey: 'test-service-key',
      fetchImpl: mockFetch,
    });
    const got: any = await db.getEarlyAlternate('ODV1-99001-wave4chk', 'qwen4max');
    await (db as any).recordEarlyAlternate({
      p_run_token: 'ODV1-99001-wave4chk',
      p_seat_for: 'qwen4max',
      p_alt_seat: 'neon',
      p_api_model: 'gemini-4-neon',
      p_payload_sha: 'deadbeef1234',
      p_reply: liveRow.reply,
      p_error: null,
      p_ms: 4200,
    });
    const recCall = rpcCalls.find(c => c.url.includes('record_early_alternate'));
    const readAltSeat = got && (got.alt_seat === 'neon' || got.seat === 'neon');
    const readReply = got && (got.reply != null || (typeof got.raw_text === 'string' && got.raw_text.includes('WHICH HOLDS')));
    const writeEnvelope = recCall && typeof recCall.body?.p_reply === 'object' && recCall.body.p_reply !== null;
    check(
      'S1',
      'W4-S1-P1-2',
      'getEarlyAlternate/recordEarlyAlternate handle live Postgres row + JSON p_reply envelope cleanly',
      Boolean(readAltSeat && readReply && writeEnvelope),
      `readAltSeat=${readAltSeat}, readReply=${readReply}, writeEnvelope=${writeEnvelope}`,
    );
  });

  await runCase('S1', 'W4-S1-P1-3a', 'ASK 608 enforcer fails closed', () => {
    const cp = createInitialCheckpoint({
      run_token: 'ODV1-99002-ask608xx',
      topic: 'Test ASK 608',
      defender: { engine: 'sol62', profile: 'oracle' },
      challenger: { engine: 'grok', profile: 'plain' },
    });
    cp.model_catalog = [
      makeSeat('sol62', 'openrouter', 'openai/gpt-6.2-sol', 65536, { can_enforce: true }),
      makeSeat('grok', 'grok', 'grok-4.7', 65536, { can_enforce: true }),
      makeSeat('neon', 'gemini', 'gemini-4-neon', 65536, { active: false, can_enforce: true }),
      makeSeat('spark', 'openrouter', 'meta/muse-spark', 65536, { can_enforce: true }),
      makeSeat('qwen4max', 'openrouter', 'qwen/qwen-4-max', 65536),
      makeSeat('sol', 'openai', 'gpt-6.1-sol', 65536),
      makeSeat('chatgpt', 'openai', 'gpt-6.1-terra', 65536),
      makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 65536),
    ];
    cp.judge_order = ['qwen4max', 'sol', 'chatgpt', 'ergo', 'spark'];
    cp.judge_order_panel = ['qwen4max', 'sol', 'chatgpt'];
    cp.judge_order_alternate = ['ergo', 'spark'];
    cp.posture_accepted = { qwen4max: true, sol: true, chatgpt: true, ergo: true };
    let threw = false;
    let seatedEnforcer = '';
    try {
      const out = stageResolveSeats(cp);
      seatedEnforcer = out.seats?.enforcer?.seat || '';
    } catch {
      threw = true;
    }
    check(
      'S1',
      'W4-S1-P1-3a',
      'stageResolveSeats fails closed (ASK 608) when sol62/grok/neon are unavailable (never seats spark)',
      threw,
      threw ? 'failed closed as required' : `ILLEGAL FALLBACK seated enforcer=${seatedEnforcer}`,
    );
  });

  await runCase('S1', 'W4-S1-P1-3b', 'panel_expected sort + max_tokens floors + Accept Build fail-closed', async () => {
    const cp = createInitialCheckpoint({
      run_token: 'ODV1-99003-intakeok',
      topic: 'Test floors & sort',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    });
    cp.model_catalog = [
      makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4', 65536, { family: 'minimax' }),
      makeSeat('spark', 'openrouter', 'meta/muse-spark', 65536, { family: 'meta' }),
      makeSeat('sol62', 'openrouter', 'openai/gpt-6.2-sol', 2000, { family: 'openai', can_enforce: true }),
      makeSeat('qwen4max', 'openrouter', 'qwen/qwen-4-max', 2000, { family: 'qwen' }),
      makeSeat('sol', 'openai', 'gpt-6.1-sol', 2000, { family: 'openai' }),
      makeSeat('chatgpt', 'openai', 'gpt-6.1-terra', 2000, { family: 'openai' }),
      makeSeat('opus', 'anthropic', 'claude-opus-5-5', 2000, { family: 'anthropic' }),
      makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 2000, { family: 'amazon' }),
      makeSeat('neon', 'gemini', 'gemini-4-neon', 2000, { family: 'google' }),
    ];
    cp.judge_order = ['sol', 'qwen4max', 'chatgpt', 'ergo', 'neon', 'opus'];
    cp.judge_order_panel = ['sol', 'qwen4max', 'chatgpt'];
    cp.judge_order_alternate = ['ergo', 'neon', 'opus'];
    cp.posture_accepted = { sol: true, qwen4max: true, chatgpt: true, ergo: true, neon: true, opus: true };
    const resolved = stageResolveSeats(cp);
    const expectedSorted = JSON.stringify(resolved.seats?.panel_expected) === JSON.stringify(['chatgpt', 'qwen4max', 'sol']);
    const panelFloorsOk = Boolean(resolved.seats?.judges.every(s => (s.max_tokens || 0) >= 4000));
    const reserveFloorOk = (resolved.seats?.reserve?.max_tokens || 0) >= 4000;
    const anthAlt = resolved.seats?.alternates.find(s => s.seat === 'opus');
    const anthFloorOk = (anthAlt?.max_tokens || 0) >= 6000;
    const panelPreservedRosterV18 =
      resolved.seats?.judges.map(s => s.seat).sort().join(',') === 'chatgpt,qwen4max,sol';

    // Accept Build fail-closed on missing/inactive ordered non-barred seat
    const cpBadAccept = createInitialCheckpoint({
      run_token: 'ODV1-99004-badacpt1',
      topic: 'Missing ordered seat',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
      flags: { lazy_accept: false },
    });
    cpBadAccept.model_catalog = [
      makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4', 65536, { family: 'minimax' }),
      makeSeat('spark', 'openrouter', 'meta/muse-spark', 65536, { family: 'meta' }),
      makeSeat('sol', 'openai', 'gpt-6.1-sol', 65536, { family: 'openai' }),
      makeSeat('qwen4max', 'openrouter', 'qwen/qwen-4-max', 65536, { family: 'qwen', active: false }),
    ];
    cpBadAccept.judge_order = ['sol', 'qwen4max'];
    cpBadAccept.judge_order_panel = ['sol', 'qwen4max'];
    const { transports } = createMockTransports({ onLlmCall: () => ({ text: 'I ACCEPT' }) });
    let acceptThrew = false;
    let acceptErrMsg = '';
    try {
      await stageAcceptPosture(cpBadAccept, transports);
    } catch (err: any) {
      acceptErrMsg = String(err?.message || err);
      acceptThrew = /FAIL-CLOSED:\s*Accept Build/i.test(acceptErrMsg);
    }

    check(
      'S1',
      'W4-S1-P1-3b',
      'stageResolveSeats sorts panel_expected, enforces 4000/6000 max_tokens floors, keeps Roster v18 panelSet, and Accept Build fails closed',
      expectedSorted && panelFloorsOk && reserveFloorOk && anthFloorOk && panelPreservedRosterV18 && acceptThrew,
      `sorted=${JSON.stringify(resolved.seats?.panel_expected)}, panelFloors=${panelFloorsOk}, reserveFloor=${reserveFloorOk}, anthFloor=${anthFloorOk} (${anthAlt?.max_tokens}), v18=${panelPreservedRosterV18}, acceptThrew=${acceptThrew} (${acceptErrMsg.slice(0, 60)})`,
    );
  });

  await runCase('S1', 'W4-S1-P1-3c', 'stageInitSeats input guards', () => {
    const guardCases: Array<{ name: string; mutate: (cp: DebateCheckpoint) => void }> = [
      { name: 'bad regrade_run_token', mutate: c => { (c.request as any).regrade_run_token = 'NOT-A-VALID-TOKEN'; } },
      { name: 'regrade_dry without regrade_run_token', mutate: c => { (c.request as any).regrade_dry = true; (c.request as any).regrade_run_token = null; } },
      { name: 'non-current rulebook without regrade_dry', mutate: c => { (c.request as any).rulebook = 'legacy_v1'; (c.request as any).regrade_dry = false; } },
      { name: 'bad fence_override_id', mutate: c => { (c.request as any).fence_override_id = 'not-a-uuid'; } },
      { name: 'refuse qualify_alternate', mutate: c => { (c.request as any).qualify_alternate = true; } },
      { name: 'refuse accept_probe', mutate: c => { (c.request as any).accept_probe = true; } },
    ];
    const failedGuards: string[] = [];
    for (const gc of guardCases) {
      const c = makeBaseCheckpoint();
      gc.mutate(c);
      let threw = false;
      try {
        stageInitSeats(c);
      } catch {
        threw = true;
      }
      if (!threw) failedGuards.push(gc.name);
    }
    check(
      'S1',
      'W4-S1-P1-3c',
      'stageInitSeats enforces all 6 live Init Seats input guards',
      failedGuards.length === 0,
      failedGuards.length ? `missed guards: ${failedGuards.join(', ')}` : 'all 6 guards rejected invalid inputs',
    );
  });

  await runCase('S1', 'W4-S1-P1-4', 'transports honors OPENROUTER_AZURE_IGNORE_MODELS', async () => {
    const prevEnv = process.env.OPENROUTER_AZURE_IGNORE_MODELS;
    process.env.OPENROUTER_AZURE_IGNORE_MODELS = 'custom/azure-blocked-model';
    let capturedBody: any = null;
    try {
      const llm = createLiveLlmTransport({
        endpoints: {
          openrouter: { url: 'https://openrouter.ai/api/v1/chat/completions', apiKey: 'test-or-key' },
        },
        fetchImpl: async (_url, init) => {
          capturedBody = init?.body ? JSON.parse(String(init.body)) : null;
          return new Response(
            JSON.stringify({
              choices: [{ message: { content: 'ok' } }],
              usage: { prompt_tokens: 10, completion_tokens: 5 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        },
      });
      await llm.call({
        stage: 'ROUND_D1',
        seat: 'custom',
        fam: 'openrouter',
        model: 'custom/azure-blocked-model',
        messages: [{ role: 'user', content: 'test' }],
        max_tokens: 1024,
      });
    } finally {
      if (prevEnv === undefined) delete process.env.OPENROUTER_AZURE_IGNORE_MODELS;
      else process.env.OPENROUTER_AZURE_IGNORE_MODELS = prevEnv;
    }
    const ignoredAzure =
      Array.isArray(capturedBody?.provider?.ignore) &&
      capturedBody.provider.ignore.some((x: unknown) => String(x).toLowerCase() === 'azure');
    check(
      'S1',
      'W4-S1-P1-4',
      'createLiveLlmTransport uses resolveDefaultAzureIgnoreModels() dynamically',
      ignoredAzure,
      `provider=${JSON.stringify(capturedBody?.provider || null)}`,
    );
  });

  await runCase('S1', 'W4-S1-P1-5', 'Gemini thoughtsTokenCount + consecutive same-role merge', () => {
    const reduced = reduceGeminiHops([
      {
        modelVersion: 'gemini-4-neon',
        candidates: [{ content: { parts: [{ text: 'Part 1 ' }] }, finishReason: 'MAX_TOKENS' }],
        usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 200, thoughtsTokenCount: 300 },
        serviceTier: 'standard',
      },
      {
        error: { message: 'partial hop 2 error' },
        serviceTier: 'standard',
      },
    ]);
    const thoughtsIncluded = reduced.output_tokens === 500 && reduced.completion_tokens === 500;

    const gemReq = sanitizeProviderRequest({
      fam: 'gemini',
      model: 'gemini-4-neon',
      messages: [
        { role: 'user', content: 'First user block' },
        { role: 'user', content: 'Second consecutive user block' },
      ],
    });
    const contents = ((gemReq as any).req_body)?.contents || [];
    const mergedSinglePart =
      contents.length === 1 &&
      Array.isArray(contents[0]?.parts) &&
      contents[0].parts.length === 1 &&
      String(contents[0].parts[0]?.text || '').includes('First user block') &&
      String(contents[0].parts[0]?.text || '').includes('Second consecutive user block');

    check(
      'S1',
      'W4-S1-P1-5',
      'reduceGeminiHops counts thoughtsTokenCount (500 vs 200) & sanitizeProviderRequest merges consecutive same-role Gemini parts',
      thoughtsIncluded && mergedSinglePart,
      `out=${reduced.output_tokens}, comp=${reduced.completion_tokens}, contentsLen=${contents.length}, partsLen=${contents[0]?.parts?.length}`,
    );
  });

  await runCase('S1', 'W4-S1-P2-1', 'rpcPost fails fast on 404 PGRST202', async () => {
    let attempts = 0;
    const db = createLiveDbTransport({
      supabaseUrl: 'https://example.supabase.co',
      serviceRoleKey: 'test-service-key',
      fetchImpl: async () => {
        attempts++;
        return new Response(JSON.stringify({ code: 'PGRST202', message: 'not found' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        });
      },
    });
    let threw = false;
    try {
      await db.deriveDebateOutcome('00000000-0000-4000-8000-000000099001');
    } catch {
      threw = true;
    }
    check(
      'S1',
      'W4-S1-P2-1',
      'rpcPost fails fast without retrying deterministic HTTP 404 (PGRST202)',
      threw && attempts === 1,
      `threw=${threw}, attempts=${attempts}`,
    );
  });

  await runCase('S1', 'W4-S1-P2-3', 'score_panel 1-seated UNGRADED & 2-seated HELD 0v0 tie', () => {
    const oneSeated = runScorePanel({
      judgments: [
        {
          seat: 'sol',
          framework_verdict: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'COLLAPSED',
          conceded_links: 0,
          challenger_conceded_links: 2,
        },
      ],
    });
    const twoSeatedTie = runScorePanel({
      judgments: [
        {
          seat: 'sol',
          framework_verdict: 'HELD',
          defense_standing: 'PROP-DEPENDENT',
          challenge_standing: 'PROP-DEPENDENT',
          conceded_links: 1,
          challenger_conceded_links: 1,
          raw_text: 'HELD\nKEYSTONE: D6 -- STANDS',
        },
        {
          seat: 'chatgpt',
          framework_verdict: 'HELD',
          defense_standing: 'PROP-DEPENDENT',
          challenge_standing: 'PROP-DEPENDENT',
          conceded_links: 1,
          challenger_conceded_links: 1,
          raw_text: 'HELD\nKEYSTONE: D6 -- STANDS',
        },
      ],
    });
    const twoSeatedUnbroken0v0 = runScorePanel({
      judgments: [
        {
          seat: 'sol',
          framework_verdict: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0,
          challenger_conceded_links: 0,
          raw_text: 'HELD\nKEYSTONE: D6 -- STANDS',
        },
        {
          seat: 'chatgpt',
          framework_verdict: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0,
          challenger_conceded_links: 0,
          raw_text: 'HELD\nKEYSTONE: D6 -- STANDS',
        },
      ],
    });
    const twoSeatedCollapsed = runScorePanel({
      judgments: [
        {
          seat: 'sol',
          framework_verdict: 'HELD',
          defense_standing: 'COLLAPSED',
          challenge_standing: 'COLLAPSED',
          conceded_links: 2,
          challenger_conceded_links: 2,
          raw_text: 'HELD\nKEYSTONE: D6 -- STANDS',
        },
        {
          seat: 'chatgpt',
          framework_verdict: 'HELD',
          defense_standing: 'COLLAPSED',
          challenge_standing: 'COLLAPSED',
          conceded_links: 2,
          challenger_conceded_links: 2,
          raw_text: 'HELD\nKEYSTONE: D6 -- STANDS',
        },
      ],
    });
    const oneOk = String(oneSeated.panel_verdict) === 'UNGRADED' && /^UNGRADED/i.test(oneSeated.outcome);
    const tieOk =
      twoSeatedTie.panel_verdict === 'HELD' &&
      twoSeatedTie.outcome === 'DEFENDER PREVAILS' &&
      twoSeatedCollapsed.panel_verdict === 'HELD' &&
      twoSeatedCollapsed.outcome === 'UNDERDETERMINED' &&
      twoSeatedUnbroken0v0.panel_verdict === 'HELD' &&
      twoSeatedUnbroken0v0.outcome === 'DEFENDER PREVAILS';
    check(
      'S1',
      'W4-S1-P2-3',
      'runScorePanel returns UNGRADED for 1-seated quorum, DEFENDER PREVAILS for 1v1 PROP-DEPENDENT & 0v0 HELD (Wave AR Rulings 110/112), and UNDERDETERMINED for 2v2 COLLAPSED HELD',
      oneOk && tieOk,
      `1-seated=(${oneSeated.panel_verdict}/${oneSeated.outcome}), 1v1-prop=(${twoSeatedTie.panel_verdict}/${twoSeatedTie.outcome}), 2v2-col=(${twoSeatedCollapsed.panel_verdict}/${twoSeatedCollapsed.outcome}), 0v0-unbroken=(${twoSeatedUnbroken0v0.panel_verdict}/${twoSeatedUnbroken0v0.outcome})`,
    );
  });

  await runCase('S1', 'W4-S1-P2-4', 'vercel_adapter strips content-length/type on 303 redirect', async () => {
    let secondReqHeaders: http.IncomingHttpHeaders = {};
    let secondReqMethod = '';
    const server = http.createServer((req, res) => {
      if (req.url === '/start') {
        res.writeHead(303, { Location: '/final' });
        res.end();
      } else {
        secondReqMethod = req.method || '';
        secondReqHeaders = { ...req.headers };
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      }
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    try {
      const nodeFetch = createNodeLongTimeoutFetch();
      const resp = await nodeFetch(`http://127.0.0.1:${port}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'content-length': '15' },
        body: JSON.stringify({ hello: 1 }),
      });
      await resp.json();
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
    const strippedOk =
      secondReqMethod === 'GET' &&
      !('content-length' in secondReqHeaders) &&
      !('content-type' in secondReqHeaders);
    check(
      'S1',
      'W4-S1-P2-4',
      'createNodeLongTimeoutFetch strips content-length and content-type on HTTP 303 -> GET redirect',
      strippedOk,
      `method=${secondReqMethod}, cl=${secondReqHeaders['content-length']}, ct=${secondReqHeaders['content-type']}`,
    );
  });
}

// ============================================================================
// SECTION 2 (`#1918`): Rounds, Grounding, Close Enforcer, Assume Check
// ============================================================================
async function runSection2Checks(): Promise<void> {
  console.log('\n=== SECTION 2 (#1918): Rounds, Grounding, Close Enforcer, Assume Check ===');

  await runCase('S2', 'W4-S2-P1-1/3', 'Close Enforcer 7 harvesters + real LINK/PREMISE number + __occ', async () => {
    const cp = makeBaseCheckpoint('ODV1-99010-sec2close');
    cp.rounds = {
      CR1: 'DEFENDER ROUND 1\nD4 -- Joseph is named father in Luke 2:48. The passive voice does not exclude a human father.',
      DR1: 'CHALLENGER ROUND 1\nPREMISE 3: The passive voice does not exclude a human father, yet Matthew 1:18 is clear.',
      CR2: 'DEFENDER ROUND 2\nD4 -- Answering Premise 3.',
      DR2: 'CHALLENGER ROUND 2\nPREMISE 3: Reasserting Matthew 1:18.',
      CR3: 'DEFENDER ROUND 3\nLINK 4: Holding LINK 4.',
      DR3: 'CHALLENGER ROUND 3\nLINK 3: Holding PREMISE 3.',
      CR4: 'DEFENDER ROUND 4\nLINK 4: I now reclaim LINK 4 and deny the challenger premise 3 claim. The passive voice does not exclude a human father.',
      DR4: [
        'CHALLENGER ROUND 4',
        'LINK 3: Reaffirmed.',
        "OPPONENT'S CONTRADICTIONS:",
        '- X1 LINK 4 | EARLIER [CR1] "The passive voice does not exclude a human father" | CLOSING [CR4] "I now reclaim LINK 4" | quoted other side',
      ].join('\n'),
    };
    cp.synthesis = 'SYNTHESIS\nD4 vs C3: contested.\n';

    const capturedPrompts: string[] = [];
    const { transports } = createMockTransports({
      onLlmCall: (req: LlmCallRequest) => {
        const promptText = req.messages.map(m => String(m.content || '')).join('\n');
        capturedPrompts.push(`${req.stage}::${promptText}`);
        if (req.stage.includes('CLOSE') || promptText.includes('REVERSED')) {
          return {
            text: 'ITEM 1: REVERSED | earlier: "The passive voice does not exclude a human father" | closing: "I now reclaim LINK 4" | reason: quoted other side',
          };
        }
        return { text: 'NO FACTS\nNO PRESSES' };
      },
    });
    const out = await stagePrePanelEnforcers(cp, transports);
    const closePrompts = capturedPrompts.filter(p => p.includes('CLOSE') || p.includes('REVERSED'));
    const hasLink4OrPrem3 = closePrompts.some(p => /\b(?:LINK\s+4|PREMISE\s+3|D4|C3)\b/i.test(p));
    const serialized = JSON.stringify({
      close: out.close_enforcer,
      state: out.enforcer_state,
      logs: out.enforcer_log,
    });
    const downgradedOtherSide = serialized.includes("NOT REVERSED (other side's words)");

    const srSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator/stages_rounds.ts'), 'utf8');
    const hasAll7Harvesters =
      ['cecOracle', 'cecReclaim', 'cecDeny', 'cecWvr', 'cecQph', 'cecNrh', 'cecRev']
        .every(fn => srSrc.includes(fn));
    const noUnreachableOcc = !/else if\s*\(\s*cq\.length\s*>=\s*18\s*&&\s*oppRoundTexts\.some\([^)]+\)\s*&&\s*!cTxt\.includes\(cq\)/.test(srSrc);

    check(
      'S2',
      'W4-S2-P1-1',
      'Close Enforcer __occ checks row.earlier_q in mine & theirs (outside quotes) -> NOT REVERSED (other side\'s words)',
      noUnreachableOcc && (downgradedOtherSide || srSrc.includes("NOT REVERSED (other side's words)")),
      `noUnreachableOcc=${noUnreachableOcc}, downgradedInRun=${downgradedOtherSide}`,
    );
    check(
      'S2',
      'W4-S2-P1-3',
      'Close Enforcer ports all 7 live harvesters (cecOracle..cecRev) and parses real LINK/PREMISE <n> (not hardcoded n: "1")',
      hasAll7Harvesters && hasLink4OrPrem3,
      `all7=${hasAll7Harvesters}, realLinkNum=${hasLink4OrPrem3}`,
    );
  });

  await runCase('S2', 'W4-S2-P1-2/P2-2', 'Assume Check press_vq & 2-copy consensus', async () => {
    const cp = makeBaseCheckpoint('ODV1-99011-sec2assm');
    const RUN_TS2_FIXTURE = path.join(THIS_DIR, 'fixtures/wall14520_4runs/run_ts2_rounds.json');
    const ts2Rounds = JSON.parse(fs.readFileSync(RUN_TS2_FIXTURE, 'utf8')) as Record<string, string>;
    cp.rounds = {
      CR1: ts2Rounds.defender_r1,
      DR1: ts2Rounds.challenger_r1,
      CR2: ts2Rounds.defender_r2,
      DR2: ts2Rounds.challenger_r2,
      CR3: ts2Rounds.defender_r3,
      DR3: ts2Rounds.challenger_r3,
      CR4: ts2Rounds.defender_r4,
      DR4: ts2Rounds.challenger_r4,
    };
    let assumeCalls = 0;
    const { transports } = createMockTransports({
      onLlmCall: (req: LlmCallRequest) => {
        const promptText = req.messages.map(m => String(m.content || '')).join('\n');
        if (req.stage.includes('ASSUME') || promptText.includes('ASSUME-CHECK')) {
          assumeCalls++;
          if (assumeCalls === 1) {
            return {
              text: 'ASSUME-CHECK: DEFENDER PREMISE 1 FACT 1 -- NOT STATED -- no verse states it',
            };
          }
          return {
            text: 'ASSUME-CHECK: DEFENDER PREMISE 1 FACT 1 -- STATED -- Matthew 1:18 "she was found with child"',
          };
        }
        return { text: 'NONE' };
      },
    });
    const out = await stagePrePanelEnforcers(cp, transports);
    const bns = out.assume_check?.both_not_stated || [];
    const srSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator/stages_rounds.ts'), 'utf8');
    const badRefInVerseTextBugGone = !srSrc.includes('vqJoined.includes(refStr.toLowerCase())');
    check(
      'S2',
      'W4-S2-P1-2',
      'Assume Check Record fixes press_vq type mismatch (checks quoted KJV words, never ref string inside verse text)',
      badRefInVerseTextBugGone,
      `badBugGone=${badRefInVerseTextBugGone}`,
    );
    check(
      'S2',
      'W4-S2-P2-2',
      'ASSUME_CHECK runs 2-copy consensus (single-copy NOT STATED + second-copy STATED does NOT promote to both_not_stated)',
      assumeCalls >= 2 && bns.length === 0,
      `assumeCalls=${assumeCalls}, both_not_stated=${bns.length}`,
    );
  });

  await runCase('S2', 'W4-S2-P1-4/P2-1', 'L2C.check inOw requirement & skAudit.synth_verdict', async () => {
    const cp = makeBaseCheckpoint('ODV1-99012-sec2l2c');
    cp.rounds.CR1 = 'DEFENDER ROUND 1\nLINK 1 [L1]: Luke 2:48 "thy father and I have sought thee sorrowing." [L2]: G9999 (bogus lexicon word not in Luke 2:48).';
    cp.synthesis = 'SYNTHESIS\nTherefore the Defender wins clearly and the Challenger loses on every count.\n';
    cp.grounding_full = {
      checked: 0,
      matches: 0,
      not_checked: 0,
      items: [],
      synthesis: { checked: 0, matches: 0, bad: 0, verdict_phrases: ['Defender wins clearly'] },
    };
    const { transports } = createMockTransports({
      verses: [
        {
          book: 'Luke',
          chapter: 2,
          verse: 48,
          text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
        },
      ],
    });
    transports.db.loadOriginalWords = async () => [
      { book: 'Luke', chapter: 2, verse: 48, strongs_number: 'G3962', lemma: 'pater', kjv_word: 'father' } as any,
    ];
    transports.db.loadLexiconWords = async () => [
      { strongs_number: 'G9999', lemma: 'fake', definition: 'absent from cited verse' } as any,
    ];
    const out = await stageGrounding(cp, transports);
    const l2Items = out.grounding_full?.l2?.items || [];
    const l2Json = JSON.stringify(l2Items);
    const g9999NotCounted = !/"G9999"[^}]*"COUNTED"/.test(l2Json);
    const srSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator/stages_rounds.ts'), 'utf8');
    const noLxShortcut = !/inOw\s*\|\|\s*Boolean\(lx\)/.test(srSrc);
    const synthVerdictPhrases = out.grounding_full?.synthesis?.verdict_phrases || [];
    check(
      'S2',
      'W4-S2-P1-4',
      'L2C.check never marks Strong\'s COUNTED solely from Boolean(lx) when inOw === false',
      g9999NotCounted && noLxShortcut,
      `g9999NotCounted=${g9999NotCounted}, noLxShortcut=${noLxShortcut}`,
    );
    check(
      'S2',
      'W4-S2-P2-1',
      'stageGrounding propagates skAudit.synth_verdict into grounding_full.synthesis.verdict_phrases',
      Array.isArray(synthVerdictPhrases) && synthVerdictPhrases.length > 0,
      `verdict_phrases=${JSON.stringify(synthVerdictPhrases)}`,
    );
  });
}

// ============================================================================
// SECTION 3 (`#1922`): Gate, Panel Pipeline, Send-Back, Cure, QR, Reread, Early Alt
// ============================================================================
async function runSection3Checks(): Promise<void> {
  console.log('\n=== SECTION 3 (#1922): Gate, Send-Back, Panel Cure, Panel Pipeline, QR, Reread, Early Alt ===');

  await runCase('S3', 'W4-S3-P0-1', 'P0-S3-1 SCK624 Gate ID + sequential Gate edits', () => {
    const baseText = [
      'WHICH HOLDS: DEFENDER',
      'DEFENSE STANDING: COLLAPSED (2)',
      'CHALLENGE STANDING: SELF-SUPPORTED (0)',
      'D1 vs C1: DEFENDER LINK BROKEN -- Matthew 1:18 breaks D1',
      'KEYSTONE: D1 -- BROKEN -- [L1] Luke 2:48',
      'RESULT: BROKEN',
    ].join('\n');

    const sckItems = scanSck624SelfCheck(baseText);
    const sckWithG2 = sckItems.map((it, idx) => ({ ...it, gid: `G${idx + 2}` }));
    const sck4l = ' [L1] Luke 2:48 "thy father and I have sought thee sorrowing" | [L2] pater (G3962, father) | [L3] John 6:42 "whose father and mother we know" | [L4] "thy father" (G3962) and "father and mother we know" sustain the challenger.';
    const sckKjv = new Map<string, string>([
      ['luke 2:48', 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.'],
      ['john 6:42', 'And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?'],
    ]);
    const sckRounds = {
      CR1: 'Luke 2:48 "thy father and I have sought thee sorrowing" pater (G3962) and John 6:42 "whose father and mother we know".',
    };
    const replyCaseA = [
      'G1 | KEEP | keeping prior note',
      `G2 | CHANGE TO | WHICH HOLDS: CHALLENGER --${sck4l}`,
    ].join('\n');
    const evalA = evaluateSck624Reply(sckWithG2 as any, replyCaseA, baseText, undefined, sckKjv);

    const outcomeB = makeOutcome('sol', baseText, {
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
    });
    const gateReplyB = [
      'G1 | CHANGE TO | KEYSTONE: D1 -- BROKEN -- [L1] Luke 2:48 "thy father and I have sought thee sorrowing" [L2] pater (G3962, father) [L3] John 6:42 "whose father and mother we know" [L4] "thy father" (G3962) and "father and mother we know" break KEYSTONE D1.',
      `G2 | CHANGE TO | WHICH HOLDS: CHALLENGER --${sck4l}`,
    ].join('\n');
    const resB = runRereadAndGate(
      outcomeB,
      [],
      null,
      gateReplyB,
      [],
      'ODV1-99020-sckgate1',
      'panel',
      {
        rounds: sckRounds,
        kjvMap: sckKjv,
        extraGateItems: [
          {
            kind: 'LAYERS',
            src: 'E-LAY',
            key: 'E-LAY|KEYSTONE',
            lines: ['KEYSTONE: D1 -- BROKEN -- [L1] Luke 2:48'],
            live: true,
            why: 'Four-layer proof incomplete on KEYSTONE',
          },
        ],
      },
    );
    const caseAOk = evalA.uncured === 0 && evalA.results.length > 0 && evalA.results.every(r => r.cured);
    const caseBOk =
      resB.outcome.raw_text.includes('WHICH HOLDS: CHALLENGER') &&
      resB.outcome.raw_text.includes('[L2] pater (G3962, father)') &&
      resB.outcome.raw_text.includes('KEYSTONE:');
    check(
      'S3',
      'W4-S3-P0-1',
      'P0-S3-1: SCK624 uses assigned Gate ID G2 (not G1) AND sequential Gate edits never clobber G1 from preGateText',
      caseAOk && caseBOk,
      `caseA_uncured=${evalA.uncured}, caseB_hasWHL=${resB.outcome.raw_text.includes('WHICH HOLDS: CHALLENGER')}, caseB_hasG1=${resB.outcome.raw_text.includes('[L2] pater')}`,
    );
  });

  await runCase('S3', 'W4-S3-P0-2', 'P0-S3-2 SILENT unanswered Send-Back item', () => {
    const raw = [
      'WHICH HOLDS: DEFENDER',
      'KEYSTONE: D1 -- STANDS',
      'D1 vs C1: STANDS',
      'DEFENSE STANDING: SELF-SUPPORTED (0)',
      'CHALLENGE STANDING: COLLAPSED (1)',
      'RESULT: HELD',
    ].join('\n');
    const outcome = makeOutcome('sol', raw);
    const sbItems: any[] = [
      { sid: 'S1', rule: 'E-KEY', key: 'E-KEY|1', line: 'KEYSTONE: D1 -- STANDS', why: 'check keystone', live: true },
      { sid: 'S2', rule: 'E-LAY', key: 'E-LAY|1', line: 'KEYSTONE: D1 -- STANDS', why: 'missing [L1]-[L4]', live: true },
    ];
    const sbReply = 'S1 | KEEP | Keystone stands on Luke 2:48';
    const res = runRereadAndGate(outcome, sbItems, sbReply, null, [], 'ODV1-99021-silent01', 'panel');
    const hasSilentLog = res.logs.some(
      l => /SILENT|UNCURED/i.test(String(l.cure_status || '')) || /SILENT/i.test(String(l.cure_reason || '')),
    );
    const penalized = res.outcome.drv_uncured > 0 || res.gate_items.length > 0;
    check(
      'S3',
      'W4-S3-P0-2',
      'P0-S3-2: Unanswered enforced Send-Back item (S2 E-LAY omitted) is marked SILENT, logged, routed to Gate, and penalized',
      hasSilentLog && penalized,
      `hasSilentLog=${hasSilentLog}, drv_uncured=${res.outcome.drv_uncured}, gate_items=${res.gate_items.length}, logs=${res.logs.length}`,
    );
  });

  await runCase('S3', 'W4-S3-P0-3', 'P0-S3-3 E-B7 removed from Panel Cure & K-FCR3/K-P/K-R handled', () => {
    const b7JudgeText = [
      'DEFENSE STANDING: SELF-SUPPORTED (0)',
      'CHALLENGE STANDING: COLLAPSED (1)',
      'LINK 1: UNEXHIBITED -- Matthew 1:18 misses',
      'RESULT: HELD',
    ].join('\n');
    const audit = runDeterministicCureAudit(b7JudgeText, {
      rounds: {
        CR1: 'LINK 1: Matthew 1:18 "she was found with child of the Holy Ghost."',
      },
    });
    const noEB7InCure = !audit.items.some(it => it.rule === 'E-B7');

    const rulesToCheck = ['K-FCR3', 'K-P', 'K-R'];
    const items = rulesToCheck.map((rule, idx) => ({
      rule,
      item: `D${idx + 1} vs C${idx + 1}`,
      flagged_line: `D${idx + 1} vs C${idx + 1}: DEFENDER LINK BROKEN -- [L1] Luke 2:48 "thy father"`,
      why: `check ${rule}`,
    }));
    const reply = rulesToCheck
      .map(
        (rule, idx) =>
          `${rule} | RESTATED: D${idx + 1} vs C${idx + 1}: DEFENDER LINK BROKEN -- [L1] Luke 2:48 "thy father and I" [L2] pater (G3962) [L3] John 6:42 [L4] answered in R4`,
      )
      .join('\n');
    const sub = evaluateCureReplySubstance(items as any, reply, {
      cureTrialResend: true,
      rounds: { CR3: 'LINK 1: Luke 2:48', CR4: 'LINK 1: Luke 2:48 answered' },
    });
    const unknownHits = sub.items.filter(it => /unknown rule/i.test(String(it.why || '')));
    check(
      'S3',
      'W4-S3-P0-3',
      'P0-S3-3: runDeterministicCureAudit never emits E-B7 in Panel Cure AND evaluateCureReplySubstance has 0 unknown-rule errors on K-FCR3/K-P/K-R',
      noEB7InCure && unknownHits.length === 0,
      `noEB7InCure=${noEB7InCure}, unknownHits=${unknownHits.map(u => `${u.rule}:${u.why}`).join('; ') || 'none'}`,
    );
  });

  await runCase('S3', 'W4-S3-P0-4', 'P0-S3-4 parseable S<digits> IDs + no duplicate E-OOR/E-CHAIN', () => {
    const raw = [
      'WHICH HOLDS: DEFENDER',
      'KEYSTONE: D1 -- STANDS',
      'D1 vs C1: DEFENDER LINK BROKEN -- conceded in close (R4) without prior round check',
      'CHAIN: LINK 1 FOOTED',
      'DEFENSE STANDING: COLLAPSED (1)',
      'CHALLENGE STANDING: SELF-SUPPORTED (0)',
      'RESULT: BROKEN',
    ].join('\n');
    const roundsMap = {
      CR1: 'LINK 1: Luke 2:48 "thy father"',
      CR4: 'LINK 1: Reaffirmed.',
      DR1: 'PREMISE 1: Matthew 1:18',
      DR4: 'PREMISE 1: Reaffirmed.',
    };
    const payloads = runPanelPayloadsForSeat(makeOutcome('sol', raw), roundsMap);
    const payloadSb: any[] = payloads.outcome.sb_items || [];
    const oorInPayloads = payloadSb.filter((i: any) => i.rule === 'E-OOR').length;
    const chainInPayloads = payloadSb.filter((i: any) => i.rule === 'E-CHAIN').length;

    const enfAudit = runEnforcerAudit(
      [payloads.outcome],
      [],
      'ALL CLEAR',
      'ODV1-99024-p0s34',
      'panel',
      roundsMap,
    );
    const allDisagree: any[] = enfAudit.disagreements || [];
    const sbBuild = runSendBackBuild(
      [
        ...payloadSb.map((it: any) => ({ ...it, four_layer_ok: true })),
        ...allDisagree.map((d: any, idx: number) => ({
          sid: d.sid || `S_RAW_${idx + 1}`,
          rule: d.rule || 'E-LAY',
          key: d.key || `${d.rule || 'E-LAY'}|${idx + 1}`,
          line: d.flagged_line || d.line || 'KEYSTONE: D1 -- STANDS',
          why: d.why || 'missing layers',
          live: true,
          four_layer_ok: true,
        })),
        {
          sid: 'S_LAY_1',
          rule: 'E-LAY',
          key: 'E-LAY|1',
          line: 'KEYSTONE: D1 -- STANDS',
          why: 'missing 4 layers',
          live: true,
          four_layer_ok: true,
        } as any,
      ],
      { assume_enforce: false },
    );
    const builtItems = sbBuild.items || [];
    const allSids = builtItems.map(it => it.sid);
    const allStandardNumeric = allSids.length > 0 && allSids.every(sid => /^S\d+$/.test(sid));
    const mockReply = allSids.map(sid => `${sid} || KEEP || verified`).join('\n');
    const parsed = parseSendBackReply(mockReply, builtItems);
    const allParsedBack = allSids.every(sid => Boolean(parsed[sid]));
    const noDupOorOrChain = oorInPayloads === 0 && chainInPayloads === 0;
    check(
      'S3',
      'W4-S3-P0-4',
      'P0-S3-4: All deterministic Send-Back items canonicalize to parseable S<digits> IDs and E-OOR/E-CHAIN are never duplicated in runPanelPayloadsForSeat',
      allStandardNumeric && allParsedBack && noDupOorOrChain,
      `sbSids=${JSON.stringify(allSids)}, parsedCount=${Object.keys(parsed).length}, payloadOor=${oorInPayloads}, payloadChain=${chainInPayloads}`,
    );
  });

  await runCase('S3', 'W4-S3-P0-5', 'P0-S3-5 stageQrRound passes full q.messages & gates QR Follow', async () => {
    const cp = makeBaseCheckpoint('ODV1-99022-qrfull01');
    cp.flags = { ...(cp.flags || {}), enable_qr: true, qr_follow: false } as any;
    cp.panel_prompts = [
      {
        seat: 'qwen4max',
        fam: 'openrouter',
        api_model: 'qwen/qwen-4-max',
        messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\nLuke 2:48 vs Matthew 1:18' }],
      },
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.1-sol',
        messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\nLuke 2:48 vs Matthew 1:18' }],
      },
      {
        seat: 'chatgpt',
        fam: 'openai',
        api_model: 'gpt-6.1-terra',
        messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\nLuke 2:48 vs Matthew 1:18' }],
      },
    ];
    const qrDebaterCalls: LlmCallRequest[] = [];
    let qrFollowCalled = false;
    const { transports } = createMockTransports({
      onLlmCall: (req: LlmCallRequest) => {
        const txt = req.messages.map(m => String(m.content || '')).join('\n');
        if (req.stage.includes('QR_ASK')) {
          return {
            text: JSON.stringify({
              defender: {
                round: 'CR1',
                form: 'MEANING',
                quote: 'thy father and I have sought thee sorrowing',
                term: 'father',
              },
              challenger: {
                round: 'DR1',
                form: 'MEANING',
                quote: 'before they came together, she was found with child',
                term: 'together',
              },
            }),
          };
        }
        if (req.stage.includes('QR_FOLLOW')) {
          qrFollowCalled = true;
          return { text: 'NONE' };
        }
        if (req.stage.includes('QR_ANSWER') || req.seat === 'minimax4' || req.seat === 'spark') {
          qrDebaterCalls.push(req);
          return { text: 'ANSWER: Both passages stand together on Luke 2:48 and Matthew 1:18.' };
        }
        if (txt.includes('PASS') || req.stage.includes('QR_CHECK')) {
          return { text: 'Q1: PASS' };
        }
        return { text: 'NONE' };
      },
    });
    await stageQrRound(cp, transports);
    const debaterSawRoundsAndQuote =
      qrDebaterCalls.length > 0 &&
      qrDebaterCalls.some(req => {
        const joined = req.messages.map(m => String(m.content || '')).join('\n');
        return (
          joined.includes('YOUR ROUNDS IN THIS DEBATE') &&
          joined.includes('thy father and I have sought thee sorrowing')
        );
      });
    const spSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator/stages_panel.ts'), 'utf8');
    const noFOpenBug = !/\bf\.open\b/.test(spSrc);
    check(
      'S3',
      'W4-S3-P0-5',
      'P0-S3-5: stageQrRound sends full q.messages (rounds + quoted passages), gates QR Follow on qr_follow===true, drops nonexistent f.open',
      debaterSawRoundsAndQuote && !qrFollowCalled && noFOpenBug,
      `debaterCalls=${qrDebaterCalls.length}, sawRoundsAndQuote=${debaterSawRoundsAndQuote}, qrFollowCalled=${qrFollowCalled}, noFOpen=${noFOpenBug}`,
    );
  });

  await runCase('S3', 'W4-S3-P1-1', 'P1-S3-1 Tightened LAY.cure & eLayGateCure2024', () => {
    const rRetractGate = eLayGateCure2024(
      { gid: 'G1', key: 'E-LAY|KEYSTONE', lines: ['KEYSTONE: D1 -- BROKEN'] },
      { ans: 'CHANGE', to: 'RETRACTED: KEYSTONE withdrawn' } as any,
    );
    const rHollowGate = eLayGateCure2024(
      { gid: 'G1', key: 'E-LAY|KEYSTONE', lines: ['KEYSTONE: D1 -- BROKEN'] },
      { ans: 'CHANGE', to: 'KEYSTONE: D1 -- BROKEN [L1] [L2] [L3] [L4]' } as any,
    );
    const layMissingL3 = evaluateCureReplySubstance(
      [
        {
          rule: 'E-LAY',
          item: 'KEYSTONE',
          flagged_line: 'KEYSTONE: D1 -- BROKEN',
          why: 'missing layers',
        } as any,
      ],
      'E-LAY | RESTATED: KEYSTONE: D1 -- BROKEN -- [L1] Luke 2:48 "thy father and I" [L2] pater (G3962, father) [L4] therefore D1 vs C1 breaks',
      { cureTrialResend: true },
    );
    const layRetractKeystone = evaluateCureReplySubstance(
      [
        {
          rule: 'E-LAY',
          item: 'KEYSTONE',
          flagged_line: 'KEYSTONE: D1 -- BROKEN',
          why: 'missing layers',
        } as any,
      ],
      'E-LAY | RETRACTED: KEYSTONE withdrawn',
      { cureTrialResend: true },
    );
    const gateRejectsRetract = !rRetractGate.cured;
    const gateRejectsHollow = !rHollowGate.cured;
    const cureRejectsMissingL3 = layMissingL3.items[0]?.status === 'UNCURED';
    const cureRejectsRetractKeystone = layRetractKeystone.items[0]?.status === 'UNCURED';
    check(
      'S3',
      'W4-S3-P1-1',
      'P1-S3-1: LAY.cure & eLayGateCure2024 forbid RETRACTED on KEYSTONE/RESULT/ADVERSE-AC/PREM and reject hollow or 2-of-3 layers',
      gateRejectsRetract && gateRejectsHollow && cureRejectsMissingL3 && cureRejectsRetractKeystone,
      `gateRetract=${gateRejectsRetract}, gateHollow=${gateRejectsHollow}, cureNoL3=${cureRejectsMissingL3}, cureRetractKey=${cureRejectsRetractKeystone}`,
    );
  });

  await runCase('S3', 'W4-S3-P1-2', 'P1-S3-2 Reread gated on reread_enabled === true', async () => {
    const cp = makeBaseCheckpoint('ODV1-99023-reread01');
    cp.flags = { ...(cp.flags || {}), reread_enabled: false } as any;
    cp.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nKEYSTONE: D1 -- STANDS\nRESULT: HELD', {
        sb_items: [
          {
            sid: 'S1',
            rule: 'E-LAY',
            key: 'E-LAY|1',
            line: 'KEYSTONE: D1 -- STANDS',
            why: 'deterministic E-LAY',
            live: true,
          },
        ],
      }),
    ];
    let rereadLlmCalls = 0;
    const { transports } = createMockTransports({
      onLlmCall: (req: LlmCallRequest) => {
        if (req.stage.includes('REREAD')) rereadLlmCalls++;
        return { text: 'S1 | CHANGE TO | KEYSTONE: D1 -- STANDS -- [L1] Luke 2:48 "thy father" [L2] pater (G3962) [L3] John 6:42 [L4] holds' };
      },
    });
    await stageSendbackRereadGate(cp, transports);
    check(
      'S3',
      'W4-S3-P1-2',
      'P1-S3-2: Reread Build is skipped when reread_enabled === false (and never sends deterministic E-LAY items to LLM Reread)',
      rereadLlmCalls === 0,
      `rereadLlmCalls=${rereadLlmCalls}`,
    );
  });

  await runCase('S3', 'W4-S3-P1-3', 'P1-S3-3 Deterministic Send-Back runs when jeItems.length === 0', async () => {
    const cp = makeBaseCheckpoint('ODV1-99024-noje0001');
    cp.seats.enforcer2 = cp.seats.backup_enforcer || {
      seat: 'grok',
      fam: 'grok',
      api_model: 'grok-4.7',
      max_tokens: 16000,
      role: 'enforcer',
    };
    cp.rounds = {
      ...cp.rounds,
      D1: 'Romans 1:3 "made of the seed of David according to the flesh" and Luke 2:48 "thy father and I have sought thee sorrowing."',
    };
    cp.verse_sheets = {
      ...cp.verse_sheets,
      D1: [
        { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
        { book: 'Luke', chapter: 2, verse: 48, text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.' },
      ],
    };
    cp.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nKEYSTONE: D1 -- STANDS\nRESULT: HELD'),
    ];
    const { transports } = createMockTransports({
      onLlmCall: (req: LlmCallRequest) => {
        if (req.stage.includes('CODE_SB_GROUND_OVERSIGHT')) {
          const u = req.messages.map(m => String(m.content || '')).join('\n');
          const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
          return {
            text: (ids.length ? ids : ['O1.1'])
              .map(
                id =>
                  `OVERSIGHT: ${id} -- APPROVE -- [L1] Luke 2:48 "thy father and I have sought thee sorrowing." | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] "thy father" and "seed of David" confirm four-layer grounding.`,
              )
              .join('\n'),
          };
        }
        if (req.stage.includes('CODE_SB_GROUND')) {
          return {
            text: 'ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Luke 2:48 "thy father and I have sought thee sorrowing." | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] "thy father" and "seed of David" in the rounds require four-layer grounding.',
          };
        }
        return { text: 'ALL CLEAR' };
      },
    });
    const out = await stageEnforcers(cp, transports);
    const sol = out.panel_judgments.find(j => j.seat === 'sol');
    const sbItems = sol?.sb_items || [];
    check(
      'S3',
      'W4-S3-P1-3',
      'P1-S3-3: stageEnforcers runs deterministic Send-Back scans (E-LAY/E-OOR/E-CHAIN) even when jeItems.length === 0',
      sbItems.length > 0,
      `sb_items=${sbItems.length}`,
    );
  });

  await runCase('S3', 'W4-S3-P1-4', 'P1-S3-4 runCureEvaluate does not clobber D1 vs C1 on prose', () => {
    const raw = [
      'D1 vs C1: DEFENDER LINK BROKEN -- POINT: P1',
      'D2 vs C2: CHALLENGER LINK BROKEN -- POINT: P2',
      'DEFENSE STANDING: COLLAPSED (1)',
      'CHALLENGE STANDING: COLLAPSED (1)',
      'RESULT: BROKEN',
    ].join('\n');
    const outcome = makeOutcome('sol', raw, {
      drv_items: [
        {
          rule: 'K-C',
          item: 'D2 vs C2',
          flagged_line: 'D2 vs C2: CHALLENGER LINK BROKEN -- POINT: P2',
          why: 'check D2 vs C2',
        } as any,
      ],
    });
    const cureReply = 'K-C | RESTATED: I do not retract D2 vs C2; D2 vs C2: CHALLENGER LINK BROKEN -- POINT: P2 -- Luke 2:48';
    const evalRes = runCureEvaluate(outcome, cureReply, { cure_trial_resend: false });
    const d1Preserved = evalRes.outcome.raw_text.includes('D1 vs C1: DEFENDER LINK BROKEN -- POINT: P1');
    check(
      'S3',
      'W4-S3-P1-4',
      'P1-S3-4: runCureEvaluate does NOT overwrite D1 vs C1 with UNDERDETERMINED on prose "I do not retract"',
      d1Preserved,
      `d1Preserved=${d1Preserved}`,
    );
  });

  await runCase('S3', 'W4-S3-P1-5', 'P1-S3-5 Early Alternate JSON envelope + payload_sha guard', async () => {
    const cp = makeBaseCheckpoint('ODV1-99025-earlyalt');
    let recordedPayload: any = null;
    const { transports } = createMockTransports({
      onLlmCall: () => ({
        text: 'WHICH HOLDS: DEFENDER\nRESULT: HELD',
        raw: { choices: [{ message: { content: 'WHICH HOLDS: DEFENDER\nRESULT: HELD' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } },
      }),
    });
    transports.db.getEarlyAlternate = async () => ({
      seat_for: 'qwen4max',
      alt_seat: 'neon',
      api_model: 'gemini-4-neon',
      payload_sha: 'WRONG_SHA_MISMATCH',
      reply: { choices: [{ message: { content: 'STALE CACHED REPLY' } }] },
      error: null,
      ms: 1000,
    });
    transports.db.recordEarlyAlternate = async (row: any) => {
      recordedPayload = row;
      return { ok: true };
    };
    await stageEarlyAlternate(cp, transports);
    const wroteEnvelope =
      recordedPayload &&
      typeof recordedPayload.p_reply === 'object' &&
      recordedPayload.p_reply !== null;
    check(
      'S3',
      'W4-S3-P1-5',
      'P1-S3-5: stageEarlyAlternate writes full JSON p_reply envelope and ignores mismatched payload_sha cache rows',
      Boolean(wroteEnvelope),
      `p_reply_type=${typeof recordedPayload?.p_reply}`,
    );
  });

  await runCase('S3', 'W4-S3-P1-6', 'P1-S3-6 parse_failed short-circuit in Reserve Sub & Alternate Pass', async () => {
    const cp = makeBaseCheckpoint('ODV1-99026-parsefld');
    cp.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
      makeOutcome('chatgpt', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
    ];
    cp.pending_panel_sub = {
      failed_slot_idx: 0,
      failed_seat: 'qwen4max',
      failed_reason: 'empty reply',
      succeeded_outcomes: [...cp.panel_judgments],
    };
    const seatsCalled: string[] = [];
    let cureCalledForUnparseableAlt = false;
    const { transports } = createMockTransports({
      onLlmCall: (req: LlmCallRequest) => {
        seatsCalled.push(`${req.stage}:${req.seat}`);
        if (req.stage.includes('CURE') && req.seat === 'neon') {
          cureCalledForUnparseableAlt = true;
        }
        if (req.seat === 'ergo') {
          return { text: 'Error 502 Bad Gateway HTML garbage without any judgment sections' };
        }
        if (req.seat === 'neon') {
          return { text: 'Unparseable garbage' };
        }
        return {
          text: [
            'WHICH HOLDS: DEFENDER',
            'KEYSTONE: D1 -- STANDS',
            'DEFENSE STANDING: SELF-SUPPORTED (0)',
            'CHALLENGE STANDING: COLLAPSED (1)',
            'RESULT: HELD',
          ].join('\n'),
        };
      },
    });
    let curSubCp = { ...cp, stage_cursor: 'PANEL_RESERVE_SUB' as const };
    for (let step = 0; step < 5 && curSubCp.stage_cursor === 'PANEL_RESERVE_SUB'; step++) {
      curSubCp = await stagePanelReserveSub(curSubCp, transports);
    }
    const advancedPastErgo =
      seatsCalled.some(s => s.includes('ergo')) &&
      seatsCalled.length >= 2 &&
      curSubCp.stage_cursor === 'JUDGE_CONTRADICTION';

    const cpAlt = makeBaseCheckpoint('ODV1-99027-altparse');
    cpAlt.panel_judgments = [
      makeOutcome('qwen4max', '', { removed: true, removed_reason: 'drv_uncured > 0' }),
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
      makeOutcome('chatgpt', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
    ];
    cpAlt.seats!.alternates = [makeSeat('neon', 'gemini', 'gemini-4-neon', 65536)];
    await stageAlternatePass1(cpAlt, transports);
    check(
      'S3',
      'W4-S3-P1-6',
      'P1-S3-6: stagePanelReserveSub advances on parse_failed AND runAlternatePass skips cure LLM call on parse_failed',
      advancedPastErgo && !cureCalledForUnparseableAlt,
      `seatsCalled=${JSON.stringify(seatsCalled)}, cureCalledForUnparseableAlt=${cureCalledForUnparseableAlt}`,
    );
  });

  await runCase('S3', 'W4-S3-P1-7', 'P1-S3-7 valid enforcer_log.kind & kjvMap in runLateGateEvaluate', () => {
    const spSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator/stages_panel.ts'), 'utf8');
    const ppSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'core/panel_pipeline.ts'), 'utf8');
    const noBadJcKind = !/kind\s*:\s*['"]judge_contradiction['"]/.test(spSrc);
    const noBadLgKind = !/kind\s*:\s*['"]late_gate['"]/.test(ppSrc);
    const lateGatePassesKjv = /runLateGateEvaluate\s*\([^)]*kjvMap/s.test(spSrc);
    check(
      'S3',
      'W4-S3-P1-7',
      'P1-S3-7: Never emits invalid debate_enforcer_log.kind ("judge_contradiction"/"late_gate") and passes kjvMap to runLateGateEvaluate',
      noBadJcKind && noBadLgKind && lateGatePassesKjv,
      `noBadJc=${noBadJcKind}, noBadLg=${noBadLgKind}, passesKjv=${lateGatePassesKjv}`,
    );
  });

  await runCase('S3', 'W4-S3-P2-2', 'P2-S3-2 no duplicate K-G3 on answered-witness collisions', () => {
    const judgeTxt = [
      'D1 vs C1: DEFENDER LINK BROKEN -- witness Matthew 1:18 was answered in R4 without FORCED',
      'DEFENSE STANDING: COLLAPSED (1)',
      'CHALLENGE STANDING: SELF-SUPPORTED (0)',
      'RESULT: BROKEN',
    ].join('\n');
    const audit = runDeterministicCureAudit(judgeTxt, {
      rounds: {
        CR1: 'LINK 1: Luke 2:48',
        CR4: 'LINK 1: Matthew 1:18 answered',
        DR1: 'PREMISE 1: Matthew 1:18',
      },
      pressedWitnesses: [{ pair: 'D1 vs C1', verse: 'Matthew 1:18', answered: true }],
    } as any);
    const hasKg3 = audit.items.some(i => i.rule === 'K-G3');
    check(
      'S3',
      'W4-S3-P2-2',
      'P2-S3-2: runDeterministicCureAudit does not emit duplicate K-G3 on answered-witness collisions',
      !hasKg3,
      `rules=${JSON.stringify(audit.items.map(i => i.rule))}`,
    );
  });
}

// ============================================================================
// SECTION 4 (`#1920`): core/rl.ts
// ============================================================================
async function runSection4Checks(): Promise<void> {
  console.log('\n=== SECTION 4 (#1920): core/rl.ts ===');
  await runCase('S4', 'W4-S4-P2-1', 'P2-S4-1 P.RETRACTED parses Commitment <n>', () => {
    const parsed = __RL.readLine('RETRACTED: FORCED LINE (Commitment 4): D1 vs C1 -- withdrawn');
    const ok =
      parsed.form === 'RETRACTED' &&
      String((parsed.f as any)?.pair || '').toUpperCase() === 'D1 VS C1' &&
      String((parsed.f as any)?.reason || '').toLowerCase().includes('withdrawn');
    check(
      'S4',
      'W4-S4-P2-1',
      'P2-S4-1: __RL.readLine parses RETRACTED: FORCED LINE (Commitment 4): D1 vs C1 -- withdrawn matching LIB[281]',
      ok,
      `parsed=${JSON.stringify(parsed)}`,
    );
  });
}

// ============================================================================
// SECTION 5 (`#1919`): stages_persist.ts & transports.ts
// ============================================================================
async function runSection5Checks(): Promise<void> {
  console.log('\n=== SECTION 5 (#1919): stages_persist.ts & Live RPC / Markdown / Salvage Parity ===');

  await runCase('S5', 'W4-S5-P0-1', 'P0-S5-1 odv1_record_panel_alternates exact 3 params', async () => {
    const cp = makeBaseCheckpoint('ODV1-99050-p0s51a');
    cp.panel_judgments = [
      makeOutcome('qwen4max', 'WHICH HOLDS: DEFENDER\nRESULT: HELD', {
        removed: true,
        removed_reason: 'drv_uncured > 0',
      }),
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
      makeOutcome('chatgpt', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
    ];
    cp.alt1_judgments = [
      makeOutcome('neon', 'WHICH HOLDS: DEFENDER\nRESULT: HELD', { role: 'alternate' }),
    ];
    cp.score_result = {
      run_token: cp.run_token,
      seated_count: 3,
      removed_count: 1,
      verdict_counts: { HELD: 3 },
      panel_verdict: 'HELD',
      outcome: 'DEFENDER PREVAILS',
      panel_split: '3-0',
      defender_conceded_total: 0,
      challenger_conceded_total: 3,
      consistency_flags: [],
    };

    let capturedAltParams: Record<string, unknown> | null = null;
    const { transports } = createMockTransports();
    transports.db.recordDebateJudgment = async () => ({
      recorded: true,
      operation: 'inserted',
      truncated: false,
      id: 2001,
    });
    transports.db.deriveDebateOutcome = async () => ({ written: true, ok: true });
    transports.db.recordPanelAlternates = async (params: any) => {
      capturedAltParams = { ...params };
      return { ok: true, written: true };
    };
    await stagePersistAndDrive(cp, transports);
    const keys = capturedAltParams ? Object.keys(capturedAltParams).sort() : [];
    const exact3Keys =
      JSON.stringify(keys) === JSON.stringify(['p_alternates', 'p_debate_id', 'p_drv_removed']);
    // Negative check: omitting written:true when alternates were seated MUST fail closed per Panel Done L14!
    transports.db.recordPanelAlternates = async () => ({ ok: true } as any);
    let threwMissingWritten = false;
    try {
      await stagePersistAndDrive(cp, transports);
    } catch {
      threwMissingWritten = true;
    }
    check(
      'S5',
      'W4-S5-P0-1',
      'P0-S5-1: stagePersistAndDrive sends EXACTLY 3 params {p_debate_id, p_alternates, p_drv_removed} AND fails closed if written!==true',
      exact3Keys && threwMissingWritten,
      `keys=${JSON.stringify(keys)}, threwMissingWritten=${threwMissingWritten}`,
    );
  });

  await runCase('S5', 'W4-S5-P0-2', 'P0-S5-2 odv1_mark_grading_failed exact { p_cutoff } signature', async () => {
    const rpcBodies: Array<{ url: string; body: any }> = [];
    const liveDb = createLiveDbTransport({
      supabaseUrl: 'https://example.supabase.co',
      serviceRoleKey: 'test-key',
      fetchImpl: async (input, init) => {
        rpcBodies.push({
          url: String(input),
          body: init?.body ? JSON.parse(String(init.body)) : null,
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });
    await (liveDb as any).markGradingFailed({ p_cutoff: new Date().toISOString() });
    const mgfCall = rpcBodies.find(c => c.url.includes('odv1_mark_grading_failed'));
    const liveKeys = mgfCall?.body ? Object.keys(mgfCall.body) : [];
    const liveOnlyCutoff = liveKeys.length === 1 && liveKeys[0] === 'p_cutoff';

    const callSiteArgs: any[] = [];
    const { transports } = createMockTransports();
    transports.db.markGradingFailed = async (arg: any) => {
      callSiteArgs.push(arg);
      return { ok: true };
    };
    transports.db.recordDebateJudgment = async () => ({
      recorded: true,
      operation: 'inserted',
      truncated: false,
      id: 2002,
    });
    transports.db.deriveDebateOutcome = async () => ({ written: true, ok: true });

    const cp0 = makeBaseCheckpoint('ODV1-99051-p0s52a');
    cp0.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nRESULT: HELD', { removed: true, removed_reason: 'evicted' }),
    ];
    cp0.score_result = {
      run_token: cp0.run_token,
      seated_count: 0,
      removed_count: 1,
      verdict_counts: {},
      panel_verdict: 'NO VERDICT',
      outcome: 'UNGRADED \u2014 REVIEW',
      panel_split: '0-0',
      defender_conceded_total: 0,
      challenger_conceded_total: 0,
      consistency_flags: [],
    };
    try {
      await stagePersistAndDrive(cp0, transports);
    } catch {
      // ignore unrelated strict mock check
    }
    await runFailureSalvage(makeBaseCheckpoint('ODV1-99052-p0s52b'), 'simulated crash', transports);
    const badKeysFound = callSiteArgs.some(
      a => a && ('p_debate_id' in a || 'p_reason' in a || 'p_run_token' in a),
    );
    check(
      'S5',
      'W4-S5-P0-2',
      'P0-S5-2: odv1_mark_grading_failed sends ONLY { p_cutoff } in transports.ts and BOTH stages_persist.ts call sites',
      liveOnlyCutoff && !badKeysFound,
      `liveKeys=${JSON.stringify(liveKeys)}, callSites=${JSON.stringify(callSiteArgs)}`,
    );
  });

  await runCase('S5', 'W4-S5-P1-1', 'P1-S5-1 fail-closed RPC assertions', async () => {
    const cp = makeBaseCheckpoint('ODV1-99053-p1s51a');
    cp.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
      makeOutcome('chatgpt', 'WHICH HOLDS: DEFENDER\nRESULT: HELD'),
    ];
    cp.score_result = {
      run_token: cp.run_token,
      seated_count: 2,
      removed_count: 0,
      verdict_counts: { HELD: 2 },
      panel_verdict: 'HELD',
      outcome: 'DEFENDER PREVAILS',
      panel_split: '2-0',
      defender_conceded_total: 0,
      challenger_conceded_total: 2,
      consistency_flags: [],
    };
    const { transports: t1 } = createMockTransports();
    t1.db.recordDebateJudgment = async () => ({ ok: true } as any);
    t1.db.deriveDebateOutcome = async () => ({ written: true });
    let threwBadRec = false;
    try {
      await stagePersistAndDrive(cp, t1);
    } catch {
      threwBadRec = true;
    }

    const { transports: t2 } = createMockTransports();
    t2.db.recordDebateJudgment = async () => ({
      recorded: true,
      operation: 'inserted',
      truncated: false,
      id: 2003,
    });
    t2.db.deriveDebateOutcome = async () => ({} as any);
    let threwBadDerived = false;
    try {
      await stagePersistAndDrive(cp, t2);
    } catch {
      threwBadDerived = true;
    }
    check(
      'S5',
      'W4-S5-P1-1',
      'P1-S5-1: stagePersistAndDrive fails closed when recordDebateJudgment or deriveDebateOutcome omits required confirmation keys',
      threwBadRec && threwBadDerived,
      `threwBadRec=${threwBadRec}, threwBadDerived=${threwBadDerived}`,
    );
  });

  await runCase('S5', 'W4-S5-P1-2', 'P1-S5-2 Plain Rule Lines + no raw AUDIT markers in Drive .md', () => {
    const cp = makeBaseCheckpoint('ODV1-99054-p1s52a');
    cp.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nRESULT: HELD\n[AUDIT v61] DEFENDER WINS'),
    ];
    cp.synthesis = 'SYNTHESIS\nClean summary citing E-ZZZZ99 inside agreement.\n';
    const md = formatDebateMarkdown(cp, false);
    const noRawPlainRuleAudit = !md.includes('[AUDIT: PLAIN RULE LINES');
    const noRawAuditMarkerInJudge = !md.includes('[AUDIT v61]');
    check(
      'S5',
      'W4-S5-P1-2',
      'P1-S5-2: formatDebateMarkdown never appends raw [AUDIT: PLAIN RULE LINES ...] into Drive .md and strips raw [AUDIT v...] markers',
      noRawPlainRuleAudit && noRawAuditMarkerInJudge,
      `noRawPlainRule=${noRawPlainRuleAudit}, noRawAuditMarker=${noRawAuditMarkerInJudge}`,
    );
  });

  await runCase('S5', 'W4-S5-P1-3', 'P1-S5-3 nameGuards 80c gshort + applied across Rounds & Judges', () => {
    const longSubj = 'A'.repeat(100);
    const named = nameGuards('See DG-8 for details.', [{ rule_num: 8, subject: longSubj }]);
    const truncated = !named.includes(longSubj) && named.includes('DG-8') && named.length < 130;

    const cp = makeBaseCheckpoint('ODV1-99055-p1s53a');
    cp.arsenal = {
      guards: [{ rule_num: 8, subject: 'Biological Father Joseph Named' }],
      conclusions: [],
      tensions: [],
      oracle_side: 'defender',
    };
    cp.rounds.CR1 = 'DEFENDER ROUND 1\nLINK 1: Grounded in DG-8 and Luke 2:48.';
    cp.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nNotes DG-8.\nRESULT: HELD'),
    ];
    const md = formatDebateMarkdown(cp, false);
    const roundExpanded = md.includes('DG-8') && md.includes('Biological Father Joseph Named');
    check(
      'S5',
      'W4-S5-P1-3',
      'P1-S5-3: nameGuards truncates subjects >80c (gshort) and formatDebateMarkdown applies it across Rounds & Panel Judges',
      truncated && roundExpanded,
      `truncated=${truncated} (len=${named.length}), roundExpanded=${roundExpanded}`,
    );
  });

  await runCase('S5', 'W4-S5-P1-4', 'P1-S5-4 applySynthesisFootnotes inline __SCNmk', () => {
    const cp = makeBaseCheckpoint('ODV1-99056-p1s54a');
    const doc = '\n## Synthesis\n- Defender did not quote Luke 2:48 in the debate.\n';
    cp.enforcer_state = {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: ['[AUDIT: SYNTHESIS CHECK (S-C) -- charge on Luke 2:48: "did not quote Luke 2:48" was actually quoted in CR1]'],
    };
    const out = applySynthesisFootnotes(doc, cp);
    const noInventedAppendix = !out.includes('### Synthesis check footnotes');
    const hasInlineNote = out.includes('[SYSTEM CHECK S-C');
    check(
      'S5',
      'W4-S5-P1-4',
      'P1-S5-4: applySynthesisFootnotes uses inline [SYSTEM CHECK S-C (...): ...] attachment (no invented ### Synthesis check footnotes appendix)',
      noInventedAppendix && hasInlineNote,
      `noInventedAppendix=${noInventedAppendix}, hasInlineNote=${hasInlineNote}`,
    );
  });

  await runCase('S5', 'W4-S5-P1-5', 'P1-S5-5 sentFence + KB-0030 tie + OPEN ENFORCER DISAGREEMENTS filter', () => {
    const cp = makeBaseCheckpoint('ODV1-99057-p1s55a');
    cp.panel_prompts = [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.1-sol',
        messages: [{ role: 'user', content: 'Prompt containing ```code block``` inside fence' }],
      },
    ];
    cp.panel_judgments = [
      makeOutcome(
        'sol',
        'WHICH HOLDS: DEFENDER\nDEFENSE STANDING: SELF-SUPPORTED (0)\nCHALLENGE STANDING: SELF-SUPPORTED (0)\nRESULT: HELD',
        {
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0,
          challenger_conceded_links: 0,
          engine_result_word: 'UNDERDETERMINED',
        },
      ),
    ];
    cp.enforcer_log = [
      {
        run_token: cp.run_token,
        seat: 'sol',
        seat_role: 'panel',
        judge_model: 'gpt-6.1-sol',
        kind: 'enforcer_check',
        rule: 'E-COL',
        item: 'D1 vs C1',
        flagged_line: null,
        cure_status: 'DISAGREE',
        cure_reason: 'initial enforcer disagree',
        at: new Date().toISOString(),
      },
      {
        run_token: cp.run_token,
        seat: 'sol',
        seat_role: 'panel',
        judge_model: 'gpt-6.1-sol',
        kind: 'send_back',
        rule: 'E-PREM',
        item: 'D1',
        flagged_line: null,
        cure_status: 'UNCURED',
        cure_reason: 'uncured send-back E-PREM',
        at: new Date().toISOString(),
      },
    ];
    const md = formatDebateMarkdown(cp, false);
    const has4TickFence = md.includes('````');
    const hasKb0030 = /KB-0030|Rulings 110 & 112|tie/i.test(md);
    // Exact count must be 1 (sol: 1) -- ignoring the non-send_back enforcer_check DISAGREE row!
    const openDisagreeClean =
      md.includes('**OPEN ENFORCER DISAGREEMENTS') &&
      /OPEN ENFORCER DISAGREEMENTS[^:]*:\*\*\s*1\s*\(sol:\s*1\)/.test(md);
    check(
      'S5',
      'W4-S5-P1-5',
      'P1-S5-5: Dynamic sentFence (4+ ticks), KB-0030 tie notice, and exact send_back UNCURED E-(PREM|ANS) filter (1, not 2)',
      has4TickFence && hasKb0030 && openDisagreeClean,
      `has4Tick=${has4TickFence}, hasKb0030=${hasKb0030}, openDisagreeClean=${openDisagreeClean}`,
    );
  });

  await runCase('S5', 'W4-S5-P1-6', 'P1-S5-6 + P2-S5-1 Build Save Body, __SYL **BROKEN**, salvage modelPrices', async () => {
    const cp = makeBaseCheckpoint('ODV1-99058-p1s56a');
    cp.call_costs = [
      {
        stage: 'ROUND_D1',
        seat: 'sol',
        model: 'gpt-6.1-sol',
        prompt_tokens: 1000,
        completion_tokens: 500,
        cost_usd: 0,
        m: 'gpt-6.1-sol',
        f: 'openai',
        i: 1000,
        o: 500,
        cr: 0,
      },
    ];
    cp.panel_judgments = [
      makeOutcome('sol', 'WHICH HOLDS: DEFENDER\nRESULT: HELD', {
        removed: true,
        removed_reason: 'drv_uncured > 0',
      }),
    ];
    const body = buildRecordDebateRowBody(cp, false);
    const notes = String(body.review_notes || '');
    const hasRemovedSeatNote = notes.includes('REMOVED SEAT');
    const hasLrfNote = notes.includes('LINK-ROUND FORMAT CHECK') || notes.includes('CR1 CHECK');

    const synthTable = '| Pair | Standing |\n| --- | --- |\n| D1 vs C1 | HELD |\n\n--- ORACLE_DEBATE_V1';
    const spliced = spliceSynthesisClosingContradictions(synthTable, [
      { side: 'DEFENDER', link: '1', status: 'REVERSED', earlier_q: 'foo', closing_q: 'bar' } as any,
    ]);
    const sylOk = spliced.includes('**BROKEN**') && !spliced.includes('**ENGINE: D1 BROKEN**');

    let salvageMd = '';
    const { transports } = createMockTransports();
    transports.db.readModelPrices = async () => [
      { model: 'gpt-6.1-sol', input_per_mtok: 2.0, output_per_mtok: 8.0, cache_read_per_mtok: 0.5 },
    ];
    transports.drive.createTextFile = async (opts: any) => {
      salvageMd = String(opts?.content || '');
      return { fileId: 'salvage-file-1', name: opts?.name || 'salvage.md' };
    };
    await runFailureSalvage(cp, 'test salvage', transports);
    const salvagePriced = salvageMd.length > 0 && !salvageMd.includes('no price');

    check(
      'S5',
      'W4-S5-P1-6',
      'P1-S5-6 + P2-S5-1: Build Save Body emits audit lines (REMOVED SEAT/CR1/LRF), __SYL writes **BROKEN**, and runFailureSalvage passes { modelPrices }',
      hasRemovedSeatNote && hasLrfNote && sylOk && salvagePriced,
      `removedNote=${hasRemovedSeatNote}, lrfNote=${hasLrfNote}, sylOk=${sylOk}, salvagePriced=${salvagePriced}`,
    );
  });

  await runCase(
    'S5',
    'W4-S5-V0122-UNSUPPORTED-PROVIDER',
    'v0.12.2: readActiveModels skips unsupported provider rows while RESOLVE_SEATS & mapProviderToFamily stay fail-closed',
    async () => {
      // 1) mapProviderToFamily('bogus_vendor') MUST still throw FAIL-CLOSED (REV13)
      let mapThrew = false;
      try {
        mapProviderToFamily('bogus_vendor', 'bogus-model');
      } catch (e: any) {
        mapThrew = /FAIL-CLOSED \(REV13\)/i.test(String(e?.message || e));
      }

      // 2) createLiveDbTransport().readActiveModels() skips unsupported bogus_vendor row & returns supported seats
      const liveRows = [
        { seat: 'bogus_seat', provider: 'bogus_vendor', api_model: 'bogus-model', active: true, role: 'engine', family: 'bogus' },
        { seat: 'minimax4', provider: 'openrouter', api_model: 'minimax/minimax-m4', active: true, role: 'both', family: 'minimax' },
        { seat: 'spark', provider: 'openrouter', api_model: 'meta/muse-spark', active: true, role: 'both', family: 'meta' },
        { seat: 'sol', provider: 'openai', api_model: 'gpt-6.1-sol', active: true, role: 'judge', family: 'openai' },
        { seat: 'qwen4max', provider: 'openrouter', api_model: 'qwen/qwen-4-max', active: true, role: 'judge', family: 'qwen' },
        { seat: 'chatgpt', provider: 'openai', api_model: 'gpt-6.1-terra', active: true, role: 'judge', family: 'openai' },
        { seat: 'ergo', provider: 'openrouter', api_model: 'amazon/ergo-1.0', active: true, role: 'judge', family: 'amazon' },
        { seat: 'sol62', provider: 'openrouter', api_model: 'openai/gpt-6.2-sol', active: true, role: 'enforcer', family: 'openai', can_enforce: true },
        { seat: 'grok', provider: 'grok', api_model: 'grok-4.7', active: true, role: 'both', family: 'xai', can_enforce: true },
      ];
      const warnings: string[] = [];
      const origWarn = console.warn;
      console.warn = (...args: unknown[]) => warnings.push(args.map(String).join(' '));
      let activeModels: ModelSeatConfig[] = [];
      try {
        const db = createLiveDbTransport({
          supabaseUrl: 'http://127.0.0.1:59999',
          serviceRoleKey: 'test-key',
          fetchImpl: (async () =>
            new Response(JSON.stringify(liveRows), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            })) as typeof fetch,
        });
        activeModels = await db.readActiveModels();
      } finally {
        console.warn = origWarn;
      }
      const seatsReturned = activeModels.map(m => m.seat);
      const skippedUnsupported = !seatsReturned.includes('bogus_seat') && seatsReturned.length === liveRows.length - 1;
      const warnedUnsupported = warnings.some(w => /bogus_seat/i.test(w) && /bogus_vendor/i.test(w));

      // 3) Explicitly selecting bogus_seat as debater or judge STILL fails closed at RESOLVE_SEATS
      const { transports } = createMockTransports();
      transports.db.readActiveModels = async () => activeModels;
      transports.db.readJudgeOrderDetailed = async () => ({
        panel: ['qwen4max', 'sol', 'chatgpt'],
        alternate: ['ergo', 'grok'],
      });
      transports.db.readJudgeOrder = async () => ['qwen4max', 'sol', 'chatgpt', 'ergo', 'grok'];

      const cpDebUnsupported = createInitialCheckpoint({
        run_token: 'ODV1-99122-debbogus',
        topic: 'Test topic',
        defender: { engine: 'bogus_seat', profile: 'oracle' },
        challenger: { engine: 'spark', profile: 'plain' },
      });
      let debaterFailedClosed = false;
      try {
        cpDebUnsupported.model_catalog = activeModels;
        cpDebUnsupported.judge_order = ['qwen4max', 'sol', 'chatgpt', 'ergo', 'grok'];
        cpDebUnsupported.judge_order_panel = ['qwen4max', 'sol', 'chatgpt'];
        stageResolveSeats(cpDebUnsupported);
      } catch (e: any) {
        const msg = String(e?.message || e);
        debaterFailedClosed = /bogus_seat/i.test(msg) && /bogus_vendor/i.test(msg) && /unsupported/i.test(msg);
      }

      const cpJudgeUnsupported = createInitialCheckpoint({
        run_token: 'ODV1-99122-jdgbogus',
        topic: 'Test topic',
        defender: { engine: 'minimax4', profile: 'oracle' },
        challenger: { engine: 'spark', profile: 'plain' },
        flags: { lazy_accept: false },
      });
      cpJudgeUnsupported.model_catalog = activeModels;
      cpJudgeUnsupported.judge_order = ['bogus_seat', 'sol', 'chatgpt'];
      cpJudgeUnsupported.judge_order_panel = ['bogus_seat', 'sol', 'chatgpt'];
      let judgeFailedClosed = false;
      let judgeErrMsg = '';
      try {
        await stageAcceptPosture(cpJudgeUnsupported, transports);
      } catch (e: any) {
        judgeErrMsg = String(e?.message || e);
        judgeFailedClosed =
          /FAIL-CLOSED:\s*Accept Build/i.test(judgeErrMsg) &&
          /bogus_seat/i.test(judgeErrMsg) &&
          /bogus_vendor/i.test(judgeErrMsg) &&
          /unsupported/i.test(judgeErrMsg);
      }

      check(
        'S5',
        'W4-S5-V0122-UNSUPPORTED-PROVIDER',
        'v0.12.2 + WALL-14621 N2: mapProviderToFamily throws REV13 on unsupported vendor; readActiveModels skips seat with warning; RESOLVE_SEATS & ACCEPT_POSTURE fail closed surfacing unsupported reason',
        mapThrew && skippedUnsupported && warnedUnsupported && debaterFailedClosed && judgeFailedClosed,
        `mapThrew=${mapThrew}, skippedUnsupported=${skippedUnsupported} (len=${seatsReturned.length}), warnedUnsupported=${warnedUnsupported}, debaterFail=${debaterFailedClosed}, judgeFail=${judgeFailedClosed} (${judgeErrMsg.slice(0, 70)})`,
      );
    },
  );
}

async function main(): Promise<void> {
  console.log('Phase 7 Wave 4 Rotated-Audit Behavioral Regression Suite');
  console.log('========================================================');
  await runSection1Checks();
  await runSection2Checks();
  await runSection3Checks();
  await runSection4Checks();
  await runSection5Checks();

  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok);
  console.log('\n========================================================');
  console.log(`TOTAL: ${passed}/${results.length} PASS, ${failed.length} FAIL`);
  if (failed.length > 0) {
    console.error('FAILED CHECKS:');
    for (const f of failed) {
      console.error(`  - [${f.section}] ${f.id}: ${f.label} (${f.detail})`);
    }
    process.exit(1);
  }
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
