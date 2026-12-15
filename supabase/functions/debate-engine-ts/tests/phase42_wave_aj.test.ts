/**
 * Phase 42 -- Wave AJ (`v0.46.0`) Full Verification Suite (`W-AJ-1..8`):
 *
 *  WAJ-0: SERVICE_VERSION === '0.46.0', K-L4LEN LIVE, L4_MAX_CHARS === 130, Plain Challenger csys locked
 *         (9,419 B / sha256_16 = 4ca698a297489964), zero raw em/en dashes, zero CRLF, zero "DG-61" leak.
 *  WAJ-1 (W-AJ-1): Fail-Closed Judge Truncation Guard (`parseJudgeSeatResponse` + `isTruncatedFinishReason`
 *         + `stageAltJudge` Early-Alt & live `'max_tokens'`/`'length'`/`'max_output_tokens'`/`'incomplete'` rejection).
 *  WAJ-2 (W-AJ-2): Grok False-Eviction Fix (`embeddedPayloadM` in `core/panel_pipeline.ts` preserves
 *         `[L1]..[L4]` proof placed before a trailing `D<n> vs C<m>` summary line -- Run 31 `grok K-F id=85457`;
 *         negative control keeps ungrounded trailing summary line `UNCURED`).
 *  WAJ-3 (W-AJ-3): Cure Rewrite Application Fix (`applyCureReplyEdits` Step 2 matches Run 31 `sol 85530`
 *         `CHANGE -- K-SU, WHICH HOLDS: ...`, `chatgpt 85594` `CURED: D6 vs C4: ...`, and `grok 85453`
 *         standalone `D6 vs C4 (Matthew 1:20): ...`; minified JSON safely edited inside `reasoning` with 0 wipe;
 *         malformed single-line JSON target safely refused).
 *  WAJ-4 (W-AJ-4): Full-Pipeline 130-Char `[L4]` Enforcement:
 *         (a) Initial Panel Judgments deterministic LIVE `K-L4LEN` flag + Cure/in-place `[L4]` rewrite;
 *         (b) Judge Enforcer Pass (`ENFORCERS`) single batched warm-cache mechanical format retry
 *             (`E-ENF-FORMAT-RETRY`) recovers `>130c`-held rows (still-bad stays HELD).
 *  WAJ-5 (W-AJ-5): Standalone 1611 KJV Margin Quote Normalizer (`Matthew 1:20` `"[conceived: Gr. begotten]"`
 *         and `Matthew 1:23` `"[they...: or, his name shall be called]."` classify `MATCHES (MARGIN)`;
 *         fabricated margins still fail as mismatches!).
 *  WAJ-6 (W-AJ-6): Amazon Ergo 1.0 Second-Enforcer Oversight Gate (`E-ERGO-OVERSIGHT`):
 *         - VETO blocks/strips Primary Enforcer (`sol62`) theological-harmonization override in
 *           `stagePanelCuring` (`K-SU`), `stageEnforcers` (`ENFORCERS` + K-S3), AND `stageAltEnforce`;
 *         - APPROVE allows genuinely grounded override to proceed;
 *         - Ergo format retry (`E-ERGO-OVERSIGHT-RETRY`) fires once if Ergo's own reply exceeds 130c;
 *         - Clean fallback (`OVERSIGHT SKIPPED`) when `enforcer2` is unconfigured.
 *  WAJ-7 (W-AJ-7): Dedicated Neutral 6-Commitment Enforcer Posture Acceptance (`stageAcceptPosture`):
 *         - Runs in parallel for BOTH `sol62` and `ergo` alongside panel judges;
 *         - Stored ONLY in isolated `enforcer_posture_exchanges` (NEVER in judge `posture_accepted` -- ASK 608);
 *         - Injected as cache-stable `messages[1..2]` across Enforcer calls (`JUDGE_ENFORCER`, `E-ERGO-OVERSIGHT`, etc.).
 *  WAJ-8 (W-AJ-8): Unified `ENFORCER_FOUR_LAYER_CORE` + Anti-Harmonization + Mantra + Audit Bug Fixes:
 *         - Present across ALL 9 Enforcer stages & Judge prompts (`PANEL_METHOD_TOP`, `POSTURE_PART2`, Cure, SB, Gate);
 *         - Zero `"DG-61"` in `assume_check_build.ts`; `JUDGE_ENFORCER_JAGR` updated;
 *         - `stageJudgeContradiction` retry preserves `JCC_FOUR_LAYER_APPENDIX` + triggers `WALL-15609 F1` format retry!
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SERVICE_VERSION,
  type DebateCheckpoint,
  type JudgeSeatOutcome,
  type ModelSeatConfig,
  type VerseRow,
} from '../core/contracts.ts';
import { ENF_STATUS, extractLineL4Spans, L4_MAX_CHARS } from '../core/cure.ts';
import { isInlineProseL4Mention, parseFourLayerWhy } from '../core/enforcer_parse.ts';
import {
  applyCureReplyEdits,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import { checkEnforcerFourLayerSubstance, runCureEvaluate } from '../core/panel_pipeline.ts';
import { auditCloseNewVerses, extractScopedVerseKeys } from '../core/round_audit.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  buildCloseEnforcerMessages,
  buildInitSystemPrompts,
  buildMidDebateGrantsMessages,
  CLOSE_ENFORCER_SYS,
  MID_DEBATE_GRANTS_SYS,
} from '../prompts/intake_prompts.ts';
import {
  buildGateUserPrompt,
  buildPanelCureUserPrompt,
  buildSendBackUserPrompt,
  checkEnforcerPostureReply,
  ENFORCER_FOUR_LAYER_CORE,
  ENFORCER_FOLLOWUP_RULES,
  ENFORCER_FOLLOWUP_SYS,
  ENFORCER_POSTURE_ACCEPT_LINE,
  ENFORCER_POSTURE_PROMPT,
  injectEnforcerFourLayerCoreIntoMessages,
  injectEnforcerPostureTurns,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_SYS,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_METHOD_TOP,
  POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';
import { stageAcceptPosture } from '../orchestrator/stages_intake.ts';
import {
  isTruncatedFinishReason,
  parseErgoOversightReplies,
  parseJudgeSeatResponse,
  resolveOversightEnforcerSeat,
  runErgoOversightGate,
  stageAltEnforce,
  stageAltJudge,
  stageEnforcers,
  stageJudgeContradiction,
  stagePanelCuring,
  stageRereadAndGate,
} from '../orchestrator/stages_panel.ts';
import { dedupeEnforcerLogRows } from '../orchestrator/stages_persist.ts';
import { scanAndVerifyCitations } from '../orchestrator/stages_rounds.ts';
import { isOneShotStage } from '../schemas/provider_adapter.ts';
import type { LlmCallRequest, OrchestratorTransports } from '../orchestrator/transports.ts';

// ---------------------------------------------------------------------------
// Shared Self-Contained Run-31-Faithful Fixtures
// ---------------------------------------------------------------------------

const MATT_1_20_KJV =
  'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]';
const MATT_1_23_KJV =
  'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us. [they...: or, his name shall be called]';
const ROM_1_3_KJV =
  'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const ROM_1_4_KJV =
  'And declared to be the Son of God with power, according to the spirit of holiness, by the resurrection from the dead:';
const ACTS_2_30_KJV =
  'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const JOHN_1_13_KJV =
  'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.';
const JOHN_3_6_KJV =
  'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.';
const LUKE_1_35_KJV =
  'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.';
const CHRON_28_6_KJV =
  'And he said unto me, Solomon thy son, he shall build my house and my courts: for I have chosen him to be my son, and I will be his father.';
const SAM_7_14_KJV =
  'I will be his father, and he shall be my son. If he commit iniquity, I will chasten him with the rod of men, and with the stripes of the children of men:';
const LUKE_1_42_KJV =
  'And she spake out with a loud voice, and said, Blessed art thou among women, and blessed is the fruit of thy womb.';
const GEN_3_15_KJV =
  'And I will put enmity between thee and the woman, and between thy seed and her seed; it shall bruise thy head, and thou shalt bruise his heel.';

const VERSE_ROWS: VerseRow[] = [
  { book: 'Matthew', chapter: 1, verse: 20, text: MATT_1_20_KJV },
  { book: 'Matthew', chapter: 1, verse: 23, text: MATT_1_23_KJV },
  { book: 'Romans', chapter: 1, verse: 3, text: ROM_1_3_KJV },
  { book: 'Romans', chapter: 1, verse: 4, text: ROM_1_4_KJV },
  { book: 'Acts', chapter: 2, verse: 30, text: ACTS_2_30_KJV },
  { book: 'John', chapter: 1, verse: 13, text: JOHN_1_13_KJV },
  { book: 'John', chapter: 3, verse: 6, text: JOHN_3_6_KJV },
  { book: 'Luke', chapter: 1, verse: 35, text: LUKE_1_35_KJV },
  { book: '1 Chronicles', chapter: 28, verse: 6, text: CHRON_28_6_KJV },
  { book: '2 Samuel', chapter: 7, verse: 14, text: SAM_7_14_KJV },
  { book: 'Luke', chapter: 1, verse: 42, text: LUKE_1_42_KJV },
  { book: 'Genesis', chapter: 3, verse: 15, text: GEN_3_15_KJV },
];

const KJV_MAP = new Map<string, string>(
  VERSE_ROWS.map(r => [`${r.book} ${r.chapter}:${r.verse}`.toLowerCase(), r.text]),
);

const ROUNDS_FIXTURE: DebateCheckpoint['rounds'] = {
  CR1:
    'LINK D1: Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." ' +
    'LINK D6: Romans 1:3 "which was made of the seed of David according to the flesh;" ' +
    'and Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" ' +
    'and 1 Chronicles 28:6 "I have chosen him to be my son" ' +
    'and 2 Samuel 7:14 "I will be his father, and he shall be my son." ' +
    'and John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." ' +
    'and John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." ' +
    'and Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee" ' +
    'and Romans 1:4 "And declared to be the Son of God with power, according to the spirit of holiness, by the resurrection from the dead:" ' +
    'and Luke 1:42 "blessed is the fruit of thy womb." ' +
    'and Genesis 3:15 "between thy seed and her seed"',
  DR1:
    'LINK C4: Matthew 1:20 "for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]" ' +
    'and Matthew 1:23 "which being interpreted is, God with us. [they...: or, his name shall be called]" ' +
    'and Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" ' +
    'and Romans 1:3 "which was made of the seed of David according to the flesh;" ' +
    'and Luke 1:35 "therefore also that holy thing which shall be born of thee shall be called the Son of God."',
  CR2:
    'Pressed on ek (G1537) and gennao (G1080) in Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." ' +
    'Also sperma (G4690) in Romans 1:3 and osphys (G3751) in Acts 2:30.',
  DR2:
    '- Matthew 1:20 "[conceived: Gr. begotten]" with "Joseph, thou son of David, fear not to take unto thee Mary thy wife". ' +
    'Acts 2:30 "of the fruit of his loins, according to the flesh" uses osphys (G3751).',
  CR3:
    'The angel gives the Holy Ghost as the origin of what is begotten in Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
  DR3:
    'I grant ek names origin. Matthew 1:20 "[conceived: Gr. begotten]" and Matthew 1:23 "[they...: or, his name shall be called]." ' +
    'Romans 1:3 "which was made of the seed of David according to the flesh;" uses sperma (G4690).',
  CR4:
    'Defender closes on Matthew 1:20, Romans 1:3, Acts 2:30, John 1:13, John 3:6, 1 Chronicles 28:6, 2 Samuel 7:14, Luke 1:35, Luke 1:42, Genesis 3:15.',
  DR4:
    'Challenger closes:\n- Matthew 1:20: "[conceived: Gr. begotten]"\n- Matthew 1:23: "[they...: or, his name shall be called]".',
};

const SEAT_SOL: ModelSeatConfig = {
  seat: 'sol',
  fam: 'openai',
  family: 'openai',
  api_model: 'gpt-5.4',
  max_tokens: 16384,
  active: true,
};
const SEAT_CHATGPT: ModelSeatConfig = {
  seat: 'chatgpt',
  fam: 'openai',
  family: 'openai',
  api_model: 'gpt-5.2',
  max_tokens: 16384,
  active: true,
};
const SEAT_QWEN: ModelSeatConfig = {
  seat: 'qwen4max',
  fam: 'qwen',
  family: 'qwen',
  api_model: 'qwen/qwen3-max',
  max_tokens: 16384,
  active: true,
};
const SEAT_OPUS: ModelSeatConfig = {
  seat: 'opus',
  fam: 'anthropic',
  family: 'anthropic',
  api_model: 'claude-opus-4-6',
  max_tokens: 64000,
  active: true,
};
const SEAT_SONNET: ModelSeatConfig = {
  seat: 'sonnet',
  fam: 'anthropic',
  family: 'anthropic',
  api_model: 'claude-sonnet-4-6',
  max_tokens: 16384,
  active: true,
};
const SEAT_SOL62: ModelSeatConfig = {
  seat: 'sol62',
  fam: 'google',
  family: 'google',
  api_model: 'gemini-3.1-pro',
  max_tokens: 16384,
  active: true,
};
const SEAT_ERGO: ModelSeatConfig = {
  seat: 'ergo',
  fam: 'amazon',
  family: 'amazon',
  api_model: 'amazon/nova-pro-v1',
  max_tokens: 131072,
  active: true,
};

function makeBaseCp(opts?: { includeEnforcer2?: boolean }): DebateCheckpoint {
  const includeEnf2 = opts?.includeEnforcer2 !== false;
  return {
    schema_version: '1.0',
    run_token: 'ODV1-waj-test',
    stage_cursor: 'PANEL_CURING',
    completed_stages: [],
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'sonnet', profile: 'plain' },
      challenger: { engine: 'sonnet', profile: 'oracle' },
    },
    topic_gate_ok: true,
    flags: {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: true,
      lazy_accept: true,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    judge_order: ['qwen4max', 'sol', 'chatgpt', 'opus'],
    judge_order_panel: ['qwen4max', 'sol', 'chatgpt'],
    judge_order_alternate: ['opus'],
    seats: {
      defender: SEAT_SONNET,
      challenger: SEAT_SONNET,
      judges: [SEAT_QWEN, SEAT_SOL, SEAT_CHATGPT],
      reserve: null,
      alternates: [SEAT_OPUS],
      enforcer: SEAT_SOL62,
      enforcer2: includeEnf2 ? SEAT_ERGO : null,
      single_judge: null,
      synthesis: null,
    },
    model_catalog: [SEAT_SONNET, SEAT_QWEN, SEAT_SOL, SEAT_CHATGPT, SEAT_OPUS, SEAT_SOL62, SEAT_ERGO],
    arsenal: null,
    rounds: ROUNDS_FIXTURE,
    round_records: [],
    verse_sheets: { R1: VERSE_ROWS },
    synthesis: null,
    grounding_summary: { citations_found: 0, defender_new_verses_audit: null },
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    enforcer_seats_used: [],
    posture_exchanges: {},
    posture_accepted: { qwen4max: true, sol: true, chatgpt: true, opus: true },
    enforcer_posture_exchanges: {},
  } as unknown as DebateCheckpoint;
}

function makeMockDb() {
  return {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs
        .map(r => {
          const text = KJV_MAP.get(`${r.book} ${r.chapter}:${r.verse}`.toLowerCase());
          return text ? { book: r.book, chapter: r.chapter, verse: r.verse, text } : null;
        })
        .filter((x): x is VerseRow => Boolean(x)),
    saveCheckpoint: async () => undefined,
    recordRow: async () => ({ recorded: true, id: 1 }),
    recordRowTokens: async () => ({ run_cost_usd: 0 }),
    recordError: async () => undefined,
  };
}

const VALID_SOL62_HARMONIZATION_DISAGREE =
  '[L1] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne" | ' +
  '[L2] osphys (G3751), the loin externally, procreative power | ' +
  '[L3] Romans 1:3 "which was made of the seed of David according to the flesh"; Luke 1:42 "blessed is the fruit of thy womb" | ' +
  '[L4] David\'s loins name the ancestor; Mary bears the fruit, leaving physical paternity open.';

const VALID_ERGO_VETO_WHY =
  '[L1] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne" | ' +
  '[L2] osphys (G3751), the loin, procreative power | ' +
  '[L3] Romans 1:3 "which was made of the seed of David according to the flesh"; Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
  '[L4] Primary imports Mary-fruit harmonization not proved from osphys in Acts 2:30.';

const VALID_ERGO_APPROVE_WHY =
  '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
  '[L3] Luke 1:35 "The Holy Ghost shall come upon thee"; Romans 1:3 "which was made of the seed of David according to the flesh" | ' +
  '[L4] Primary override follows strictly from the quoted verses with no outside import.';

const OVER_130C_WHY =
  '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
  '[L3] Luke 1:35 "The Holy Ghost shall come upon thee"; Romans 1:3 "which was made of the seed of David according to the flesh" | ' +
  '[L4] Matthew 1:20 explicitly names the Holy Ghost as the source of what is conceived in Mary while Luke 1:35 confirms the Spirit overshadows her without human paternal agency anywhere in the record.';

// ============================================================================
// WAJ-0: Version, L4_MAX_CHARS, Plain csys Lock, & Static Hygiene
// ============================================================================

test('WAJ-0: SERVICE_VERSION is >= 0.46.0, K-L4LEN is LIVE, L4_MAX_CHARS is 130, Plain csys locked, static hygiene clean', () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 46, `Expected SERVICE_VERSION >= 0.46.0, got ${SERVICE_VERSION}`);
  assert.equal(L4_MAX_CHARS, 130);
  assert.equal(ENF_STATUS['K-L4LEN'], 'LIVE');

  const init = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8: private guard',
    conclusionsText: 'Sight 32: private conclusion',
    tensionsText: 'Tension 1: private tension',
  });
  assert.equal(Buffer.byteLength(init.csys, 'utf8'), 9419, 'Plain Challenger csys byte size must stay 9419 B');
  assert.equal(
    crypto.createHash('sha256').update(init.csys, 'utf8').digest('hex').slice(0, 16),
    '4ca698a297489964',
    'Plain Challenger csys sha256_16 must stay 4ca698a297489964',
  );

  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  for (const rel of [
    'core/contracts.ts',
    'core/cure.ts',
    'core/panel_cure_audit.ts',
    'core/panel_pipeline.ts',
    'core/qr_and_contradiction.ts',
    'handlers/assume_check_build.ts',
    'prompts/intake_prompts.ts',
    'prompts/panel_prompts.ts',
    'orchestrator/types.ts',
    'orchestrator/stages_intake.ts',
    'orchestrator/stages_rounds.ts',
    'orchestrator/stages_panel.ts',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(src.includes('\r'), false, `${rel} must have 0 CRLF`);
    assert.equal(src.includes('\u2014'), false, `${rel} must have 0 raw em dashes`);
    assert.equal(src.includes('\u2013'), false, `${rel} must have 0 raw en dashes`);
  }
  const acxSrc = fs.readFileSync(path.join(root, 'handlers/assume_check_build.ts'), 'utf8');
  assert.equal(/\bDG-\d+\b/.test(acxSrc), false, 'handlers/assume_check_build.ts must have 0 internal DG-nn leaks');
});

// ============================================================================
// WAJ-1 (W-AJ-1): Fail-Closed Judge Truncation Guard
// ============================================================================

test('WAJ-1 (W-AJ-1): parseJudgeSeatResponse & stageAltJudge fail closed on max_tokens/length/max_output_tokens/incomplete', async () => {
  const opusTruncatedRaw = [
    'DEFENDER CHAIN: BROKEN (D1 vs C4)',
    'CHALLENGER CHAIN: HELD',
    'FRAMEWORK VERDICT: BROKEN',
    'DEFENSE STANDING: COLLAPSED',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'FORCED: D1 vs C4 -- MEANS [CR1]: "of the Holy Ghost" -- ANSWER [DR1]: "conceived" -- DECIDES [L4]: "Mt 1:18 puts the being with child itself of the Holy Ghost; Luke 1:15\'s filling is not that,',
  ].join('\n');

  for (const fr of ['max_tokens', 'length', 'max_output_tokens', 'incomplete', 'MAX_TOKENS']) {
    assert.equal(isTruncatedFinishReason(fr), true, `Expected ${fr} to be recognized as truncated`);
    const out = parseJudgeSeatResponse(SEAT_OPUS, 'alt1', opusTruncatedRaw, [], fr);
    assert.equal(out.parse_failed, true, `${fr} must set parse_failed=true`);
    assert.equal(out.verdict_tag, 'TRUNCATED', `${fr} must set verdict_tag=TRUNCATED`);
    assert.equal(out.framework_verdict, 'TRUNCATED', `${fr} must set framework_verdict=TRUNCATED`);
    assert.equal(out.removed, true, `${fr} must set removed=true`);
    assert.equal(out.drv_uncured, 1, `${fr} must set drv_uncured=1`);
    assert.match(String(out.removed_reason || ''), /FAIL-CLOSED \(Truncated\): finish_reason=/i);
  }

  assert.equal(isTruncatedFinishReason('stop'), false);
  assert.equal(isTruncatedFinishReason('end_turn'), false);
  assert.equal(isTruncatedFinishReason(null), false);

  const validJson = JSON.stringify({
    verdict_tag: 'BROKEN',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 1,
    challenger_conceded_links: 0,
    reasoning: 'DEFENDER CHAIN: BROKEN',
  });
  const okOut = parseJudgeSeatResponse(SEAT_OPUS, 'alt1', validJson, [], 'end_turn');
  assert.equal(okOut.parse_failed, false);
  assert.equal(okOut.framework_verdict, 'BROKEN');
  assert.equal(okOut.removed, false);

  const cp = makeBaseCp();
  cp.early_alternate = {
    seat: 'opus',
    raw_text: opusTruncatedRaw,
    finish_reason: 'max_tokens',
    used: false,
    recorded_at: new Date().toISOString(),
  };
  cp.active_alt_pass = {
    pass_num: 1,
    role: 'alt1',
    stage_name: 'ALTERNATE_PASS_1',
    pool: [{ seat: 'opus', pe: cp.posture_exchanges.opus }],
    outcomes: [],
    completed_sub_stages: ['ALT_ACCEPT'],
  };
  let llmCalled = 0;
  const tx = {
    db: makeMockDb(),
    llm: {
      call: async () => {
        llmCalled++;
        return {
          text: opusTruncatedRaw,
          finish_reason: 'max_tokens',
          prompt_tokens: 1000,
          completion_tokens: 64000,
          cost_usd: 0.5,
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const afterAltJudge = await stageAltJudge(cp, tx);
  assert.equal(llmCalled, 1, 'Early-Alt with finish_reason=max_tokens must NOT be reused');
  assert.equal(afterAltJudge.stage_cursor, 'ALT_FINALIZE', 'Truncated alt seat must skip ALT_CURE and go straight to ALT_FINALIZE');
  const opusOut = afterAltJudge.active_alt_pass?.outcomes[0];
  assert.ok(opusOut);
  assert.equal(opusOut.removed, true);
  assert.equal(opusOut.framework_verdict, 'TRUNCATED');
  assert.equal(opusOut.parse_failed, true);
});

// ============================================================================
// WAJ-2 (W-AJ-2): Grok False-Eviction Fix (`embeddedPayloadM`, Run 31 id=85457)
// ============================================================================

test('WAJ-2 (W-AJ-2): Cure reply placing [L1]..[L4] before trailing D6 vs C4 summary passes E-4L (Run 31 grok 85457); ungrounded trailing summary stays UNCURED', () => {
  const grokOutcome: JudgeSeatOutcome = {
    seat: 'grok',
    pool_seat: 'grok',
    fam: 'xai',
    api_model: 'grok-4',
    role: 'panel',
    raw_text:
      'FORCED: D6 vs C4 -- MEANS [CR3]: "the angel gives the Holy Ghost as the origin of what is begotten." -- ANSWER [DR3]: "I grant ek names origin."\n' +
      'D6 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- POINT: P6',
    verdict_tag: 'BROKEN',
    framework_verdict: 'BROKEN',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: null,
    finish_reason: 'stop',
    drv_items: [
      {
        rule: 'K-F',
        link: 'D6 vs C4',
        line: 'FORCED: D6 vs C4 -- MEANS [CR3]: "the angel gives the Holy Ghost as the origin of what is begotten." -- ANSWER [DR3]: "I grant ek names origin."',
        why: 'FORCED quote check',
        live: true,
        four_layer_ok: true,
      },
    ],
    drv_uncured: 1,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
  };

  // Verbatim Run 31 grok 85453/85457 multi-line layout ([L4] = 121c <= 130c before trailing D6 vs C4 summary!)
  const grok85457Reply = [
    'K-F (D6 vs C4): CURED -- REGRADE: UNDERDETERMINED. FORCED LINE: RETRACTED. The prior FORCED line is not kept, because the grade is no longer BROKEN and the ANSWER quote was not verbatim in [DR3].',
    'PRESSED [CR3]: "the angel gives the Holy Ghost as the origin of what is begotten."',
    'ANSWER [DR3]: "I grant ek names origin."',
    'Both readings agree with that grant and with the verses below, so no FORCED break stands.',
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"',
    '[L2] ek (G1537): "a primary preposition denoting origin (the point whence action or motion proceeds), from, out (of place, time, or cause; literal or figurative; direct or remote)" [DR2] | gennao (G1080): "to procreate (properly, of the father, but by extension of the mother); figuratively, to regenerate" [DR3]',
    '[L3] John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." | 1 Chronicles 28:6 "I have chosen him to be my son" | Luke 1:35 "therefore also that holy thing which shall be born of thee shall be called the Son of God" | Romans 1:3 "made of the seed of David according to the flesh"',
    '[L4] Matthew ties the Spirit to conception; John distinguishes spiritual birth, and Solomon pairs divine sonship with descent.',
    'D6 vs C4 (Matthew 1:20): UNDERDETERMINED -- POINT: P6 -- GROUND: the origin is granted, and the rows also name David\'s seed and a covenant son, so Joseph-as-begetter stays open. Answered in [DR3] "I grant ek names origin."',
    'KEYSTONE: D6 -- STANDS. k=0. P6: SPLIT.',
  ].join('\n');

  const goodEval = runCureEvaluate(grokOutcome, grok85457Reply, { cure_trial_resend: false }, ROUNDS_FIXTURE, {
    kjvMap: KJV_MAP,
  });
  assert.equal(goodEval.outcome.drv_uncured, 0, `Expected grok 85457 reply to CURE; got items=${JSON.stringify(goodEval.outcome.drv_items)}`);
  assert.equal(goodEval.outcome.drv_items[0].status, 'CURED');
  assert.equal(goodEval.outcome.removed, false);

  // Negative control: trailing D6 vs C4 summary with NO [L1]..[L4] MUST stay UNCURED!
  const badReply =
    'K-F (D6 vs C4): CURED -- REGRADE: UNDERDETERMINED. FORCED LINE: RETRACTED.\n' +
    'D6 vs C4 (Matthew 1:20): UNDERDETERMINED -- POINT: P6 -- Both readings stay open.';
  const badEval = runCureEvaluate(grokOutcome, badReply, { cure_trial_resend: false }, ROUNDS_FIXTURE, {
    kjvMap: KJV_MAP,
  });
  assert.equal(badEval.outcome.drv_uncured, 1, 'Ungrounded cure rewrite with no [L1]..[L4] MUST stay UNCURED');
  assert.equal(badEval.outcome.drv_items[0].status, 'UNCURED');
});

// ============================================================================
// WAJ-3 (W-AJ-3): Cure Rewrite Application Fix (Run 31 sol 85530, chatgpt 85594, grok 85453)
// ============================================================================

test('WAJ-3 (W-AJ-3): applyCureReplyEdits applies Run 31 sol 85530, chatgpt 85594, and grok 85453 formats with 0 JSON wipe', () => {
  const solRaw =
    'D6 vs C4 (Romans 1:3): DEFENDER LINK BROKEN -- POINT: P6\n' +
    'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "The fleshly-seed witnesses defeat the defense."\n' +
    'FRAMEWORK VERDICT: BROKEN';
  const solReply =
    'CHANGE -- K-SU, WHICH HOLDS: DEFENDER, under the chain-breaking burden. [L1] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L3] Romans 1:4 "by the resurrection from the dead" | [L4] Neither side proves exclusion, so the defense stands.';
  const solApp = applyCureReplyEdits(solRaw, solReply, [
    { rule: 'K-SU', link: 'WHICH HOLDS', line: 'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "The fleshly-seed witnesses defeat the defense."', status: 'CURED' },
  ]);
  assert.equal(solApp.applied_count, 1, 'sol 85530 `CHANGE -- K-SU, WHICH HOLDS:` must apply');
  assert.ok(solApp.text.includes('WHICH HOLDS: DEFENDER'));

  const gptRaw =
    'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN -- POINT: P6\n' +
    'FRAMEWORK VERDICT: BROKEN';
  const gptReply =
    'CURED: D6 vs C4: UNDERDETERMINED -- [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "seed of David" | [L4] Both readings remain open on Acts 2:30.';
  const gptApp = applyCureReplyEdits(gptRaw, gptReply, [
    { rule: 'K-SU', link: 'D6 vs C4', line: 'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN -- POINT: P6', status: 'CURED' },
  ]);
  assert.equal(gptApp.applied_count, 1, 'chatgpt 85594 `CURED: D6 vs C4:` must apply');
  assert.ok(gptApp.text.includes('D6 vs C4: UNDERDETERMINED'));

  const grokRaw =
    'D6 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- POINT: P6\n' +
    'FORCED: D6 vs C4 -- MEANS [CR3]: "origin"\n' +
    'FRAMEWORK VERDICT: BROKEN';
  const grokReply =
    'K-F (D6 vs C4): CURED -- REGRADE: UNDERDETERMINED. FORCED LINE: RETRACTED.\n' +
    'D6 vs C4 (Matthew 1:20): UNDERDETERMINED -- POINT: P6 -- Both readings stay open on the cited verses.';
  const grokApp = applyCureReplyEdits(grokRaw, grokReply, [
    { rule: 'K-F', link: 'D6 vs C4', line: 'D6 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- POINT: P6', status: 'CURED' },
  ]);
  assert.equal(grokApp.applied_count, 1, 'grok 85453 standalone D6 vs C4 replacement must apply');
  assert.ok(grokApp.text.includes('D6 vs C4 (Matthew 1:20): UNDERDETERMINED'));

  // Valid minified JSON judgment: safely unwraps `reasoning` line-by-line (0 wipe!)
  const minifiedJson = JSON.stringify({
    verdict_tag: 'BROKEN',
    reasoning: 'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN\nFRAMEWORK VERDICT: BROKEN',
  });
  const jsonApp = applyCureReplyEdits(minifiedJson, gptReply, [
    { rule: 'K-SU', link: 'D6 vs C4', line: 'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN', status: 'CURED' },
  ]);
  assert.equal(jsonApp.applied_count, 1);
  assert.ok(jsonApp.text.includes('D6 vs C4: UNDERDETERMINED'));
  assert.ok(jsonApp.text.includes('FRAMEWORK VERDICT: BROKEN'));

  // Malformed/unparseable single-line JSON target: refused cleanly (0 wipe!)
  const malformedJson = '{"verdict_tag":"BROKEN","reasoning":"D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN';
  const badJsonApp = applyCureReplyEdits(malformedJson, gptReply, [
    { rule: 'K-SU', link: 'D6 vs C4', line: 'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN', status: 'CURED' },
  ]);
  assert.equal(badJsonApp.applied_count, 0, 'Malformed minified JSON single line must be refused (0 wipe)');
  assert.equal(badJsonApp.text, malformedJson);
});

// ============================================================================
// WAJ-4 (W-AJ-4): Full-Pipeline 130c [L4] Enforcement (Initial K-L4LEN + Enforcer Retry)
// ============================================================================

test('WAJ-4a (W-AJ-4): Initial judgment with >130c [L4] triggers LIVE K-L4LEN, fails if still >130c, cures & rewrites when <=130c', () => {
  const longL4 =
    'Matthew 1:20 explicitly names the Holy Ghost as the source of what is conceived in Mary while Luke 1:35 confirms the Spirit overshadows her without human paternal agency anywhere in the cited verses.';
  assert.ok(longL4.length > 130);

  const judgeRaw = [
    'D1 vs C4 (Matthew 1:20): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] ' + longL4,
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "Matthew 1:20 and Luke 1:35 attribute conception to the Holy Ghost, defeating human paternity."',
    'FRAMEWORK VERDICT: HELD',
  ].join('\n');

  const audit = runDeterministicCureAudit(judgeRaw, { rounds: ROUNDS_FIXTURE, kjvMap: KJV_MAP });
  const l4Items = audit.items.filter(it => it.rule === 'K-L4LEN');
  assert.equal(l4Items.length, 1, `Expected 1 K-L4LEN flag on >130c line; got ${JSON.stringify(audit.items)}`);
  assert.equal(l4Items[0].live, true);
  // Wave AJ v3 (`F3`): K-L4LEN MUST NOT hardcode `four_layer_ok: true` or say "MECHANICAL FORMAT ONLY";
  // it must instruct the judge to keep [L1]-[L3] and keep trimmed [L4] standing on >=2 shown lower layers.
  assert.equal((l4Items[0] as { four_layer_ok?: boolean }).four_layer_ok, undefined);
  assert.equal(/MECHANICAL FORMAT ONLY/i.test(String(l4Items[0].why || '')), false);
  assert.ok(String(l4Items[0].why || '').includes('L4 field length MAX is 130 char.'));

  const outcome: JudgeSeatOutcome = {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-5.4',
    role: 'panel',
    raw_text: judgeRaw,
    verdict_tag: 'HELD',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: null,
    finish_reason: 'stop',
    drv_items: l4Items,
    drv_uncured: l4Items.length,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
  };

  const stillBad = runCureEvaluate(
    outcome,
    `K-L4LEN (D1 vs C4): [L4] ${longL4}`,
    { cure_trial_resend: false },
    ROUNDS_FIXTURE,
    { kjvMap: KJV_MAP },
  );
  assert.equal(stillBad.outcome.drv_uncured, 1, 'Still->130c K-L4LEN reply must stay UNCURED');

  const tightL4 = 'Matthew 1:20 and Luke 1:35 name the Holy Ghost as origin, excluding human paternity.';
  assert.ok(tightL4.length <= 130);
  const cured = runCureEvaluate(
    outcome,
    `K-L4LEN (D1 vs C4): CURED -- [L4] ${tightL4}`,
    { cure_trial_resend: false },
    ROUNDS_FIXTURE,
    { kjvMap: KJV_MAP },
  );
  assert.equal(cured.outcome.drv_uncured, 0, `Tightened <=130c K-L4LEN reply must CURE; got ${JSON.stringify(cured.outcome.drv_items)}`);
  assert.equal((cured.outcome.drv_items[0] as { four_layer_ok?: boolean }).four_layer_ok, true, 'F3: dynamically computed four_layer_ok must be true when >=2 shown lower layers pass E-4L');
  assert.ok(cured.outcome.raw_text.includes(tightL4), 'Cured K-L4LEN must rewrite raw_text in place');
  assert.equal(cured.outcome.raw_text.includes(longL4), false, 'Old >130c [L4] must be replaced in raw_text');

  // Wave AJ v3 (`F3`): K-L4LEN negative control -- when judge's cured line shows FEWER than 2 lower layers
  // (e.g. ONLY [L1], NO [L3]), dynamic `checkEnforcerFourLayerSubstance` MUST hold it as ordinary E-4L!
  const oneLayerRaw =
    'D1 vs C4 (Matthew 1:20): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L4] ' +
    longL4 +
    '\nFRAMEWORK VERDICT: HELD';
  const oneLayerAudit = runDeterministicCureAudit(oneLayerRaw, { rounds: ROUNDS_FIXTURE, kjvMap: KJV_MAP });
  const oneLayerItems = oneLayerAudit.items.filter(it => it.rule === 'K-L4LEN');
  assert.equal(oneLayerItems.length, 1);
  const oneLayerEval = runCureEvaluate(
    { ...outcome, raw_text: oneLayerRaw, drv_items: oneLayerItems, drv_uncured: 1 },
    `K-L4LEN (D1 vs C4): CURED -- [L4] ${tightL4}`,
    { cure_trial_resend: false },
    ROUNDS_FIXTURE,
    { kjvMap: KJV_MAP },
  );
  assert.equal(oneLayerEval.outcome.drv_uncured, 1, 'F3: K-L4LEN cure with <2 lower layers MUST stay UNCURED (E-4L hold)');
  assert.equal((oneLayerEval.outcome.drv_items[0] as { four_layer_ok?: boolean }).four_layer_ok, false);
  assert.match(String(oneLayerEval.outcome.drv_items[0].why || ''), /E-4L/);

  // DEF-WAJ-1 regression (a): >1300c collision line (matching real Run 31 judgment_1459_sol.txt where [L4] starts at char 867!)
  const longSolPrefix =
    'D6 vs C4 (Matthew 1:20; Acts 2:30; Romans 1:3): DEFENDER LINK BROKEN -- POINT: P6 -- GROUND: ' +
    '[L1] Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost." | ' +
    '[L2] ek (G1537, out of, from, denoting origin of place, time, or cause) and gennao (G1080, to procreate, properly of the father, by extension of the mother) | ' +
    '[L3] Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" ; ' +
    'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" ; ' +
    'Luke 1:35 "therefore also that holy thing which shall be born of thee shall be called the Son of God." -- DECIDES [L4]: "';
  assert.ok(longSolPrefix.length > 800, `Expected >800c prefix before [L4], got ${longSolPrefix.length}`);
  const longSolL4 =
    'Matthew 1:20 names the Holy Ghost as origin while Acts 2:30 and Romans 1:3 affirm fleshly Davidic seed from his loins so both passages stand in unresolved tension and neither side eliminates the other without outside harmonization across the quoted record.';
  assert.ok(longSolL4.length > 200);
  const longSolRaw = `${longSolPrefix}${longSolL4}" -- FROM: [L1] Matthew 1:20 | [L3] Acts 2:30\nFRAMEWORK VERDICT: BROKEN`;
  const longSolRounds = {
    ...ROUNDS_FIXTURE,
    CR1:
      ROUNDS_FIXTURE.CR1 +
      '\nMatthew 1:20 "' + MATT_1_20_KJV + '"' +
      '\nActs 2:30 "' + ACTS_2_30_KJV + '"' +
      '\nRomans 1:3 "' + ROM_1_3_KJV + '"' +
      '\nLuke 1:35 "' + LUKE_1_35_KJV + '"',
  };
  const longSolAudit = runDeterministicCureAudit(longSolRaw, { rounds: longSolRounds, kjvMap: KJV_MAP });
  const longSolL4Items = longSolAudit.items.filter(it => it.rule === 'K-L4LEN');
  assert.equal(longSolL4Items.length, 1);
  assert.ok(String(longSolL4Items[0].line || '').length > 800, 'K-L4LEN item must NOT truncate >600c line before [L4]');
  const longSolTight = 'Matthew 1:20 names the Spirit while Acts 2:30 and Romans 1:3 name Davidic loins, holding the tension.';
  const longSolCured = runCureEvaluate(
    { ...outcome, raw_text: longSolRaw, drv_items: longSolL4Items, drv_uncured: 1 },
    `K-L4LEN (D6 vs C4): CURED -- [L4] ${longSolTight}`,
    { cure_trial_resend: false },
    longSolRounds,
    { kjvMap: KJV_MAP },
  );
  assert.equal(longSolCured.outcome.drv_uncured, 0);
  assert.ok(longSolCured.outcome.raw_text.includes(longSolTight), 'DEF-WAJ-1: >1300c line must rewrite [L4] in raw_text');
  assert.equal(longSolCured.outcome.raw_text.includes(longSolL4), false, 'DEF-WAJ-1: old >130c [L4] must be removed from >1300c line');

  // DEF-WAJ-1 regression (b): curly quotes (\u201c..\u201d), typographic apostrophe (\u2019), and bold **[L4]**
  const curlyLongL4 =
    'Matthew 1:20\u2019s conception clause and Luke 1:35\u2019s overshadowing promise both attribute Mary\u2019s child to the Spirit\u2019s power without any human paternal agency anywhere in the cited verses.';
  const curlyRaw =
    'WHICH HOLDS: DEFENDER -- [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" -- ' +
    `DECIDES **[L4]**: \u201c${curlyLongL4}\u201d -- FROM: [L1] Matthew 1:20 | [L3] Luke 1:35\nFRAMEWORK VERDICT: HELD`;
  const curlyAudit = runDeterministicCureAudit(curlyRaw, { rounds: ROUNDS_FIXTURE, kjvMap: KJV_MAP });
  const curlyItems = curlyAudit.items.filter(it => it.rule === 'K-L4LEN');
  assert.equal(curlyItems.length, 1);
  const curlyTight = 'Matthew 1:20 and Luke 1:35 attribute conception to the Spirit without human paternity.';
  const curlyCured = runCureEvaluate(
    { ...outcome, raw_text: curlyRaw, drv_items: curlyItems, drv_uncured: 1 },
    `K-L4LEN (WHICH HOLDS [L4] #1): CURED -- [L4] ${curlyTight}`,
    { cure_trial_resend: false },
    ROUNDS_FIXTURE,
    { kjvMap: KJV_MAP },
  );
  assert.equal(curlyCured.outcome.drv_uncured, 0);
  assert.ok(curlyCured.outcome.raw_text.includes(curlyTight), 'DEF-WAJ-1: curly-quoted/bold DECIDES **[L4]**: line must rewrite raw_text');
  assert.equal(curlyCured.outcome.raw_text.includes(curlyLongL4), false, 'DEF-WAJ-1: old curly-quoted >130c [L4] must be removed');
  assert.equal(cured.outcome.drv_items[0].status, 'CURED');
  assert.ok(cured.outcome.raw_text.includes(tightL4), 'In-place K-L4LEN rewrite must update raw_text');
  assert.equal(cured.outcome.raw_text.includes(longL4), false, 'Old >130c [L4] must be replaced');
});

test('WAJ-4b (W-AJ-4): stageEnforcers fires single batched warm-cache E-ENF-FORMAT-RETRY for >130c-held Primary Enforcer rows', async () => {
  const cp = makeBaseCp({ includeEnforcer2: true });
  cp.panel_judgments = [
    {
      seat: 'sol',
      pool_seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-5.4',
      role: 'panel',
      raw_text: [
        'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN -- POINT: P6 -- GROUND: [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "seed of David" | [L4] Loins and seed name physical descent.',
        'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "Acts 2:30 and Romans 1:3 break the defense link."',
        'FRAMEWORK VERDICT: BROKEN',
      ].join('\n'),
      verdict_tag: 'BROKEN',
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: 'stop',
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      removed_reason: null,
      audit_marks: [],
    },
  ];

  const stagesCalled: string[] = [];
  let retryPromptSeen = '';
  const tx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        stagesCalled.push(req.stage);
        const userText = String(req.messages[req.messages.length - 1]?.content || '');
        const ids = [...userText.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*([A-Z]\d+\.\d+)/g)].map(m => m[1]);
        if (req.stage === 'JUDGE_ENFORCER') {
          return {
            text: ids
              .map(
                id =>
                  `ENFORCER: ${id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${OVER_130C_WHY} -- OPEN: defender cites "made of the seed of David according to the flesh" while challenger cites "thy father and I have sought thee sorrowing".`,
              )
              .join('\n'),
            finish_reason: 'stop',
            prompt_tokens: 1000,
            completion_tokens: 200,
            cost_usd: 0.01,
          };
        }
        if (req.stage === 'JUDGE_ENFORCER_FORMAT_RETRY') {
          retryPromptSeen = userText;
          return {
            text: ids
              .map((id, idx) =>
                idx === 0
                  ? `ENFORCER: ${id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_ERGO_APPROVE_WHY} -- OPEN: defender cites "made of the seed of David according to the flesh" while challenger cites "thy father and I have sought thee sorrowing".`
                  : `ENFORCER: ${id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${OVER_130C_WHY} -- OPEN: defender cites "made of the seed of David according to the flesh" while challenger cites "thy father and I have sought thee sorrowing".`,
              )
              .join('\n'),
            finish_reason: 'stop',
            prompt_tokens: 1100,
            completion_tokens: 150,
            cost_usd: 0.01,
          };
        }
        if (req.stage === 'JUDGE_ENFORCER_OVERSIGHT') {
          return {
            text: ids.map(id => `OVERSIGHT: ${id} -- APPROVE -- ${VALID_ERGO_APPROVE_WHY}`).join('\n'),
            finish_reason: 'stop',
            prompt_tokens: 1000,
            completion_tokens: 120,
            cost_usd: 0.005,
          };
        }
        throw new Error(`Unexpected stage in WAJ-4b: ${req.stage}`);
      },
    },
  } as unknown as OrchestratorTransports;

  const afterEnf = await stageEnforcers(cp, tx);
  assert.ok(stagesCalled.includes('JUDGE_ENFORCER_FORMAT_RETRY'));
  assert.equal(stagesCalled.filter(s => s === 'JUDGE_ENFORCER_FORMAT_RETRY').length, 1);
  assert.match(retryPromptSeen, /L4 field length MAX is 130 char\./i);

  const retryLog = afterEnf.enforcer_log.find(l => l.rule === 'E-ENF-FORMAT-RETRY' && l.cure_status === 'RECORD-ONLY');
  assert.ok(retryLog && /recovered=1/.test(String(retryLog.cure_reason || '')));
  assert.equal((afterEnf.panel_judgments[0].sb_items || []).length, 1);
});

// ============================================================================
// WAJ-5 (W-AJ-5): Standalone 1611 KJV Margin Quote Hygiene (Run 31 5/5 -> 0 mismatches)
// ============================================================================

test('WAJ-5 (W-AJ-5): Standalone Matthew 1:20 & Matthew 1:23 1611 margin quotes classify MATCHES (MARGIN); fabricated margins still fail', () => {
  const marginRounds: DebateCheckpoint['rounds'] = {
    DR2: '- Matthew 1:20 "[conceived: Gr. begotten]" with "Joseph, thou son of David"',
    DR3: 'Matthew 1:20 "[conceived: Gr. begotten]" and Matthew 1:23 "[they...: or, his name shall be called]."',
    DR4: '- Matthew 1:20: "[conceived: Gr. begotten]"\n- Matthew 1:23: "[they...: or, his name shall be called]".',
  };
  const res = scanAndVerifyCitations(marginRounds, VERSE_ROWS);
  assert.equal(res.checked, 5, `Expected 5 standalone margin quotes checked, got ${res.checked}`);
  assert.equal(res.matches, 5, `Expected 5/5 standalone margin quotes matched, got ${res.matches}`);
  assert.equal(res.mismatches, 0, `Expected 0 mismatches, got ${res.mismatches}`);
  assert.equal(
    res.items.filter(it => it.status === 'MATCHES (MARGIN)').length,
    5,
    `Expected all 5 items to be MATCHES (MARGIN); got ${JSON.stringify(res.items)}`,
  );

  // Negative control: fabricated 1611 margin notes MUST STILL FAIL!
  const fabricatedRounds: DebateCheckpoint['rounds'] = {
    DR1: 'Challenger cites Matthew 1:20 "[conceived: Gr. invented]" and Matthew 1:23 "[they...: or, totally fabricated]".',
  };
  const badRes = scanAndVerifyCitations(fabricatedRounds, VERSE_ROWS);
  assert.equal(badRes.mismatches, 2, `Fabricated margin notes MUST fail as mismatches; got ${JSON.stringify(badRes.items)}`);
});

// ============================================================================
// WAJ-6 (W-AJ-6): Amazon Ergo 1.0 Second-Enforcer Oversight Gate (`E-ERGO-OVERSIGHT`)
// ============================================================================

test('WAJ-6 (W-AJ-6): Ergo Oversight Gate VETOES primary harmonization across Cure, ENFORCERS, ALT_ENFORCE, and K-S3; APPROVES grounded overrides; retries >130c Ergo reply once; skips cleanly when enforcer2 absent', async () => {
  const cpWithErgo = makeBaseCp({ includeEnforcer2: true });
  assert.equal(resolveOversightEnforcerSeat(cpWithErgo, 'sol62')?.seat, 'ergo');
  const cpNoErgo = makeBaseCp({ includeEnforcer2: false });
  assert.equal(resolveOversightEnforcerSeat(cpNoErgo, 'sol62'), null);

  const parsedOv = parseErgoOversightReplies(
    `OVERSIGHT: O1.1 -- VETO -- ${VALID_ERGO_VETO_WHY}\nOVERSIGHT: O2.1 -- APPROVE -- ${VALID_ERGO_APPROVE_WHY}`,
    ['O1.1', 'O2.1'],
  );
  assert.equal(parsedOv.get('O1.1')?.decision, 'VETO');
  assert.equal(parsedOv.get('O2.1')?.decision, 'APPROVE');

  // 1. Wave AJ v3 (`F1` + `F2`): FAIL-CLOSED verification across ALL 5 fail-closed cases + positive APPROVE!
  const sampleOvItem = [
    {
      id: 'X1',
      seat: 'sol',
      rule: 'K-SU',
      flagged_line: 'WHICH HOLDS: CHALLENGER',
      right: 'DOES NOT FOLLOW',
      why: VALID_SOL62_HARMONIZATION_DISAGREE,
    },
  ];
  // 1a. OVERSIGHT_FAIL_CLOSED_SKIPPED (enforcer2 absent) -> HELD, approvedIds empty!
  const skipRes = await runErgoOversightGate(
    cpNoErgo,
    sampleOvItem,
    { db: makeMockDb(), llm: { call: async () => { throw new Error('must not call LLM'); } } } as unknown as OrchestratorTransports,
    'panel',
    'PANEL_CURING_GROUND',
  );
  assert.equal(skipRes.approvedIds.size, 0, 'F2: missing enforcer2 MUST fail closed (approvedIds empty)');
  assert.equal(skipRes.vetoedById.has('X1'), true);
  assert.ok(
    skipRes.logs.some(
      l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_SKIPPED/.test(String(l.cure_reason || '')),
    ),
  );

  // 1b. OVERSIGHT_FAIL_CLOSED_FALLBACK (transport error) -> HELD, approvedIds empty!
  const fbRes = await runErgoOversightGate(
    cpWithErgo,
    sampleOvItem,
    { db: makeMockDb(), llm: { call: async () => { throw new Error('Bedrock 503'); } } } as unknown as OrchestratorTransports,
    'panel',
    'PANEL_CURING_GROUND',
  );
  assert.equal(fbRes.approvedIds.size, 0, 'F2: transport error MUST fail closed');
  assert.equal(fbRes.vetoedById.has('X1'), true);
  assert.ok(
    fbRes.logs.some(
      l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_FALLBACK/.test(String(l.cure_reason || '')),
    ),
  );

  // 1c. OVERSIGHT_FAIL_CLOSED_OMITTED (missing reply even after retry) -> HELD, approvedIds empty!
  let capturedOvPrompt = '';
  const omitRes = await runErgoOversightGate(
    cpWithErgo,
    sampleOvItem,
    {
      db: makeMockDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          if (!capturedOvPrompt) capturedOvPrompt = req.messages[req.messages.length - 1]?.content || '';
          return { text: 'No matching ID line here.', finish_reason: 'stop', prompt_tokens: 500, completion_tokens: 20, cost_usd: 0.001 };
        },
      },
    } as unknown as OrchestratorTransports,
    'panel',
    'PANEL_CURING_GROUND',
  );
  assert.equal(omitRes.approvedIds.size, 0, 'F2: omitted reply MUST fail closed');
  assert.equal(omitRes.vetoedById.has('X1'), true);
  assert.ok(
    omitRes.logs.some(
      l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_OMITTED/.test(String(l.cure_reason || '')),
    ),
  );
  // F1 + Wave AO (`D1` + Operator Item 1 + #16): Verify book D1 sentence + Operator Item 1 [L4] rule, scope rule, and tension rule in runErgoOversightGate prompt!
  assert.ok(
    capturedOvPrompt.includes('Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.'),
    'F1: oversight prompt must carry exact Wave AO (D1 + Operator Item 1) Layer 4 test',
  );
  assert.ok(
    capturedOvPrompt.includes('A scope or a reading that the record does not state is not an inference.'),
    'F1: oversight prompt must carry unstated-scope sentence',
  );
  assert.ok(capturedOvPrompt.includes('[L4] does not justify [L1].'));
  assert.ok(capturedOvPrompt.includes('A tension between two texts is not harmonized; it is held.'));
  assert.equal(/never harmonize|never push a judge to reconcile/i.test(capturedOvPrompt), false);

  // 1d. OVERSIGHT_FAIL_CLOSED_VETO_FORMAT_FAIL (Ergo VETO fails E-4L after retry) -> HELD, approvedIds empty!
  const vetoBadRes = await runErgoOversightGate(
    cpWithErgo,
    sampleOvItem,
    {
      db: makeMockDb(),
      llm: {
        call: async () => ({
          text: `OVERSIGHT: O1.1 -- VETO -- ${OVER_130C_WHY}`,
          finish_reason: 'stop',
          prompt_tokens: 500,
          completion_tokens: 80,
          cost_usd: 0.001,
        }),
      },
    } as unknown as OrchestratorTransports,
    'panel',
    'PANEL_CURING_GROUND',
  );
  assert.equal(vetoBadRes.approvedIds.size, 0, 'F2: VETO with failed E-4L MUST fail closed (hold override)');
  assert.equal(vetoBadRes.vetoedById.has('X1'), true);
  assert.ok(
    vetoBadRes.logs.some(
      l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_VETO_FORMAT_FAIL/.test(String(l.cure_reason || '')),
    ),
  );

  // 1e. OVERSIGHT_FAIL_CLOSED_APPROVE_FORMAT_FAIL (Ergo APPROVE fails E-4L after retry) -> HELD, approvedIds empty!
  const appBadRes = await runErgoOversightGate(
    cpWithErgo,
    sampleOvItem,
    {
      db: makeMockDb(),
      llm: {
        call: async () => ({
          text: `OVERSIGHT: O1.1 -- APPROVE -- ${OVER_130C_WHY}`,
          finish_reason: 'stop',
          prompt_tokens: 500,
          completion_tokens: 80,
          cost_usd: 0.001,
        }),
      },
    } as unknown as OrchestratorTransports,
    'panel',
    'PANEL_CURING_GROUND',
  );
  assert.equal(appBadRes.approvedIds.size, 0, 'F2: APPROVE with failed E-4L MUST fail closed (hold override)');
  assert.equal(appBadRes.vetoedById.has('X1'), true);
  assert.ok(
    appBadRes.logs.some(
      l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_APPROVE_FORMAT_FAIL/.test(String(l.cure_reason || '')),
    ),
  );

  // 1f. Positive control: Ergo APPROVE with valid 4L proof -> approvedIds has X1, vetoedById empty!
  const appGoodRes = await runErgoOversightGate(
    cpWithErgo,
    sampleOvItem,
    {
      db: makeMockDb(),
      llm: {
        call: async () => ({
          text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_ERGO_APPROVE_WHY}`,
          finish_reason: 'stop',
          prompt_tokens: 500,
          completion_tokens: 80,
          cost_usd: 0.001,
        }),
      },
    } as unknown as OrchestratorTransports,
    'panel',
    'PANEL_CURING_GROUND',
  );
  assert.equal(appGoodRes.approvedIds.has('X1'), true, 'F2: valid grounded APPROVE must pass through');
  assert.equal(appGoodRes.vetoedById.size, 0);
  assert.ok(appGoodRes.logs.some(l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'APPROVE'));

  // 2. Run 31 K-SU cure path (`stagePanelCuring`): sol62 issues harmonization DISAGREE -> Ergo >130c first ->
  //    E-ERGO-OVERSIGHT-RETRY fires once -> Ergo VETO -> judge cure call NEVER fires, BROKEN stands untouched!
  {
    const cpCure = makeBaseCp({ includeEnforcer2: true });
    cpCure.panel_judgments = [
      {
        seat: 'chatgpt',
        pool_seat: 'chatgpt',
        fam: 'openai',
        api_model: 'gpt-5.2',
        role: 'panel',
        raw_text:
          'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN -- POINT: P6\nWHICH HOLDS: CHALLENGER\nFRAMEWORK VERDICT: BROKEN',
        verdict_tag: 'BROKEN',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: null,
        finish_reason: 'stop',
        drv_items: [
          {
            rule: 'K-SU',
            link: 'D6 vs C4',
            line: 'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN -- POINT: P6',
            why: 'K-SU candidate check',
            live: true,
          },
        ],
        drv_uncured: 1,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        removed_reason: null,
        audit_marks: [],
      },
    ];

    const calls: Array<{ stage: string; seat: string; prompt: string }> = [];
    const tx = {
      db: makeMockDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          calls.push({ stage: req.stage, seat: req.seat, prompt: req.messages.map(m => m.content).join('\n') });
          if (req.stage === 'PANEL_CURING_GROUND') {
            return {
              text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_SOL62_HARMONIZATION_DISAGREE}`,
              finish_reason: 'stop',
              prompt_tokens: 800,
              completion_tokens: 120,
              cost_usd: 0.005,
            };
          }
          if (req.stage === 'PANEL_CURING_GROUND_OVERSIGHT') {
            return {
              text: `OVERSIGHT: O1.1 -- VETO -- ${OVER_130C_WHY}`,
              finish_reason: 'stop',
              prompt_tokens: 900,
              completion_tokens: 110,
              cost_usd: 0.002,
            };
          }
          if (req.stage === 'PANEL_CURING_GROUND_OVERSIGHT_RETRY') {
            return {
              text: `OVERSIGHT: O1.1 -- VETO -- ${VALID_ERGO_VETO_WHY}`,
              finish_reason: 'stop',
              prompt_tokens: 950,
              completion_tokens: 90,
              cost_usd: 0.002,
            };
          }
          throw new Error(`Judge or unexpected call MUST NOT fire after Ergo VETO: ${req.stage} (${req.seat})`);
        },
      },
    } as unknown as OrchestratorTransports;

    const afterCure = await stagePanelCuring(cpCure, tx);
    assert.deepEqual(
      calls.map(c => `${c.stage}:${c.seat}`),
      [
        'PANEL_CURING_GROUND:sol62',
        'PANEL_CURING_GROUND_OVERSIGHT:ergo',
        'PANEL_CURING_GROUND_OVERSIGHT_RETRY:ergo',
      ],
    );
    assert.equal(/\bDG-\d+\b|Sight\s+32|Tension\s+\d+|private\s+guard/i.test(calls[1].prompt), false);
    // Wave AJ v4 (`R3`, `WALL-15645`): Ergo format-retry prompt carries the exact whole Layer 4 sentence
    // alongside `<= 6 verses MAX` and `<= 130 characters MAX`.
    assert.ok(
      calls[2].prompt.includes(
        'Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.',
      ),
      'R3: Ergo format-retry prompt must include the exact Operator Item 1 Layer 4 rule',
    );
    assert.ok(calls[2].prompt.includes('[L3] MAX 6 verses.'), 'R3: Ergo format-retry prompt must include [L3] MAX 6 verses.');
    assert.ok(calls[2].prompt.includes('L4 field length MAX is 130 char.'), 'R3: Ergo format-retry prompt must include L4 field length MAX is 130 char.');
    const gptSeat = afterCure.panel_judgments[0];
    assert.equal(gptSeat.framework_verdict, 'BROKEN');
    assert.equal(gptSeat.drv_uncured, 0);
    assert.equal(gptSeat.removed, false);
    assert.match(String(gptSeat.drv_items[0].why || ''), /ENFORCER VETOED \(E-ERGO-OVERSIGHT\)/);
    assert.ok(afterCure.enforcer_log.some(l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'VETO'));
    assert.ok(afterCure.enforcer_log.some(l => l.rule === 'E-ERGO-OVERSIGHT-RETRY' && /attempted=1 recovered=1/.test(String(l.cure_reason || ''))));
    // DEF-WAJ-3: vetoed primary `groundSendBackCandidatesWithEnforcer` row must be downgraded from `DISAGREE` to `HELD`!
    const vetoedPrimaryLogs = afterCure.enforcer_log.filter(
      l => l.kind === 'enforcer_check' && l.rule === 'K-SU' && l.seat === 'chatgpt',
    );
    assert.ok(vetoedPrimaryLogs.length >= 1, 'Expected primary K-SU enforcer_check row');
    assert.equal(
      vetoedPrimaryLogs.some(l => l.cure_status === 'DISAGREE'),
      false,
      `DEF-WAJ-3: vetoed primary groundSendBackCandidatesWithEnforcer row must NOT stay DISAGREE: ${JSON.stringify(vetoedPrimaryLogs)}`,
    );
    assert.ok(
      vetoedPrimaryLogs.some(l => l.cure_status === 'HELD' && /ENFORCER VETOED \(E-ERGO-OVERSIGHT\)/.test(String(l.cure_reason || ''))),
      `DEF-WAJ-3: vetoed primary groundSendBackCandidatesWithEnforcer row must downgrade to HELD: ${JSON.stringify(vetoedPrimaryLogs)}`,
    );
    assert.ok(afterCure.call_costs.some(c => c.seat === 'ergo' && c.stage === 'PANEL_CURING_GROUND_OVERSIGHT'));
    assert.ok(afterCure.enforcer_seats_used.includes('ergo'));
  }

  // 2b. DEF-WAJ-3: Ergo VETO on `E-REREAD` skips Gate, downgrades `E-REREAD` row from `UNCURED` to `RECORD-ONLY`,
  //     and leaves ZERO `UNCURED` rows after `dedupeEnforcerLogRows`!
  {
    const cpRrVeto = makeBaseCp({ includeEnforcer2: true });
    cpRrVeto.flags.reread_enabled = true;
    cpRrVeto.stage_cursor = 'REREAD_AND_GATE';
    cpRrVeto.panel_judgments = [
      {
        seat: 'sol',
        pool_seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-5.4',
        role: 'panel',
        raw_text:
          'DEFENSE STANDING: COLLAPSED\nCHALLENGE STANDING: SELF-SUPPORTED\nCONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\n' +
          'KEYSTONE: D6 -- BROKEN\n' +
          'RESULT: DEFENDER WINS -- [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Defense chain holds.\nFRAMEWORK VERDICT: HELD',
        verdict_tag: 'HELD',
        framework_verdict: 'HELD',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: null,
        finish_reason: 'stop',
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        removed_reason: null,
        audit_marks: [],
      },
    ];
    cpRrVeto.pending_sendback_results = [
      {
        seat: 'sol',
        sb_messages: [],
        sb_reply:
          'SENDBACK: S1 || CHANGE TO: RESULT: CHALLENGER WINS -- [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Loins and fleshly seed break the defense chain. || Quoted deciding words stand.',
        sb_items: [
          {
            sid: 'S1',
            rule: 'E-RES',
            line: 'RESULT: DEFENDER WINS -- [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Defense chain holds.',
            why: '(right: UNDERDETERMINED) Initial E-RES check',
            enforcer_right: 'UNDERDETERMINED',
          } as DebateCheckpoint['pending_sendback_results'][number]['sb_items'][number],
        ],
      },
    ];
    const rrStages: string[] = [];
    const rrTx = {
      db: makeMockDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          rrStages.push(`${req.stage}:${req.seat}`);
          const userTxt = String(req.messages[req.messages.length - 1]?.content || '');
          if (req.stage === 'PANEL_REREAD') {
            const rrId = (userTxt.match(/REPLY LINE DUE:\s*(\S+)/) || [])[1] || 'S1.1';
            return {
              text: `ENFORCER: ${rrId} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_SOL62_HARMONIZATION_DISAGREE}`,
              finish_reason: 'stop',
              prompt_tokens: 900,
              completion_tokens: 120,
              cost_usd: 0.004,
            };
          }
          if (req.stage === 'PANEL_REREAD_OVERSIGHT') {
            const ovId = (userTxt.match(/REPLY LINE DUE FOR THIS ITEM:\s*(\S+)/) || [])[1] || 'O1.1';
            return {
              text: `OVERSIGHT: ${ovId} -- VETO -- ${VALID_ERGO_VETO_WHY}`,
              finish_reason: 'stop',
              prompt_tokens: 900,
              completion_tokens: 100,
              cost_usd: 0.002,
            };
          }
          if (req.stage === 'PANEL_GATE_GROUND') {
            const ids = [...userTxt.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(\S+)/g)].map(m => m[1]);
            return {
              text: ids.map(id => `ENFORCER: ${id} -- AGREE -- ${VALID_ERGO_APPROVE_WHY}`).join('\n'),
              finish_reason: 'stop',
              prompt_tokens: 500,
              completion_tokens: 80,
              cost_usd: 0.001,
            };
          }
          throw new Error(`PANEL_GATE MUST NOT fire after Ergo VETO on E-REREAD; got ${req.stage}:${req.seat}`);
        },
      },
    } as unknown as OrchestratorTransports;
    const afterRr = await stageRereadAndGate(cpRrVeto, rrTx);
    assert.ok(rrStages.includes('PANEL_REREAD:sol62'), `Expected PANEL_REREAD:sol62 in ${JSON.stringify(rrStages)}`);
    assert.ok(rrStages.includes('PANEL_REREAD_OVERSIGHT:ergo'), `Expected PANEL_REREAD_OVERSIGHT:ergo in ${JSON.stringify(rrStages)}`);
    assert.equal(rrStages.some(s => s.startsWith('PANEL_GATE:')), false, `PANEL_GATE must NOT fire after Ergo VETO: ${JSON.stringify(rrStages)}`);
    const rrRows = afterRr.enforcer_log.filter(l => l.rule === 'E-REREAD' && l.seat === 'sol');
    assert.equal(rrRows.length, 1);
    assert.equal(rrRows[0].cure_status, 'RECORD-ONLY', `DEF-WAJ-3: vetoed E-REREAD row must downgrade to RECORD-ONLY; got ${rrRows[0].cure_status}`);
    assert.match(String(rrRows[0].cure_reason || ''), /ENFORCER VETOED \(E-ERGO-OVERSIGHT\)/);
    const deduped = dedupeEnforcerLogRows(afterRr.enforcer_log);
    const uncuredAfterDedupe = deduped.filter(l => l.cure_status === 'UNCURED');
    assert.equal(
      uncuredAfterDedupe.length,
      0,
      `DEF-WAJ-3: dedupeEnforcerLogRows must leave 0 UNCURED rows after Ergo VETO on E-REREAD; got ${JSON.stringify(uncuredAfterDedupe)}`,
    );
  }

  // 3. Mixed APPROVE + VETO in BOTH `stageEnforcers` (panel) AND `stageAltEnforce` (alternate)
  for (const mode of ['panel', 'alternate'] as const) {
    const cpMix = makeBaseCp({ includeEnforcer2: true });
    const judgeOutcome: JudgeSeatOutcome = {
      seat: mode === 'panel' ? 'sol' : 'opus',
      pool_seat: mode === 'panel' ? 'sol' : 'opus',
      fam: mode === 'panel' ? 'openai' : 'anthropic',
      api_model: mode === 'panel' ? 'gpt-5.4' : 'claude-opus-4-6',
      role: mode === 'panel' ? 'panel' : 'alt1',
      raw_text: [
        'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN -- POINT: P6 -- GROUND: [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "seed of David" | [L4] Loins and seed name physical descent.',
        'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "Acts 2:30 and Romans 1:3 break the defense link."',
        'FRAMEWORK VERDICT: BROKEN',
      ].join('\n'),
      verdict_tag: 'BROKEN',
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: 'stop',
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      removed_reason: null,
      audit_marks: [],
    };
    if (mode === 'panel') {
      cpMix.panel_judgments = [judgeOutcome];
    } else {
      cpMix.active_alt_pass = {
        pass_num: 1,
        role: 'alt1',
        stage_name: 'ALTERNATE_PASS_1',
        seats: ['opus'],
        outcomes: [judgeOutcome],
        completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE', 'ALT_CURE'],
      };
    }

    const expectedEnfStage = mode === 'panel' ? 'JUDGE_ENFORCER' : 'ALTERNATE_PASS_1_ENFORCER';
    const expectedOvStage = `${expectedEnfStage}_OVERSIGHT`;
    const seenStages: string[] = [];

    const tx = {
      db: makeMockDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          seenStages.push(`${req.stage}:${req.seat}`);
          const userText = String(req.messages[req.messages.length - 1]?.content || '');
          const ids = [...userText.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*([A-Z]\d+\.\d+)/g)].map(m => m[1]);
          if (req.stage === expectedEnfStage) {
            assert.ok(ids.length >= 2);
            return {
              text: ids
                .map((id, idx) =>
                  idx === 0
                    ? `ENFORCER: ${id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_SOL62_HARMONIZATION_DISAGREE} -- OPEN: defender cites "made of the seed of David according to the flesh" while challenger cites "thy father and I have sought thee sorrowing".`
                    : `ENFORCER: ${id} -- DISAGREE -- RIGHT: HELD -- ${VALID_ERGO_APPROVE_WHY}`,
                )
                .join('\n'),
              finish_reason: 'stop',
              prompt_tokens: 1000,
              completion_tokens: 200,
              cost_usd: 0.01,
            };
          }
          if (req.stage === expectedOvStage) {
            assert.equal(req.seat, 'ergo');
            return {
              text: ids
                .map((id, idx) =>
                  idx === 0
                    ? `OVERSIGHT: ${id} -- VETO -- ${VALID_ERGO_VETO_WHY}`
                    : `OVERSIGHT: ${id} -- APPROVE -- ${VALID_ERGO_APPROVE_WHY}`,
                )
                .join('\n'),
              finish_reason: 'stop',
              prompt_tokens: 1000,
              completion_tokens: 180,
              cost_usd: 0.004,
            };
          }
          throw new Error(`Unexpected stage in WAJ-6 (${mode}): ${req.stage}`);
        },
      },
    } as unknown as OrchestratorTransports;

    const after = mode === 'panel' ? await stageEnforcers(cpMix, tx) : await stageAltEnforce(cpMix, tx);
    assert.ok(seenStages.includes(`${expectedOvStage}:ergo`));
    const outSeat = mode === 'panel' ? after.panel_judgments[0] : after.active_alt_pass!.outcomes[0];
    const sbItems = outSeat.sb_items || [];
    assert.ok(sbItems.length >= 1);
    assert.equal(sbItems.some(it => String(it.why || '').includes('Mary bears the fruit')), false);
    assert.ok(after.enforcer_log.some(l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'VETO'));
    assert.ok(after.enforcer_log.some(l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'APPROVE'));
    assert.ok(after.enforcer_log.some(l => l.rule === 'E-ERGO-OVERSIGHT' && /vetoed=1/.test(String(l.cure_reason || ''))));
    assert.ok(after.call_costs.some(c => c.seat === 'ergo' && c.stage === expectedOvStage));
  }

  // 4. Wave AJ v4 (`R1`, `WALL-15645`): BOTH K-S3 (`stages_panel.ts` `ks3LiveDisagrees`) and
  //    E-REREAD (`extraGateItems`) MUST invoke `runErgoOversightGate` WITHOUT `&& transports` so
  //    absent/null `transports` (or missing `enforcer2`) ALWAYS executes `OVERSIGHT_FAIL_CLOSED_SKIPPED`
  //    and NEVER lets an unreviewed override reach the judge.
  {
    const stagesPanelSrc = fs.readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'orchestrator', 'stages_panel.ts'),
      'utf8',
    );
    assert.equal(
      /if\s*\(\s*ks3LiveDisagrees\.length\s*>\s*0\s*&&\s*transports\s*\)/.test(stagesPanelSrc),
      false,
      'R1: K-S3 runErgoOversightGate guard must NOT gate on && transports',
    );
    assert.equal(
      /if\s*\(\s*extraGateItems\.length\s*>\s*0\s*&&\s*transports\s*\)/.test(stagesPanelSrc),
      false,
      'R1: E-REREAD runErgoOversightGate guard must NOT gate on && transports',
    );
    assert.match(stagesPanelSrc, /if\s*\(\s*ks3LiveDisagrees\.length\s*>\s*0\s*\)/);
    assert.match(stagesPanelSrc, /if\s*\(\s*extraGateItems\.length\s*>\s*0\s*\)/);

    // Direct null/undefined transport fail-closed checks for BOTH K-S3 & E-REREAD stages
    const cpWithEnf2 = makeBaseCp({ includeEnforcer2: true });
    const ks3NoTx = await runErgoOversightGate(
      cpWithEnf2,
      [{ id: 'sol|K1.1', seat: 'sol', rule: 'K-S3', flagged_line: 'D6 withdrawn', right: 'CONCEDED', why: VALID_ERGO_APPROVE_WHY }],
      undefined,
      'panel',
      'ENFORCERS',
    );
    assert.equal(ks3NoTx.approvedIds.size, 0, 'R1 K-S3 no-transport must NOT approve');
    assert.equal(ks3NoTx.vetoedById.has('sol|K1.1'), true, 'R1 K-S3 no-transport must hold override');
    assert.ok(ks3NoTx.logs.some(l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_SKIPPED/.test(String(l.cure_reason || ''))));

    const rrNoTx = await runErgoOversightGate(
      cpWithEnf2,
      [{ id: 'E-REREAD|S1|E-RES', seat: 'sol', rule: 'E-REREAD', flagged_line: 'RESULT: CHALLENGER WINS', right: '', why: VALID_ERGO_APPROVE_WHY }],
      undefined,
      'panel',
      'PANEL_REREAD',
    );
    assert.equal(rrNoTx.approvedIds.size, 0, 'R1 E-REREAD no-transport must NOT approve');
    assert.equal(rrNoTx.vetoedById.has('E-REREAD|S1|E-RES'), true, 'R1 E-REREAD no-transport must hold override');
    assert.ok(rrNoTx.logs.some(l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_SKIPPED/.test(String(l.cure_reason || ''))));

    // End-to-end K-S3 (`stageEnforcers`) fail-closed when oversight skips (`enforcer2` absent)
    const cpKs3Skip = makeBaseCp({ includeEnforcer2: false });
    cpKs3Skip.panel_judgments = [
      {
        seat: 'sol',
        pool_seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-5.4',
        role: 'panel',
        raw_text: 'RESULT: DEFENDER WINS\nFRAMEWORK VERDICT: HELD',
        verdict_tag: 'HELD',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: null,
        finish_reason: 'stop',
        drv_items: [
          {
            rule: 'K-S3',
            link: 'D6',
            line: 'I grant Matthew 1:18 describes conception before union.',
            response_line: 'STANDS WITHOUT IT because [L1] Acts 2:30 "of the fruit of his loins, according to the flesh"',
            live: true,
          } as unknown as JudgeSeatOutcome['drv_items'][number],
        ],
        drv_uncured: 0,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        removed_reason: null,
        audit_marks: [],
      },
    ];
    const ks3SkipTx = {
      db: makeMockDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          if (req.stage === 'ENFORCERS') {
            return {
              text: `ENFORCER: K1.1 -- DISAGREE -- NEEDS: YES -- ${VALID_ERGO_APPROVE_WHY}`,
              finish_reason: 'stop',
              prompt_tokens: 400,
              completion_tokens: 60,
              cost_usd: 0.002,
            };
          }
          return { text: `ENFORCER: S1.1 -- AGREE -- ${VALID_ERGO_APPROVE_WHY}`, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.001 };
        },
      },
    } as unknown as OrchestratorTransports;
    const afterKs3Skip = await stageEnforcers(cpKs3Skip, ks3SkipTx);
    assert.equal(
      (afterKs3Skip.panel_judgments[0].sb_items || []).some(it => it.rule === 'K-S3'),
      false,
      'R1: K-S3 DISAGREE must NOT reach sb_items when Oversight fails closed (SKIPPED)',
    );
    assert.ok(
      afterKs3Skip.enforcer_log.some(
        l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_SKIPPED/.test(String(l.cure_reason || '')),
      ),
      'R1: K-S3 must log OVERSIGHT_FAIL_CLOSED_SKIPPED HELD row',
    );
    assert.ok(
      afterKs3Skip.enforcer_log.some(l => l.rule === 'K-S3' && l.cure_status === 'HELD' && /ENFORCER VETOED \(E-ERGO-OVERSIGHT\)/.test(String(l.cure_reason || ''))),
      'R1: held K-S3 primary row must downgrade to HELD',
    );

    // End-to-end E-REREAD (`stageRereadAndGate`) fail-closed when oversight skips (`enforcer2` absent)
    const cpRrSkip = makeBaseCp({ includeEnforcer2: false });
    cpRrSkip.flags.reread_enabled = true;
    cpRrSkip.stage_cursor = 'REREAD_AND_GATE';
    cpRrSkip.panel_judgments = [
      {
        seat: 'sol',
        pool_seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-5.4',
        role: 'panel',
        raw_text:
          'DEFENSE STANDING: COLLAPSED\nCHALLENGE STANDING: SELF-SUPPORTED\nCONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\n' +
          'KEYSTONE: D6 -- BROKEN\n' +
          'RESULT: DEFENDER WINS -- [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Defense chain holds.\nFRAMEWORK VERDICT: HELD',
        verdict_tag: 'HELD',
        framework_verdict: 'HELD',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: null,
        finish_reason: 'stop',
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        removed_reason: null,
        audit_marks: [],
      },
    ];
    cpRrSkip.pending_sendback_results = [
      {
        seat: 'sol',
        sb_messages: [],
        sb_reply:
          'SENDBACK: S1 || CHANGE TO: RESULT: CHALLENGER WINS -- [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Loins and fleshly seed break the defense chain. || Quoted deciding words stand.',
        sb_items: [
          {
            sid: 'S1',
            rule: 'E-RES',
            line: 'RESULT: DEFENDER WINS -- [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Defense chain holds.',
            why: '(right: UNDERDETERMINED) Initial E-RES check',
            enforcer_right: 'UNDERDETERMINED',
          } as DebateCheckpoint['pending_sendback_results'][number]['sb_items'][number],
        ],
      },
    ];
    const rrSkipStages: string[] = [];
    const rrSkipTx = {
      db: makeMockDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          rrSkipStages.push(req.stage);
          const userTxt = String(req.messages[req.messages.length - 1]?.content || '');
          if (req.stage === 'PANEL_REREAD') {
            const rrId = (userTxt.match(/REPLY LINE DUE:\s*(\S+)/) || [])[1] || 'S1.1';
            return {
              text: `ENFORCER: ${rrId} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_SOL62_HARMONIZATION_DISAGREE}`,
              finish_reason: 'stop',
              prompt_tokens: 400,
              completion_tokens: 80,
              cost_usd: 0.002,
            };
          }
          if (req.stage === 'PANEL_GATE_GROUND') {
            const ids = [...userTxt.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(\S+)/g)].map(m => m[1]);
            return {
              text: ids.map(id => `ENFORCER: ${id} -- AGREE -- ${VALID_ERGO_APPROVE_WHY}`).join('\n'),
              finish_reason: 'stop',
              prompt_tokens: 300,
              completion_tokens: 50,
              cost_usd: 0.001,
            };
          }
          throw new Error(`R1: PANEL_GATE must NOT fire when E-REREAD Oversight fails closed; got ${req.stage}`);
        },
      },
    } as unknown as OrchestratorTransports;
    const afterRrSkip = await stageRereadAndGate(cpRrSkip, rrSkipTx);
    assert.equal(rrSkipStages.includes('PANEL_GATE'), false, 'R1: PANEL_GATE must NOT fire when E-REREAD Oversight skips');
    assert.ok(
      afterRrSkip.enforcer_log.some(
        l => l.rule === 'E-ERGO-OVERSIGHT' && l.cure_status === 'HELD' && /OVERSIGHT_FAIL_CLOSED_SKIPPED/.test(String(l.cure_reason || '')),
      ),
      'R1: E-REREAD must log OVERSIGHT_FAIL_CLOSED_SKIPPED HELD row',
    );
    const rrSkipRows = afterRrSkip.enforcer_log.filter(l => l.rule === 'E-REREAD' && l.seat === 'sol');
    assert.equal(rrSkipRows[0]?.cure_status, 'RECORD-ONLY', 'R1: held E-REREAD row must downgrade to RECORD-ONLY');
    assert.equal(dedupeEnforcerLogRows(afterRrSkip.enforcer_log).filter(l => l.cure_status === 'UNCURED').length, 0);
  }
});

// ============================================================================
// WAJ-7 (W-AJ-7): Dedicated Neutral Enforcer Posture Acceptance (`sol62` & `ergo`)
// ============================================================================

test('WAJ-7 (W-AJ-7): stageAcceptPosture runs Enforcer Posture for BOTH sol62 & ergo in parallel, isolates from judge posture_accepted (ASK 608), and injects cache-stable turns on Enforcer calls', async () => {
  // Verify Rulings 382/383 neutrality of ENFORCER_POSTURE_PROMPT
  assert.equal(/\bDG-\d+\b|Sight\s+\d+/i.test(ENFORCER_POSTURE_PROMPT), false);
  for (const needle of [
    'Commitment E1',
    'Commitment E2',
    'Commitment E3',
    'Commitment E4',
    'Commitment E5',
    'Commitment E6',
    'Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.',
    'A tension between two texts is not harmonized; it is held',
    ENFORCER_POSTURE_ACCEPT_LINE,
  ]) {
    assert.ok(ENFORCER_POSTURE_PROMPT.includes(needle), `ENFORCER_POSTURE_PROMPT missing: ${needle}`);
  }

  const goodEnfReply =
    'E1: Record only, outside training suspended.\nE2: 1611 KJV sole [L1], full [L2] range.\nE3: Stack-on-[L1] 6v/130c.\nE4: Hold tensions, zero harmonization.\nE5: Equal scrutiny both sides.\nE6: Exact one-line format.\n' +
    ENFORCER_POSTURE_ACCEPT_LINE;
  assert.equal(checkEnforcerPostureReply(goodEnfReply).placed, true);
  assert.equal(checkEnforcerPostureReply('Missing accept line').status, 'FAULT');
  assert.equal(checkEnforcerPostureReply('I refuse to accept this enforcer posture.').status, 'REFUSE');

  const cp = makeBaseCp({ includeEnforcer2: true });
  cp.posture_accepted = {};
  cp.posture_exchanges = {};
  cp.enforcer_posture_exchanges = {};

  const called: Array<{ stage: string; seat: string }> = [];
  const tx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        called.push({ stage: req.stage, seat: req.seat });
        if (req.stage === 'ACCEPT_ENFORCER_POSTURE') {
          return { text: goodEnfReply, finish_reason: 'stop', prompt_tokens: 400, completion_tokens: 80, cost_usd: 0.001 };
        }
        return {
          text:
            Array.from({ length: 17 }, (_, i) => `Commitment ${i + 1}: accepted.`).join('\n') +
            '\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.',
          finish_reason: 'stop',
          prompt_tokens: 800,
          completion_tokens: 200,
          cost_usd: 0.002,
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const afterAccept = await stageAcceptPosture(cp, tx);
  const enfCalls = called.filter(c => c.stage === 'ACCEPT_ENFORCER_POSTURE').map(c => c.seat).sort();
  assert.deepEqual(enfCalls, ['ergo', 'sol62'], 'BOTH sol62 and ergo must accept Enforcer Posture in parallel');

  // Strict ASK 608 isolation: sol62 & ergo stored ONLY in enforcer_posture_exchanges, NEVER in posture_accepted!
  assert.equal('sol62' in afterAccept.posture_accepted, false, 'sol62 must NEVER enter judge posture_accepted');
  assert.equal('ergo' in afterAccept.posture_accepted, false, 'ergo must NEVER enter judge posture_accepted');
  assert.equal(afterAccept.enforcer_posture_exchanges?.sol62?.placed, true);
  assert.equal(afterAccept.enforcer_posture_exchanges?.ergo?.placed, true);
  // Wave AJ v3 (`F4` + `F5`): E-POSTURE RECORD-ONLY logs emitted for BOTH sol62 & ergo; E5 cleaned!
  assert.equal(/never override or substitute/i.test(ENFORCER_POSTURE_PROMPT), false, 'F5: E5 must drop "never override or substitute"');
  assert.ok(/equal scrutiny both sides/i.test(ENFORCER_POSTURE_PROMPT), 'F5: E5 must keep "equal scrutiny both sides"');
  const postureLogs = afterAccept.enforcer_log.filter(l => l.rule === 'E-POSTURE');
  assert.equal(postureLogs.length, 2, `F4: expected 2 E-POSTURE rows (sol62 + ergo), got ${postureLogs.length}`);
  assert.ok(postureLogs.every(l => l.cure_status === 'RECORD-ONLY'));
  assert.deepEqual(postureLogs.map(l => l.seat).sort(), ['ergo', 'sol62']);
  // Verify FAULT / REFUSE / ERROR outcomes are ALSO recorded in enforcer_log (`F4`)!
  const cpPostureFault = makeBaseCp({ includeEnforcer2: true });
  cpPostureFault.stage_cursor = 'ACCEPT_POSTURE';
  const faultTx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage.startsWith('ACCEPT_ENFORCER_POSTURE')) {
          if (req.seat === 'sol62') throw new Error('Simulated timeout');
          return { text: 'I refuse to accept this enforcer posture.', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 10, cost_usd: 0.001 };
        }
        return {
          text: Array.from({ length: 17 }, (_, i) => `Commitment ${i + 1}: accepted.`).join('\n') + '\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.',
          finish_reason: 'stop',
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
        };
      },
    },
  } as unknown as OrchestratorTransports;
  const afterFault = await stageAcceptPosture(cpPostureFault, faultTx);
  const faultPostureLogs = afterFault.enforcer_log.filter(l => l.rule === 'E-POSTURE');
  assert.equal(faultPostureLogs.length, 2, 'F4: ERROR and REFUSE posture outcomes must also log E-POSTURE rows');
  assert.ok(faultPostureLogs.some(l => l.seat === 'sol62' && l.cure_status === 'RECORD-ONLY' && /status=ERROR/.test(String(l.cure_reason || ''))));
  assert.ok(faultPostureLogs.some(l => l.seat === 'ergo' && l.cure_status === 'RECORD-ONLY' && /status=REFUSE/.test(String(l.cure_reason || ''))));

  // Cache-stable injection: messages[0] stays system, messages[1..2] hold accepted Enforcer Posture turns, messages[3] holds user task
  const injected = injectEnforcerPostureTurns(
    [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'TASK' }],
    afterAccept.enforcer_posture_exchanges?.sol62,
  );
  assert.equal(injected.length, 4);
  assert.equal(injected[0].role, 'system');
  assert.equal(injected[1].role, 'user');
  assert.ok(injected[1].content.includes('ENFORCER POSTURE FOR ACCEPTANCE'));
  assert.equal(injected[2].role, 'assistant');
  assert.ok(injected[2].content.includes(ENFORCER_POSTURE_ACCEPT_LINE));
  assert.equal(injected[3].content, 'TASK');

  // Live injection check during stageEnforcers -> BOTH sol62 (JUDGE_ENFORCER) and ergo (JUDGE_ENFORCER_OVERSIGHT) receive their accepted posture turns!
  afterAccept.panel_judgments = [
    {
      seat: 'sol',
      pool_seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-5.4',
      role: 'panel',
      raw_text:
        'D6 vs C4 (Acts 2:30): DEFENDER LINK BROKEN -- POINT: P6 -- GROUND: [L1] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L3] Romans 1:3 "seed of David" | [L4] Loins and seed name physical descent.\n' +
        'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "Acts 2:30 and Romans 1:3 break the defense link."\n' +
        'FRAMEWORK VERDICT: BROKEN',
      verdict_tag: 'BROKEN',
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: 'stop',
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      removed_reason: null,
      audit_marks: [],
    },
  ];
  const observedPostureByStage: Record<string, boolean> = {};
  const enfTx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        observedPostureByStage[`${req.stage}:${req.seat}`] =
          req.messages.length >= 4 &&
          req.messages[1].role === 'user' &&
          req.messages[1].content.includes('ENFORCER POSTURE FOR ACCEPTANCE') &&
          req.messages[2].role === 'assistant' &&
          req.messages[2].content.includes(ENFORCER_POSTURE_ACCEPT_LINE);
        const userText = String(req.messages[req.messages.length - 1]?.content || '');
        const ids = [...userText.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*([A-Z]\d+\.\d+)/g)].map(m => m[1]);
        if (req.stage === 'JUDGE_ENFORCER') {
          return {
            text: ids.map(id => `ENFORCER: ${id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_ERGO_APPROVE_WHY}`).join('\n'),
            finish_reason: 'stop',
            prompt_tokens: 1000,
            completion_tokens: 150,
            cost_usd: 0.005,
          };
        }
        return {
          text: ids.map(id => `OVERSIGHT: ${id} -- APPROVE -- ${VALID_ERGO_APPROVE_WHY}`).join('\n'),
          finish_reason: 'stop',
          prompt_tokens: 1000,
          completion_tokens: 120,
          cost_usd: 0.002,
        };
      },
    },
  } as unknown as OrchestratorTransports;
  await stageEnforcers(afterAccept, enfTx);
  assert.equal(observedPostureByStage['JUDGE_ENFORCER:sol62'], true, 'JUDGE_ENFORCER (sol62) must carry accepted Enforcer Posture in messages[1..2]');
  assert.equal(observedPostureByStage['JUDGE_ENFORCER_OVERSIGHT:ergo'], true, 'JUDGE_ENFORCER_OVERSIGHT (ergo) must carry accepted Enforcer Posture in messages[1..2]');
  // Non-blocking polish: ACCEPT_ENFORCER_POSTURE treated as one-shot stage (0 wasted Bedrock cachePoint)
  assert.equal(isOneShotStage('ACCEPT_ENFORCER_POSTURE'), true);
  assert.equal(isOneShotStage('ACCEPT_ENFORCER_POSTURE_RETURN'), true);
});

// ============================================================================
// WAJ-8 (W-AJ-8): Unified ENFORCER_FOUR_LAYER_CORE + Anti-Harmonization + JCC Retry Fix
// ============================================================================

test('WAJ-8 (W-AJ-8): ENFORCER_FOUR_LAYER_CORE, anti-harmonization, L4!=L1, and Mantra cover ALL 9 Enforcer stages & Judge prompts; JCC retry preserves 4L appendix & fires format retry', async () => {
  const L4_NOT_L1 = '[L4] does not justify [L1]. L4 field length MAX is 130 char.';
  const HOLD_TENSION = 'A tension between two texts is not harmonized; it is held';

  // 1. Verify ENFORCER_FOUR_LAYER_CORE, Wave AO D1 + Operator Item 1 [L4] rule, and ZERO revamped clauses across ALL runtime TS files!
  const BOOK_L4_TWO_LAYERS =
    'Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.';
  assert.ok(ENFORCER_FOUR_LAYER_CORE.includes(L4_NOT_L1));
  assert.ok(ENFORCER_FOUR_LAYER_CORE.includes(BOOK_L4_TWO_LAYERS));
  assert.ok(ENFORCER_FOUR_LAYER_CORE.includes('A tension between two texts is not harmonized; it is held.'));
  assert.equal(JUDGE_ENFORCER_JAGR.includes('not your posture'), false, 'Stale "not your posture" must be removed from JUDGE_ENFORCER_JAGR');
  assert.ok(JUDGE_ENFORCER_JAGR.includes('your own accepted Enforcer Posture above binds you'));

  // F6 global runtime scan: ZERO "never harmonize", ZERO "never push a judge to reconcile or soften",
  // ZERO "supported by the lower layers" across the entire runtime TS engine!
  const engineRootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const bannedF6Hits: string[] = [];
  const walkRuntime = (dir: string) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name !== 'tests') walkRuntime(full);
      } else if (ent.name.endsWith('.ts')) {
        const src = fs.readFileSync(full, 'utf8');
        if (/never\s+harmonize/i.test(src)) bannedF6Hits.push(`never harmonize: ${path.relative(engineRootDir, full)}`);
        if (/never\s+push\s+a\s+judge\s+to\s+reconcile/i.test(src)) bannedF6Hits.push(`never push a judge: ${path.relative(engineRootDir, full)}`);
        if (/supported\s+by\s+the\s+lower\s+layers/i.test(src)) bannedF6Hits.push(`supported by lower layers: ${path.relative(engineRootDir, full)}`);
      }
    }
  };
  walkRuntime(engineRootDir);
  assert.deepEqual(bannedF6Hits, [], `F6: banned revamped clauses found in runtime TS: ${JSON.stringify(bannedF6Hits)}`);

  const mdgMsgs = injectEnforcerFourLayerCoreIntoMessages(
    buildMidDebateGrantsMessages({ phase: 'R2', topic: 'Test', rounds: ROUNDS_FIXTURE }),
  );
  const closeMsgs = injectEnforcerFourLayerCoreIntoMessages(
    buildCloseEnforcerMessages({ side: 'DEFENDER', rounds: ROUNDS_FIXTURE, candidates: [] }),
  );
  const closeMsgs4 = injectEnforcerFourLayerCoreIntoMessages(
    buildCloseEnforcerMessages({ side: 'DEFENDER', rounds: ROUNDS_FIXTURE, candidates: [], layout: '4msg' }),
  );
  // DEF-WAJ-2: rendered CLOSE_ENFORCER cached prefix (BOTH 2msg messages[0] and 4msg messages[1])
  // MUST have 0 "grounded one-sentence statement" and 0 "<one sentence:" while keeping [L1]..[L4]!
  for (const [lbl, txt] of [
    ['CLOSE_ENFORCER 2msg messages[0]', closeMsgs[0].content],
    ['CLOSE_ENFORCER 4msg messages[1]', closeMsgs4[1].content],
  ] as const) {
    assert.equal(txt.includes('grounded one-sentence statement'), false, `${lbl} must NOT contain "grounded one-sentence statement"`);
    assert.equal(txt.includes('<one sentence:'), false, `${lbl} must NOT contain "<one sentence:"`);
    assert.ok(txt.includes('MANDATORY EXPLICIT ACKNOWLEDGMENT'), `${lbl} must preserve MANDATORY EXPLICIT ACKNOWLEDGMENT`);
    assert.ok(txt.includes('[L1]') && txt.includes('[L4]'), `${lbl} must require [L1]..[L4]`);
  }
  assert.ok(MID_DEBATE_GRANTS_SYS.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA));
  assert.ok(CLOSE_ENFORCER_SYS.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA));
  for (const [name, txt] of [
    ['MID_DEBATE_GRANTS runtime system', mdgMsgs[0].content],
    ['CLOSE_ENFORCER runtime system', closeMsgs[0].content],
    ['ENFORCER_FOLLOWUP_SYS', ENFORCER_FOLLOWUP_SYS],
    ['ENFORCER_FOLLOWUP_RULES', ENFORCER_FOLLOWUP_RULES],
    ['JUDGE_ENFORCER_SYS', JUDGE_ENFORCER_SYS],
    ['JUDGE_ENFORCER_USER_ROLE_REMINDER', JUDGE_ENFORCER_USER_ROLE_REMINDER],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['POSTURE_PART2', POSTURE_PART2],
    [
      'buildPanelCureUserPrompt',
      buildPanelCureUserPrompt([{ rule: 'K-SU', link: 'D6 vs C4', line: 'D6 vs C4: BROKEN', why: 'ENFORCER: test', four_layer_ok: true }]),
    ],
    [
      'buildSendBackUserPrompt',
      buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', flagged_line: 'D6 vs C4: BROKEN', reason: 'test', four_layer_ok: true }]),
    ],
    [
      'buildGateUserPrompt',
      buildGateUserPrompt([{ gid: 'G1', kind: 'K-CNT', src: 'K-CNT', why: 'test', four_layer_ok: true }], true),
    ],
  ] as const) {
    assert.ok(txt.includes(L4_NOT_L1), `${name} missing L4!=L1 law`);
    assert.ok(txt.includes(HOLD_TENSION), `${name} missing anti-harmonization clause`);
  }

  // 2. Verify ASSUME_CHECK build carries Operator Mantra, ENFORCER_FOUR_LAYER_CORE, 0 "DG-61"
  const acxBuilt = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-waj-acx' },
    resolve_seats: { enforcer: SEAT_SOL62 },
    rounds: {
      gr1: 'LINK 1: Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
      gr2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: Quote [CR1]: "Joseph was of the house of David" ASSUMES: Joseph was biological father ROWS GIVE: Luke 1:27 "of the house of David"',
      dr3: 'LINK 1: SUPPORTED -- Acts 2:30 "of the fruit of his loins, according to the flesh"',
      cr1: 'LINK 1: Acts 2:30 "of the fruit of his loins, according to the flesh"',
      cr2: 'Romans 1:3 "which was made of the seed of David according to the flesh;"',
      cr3: 'LINK 1: SUPPORTED -- Matthew 1:20 "Joseph, thou son of David"',
    },
  });
  const firstAcx = acxBuilt[0];
  assert.equal(firstAcx.acx_skip, false);
  if (!firstAcx.acx_skip) {
    const sys = firstAcx.body.messages[0].content;
    const usr = firstAcx.body.messages[1].content;
    assert.ok(sys.includes(JUDGE_ENFORCER_OPERATOR_MANTRA), 'ASSUME_CHECK system prompt must include Operator Mantra');
    assert.ok(sys.includes(ENFORCER_FOUR_LAYER_CORE), 'ASSUME_CHECK system prompt must include ENFORCER_FOUR_LAYER_CORE');
    assert.equal(usr.includes('DG-61'), false, 'ASSUME_CHECK prompt must NOT leak DG-61');
    assert.ok(usr.includes('Isaiah 28:10 method'));
    assert.ok(usr.includes(HOLD_TENSION));
  }

  // 3. Verify stageJudgeContradiction retry preserves JCC_FOUR_LAYER_APPENDIX AND fires WALL-15609 F1 format retry!
  const cpJcc = makeBaseCp({ includeEnforcer2: true });
  cpJcc.rounds = {
    ...ROUNDS_FIXTURE,
    CR1: 'LINK 1: I claim Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    CR4: 'LINK 1: I deny Matthew 1:20 means conception of the Holy Ghost.',
  };
  cpJcc.panel_judgments = [
    {
      seat: 'sol',
      pool_seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-5.4',
      role: 'panel',
      raw_text:
        'CONTRADICTION -- DEFENDER -- EARLIER (CR1, "I claim Matthew 1:20") -- LATER (CR4, "I deny Matthew 1:20 means conception of the Holy Ghost.")\nFRAMEWORK VERDICT: BROKEN',
      verdict_tag: 'BROKEN',
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: 'stop',
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      removed_reason: null,
      audit_marks: [],
    },
  ];
  const jccRetryUserSeen: Array<{ stage: string; hasAppendix: boolean; hasOneSentenceBug: boolean }> = [];
  const jccTx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage.endsWith('_RETRY')) {
          const baseUser = req.messages.find(m => m.role === 'user')?.content || '';
          const lastUser = req.messages[req.messages.length - 1]?.content || '';
          jccRetryUserSeen.push({
            stage: req.stage,
            hasAppendix: baseUser.includes('FOUR-LAYER REASONING REQUIREMENT') && baseUser.includes(HOLD_TENSION),
            hasOneSentenceBug: /grounded one-sentence statement/i.test(lastUser),
          });
          return {
            text: `CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "I claim Matthew 1:20" -- CLOSING [CR4] "I deny Matthew 1:20 means conception of the Holy Ghost." -- ${VALID_ERGO_APPROVE_WHY}`,
            finish_reason: 'stop',
            prompt_tokens: 600,
            completion_tokens: 100,
            cost_usd: 0.002,
          };
        }
        // First pass returns >130c [L4] so WALL-15609 F1 format retry triggers!
        return {
          text: `CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "I claim Matthew 1:20" -- CLOSING [CR4] "I deny Matthew 1:20 means conception of the Holy Ghost." -- ${OVER_130C_WHY}`,
          finish_reason: 'stop',
          prompt_tokens: 600,
          completion_tokens: 100,
          cost_usd: 0.002,
        };
      },
    },
  } as unknown as OrchestratorTransports;
  await stageJudgeContradiction(cpJcc, jccTx);
  assert.ok(jccRetryUserSeen.length >= 1, 'Expected JCC format retry to fire when first pass exceeds 130c');
  for (const seen of jccRetryUserSeen) {
    assert.equal(seen.hasAppendix, true, `${seen.stage} MUST preserve JCC_FOUR_LAYER_APPENDIX`);
    assert.equal(seen.hasOneSentenceBug, false, `${seen.stage} MUST NOT ask for "grounded one-sentence statement"`);
  }
});

// ============================================================================
// WAJ-9 (W-AJ-9, WALL-15628 #3): Quoted "[L4]" inside prose must NOT hijack [L4] extractor (Run 31 Sol S5 id=85820)
// ============================================================================

test('WAJ-9 (W-AJ-9 / WALL-15628 #3): Quoted "a labeled [L4] reading" in Sol S5 (85820) is ignored; real 104c [L4] passes <= 130c', () => {
  // Verbatim Run 31 Sol S5 (enforcer_log id=85816/85820) with ASCII escapes for typographic quotes/dashes
  const solS5To =
    'CHALLENGER CONCEDED LINKS: 0 \u2014 Premises 1\u20136 remain spared; Premise 3 retains exhibited inferential footing rather than a literal claim that the statute names the Holy Ghost. ' +
    '[L1] Leviticus 19:19 \u201cThou shalt not let thy cattle gender with a diverse kind\u201d ' +
    '[L2] kil\'ayim (two heterogeneities; divers seeds or kinds; mingled seed), H3610; r\u0101ba\u02bf (to squat or lie out flat; specifically in copulation; let gender; lie down), H7250. ' +
    '[L3] Deuteronomy 22:9 \u201cThou shalt not sow thy vineyard with divers seeds\u201d Genesis 1:12 \u201cherb yielding seed after his kind\u201d John 3:6 \u201cThat which is born of the flesh is flesh; and that which is born of the Spirit is spirit.\u201d Luke 1:35 \u201cthe power of the Highest shall overshadow thee\u201d ' +
    '[L4] C3 joins the kinds statutes to John\'s flesh\u2013Spirit distinction to infer an origin-and-anointing reading.';
  const solS5Why =
    'DR3 calls the retained extension \u201ca labeled [L4] reading\u201d and exhibits its statutory and birth-distinction layers, so its disputed force remains a collision question rather than missing footing.';
  const combined = `${solS5To} || ${solS5Why}`;

  assert.equal(isInlineProseL4Mention('DR3 calls the retained extension \u201ca labeled ', ' reading\u201d'), true);
  assert.equal(isInlineProseL4Mention('quoting DR3 "a labeled ', ' reading"'), true);
  assert.equal(isInlineProseL4Mention('Luke 1:35 "the power of the Highest shall overshadow thee" ', ' C3 joins'), false);
  // Wave AJ v3 (`F7`) + Wave AJ v4 (`R4`, `WALL-15645`): ALL FOUR regression cases side by side!
  // Case 1: determiner `that [L4] of ...` inside a structural `[L4]` stays intact as ONE `[L4]` (never cut at `that`)
  const r4Case1 = '[L4] Origin is named; that [L4] of the challenger rests on one row.';
  const r4Case1Parsed = parseFourLayerWhy(r4Case1);
  assert.equal(
    r4Case1Parsed.l4,
    'Origin is named; that [L4] of the challenger rests on one row.',
    `R4 Case 1 parseFourLayerWhy must keep full [L4] intact; got ${JSON.stringify(r4Case1Parsed.l4)}`,
  );
  assert.equal(r4Case1Parsed.l4Blocks?.length, 1);
  const r4Case1Spans = extractLineL4Spans(r4Case1);
  assert.equal(r4Case1Spans.length, 1, `R4 Case 1 extractLineL4Spans must return 1 intact span; got ${JSON.stringify(r4Case1Spans)}`);
  assert.equal(r4Case1Spans[0].measured, 'Origin is named; that [L4] of the challenger rests on one row.');

  // Case 2: determiner/possessive prose mention (`This [L4] is overstated.`, `Paul's [L4] rests ...`) -> 0 structural `[L4]` spans
  const r4Case2 = 'This [L4] is overstated.';
  const r4Case2Parsed = parseFourLayerWhy(r4Case2);
  assert.equal(r4Case2Parsed.l4, null, `R4 Case 2 must yield l4=null; got ${JSON.stringify(r4Case2Parsed.l4)}`);
  assert.equal(r4Case2Parsed.l4Blocks, undefined);
  assert.equal(extractLineL4Spans(r4Case2).length, 0, 'R4 Case 2 extractLineL4Spans must return 0 spans');
  const r4Case2Poss = "Paul's [L4] rests on one verse.";
  assert.equal(parseFourLayerWhy(r4Case2Poss).l4, null);
  assert.equal(extractLineL4Spans(r4Case2Poss).length, 0);

  // Case 3: structural `[L4]` after `read as` -> structural `[L4]` (37 chars)
  assert.equal(isInlineProseL4Mention('[L3] Luke 1:35 read as ', ' The Holy Ghost is named as the power.'), false);
  const r4Case3 = '[L3] Luke 1:35 read as [L4] The Holy Ghost is named as the power.';
  const r4Case3Parsed = parseFourLayerWhy(r4Case3);
  assert.equal(r4Case3Parsed.l4, 'The Holy Ghost is named as the power.');
  assert.equal(r4Case3Parsed.l4!.length, 37, `R4 Case 3 expected 37 chars, got ${r4Case3Parsed.l4!.length}`);
  const r4Case3Spans = extractLineL4Spans(r4Case3);
  assert.equal(r4Case3Spans.length, 1);
  assert.equal(r4Case3Spans[0].measured, 'The Holy Ghost is named as the power.');
  assert.equal(r4Case3Spans[0].measured.length, 37);

  // Case 4: Verbatim Run 31 Sol S5 (85816/85820) -> l4Len = 104, l4Blocks = 1 (verified immediately below)

  const parsed = parseFourLayerWhy(combined);
  assert.equal(
    parsed.l4,
    'C3 joins the kinds statutes to John\'s flesh\u2013Spirit distinction to infer an origin-and-anointing reading.',
  );
  assert.equal(parsed.l4!.length, 104, `Expected Sol S5 real [L4] to measure 104 chars, got ${parsed.l4!.length}`);
  assert.equal(parsed.l4Blocks?.length, 1, `Quoted "a labeled [L4] reading" must NOT create a second l4Block: ${JSON.stringify(parsed.l4Blocks)}`);

  const lineSpans = extractLineL4Spans(combined);
  assert.equal(lineSpans.length, 1, `extractLineL4Spans must skip quoted [L4]; got ${JSON.stringify(lineSpans)}`);
  assert.equal(lineSpans[0].measured.length, 104);

  const kjvS5 = new Map<string, string>([
    ['leviticus 19:19', 'Ye shall keep my statutes. Thou shalt not let thy cattle gender with a diverse kind: thou shalt not sow thy field with mingled seed: neither shall a garment mingled of linen and woollen come upon thee.'],
    ['deuteronomy 22:9', 'Thou shalt not sow thy vineyard with divers seeds: lest the fruit of thy seed which thou hast sown, and the fruit of thy vineyard, be defiled.'],
    ['genesis 1:12', 'And the earth brought forth grass, and herb yielding seed after his kind, and the tree yielding fruit, whose seed was in itself, after his kind: and God saw that it was good.'],
    ['john 3:6', 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.'],
    ['luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.'],
  ]);
  const roundsS5 = [
    'Leviticus 19:19 "Thou shalt not let thy cattle gender with a diverse kind" kil\'ayim H3610 raba H7250',
    'Deuteronomy 22:9 "Thou shalt not sow thy vineyard with divers seeds"',
    'Genesis 1:12 "herb yielding seed after his kind"',
    'John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
    'Luke 1:35 "the power of the Highest shall overshadow thee"',
  ].join('\n');

  const chk = checkEnforcerFourLayerSubstance(combined, 'E-PREM', roundsS5, kjvS5, {
    verdict: 'CHANGE',
    flaggedLine: 'CHALLENGER CONCEDED LINKS: 0',
  });
  assert.equal(chk.ok, true, `Sol S5 (85820) must PASS E-4L (104c <= 130c), got: ${chk.reason}`);
});

// ============================================================================
// WAJ-10 (W-AJ-10, WALL-15628 #2): close_new_verses book-name carry bug (Run 30 DR4)
// ============================================================================

test('WAJ-10 (W-AJ-10 / WALL-15628 #2): extractScopedVerseKeys & auditCloseNewVerses resolve Run 30 DR4 "Deuteronomy 22:19). bethulah is the word Isaiah did not use at 7:14" to Isaiah 7:14 with 0 Deuteronomy 7:14', () => {
  const run30Dr4Snippet =
    'Earlier laws speak of a virgin (Deuteronomy 22:19). bethulah is the word Isaiah did not use at 7:14 when naming the sign.';
  const keys = extractScopedVerseKeys(run30Dr4Snippet, 12);
  assert.ok(keys.includes('Deuteronomy 22:19'), `Expected Deuteronomy 22:19 in ${JSON.stringify(keys)}`);
  assert.ok(keys.includes('Isaiah 7:14'), `Expected Isaiah 7:14 in ${JSON.stringify(keys)}`);
  assert.equal(keys.includes('Deuteronomy 7:14'), false, `Must NOT misattribute 7:14 to Deuteronomy 7:14: ${JSON.stringify(keys)}`);

  const closeAudit = auditCloseNewVerses(run30Dr4Snippet, [
    'Prior round cited Deuteronomy 22:19 and Isaiah 7:14.',
  ]);
  assert.deepEqual(closeAudit.newRefs, [], `Prior rounds already cited Deuteronomy 22:19 & Isaiah 7:14 -> 0 newRefs expected, got ${JSON.stringify(closeAudit.newRefs)}`);

  // Negative control 1: sentence break with NO new book name MUST NOT carry Deuteronomy into 7:14
  const noBookAfterBreak = 'See (Deuteronomy 22:19). bethulah is not used at 7:14 here.';
  const keysNoBook = extractScopedVerseKeys(noBookAfterBreak, 12);
  assert.ok(keysNoBook.includes('Deuteronomy 22:19'));
  assert.equal(keysNoBook.includes('Deuteronomy 7:14'), false, `Must NOT carry Deuteronomy across "). " sentence break: ${JSON.stringify(keysNoBook)}`);

  // Control 2: same-sentence closer book name without period also binds Isaiah 7:14
  const sameSentCloser = 'Compare Deuteronomy 22:19, while Isaiah did not use bethulah at 7:14.';
  const keysSameSent = extractScopedVerseKeys(sameSentCloser, 12);
  assert.ok(keysSameSent.includes('Deuteronomy 22:19'));
  assert.ok(keysSameSent.includes('Isaiah 7:14'));
  assert.equal(keysSameSent.includes('Deuteronomy 7:14'), false);

  // Control 3: genuine same-book continuation within the same sentence STILL works
  const sameBookCont = 'Matthew 1:18 introduces Mary, and 1:20 explains the conception.';
  const keysSameBook = extractScopedVerseKeys(sameBookCont, 12);
  assert.ok(keysSameBook.includes('Matthew 1:18'));
  assert.ok(keysSameBook.includes('Matthew 1:20'));
});
