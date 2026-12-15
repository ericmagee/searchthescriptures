/**
 * Phase 43 -- Wave AK (`v0.47.0`) Full Self-Contained Verification Suite (`W-AK-1..8` + `WALL-15655 Item 3b`):
 *
 * Zero untracked `inputs/` dependencies (passes identically on a pure clean Git checkout).
 * Embeds verbatim Run 32 stored lines (`qwen4max 1464` L17 & L22, `sol 1465` L14, `chatgpt 1466` L1..125, `86071`).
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
  type EnforcerLogEntry,
  type JudgeSeatOutcome,
  type ModelSeatConfig,
  type VerseRow,
} from '../core/contracts.ts';
import { extractLineL4Spans, L4_MAX_CHARS } from '../core/cure.ts';
import { isInlineProseL4Mention } from '../core/enforcer_parse.ts';
import { runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  enforceCommitment15Keystone,
  runCureEvaluate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import { buildEnforcerSystemPrefix } from '../prompts/panel_prompts.ts';
import {
  groundSendBackCandidatesWithEnforcer,
  isDeterministicLengthCureRule,
  isDeterministicTallyRule,
  runErgoOversightGate,
  stagePanelCuring,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';
import { dedupeEnforcerLogRows } from '../orchestrator/stages_persist.ts';
import { stagePrePanelEnforcers } from '../orchestrator/stages_rounds.ts';
import type { LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dir, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

const ROUNDS_R32_SAMPLE: Record<string, string> = {
  CR1:
    'DECLARED CHAIN\n' +
    '1. D1: Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost." and Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."\n' +
    '2. D2: Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."\n' +
    '3. D3: Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee"\n' +
    '4. D4: Luke 3:23 "being (as was supposed) the son of Joseph, which was [the son] of Heli,"\n' +
    '5. D5: Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"\n' +
    '6. D6: Romans 1:3 "which was made of the seed of David according to the flesh;" and Galatians 4:4 "God sent forth his Son, made of a woman, made under the law,"',
  DR1:
    '1. C1: Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"\n' +
    '2. C2: Romans 1:3 "which was made of the seed of David according to the flesh;" and Luke 2:4 "because he was of the house and lineage of David:"',
  CR2:
    'Galatians 4:29 "But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now." and Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"',
  DR2:
    '## UNSUPPORTED-L4 PREMISES\n' +
    '1. LINK 1: The defender\'s claim "The Holy Ghost is the stated source of the conception."\n' +
    '2. LINK 2: The defender\'s claim "Matthew 1:25 extends that state to the delivery."\n' +
    '3. LINK 3: The defender\'s claim "The answer to Luke 1:34 is a divine act in place of a man\'s."\n' +
    '4. LINK 4: The defender\'s claim "Royal descent can pass by legal adoption into the household."\n' +
    '5. LINK 5: The defender\'s claim "The Lord himself gives the virgin\'s conception as a sign."\n' +
    '6. LINK 6: The defender\'s claim "Luke\'s line is therefore the line of Mary\'s house, and Joseph\'s place in it is by marriage."\n' +
    'PREMISE COUNT: 6',
  CR3:
    'LINK 4: NARROWED TO house claim; I drop adoption.\n' +
    'LINK 6: I drop the claim that Luke 3:23\'s line through Heli is Mary\'s house.',
  DR3:
    'LINK 1: SUPPORTED -- [L1] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L2] gennao (G1080, to procreate) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  CR4: 'I keep D1, D3, D5, and D6.',
  DR4: 'Closing statement on Romans 1:3 and Acts 2:30.',
};

const KJV_R32_ROWS: VerseRow[] = [
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 24, text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:' },
  { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
  { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.' },
  { book: 'Luke', chapter: 2, verse: 4, text: 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)' },
  { book: 'Luke', chapter: 3, verse: 23, text: 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was [the son] of Heli,' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
  { book: 'Galatians', chapter: 4, verse: 4, text: 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,' },
  { book: 'Galatians', chapter: 4, verse: 29, text: 'But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now.' },
  { book: 'Isaiah', chapter: 7, verse: 14, text: 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.' },
];

const KJV_R32_MAP = new Map<string, string>(
  KJV_R32_ROWS.map(r => [`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`, r.text]),
);

const VALID_4L_WHY =
  '[L1] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
  '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" | ' +
  '[L4] Romans 1:3 and Acts 2:30 bind fleshly Davidic descent directly to the throne oath.';

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return { seat, fam, api_model, max_tokens: 16000 };
}

function makeMockDb(): OrchestratorTransports['db'] {
  return {
    readKjvVerses: async refs =>
      refs
        .map(r => {
          const text = KJV_R32_MAP.get(`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`);
          return text ? { book: r.book, chapter: r.chapter, verse: r.verse, text } : null;
        })
        .filter((x): x is VerseRow => x !== null),
  } as unknown as OrchestratorTransports['db'];
}

function makeBaseCp(): DebateCheckpoint {
  return {
    run_token: 'ODV1-wave-ak-test',
    stage_cursor: 'PANEL_CURING',
    request: {
      topic: 'Did Jesus have a biological human father?',
      defender: 'claude',
      challenger: 'claude',
    },
    flags: {
      regrade: false,
      regrade_dry: false,
      enable_qr: false,
      lazy_accept: false,
      cure_trial_resend: false,
      assume_enforce: false,
      close_enforcer_llm: true,
      enableFactualAppeal: false,
      reread_enabled: true,
    },
    model_catalog: [],
    seats: {
      defender: makeSeat('claude', 'anthropic', 'claude-sonnet-5-5'),
      challenger: makeSeat('claude', 'anthropic', 'claude-sonnet-5-5'),
      judges: [
        makeSeat('qwen4max', 'qwen', 'qwen/qwen-4-max'),
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      reserve: null,
      alternates: [],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'bedrock', 'amazon.ergo-1.0'),
      synthesis: makeSeat('sol', 'openai', 'gpt-6.1-sol'),
    },
    rounds: { ...ROUNDS_R32_SAMPLE },
    verse_sheets: { r32: KJV_R32_ROWS },
    synthesis: '',
    panel_prompts: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    enforcer_seats_used: [],
    posture_accepted: {},
    posture_exchanges: {},
    enforcer_posture_exchanges: {},
  } as unknown as DebateCheckpoint;
}

// ============================================================================
// WAK-0: Version bump, Plain csys lock, hygiene, and global F6 zero-hit check
// ============================================================================

test('WAK-0: SERVICE_VERSION >= 0.47.0, Plain csys locked (9419 B / 4ca698a297489964), hygiene clean, and F6 banned hits = 0', () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || (maj === 0 && min >= 47), `expected SERVICE_VERSION >= 0.47.0, got ${SERVICE_VERSION}`);
  const prompts = buildInitSystemPrompts({ topic: 'Test topic', defenderIsOracle: false, challengerIsOracle: false });
  const csys = prompts.csys;
  assert.equal(Buffer.byteLength(csys, 'utf8'), 9419);
  assert.equal(crypto.createHash('sha256').update(csys, 'utf8').digest('hex').slice(0, 16), '4ca698a297489964');

  const selfSrc = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(selfSrc.includes('\r\n'), false, 'phase43_wave_ak.test.ts must be LF-only');
  assert.equal(/[\u2014\u2013]/.test(selfSrc), false, 'phase43_wave_ak.test.ts must have 0 raw em/en dashes');

  const banned = [
    /never harmonize/i,
    /never push a judge to reconcile/i,
    /supported by the lower layers/i,
    /never override or substitute/i,
    /MECHANICAL FORMAT ONLY/i,
  ];
  for (const d of ['core', 'handlers', 'orchestrator', 'prompts', 'schemas']) {
    for (const f of fs.readdirSync(path.join(ENGINE_ROOT, d))) {
      if (!f.endsWith('.ts')) continue;
      const txt = fs.readFileSync(path.join(ENGINE_ROOT, d, f), 'utf8');
      for (const rx of banned) {
        assert.equal(rx.test(txt), false, `Banned F6/F5/F3 pattern ${rx} found in ${d}/${f}`);
      }
    }
  }
});

// ============================================================================
// WAK-1 (W-AK-1 / BUG-R32-1a, 1b, 1c): K-L4LEN bypass + [L4] parser fixes
// ============================================================================

test('WAK-1 (BUG-R32-1a/1b/1c): qwen4max 1464 L17 trailing [L4]. & L22 ([L4] footing) yield 0 spans; sol 1465 L14 158c K-L4LEN bypasses sol62/ergo directly to judge & validates cured reply dynamically', async () => {
  // 1b + Wave AK v2 (`WALL-15667 R1`): Verbatim Run 32 qwen4max 1464 L17 trailing `[L4].`
  // MUST measure ONLY the short preceding clause before `[L4].` (<= 130c -> 0 K-L4LEN FP),
  // NEVER the 462 chars after `[L4].`, while a >130c trailing-tagged clause ending in `... [L4].`
  // MUST be measured at >= 131c and caught by `K-L4LEN`!
  const qwen1464L17 =
    'HELD -- the defender\'s chain survives: [L1] Matthew 1:18 "she was found with child of the Holy Ghost" with [L2] ek (G1537, origin) and [L3] Matthew 1:20, Luke 1:34-35 and Matthew 1:25 state a conception whose source is God and a knowing withheld to the birth [L4]. The challenger\'s knowing within the espousal is footed as a reading but cannot take that source clause, so C2 fails at P1 while no defender link is refuted.';
  const qwenL17Spans = extractLineL4Spans(qwen1464L17);
  assert.equal(qwenL17Spans.length, 1, `R1: trailing [L4]. must measure preceding clause; got ${JSON.stringify(qwenL17Spans)}`);
  assert.equal(qwenL17Spans[0].measured.length <= L4_MAX_CHARS, true, `R1: qwen4max L17 clause before [L4]. must be <= 130c, got ${qwenL17Spans[0].measured.length}`);
  assert.equal(qwenL17Spans[0].measured.includes('challenger'), false, 'R1: must NOT capture sentences after trailing [L4].');
  assert.equal(runDeterministicCureAudit(qwen1464L17, { rounds: ROUNDS_R32_SAMPLE }).items.filter(it => it.rule === 'K-L4LEN').length, 0);

  // R1 adversarial test 1: 180+ char single-sentence inference ending in `... [L4].` MUST be caught by K-L4LEN!
  const longTrailingL4 =
    '[L1] Matthew 1:18 "she was found with child of the Holy Ghost" | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | ' +
    'This extended inference chains multiple premises across the entire chapter and adds a long doctrinal explanation about why neither side can resolve the birth timing without extra testimony [L4].';
  const longTrailSpans = extractLineL4Spans(longTrailingL4);
  assert.equal(longTrailSpans.length, 1);
  assert.ok(longTrailSpans[0].measured.length >= 180, `R1 adversarial: expected >= 180c before [L4]., got ${longTrailSpans[0].measured.length}`);
  assert.equal(runDeterministicCureAudit(longTrailingL4, { rounds: ROUNDS_R32_SAMPLE }).items.filter(it => it.rule === 'K-L4LEN').length, 1, 'R1 adversarial: >130c trailing [L4]. MUST trigger K-L4LEN');

  // R1 adversarial test 2 (`WALL-15670`): 2-sentence step (~201c) ending in `... [L4].` MUST measure BOTH
  // sentences together back to `|` (NOT stop at `. `) and trigger K-L4LEN!
  const multiSentTrailingL4 =
    '[L1] Matthew 1:18 "she was found with child of the Holy Ghost" | ' +
    'First sentence states one disputed claim across eighty-five characters in the record. ' +
    'Second sentence adds another one hundred fifteen characters of extended explanation right before the marker [L4].';
  const multiTrailSpans = extractLineL4Spans(multiSentTrailingL4);
  assert.equal(multiTrailSpans.length, 1);
  assert.ok(
    multiTrailSpans[0].measured.length >= 190 && multiTrailSpans[0].measured.includes('First sentence'),
    `WALL-15670 multi-sentence trailing [L4]. must measure BOTH sentences (>=190c); got ${multiTrailSpans[0].measured.length}: ${multiTrailSpans[0].measured}`,
  );
  assert.equal(
    runDeterministicCureAudit(multiSentTrailingL4, { rounds: ROUNDS_R32_SAMPLE }).items.filter(it => it.rule === 'K-L4LEN').length,
    1,
    'WALL-15670: 2-sentence >130c trailing [L4]. MUST trigger K-L4LEN',
  );

  // R1 negative control: bare layer lists `[L1]+[L2]+[L3]+[L4].` and `This [L4].` stay 0 spans
  assert.deepEqual(extractLineL4Spans('across all four layers ([L1]+[L2]+[L3]+[L4]).'), []);
  assert.deepEqual(extractLineL4Spans('This [L4].'), []);

  // 1c + R2 preservation: `([L4] footing ...)` stays 0 FP, while real `| [L4] Links ...` / `| [L4] Ground ...` stay measured!
  const qwen1464L22 =
    'CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED ([L4] footing borrowed from contested Links 6) -- step quoted: "The tribe is carried by Link 6 (Romans 1:3 with Galatians 4:4)." [CR3]; the challenger has not granted that the woman carries David\'s seed.';
  assert.equal(isInlineProseL4Mention('Premise 4: UNEXHIBITED (', ' footing borrowed from contested Links 6)'), true);
  assert.deepEqual(extractLineL4Spans(qwen1464L22), [], 'W-AK-1c: `([L4] footing ...)` must yield 0 spans');

  const realPipeLinksL4 =
    '[L1] Romans 1:3 "seed of David" | [L4] Links across the entire declared chain remain unproved when the stated premises omit every required witness and borrow contested steps from later links in the debate record.';
  const realPipeGroundL4 =
    '[L1] Romans 1:3 "seed of David" | [L4] Ground for the declared chain fails when every supporting witness in the debate record points strictly to Davidic bodily descent through Joseph and offers zero maternal pedigree.';
  assert.ok(extractLineL4Spans(realPipeLinksL4)[0].measured.length > L4_MAX_CHARS, 'R2: real `| [L4] Links ...` must still be measured > 130c');
  assert.ok(extractLineL4Spans(realPipeGroundL4)[0].measured.length > L4_MAX_CHARS, 'R2: real `| [L4] Ground ...` must still be measured > 130c');

  // 1a: Verbatim Run 32 sol 1465 L14 (`158c > 130c` genuine violation) -> LIVE K-L4LEN -> bypasses sol62/ergo!
  const sol1465L14 =
    'PARTIAL -- [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." and [L3] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee" support the reading. [L4] The defender nevertheless reduces its originally declared D4 to a house claim, surrendering that link\'s independent claim about Joseph not being the begetter.';
  const spansSol = extractLineL4Spans(sol1465L14);
  assert.equal(spansSol.length, 1);
  assert.equal(spansSol[0].measured.length, 158);
  assert.ok(spansSol[0].measured.length > L4_MAX_CHARS);
  assert.equal(isDeterministicLengthCureRule('K-L4LEN'), true);
  assert.equal(isDeterministicLengthCureRule('K-SU'), false);

  const audit = runDeterministicCureAudit(sol1465L14, { rounds: ROUNDS_R32_SAMPLE });
  const kL4 = audit.items.find(it => it.rule === 'K-L4LEN');
  assert.ok(kL4, 'Expected LIVE K-L4LEN item for 158c sol 1465 L14');
  assert.equal((kL4 as { four_layer_ok?: boolean }).four_layer_ok, undefined, 'F3: K-L4LEN must NOT hardcode four_layer_ok=true at audit time');

  // End-to-end stagePanelCuring: 0 sol62 / 0 ergo calls; judge gets K-L4LEN directly & cures <= 130c with >=2 layers
  const cp = makeBaseCp();
  cp.panel_judgments = [
    {
      seat: 'sol',
      pool_seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      role: 'panel',
      raw_text: sol1465L14,
      verdict_tag: 'PARTIAL',
      framework_verdict: 'PARTIAL',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 1,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: 'stop',
      drv_items: [kL4],
      drv_uncured: 1,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      removed_reason: null,
      audit_marks: [],
    },
  ];
  const seenStages: string[] = [];
  const cureTx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        seenStages.push(`${req.stage}:${req.seat}`);
        if (req.stage === 'PANEL_CURING') {
          return {
            text:
              'K-L4LEN ([L4] line #1): CURED -- [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee" | [L4] The defender narrows D4 to a house claim and drops Joseph not being the begetter.',
            finish_reason: 'stop',
            prompt_tokens: 400,
            completion_tokens: 80,
            cost_usd: 0.002,
          };
        }
        throw new Error(`K-L4LEN must NOT invoke sol62/ergo; unexpected call: ${req.stage}:${req.seat}`);
      },
    },
  } as unknown as OrchestratorTransports;
  const afterCure = await stagePanelCuring(cp, cureTx);
  assert.deepEqual(seenStages, ['PANEL_CURING:sol'], `Expected ONLY direct PANEL_CURING:sol; got ${JSON.stringify(seenStages)}`);
  assert.equal(afterCure.panel_judgments[0].drv_uncured, 0);
  assert.equal(extractLineL4Spans(afterCure.panel_judgments[0].raw_text)[0].measured.length <= L4_MAX_CHARS, true);

  // F3 negative control: cured reply dropping [L1]-[L3] (<2 lower layers) stays UNCURED via dynamic E-4L check!
  const bareLongLine = 'PARTIAL -- [L4] ' + 'The defender drops one limb and keeps another without citing two verses '.repeat(3);
  const negAudit = runDeterministicCureAudit(bareLongLine, { rounds: ROUNDS_R32_SAMPLE });
  const negKL4 = negAudit.items.find(it => it.rule === 'K-L4LEN')!;
  const negEval = runCureEvaluate(
    { ...cp.panel_judgments[0], raw_text: bareLongLine, drv_items: [negKL4], drv_uncured: 1 },
    'K-L4LEN ([L4] line #1): CURED -- [L4] Short bare claim with zero lower layers.',
    cp.flags,
    ROUNDS_R32_SAMPLE,
    { kjvMap: KJV_R32_MAP },
  );
  assert.equal(negEval.outcome.drv_uncured, 1, 'F3 negative control: K-L4LEN reply without >=2 lower layers must stay UNCURED');
  assert.equal(negEval.outcome.drv_items[0].status, 'UNCURED');
});

// ============================================================================
// WAK-2 (W-AK-2 / BUG-R32-2): SYNTHESIS_ENFORCER uses buildEnforcerSystemPrefix + judge_enforcer cache key
// ============================================================================

test('WAK-2 (BUG-R32-2): SYNTHESIS_ENFORCER uses buildEnforcerSystemPrefix(cp.rounds) and shared judge_enforcer warm-cache key', async () => {
  const cp = makeBaseCp();
  cp.stage_cursor = 'PRE_PANEL_ENFORCERS';
  cp.synthesis =
    'The Defender dropped the claim that Luke 3:23\'s line through Heli is Mary\'s house; the Challenger argues that no quoted row establishes a maternal line.';
  let capturedSynReq: LlmCallRequest | null = null;
  const tx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage === 'SYNTHESIS_ENFORCER') {
          capturedSynReq = req;
          return {
            text: `ENFORCER: Y1.1 -- AGREE -- RIGHT: TRUE -- ${VALID_4L_WHY}`,
            finish_reason: 'stop',
            prompt_tokens: 1200,
            completion_tokens: 60,
            cost_usd: 0.002,
          };
        }
        return { text: 'NONE', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 10, cost_usd: 0.0001 };
      },
    },
  } as unknown as OrchestratorTransports;

  await stagePrePanelEnforcers(cp, tx);
  assert.ok(capturedSynReq, 'Expected SYNTHESIS_ENFORCER LLM call');
  const req = capturedSynReq as LlmCallRequest;
  assert.equal(req.cache_key, `${cp.run_token}:judge_enforcer:sol62`);
  assert.equal(req.conv_id, `${cp.run_token}:judge_enforcer:sol62`);
  assert.equal(req.messages[0].content, buildEnforcerSystemPrefix(cp.rounds));
  assert.ok(req.messages[0].content.includes('DEBATE ROUNDS (cached full record for every item below):'));
  assert.ok(req.messages[0].content.includes('being (as was supposed) the son of Joseph'));
});

// ============================================================================
// WAK-3 (W-AK-3 / BUG-R32-3): [L2] N/A sentinels accepted ONLY when wordAtIssue === false
// ============================================================================

test('WAK-3 (BUG-R32-3): [L2] N/A sentinels pass when wordAtIssue=false, but fail when wordAtIssue=true or bogus lexical term supplied', () => {
  const roundsText = Object.values(ROUNDS_R32_SAMPLE).join('\n\n');
  for (const sentinel of [
    'No lexical point at issue',
    'none',
    'n/a',
    'not at issue',
    'no Greek/Hebrew word at issue',
    'no Hebrew/Greek word at issue',
  ]) {
    const why =
      `[L1] Romans 1:3 "which was made of the seed of David according to the flesh;" | ` +
      `[L2] ${sentinel} | ` +
      `[L3] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" | ` +
      `[L4] Romans 1:3 and Acts 2:30 state Davidic fleshly descent directly.`;
    const res = checkEnforcerFourLayerSubstance(why, 'E-ASSUME', roundsText, KJV_R32_MAP, {
      verdict: 'AGREE',
      flaggedLine: 'Defender claims Davidic descent without naming a lexical term.',
    });
    assert.equal(res.ok, true, `Expected sentinel "[L2] ${sentinel}" to PASS when wordAtIssue=false; got: ${res.reason}`);
  }

  // Negative control 1: wordAtIssue === true (Greek/Strong's pressed) -> N/A sentinel MUST FAIL!
  const whyWordPressed =
    '[L1] Galatians 4:29 "But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now." | ' +
    '[L2] No lexical point at issue | ' +
    '[L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
    '[L4] Galatians 4:29 and Romans 1:3 state distinct flesh-and-Spirit claims.';
  const negPressed = checkEnforcerFourLayerSubstance(whyWordPressed, 'E-COL', roundsText, KJV_R32_MAP, {
    verdict: 'DISAGREE',
    flaggedLine: 'D1 vs C2: Greek gennao (G1080) determines biological begetting.',
  });
  assert.equal(negPressed.ok, false, 'W-AK-3 negative control 1: N/A sentinel must FAIL when wordAtIssue=true');

  // Negative control 2: bogus lexical term when wordAtIssue === false -> MUST STILL FAIL!
  const whyBogusL2 =
    '[L1] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
    '[L2] bogusword (G99999) | ' +
    '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" | ' +
    '[L4] Romans 1:3 and Acts 2:30 state Davidic fleshly descent directly.';
  const negBogus = checkEnforcerFourLayerSubstance(whyBogusL2, 'E-ASSUME', roundsText, KJV_R32_MAP, {
    verdict: 'AGREE',
    flaggedLine: 'Defender claims Davidic descent without naming a lexical term.',
  });
  assert.equal(negBogus.ok, false, 'W-AK-3 negative control 2: bogus [L2] G99999 must STILL FAIL');
});

// ============================================================================
// WAK-4 (W-AK-4 / BUG-R32-4 + WALL-15655 Item 3b): Tally/arithmetic bypasses Ergo Oversight + tighter APPROVE prompt
// ============================================================================

test('WAK-4 (BUG-R32-4 + WALL-15655 Item 3b + WALL-15667 R3): pure arithmetic K-G7/E-RECHK bypasses Ergo Oversight, while substantive concession E-RECHK (even with c=) & K-SU STILL route to Ergo with tightened APPROVE prompt', async () => {
  assert.equal(isDeterministicTallyRule('K-G6'), true);
  assert.equal(isDeterministicTallyRule('K-G7'), true);
  assert.equal(isDeterministicTallyRule('K-G8'), true);
  assert.equal(isDeterministicTallyRule('K-CNT'), true);
  assert.equal(isDeterministicTallyRule('E-TALLY'), true);
  assert.equal(
    isDeterministicTallyRule('E-RECHK', 'K-RECHK (K-G7) newly introduced by send-back change: DEFENSE STANDING c=4 vs CONCEDED LINKS: 3 (count mismatch)'),
    true,
  );
  // WALL-15667 R3: substantive E-RECHK concession-eligibility override mentioning `c=` (like G3 86389) MUST NOT bypass Ergo!
  assert.equal(
    isDeterministicTallyRule(
      'E-RECHK',
      'DEFENSE STANDING: COLLAPSED -- L=6 c=4 -- Four listed premises are conceded, narrowed beyond their load-bearing claim, or unexhibited under the witness rule.',
    ),
    false,
    'R3: substantive E-RECHK concession-eligibility override mentioning c=4 must NOT bypass Ergo Oversight',
  );
  assert.equal(
    isDeterministicTallyRule('E-RECHK', 'K-RECHK (K-N) newly introduced: Premise 4 narrowing drops load-bearing limb (c=2)'),
    false,
    'R3: substantive E-RECHK K-N override must NOT bypass Ergo Oversight',
  );
  assert.equal(isDeterministicTallyRule('K-SU'), false);
  assert.equal(isDeterministicTallyRule('E-COL'), false);

  const cp = makeBaseCp();
  const ovSeenIds: string[] = [];
  let ovPromptText = '';
  const tx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage === 'PANEL_GATE_GROUND') {
          return {
            text:
              `ENFORCER: S1.1 -- DISAGREE -- RIGHT: PROP-DEPENDENT -- ${VALID_4L_WHY}\n` +
              `ENFORCER: S2.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- ${VALID_4L_WHY}\n` +
              `ENFORCER: S3.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_4L_WHY}`,
            finish_reason: 'stop',
            prompt_tokens: 500,
            completion_tokens: 120,
            cost_usd: 0.002,
          };
        }
        if (req.stage === 'PANEL_GATE_GROUND_OVERSIGHT') {
          ovPromptText = req.messages.map(m => m.content).join('\n');
          if (ovPromptText.includes('RULE K-G7')) ovSeenIds.push('G_ARITH');
          if (ovPromptText.includes('narrowed beyond their load-bearing claim')) ovSeenIds.push('G3_SUBSTANTIVE');
          if (ovPromptText.includes('K-SU')) ovSeenIds.push('G4_KSU');
          const ids = [...new Set([...ovPromptText.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
          return {
            text: ids.map(id => `OVERSIGHT: ${id} -- APPROVE -- ${VALID_4L_WHY}`).join('\n'),
            finish_reason: 'stop',
            prompt_tokens: 500,
            completion_tokens: 90,
            cost_usd: 0.001,
          };
        }
        throw new Error(`Unexpected stage in WAK-4: ${req.stage}`);
      },
    },
  } as unknown as OrchestratorTransports;

  const grd = await groundSendBackCandidatesWithEnforcer(
    cp,
    [
      {
        id: 'G_ARITH',
        seat: 'chatgpt',
        rule: 'E-RECHK',
        flagged_line: 'DEFENSE STANDING: COLLAPSED -- L=6 c=4',
        detector_note: 'RULE K-G7: DEFENSE STANDING COLLAPSED c=4 disagrees with CONCEDED LINKS: 3 (count mismatch)',
      },
      {
        id: 'G3_SUBSTANTIVE',
        seat: 'chatgpt',
        rule: 'E-RECHK',
        flagged_line: 'DEFENSE STANDING: COLLAPSED -- L=6 c=4 -- Four listed premises are conceded, narrowed beyond their load-bearing claim, or unexhibited under the witness rule.',
        detector_note: 'Disputed concession eligibility: Four listed premises are conceded, narrowed beyond their load-bearing claim (c=4)',
      },
      {
        id: 'G4_KSU',
        seat: 'chatgpt',
        rule: 'K-SU',
        flagged_line: 'WHICH HOLDS: DEFENDER',
        detector_note: 'Substantive K-SU check',
      },
    ],
    tx,
    'panel',
    'PANEL_GATE_GROUND',
  );
  assert.equal(grd.groundedById.has('G_ARITH'), true, 'W-AK-4: pure arithmetic E-RECHK count mismatch stays grounded without Ergo veto');
  assert.equal(grd.groundedById.has('G3_SUBSTANTIVE'), true, 'R3: substantive concession E-RECHK approved by Ergo stays grounded');
  assert.equal(grd.groundedById.has('G4_KSU'), true, 'Substantive K-SU approved by Ergo stays grounded');
  assert.deepEqual(
    ovSeenIds,
    ['G3_SUBSTANTIVE', 'G4_KSU'],
    'R3: substantive concession E-RECHK (G3) AND K-SU reach Ergo Oversight, while pure arithmetic K-G7 E-RECHK bypasses',
  );

  // WALL-15655 Item 3b + Wave AM Stage 2 (#16): first oversight prompt includes unified barred list + APPROVE ban
  assert.ok(
    ovPromptText.includes('Barred [L4] restatement phrases (code-checked):') &&
      ovPromptText.includes('On OVERSIGHT APPROVE, [L4] also may not use'),
    'WALL-15655 Item 3b / #16: OVERSIGHT APPROVE first prompt must carry unified barred phrase list',
  );
  assert.equal(ovPromptText.includes('one crisp verification sentence'), false);
});

// ============================================================================
// WAK-5 (W-AK-5 / BUG-R32-5): Batched PANEL_CURING_GROUND across all 3 seated judges
// ============================================================================

test('WAK-5 (BUG-R32-5): stagePanelCuring batches PANEL_CURING_GROUND across all 3 judges into 1 sol62 + 1 ergo call before parallel judge cures', async () => {
  const cp = makeBaseCp();
  const mkOutcome = (seat: string, api_model: string, fam: ModelSeatConfig['fam']): JudgeSeatOutcome => ({
    seat,
    pool_seat: seat,
    fam,
    api_model,
    role: 'panel',
    raw_text: 'D6 vs C2 (Romans 1:3): UNDERDETERMINED -- POINT: P5\nWHICH HOLDS: DEFENDER\nRESULT: UNDERDETERMINED',
    verdict_tag: 'HELD',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: null,
    finish_reason: 'stop',
    drv_items: [
      {
        rule: 'K-SU',
        link: 'WHICH HOLDS',
        line: 'WHICH HOLDS: DEFENDER',
        why: 'Substantive K-SU review',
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
  });
  cp.panel_judgments = [
    mkOutcome('qwen4max', 'qwen/qwen-4-max', 'qwen'),
    mkOutcome('sol', 'gpt-6.1-sol', 'openai'),
    mkOutcome('chatgpt', 'gpt-6.1-terra', 'openai'),
  ];

  const callStages: string[] = [];
  const tx = {
    db: makeMockDb(),
    llm: {
      call: async (req: LlmCallRequest) => {
        callStages.push(`${req.stage}:${req.seat}`);
        const u = req.messages.map(m => String(m.content || '')).join('\n');
        if (req.stage === 'PANEL_CURING_GROUND') {
          const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(S\d+\.\d+)/g)].map(m => m[1]))];
          assert.equal(ids.length, 3, `Expected all 3 seats batched into 1 PANEL_CURING_GROUND call; got ${ids.length}`);
          return {
            text: ids.map(id => `ENFORCER: ${id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${VALID_4L_WHY}`).join('\n'),
            finish_reason: 'stop',
            prompt_tokens: 900,
            completion_tokens: 150,
            cost_usd: 0.004,
          };
        }
        if (req.stage === 'PANEL_CURING_GROUND_OVERSIGHT') {
          const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
          assert.equal(ids.length, 3, `Expected all 3 seats batched into 1 PANEL_CURING_GROUND_OVERSIGHT call; got ${ids.length}`);
          return {
            text: ids.map(id => `OVERSIGHT: ${id} -- APPROVE -- ${VALID_4L_WHY}`).join('\n'),
            finish_reason: 'stop',
            prompt_tokens: 900,
            completion_tokens: 120,
            cost_usd: 0.002,
          };
        }
        if (req.stage === 'PANEL_CURING') {
          return {
            text: `RETRACTED: WHICH HOLDS: DEFENDER -- ${VALID_4L_WHY}`,
            finish_reason: 'stop',
            prompt_tokens: 500,
            completion_tokens: 70,
            cost_usd: 0.002,
          };
        }
        throw new Error(`Unexpected stage in WAK-5: ${req.stage}:${req.seat}`);
      },
    },
  } as unknown as OrchestratorTransports;

  const after = await stagePanelCuring(cp, tx);
  assert.equal(callStages.filter(s => s.startsWith('PANEL_CURING_GROUND:')).length, 1, 'Expected exactly 1 batched sol62 ground call');
  assert.equal(callStages.filter(s => s.startsWith('PANEL_CURING_GROUND_OVERSIGHT:')).length, 1, 'Expected exactly 1 batched ergo oversight call');
  assert.equal(callStages.filter(s => s.startsWith('PANEL_CURING:')).length, 3, 'Expected 3 judge cure calls');
  assert.equal(after.panel_judgments.every(j => j.drv_uncured === 0), true);
});

// ============================================================================
// WAK-6 (W-AK-6 / WALL-15646 / WALL-15649 Item 8): Clean-checkout verifier SKIPPED logic
// ============================================================================

test('WAK-6 (WALL-15646 Item 8): tools/verify_ts_engine.mjs tracks missing local inputs/run_* fixtures as SKIPPED separately from PASS', () => {
  const verSrc = fs.readFileSync(path.join(REPO_ROOT, 'tools', 'verify_ts_engine.mjs'), 'utf8');
  assert.ok(verSrc.includes('function detectMissingLocalFixture('), 'verify_ts_engine.mjs must define detectMissingLocalFixture');
  assert.ok(verSrc.includes('SKIPPED (missing local fixture'), 'verify_ts_engine.mjs must label skipped suites explicitly');
  assert.ok(verSrc.includes('passed: passedOnly.length'), 'SKIPPED suites must NEVER inflate passed count');
  assert.ok(verSrc.includes('skipped: skipped.length'), 'verify_ts_engine.mjs must report skipped count separately');
});

// ============================================================================
// WAK-7 (W-AK-7 / B5 + B7): RESULT superseded label re-sync & retry log dedupe isolation
// ============================================================================

test('WAK-7 (B5 + B7): RESULT superseded label updates without double-stamping, and dedupeEnforcerLogRows preserves retry rows & omits item null', () => {
  // B5: re-syncing an already-superseded RESULT line moving back to original strips no-op superseded tag
  const baseWithSuperseded = [
    'WHICH HOLDS: DEFENDER',
    'RESULT: UNDERDETERMINED [superseded original DEFENDER WINS after send-back recompute (pkgRCD)] -- old reason.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- intact.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED.',
    'D6 vs C2 (Romans 1:3): CHALLENGER LINK BROKEN -- POINT: P5',
  ].join('\n');
  const resSync = syncPostSendBackJudgmentLines(baseWithSuperseded, {
    movedLinks: ['D6'],
    syncStandingAndResult: true,
    rounds: ROUNDS_R32_SAMPLE,
  });
  const resLine = resSync.text.split('\n').find(l => l.startsWith('RESULT:')) || '';
  assert.ok(resLine.startsWith('RESULT: DEFENDER WINS -- '), `B5: moving back to original DEFENDER WINS must strip no-op superseded tag; got: ${resLine}`);
  assert.equal(resLine.includes('superseded original'), false);

  // B7: retry rows keep verbatim >=2000c prompt_sent/full_reply; null item omits `, item null`
  const longText = 'X'.repeat(2400);
  const rows: EnforcerLogEntry[] = [
    {
      run_token: 'ODV1-b7',
      seat: 'sol',
      seat_role: 'panel',
      kind: 'send_back',
      rule: 'E-SENDBACK',
      item: null as unknown as string,
      prompt_sent: longText,
      full_reply: longText,
      cure_status: 'CURED',
      cure_reason: 'initial',
      at: '2026-12-14T00:00:00Z',
    },
    {
      run_token: 'ODV1-b7',
      seat: 'sol',
      seat_role: 'panel',
      kind: 'send_back',
      rule: 'E-SENDBACK',
      item: 'S1',
      prompt_sent: longText,
      full_reply: longText,
      cure_status: 'CURED',
      cure_reason: 'dup',
      at: '2026-12-14T00:00:01Z',
    },
    {
      run_token: 'ODV1-b7',
      seat: 'sol',
      seat_role: 'panel',
      kind: 'send_back',
      rule: 'E-SENDBACK-RETRY',
      item: 'S1',
      prompt_sent: longText,
      full_reply: longText,
      cure_status: 'RECORD-ONLY',
      cure_reason: 'retry',
      at: '2026-12-14T00:00:02Z',
    },
  ];
  const deduped = dedupeEnforcerLogRows(rows);
  assert.equal(String(deduped[1].prompt_sent).includes('item null'), false, 'B7: dedupe pointer must omit `, item null`');
  assert.equal(deduped[2].prompt_sent, longText, 'B7: E-SENDBACK-RETRY must preserve verbatim prompt_sent');
  assert.equal(deduped[2].full_reply, longText, 'B7: E-SENDBACK-RETRY must preserve verbatim full_reply');
});

// ============================================================================
// WAK-8 (W-AK-8): Run 32 GPT-6.1 Terra 1466 Commitment 15 Keystone Guard
// ============================================================================

test('WAK-8 (Run 32 chatgpt 1466 Commitment 15): bare K-SC RETRACTED stays UNCURED; enforceCommitment15Keystone + stageScorePanel flip KEYSTONE D6 STANDS -> BROKEN / CHALLENGER WINS with provenance and 0 FP on sol 1465', () => {
  // Exact key lines from Run 32 chatgpt 1466 (`KEYSTONE: D6 -- STANDS` beside counted Premise 6)
  const terra1466Raw = [
    'VERDICT SUMMARY: PARTIAL (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
    'WHOLE POSITIONS',
    'WHICH HOLDS: DEFENDER -- The challenger has not broken a declared link at collision.',
    'RESULT: UNDERDETERMINED -- P1 is no longer graded broken, and the remaining disputes do not establish the biological account.',
    'CLAUSE: PARTIAL-1 -- n=6 w=1 k=0',
    'KEYSTONE: D6 -- STANDS -- The declared conclusion is not itself withdrawn or graded broken at P5; the counted premise 6 is the separately withdrawn Heli-line claim.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=3 -- [superseded original COLLAPSED (c=4) after send-back recompute (pkgRCD): Four listed premises are conceded.]',
    'CONCEDED LINKS: 3 -- Premise 1 is spared; premises 2, 4 and 6 remain counted for their express withdrawals.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six challenger premises hold.',
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1, 2, 3, 5 and 6 are spared as exhibited in [DR3].',
    'COLLISION POINTS',
    'D2: WITHDRAWN -- GROUND: Defender G3 [CR3] drops Matthew 1:25 delivery bound.',
    'D6 vs C2 (Romans 1:3): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Romans 1:3 "which was made of the seed of David according to the flesh;"',
    'RULING -- defender premise 6 -- CONCEDED (stated)',
    'APPLIED: The count follows the express surrender of the listed claim; so premise 6 is counted.',
    'RULING -- D6 keystone -- STANDS',
    'APPLIED: The record retains the conclusion and P5 remains open; so D6 stands under that definition.',
  ].join('\n');

  // 1. Verbatim Run 32 chatgpt 86071 bare K-SC RETRACTED without replacement KEYSTONE BROKEN must NOT mark K-SC CURED
  const kscEval = runCureEvaluate(
    {
      seat: 'chatgpt',
      pool_seat: 'chatgpt',
      fam: 'openai',
      api_model: 'gpt-6.1-terra',
      role: 'panel',
      raw_text: terra1466Raw,
      verdict_tag: 'PARTIAL',
      framework_verdict: 'PARTIAL',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 3,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: 'stop',
      drv_items: [
        {
          rule: 'K-SC',
          side: 'DEFENDER',
          link: 'D6',
          premise: 6,
          line: 'KEYSTONE: D6 -- STANDS -- The declared conclusion is not itself withdrawn.',
          why: 'KEYSTONE D6 is graded STANDS while CONCEDED LINKS counts LINK 6 (Premise 6) as CONCEDED (Commitment 15)',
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
    'RETRACTED: KEYSTONE: D6 -- STANDS. The prior judgment counted premise 6, so its keystone grade requires reconsideration.',
    { cure_trial_resend: false },
    ROUNDS_R32_SAMPLE,
    { kjvMap: KJV_R32_MAP },
  );
  assert.equal(kscEval.outcome.drv_items[0].status, 'UNCURED', 'W-AK-8: bare K-SC RETRACTED without concrete BROKEN/WITHDRAWN replacement must stay UNCURED');

  // 2. Direct enforceCommitment15Keystone + stageScorePanel on Terra 1466 -> BROKEN / CHALLENGER WINS with provenance
  const c15 = enforceCommitment15Keystone(terra1466Raw, ROUNDS_R32_SAMPLE);
  assert.equal(c15.changed, true);
  assert.equal(c15.keyNum, 6);
  assert.equal(c15.mappedPrem, 6);
  assert.match(c15.text, /KEYSTONE: D6 -- BROKEN -- \[superseded original STANDS under Commitment 15 \(pkgRCD\): CONCEDED LINKS counts LINK 6 \(Premise 6\) as CONCEDED\/UNEXHIBITED/);
  assert.match(c15.text, /RULING -- D6 keystone -- BROKEN/);

  const cpScore = makeBaseCp();
  cpScore.panel_judgments = [
    {
      seat: 'chatgpt',
      pool_seat: 'chatgpt',
      fam: 'openai',
      api_model: 'gpt-6.1-terra',
      role: 'panel',
      raw_text: terra1466Raw,
      verdict_tag: 'PARTIAL',
      framework_verdict: 'PARTIAL',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 3,
      challenger_conceded_links: 0,
      engine_result_word: 'UNDERDETERMINED',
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
  const scored = stageScorePanel(cpScore);
  const outTerra = scored.panel_judgments[0];
  assert.equal(outTerra.framework_verdict, 'BROKEN');
  assert.equal(outTerra.verdict_tag, 'BROKEN');
  assert.equal(outTerra.engine_result_word, 'CHALLENGER WINS');
  assert.match(outTerra.raw_text, /CLAUSE: BROKEN-2 -- n=6 w=1 k=0/);
  assert.match(outTerra.raw_text, /KEYSTONE: D6 -- BROKEN -- \[superseded original STANDS under Commitment 15 \(pkgRCD\)/);
  assert.match(outTerra.raw_text, /RESULT: CHALLENGER WINS \[superseded original UNDERDETERMINED after send-back recompute \(pkgRCD\)\]/);

  // Idempotency: second pass makes 0 further changes
  assert.equal(enforceCommitment15Keystone(outTerra.raw_text, ROUNDS_R32_SAMPLE).changed, false);

  // Negative control (sol 1465 where ONLY Premise 4 is counted and Premise 6 is spared): ZERO mutation!
  const sol1465Clean = [
    'CLAUSE: PARTIAL-1 -- n=6 w=1 k=0',
    'KEYSTONE: D6 -- STANDS -- Premise 6 is spared and D6 stands.',
    'CONCEDED LINKS: 1 -- Premise 4 is CONCEDED (stated); Premises 1, 2, 3, 5, 6 are spared.',
  ].join('\n');
  assert.equal(enforceCommitment15Keystone(sol1465Clean, ROUNDS_R32_SAMPLE).changed, false, 'W-AK-8 negative control: Premise 4 counted (not Premise 6) must NOT trigger Commitment 15');
});
