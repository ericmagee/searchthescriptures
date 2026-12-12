import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { applyFactualAppealResponse, verifyFactualAppealClaims } from '../core/factual_appeal.ts';
import { eLayGateCure2024, gateEvaluateReply } from '../core/gate.ts';
import { checkLayFourLayerSubstance, scanPkgLayFourLayerProof } from '../core/panel_cure_audit.ts';
import {
  assembleCodeSendBackFourLayers,
  checkEnforcerFourLayerDisagree,
  checkEnforcerFourLayerSubstance,
  ENFORCER_FOUR_LAYER_RULES,
  runCureEvaluate,
  runEnforcerAudit,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { evaluateHoldUnaUnd } from '../core/sendback.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  ES2_RULES,
  parseEs2SemanticEntailment,
  runEs2Adjudicate,
  runResendBuild,
} from '../handlers/enforcer_resend.ts';
import {
  resolveEnforcerSecondSampleChain,
  stageEnforcers,
  stagePanelCuring,
  stageRereadAndGate,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';
import {
  stagePrePanelAssumeAndSyn,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
} from '../orchestrator/stages_rounds.ts';
import { createLiveDbTransport, extractKjvWordMapRenderings } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  ENFORCER_FOLLOWUP_RULES,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  LAYER_B_SEMANTIC_SYSTEM_PROMPT,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';

const LIVE_29_KJV_MAP = new Map<string, string>([
  ['2 samuel 7:14', 'I will be his father, and he shall be my son. If he commit iniquity, I will chasten him with the rod of men, and with the stripes of the children of men:'],
  ['acts 1:8', 'But ye shall receive power, after that the Holy Ghost is come upon you: and ye shall be witnesses unto me both in Jerusalem, and in all Judaea, and in Samaria, and unto the uttermost part of the earth. [power...: or, the power of the Holy Ghost coming upon you]'],
  ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
  ['galatians 4:29', 'But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now.'],
  ['genesis 4:1', 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]'],
  ['genesis 21:2', 'For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him.'],
  ['hebrews 7:10', 'For he was yet in the loins of his father, when Melchisedec met him.'],
  ['hebrews 7:14', 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.'],
  ['john 1:14', 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.'],
  ['john 3:6', 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.'],
  ['john 3:7', 'Marvel not that I said unto thee, Ye must be born again. [again: or, from above]'],
  ['luke 1:15', "For he shall be great in the sight of the Lord, and shall drink neither wine nor strong drink; and he shall be filled with the Holy Ghost, even from his mother's womb."],
  ['luke 1:27', 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary.'],
  ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
  ['luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.'],
  ['luke 1:36', 'And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren.'],
  ['luke 1:37', 'For with God nothing shall be impossible.'],
  ['luke 2:5', 'To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]'],
  ['luke 2:48', 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.'],
  ['luke 3:23', 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was [the son] of Heli,'],
  ['matthew 1:5', 'And Salmon begat Booz of Rachab; and Booz begat Obed of Ruth; and Obed begat Jesse;'],
  ['matthew 1:16', 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.'],
  ['matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
  ['matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]'],
  ['matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
  ['matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
  ['matthew 17:5', 'While he yet spake, behold, a bright cloud overshadowed them: and behold a voice out of the cloud, which said, This is my beloved Son, in whom I am well pleased; hear ye him.'],
  ['numbers 1:18', 'And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.'],
  ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
  ['ruth 4:13', 'So Boaz took Ruth, and she was his wife: and when he went in unto her, the LORD gave her conception, and she bare a son.'],
]);

const G4905_KJV_WORD_MAP: Record<string, string[]> = {
  G4905: ['accompanied', 'assembled', 'came', 'come', 'companied', 'resort', 'resorted', 'together', 'went', 'with'],
  G1982: ['overshadow', 'overshadowed'],
  G1904: ['came', 'come', 'coming'],
  G1080: ['bare', 'bear', 'begat', 'beget', 'begotten', 'born', 'brought', 'conceived', 'delivered', 'gendereth', 'sprang'],
  G4690: ['issue', 'seed', 'seeds'],
  G4271: ['evident', 'manifest'],
};

const SYNTHETIC_ROUNDS_TEXT = [
  '[CR1]',
  'Matthew 1:18 "When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost." [L2] synerchomai (G4905) come together, accompany, assemble.',
  'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost." [L2] gennao (G1080), ek (G1537).',
  'Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"',
  'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
  'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
  'Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God." [L2] episkiazo (G1982), eperchomai (G1904).',
  '[DR1]',
  'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" [L2] sperma (G4690).',
  'Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood." [L2] prodelos (G4271).',
  'Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." [L2] hos (G3739), gennao (G1080).',
  'Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary."',
  'Luke 3:23 "being (as was supposed) the son of Joseph, which was [the son] of Heli,"',
  'Acts 1:8 "ye shall receive power, after that the Holy Ghost is come upon you"',
  'Matthew 17:5 "a bright cloud overshadowed them"',
  'Acts 2:30 "of the fruit of his loins, according to the flesh"',
  'Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."',
  'Genesis 4:1 "And Adam knew Eve his wife; and she conceived"',
  'Numbers 1:18 "they declared their pedigrees after their families, by the house of their fathers"',
  'John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
  'John 1:14 "And the Word was made flesh"',
  'Luke 1:15 "he shall be filled with the Holy Ghost, even from his mother\'s womb."',
].join('\n');

test('WAC-0: SERVICE_VERSION is 0.38.0 and Layer B prompt satisfies P5 with strict Rulings 382/383 neutrality', () => {
  assert.equal(SERVICE_VERSION, '0.38.0');
  assert.match(LAYER_B_SEMANTIC_SYSTEM_PROMPT, /Isaiah 28:10/i);
  assert.match(LAYER_B_SEMANTIC_SYSTEM_PROMPT, /Ruling 421/i);
  assert.match(LAYER_B_SEMANTIC_SYSTEM_PROMPT, /Commitment 8/i);
  assert.match(LAYER_B_SEMANTIC_SYSTEM_PROMPT, /Commitments 2, 3, 4, 8, and 13/i);
  assert.match(LAYER_B_SEMANTIC_SYSTEM_PROMPT, /ENTAILMENT:\s*OPPOSES/i);
  assert.match(LAYER_B_SEMANTIC_SYSTEM_PROMPT, /ENTAILMENT:\s*NON_SEQUITUR/i);
  // Strict Rulings 382 & 383 neutrality: ZERO corpus sights, ZERO drift guards!
  assert.equal(/\bDG-\d+\b|Drift Guard|kb_sights|kb_conclusions|\bSight\s+\d+/i.test(LAYER_B_SEMANTIC_SYSTEM_PROMPT), false);
  assert.match(JUDGE_ENFORCER_USER_ROLE_REMINDER, /EVERY AGREE and EVERY DISAGREE/i);
  assert.match(JUDGE_ENFORCER_RULES, /NO narrowing exemption/i);
  assert.match(REREAD_HEAD, /BOTH AGREE and DISAGREE/i);
});

test('WAC-1: Layer A empirical Run 24 benchmark (15/15 bad HOLD, 3/3 good PASS, 4/4 bare AGREE HOLD, 3/3 pkgUNA code-SB PASS) + clean-checkout synthetic parity', () => {
  const skipRun24 = process.env.WAVE_AC_SKIP_RUN24_FILES === '1';
  const hasRun24 = !skipRun24 && fs.existsSync('inputs/run_ts24/enforcer_log.json');

  if (hasRun24) {
    const rows = JSON.parse(fs.readFileSync('inputs/run_ts24/enforcer_log.json', 'utf8')) as Array<Record<string, unknown>>;
    const roundsText = [
      'CR1_defender_r1.txt', 'DR1_challenger_r1.txt',
      'CR2_defender_r2.txt', 'DR2_challenger_r2.txt',
      'CR3_defender_r3.txt', 'DR3_challenger_r3.txt',
      'CR4_defender_r4.txt', 'DR4_challenger_r4.txt',
    ]
      .map(f => fs.readFileSync(`inputs/run_ts24/${f}`, 'utf8'))
      .join('\n\n');
    const byId = new Map<number, Record<string, unknown>>(rows.map(r => [Number(r.id), r]));

    const expectedBad15 = [
      82342, 82343, 82344, 82345, 82346, 82347, 82350, 82352,
      82434, 82435, 82436, 82437, 82439, 82440, 82444,
    ];
    for (const id of expectedBad15) {
      const r = byId.get(id);
      assert.ok(r, `Run 24 row ${id} present`);
      const res = checkEnforcerFourLayerSubstance(String(r.response_line || ''), String(r.rule || ''), roundsText, LIVE_29_KJV_MAP, {
        verdict: 'DISAGREE',
        flaggedLine: String(r.flagged_line || ''),
        kjvWordMap: G4905_KJV_WORD_MAP,
      });
      assert.equal(res.ok, false, `Run 24 bad DISAGREE ${id} must HOLD (got ok=true)`);
      if (id === 82350) {
        assert.ok(res.codes.includes('non_kjv_gloss'), 'Run 24 row 82350 must fail non_kjv_gloss on G4905 cohabit (conjugally)');
      }
    }

    const expectedGood3 = [82348, 82349, 82438];
    for (const id of expectedGood3) {
      const r = byId.get(id);
      assert.ok(r, `Run 24 row ${id} present`);
      const res = checkEnforcerFourLayerSubstance(String(r.response_line || ''), String(r.rule || ''), roundsText, LIVE_29_KJV_MAP, {
        verdict: 'DISAGREE',
        flaggedLine: String(r.flagged_line || ''),
        kjvWordMap: G4905_KJV_WORD_MAP,
      });
      assert.equal(res.ok, true, `Run 24 known-good DISAGREE ${id} must PASS (missing=${JSON.stringify(res.missing)})`);
    }

    const bareAgree4 = [82351, 82387, 82388, 82389];
    for (const id of bareAgree4) {
      const r = byId.get(id);
      assert.ok(r, `Run 24 bare AGREE row ${id} present`);
      const res = checkEnforcerFourLayerSubstance(String(r.response_line || ''), String(r.rule || ''), roundsText, LIVE_29_KJV_MAP, {
        verdict: 'AGREE',
        flaggedLine: String(r.flagged_line || ''),
        kjvWordMap: G4905_KJV_WORD_MAP,
      });
      assert.equal(res.ok, false, `Run 24 bare AGREE ${id} must HOLD`);
      assert.match(res.reason, /E-4L-AGREE-HELD/);
    }

    const pkgUna3 = [82479, 82480, 82481];
    for (const id of pkgUna3) {
      const r = byId.get(id);
      assert.ok(r, `Run 24 pkgUNA row ${id} present`);
      const assembled = assembleCodeSendBackFourLayers({
        rule: String(r.rule || 'E-HOLD'),
        flaggedLine: String(r.flagged_line || ''),
        reason: String(r.cure_reason || 'UNDERDETERMINED without grounds'),
        roundsText,
        kjvMap: LIVE_29_KJV_MAP,
        kjvWordMap: G4905_KJV_WORD_MAP,
      });
      assert.ok(assembled.response_line.includes('[E-4L-CODE-SB]'), `pkgUNA ${id} must carry [E-4L-CODE-SB]`);
      assert.equal(assembled.four_layer_ok, true, `pkgUNA ${id} code-SB must pass Layer A (missing=${JSON.stringify(assembled.missing)})`);
    }
  }

  // Clean-checkout synthetic coverage (ALWAYS executes even when WAVE_AC_SKIP_RUN24_FILES=1):
  // 1. Empty roundsText fails closed
  const emptyRt = checkEnforcerFourLayerSubstance(
    '[L1] Matthew 1:18 "before they came together" | [L3] Matthew 1:24 "took unto him his wife:" | [L4] Reading Matthew 1:18 with Matthew 1:24 sets the order.',
    'E-COL',
    '',
    LIVE_29_KJV_MAP,
  );
  assert.equal(emptyRt.ok, false);
  assert.ok(emptyRt.codes.includes('empty_rounds_text'));

  // 2. K-S3 is no longer exempt
  assert.equal(ENFORCER_FOUR_LAYER_RULES.has('K-S3'), true);
  assert.equal(checkEnforcerFourLayerDisagree('bare prose on K-S3', 'K-S3', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP).ok, false);

  // 3. Positive 4-layer AGREE passes, bare AGREE holds
  const goodAgree =
    '[L1] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee" | ' +
    '[L2] G1982 episkiazo: "to cast a shade upon:--overshadow"; G1904 eperchomai: "to supervene:--come (in, upon)" | ' +
    '[L3] Acts 1:8 "ye shall receive power, after that the Holy Ghost is come upon you"; Matthew 17:5 "a bright cloud overshadowed them" | ' +
    '[L4] Reading Luke 1:35 alongside Acts 1:8 and Matthew 17:5 confirms divine presence and power without changing the grade.';
  assert.equal(
    checkEnforcerFourLayerSubstance(goodAgree, 'E-COL', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP, {
      verdict: 'AGREE',
      kjvWordMap: G4905_KJV_WORD_MAP,
    }).ok,
    true,
  );
  const badAgree = checkEnforcerFourLayerSubstance(
    'The judge grade looks reasonable on these passages.',
    'E-COL',
    SYNTHETIC_ROUNDS_TEXT,
    LIVE_29_KJV_MAP,
    { verdict: 'AGREE' },
  );
  assert.equal(badAgree.ok, false);
  assert.match(badAgree.reason, /E-4L-AGREE-HELD/);

  // 4. Backward [L4] and unlinked vacuous [L4] both fail
  const backward = checkEnforcerFourLayerSubstance(
    '[L1] Luke 1:35 "The Holy Ghost shall come upon thee" | [L2] G1904 eperchomai ("come") | [L3] Acts 1:8 "after that the Holy Ghost is come upon you" | [L4] Therefore [L1] must mean physical paternity because my inference proves [L1] at Luke 1:35 and Acts 1:8.',
    'E-COL',
    SYNTHETIC_ROUNDS_TEXT,
    LIVE_29_KJV_MAP,
    { kjvWordMap: G4905_KJV_WORD_MAP },
  );
  assert.equal(backward.ok, false);
  assert.ok(backward.codes.includes('backward_l4'));

  const unlinked = checkEnforcerFourLayerSubstance(
    '[L1] Luke 1:35 "The Holy Ghost shall come upon thee" | [L2] G1904 eperchomai ("come") | [L3] Acts 1:8 "after that the Holy Ghost is come upon you" | [L4] The panel verdict erred and should immediately reverse itself completely.',
    'E-COL',
    SYNTHETIC_ROUNDS_TEXT,
    LIVE_29_KJV_MAP,
    { kjvWordMap: G4905_KJV_WORD_MAP },
  );
  assert.equal(unlinked.ok, false);
  assert.ok(unlinked.codes.includes('unlinked_l4'));
});

test('WAC-2 (E2 & P2): readKjvWordMapByStrongs compound-tag extraction + precision non_kjv_gloss rule', async () => {
  const sampleRows = [
    { kjv_word: 'come', strongs_number: 'G4905' },
    { kjv_word: 'together', strongs_number: 'G4905' },
    { kjv_word: 'accompanied', strongs_number: 'G4905+G1161' },
    { kjv_word: 'assembled', strongs_number: 'G2532+G4905' },
    { kjv_word: 'wrongword', strongs_number: 'G49' },
  ];
  const extracted = extractKjvWordMapRenderings(sampleRows, ['G4905']);
  assert.deepEqual(extracted.G4905, ['accompanied', 'assembled', 'come', 'together']);
  assert.equal(extracted.G49, undefined);

  const db = createLiveDbTransport({
    supabaseUrl: 'https://mock.supabase.co',
    anonKey: 'anon',
    serviceRoleKey: 'svc',
    fetchImpl: (async () =>
      new Response(JSON.stringify(sampleRows), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch,
  });
  const liveMap = await db.readKjvWordMapByStrongs!(['G4905']);
  assert.deepEqual(liveMap.G4905, ['accompanied', 'assembled', 'come', 'together']);

  // P2: lawful Strong's definition (`episkiazo` = "to cast a shade upon:--overshadow") MUST PASS
  const lawfulStrongs =
    '[L1] Luke 1:35 "the power of the Highest shall overshadow thee" | ' +
    '[L2] G1982 episkiazo: "from epi and skia; to cast a shade upon, i.e. to envelop in a haze of brilliancy:--overshadow." | ' +
    '[L3] Matthew 17:5 "a bright cloud overshadowed them" | ' +
    '[L4] Reading Luke 1:35 with Matthew 17:5 shows divine presence cloud overshadowing.';
  assert.equal(
    checkEnforcerFourLayerSubstance(lawfulStrongs, 'E-COL', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP, {
      kjvWordMap: G4905_KJV_WORD_MAP,
    }).ok,
    true,
  );

  // P2: unattested outside-lexicon gloss `G4905 "cohabit (conjugally)"` MUST FAIL `non_kjv_gloss`
  const badGloss =
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    '[L2] G4905 synerchomai ("cohabit (conjugally)") | ' +
    '[L3] Matthew 1:24 "and took unto him his wife:" | ' +
    '[L4] Reading Matthew 1:18 with Matthew 1:24 on the conjugal reading puts union after taking.';
  const badRes = checkEnforcerFourLayerSubstance(badGloss, 'E-COL', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP, {
    kjvWordMap: G4905_KJV_WORD_MAP,
  });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.codes.includes('non_kjv_gloss'));

  // P2: explicitly flagged outside-lexicon commentary + KJV renderings MUST PASS
  const flaggedOutside =
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    '[L2] G4905 synerchomai (KJV: come together, accompany, assemble; outside lexicon gloss "cohabit (conjugally)" is not a KJV rendering) | ' +
    '[L3] Matthew 1:24 "and took unto him his wife:" | ' +
    '[L4] Reading Matthew 1:18 alongside Matthew 1:24 aligns coming together with taking his wife into his house.';
  assert.equal(
    checkEnforcerFourLayerSubstance(flaggedOutside, 'E-COL', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP, {
      kjvWordMap: G4905_KJV_WORD_MAP,
    }).ok,
    true,
  );
});

test('WAC-3 (P3): Lawful Ruling 421 / Commitment 8 absence grade PASSES while permissive bar-restatements FAIL', () => {
  // Lawful Ruling 421 / Commitment 8 absence grade (`qwen P6` shape): names absent fact + exhibits speaking rows
  const lawfulAbsence =
    '[L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood." | ' +
    '[L2] G4271 prodelos: "plain before all men, i.e. obvious:--evident, manifest (open) beforehand." | ' +
    '[L3] Romans 1:3 "which was made of the seed of David according to the flesh;"; Luke 1:27 "espoused to a man whose name was Joseph, of the house of David"; Matthew 1:16 "And Jacob begat Joseph the husband of Mary" | ' +
    '[L4] Reading Hebrews 7:14 alongside Romans 1:3, Luke 1:27, and Matthew 1:16, scripture read precept upon precept does not establish that Mary is of the house of David because the exhibited speaking rows assign the house of David to Joseph.';
  const okRes = checkEnforcerFourLayerSubstance(lawfulAbsence, 'E-COL', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP, {
    kjvWordMap: G4905_KJV_WORD_MAP,
  });
  assert.equal(okRes.ok, true, `Lawful Ruling 421 absence grade must PASS (missing=${JSON.stringify(okRes.missing)})`);

  // Permissive bar-restating non-inference ("leaves room" / "does not establish a break") MUST FAIL
  const badPermissive =
    '[L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda" | ' +
    '[L2] G4271 prodelos ("evident") | ' +
    '[L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
    '[L4] Reading Hebrews 7:14 alongside Romans 1:3 leaves room for maternal descent and does not establish a break.';
  const badRes = checkEnforcerFourLayerSubstance(badPermissive, 'E-COL', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP, {
    kjvWordMap: G4905_KJV_WORD_MAP,
  });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.codes.includes('bar_restating_l4'));
});

test('WAC-4 (E3 & P1 / Wave AB G2-G3): strict family independence in pkgES2 + fail-closed Layer B semantic adjudication', () => {
  const sol62: ModelSeatConfig = { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-5.2', max_tokens: 16000 };
  const gptAlt: ModelSeatConfig = { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'gpt-5.1', max_tokens: 16000 };
  const grok: ModelSeatConfig = { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', max_tokens: 16000 };

  const mkCp = (enforcer: ModelSeatConfig, enforcer2: ModelSeatConfig | null, catalog: ModelSeatConfig[]): DebateCheckpoint =>
    ({
      run_token: 'ODV1-test',
      seats: { enforcer, enforcer2 },
      model_catalog: catalog,
      rounds: {},
      panel_judgments: [],
      alt1_judgments: [],
      alt2_judgments: [],
      enforcer_log: [],
      call_costs: [],
      flags: {},
    }) as unknown as DebateCheckpoint;

  // P1/G3: strips primary AND every same-family seat; never appends primary!
  const chainWithDistinct = resolveEnforcerSecondSampleChain(mkCp(sol62, grok, [sol62, gptAlt, grok]));
  assert.ok(chainWithDistinct.length >= 1);
  assert.equal(chainWithDistinct[0].seat, 'grok');
  assert.equal(chainWithDistinct.some(s => String(s.family || s.fam).toLowerCase() === 'openai'), false);
  assert.equal(chainWithDistinct.some(s => s.seat === 'sol62'), false);

  // P1/G3: when NO distinct-family seat exists in catalog/roster -> returns [] (never falls back to primary!)
  const chainSameFamOnly = resolveEnforcerSecondSampleChain(
    mkCp(
      { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-5.2', max_tokens: 16000 },
      { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'gpt-5.1', max_tokens: 16000 },
      [
        { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-5.2', max_tokens: 16000 },
        { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'gpt-5.1', max_tokens: 16000 },
      ],
    ),
  );
  // Note: BACKUP_ENFORCER_ROSTER has grok/neon which are distinct from openai, so test with a seat whose family matches all backups only if needed;
  // here verify EVERY returned entry strictly has fam !== primaryFam!
  for (const s of chainSameFamOnly) {
    assert.notEqual(String(s.family || s.fam).toLowerCase(), 'openai', 'P1/G3: zero same-family seats in second-sample chain');
  }

  // ES2_RULES widened to include E-TALLY and E-REREAD
  assert.equal(ES2_RULES.has('E-TALLY'), true);
  assert.equal(ES2_RULES.has('E-REREAD'), true);

  // runResendBuild enqueues BOTH DISAGREE and AGREE and attaches Layer B semantic prompt
  const flagged = 'D1 vs C2: DEFENDER LINK BROKEN';
  const buildPlan = runResendBuild({
    scope: 'panel',
    enforcer_build: [
      {
        ids: [
          { id: 'B1.1', seat: 'qwen4max', rule: 'E-COL', grade: 'BROKEN', flagged_line: flagged, item: 'B1.1' },
          { id: 'B2.1', seat: 'sol', rule: 'E-COL', grade: 'UNDERDETERMINED', flagged_line: 'D2 vs C3: UNDERDETERMINED', item: 'B2.1' },
        ],
        body: {
          model: 'gpt-5.2',
          max_tokens: 16000,
          messages: [
            { role: 'system', content: 'SYS' },
            {
              role: 'user',
              content:
                'HDR\n\nITEM B1 (E-COL):\nD1 vs C2: DEFENDER LINK BROKEN\n\nITEM B2 (E-COL):\nD2 vs C3: UNDERDETERMINED',
            },
          ],
        },
        model: 'gpt-5.2',
        run_token: 'ODV1-test',
      },
    ],
    enforcer_responses: [
      {
        choices: [
          {
            message: {
              content:
                'ENFORCER: B1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] ... | [L3] ... | [L4] ...\n' +
                'ENFORCER: B2.1 -- AGREE -- RIGHT: UNDERDETERMINED -- [L1] ... | [L3] ... | [L4] ...',
            },
          },
        ],
      },
    ],
  });
  const s2 = buildPlan.find(x => x.ers_resend && 'ers_s2' in x && x.ers_s2);
  assert.ok(s2 && 'ids' in s2);
  assert.equal(s2.ids.length, 2, 'pkgES2 must enqueue BOTH DISAGREE and AGREE');
  assert.match(s2.body.messages[0].content, /Ruling 421/i);
  assert.match(s2.body.messages[1].content, /ENTAILMENT: SUPPORTED \| OPPOSES \| NON_SEQUITUR/);

  const goodLayerAWhy =
    '[L1] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee" | ' +
    '[L2] G1982 episkiazo: "to cast a shade upon:--overshadow" | ' +
    '[L3] Acts 1:8 "ye shall receive power, after that the Holy Ghost is come upon you"; Matthew 17:5 "a bright cloud overshadowed them" | ' +
    '[L4] Reading Luke 1:35 alongside Acts 1:8 and Matthew 17:5 grounds the empowerment and cloud presence comparison.';

  const baseRow = {
    seat: 'qwen4max',
    rule: 'E-COL',
    item: 'B1.1',
    flagged_line: flagged,
    cure_status: 'DISAGREE',
    cure_reason: `ENFORCER DISAGREE (right: UNDERDETERMINED): ${goodLayerAWhy} (judge wrote BROKEN)`,
  };
  const s2BuildOne = [{ ids: [{ id: 'B1.1', seat: 'qwen4max', item: 'B1.1', rule: 'E-COL', flagged_line: flagged }] }];

  // G2/E3: Transport failure / missing sample 2 -> FAIL CLOSED (HOLD), NEVER "sample 1 stands"!
  const adjErr = runEs2Adjudicate({
    scope: 'panel',
    s2_build: s2BuildOne,
    s2_responses: [{ choices: [{ message: { content: '' }, finish_reason: 'error' }] }],
    rows: [baseRow],
    roundsText: SYNTHETIC_ROUNDS_TEXT,
    kjvMap: LIVE_29_KJV_MAP,
    kjvWordMap: G4905_KJV_WORD_MAP,
    primary_family: 'openai',
    s2_family: 'grok',
  });
  assert.equal(adjErr.rows[0].cure_status, 'HELD');
  assert.match(String(adjErr.rows[0].cure_reason), /E-4L-SEMANTIC-HELD/);
  assert.equal(/sample 1 stands/i.test(String(adjErr.rows[0].cure_reason)), false);

  // P1/G3: Same-family sample 2 -> counts as UNAVAILABLE -> FAIL CLOSED (HOLD)!
  const adjSameFam = runEs2Adjudicate({
    scope: 'panel',
    s2_build: s2BuildOne,
    s2_responses: [
      { choices: [{ message: { content: `ENFORCER: B1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: SUPPORTED -- ${goodLayerAWhy}` } }] },
    ],
    rows: [baseRow],
    roundsText: SYNTHETIC_ROUNDS_TEXT,
    kjvMap: LIVE_29_KJV_MAP,
    kjvWordMap: G4905_KJV_WORD_MAP,
    primary_family: 'openai',
    s2_family: 'openai',
  });
  assert.equal(adjSameFam.rows[0].cure_status, 'HELD');
  assert.match(String(adjSameFam.rows[0].cure_reason), /strict family independence/i);

  // E3: ENTAILMENT: NON_SEQUITUR -> FAIL CLOSED (HOLD)
  const adjNonSeq = runEs2Adjudicate({
    scope: 'panel',
    s2_build: s2BuildOne,
    s2_responses: [
      { choices: [{ message: { content: `ENFORCER: B1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: NON_SEQUITUR -- ${goodLayerAWhy}` } }] },
    ],
    rows: [baseRow],
    roundsText: SYNTHETIC_ROUNDS_TEXT,
    kjvMap: LIVE_29_KJV_MAP,
    kjvWordMap: G4905_KJV_WORD_MAP,
    primary_family: 'openai',
    s2_family: 'grok',
  });
  assert.equal(adjNonSeq.rows[0].cure_status, 'HELD');
  assert.match(String(adjNonSeq.rows[0].cure_reason), /NON_SEQUITUR/);

  // E3: Distinct-family SUPPORTED + valid Layer A -> CONFIRMED!
  const adjOk = runEs2Adjudicate({
    scope: 'panel',
    s2_build: s2BuildOne,
    s2_responses: [
      { choices: [{ message: { content: `ENFORCER: B1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: SUPPORTED -- ${goodLayerAWhy}` } }] },
    ],
    rows: [baseRow],
    roundsText: SYNTHETIC_ROUNDS_TEXT,
    kjvMap: LIVE_29_KJV_MAP,
    kjvWordMap: G4905_KJV_WORD_MAP,
    primary_family: 'openai',
    s2_family: 'grok',
  });
  assert.equal(adjOk.es2.confirmed, 1);
  assert.equal(adjOk.rows[0].cure_status, 'DISAGREE');
  assert.match(String(adjOk.rows[0].cure_reason), /ENTAILMENT: SUPPORTED/);

  assert.deepEqual(
    parseEs2SemanticEntailment('ENFORCER: B1.1 -- DISAGREE -- RIGHT: STANDS -- ENTAILMENT: OPPOSES -- reason'),
    { 'B1.1': 'OPPOSES' },
  );
});

test('WAC-5 (E4a, E4b, E4c): NARROWING 1-3 exemption removed, judge adverse replies gated, code-made send-backs emit [E-4L-CODE-SB]', () => {
  // E4b: NARROWING (1)/(2)/(3) UNEXHIBITED count without four layers MUST be flagged by scanPkgLayFourLayerProof & eLayGateCure2024
  const narrowJudgeText =
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (NARROWING (2) STILL-ASSERT: dropped "runs through Mary" yet keeps "through the mother").';
  const layHits = scanPkgLayFourLayerProof(narrowJudgeText, LIVE_29_KJV_MAP, {
    CR1: 'Position: conceived by the Holy Ghost.',
    CR3: 'I withdraw runs through Mary. Through the mother.',
  });
  assert.ok(layHits.some(h => h.kind === 'ADVERSE-PREM'), 'E4b: NARROWING (2) UNEXHIBITED without four layers must be flagged');

  const gateNarrow = eLayGateCure2024(
    { gid: 'G1', key: 'E-LAY|S1', lines: [narrowJudgeText], lay: { kind: 'ADVERSE-PREM', link: 'DEFENDER CONCEDED LINKS' } },
    {
      ans: 'CHANGE',
      to: narrowJudgeText,
      why: 'NARROWING (2) STILL-ASSERT: dropped "runs through Mary" yet keeps "through the mother".',
      line: '',
    },
    { kjvMap: LIVE_29_KJV_MAP, rounds: { CR1: 'Position: conceived by the Holy Ghost.', CR3: 'I withdraw runs through Mary. Through the mother.' } },
  );
  assert.equal(gateNarrow.cured, false, 'E4b: Gate E-LAY must NOT exempt NARROWING (1)-(3) from four-layer proof');

  // E4a: evaluateHoldUnaUnd rejects ungrounded adverse LINK BROKEN when fourLayerCheck fails
  const sbHold = evaluateHoldUnaUnd(
    { rule: 'E-HOLD', und: { kind: 'E-HOLD-UNA' } },
    'D1 vs C2: DEFENDER LINK BROKEN -- bare claim without four layers',
    {
      ans: 'CHANGE',
      why: 'bare reason',
      fourLayerCheck: txt => checkEnforcerFourLayerSubstance(txt, 'E-COL', SYNTHETIC_ROUNDS_TEXT, LIVE_29_KJV_MAP),
    },
  );
  assert.equal(sbHold.cured, false);
  assert.match(sbHold.why, /E4a adverse CHANGE TO/);

  // E4a: Cure adverse CHANGE TO without four-layer proof is rejected when kjvMap + rounds provided
  const fakeOutcome: JudgeSeatOutcome = {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen4max',
    raw_text: 'D1 vs C2: DEFENDER LINK BROKEN -- bare claim',
    framework_verdict: 'BROKEN',
    verdict_tag: 'BROKEN',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 1,
    challenger_conceded_links: 0,
    drv_uncured: 1,
    drv_items: [
      {
        rule: 'K-B',
        link: 'D1 vs C2',
        line: 'D1 vs C2: DEFENDER LINK BROKEN -- bare claim',
        status: 'UNCURED',
        why: 'missing ground',
      },
    ],
    removed: false,
  };
  const cureRes = runCureEvaluate(
    fakeOutcome,
    'D1 vs C2: CHANGE TO: D1 vs C2: DEFENDER LINK BROKEN -- Matthew 1:20 leaves room for no other reading.',
    { cure_trial_resend: false },
    { CR1: SYNTHETIC_ROUNDS_TEXT },
    { kjvMap: LIVE_29_KJV_MAP, kjvWordMap: G4905_KJV_WORD_MAP },
  );
  assert.ok(cureRes.outcome.drv_items?.some(i => i.status === 'UNCURED'), 'E4a: ungrounded Cure adverse rewrite must remain UNCURED');

  // E4a: applyFactualAppealResponse holds upheld appeal lacking substantive four-layer proof when kjvMap + roundsText supplied
  const pre = verifyFactualAppealClaims(
    {
      seat: 'qwen4max',
      raw_text: 'D1 vs C2: DEFENDER LINK BROKEN -- Matthew 1:20 was omitted and not cited in CR1\nRESULT: CHALLENGER WINS',
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 1,
      challenger_conceded_links: 0,
    },
    { CR1: SYNTHETIC_ROUNDS_TEXT },
    [
      {
        claim_id: 'DEF-FA-1',
        side: 'defender',
        error_class: 'OMITTED_WITNESS_PRESENT',
        judge_excerpt: 'D1 vs C2: DEFENDER LINK BROKEN -- Matthew 1:20 was omitted and not cited in CR1',
        cited_round: 'CR1',
        verbatim_quote: 'for that which is conceived in her is of the Holy Ghost',
      },
    ],
  );
  assert.equal(pre.accepted_claims.length, 1);
  const appealHeld = applyFactualAppealResponse(
    fakeOutcome,
    pre,
    JSON.stringify({
      appeal_rulings: [{ claim_id: 'DEF-FA-1', ruling: 'UPHELD', reason: 'bare reversal without layers' }],
      verdict_tag: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      reasoning: 'bare prose reversal without four layers',
    }),
    { roundsText: SYNTHETIC_ROUNDS_TEXT, kjvMap: LIVE_29_KJV_MAP, kjvWordMap: G4905_KJV_WORD_MAP },
  );
  assert.equal(appealHeld.result.upheld_count, 0, 'E4a: unlayered factual appeal mutation must be HELD');
  assert.equal(appealHeld.updated.framework_verdict, 'BROKEN');

  // E4c: runEnforcerAudit code-made send-back (pkgUNA) produces non-null response_line with [E-4L-CODE-SB]
  const unaOutcome: JudgeSeatOutcome = {
    ...fakeOutcome,
    seat: 'sol',
    raw_text: 'D1 vs C2 (Matthew 1:20): UNDERDETERMINED -- competing readings remain possible.',
    drv_items: [],
  };
  const detAudit = runEnforcerAudit([unaOutcome], [], null, 'ODV1-test', 'panel', SYNTHETIC_ROUNDS_TEXT, {
    rounds: { CR1: SYNTHETIC_ROUNDS_TEXT },
    kjvMap: LIVE_29_KJV_MAP,
    kjvWordMap: G4905_KJV_WORD_MAP,
  });
  const unaLog = detAudit.logs.find(l => l.rule === 'E-HOLD' && /pkgUNA/i.test(String(l.item || '')));
  assert.ok(unaLog, 'pkgUNA log row emitted');
  assert.ok(unaLog.response_line && unaLog.response_line.includes('[E-4L-CODE-SB]'), 'E4c: pkgUNA response_line must be non-null with [E-4L-CODE-SB]');
});

test('WAC-6 (E-LAY 5-gap closure): layLyr4 closes all 5 gaps on code-made E-LAY send-back/gate checks', () => {
  // Gap #1: verse missing from loaded kjvMap FAILS CLOSED
  const missingVerseLine =
    'D1 vs C2: DEFENDER LINK BROKEN -- GROUND: [L1] Obadiah 1:1 "The vision of Obadiah" | [L2] chazon (H2377) | [L3] Romans 1:3 "made of the seed of David according to the flesh" -- DECIDES [L4]: "Obadiah 1:1 and Romans 1:3 prove this break."';
  assert.equal(checkLayFourLayerSubstance(missingVerseLine, LIVE_29_KJV_MAP).ok, false);

  // Gap #2: outside-lexicon G4905 "cohabit (conjugally)" in [L2] FAILS
  const badL2Line =
    'D4 vs C1: CHALLENGER LINK BROKEN -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | [L2] G4905 synerchomai ("cohabit (conjugally)") | [L3] Matthew 1:24 "and took unto him his wife:" -- DECIDES [L4]: "Matthew 1:18 and Matthew 1:24 place conjugal union after taking."';
  assert.equal(
    checkLayFourLayerSubstance(badL2Line, LIVE_29_KJV_MAP, { kjvWordMap: G4905_KJV_WORD_MAP, roundsText: SYNTHETIC_ROUNDS_TEXT }).ok,
    false,
  );

  // Gap #3: [L3] quote not matching named KJV verse FAILS
  const badL3Line =
    'D1 vs C2: DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | [L2] G1080 gennao ("begat") | [L3] Romans 1:3 "fabricated quote not in Romans" -- DECIDES [L4]: "Matthew 1:20 and Romans 1:3 prove this break."';
  assert.equal(
    checkLayFourLayerSubstance(badL3Line, LIVE_29_KJV_MAP, { kjvWordMap: G4905_KJV_WORD_MAP, roundsText: SYNTHETIC_ROUNDS_TEXT }).ok,
    false,
  );

  // Gap #4: bar-restating [L4] FAILS
  const badL4Line =
    'D1 vs C2: DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | [L2] G1080 gennao ("begat") | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" -- DECIDES [L4]: "This leaves room for no other reading."';
  assert.equal(
    checkLayFourLayerSubstance(badL4Line, LIVE_29_KJV_MAP, { kjvWordMap: G4905_KJV_WORD_MAP, roundsText: SYNTHETIC_ROUNDS_TEXT }).ok,
    false,
  );

  // Gap #5: LAY_UNANS_RE / LAY_ECBF_RE no longer exempt adverse collision lines from four-layer proof
  const unansColLine =
    'D1 vs C2: DEFENDER LINK BROKEN -- unanswered press leaves D1 broken without any layers.';
  const unansHits = scanPkgLayFourLayerProof(unansColLine, LIVE_29_KJV_MAP, { CR1: SYNTHETIC_ROUNDS_TEXT });
  assert.ok(unansHits.some(h => h.kind === 'ADVERSE-COL'), 'Gap #5: unanswered-press adverse break must NOT skip layLyr4');
});

test('WAC-7 (N1 E-TALLY, N2/G1 CLAIM unstamped on held override, review_notes Wave AC telemetry)', () => {
  // N1: E-TALLY is gated by Layer A; bare prose E-TALLY holds, vote override holds, valid 4-layer E-TALLY passes
  assert.equal(ENFORCER_FOUR_LAYER_RULES.has('E-TALLY'), true);
  const tallyOutcome: JudgeSeatOutcome = {
    seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-5.1',
    raw_text: 'ROUND TALLY:\nP1 (D1 vs C2): DEFENDER\nTALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 0',
    framework_verdict: 'HELD',
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_uncured: 0,
    drv_items: [],
    removed: false,
  };
  const tallyItem = { id: 'T1.1', seat: 'sol', rule: 'E-TALLY', line: 'P1 (D1 vs C2): DEFENDER', grade: 'DEFENDER' };
  const tallyBare = runEnforcerAudit(
    [tallyOutcome],
    [tallyItem],
    'ENFORCER: T1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- arithmetic mismatch only',
    'ODV1-test',
    'panel',
    SYNTHETIC_ROUNDS_TEXT,
    { kjvMap: LIVE_29_KJV_MAP, skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.equal(tallyBare.disagreements.length, 0, 'N1: bare prose E-TALLY DISAGREE must HOLD');
  assert.equal(tallyBare.logs[0].cure_status, 'HELD');

  const tallyVoteOverride = runEnforcerAudit(
    [tallyOutcome],
    [tallyItem],
    'ENFORCER: T1.1 -- DISAGREE -- RIGHT: CHALLENGER -- [L1] Matthew 1:20 "conceived in her is of the Holy Ghost" | [L2] G1080 gennao ("begat") | [L3] Romans 1:3 "made of the seed of David according to the flesh;" | [L4] Reading Matthew 1:20 with Romans 1:3 flips vote.',
    'ODV1-test',
    'panel',
    SYNTHETIC_ROUNDS_TEXT,
    { kjvMap: LIVE_29_KJV_MAP, kjvWordMap: G4905_KJV_WORD_MAP, skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.equal(tallyVoteOverride.disagreements.length, 0, 'N1: E-TALLY vote override must stay HELD (WALL-15075)');

  const tallyGood = runEnforcerAudit(
    [tallyOutcome],
    [tallyItem],
    'ENFORCER: T1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | [L2] G1080 gennao ("begat") | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Reading Matthew 1:20 alongside Romans 1:3, the collision was UNDERDETERMINED so P1 must tally SPLIT rather than DEFENDER.',
    'ODV1-test',
    'panel',
    SYNTHETIC_ROUNDS_TEXT,
    { kjvMap: LIVE_29_KJV_MAP, kjvWordMap: G4905_KJV_WORD_MAP, skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.equal(tallyGood.disagreements.length, 1, 'N1: substantive 4-layer E-TALLY DISAGREE must PASS');

  // N2 / Wave AB G1: held override MUST leave judge's CLAIM line 100% unstamped!
  const cardText = [
    'KEYSTONE: D6 -- STANDS',
    'RULING -- D6 -- STANDS (pkgRCD)',
    'CLAIM: D6 cannot stand without Mary\'s Judah descent.',
    'APPLIED: D6 stands.',
  ].join('\n');
  const heldSync = syncPostSendBackJudgmentLines(cardText, {
    heldOverride: true,
    syncStandingAndResult: false,
  });
  assert.equal(
    /\[superseded after send-back recompute/i.test(heldSync.text),
    false,
    'N2/G1: held override must leave CLAIM line 100% unstamped',
  );
  const verifiedSync = syncPostSendBackJudgmentLines(cardText, {
    verifiedFourLayerOverride: true,
    syncStandingAndResult: false,
  });
  assert.match(
    verifiedSync.text,
    /CLAIM: D6 cannot stand without Mary's Judah descent\. \[superseded after send-back recompute \(pkgRCD\): D6 is now STANDS\]/,
  );

  // review_notes Wave AC telemetry summary emitted by stageScorePanel
  const scoreCp = stageScorePanel({
    run_token: 'ODV1-test',
    rounds: {},
    panel_judgments: [tallyOutcome],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    call_costs: [],
    enforcer_log: [
      { run_token: 'ODV1-test', seat: 'qwen4max', kind: 'enforcer_check', rule: 'E-COL', item: 'B1', cure_status: 'HELD', cure_reason: 'ENFORCER HELD (E-4L: ...)' },
      { run_token: 'ODV1-test', seat: 'sol', kind: 'enforcer_check', rule: 'E-HOLD', item: 'H1', cure_status: 'HELD', cure_reason: 'ENFORCER HELD (E-4L-AGREE-HELD: ...)' },
      { run_token: 'ODV1-test', seat: 'chatgpt', kind: 'enforcer_check', rule: 'E-COL', item: 'B2', cure_status: 'HELD', cure_reason: 'ENFORCER HELD (E-4L-SEMANTIC-HELD, pkgES2: ...)' },
      { run_token: 'ODV1-test', seat: 'sol', kind: 'enforcer_check', rule: 'E-HOLD', item: 'UNA1', response_line: '[L1] ... [E-4L-CODE-SB]', cure_status: 'DISAGREE', cure_reason: 'ENFORCER DISAGREE (E-4L-CODE-SB): ...' },
    ],
    enforcer_seats_used: [],
    flags: {},
  } as unknown as DebateCheckpoint);
  const summaryNote = (scoreCp.enforcer_state?.review_notes || []).find(n => n.startsWith('WAVE AC E-4L SUMMARY:'));
  assert.equal(
    summaryNote,
    'WAVE AC E-4L SUMMARY: e4l_layer_a_held=1; e4l_agree_held=1; e4l_semantic_held=1; e4l_code_sb_assembled=1',
  );
});

test('WAC-8: runRereadAndGate Send-Back adverse CHANGE TO rejected under E4a when kjvMap + rounds lack substantive 4 layers', () => {
  const outcome: JudgeSeatOutcome = {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen4max',
    raw_text: 'D1 vs C2 (Matthew 1:20): UNDERDETERMINED -- competing readings.',
    framework_verdict: 'HELD',
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_uncured: 0,
    drv_items: [],
    removed: false,
  };
  const sbRes = runRereadAndGate(
    outcome,
    [{ sid: 'S1', rule: 'E-COL', line: 'D1 vs C2 (Matthew 1:20): UNDERDETERMINED -- competing readings.' }],
    'SENDBACK: S1 || CHANGE TO: D1 vs C2 (Matthew 1:20): DEFENDER LINK BROKEN -- bare break with no layers || bare reason',
    null,
    [],
    'ODV1-test',
    'panel',
    { rounds: { CR1: SYNTHETIC_ROUNDS_TEXT }, kjvMap: LIVE_29_KJV_MAP, kjvWordMap: G4905_KJV_WORD_MAP },
  );
  assert.ok(
    sbRes.logs.some(l => l.cure_status === 'UNCURED' && /E4a Send-Back adverse CHANGE TO/.test(String(l.cure_reason || ''))),
    'E4a: unlayered Send-Back adverse CHANGE TO must be rejected UNCURED',
  );
});

const GOOD_FOUR_LAYER_PROOF =
  '[L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost." | ' +
  '[L2] gennao (G1080; KJV: begat, born, conceived) | ' +
  '[L3] Romans 1:3 "made of the seed of David according to the flesh" | ' +
  '[L4] Reading Matthew 1:20 alongside Romans 1:3 and G1080 shows Joseph is addressed as husband while Davidic flesh runs through the named seed.';

test('WAC-9 (DEF-WAC1-1): ENFORCER_FOLLOWUP_RULES requires 4 layers on K-S3 AGREE/DISAGREE and stageEnforcers hydrates kjvMap+kjvWordMap for ks3Audit', async () => {
  assert.ok(/\[L1\]/.test(ENFORCER_FOLLOWUP_RULES) && /\[L4\]/.test(ENFORCER_FOLLOWUP_RULES), 'ENFORCER_FOLLOWUP_RULES must instruct [L1]..[L4]');
  assert.ok(/BOTH AGREE and DISAGREE/i.test(ENFORCER_FOLLOWUP_RULES), 'ENFORCER_FOLLOWUP_RULES must bind both AGREE and DISAGREE');

  const ks3Seat: JudgeSeatOutcome = {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen4max',
    raw_text: 'RESULT: DEFENDER WINS -- Holds.',
    framework_verdict: 'HELD',
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_uncured: 0,
    drv_items: [
      {
        rule: 'K-S3',
        link: 'D1',
        line: 'NOT HELD -- withdrawn footing on Matthew 1:20',
        response_line: 'STANDS WITHOUT IT because Matthew 1:20 and Romans 1:3 stand.',
        live: true,
        status: 'CURED',
      } as unknown as JudgeSeatOutcome['drv_items'][number],
    ],
    removed: false,
  };
  const cp = {
    run_token: 'ODV1-wac9',
    topic: 'Did Christ have a biological father?',
    rounds: { CR1: SYNTHETIC_ROUNDS_TEXT },
    verse_sheets: {},
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 8000 },
      enforcer2: { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', max_tokens: 8000 },
      judges: [],
      alternates: [],
    },
    panel_judgments: [ks3Seat],
    call_costs: [],
    enforcer_log: [],
    enforcer_state: { review_notes: [] },
    flags: {},
  } as unknown as DebateCheckpoint;

  let versesQueried = 0;
  let wordMapQueried = 0;
  const transports: OrchestratorTransports = {
    db: {
      readVersesByRefs: async refs => {
        versesQueried += refs.length;
        return refs
          .map(r => {
            const txt = LIVE_29_KJV_MAP.get(`${r.book} ${r.chapter}:${r.verse}`.toLowerCase());
            return txt ? { book: r.book, chapter: r.chapter, verse: r.verse, text: txt } : null;
          })
          .filter(Boolean) as Array<{ book: string; chapter: number; verse: number; text: string }>;
      },
      readKjvWordMapByStrongs: async tags => {
        wordMapQueried += tags.length;
        const out: Record<string, string[]> = {};
        for (const t of tags) {
          if (G4905_KJV_WORD_MAP[t]) out[t] = G4905_KJV_WORD_MAP[t];
        }
        return out;
      },
    } as OrchestratorTransports['db'],
    llm: {
      call: async () => ({
        text: `ENFORCER: K1.1 -- DISAGREE -- NEEDS: YES -- ${GOOD_FOUR_LAYER_PROOF}`,
        prompt_tokens: 100,
        completion_tokens: 50,
      }),
    },
  };

  const out = await stageEnforcers(cp, transports);
  assert.ok(versesQueried > 0, 'stageEnforcers must hydrate kjvMap for K-S3 reply');
  assert.ok(wordMapQueried > 0, 'stageEnforcers must hydrate kjvWordMap for K-S3 reply');
  const kRow = out.enforcer_log.find(l => l.item === 'K1.1');
  assert.ok(kRow, 'K1.1 enforcer log row must exist');
  assert.equal(kRow!.cure_status, 'DISAGREE', `Compliant 4-layer K-S3 DISAGREE must pass, got: ${JSON.stringify(kRow)}`);
});

test('WAC-10 (DEF-WAC1-2): parseEs2SemanticEntailment & runEs2Adjudicate normalize seat-first, base-ID, and ITEM-prefixed OPPOSES/NON_SEQUITUR replies without bypass', () => {
  const s2Ids = [{ id: 'B1.1', seat: 'qwen4max', rule: 'E-COL', item: 'B1.1', flagged_line: 'D1 vs C2: DEFENDER LINK BROKEN' }];
  const baseRows = [
    {
      seat: 'qwen4max',
      item: 'B1.1',
      rule: 'E-COL',
      flagged_line: 'D1 vs C2: DEFENDER LINK BROKEN',
      cure_status: 'DISAGREE',
      cure_reason: `ENFORCER DISAGREE (right: UNDERDETERMINED): ${GOOD_FOUR_LAYER_PROOF} (judge wrote DEFENDER LINK BROKEN)`,
    },
  ];
  const adversarialReplies = [
    `ENFORCER: qwen4max (B1.1) -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: OPPOSES -- ${GOOD_FOUR_LAYER_PROOF}`,
    `ENFORCER: B1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: NON_SEQUITUR -- ${GOOD_FOUR_LAYER_PROOF}`,
    `ENFORCER: ITEM B1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: OPPOSES -- ${GOOD_FOUR_LAYER_PROOF}`,
  ];
  for (const rep of adversarialReplies) {
    const parsedMap = parseEs2SemanticEntailment(rep, s2Ids);
    assert.ok(
      parsedMap['B1.1'] === 'OPPOSES' || parsedMap['B1.1'] === 'NON_SEQUITUR',
      `parseEs2SemanticEntailment must map "${rep.slice(0, 45)}" to B1.1, got ${JSON.stringify(parsedMap)}`,
    );
    const adj = runEs2Adjudicate({
      scope: 'panel',
      s2_build: [{ ids: s2Ids }],
      s2_responses: [{ choices: [{ message: { content: rep } }] }],
      rows: baseRows,
      roundsText: SYNTHETIC_ROUNDS_TEXT,
      kjvMap: LIVE_29_KJV_MAP,
      kjvWordMap: G4905_KJV_WORD_MAP,
      primary_family: 'openai',
      s2_family: 'grok',
      primary_model: 'gpt-6.2-sol',
      s2_model: 'grok-4.7',
    });
    assert.equal(adj.es2.confirmed, 0, `Adversarial reply must NOT confirm: ${rep.slice(0, 45)}`);
    assert.equal(adj.es2.semantic_held, 1, `Adversarial reply must increment semantic_held: ${rep.slice(0, 45)}`);
    assert.equal(adj.rows[0].cure_status, 'HELD');
  }
  const goodRep = `ENFORCER: qwen4max (B1.1) -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: SUPPORTED -- ${GOOD_FOUR_LAYER_PROOF}`;
  const goodAdj = runEs2Adjudicate({
    scope: 'panel',
    s2_build: [{ ids: s2Ids }],
    s2_responses: [{ choices: [{ message: { content: goodRep } }] }],
    rows: baseRows,
    roundsText: SYNTHETIC_ROUNDS_TEXT,
    kjvMap: LIVE_29_KJV_MAP,
    kjvWordMap: G4905_KJV_WORD_MAP,
    primary_family: 'openai',
    s2_family: 'grok',
    primary_model: 'gpt-6.2-sol',
    s2_model: 'grok-4.7',
  });
  assert.equal(goodAdj.es2.confirmed, 1, 'Seat-first SUPPORTED with valid 4 layers must confirm cleanly');
});

test('WAC-11 (DEF-WAC1-3 & DEF-WAC1-4): live stagePanelCuring E4a wiring, evaluateHoldUnaUnd fourLayerCheck wiring, and non-E-LAY Gate adverse CHANGE TO gating + kjvWordMap forwarding', async () => {
  // 1. DEF-WAC1-3: live stagePanelCuring hydrates kjvMap+kjvWordMap and rejects bare adverse Cure CHANGE TO
  const cureCp = {
    run_token: 'ODV1-wac11-cure',
    topic: 'Did Christ have a biological father?',
    rounds: { CR1: SYNTHETIC_ROUNDS_TEXT },
    verse_sheets: {
      D1: [
        { book: 'Matthew', chapter: 1, verse: 20, text: LIVE_29_KJV_MAP.get('matthew 1:20')! },
        { book: 'Romans', chapter: 1, verse: 3, text: LIVE_29_KJV_MAP.get('romans 1:3')! },
      ],
    },
    seats: {
      judges: [{ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4max', max_tokens: 8000 }],
      alternates: [],
    },
    panel_judgments: [
      {
        seat: 'qwen4max',
        fam: 'qwen',
        api_model: 'qwen4max',
        raw_text: 'D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- unlayered.',
        framework_verdict: 'BROKEN',
        verdict_tag: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 1,
        challenger_conceded_links: 0,
        drv_uncured: 1,
        drv_items: [
          {
            rule: 'K-B',
            link: 'D1',
            line: 'D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- unlayered.',
            why: 'needs ground',
            live: true,
            status: 'UNCURED',
          },
        ],
        removed: false,
      },
    ],
    call_costs: [],
    enforcer_log: [],
    enforcer_state: { review_notes: [] },
    flags: { cure_trial_resend: false },
  } as unknown as DebateCheckpoint;

  const cureOut = await stagePanelCuring(cureCp, {
    db: {
      readKjvWordMapByStrongs: async () => G4905_KJV_WORD_MAP,
    } as OrchestratorTransports['db'],
    llm: {
      call: async () => ({
        text:
          'D1: CHANGE TO: D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- ' +
          '[L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost." | ' +
          '[L2] gennao (G1080; KJV: conceived) | ' +
          '[L3] Romans 1:3 "made of the seed of David according to the flesh" | ' +
          '[L4] Reading Matthew 1:20 with Romans 1:3 leaves room for the alternative reading.',
        prompt_tokens: 50,
        completion_tokens: 40,
      }),
    },
  });
  assert.ok(
    cureOut.panel_judgments[0].drv_items.some(
      it => it.status === 'UNCURED' && /E4a Cure adverse CHANGE TO/.test(String(it.why || '')),
    ),
    'DEF-WAC1-3: live stagePanelCuring must reject bar-restating adverse Cure CHANGE TO under E4a',
  );

  // 2. DEF-WAC1-4(a): runRereadAndGate passes fourLayerCheck into evaluateHoldUnaUnd
  const sbUnaOutcome: JudgeSeatOutcome = {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen4max',
    raw_text: 'D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- bare.',
    framework_verdict: 'HELD',
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_uncured: 0,
    drv_items: [],
    removed: false,
  };
  const unaRes = runRereadAndGate(
    sbUnaOutcome,
    [
      {
        sid: 'S1',
        rule: 'E-HOLD-UNA',
        line: 'D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- bare.',
        und: { kind: 'E-HOLD-UNA' },
      },
    ],
    'SENDBACK: S1 || CHANGE TO: D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- bare break with no layers || no layers',
    null,
    [],
    'ODV1-wac11-una',
    'panel',
    { rounds: { CR1: SYNTHETIC_ROUNDS_TEXT }, kjvMap: LIVE_29_KJV_MAP, kjvWordMap: G4905_KJV_WORD_MAP },
  );
  assert.ok(
    unaRes.logs.some(
      l => l.rule === 'E-HOLD-UNA' && l.cure_status === 'UNCURED' && /E4a adverse CHANGE TO/.test(String(l.cure_reason || '')),
    ),
    'DEF-WAC1-4(a): evaluateHoldUnaUnd must reject unlayered adverse CHANGE TO via fourLayerCheck in runRereadAndGate',
  );

  // 3. DEF-WAC1-4(b): non-E-LAY Gate adverse CHANGE TO rejected AND E-LAY forwards kjvWordMap
  const baseT1 = 'D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- open.';
  const nonLayGate = gateEvaluateReply(
    baseT1,
    [{ gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY', key: 'E-APPLY|S1', lines: [baseT1], live: true }],
    'GATE: G1 || CHANGE TO: D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- bare assertion with zero layers || bare',
    { CR1: SYNTHETIC_ROUNDS_TEXT },
    [],
    LIVE_29_KJV_MAP,
    G4905_KJV_WORD_MAP,
  );
  assert.equal(nonLayGate.res[0].cured, false, 'DEF-WAC1-4(b): bare zero-layer adverse Gate CHANGE TO must be rejected');
  assert.match(nonLayGate.res[0].why, /E4a Gate adverse CHANGE TO/i);
  assert.equal(nonLayGate.T1, baseT1, 'Rejected adverse Gate CHANGE TO must not mutate T1');

  const eLayWordMapGate = gateEvaluateReply(
    'D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- bare.',
    [
      {
        gid: 'G1',
        kind: 'LAYERS',
        src: 'E-LAY',
        key: 'E-LAY|D1 vs C1',
        lines: ['D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- bare.'],
        live: true,
        lay: { kind: 'ADVERSE-COL' },
      },
    ],
    'GATE: G1 || CHANGE TO: D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L2] synerchomai (G4905, "cohabit (conjugally)") | [L3] Luke 1:34 "seeing I know not a man" -- DECIDES [L4]: "Reading Matthew 1:18 with Luke 1:34 proves conjugal cohabitation had not occurred." -- FROM: [L1] Matthew 1:18 | [L3] Luke 1:34 || added layers',
    { CR1: SYNTHETIC_ROUNDS_TEXT },
    [],
    LIVE_29_KJV_MAP,
    G4905_KJV_WORD_MAP,
  );
  assert.equal(eLayWordMapGate.res[0].cured, false, 'DEF-WAC1-4(c): gateEvaluateReply must forward kjvWordMap into eLayGateCure2024 to reject outside-lexicon G4905 gloss');
});

test('WAC-12 (DEF-WAC1-5a): pre-panel E-ASSUME, E-PRESS, E-SYN, and E-CLOSECON enforce Layer A four-layer substance and matching prompts', async () => {
  // 1. Prompts for E-ASSUME / E-PRESS require four-layer proof
  const acxBuilt = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-wac12' },
    resolve_seats: { enforcer: { api_model: 'gpt-6.2-sol', max_tokens: 8000 } },
    rounds: {
      cr1: SYNTHETIC_ROUNDS_TEXT,
      cr3: 'LINK 1: Supported by Matthew 1:20 "Joseph, thou son of David" and Romans 1:3 "made of the seed of David according to the flesh".',
      gr2:
        'UNSUPPORTED-L4 PREMISES\n' +
        '1. LINK 1 -- Quote [CR1]: "Joseph was of the house of David" Charge: ASSUMES: Joseph begat Jesus -- ROWS GIVE: Matthew 1:20\n' +
        'PRESSED WITH: Matthew 1:20 "Joseph, thou son of David" -- MEANS: Joseph is named father.',
      dr3: 'LINK 1: Challenger link.',
    },
  })[0];
  assert.equal(acxBuilt.acx_skip, false);
  if (!acxBuilt.acx_skip) {
    assert.ok(/RULE FOUR-LAYER PROOF \(E-ASSUME\)/.test(acxBuilt.body.messages[1].content));
    assert.ok(/RULE FOUR-LAYER PROOF \(E-PRESS\)/.test(acxBuilt.body.messages[1].content));
  }

  // 2. stagePrePanelAssumeAndSyn holds bare E-ASSUME / E-PRESS / E-SYN and passes 4-layer replies
  const cpPre = {
    run_token: 'ODV1-wac12-pre',
    topic: 'Did Christ have a biological father?',
    rounds: {
      CR1: SYNTHETIC_ROUNDS_TEXT,
      CR2: 'I grant that Matthew 1:16 uses a passive verb.',
      CR3: 'LINK 1: Supported by Matthew 1:20 "Joseph, thou son of David" and Romans 1:3 "made of the seed of David according to the flesh".',
      CR4: 'LINK 1: Closing statement.',
      DR1: 'Challenger R1.',
      DR2:
        'UNSUPPORTED-L4 PREMISES\n' +
        '1. LINK 1 -- Quote [CR1]: "Joseph was of the house of David" Charge: ASSUMES: Joseph begat Jesus -- ROWS GIVE: Matthew 1:20\n' +
        'PRESSED WITH: Matthew 1:20 "Joseph, thou son of David" -- MEANS: Joseph is named father.',
      DR3: 'LINK 1: Challenger link.',
      DR4: 'LINK 1: Challenger close.',
    },
    synthesis: 'The defender granted that Matthew 1:16 uses a passive verb in CR2.',
    verse_sheets: {
      D1: [
        { book: 'Matthew', chapter: 1, verse: 20, text: LIVE_29_KJV_MAP.get('matthew 1:20')! },
        { book: 'Romans', chapter: 1, verse: 3, text: LIVE_29_KJV_MAP.get('romans 1:3')! },
      ],
    },
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 8000 },
      enforcer2: { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', max_tokens: 8000 },
      synthesis: { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4max', max_tokens: 8000 },
    },
    call_costs: [],
    enforcer_log: [],
    enforcer_state: { cec_log: [], jcc_log: [], acx_log: [], press_checks: [], m524_vq: [], sb_items: [], alt_tried: [], drv_removed: [], review_notes: [] },
    flags: { assume_enforce: true, close_enforcer_llm: true },
  } as unknown as DebateCheckpoint;

  const preBare = await stagePrePanelAssumeAndSyn(cpPre, {
    db: {} as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        if (req.stage === 'ASSUME_CHECK') {
          return {
            text:
              'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Joseph begat Jesus" -- NOT STATED -- bare prose without layers.\n' +
              'PRESS-CHECK: DEFENDER PREMISE 1 -- Matthew 1:20 -- FOOTED -- bare prose without layers.',
            prompt_tokens: 50,
            completion_tokens: 30,
          };
        }
        return {
          text: 'ENFORCER: Y1.1 -- AGREE -- RIGHT: TRUE -- bare synthesis prose without layers.',
          prompt_tokens: 50,
          completion_tokens: 20,
        };
      },
    },
  });
  assert.equal(preBare.assume_check?.both_not_stated?.length, 0, 'Bare E-ASSUME NOT STATED must be HELD out of both_not_stated');
  assert.equal(preBare.enforcer_log.find(l => l.rule === 'E-ASSUME')?.cure_status, 'HELD');
  assert.equal(preBare.enforcer_log.find(l => l.rule === 'E-PRESS')?.cure_status, 'HELD');
  assert.equal(preBare.enforcer_log.find(l => l.rule === 'E-SYN')?.cure_status, 'HELD');

  const preGood = await stagePrePanelAssumeAndSyn(cpPre, {
    db: {} as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        if (req.stage === 'ASSUME_CHECK') {
          return {
            text:
              `ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Joseph begat Jesus" -- NOT STATED -- ${GOOD_FOUR_LAYER_PROOF}\n` +
              `PRESS-CHECK: DEFENDER PREMISE 1 -- Matthew 1:20 -- FOOTED -- ${GOOD_FOUR_LAYER_PROOF}`,
            prompt_tokens: 50,
            completion_tokens: 60,
          };
        }
        return {
          text: `ENFORCER: Y1.1 -- AGREE -- RIGHT: TRUE -- ${GOOD_FOUR_LAYER_PROOF}`,
          prompt_tokens: 50,
          completion_tokens: 50,
        };
      },
    },
  });
  assert.equal(preGood.assume_check?.both_not_stated?.length, 1, '4-layer E-ASSUME NOT STATED passes into both_not_stated');
  assert.equal(preGood.enforcer_log.find(l => l.rule === 'E-ASSUME')?.cure_status, 'NOT STATED');
  assert.equal(preGood.enforcer_log.find(l => l.rule === 'E-PRESS')?.cure_status, 'FOOTED');
  assert.equal(preGood.enforcer_log.find(l => l.rule === 'E-SYN')?.cure_status, 'CURED');

  // 3. E-CLOSECON holds bare CONFIRMED and confirms 4-layer CONFIRMED (while appending prompt cleanly)
  const cpClose = {
    ...cpPre,
    rounds: {
      ...cpPre.rounds,
      CR1: `${SYNTHETIC_ROUNDS_TEXT}\nLINK 1: Joseph begat the child during espousal.`,
      CR4: 'LINK 1: Joseph never begat the child in this closing revision.',
    },
  } as unknown as DebateCheckpoint;
  let sawClosePromptAppendix = false;
  const closeBareDef = await stagePrePanelCloseDef(cpClose, {
    db: {} as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        if (/RULE FOUR-LAYER PROOF \(E-CLOSECON\)/.test(req.messages[req.messages.length - 1]?.content || '')) {
          sawClosePromptAppendix = true;
        }
        return {
          text: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "Joseph begat the child during espousal." -- CLOSING [CR4] "Joseph never begat the child in this closing revision." -- Bare reversal without layers.',
          prompt_tokens: 50,
          completion_tokens: 30,
        };
      },
    },
  });
  assert.equal(sawClosePromptAppendix, true, 'stagePrePanelCloseDef must append E-CLOSECON four-layer prompt rule');
  const closeBareChal = await stagePrePanelCloseChal(
    closeBareDef,
    {
      db: {} as OrchestratorTransports['db'],
      llm: { call: async () => ({ text: 'CLOSE-CONTRADICTION: NONE', prompt_tokens: 10, completion_tokens: 5 }) },
    },
    { grokSettleDelayMs: 0, sleepFn: async () => {} },
  );
  assert.equal(closeBareChal.close_enforcer?.confirmed?.length, 0, 'Bare E-CLOSECON CONFIRMED must be HELD out of confirmed');
  assert.ok(
    closeBareChal.enforcer_log.some(l => l.rule === 'E-CLOSECON' && l.cure_status === 'HELD'),
    'Bare E-CLOSECON row must log cure_status=HELD',
  );
});

test('WAC-13 (DEF-WAC1-5b & Cleanup #3): E-REREAD runs independent second-family pkgES2 Layer B (holding on OPPOSES, routing to Gate on SUPPORTED) and failover primary seat excludes executing family', async () => {
  // Cleanup #3: resolveEnforcerSecondSampleChain excludes ACTUAL executing failover seat family
  const chainCp = {
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7' },
    },
  } as unknown as DebateCheckpoint;
  const failoverSeat: ModelSeatConfig = { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7' };
  const secondAfterFailover = resolveEnforcerSecondSampleChain(chainCp, failoverSeat);
  assert.ok(
    secondAfterFailover.every(s => String(s.family || s.fam).toLowerCase() !== 'grok'),
    'resolveEnforcerSecondSampleChain must exclude executing failover primary family (grok)',
  );

  // DEF-WAC1-5b: E-REREAD Layer B pkgES2 live wiring
  const makeRrCp = (): DebateCheckpoint =>
    ({
      run_token: 'ODV1-wac13-rr',
      topic: 'Did Christ have a biological father?',
      rounds: { CR1: SYNTHETIC_ROUNDS_TEXT },
      verse_sheets: {
        D1: [
          { book: 'Matthew', chapter: 1, verse: 20, text: LIVE_29_KJV_MAP.get('matthew 1:20')! },
          { book: 'Romans', chapter: 1, verse: 3, text: LIVE_29_KJV_MAP.get('romans 1:3')! },
        ],
      },
      seats: {
        enforcer: { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 8000 },
        enforcer2: { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', max_tokens: 8000 },
        judges: [{ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4max', max_tokens: 8000 }],
        alternates: [],
      },
      panel_judgments: [
        {
          seat: 'qwen4max',
          fam: 'qwen',
          api_model: 'qwen4max',
          raw_text: 'RESULT: DEFENDER WINS -- Holds.\nCLAUSE: HELD-1 -- n=1 w=0 k=0\nDEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0\nCONCEDED LINKS: 0\nCHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0\nCHALLENGER CONCEDED LINKS: 0',
          framework_verdict: 'HELD',
          verdict_tag: 'HELD',
          engine_result_word: 'DEFENDER WINS',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0,
          challenger_conceded_links: 0,
          drv_uncured: 0,
          drv_items: [],
          removed: false,
        },
      ],
      pending_sendback_results: [
        {
          seat: 'qwen4max',
          sb_items: [
            {
              sid: 'S1',
              rule: 'E-RES',
              line: 'RESULT: DEFENDER WINS -- Holds.',
              why: '(right: UNDERDETERMINED) clashes with record',
            },
          ],
          sb_reply: 'SENDBACK: S1 || CHANGE TO: RESULT: CHALLENGER WINS -- Bad change. || Revised.',
          sb_messages: [],
          tail: '',
        },
      ],
      call_costs: [],
      enforcer_log: [],
      enforcer_state: { review_notes: [] },
      flags: { reread_enabled: true },
    }) as unknown as DebateCheckpoint;

  // Case A: second-family PANEL_REREAD_ES2_SEM returns ENTAILMENT: OPPOSES -> HELD & NOT routed to Gate
  const stagesOpp: string[] = [];
  const resOpp = await stageRereadAndGate(makeRrCp(), {
    db: {} as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        stagesOpp.push(req.stage);
        if (req.stage === 'PANEL_REREAD') {
          return {
            text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${GOOD_FOUR_LAYER_PROOF}`,
            prompt_tokens: 50,
            completion_tokens: 40,
          };
        }
        if (req.stage === 'PANEL_REREAD_ES2_SEM') {
          return {
            text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: OPPOSES -- ${GOOD_FOUR_LAYER_PROOF}`,
            prompt_tokens: 50,
            completion_tokens: 40,
          };
        }
        return { text: 'GATE: G1 || KEEP || Keeping.', prompt_tokens: 10, completion_tokens: 10 };
      },
    },
  });
  assert.ok(stagesOpp.includes('PANEL_REREAD_ES2_SEM'), 'E-REREAD must invoke independent second-family PANEL_REREAD_ES2_SEM');
  assert.ok(!resOpp.enforcer_log.some(r => r.rule === 'E-GATE'), 'Layer B OPPOSES hold on E-REREAD must block routing E-REREAD to E-GATE');
  const oppRow = resOpp.enforcer_log.find(r => r.rule === 'E-REREAD');
  assert.equal(oppRow?.cure_status, 'HELD');
  assert.match(String(oppRow?.cure_reason || ''), /E-4L-SEMANTIC-HELD/i);

  // Case B: second-family PANEL_REREAD_ES2_SEM confirms ENTAILMENT: SUPPORTED -> routes to PANEL_GATE cleanly
  const stagesSup: string[] = [];
  const resSup = await stageRereadAndGate(makeRrCp(), {
    db: {} as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        stagesSup.push(req.stage);
        if (req.stage === 'PANEL_REREAD') {
          return {
            text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${GOOD_FOUR_LAYER_PROOF}`,
            prompt_tokens: 50,
            completion_tokens: 40,
          };
        }
        if (req.stage === 'PANEL_REREAD_ES2_SEM') {
          return {
            text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ENTAILMENT: SUPPORTED -- ${GOOD_FOUR_LAYER_PROOF}`,
            prompt_tokens: 50,
            completion_tokens: 40,
          };
        }
        return {
          text: 'GATE: G1 || CHANGE TO: RESULT: UNDERDETERMINED -- Corrected. || Fixed.',
          prompt_tokens: 50,
          completion_tokens: 20,
        };
      },
    },
  });
  assert.ok(stagesSup.includes('PANEL_REREAD_ES2_SEM') && stagesSup.includes('PANEL_GATE'), 'Layer B SUPPORTED on E-REREAD must route pkgDLU to PANEL_GATE');
  assert.equal(resSup.panel_judgments[0].engine_result_word, 'UNDERDETERMINED');
});
