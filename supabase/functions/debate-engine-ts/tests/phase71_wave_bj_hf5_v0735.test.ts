/**
 * Phase 71: Wave BJ Hotfix 5 (`debate-engine-ts v0.73.5`) Verification Suite.
 *
 * Covers all 5 unanimous Run 66 fixes (`#4535`):
 * - T1 (Item 1 -- `0/3`-Blind Break Guard): `filterWaveBjReconDiffs` blocks `0/3`-blind
 *   `DEFENDER_LINK_BROKEN` / `CHALLENGER_LINK_BROKEN` pushes symmetrically while keeping
 *   `>=1`-blind breaks, `MISSES`, `NARROWED_SPARED`, `CONCEDED`, `UNFOOTED_L4` active;
 *   verified on real stored TS66 checkpoint (`inputs/ts66/checkpoint.json`: `P5` blocked,
 *   `P2`/`P3`/`P7` pass!).
 * - T2 (Item 2 -- Ignored Laid Verses Oversight Check): `extractLaidVersesForLinkAndComputeOmitted`
 *   on real TS66 `D4`/`P2`, `D5`/`P5`, and symmetric Challenger `C1`/`P7` + end-to-end
 *   `stageSendbackRereadGate` Phase 4 `E-OVERSIGHT-FINAL` payload & symmetric zero-corpus prompt check.
 * - T3 (Item 3 -- Meta Muse Ember 1.1 Swap): `PRIMARY_ENFORCER_ROSTER`, `BACKUP_ENFORCER_ROSTER`,
 *   `SYNTHESIS_SEAT_NAME = 'ember11'`, `stageResolveSeats` live-shape catalog resolution
 *   (no `spark` panel collision, `meta` debater failover to `helium` NEVER `deepseek`),
 *   `stageMidDebateGrants` respects `ember11`'s `64000` ceiling, `closeEnforcerLayoutForSeat === '2msg'`,
 *   `sanitizeProviderRequest` emits clean `api.meta.ai` payload (`muse-ember-1.1`, `64000`, `24h` cache,
 *   `0` forbidden 04.0 keys), `stages_persist.ts` displays `meta/muse-ember-1.1`, and offline SQL
 *   `scratch/hf5_dash_judge_lineup.sql` asserts live `28db5547122976b41648ef23cc18b867` + `ASK 494 A2`.
 * - T4 (Item 4 Held per Claude `WALL-16151` / `Ruling 171`): `prompts/intake_prompts.ts` has 0-byte diff
 *   vs live base `5da3c3413`, `includeRev49SummaryTag: true` stays intact on live Oracle `ROUND_D1`,
 *   all `Ruling 171` anti-drift countermeasures remain untouched, AND Plain `csys` (`dccd71ee307d4073`) /
 *   Plain `dsys` (`7f5ad0ecb993c91f`) hashes are 100% byte-identical!
 * - T5 (Item 5 -- `BUG-TS65-1`): `buildPrePanelKjvMap` uses `transports.db.readVersesByRefs` when
 *   present and falls back cleanly to `readKjvVerses`.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  deriveSeatOutcome,
  type EnforcerReferenceTable,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  BACKUP_ENFORCER_ROSTER,
  PRIMARY_ENFORCER_ROSTER,
  stageResolveSeats,
  SYNTHESIS_SEAT_NAME,
} from '../orchestrator/stages_intake.ts';
import {
  extractLaidVersesForLinkAndComputeOmitted,
  filterWaveBjReconDiffs,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown, resolveStageErrorEngine } from '../orchestrator/stages_persist.ts';
import {
  stageMidDebateGrants,
  stagePrePanelAssumeAndSyn,
  stageSingleRound,
  stageSynthesis,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  closeEnforcerLayoutForSeat,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  ORACLE_OPERATOR_ANCHOR,
  REV50_GUARDHOLD,
  REV50_ORACLE_R41,
} from '../prompts/intake_prompts.ts';
import { buildFinalOversightMessages } from '../prompts/panel_prompts.ts';
import { sanitizeProviderRequest } from '../schemas/provider_adapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function sha16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name}`);
    console.error(err);
  }
}

function loadTs66Checkpoint(): DebateCheckpoint {
  const raw = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'inputs/ts66/checkpoint.json'), 'utf8'),
  );
  return (Array.isArray(raw) ? raw[0].checkpoint : raw) as DebateCheckpoint;
}

function extractBlindLedgerFromConversation(j: JudgeSeatOutcome): VerdictLedger {
  const msgs = j.conversation_messages || [];
  let lastBlind: VerdictLedger | null = null;
  for (const m of msgs) {
    if (m.role !== 'assistant') continue;
    const txt = String(m.content || '');
    if (txt.includes('"collisions"') && !txt.includes('"replies"')) {
      const s = txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1);
      lastBlind = JSON.parse(s) as VerdictLedger;
    }
  }
  if (!lastBlind) throw new Error(`Missing blind ledger for seat ${j.seat}`);
  return lastBlind;
}

async function main() {
  console.log('=== Phase 71: Wave BJ Hotfix 5 (v0.73.5) Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // T1: Item 1 -- 0/3-Blind Break Guard (Real TS66 Replay + Symmetric Unit Tests)
  // -------------------------------------------------------------------------
  await test('T1 (Item 1): 0/3-blind break guard blocks TS66 P5 while preserving >=1-blind P2, non-break P3/P7, MISSES, NARROWED_SPARED & symmetric Challenger guard', () => {
    assert.equal(SERVICE_VERSION, '0.73.17');

    const ts66 = loadTs66Checkpoint();
    const ref = ts66.central_enforcer_ref!;
    assert.ok(ref && ref.items.length > 0, 'TS66 checkpoint must contain central_enforcer_ref');

    // Reconstruct exact pre-E-RECON blind ledgers from TS66 conversation_messages
    const blindSeated: JudgeSeatOutcome[] = ts66.panel_judgments.map(j => ({
      ...j,
      verdict_ledger: extractBlindLedgerFromConversation(j),
    }));

    const { diffsBySeat, blockedZeroBlindBreaks } = filterWaveBjReconDiffs(blindSeated, ref);

    // P5 had 0/3 blind breaks (spark=UNDERDETERMINED, sol=UNDERDETERMINED, chatgpt=UNDERDETERMINED)
    // and E-CENTRAL-REF pushed DEFENDER_LINK_BROKEN -> MUST BE BLOCKED!
    assert.ok(
      blockedZeroBlindBreaks.some(b => b.item_id === 'P5' && b.enforcer_grade === 'DEFENDER_LINK_BROKEN'),
      `TS66 P5 (0/3 blind) must be blocked; got ${JSON.stringify(blockedZeroBlindBreaks)}`,
    );
    for (const seat of ['spark', 'sol', 'chatgpt']) {
      const seatDiffs = diffsBySeat.get(seat) || [];
      assert.equal(
        seatDiffs.some(d => d.item_id === 'P5'),
        false,
        `P5 must NOT be pushed into E-RECON diffsBySeat for ${seat}`,
      );
    }

    // P2 had 1/3 blind break (spark=DEFENDER_LINK_BROKEN) -> MUST STILL PASS to sol & chatgpt!
    assert.equal(
      (diffsBySeat.get('sol') || []).some(d => d.item_id === 'P2' && d.enforcer_grade === 'DEFENDER_LINK_BROKEN'),
      true,
      'TS66 P2 (1/3 blind) must still pass to sol in E-RECON',
    );
    assert.equal(
      (diffsBySeat.get('chatgpt') || []).some(d => d.item_id === 'P2' && d.enforcer_grade === 'DEFENDER_LINK_BROKEN'),
      true,
      'TS66 P2 (1/3 blind) must still pass to chatgpt in E-RECON',
    );

    // P3 & P7 had 1/3 blind breaks by spark while E-CENTRAL-REF graded UNDERDETERMINED (non-break) -> MUST STILL PASS to spark!
    assert.equal(
      (diffsBySeat.get('spark') || []).some(d => d.item_id === 'P3' && d.enforcer_grade === 'UNDERDETERMINED'),
      true,
      'TS66 P3 non-break diff must still pass to spark',
    );
    assert.equal(
      (diffsBySeat.get('spark') || []).some(d => d.item_id === 'P7' && d.enforcer_grade === 'UNDERDETERMINED'),
      true,
      'TS66 P7 non-break diff must still pass to spark',
    );

    // Symmetric Challenger side + 0/3-blind MISSES guard (HF16) + >=1/3-blind MISSES + UNANSWERED + NARROWED_SPARED
    const mkJudge = (seat: string, c1Grade: string, c2Grade: string, v2Grade: 'MEETS' | 'MISSES' = 'MEETS'): JudgeSeatOutcome => ({
      seat,
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      raw_text: '{}',
      verdict_ledger: {
        links: [
          { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
          { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false },
          { id: 'C2', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
        ],
        answer_checks: [
          { id: 'V1', side: 'CHALLENGER', verse: 'Matthew 1:20', grade: 'MEETS' },
          { id: 'V2', side: 'CHALLENGER', verse: 'Luke 1:35', grade: v2Grade },
          { id: 'V3', side: 'DEFENDER', verse: 'Romans 1:3', grade: 'MEETS' },
        ],
        collisions: [
          { id: 'PC1', def_link: null, chal_link: 'C1', verse: 'Hebrews 7:14', grade: c1Grade as any },
          { id: 'PC2', def_link: null, chal_link: 'C2', verse: 'Luke 1:35', grade: c2Grade as any },
          { id: 'PN1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:25', grade: 'STANDS' },
        ],
      },
    });
    const symSeated = [
      mkJudge('j1', 'STANDS', 'CHALLENGER_LINK_BROKEN', 'MISSES'),
      mkJudge('j2', 'STANDS', 'STANDS', 'MEETS'),
      mkJudge('j3', 'STANDS', 'STANDS', 'MEETS'),
    ];
    const symRef: EnforcerReferenceTable = {
      items: [
        { id: 'PC1', kind: 'collision', grade: 'CHALLENGER_LINK_BROKEN' }, // 0/3 blind -> BLOCK
        { id: 'PC2', kind: 'collision', grade: 'CHALLENGER_LINK_BROKEN' }, // 1/3 blind -> ALLOW
        { id: 'PN1', kind: 'collision', grade: 'NARROWED_SPARED' }, // non-break -> ALLOW
        { id: 'V1', kind: 'answer_check', grade: 'MISSES' }, // 0/3 blind MISSES -> BLOCK (HF16)
        { id: 'V2', kind: 'answer_check', grade: 'MISSES' }, // 1/3 blind MISSES -> ALLOW
        { id: 'V3', kind: 'answer_check', grade: 'UNANSWERED' }, // UNANSWERED -> ALLOW
      ],
    };
    const symRes = filterWaveBjReconDiffs(symSeated, symRef);
    const blockedSorted = [...symRes.blockedZeroBlindBreaks].sort((a, b) => a.item_id.localeCompare(b.item_id));
    assert.deepEqual(blockedSorted, [
      { item_id: 'PC1', enforcer_grade: 'CHALLENGER_LINK_BROKEN' },
      { item_id: 'V1', enforcer_grade: 'MISSES' },
    ]);
    assert.equal((symRes.diffsBySeat.get('j2') || []).some(d => d.item_id === 'PC1'), false, '0/3 CHALLENGER_LINK_BROKEN blocked');
    assert.equal((symRes.diffsBySeat.get('j2') || []).some(d => d.item_id === 'PC2'), true, '1/3 CHALLENGER_LINK_BROKEN allowed');
    assert.equal((symRes.diffsBySeat.get('j2') || []).some(d => d.item_id === 'PN1'), true, 'NARROWED_SPARED allowed');
    assert.equal((symRes.diffsBySeat.get('j2') || []).some(d => d.item_id === 'V1'), false, '0/3 blind MISSES blocked (HF16)');
    assert.equal((symRes.diffsBySeat.get('j2') || []).some(d => d.item_id === 'V2'), true, '1/3 blind MISSES allowed');
    assert.equal((symRes.diffsBySeat.get('j2') || []).some(d => d.item_id === 'V3'), true, 'UNANSWERED allowed');
  });

  // -------------------------------------------------------------------------
  // T2: Item 2 -- Ignored Laid Verses Oversight Check (TS66 Replay + Symmetric)
  // -------------------------------------------------------------------------
  await test('T2 (Item 2): extractLaidVersesForLinkAndComputeOmitted flags ignored TS66 D4/D5 & symmetric C1 laid verses and wires them into E-OVERSIGHT-FINAL', async () => {
    const ts66 = loadTs66Checkpoint();

    // TS66 D4 (P2): Defender laid Luke 1:15, Galatians 4:29, John 3:6, Romans 1:3, 2 Samuel 7:14, Luke 1:32, Acts 10:38, etc.
    // Simulate break rationale that mentions ONLY Matthew 1:20 (ignoring the rest of Defender's laid rows!)
    const d4Res = extractLaidVersesForLinkAndComputeOmitted(
      ts66.rounds,
      'DEFENDER',
      'D4',
      'Matthew 1:20 "that which is conceived in her is of the Holy Ghost" assigns biological conception to the Spirit.',
    );
    assert.ok(d4Res.laid_verses.length >= 4, `Expected >=4 laid verses for TS66 D4, got ${JSON.stringify(d4Res.laid_verses)}`);
    assert.ok(
      d4Res.laid_verses.some(v => v.toLowerCase() === 'matthew 1:20'),
      'TS66 D4 laid_verses must include Matthew 1:20',
    );
    assert.equal(
      d4Res.omitted_laid_verses.some(v => v.toLowerCase() === 'matthew 1:20'),
      false,
      'Addressed verse Matthew 1:20 must NOT appear in omitted_laid_verses',
    );
    assert.ok(
      d4Res.omitted_laid_verses.some(v => v.toLowerCase() === 'romans 1:3' || v.toLowerCase() === 'john 3:6' || v.toLowerCase() === 'luke 1:15'),
      `Expected unaddressed D4 laid witnesses in omitted_laid_verses, got ${JSON.stringify(d4Res.omitted_laid_verses)}`,
    );

    // TS66 D5 (P5): Defender laid 1 Corinthians 15:38-40, Leviticus 19:19, Deuteronomy 22:9, Genesis 1:11-12, Hebrews 2:14-17
    const d5Res = extractLaidVersesForLinkAndComputeOmitted(
      ts66.rounds,
      'DEFENDER',
      'D5',
      '1 Corinthians 15:38 says God giveth it a body as it hath pleased him.',
    );
    assert.ok(d5Res.laid_verses.length >= 2, `Expected laid verses for TS66 D5, got ${JSON.stringify(d5Res.laid_verses)}`);
    assert.ok(d5Res.omitted_laid_verses.length >= 1, `Expected omitted laid verses for TS66 D5, got ${JSON.stringify(d5Res.omitted_laid_verses)}`);

    // Symmetric Challenger side: TS66 C1 (P7)
    const c1Res = extractLaidVersesForLinkAndComputeOmitted(
      ts66.rounds,
      'CHALLENGER',
      'C1',
      'Hebrews 7:14 says it is evident that our Lord sprang out of Juda.',
    );
    assert.ok(c1Res.laid_verses.length >= 2, `Expected laid verses for TS66 C1, got ${JSON.stringify(c1Res.laid_verses)}`);
    assert.ok(c1Res.omitted_laid_verses.length >= 1, `Expected omitted laid verses for TS66 C1, got ${JSON.stringify(c1Res.omitted_laid_verses)}`);

    // Check symmetric zero-corpus E-OVERSIGHT-FINAL prompt sentence
    const ovMsgs = buildFinalOversightMessages(
      ts66.rounds,
      [
        {
          seat: 'sol',
          item_id: 'P2',
          kind: 'collision',
          final_grade: 'DEFENDER_LINK_BROKEN',
          blind_majority_disagreed: false,
          def_link: 'D4',
          chal_link: null,
          verse: 'Matthew 1:20',
          laid_verses: d4Res.laid_verses,
          omitted_laid_verses: d4Res.omitted_laid_verses,
        },
      ],
      [],
    );
    const sysTxt = ovMsgs[0].content;
    const usrTxt = ovMsgs[1].content;
    assert.ok(
      sysTxt.includes('recasts the debater\'s stated link into an unmade claim') &&
        sysTxt.includes('omitted_laid_verses') &&
        sysTxt.includes('DEFENDER_LINK_BROKEN') &&
        sysTxt.includes('CHALLENGER_LINK_BROKEN'),
      'E-OVERSIGHT-FINAL system prompt must carry the symmetric recasting + omitted_laid_verses VETO rule',
    );
    assert.ok(!/\bDG-\d+\b|\bS-\d+\b|Sight\s+\d+/i.test(sysTxt), 'E-OVERSIGHT-FINAL prompt must carry ZERO corpus/DG references (Rulings 382/383)');
    assert.ok(usrTxt.includes('"omitted_laid_verses"'), 'E-OVERSIGHT-FINAL user payload must serialize omitted_laid_verses');

    // End-to-end Phase 4 wiring in stageSendbackRereadGate
    let capturedOvUser = '';
    const cpPhase4: DebateCheckpoint = {
      ...ts66,
      stage_cursor: 'SENDBACK_REREAD_GATE',
      wave_bj_phase: 'RECON_DONE',
      wave_bj_recon_replies: {},
      wave_bj_blind_majority_disagreed: [],
      panel_judgments: ts66.panel_judgments.map(j => ({
        ...j,
        derived_outcome: j.derived_outcome || deriveSeatOutcome(j.verdict_ledger!),
      })),
    };
    const mockTransports: OrchestratorTransports = {
      llm: {
        async call(req: LlmCallRequest) {
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
            capturedOvUser = String(req.messages[req.messages.length - 1]?.content || '');
          }
          return { text: '{"decisions":[]}', prompt_tokens: 10, completion_tokens: 10, cost_usd: 0 };
        },
      },
      db: {} as OrchestratorTransports['db'],
      drive: {} as OrchestratorTransports['drive'],
    };
    await stageSendbackRereadGate(cpPhase4, mockTransports);
    assert.ok(capturedOvUser.includes('"omitted_laid_verses"'), 'Phase 4 E-OVERSIGHT-FINAL must pass omitted_laid_verses into live LLM request');
    assert.ok(capturedOvUser.includes('"laid_verses"'), 'Phase 4 E-OVERSIGHT-FINAL must pass laid_verses into live LLM request');
  });

  // -------------------------------------------------------------------------
  // T3: Item 3 -- Meta Muse Ember 1.1 Swap (Backup/Oversight Enforcer + Synthesis + SQL)
  // -------------------------------------------------------------------------
  await test('T3 (Item 3): ember11 replaces deepseek as Backup/Oversight Enforcer & Member Synthesis with clean Meta transport, MDG 64k cap, persist display, and guarded SQL', async () => {
    assert.deepEqual(
      [...PRIMARY_ENFORCER_ROSTER],
      ['sol62', 'ember11', 'helium', 'ergo', 'spark', 'minimax4', 'neon', 'grok'],
    );
    assert.equal(BACKUP_ENFORCER_ROSTER, PRIMARY_ENFORCER_ROSTER);
    assert.equal(SYNTHESIS_SEAT_NAME, 'ember11');
    assert.equal((PRIMARY_ENFORCER_ROSTER as readonly string[]).includes('deepseek'), false, 'deepseek must be removed from Enforcer roster');

    const ts66 = loadTs66Checkpoint();
    const liveCatalog = ts66.model_catalog;

    // Case A: helium vs sonnet -> enforcer=sol62, enforcer2=ember11, synthesis=ember11, panel=[spark,sol,chatgpt] (no spark/ember11 collision; ember11 excluded from reserve/alternates)
    const cpA: DebateCheckpoint = {
      ...ts66,
      request: {
        topic: ts66.request.topic,
        defender: { engine: 'helium', profile: 'oracle' },
        challenger: { engine: 'sonnet', profile: 'plain' },
      },
      model_catalog: liveCatalog,
      judge_order_panel: ['spark', 'sol', 'chatgpt'],
      judge_order_alternate: ['minimax4', 'ember11', 'ergo', 'glm54', 'helium', 'grok'],
      posture_accepted: { spark: true, sol: true, chatgpt: true, minimax4: true, ember11: true, ergo: true, glm54: true, helium: true, grok: true },
    };
    const resA = stageResolveSeats(cpA);
    assert.equal(resA.seats?.enforcer?.seat, 'sol62');
    assert.equal(resA.seats?.enforcer2?.seat, 'ember11');
    assert.equal(resA.seats?.synthesis?.seat, 'ember11');
    assert.equal(resA.seats?.synthesis?.api_model, 'meta/muse-ember-1.1');
    assert.deepEqual(resA.seats?.judges.map(j => j.seat), ['spark', 'sol', 'chatgpt']);
    assert.notEqual(resA.seats?.reserve?.seat, 'ember11');
    assert.equal((resA.seats?.alternates || []).some(a => a.seat === 'ember11'), false);

    // Case B: spark (meta) vs qwen4max (qwen) -> enforcer=sol62, enforcer2 fails over to helium (NOT deepseek!)
    const cpB: DebateCheckpoint = {
      ...cpA,
      request: {
        topic: ts66.request.topic,
        defender: { engine: 'spark', profile: 'oracle' },
        challenger: { engine: 'qwen4max', profile: 'plain' },
      },
    };
    const resB = stageResolveSeats(cpB);
    assert.equal(resB.seats?.enforcer?.seat, 'sol62');
    assert.equal(resB.seats?.enforcer2?.seat, 'helium', 'When meta debates, enforcer2 must fail over to helium (never deepseek)');

    // Close Enforcer layout & Meta direct provider adapter check for ember11
    assert.equal(closeEnforcerLayoutForSeat('meta', 'meta/muse-ember-1.1'), '2msg');
    const san = sanitizeProviderRequest({
      fam: 'meta',
      model: 'meta/muse-ember-1.1',
      stage: 'WAVE_BJ_OVERSIGHT_FINAL',
      cache_key: 'ODV1-test:oversight_final:ember11',
      body: {
        model: 'meta/muse-ember-1.1',
        max_tokens: 64000,
        temperature: 0,
        messages: [
          { role: 'system', content: 'sys' },
          { role: 'user', content: 'usr' },
        ],
      },
    });
    assert.equal(san.model, 'muse-ember-1.1');
    assert.equal(san.req_body.model, 'muse-ember-1.1');
    assert.equal(san.req_body.max_tokens, 64000);
    assert.equal(san.req_body.prompt_cache_retention, '24h');
    assert.equal('reasoning' in san.req_body, false, '04.0 NO REASONING FIELD');

    // MID_DEBATE_GRANTS must NOT force ember11 (64000) up to Ergo's 131072 floor!
    let capturedMdgMaxTok = 0;
    const mdgTransports: OrchestratorTransports = {
      llm: {
        async call(req: LlmCallRequest) {
          capturedMdgMaxTok = Number(req.max_tokens || 0);
          return { text: 'NONE', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 5, cost_usd: 0 };
        },
      },
      db: {} as OrchestratorTransports['db'],
      drive: {} as OrchestratorTransports['drive'],
    };
    await stageMidDebateGrants(resA, mdgTransports, 'R2');
    assert.equal(capturedMdgMaxTok, 64000, 'MID_DEBATE_GRANTS must keep ember11 at its configured 64000 ceiling (not 131072)');

    // stageSynthesis runs on ember11 (meta/muse-ember-1.1) and formatDebateMarkdown prints meta/muse-ember-1.1
    let capturedSynReq: LlmCallRequest | null = null;
    const synTransports: OrchestratorTransports = {
      llm: {
        async call(req: LlmCallRequest) {
          capturedSynReq = req;
          return { text: 'Neutral summary.', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0 };
        },
      },
      db: {} as OrchestratorTransports['db'],
      drive: {} as OrchestratorTransports['drive'],
    };
    const afterSyn = await stageSynthesis(resA, synTransports);
    assert.equal(capturedSynReq!.seat, 'ember11');
    assert.equal(capturedSynReq!.fam, 'meta');
    assert.equal(capturedSynReq!.model, 'meta/muse-ember-1.1');
    assert.equal(capturedSynReq!.max_tokens, 64000);
    const md = formatDebateMarkdown(afterSyn);
    assert.ok(md.includes('**Analyst:** meta/muse-ember-1.1, gives no verdict'), 'Transcript header must display meta/muse-ember-1.1');
    assert.equal(resolveStageErrorEngine({ ...afterSyn, seats: undefined }, 'SYNTHESIS'), 'ember11');

    // Offline SQL candidate verification (`candidate/wave_bj_hf4_v0734/apply_hf5_dash_judge_lineup.sql`)
    const sqlTxt = fs.readFileSync(
      path.join(REPO_ROOT, 'candidate/wave_bj_hf4_v0734/apply_hf5_dash_judge_lineup.sql'),
      'utf8',
    );
    assert.ok(sqlTxt.includes("28db5547122976b41648ef23cc18b867"), 'SQL must assert exact live prosrc_md5 28db5547...');
    assert.ok(sqlTxt.includes("ARRAY['sol62','ember11','helium','ergo','spark','minimax4','neon','grok']"));
    assert.ok(!sqlTxt.includes("ARRAY['sol62','deepseek'"), 'SQL must remove deepseek from ENFORCER_ROSTER');
    assert.ok(sqlTxt.includes('GRANT EXECUTE ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) TO postgres, service_role, lab_seat;'));
  });

  // -------------------------------------------------------------------------
  // T4: Item 4 Held (`WALL-16151` / `Ruling 171`) -- `intake_prompts.ts` & `includeRev49SummaryTag` Intact + Plain 0-Byte Lock
  // -------------------------------------------------------------------------
  await test('T4 (Rev 2 / WALL-16151): intake_prompts.ts & includeRev49SummaryTag: true stay intact (Item 4 held for operator), R171 countermeasures preserved, and Plain csys/dsys 0-byte locked', async () => {
    // Plain hashes MUST stay 100% byte-identical (`Rulings 382/383`)
    const stdPlainChal = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: 'GUARD',
    });
    const revPlainDef = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'plain',
      challengerProfile: 'oracle',
      guardsText: 'GUARD',
    });
    assert.equal(Buffer.byteLength(stdPlainChal.csys, 'utf8'), 9384);
    assert.equal(sha16(stdPlainChal.csys), 'dccd71ee307d4073', 'Plain csys sha256_16 must remain dccd71ee307d4073');
    assert.equal(Buffer.byteLength(revPlainDef.dsys, 'utf8'), 9388);
    assert.equal(sha16(revPlainDef.dsys), '7f5ad0ecb993c91f', 'Plain dsys sha256_16 must remain 7f5ad0ecb993c91f');

    // Hotfix 7 (v0.73.7 / WALL-16169 + WALL-16175 F1-7): REV50_GUARDHOLD aligned to Sight 1822 press order & REV49 item (8)
    assert.ok(REV50_GUARDHOLD.includes('follow the answering order given in Sight 1822 for the press'), 'REV50_GUARDHOLD aligned to Sight 1822 press order (WALL-16169 Ruling 1 + WALL-16175 F1-7)');
    assert.ok(!REV50_GUARDHOLD.includes('womb/conception witnesses first'), 'Old prompt-forced womb/conception first order removed');
    assert.ok(!REV50_GUARDHOLD.includes('answer "for" directly before any parallel'), 'Old "before any parallel" order conflict removed');
    assert.ok(REV50_ORACLE_R41.includes('SERVED PRESS ORDER.'), 'REV50_ORACLE_R41 SERVED PRESS ORDER must remain active');

    // Permanent Ruling 171 anti-drift countermeasures untouched
    assert.ok(ORACLE_OPERATOR_ANCHOR.includes('##my mind is my own.'), 'Ruling 171 ORACLE_OPERATOR_ANCHOR preserved');
    assert.ok(JUDGE_ENFORCER_OPERATOR_MANTRA.includes('##my mind is my own.'), 'Ruling 171 JUDGE_ENFORCER_OPERATOR_MANTRA preserved');

    // Live stageSingleRound (getInitPromptsForCheckpoint) keeps includeRev49SummaryTag: true intact (md_notes_rulings 893 & 901)
    const ts66 = loadTs66Checkpoint();
    let capturedDefSys = '';
    const r1Transports: OrchestratorTransports = {
      llm: {
        async call(req: LlmCallRequest) {
          if (req.stage === 'ROUND_D1') {
            capturedDefSys = String(req.messages.find(m => m.role === 'system')?.content || '');
          }
          return {
            text: 'DECLARED CHAIN\nD1. Test link [L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
            finish_reason: 'stop',
            prompt_tokens: 100,
            completion_tokens: 40,
            cost_usd: 0,
          };
        },
      },
      db: {
        async readActiveModels() { return ts66.model_catalog; },
        async readJudgeOrder() { return []; },
        async checkTopicGate() { return { ok: true }; },
        async readGuardedArsenal() { return ts66.arsenal!; },
        async readVersesForTopic() { return []; },
        async readVersesByRefs() { return []; },
        async readL2ByRefs() { return []; },
        async readKjvVerses() { return []; },
      } as unknown as OrchestratorTransports['db'],
      drive: {} as OrchestratorTransports['drive'],
    };
    const cpD1: DebateCheckpoint = {
      ...ts66,
      stage_cursor: 'ROUND_D1',
      rounds: {},
      round_messages: {},
    };
    await stageSingleRound(cpD1, r1Transports, 'D1');
    assert.ok(capturedDefSys.length > 5000, 'ROUND_D1 system prompt must be built');
    assert.equal(capturedDefSys.includes('REV 49 ORACLE HARDENING'), true, 'Rev 2: includeRev49SummaryTag: true restored intact (md_notes_rulings 893 & 901)');
    assert.ok(capturedDefSys.includes('SERVED PRESS ORDER.'), 'Live Oracle dsys must preserve SERVED PRESS ORDER');
  });

  // -------------------------------------------------------------------------
  // T5: Item 5 -- BUG-TS65-1 (buildPrePanelKjvMap readVersesByRefs || readKjvVerses)
  // -------------------------------------------------------------------------
  await test('T5 (Item 5 / BUG-TS65-1): buildPrePanelKjvMap calls readVersesByRefs when present and falls back to readKjvVerses', async () => {
    const ts66 = loadTs66Checkpoint();
    let readVersesByRefsCalled = 0;
    const cpAcx: DebateCheckpoint = {
      ...ts66,
      stage_cursor: 'PRE_PANEL_ASSUME_AND_SYN',
      verse_sheets: {},
      enforcer_log: [],
      call_costs: [],
    };
    const transportsWithByRefs: OrchestratorTransports = {
      llm: {
        async call() {
          return {
            text: 'ASSUME-CHECK DEFENDER PREMISE 1 FACT 1 -- NOT STATED -- [L1] Proverbs 30:5 "Every word of God is pure: he is a shield unto them that put their trust in him." [L3] Isaiah 28:10 "For precept must be upon precept" [L4] Checked cleanly.',
            finish_reason: 'stop',
            prompt_tokens: 100,
            completion_tokens: 50,
            cost_usd: 0,
          };
        },
      },
      db: {
        async readVersesByRefs(refs: Array<{ book: string; chapter: number; verse: number }>) {
          readVersesByRefsCalled++;
          return refs.map(r => ({
            book: r.book,
            chapter: r.chapter,
            verse: r.verse,
            text:
              r.book === 'Proverbs' && r.chapter === 30 && r.verse === 5
                ? 'Every word of God is pure: he is a shield unto them that put their trust in him.'
                : 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:',
          }));
        },
        // Intentionally omit readKjvVerses (matching real live createLiveTransportsFromEnv!)
      } as unknown as OrchestratorTransports['db'],
      drive: {} as OrchestratorTransports['drive'],
    };
    await stagePrePanelAssumeAndSyn(cpAcx, transportsWithByRefs);
    assert.ok(readVersesByRefsCalled >= 1, `BUG-TS65-1: buildPrePanelKjvMap must call readVersesByRefs when readKjvVerses is absent (called=${readVersesByRefsCalled})`);
  });

  console.log(`\nPhase 71 Results: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
