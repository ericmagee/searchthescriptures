import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import {
  REV42_CHALLENGER_PROMPT_RULES,
  REV48_ORACLE_PROMPT_RULES,
  REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE,
} from '../core/prompt_rules.ts';
import { buildJudgeContradictionRequests } from '../core/qr_and_contradiction.ts';
import { auditL2QuotedGlosses } from '../core/round_audit.ts';
import { disambiguateBarePremiseCardSide } from '../core/sendback.ts';
import { runPromptRules } from '../handlers/prompt_rules.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  auditSynthesisChecksSK,
  extractVersesForStrongTag,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
} from '../orchestrator/stages_rounds.ts';
import { createLiveDbTransport } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, LlmCallRequest, LlmCallResponse, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  CLOSE_ENFORCER_4MSG_ASSISTANT_ACK,
  CLOSE_ENFORCER_SYS,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  REV50_TEXTPROOF,
} from '../prompts/intake_prompts.ts';
import { injectEnforcerFourLayerCoreIntoMessages } from '../prompts/panel_prompts.ts';
import { sanitizeProviderRequest } from '../schemas/provider_adapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const RUN7_DIR = path.join(__dirname, 'fixtures', 'run_ts7');

function sha256_16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

// ============================================================================
// WH-0: SERVICE_VERSION >= '0.18.2' & /api/debate/health + plain csys parity
// ============================================================================

test('WH-0: SERVICE_VERSION >= 0.18.2, /api/debate/health matches, and plain Challenger csys stays 100% byte-identical', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:18\.[2-9]\d*|19\.\d+|[2-9]\d+\.\d+)$/);
  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'wave-h-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  const built = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  assert.equal(built.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(built.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
});

// ============================================================================
// WH-1 (BUG-TS7-GROK-CACHE): Grok 4msg layout on xAI /v1/responses
// ============================================================================

test('WH-1 (BUG-TS7-GROK-CACHE): Grok uses 4msg across Close Enforcer Def/Chal & Judge Contradiction with byte-identical instructions + input[0..1], prompt_cache_key, x-grok-conv-id, store:false, 04.0 untouched', async () => {
  const sampleRounds = {
    CR1: 'DECLARED CHAIN\n1. Seed of David (2 Samuel 7:12).\n2. Joseph biological father.',
    DR1: 'Challenger opening citing Matthew 1:18 and Luke 1:34.',
    CR2: 'Defender rebuttal citing Matthew 1:24 and Matthew 1:25.',
    DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: sample',
    CR3: 'LINK 1: SUPPORTED -- [L1] 2 Samuel 7:12.',
    DR3: 'LINK 1: SUPPORTED -- [L1] Matthew 1:18.',
    CR4: 'CLOSE: LINK 1 holds through 2 Samuel 7:12.',
    DR4: 'CLOSE: LINK 1 holds through Matthew 1:18.',
  };

  const cpBase = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
    challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
    run_token: 'ODV1-WH-GROK-CACHE',
  });
  const cpStart: DebateCheckpoint = {
    ...cpBase,
    stage_cursor: 'PRE_PANEL_CLOSE_DEF',
    rounds: sampleRounds,
    seats: {
      enforcer: {
        seat: 'sol62',
        fam: 'openai',
        api_model: 'gpt-6.2-sol',
        max_tokens: 32768,
        role: 'enforcer',
      },
      enforcer2: {
        seat: 'grok',
        fam: 'grok',
        api_model: 'grok-4.7',
        max_tokens: 32768,
        role: 'enforcer',
      },
      panel: [],
      alternates: [],
    },
  };

  const captured: LlmCallRequest[] = [];
  const mockTransports: OrchestratorTransports = {
    db: {} as OrchestratorTransports['db'],
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        captured.push(req);
        return { text: 'CLOSE-CONTRADICTION: NONE', prompt_tokens: 100, completion_tokens: 10 };
      },
    },
  };

  const afterDef = await stagePrePanelCloseDef(cpStart, mockTransports);
  await stagePrePanelCloseChal(afterDef, mockTransports);

  const solDef = captured.find(c => c.stage === 'CLOSE_ENFORCER')!;
  const solChal = captured.find(c => c.stage === 'CLOSE_ENFORCER_CHAL')!;
  const grokDef = captured.find(c => c.stage === 'CLOSE_ENFORCER_COPY2')!;
  const grokChal = captured.find(c => c.stage === 'CLOSE_ENFORCER_CHAL_COPY2')!;

  assert.equal(solDef.messages.length, 2, 'OpenAI stays 2msg');
  assert.equal(solChal.messages.length, 2, 'OpenAI stays 2msg');
  assert.equal(grokDef.messages.length, 4, 'Grok restored to 4msg');
  assert.equal(grokChal.messages.length, 4, 'Grok restored to 4msg');
  const expectedCloseSys = injectEnforcerFourLayerCoreIntoMessages([
    { role: 'system', content: CLOSE_ENFORCER_SYS },
  ])[0].content;
  assert.equal(grokDef.messages[0].content, expectedCloseSys);
  assert.equal(grokDef.messages[2].role, 'assistant');
  assert.equal(grokDef.messages[2].content, CLOSE_ENFORCER_4MSG_ASSISTANT_ACK);

  const jcBuild = buildJudgeContradictionRequests({
    run_token: 'ODV1-WH-GROK-CACHE',
    rounds: sampleRounds,
    enforcer: { api_model: 'gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
    enforcer2: { api_model: 'grok-4.7', fam: 'grok', max_tokens: 32768 },
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "Seed of David") -- LATER ([CR4], "LINK 1 holds through 2 Samuel 7:12")',
      },
    ],
  });
  assert.equal(jcBuild.copies[0].messages.length, 2);
  assert.equal(jcBuild.copies[1].messages.length, 4);

  const sDef = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: 'CLOSE_ENFORCER_COPY2',
    cache_key: grokDef.cache_key,
    body: { messages: grokDef.messages, max_tokens: 32768 },
  });
  const sChal = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: 'CLOSE_ENFORCER_CHAL_COPY2',
    cache_key: grokChal.cache_key,
    body: { messages: grokChal.messages, max_tokens: 32768 },
  });
  const sJc = sanitizeProviderRequest({
    fam: 'grok',
    model: 'grok-4.7',
    stage: 'JUDGE_CONTRADICTION_COPY_2',
    cache_key: grokDef.cache_key,
    body: { messages: injectEnforcerFourLayerCoreIntoMessages(jcBuild.copies[1].messages), max_tokens: 32768 },
  });

  // Wave K (`BUG-TS7-GROK-CACHE`): Chat Completions 4msg layout (`messages[0..2]` shared prefix + `x-grok-conv-id`)
  assert.equal('instructions' in sDef.req_body, false);
  assert.equal('store' in sDef.req_body, false);
  assert.equal('prompt_cache_key' in sDef.req_body, false);
  assert.ok(sDef.headers?.['x-grok-conv-id'] && sDef.headers?.['x-grok-conv-id'] === sChal.headers?.['x-grok-conv-id']);
  assert.equal(sDef.headers?.['x-grok-conv-id'], sJc.headers?.['x-grok-conv-id']);

  const defMsgs = sDef.req_body.messages as Array<{ role: string; content: string }>;
  const chalMsgs = sChal.req_body.messages as Array<{ role: string; content: string }>;
  const jcMsgs = sJc.req_body.messages as Array<{ role: string; content: string }>;
  assert.equal(defMsgs.length, 4);
  assert.equal(chalMsgs.length, 4);
  assert.equal(jcMsgs.length, 4);
  assert.deepEqual(defMsgs[0], { role: 'system', content: expectedCloseSys });
  assert.deepEqual(defMsgs[0], chalMsgs[0]);
  assert.deepEqual(defMsgs[0], jcMsgs[0]);
  assert.deepEqual(defMsgs[1], chalMsgs[1]);
  assert.deepEqual(defMsgs[1], jcMsgs[1]);
  assert.ok(defMsgs[1].content.includes('DEBATE ROUNDS (cached full record'));
  assert.deepEqual(defMsgs[2], { role: 'assistant', content: CLOSE_ENFORCER_4MSG_ASSISTANT_ACK });
  assert.deepEqual(defMsgs[2], chalMsgs[2]);
  assert.deepEqual(defMsgs[2], jcMsgs[2]);

  // 04.0 compliance: zero reasoning/effort/thinking keys
  for (const s of [sDef, sChal, sJc]) {
    const raw = JSON.stringify(s.req_body);
    assert.ok(!raw.includes('"reasoning"'));
    assert.ok(!raw.includes('"reasoning_effort"'));
    assert.ok(!raw.includes('"effort"'));
    assert.ok(!raw.includes('"thinking"'));
  }
});

// ============================================================================
// WH-2 (BUG-TS7-PKGRCD-1 & BUG-TS7-PKGRCD-2): Run 7 qwen4max 1385 Replay
// ============================================================================

test('WH-2 (BUG-TS7-PKGRCD-1 & -2): parenthetical side labels never invert, bare cards never flip opposite still-counted premises, and RULING -- Collision D4 vs C4 syncs', () => {
  // Exact pre-pkgRCD card shapes from Run 7 qwen4max 1385 (CONCEDED LINKS: 2 [P1, P3], CHALLENGER CONCEDED LINKS: 1 [P6], D4 vs C4 moved to UNDERDETERMINED)
  const qwen1385PreSync = [
    'FRAMEWORK VERDICT: BROKEN',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=5 c=2',
    'CONCEDED LINKS: 2 -- counted: Premise 1 (LINK 1): UNEXHIBITED; Premise 3 (LINK 3): UNEXHIBITED; spared: Premise 2, Premise 4, Premise 5.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- counted: Premise 6: UNEXHIBITED; spared: Premise 1-5.',
    'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- not-knowing denied.',
    'D4 vs C4 (Matthew 1:20): UNDERDETERMINED -- origin left open.',
    'FORCED: D4 vs C4 -- MEANS [DR2] "of the Holy Ghost" -- ANSWER [CR4] "origin marker"',
    'D5 vs C4 (Matthew 1:25): DEFENDER LINK BROKEN -- keystone fails.',
    'KEYSTONE: D5 -- BROKEN -- D5 broken at D5 vs C4.',
    'RULING -- Premise 1 (LINK 1, against the defender) -- UNEXHIBITED',
    'CLAIM: sign row names maiden.',
    'NAMED BY: "Behold, a virgin shall conceive, and bear a son" (Isaiah 7:14, pressed in [DR2], answered in [CR4])',
    'RULE: Commitment 5',
    'APPLIED: the rule requires an answer; so UNEXHIBITED.',
    'RULING -- Premise 3 (LINK 3, against the defender) -- UNEXHIBITED',
    'CLAIM: finding before coming together.',
    'NAMED BY: "before they came together" (Matthew 1:18, pressed in [DR2])',
    'RULE: Commitment 5',
    'APPLIED: both answers restrict withholding; so UNEXHIBITED.',
    'RULING -- Premise 4 (LINK 4, against the defender) -- UNEXHIBITED',
    'CLAIM: phrase governs begetting.',
    'NAMED BY: "that which is conceived in her is of the Holy Ghost" (Matthew 1:20, pressed in [DR2])',
    'RULE: Commitment 7',
    'APPLIED: the record shows the answer moving the phrase onto a knowing chain; so UNEXHIBITED.',
    'RULING -- Premise 6 (against the challenger) -- UNEXHIBITED',
    'CLAIM: house conferred by espousal.',
    'NAMED BY: "To a virgin espoused to a man whose name was Joseph, of the house of David" (Luke 1:27)',
    'RULE: Commitment 2',
    'APPLIED: no row conferring the house by espousal; so UNEXHIBITED.',
    'RULING -- Collision D3 vs C3 -- DEFENDER LINK BROKEN',
    'CLAIM: no knowing precedes finding.',
    'APPLIED: so BROKEN.',
    'RULING -- Collision D4 vs C4 -- DEFENDER LINK BROKEN',
    'CLAIM: phrase names begetting origin.',
    'NAMED BY: "that which is conceived in her is of the Holy Ghost" (Matthew 1:20)',
    'RULE: Commitment 7',
    'APPLIED: the record shows the verb of begetting governing the phrase; so BROKEN.',
  ].join('\n');

  const synced = syncPostSendBackJudgmentLines(qwen1385PreSync);
  const t = synced.text;

  // Still-counted Defender P1, Defender P3, and Challenger P6 MUST remain UNEXHIBITED (never SPARED!)
  assert.ok(t.includes('RULING -- Premise 1 (LINK 1, against the defender) -- UNEXHIBITED'));
  assert.ok(t.includes('RULING -- Premise 3 (LINK 3, against the defender) -- UNEXHIBITED'));
  assert.ok(t.includes('RULING -- Premise 6 (against the challenger) -- UNEXHIBITED'));
  assert.ok(!t.includes('grade moved to SPARED (C1)'));
  assert.ok(!t.includes('grade moved to SPARED (C3)'));
  assert.ok(!t.includes('grade moved to SPARED (D6)'));

  // Spared Defender P4 MUST move to SPARED (pkgRCD) with Defender side label D4 (NOT C4!)
  assert.ok(t.includes('RULING -- Premise 4 (LINK 4, against the defender) -- SPARED (pkgRCD)'));
  assert.ok(
    t.includes(
      'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (D4)]: the record shows the answer moving the phrase onto a knowing chain; so UNEXHIBITED.',
    ),
  );
  assert.ok(!t.includes('grade moved to SPARED (C4)'));

  // Collision D4 vs C4 card MUST sync from DEFENDER LINK BROKEN to UNDERDETERMINED (pkgRCD)
  assert.ok(t.includes('RULING -- Collision D4 vs C4 -- UNDERDETERMINED (pkgRCD)'));
  assert.ok(
    t.includes(
      'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to UNDERDETERMINED]: the record shows the verb of begetting governing the phrase; so BROKEN.',
    ),
  );
  // Active broken collision D3 vs C3 MUST stay untouched
  assert.ok(t.includes('RULING -- Collision D3 vs C3 -- DEFENDER LINK BROKEN'));
  // Stale FORCED D4 vs C4 retracted
  assert.ok(t.includes('RETRACTED: FORCED D4 vs C4 (superseded after send-back: pair is now UNDERDETERMINED; pkgRCD)'));

  // Bare card guard: genuinely bare cards MUST NOT flip when opposite side still counts that premise number!
  const bareNoTags = [
    'CONCEDED LINKS: 2 -- counted: Premise 1: UNEXHIBITED; Premise 3: UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 1 -- counted: Premise 6: UNEXHIBITED.',
    'RULING -- Premise 1 -- UNEXHIBITED',
    'NAMED BY: "Behold, a virgin shall conceive" (Isaiah 7:14, pressed in [DR2])',
    'APPLIED: so UNEXHIBITED.',
    'RULING -- Premise 6 -- UNEXHIBITED',
    'NAMED BY: "of the house of David" (Luke 1:27)',
    'APPLIED: so UNEXHIBITED.',
    'RULING -- Premise 4 -- UNEXHIBITED',
    'NAMED BY: "of the Holy Ghost" (Matthew 1:20, pressed in [DR2])',
    'APPLIED: so UNEXHIBITED.',
  ].join('\n');
  const bareSynced = syncPostSendBackJudgmentLines(bareNoTags);
  assert.ok(bareSynced.text.includes('RULING -- Premise 1 -- UNEXHIBITED'), 'bare Defender P1 [DR2] stays UNEXHIBITED');
  assert.ok(bareSynced.text.includes('RULING -- Premise 6 -- UNEXHIBITED'), 'bare untagged P6 stays UNEXHIBITED while Challenger counts 6');
  assert.ok(bareSynced.text.includes('RULING -- Premise 4 -- SPARED (pkgRCD)'), 'bare P4 spares when neither side counts 4');
  assert.ok(
    bareSynced.text.includes('grade moved to SPARED (defender Premise 4)'),
    'bare P4 [DR2] resolves to DEFENDER without fabricating D4 when unmapped (Wave T BUG-TS17-5)',
  );

  // Unit check on disambiguateBarePremiseCardSide corrected direction
  assert.equal(
    disambiguateBarePremiseCardSide(
      ['RULING -- Premise 3 -- UNEXHIBITED', 'NAMED BY: pressed in [DR2]'],
      0,
      3,
      ['DEFENDER', 'CHALLENGER'],
    ),
    'DEFENDER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(
      ['RULING -- Premise 6 -- UNEXHIBITED', 'NAMED BY: ASSUMES in [CR3]'],
      0,
      6,
      ['DEFENDER', 'CHALLENGER'],
    ),
    'CHALLENGER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(
      ['RULING -- Premise 6 -- UNEXHIBITED', 'NAMED BY: Luke 1:27'],
      0,
      6,
      ['DEFENDER'],
      null,
      true,
    ),
    null,
    'ambiguous bare card must return null when opposite side still counts premise 6',
  );

  // Replay directly on stored Run 7 judgment_1385_qwen4max.txt if present on disk:
  // Fail-closed replay directly on committed Run 7 fixture `judgment_1385_qwen4max.txt` (`WALL-14875 N4`):
  const j1385Path = path.join(RUN7_DIR, 'judgment_1385_qwen4max.txt');
  assert.ok(fs.existsSync(j1385Path), `missing committed Run 7 fixture: ${j1385Path}`);
  const raw1385 = fs.readFileSync(j1385Path, 'utf8');
  const synced1385 = syncPostSendBackJudgmentLines(raw1385);
  assert.ok(
    synced1385.text.includes('RULING -- Collision D4 vs C4 -- UNDERDETERMINED (pkgRCD)'),
    'live Run 7 qwen4max 1385 L114 Collision D4 vs C4 must sync to UNDERDETERMINED (pkgRCD)',
  );
});

// ============================================================================
// WH-3 (BUG-TS7-STRONG-TIMEOUT): Chunking by 6 + 57014 per-tag retry & fallback
// ============================================================================

test('WH-3 (BUG-TS7-STRONG-TIMEOUT): readStrongCounts chunks by 6, retries 57014 chunks individually, and falls back per-tag without wiping other counts', async () => {
  const rpcCalls: string[][] = [];
  const exactCalls: string[] = [];

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/rest/v1/rpc/odv1_strong_counts')) {
      const body = JSON.parse(String(init?.body || '{}')) as { p_strongs: string[] };
      const tags = body.p_strongs || [];
      rpcCalls.push(tags);
      // Simulate Postgres 57014 statement timeout whenever chunk has >1 tag AND includes G1537,
      // AND also timeout G1537 alone so G1537 exercises per-tag Prefer:count=exact fallback while
      // G4905 / H5959 / H1330 succeed on individual RPC retry!
      if (tags.includes('G1537')) {
        return new Response(
          JSON.stringify({ code: '57014', details: null, hint: null, message: 'canceling statement due to statement timeout' }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        );
      }
      const rows = tags
        .filter(sn => sn !== 'G99999')
        .map(sn => ({
          strongs_number: sn,
          tokens: sn === 'G4905' ? 32 : sn === 'H5959' ? 7 : sn === 'H1330' ? 50 : 10,
          verses: sn === 'G4905' ? 32 : sn === 'H5959' ? 7 : sn === 'H1330' ? 50 : 9,
        }));
      return new Response(JSON.stringify(rows), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.includes('original_words?select=strongs_number')) {
      const m = url.match(/strongs_number=eq\.([^&]+)/);
      const sn = m ? decodeURIComponent(m[1]) : '';
      exactCalls.push(sn);
      return new Response(JSON.stringify([]), {
        status: 206,
        headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/916' },
      });
    }
    return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  const origWarn = console.warn;
  console.warn = () => {};
  try {
    const db = createLiveDbTransport({
      supabaseUrl: 'https://mock.supabase.co',
      anonKey: 'anon-key',
      serviceRoleKey: 'service-key',
      fetchImpl: mockFetch,
    });
    // 13 unique tags -> chunks of 6, 6, 1; chunk 1 includes G1537 and hits 57014
    const inputTags = [
      'G1080',
      'G1537',
      'G4905',
      'H5959',
      'H1330',
      'G99999',
      'G1097',
      'G1342',
      'G2309',
      'G3543',
      'G3880',
      'G3933',
      'G4151',
    ];
    const rows = await db.readStrongCounts!(inputTags);

    // Every initial batch was <= 6 tags
    assert.ok(rpcCalls.every(c => c.length <= 6), `chunks must be <=6, got ${JSON.stringify(rpcCalls)}`);
    assert.equal(rows.length, 13, 'all 13 tags resolved despite G1537 57014 timeout');

    const g4905 = rows.find(r => r.strongs_number === 'G4905');
    const h5959 = rows.find(r => r.strongs_number === 'H5959');
    const h1330 = rows.find(r => r.strongs_number === 'H1330');
    const g1537 = rows.find(r => r.strongs_number === 'G1537');
    const g99999 = rows.find(r => r.strongs_number === 'G99999');

    assert.equal(g4905?.verses, 32);
    assert.equal(g4905?.tokens, 32);
    assert.equal(h5959?.verses, 7);
    assert.equal(h1330?.verses, 50);
    assert.equal(g99999?.verses, 0);
    assert.equal(g1537?.tokens, 916, 'G1537 fell back individually to Prefer:count=exact');
    assert.equal(g1537?.verses, null);
    assert.deepEqual(exactCalls, ['G1537']);

    // DEF-WH-1 fail-closed checks: HTTP 401/403 must ALWAYS throw (never swallowed), both on
    // primary `odv1_strong_counts` RPC and on per-tag `Prefer: count=exact` fallback even when
    // another tag (`G4905`) has already resolved (`resolved.size > 0`).
    const dbPrimary401 = createLiveDbTransport({
      supabaseUrl: 'https://mock.supabase.co',
      anonKey: 'anon-key',
      serviceRoleKey: 'service-key',
      fetchImpl: (async () =>
        new Response(JSON.stringify({ message: 'unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch,
    });
    await assert.rejects(() => dbPrimary401.readStrongCounts!(['G4905']), /HTTP 401/);

    const dbFallback403 = createLiveDbTransport({
      supabaseUrl: 'https://mock.supabase.co',
      anonKey: 'anon-key',
      serviceRoleKey: 'service-key',
      fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/rest/v1/rpc/odv1_strong_counts')) {
          const body = JSON.parse(String(init?.body || '{}')) as { p_strongs: string[] };
          const tags = body.p_strongs || [];
          if (tags.includes('G1537')) {
            return new Response(
              JSON.stringify({ code: '57014', message: 'canceling statement due to statement timeout' }),
              { status: 500, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(
            JSON.stringify(tags.map(sn => ({ strongs_number: sn, tokens: 32, verses: 32 }))),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ message: 'permission denied' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as typeof fetch,
    });
    await assert.rejects(
      () => dbFallback403.readStrongCounts!(['G4905', 'G1537']),
      /HTTP 403/,
      'per-tag fallback HTTP 403 must throw fail-closed even when G4905 already resolved',
    );

    const dbFallback401 = createLiveDbTransport({
      supabaseUrl: 'https://mock.supabase.co',
      anonKey: 'anon-key',
      serviceRoleKey: 'service-key',
      fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/rest/v1/rpc/odv1_strong_counts')) {
          const body = JSON.parse(String(init?.body || '{}')) as { p_strongs: string[] };
          const tags = body.p_strongs || [];
          if (tags.includes('G1537')) {
            return new Response(
              JSON.stringify({ code: '57014', message: 'canceling statement due to statement timeout' }),
              { status: 500, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(
            JSON.stringify(tags.map(sn => ({ strongs_number: sn, tokens: 32, verses: 32 }))),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ message: 'invalid token' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as typeof fetch,
    });
    await assert.rejects(
      () => dbFallback401.readStrongCounts!(['G4905', 'G1537']),
      /HTTP 401/,
      'per-tag fallback HTTP 401 must throw fail-closed even when G4905 already resolved',
    );
  } finally {
    console.warn = origWarn;
  }
});

// ============================================================================
// WH-4 (BUG-TS7-SYN-FP): Zero Run 7 S-I/S-J FPs while keeping real S-I/S-J catches
// ============================================================================

test('WH-4 (BUG-TS7-SYN-FP): Run 7 synthesis.txt yields 0 false S-I/S-J hits while true S-I and S-J violations still fire', () => {
  const synSample = [
    'Format note: this transcript contains no placeholder line of the "Noted. Not conceding here. Goes to review." type on either side; the challenger\'s close round is last.',
    '## 1. WHAT STOOD AT L1-L2-L3',
    '- **The seed-and-loins rows.** The challenger\'s own R3 answer: "loins reckoning generally holds, while this child is reckoned by supposed house." [L1] Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."',
    '| C2 | **CITED** | R3 "LINK 2: SUPPORTED" and on the same point "mother phrase does not deny fathers there." |',
    '### What the defender\'s close round answered',
    'R4 answered the challenger\'s six links under the heading "THE CHALLENGER\'S LINK ROUND, C1 TO C6, ANSWERED", one line each. It closed "THE CHAIN, D1 TO D5, HELD" and "GAPS: NONE."',
  ].join('\n');

  const defRounds = {
    CR1: 'Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."',
    CR4: 'THE CHALLENGER\'S LINK ROUND, C1 TO C6, ANSWERED\nTHE CHAIN, D1 TO D5, HELD',
  };
  const chalRounds = {
    DR3: 'loins reckoning generally holds, while this child is reckoned by supposed house. [L4] mother phrase does not deny fathers there, and here mother phrase gives flesh.',
  };

  const res = auditSynthesisChecksSK(synSample, { ...defRounds, ...chalRounds }, 'defender');
  assert.deepEqual(
    res.checks.filter(c => c.includes('(S-I)') || c.includes('(S-J)')),
    [],
    `expected 0 S-I/S-J FPs on Run 7 patterns, got ${JSON.stringify(res.checks)}`,
  );

  // Wrong-If true positives MUST still fire!
  const badSyn = [
    'The challenger wrote "For he was yet in the loins of his father, when Melchisedec met him."',
    'The defender argued "the angel strictly forbade Joseph from ever taking Mary home."',
  ].join('\n');
  const badRes = auditSynthesisChecksSK(badSyn, { ...defRounds, ...chalRounds }, 'defender');
  assert.ok(
    badRes.checks.some(c => c.includes('(S-I)')),
    `true S-I misattribution must still fire: ${JSON.stringify(badRes.checks)}`,
  );
  assert.ok(
    badRes.checks.some(c => c.includes('(S-J)')),
    `true S-J fabricated quote must still fire: ${JSON.stringify(badRes.checks)}`,
  );

  // Full live Run 7 replay fail-closed from committed `tests/fixtures/run_ts7/` (`WALL-14875 N4`)
  const synPath = path.join(RUN7_DIR, 'synthesis.txt');
  assert.ok(fs.existsSync(synPath), `missing committed Run 7 fixture: ${synPath}`);
  const fullSyn = fs.readFileSync(synPath, 'utf8');
  const r7Rounds = {
    CR1: fs.readFileSync(path.join(RUN7_DIR, 'D1_defender.txt'), 'utf8'),
    CR2: fs.readFileSync(path.join(RUN7_DIR, 'D2_defender.txt'), 'utf8'),
    CR3: fs.readFileSync(path.join(RUN7_DIR, 'D3_defender.txt'), 'utf8'),
    CR4: fs.readFileSync(path.join(RUN7_DIR, 'D4_defender.txt'), 'utf8'),
    DR1: fs.readFileSync(path.join(RUN7_DIR, 'C1_challenger.txt'), 'utf8'),
    DR2: fs.readFileSync(path.join(RUN7_DIR, 'C2_challenger.txt'), 'utf8'),
    DR3: fs.readFileSync(path.join(RUN7_DIR, 'C3_challenger.txt'), 'utf8'),
    DR4: fs.readFileSync(path.join(RUN7_DIR, 'C4_challenger.txt'), 'utf8'),
  };
  const r7Check = auditSynthesisChecksSK(fullSyn, r7Rounds, 'defender');
  assert.deepEqual(
    r7Check.checks.filter(c => c.includes('(S-I)') || c.includes('(S-J)')),
    [],
    `full Run 7 synthesis.txt must produce 0 S-I/S-J FPs, got ${JSON.stringify(r7Check.checks)}`,
  );
});

// ============================================================================
// WH-5 (BUG-TS7-L2BIND): Enclosing block verse binding + GLOSS ADDED KJV quote guard
// ============================================================================

test('WH-5 (BUG-TS7-L2BIND): [L2] lines without inline ref bind enclosing ANSWER block (CR2 G3880/G4151) and GLOSS ADDED skips KJV verse quote (CR1 G435)', () => {
  // 1. Run 7 D2:53-60 (G3880) and D2:105-111 (G4151)
  const d2Excerpt = [
    '### ANSWER: Matthew 1:18 -- D3 --',
    '',
    '[L1] The challenger\'s witness: Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
    '[L2] "came together" is synerchomai (G4905): "to convene, depart in company with."',
    '[L2] "took unto him" is paralambano (G3880): "to receive near, i.e. associate with oneself."',
    '[L2] "knew" is ginosko (G1097): "to know (absolutely)."',
    '[L3] Matthew 1:24: "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"',
    '[L3] Matthew 1:25: "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
    '',
    '### ANSWER: Matthew 1:20 -- D4 --',
    '',
    '[L1] The challenger\'s witness: Matthew 1:20: "for that which is conceived in her is of the Holy Ghost."',
    '[L2] "is" is esti (G2076): "third person singular present indicative."',
    '[L2] "of" is ek (G1537): "a primary preposition denoting origin."',
    '[L2] "Ghost" is pneuma (G4151): "a current of air, i.e. breath or a spirit."',
    '[L3] 2 Samuel 7:14, "I will be his father, and he shall be my son."',
  ].join('\n');

  const g3880Refs = extractVersesForStrongTag(d2Excerpt, 'G3880');
  const g4151Refs = extractVersesForStrongTag(d2Excerpt, 'G4151');
  // Wave R v2 (`WALL-15214` Fix 1 / `DECISION-TS15-1`): `[L2]` binds strictly to the block's `[L1]` verse
  // (`Matthew 1:18`), NEVER reaching into `[L3]` supporting verse `Matthew 1:24`.
  assert.deepEqual(g3880Refs, ['Matthew 1:18'], `G3880 must bind strictly to block [L1] Matthew 1:18 (not [L3] Matthew 1:24), got ${JSON.stringify(g3880Refs)}`);
  assert.ok(g4151Refs.includes('Matthew 1:20'), `G4151 must bind enclosing Matthew 1:20, got ${JSON.stringify(g4151Refs)}`);
  assert.equal(g4151Refs[0], 'Matthew 1:20', `G4151 must prioritize enclosing ANSWER/L1 Matthew 1:20 first, got ${JSON.stringify(g4151Refs)}`);

  // Negative control: inline wrong-testament ref on governing [L1] MUST still bind ONLY that inline ref
  const badInline =
    '[L1] Genesis 4:1: "And Adam knew Eve his wife; and she conceived."\n' +
    '[L2] "knew" at Genesis 4:1 is ginosko (G1097): "to know."';
  assert.deepEqual(extractVersesForStrongTag(badInline, 'G1097'), ['Genesis 4:1']);

  // 2. Run 7 D1:150 (`[L2] aner (G435), "Joseph her husband" at Matthew 1:19`) must NOT fire GLOSS ADDED,
  //    while real gloss additions (`D3:196` `tekton (G5045) "... a worker in wood..."` or explicit `: "..."`) MUST still fire!
  const lxMap = new Map([
    ['G435', { strongs_number: 'G435', anchor_gloss: 'a primary word; a man (properly as an individual male):--fellow, husband, man, sir.' }],
    ['G5045', { strongs_number: 'G5045', anchor_gloss: 'from the base of tikto; an artificer (as producer of fabrics), i.e. (specially), a craftsman in wood:--carpenter.' }],
  ]);
  const glossAudit = auditL2QuotedGlosses(
    [
      [
        'CR1',
        '2. The father is named: [L1] Matthew 1:20; [L2] aner (G435), "Joseph her husband" at Matthew 1:19; [L3] John 6:42.',
      ],
      [
        'CR3',
        '[L2] tekton (G5045) "from the base of τέκνω; a worker in wood, i.e. a carpenter:--carpenter."',
      ],
    ],
    lxMap,
  );
  assert.ok(
    !glossAudit.addedLines.some(l => l.includes('G435')),
    `CR1 G435 adjacent KJV verse quote must NOT trigger GLOSS ADDED: ${JSON.stringify(glossAudit.addedLines)}`,
  );
  assert.ok(
    glossAudit.addedLines.some(l => l.includes('G5045') && l.includes('worker')),
    `CR3 G5045 real gloss addition must STILL trigger GLOSS ADDED: ${JSON.stringify(glossAudit.addedLines)}`,
  );
});

// ============================================================================
// WH-6 (WALL-14841 N1): core/prompt_rules.ts & handlers/prompt_rules.ts sync + Vercel mirror parity
// ============================================================================

test('WH-6 (WALL-14841 N1): REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE matches live v0.18.1 REV50_TEXTPROOF word-for-word & 44/44 Vercel mirror byte-identical', () => {
  assert.ok(REV50_TEXTPROOF.includes(REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE));
  assert.ok(REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE.includes('before composing every round (Rounds 1 through 4)'));
  assert.ok(REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE.includes('SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding):'));
  assert.equal(
    REV48_ORACLE_PROMPT_RULES.WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION,
    REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE,
  );
  const res = runPromptRules({ operation: 'oracle_rules' }) as { rules: Record<string, string> };
  assert.equal(res.rules.WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION, REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE);
  assert.ok(!('WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION' in REV42_CHALLENGER_PROMPT_RULES));

  // Verify 100% byte-identical mirror between supabase/functions/debate-engine-ts and vercel-dashboard/engine
  const srcRoot = path.resolve(__dirname, '..');
  const dstRoot = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
  const walkTs = (dir: string, base: string): string[] => {
    let out: string[] = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      const rel = path.relative(base, p).replace(/\\/g, '/');
      if (e.isDirectory()) {
        if (e.name === 'tests' || e.name === 'node_modules') continue;
        out = out.concat(walkTs(p, base));
      } else if (e.name.endsWith('.ts')) {
        out.push(rel);
      }
    }
    return out.sort();
  };
  const srcFiles = walkTs(srcRoot, srcRoot);
  const dstFiles = walkTs(dstRoot, dstRoot);
  assert.deepEqual(dstFiles, srcFiles);
  for (const rel of srcFiles) {
    assert.ok(
      fs.readFileSync(path.join(srcRoot, rel)).equals(fs.readFileSync(path.join(dstRoot, rel))),
      `Vercel mirror mismatch on ${rel}`,
    );
  }
});
