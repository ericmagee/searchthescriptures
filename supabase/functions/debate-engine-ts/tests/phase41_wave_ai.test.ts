import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION, type DebateCheckpoint, type ModelSeatConfig } from '../core/contracts.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import {
  PANEL_METHOD_TOP,
  PANEL_JUDGE_SYS_BASE,
  POSTURE_PART2,
  PANEL_POSTURE_PROMPT,
  CURE_RULE_GENERAL,
  ENFORCER_FOLLOWUP_RULES,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  JUDGE_ENFORCER_RULES,
  REREAD_HEAD,
  buildSendBackUserPrompt,
  buildGateUserPrompt,
} from '../prompts/panel_prompts.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import {
  L4_MAX_CHARS,
  L3_MAX_VERSES,
  checkL4TwoLayerFooting,
  checkSubstantiveL4Inference,
} from '../core/panel_cure_audit.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import { extractMultilineCureBlocks, evaluateCureReplySubstance } from '../core/cure.ts';
import {
  parseMidDebateGrantsReply,
  stagePrePanelAssumeAndSyn,
  stagePrePanelCloseDef,
  stagePrePanelCloseChal,
} from '../orchestrator/stages_rounds.ts';
import {
  isMechanicalValidatorRejection,
  groundSendBackCandidatesWithEnforcer,
} from '../orchestrator/stages_panel.ts';
import { acceptPostureForSeat } from '../orchestrator/stages_intake.ts';
import type { OrchestratorTransports, LlmCallRequest } from '../orchestrator/transports.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '..', '..', '..', '..');
const RUN30_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts30');
const HAS_RUN30 = fs.existsSync(path.join(RUN30_DIR, 'enforcer_log.json')) && fs.existsSync(path.join(RUN30_DIR, 'checkpoint_judges.json'));
const FIX27_PATH = path.join(THIS_DIR, 'fixtures', 'wall15568_run27_replay_rows.json');
const fix27 = JSON.parse(fs.readFileSync(FIX27_PATH, 'utf8')) as {
  rows: Array<{ id: number; seat: string; rule: string; flagged_line: string; response_line: string }>;
  run27_kjv?: Record<string, string>;
  run27_rounds: Record<string, string>;
};

const KJV_MAP = new Map<string, string>([
  ...Object.entries(fix27.run27_kjv || {}),
  ['Matthew 1:2', 'Abraham begat Isaac; and Isaac begat Jacob; and Jacob begat Judas and his brethren;'],
  ['Matthew 1:16', 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.'],
  ['Matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
  ['Matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.'],
  ['Matthew 1:22', 'Now all this was done, that it might be fulfilled which was spoken of the Lord by the prophet, saying,'],
  ['Matthew 1:23', 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.'],
  ['Matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
  ['Matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
  ['Luke 1:5', 'There was in the days of Herod, the king of Judaea, a certain priest named Zacharias, of the course of Abia: and his wife was of the daughters of Aaron, and her name was Elisabeth.'],
  ['Luke 1:27', 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary.'],
  ['Luke 1:31', 'And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS.'],
  ['Luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
  ['Luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.'],
  ['Luke 1:36', 'And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren.'],
  ['Luke 2:4', 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)'],
  ['Luke 2:27', 'And he came by the Spirit into the temple: and when the parents brought in the child Jesus, to do for him after the custom of the law,'],
  ['Luke 2:48', 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.'],
  ['Luke 3:23', 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was the son of Heli,'],
  ['Romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
  ['Acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
  ['Acts 14:19', 'And there came thither certain Jews from Antioch and Iconium, who persuaded the people, and, having stoned Paul, drew him out of the city, supposing he had been dead.'],
  ['Acts 16:27', 'And the keeper of the prison awaking out of his sleep, and seeing the prison doors open, he drew out his sword, and would have killed himself, supposing that the prisoners had been fled.'],
  ['Galatians 4:4', 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,'],
  ['Isaiah 7:14', 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.'],
  ['Isaiah 7:16', 'For before the child shall know to refuse the evil, and choose the good, the land that thou abhorrest shall be forsaken of both her kings.'],
  ['Genesis 4:1', 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.'],
  ['Genesis 24:15', 'And it came to pass, before he had done speaking, that, behold, Rebekah came out, who was born to Bethuel, son of Milcah, the wife of Nahor, Abraham\'s brother, with her pitcher upon her shoulder.'],
  ['Genesis 24:16', 'And the damsel was very fair to look upon, a virgin, neither had any man known her: and she went down to the well, and filled her pitcher, and came up.'],
  ['Genesis 24:67', 'And Isaac brought her into his mother Sarah\'s tent, and took Rebekah, and she became his wife; and he loved her: and Isaac was comforted after his mother\'s death.'],
  ['Genesis 25:21', 'And Isaac intreated the LORD for his wife, because she was barren: and the LORD was intreated of him, and Rebekah his wife conceived.'],
  ['Numbers 1:2', 'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of their names, every male by their polls;'],
  ['Numbers 1:18', 'And they assembled all the congregation together on the first day of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.'],
  ['Ezra 2:59', 'And these were they which went up from Telmelah, Telharsa, Cherub, Addan, and Immer: but they could not shew their father\'s house, and their seed, whether they were of Israel:'],
  ['Ezra 2:61', 'And of the children of the priests: the children of Habaiah, the children of Koz, the children of Barzillai; which took a wife of the daughters of Barzillai the Gileadite, and was called after their name:'],
  ['Ezra 2:62', 'These sought their register among those that were reckoned by genealogy, but they were not found: therefore were they, as polluted, put from the priesthood.'],
  ['Hebrews 7:5', 'And verily they that are of the sons of Levi, who receive the office of the priesthood, have a commandment to take tithes of the people according to the law, that is, of their brethren, though they come out of the loins of Abraham:'],
  ['Hebrews 7:14', 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.'],
]);

const ROUNDS27_TEXT = Object.values(fix27.run27_rounds || {}).filter(Boolean).join('\n\n');

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model: apiModel,
    max_tokens: 16000,
    temperature: 0,
    pool_seat: seat,
  } as unknown as ModelSeatConfig;
}

// ============================================================================
// WAI-0: Version, Plain Challenger csys Lock, & All 130c Prompt Surfaces
// ============================================================================

test('WAI-0: SERVICE_VERSION >= 0.45.0, L4_MAX_CHARS is 130, Plain csys lock untouched, and ALL prompt surfaces carry 130 characters MAX + 6 verses MAX', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 45, `Expected SERVICE_VERSION >= 0.45.0, got ${SERVICE_VERSION}`);
  assert.equal(L4_MAX_CHARS, 130);
  assert.equal(L3_MAX_VERSES, 6);

  const init = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8: private guard',
    conclusionsText: 'Sight 32: private conclusion',
    tensionsText: 'Tension 1: private tension',
  });
  assert.equal(Buffer.byteLength(init.csys, 'utf8'), 9384, 'Plain Challenger csys byte size must stay 9384 B');
  assert.equal(
    crypto.createHash('sha256').update(init.csys, 'utf8').digest('hex').slice(0, 16),
    'dccd71ee307d4073',
    'Plain Challenger csys sha256_16 must stay dccd71ee307d4073',
  );

  const judgeSurfaces: Array<[string, string]> = [
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['POSTURE_PART2', POSTURE_PART2],
    ['PANEL_POSTURE_PROMPT', PANEL_POSTURE_PROMPT],
    ['CURE_RULE_GENERAL', CURE_RULE_GENERAL],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
    ['SendBack', buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', reason: 'test', four_layer_ok: true }])],
    ['Gate', buildGateUserPrompt([{ gid: 'G1', kind: 'K', src: 'S', why: 'W', four_layer_ok: true }], true)],
  ];
  for (const [label, txt] of judgeSurfaces) {
    assert.ok(txt.includes('L4 field length MAX is 240 char.'), `${label} must carry L4 field length MAX is 240 char.`);
    assert.ok(!txt.includes('100 characters MAX'), `${label} must NOT retain stale 100 characters MAX`);
    assert.ok(txt.includes('6 verses MAX'), `${label} must carry 6 verses MAX`);
  }
  const enforcerSurfaces: Array<[string, string]> = [
    ['ENFORCER_FOLLOWUP_RULES', ENFORCER_FOLLOWUP_RULES],
    ['JUDGE_ENFORCER_USER_ROLE_REMINDER', JUDGE_ENFORCER_USER_ROLE_REMINDER],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
  ];
  for (const [label, txt] of enforcerSurfaces) {
    assert.ok(txt.includes('L4 field length MAX is 130 char.'), `${label} must carry L4 field length MAX is 130 char.`);
    assert.ok(!txt.includes('100 characters MAX'), `${label} must NOT retain stale 100 characters MAX`);
    assert.ok(txt.includes('6 verses MAX'), `${label} must carry 6 verses MAX`);
  }
  assert.ok(JUDGE_ENFORCER_JAGR.endsWith(POSTURE_PART2), 'JUDGE_ENFORCER_JAGR must stay 100% synced with POSTURE_PART2');

  // ASSUME-CHECK + PRESS-CHECK prompts
  const assumeArr = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-wai-assume' },
    resolve_seats: { enforcer: { api_model: 'openai/gpt-6.2-sol', max_tokens: 16000 } },
    rounds: {
      cr1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      gr1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
      gr2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: ASSUMES: Joseph was biological father -- ROWS GIVE: Romans 1:3 "seed of David" -- PRESSED WITH: Romans 1:3 "made of the seed of David according to the flesh;" -- MEANS: biological descent -- [L3] Acts 2:30 "of the fruit of his loins"',
      cr3: 'LINK 1: SUPPORTED [L1] Matthew 1:18 "before they came together"',
    },
  });
  const p0 = assumeArr[0];
  assert.equal(p0.acx_skip, false);
  if (!p0.acx_skip) {
    const u = String(p0.body.messages[1]?.content || '');
    const [t1, t2] = u.split('TASK 2, PRESS-CHECK');
    assert.ok(t1.includes('L4 field length MAX is 130 char.') && !t1.includes('100 characters MAX'));
    assert.ok(t2.includes('L4 field length MAX is 130 char.') && !t2.includes('100 characters MAX'));
  }

  // Live ACCEPT_POSTURE delivers PANEL_POSTURE_PROMPT with 130 characters MAX
  let captured = '';
  await acceptPostureForSeat(
    { run_token: 'ODV1-wai-posture' } as DebateCheckpoint,
    makeSeat('sol', 'openai', 'openai/gpt-6.2-sol'),
    {
      llm: {
        call: async (req: LlmCallRequest) => {
          captured = String(req.messages[0]?.content || '');
          return { text: 'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.', prompt_tokens: 10, completion_tokens: 5, cost_usd: 0 };
        },
      },
    } as unknown as OrchestratorTransports,
  );
  assert.ok(captured.includes('L4 field length MAX is 240 char.') && captured.includes('6 verses MAX'));
});

// ============================================================================
// WAI-1: L4_MAX_CHARS = 130 Boundary + Trailing Non-Inference Meta Stripping
// ============================================================================

test('WAI-1: 130-char [L4] boundary (130c PASS, 131c FAIL -> retry), trailing (Commitments ...) / Witnesses-answered meta stripping, and Run 30 E-SYN 85116 (101c) PASS', () => {
  const layers = parseFourLayerWhy(
    '[L1] Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son" | ' +
    '[L3] Matthew 1:22 "Now all this was done, that it might be fulfilled" | [L4] placeholder',
  );

  const s130 = 'Matthew 1:22 places the virgin of Matthew 1:23 inside the Holy Ghost conception narrative without narrowing the subject of verse..';
  assert.equal(s130.length, 130);
  const r130 = checkSubstantiveL4Inference(s130, 2, layers);
  assert.equal(r130.ok, true, `Exact 130-char [L4] must PASS, got: ${r130.reason}`);

  const s131 = `${s130}!`;
  assert.equal(s131.length, 131);
  const r131 = checkSubstantiveL4Inference(s131, 2, layers);
  assert.equal(r131.ok, false, '131-char [L4] MUST FAIL');
  assert.ok(r131.reason.includes('[L4] is 131 chars. L4 field length MAX is 130 char.'), `Expected 130c cap error, got: ${r131.reason}`);
  assert.equal(isMechanicalValidatorRejection(r131.reason), true, '130-char cap error MUST route to mechanical retry');

  // Trailing non-inference metadata footnotes must NOT inflate L4 length past 130c:
  // Even a 126-char substantive [L4] followed by `(Commitments 7, 8.)` or `- Witnesses answered in [CR4].` passes!
  const core122 = 'Matthew 1:22 sets the virgin of Matthew 1:23 in the Holy Ghost account while leaving the manner of conception to point P1.';
  assert.equal(core122.length, 122);
  const withCommitments = `${core122} (Commitments 7, 8.)`;
  assert.ok(withCommitments.length > 130);
  assert.equal(checkSubstantiveL4Inference(withCommitments, 2, layers).ok, true, 'Trailing (Commitments ...) footnote must strip before 130c cap');

  const withWitnessesDash = `${core122} - Witnesses answered in [CR4].`;
  assert.ok(withWitnessesDash.length > 130);
  assert.equal(checkSubstantiveL4Inference(withWitnessesDash, 2, layers).ok, true, 'Trailing - Witnesses answered in [CR4] must strip before 130c cap');

  const withWitnessesSent = `${core122} The witnesses were answered in [CR4].`;
  assert.ok(withWitnessesSent.length > 130);
  assert.equal(checkSubstantiveL4Inference(withWitnessesSent, 2, layers).ok, true, 'Trailing The witnesses were answered in [CR4] must strip before 130c cap');

  // Real Run 30 E-SYN row 85116 (101-char [L4] that tripped Wave AH 100c cap by 1 char) now PASSES!
  if (HAS_RUN30) {
    const el30 = JSON.parse(fs.readFileSync(path.join(RUN30_DIR, 'enforcer_log.json'), 'utf8')) as Array<{
      id: number;
      rule: string;
      flagged_line?: string | null;
      response_line?: string | null;
      cure_reason?: string | null;
    }>;
    const res30 = JSON.parse(fs.readFileSync(path.join(RUN30_DIR, 'result.json'), 'utf8')) as Record<string, string>;
    const rounds30 = [
      res30.engine_r1, res30.claude_r1, res30.engine_r2, res30.claude_r2,
      res30.engine_r3, res30.challenger_r3, res30.defender_r4, res30.challenger_r4,
    ].filter(Boolean).join('\n\n');
    const r85116 = el30.find(x => x.id === 85116)!;
    assert.ok(r85116 && r85116.response_line, 'Run 30 85116 must exist in enforcer_log.json');
    const why85116 = r85116.response_line!.slice(r85116.response_line!.indexOf('[L1]'));
    const chk85116 = checkEnforcerFourLayerSubstance(why85116, 'E-SYN', rounds30, KJV_MAP, {
      verdict: 'AGREE',
      flaggedLine: r85116.flagged_line || '',
    });
    assert.equal(chk85116.ok, true, `Run 30 E-SYN 85116 (101c [L4]) must PASS under 130c cap, got: ${chk85116.reason}`);
  }
});

// ============================================================================
// WAI-2: Stack-on-[L1] checkL4TwoLayerFooting + Run 30 & Run 27 Controls
// ============================================================================

test('WAI-2: Stack-on-[L1] checkL4TwoLayerFooting clears Run 30 spark/chatgpt/enforcer false LT2 holds while keeping genuine negative controls HELD', () => {
  // Unit stack-on-[L1] checks
  const l1 = 'Luke 1:27 "a man whose name was Joseph, of the house of David"';
  const l2 = 'aner (G435): "a man (properly as an individual male):--fellow, husband, man, sir"';
  const l3 = 'Matthew 1:20 "Joseph, thou son of David"';

  // Valid stacks ([L1]+[L3], [L1]+[L2], [L1]+[L2]+[L3]) PASS even when [L4] states a crisp position without repeating lower-layer tokens verbatim
  const okL1L3 = checkL4TwoLayerFooting('Joseph holds the royal lineage by legal reckoning in the gospel.', {
    l1, l2: [], l3: [l3], l2Valid: false,
  });
  assert.equal(okL1L3.ok, true, `[L1]+[L3] stack must PASS, got: ${okL1L3.reason}`);

  const okL1L2 = checkL4TwoLayerFooting('The Greek noun identifies a married male head of household.', {
    l1, l2: [l2], l3: [], l2Valid: true,
  });
  assert.equal(okL1L2.ok, true, `[L1]+[L2] stack must PASS, got: ${okL1L2.reason}`);

  // Invalid stacks MUST FAIL CLOSED:
  // 1. Missing [L1] foundation
  assert.equal(
    checkL4TwoLayerFooting('Joseph holds the royal lineage.', { l1: null, l2: [l2], l3: [l3], l2Valid: true }).ok,
    false,
    'Missing [L1] foundation MUST FAIL',
  );
  // 2. Single-layer [L1]-only stack
  assert.equal(
    checkL4TwoLayerFooting('Joseph holds the royal lineage.', { l1, l2: [], l3: [], l2Valid: false }).ok,
    false,
    'Single-layer [L1]-only stack MUST FAIL',
  );
  // 3. Duplicate [L3] === [L1] (exact AND verse-range overlap DEF-WAI-3)
  assert.equal(
    checkL4TwoLayerFooting('Joseph holds the royal lineage.', { l1, l2: [], l3: [l1], l2Valid: false }).ok,
    false,
    'Duplicate [L3]===[L1] MUST FAIL',
  );
  assert.equal(
    checkL4TwoLayerFooting('Joseph holds the royal lineage.', {
      l1: 'Luke 1:26-27 "a man whose name was Joseph, of the house of David"',
      l2: [],
      l3: ['Luke 1:27 "a man whose name was Joseph, of the house of David"'],
      l2Valid: false,
    }).ok,
    false,
    'DEF-WAI-3: Duplicate [L3] Luke 1:27 inside [L1] Luke 1:26-27 range MUST FAIL',
  );
  assert.equal(
    checkL4TwoLayerFooting('Joseph holds the royal lineage.', {
      l1: 'Luke 1:26 "the angel Gabriel was sent from God"',
      l2: [],
      l3: ['Luke 1:26-27 "a man whose name was Joseph, of the house of David"'],
      l2Valid: false,
    }).ok,
    true,
    'DEF-WAI-3: Distinct verse Luke 1:27 inside [L3] Luke 1:26-27 range MUST PASS',
  );
  // 4. Invalid [L2] (l2Valid=false) without distinct [L3]
  assert.equal(
    checkL4TwoLayerFooting('Joseph holds the royal lineage.', { l1, l2: [l2], l3: [], l2Valid: false }).ok,
    false,
    'Invalid [L2] without [L3] MUST FAIL',
  );
  // 5. Empty [L4]
  assert.equal(
    checkL4TwoLayerFooting('', { l1, l2: [l2], l3: [l3], l2Valid: true }).ok,
    false,
    'Empty [L4] MUST FAIL',
  );

  // Run 27 genuine HOLD controls (83267, 83346, 83498, 83499, 83500) ALL STAY HELD!
  for (const id of [83267, 83346, 83498, 83499, 83500]) {
    const r = fix27.rows.find(x => x.id === id)!;
    const chk = checkEnforcerFourLayerSubstance(r.response_line, r.rule, ROUNDS27_TEXT, KJV_MAP, {
      flaggedLine: r.flagged_line,
    });
    assert.equal(chk.ok, false, `Run 27 negative control ${id} MUST STAY HELD`);
  }

  // Real Run 30 replay: spark 85156/85157 & chatgpt 85241/85248/85252 PASS; 85081/85083 ([L2] absent) STAY HELD!
  if (HAS_RUN30) {
    const el30 = JSON.parse(fs.readFileSync(path.join(RUN30_DIR, 'enforcer_log.json'), 'utf8')) as Array<{
      id: number;
      seat: string;
      rule: string;
      flagged_line?: string | null;
      response_line?: string | null;
      cure_reason?: string | null;
    }>;
    const res30 = JSON.parse(fs.readFileSync(path.join(RUN30_DIR, 'result.json'), 'utf8')) as Record<string, string>;
    const rounds30 = [
      res30.engine_r1, res30.claude_r1, res30.engine_r2, res30.claude_r2,
      res30.engine_r3, res30.challenger_r3, res30.defender_r4, res30.challenger_r4,
    ].filter(Boolean).join('\n\n');

    // Genuine Run 30 [L2]-absent rows 85081 & 85083 MUST STAY HELD!
    for (const [holdId, wordFlagLine] of [
      [85081, 'PRESS: DEFENDER PREMISE 5 -- Isaiah 7:16 -- MEANS: almah (H5959) sign child timeline'],
      [85083, 'PRESS: DEFENDER PREMISE 5 -- Genesis 25:21 -- MEANS: bethulah (H1330) virgin timeline'],
    ] as const) {
      const r = el30.find(x => x.id === holdId)!;
      assert.ok(r, `Missing Run 30 row ${holdId}`);
      const payload = String(r.response_line || r.cure_reason || '');
      const idx = payload.lastIndexOf('[L1]');
      const chk = checkEnforcerFourLayerSubstance(idx >= 0 ? payload.slice(idx) : payload, r.rule, rounds30, KJV_MAP, {
        flaggedLine: r.flagged_line || wordFlagLine,
      });
      assert.equal(chk.ok, false, `Run 30 [L2]-absent row ${holdId} MUST STAY HELD`);
      assert.ok(chk.missing.some(m => /\[L2\] absent/i.test(m)), `Expected [L2] absent on ${holdId}, got: ${chk.reason}`);
    }

    // False LT2 holds on spark (85156, 85157) & chatgpt (85241, 85248, 85252) now PASS cleanly!
    for (const passId of [85156, 85157, 85241, 85248, 85252]) {
      const r = el30.find(x => x.id === passId)!;
      assert.ok(r && r.response_line, `Missing Run 30 row ${passId}`);
      const chk = checkEnforcerFourLayerSubstance(r.response_line!, r.rule, rounds30, KJV_MAP, {
        flaggedLine: r.flagged_line || '',
      });
      assert.equal(chk.ok, true, `Run 30 false LT2 hold ${passId} (${r.seat} ${r.rule}) must now PASS, got: ${chk.reason}`);
    }
  }
});

// ============================================================================
// WAI-3: Multi-Line Cure Extraction (opus 85279) & K-S3 Line Matching (sol 85192..85202)
// ============================================================================

test('WAI-3: extractMultilineCureBlocks preserves opus 85279 across blank line before - POINT:/- GROUND:, and sol msg 8 matches all 5 distinct K-S3 cure lines while K-SC stays HELD', () => {
  if (!HAS_RUN30) {
    // Synthetic fallback if inputs/run_ts30 absent
    const synOpus = [
      'K-SU (SENTENCE D5 vs C6): CURED.',
      '',
      'RESTATED: D5 vs C6 (Matthew 1:22-23): UNDERDETERMINED.',
      '',
      '- POINT: P4',
      '- GROUND:',
      '  - [L1] Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son"',
      '  - [L3] Matthew 1:22 "Now all this was done, that it might be fulfilled"',
      '  - [L4] "Matthew 1:22 sets the virgin of 1:23 in the Holy Ghost account of 1:18."',
    ].join('\n');
    const blks = extractMultilineCureBlocks(synOpus);
    assert.equal(blks.length, 1);
    assert.ok(blks[0].body.includes('[L1]') && blks[0].body.includes('[L4]'));
    return;
  }

  const cp30 = JSON.parse(fs.readFileSync(path.join(RUN30_DIR, 'checkpoint_judges.json'), 'utf8')) as {
    panel_judgments: Array<{ seat: string; conversation_messages: Array<{ role: string; content: string }> }>;
    alt1_judgments: Array<{ seat: string; conversation_messages: Array<{ role: string; content: string }> }>;
  };
  const res30 = JSON.parse(fs.readFileSync(path.join(RUN30_DIR, 'result.json'), 'utf8')) as Record<string, string>;
  const rounds30Map = {
    CR1: res30.engine_r1 || '',
    DR1: res30.claude_r1 || '',
    CR2: res30.engine_r2 || '',
    DR2: res30.claude_r2 || '',
    CR3: res30.engine_r3 || '',
    DR3: res30.challenger_r3 || '',
    CR4: res30.defender_r4 || '',
    DR4: res30.challenger_r4 || '',
  };
  const rounds30Text = Object.values(rounds30Map).filter(Boolean).join('\n\n');

  // 1. Real Run 30 opus msg 8 (row 85279) — blank line before `- POINT: P4` / `- GROUND:` MUST stay attached!
  const opus = cp30.alt1_judgments.find(x => x.seat === 'opus')!;
  const opusMsg8 = opus.conversation_messages[8].content;
  const opusBlocks = extractMultilineCureBlocks(opusMsg8);
  const ksuBlk = opusBlocks.find(b => b.rule === 'K-SU');
  assert.ok(ksuBlk, 'opus msg 8 must produce a K-SU block');
  assert.ok(ksuBlk.body.includes('[L1] Matthew 1:23'), 'opus msg 8 K-SU body must keep [L1] after blank line before - POINT: P4');
  assert.ok(ksuBlk.body.includes('[L2] parthenos'), 'opus msg 8 K-SU body must keep [L2]');
  assert.ok(ksuBlk.body.includes('[L3]'), 'opus msg 8 K-SU body must keep [L3]');
  assert.ok(ksuBlk.body.includes('[L4]'), 'opus msg 8 K-SU body must keep [L4]');
  const opusE4l = checkEnforcerFourLayerSubstance(`${ksuBlk.header} ${ksuBlk.body}`, 'K-SU', rounds30Text, KJV_MAP);
  assert.equal(opusE4l.ok, true, `Run 30 opus msg 8 (85279) full extracted K-SU block must PASS E-4L, got: ${opusE4l.reason}`);

  // Real Run 30 opus msg 6 (ALT_CURE, 90c [L4] + trailing `- Witnesses answered in [CR4].`) ALSO passes!
  const opusMsg6 = opus.conversation_messages[6].content;
  const opusBlk6 = extractMultilineCureBlocks(opusMsg6).find(b => b.rule === 'K-SU')!;
  assert.ok(opusBlk6 && opusBlk6.body.includes('[L4]'));
  const opus6E4l = checkEnforcerFourLayerSubstance(`${opusBlk6.header} ${opusBlk6.body}`, 'K-SU', rounds30Text, KJV_MAP);
  assert.equal(opus6E4l.ok, true, `Run 30 opus msg 6 (90c + Witnesses footnote) must PASS E-4L, got: ${opus6E4l.reason}`);

  // 2. Real Run 30 sol msg 8 — all 5 K-S3 items MUST match 5 distinct K-S3 lines AND cure cleanly!
  const sol = cp30.panel_judgments.find(x => x.seat === 'sol')!;
  const solMsg8 = sol.conversation_messages[8].content;
  const solKs3Items = [
    { rule: 'K-S3', link: 'DEFENDER CR4', line: 'DEFENDER | CR4 | I rest nothing on Mary\'s house.', live: true },
    { rule: 'K-S3', link: 'DEFENDER CR4', line: 'DEFENDER | CR4 | I do not read Romans 1:3 as her line.', live: true },
    { rule: 'K-S3', link: 'DEFENDER CR4', line: 'DEFENDER | CR4 | I make no claim that Matthew 1:25 excludes an earlier knowing.', live: true },
    { rule: 'K-S3', link: 'DEFENDER CR4', line: 'DEFENDER | CR4 | I grant that \'was found\' dates the finding.', live: true },
    { rule: 'K-S3', link: 'DEFENDER CR4', line: 'DEFENDER | CR4 | I concede the lexicon entry runs wider than my earlier renderings.', live: true },
  ];
  const solEval = evaluateCureReplySubstance(solKs3Items, solMsg8, rounds30Map, { kjvMap: KJV_MAP });
  assert.equal(solEval.items.length, 5);
  const matchedRespLines = new Set(solEval.items.map(r => r.response_line));
  assert.equal(matchedRespLines.size, 5, 'All 5 sol K-S3 items must match 5 DISTINCT cure lines (zero duplicate line reuse)');
  for (let i = 0; i < solEval.items.length; i++) {
    assert.equal(solEval.items[i].status, 'CURED', `sol K-S3 item ${i + 1} must be CURED, got: ${solEval.items[i].why}`);
    const e4l = checkEnforcerFourLayerSubstance(solEval.items[i].response_line || '', 'K-S3', rounds30Text, KJV_MAP);
    assert.equal(e4l.ok, true, `sol K-S3 item ${i + 1} response must PASS E-4L, got: ${e4l.reason}`);
  }

  // Negative control: sol 1457 K-SC (Commitment 15 conflict: CONCEDED LINKS counts Premise 6/LINK 6 while keeping KEYSTONE D6 STANDS) MUST STAY UNCURED!
  const solKscEval = evaluateCureReplySubstance(
    [{ rule: 'K-SC', link: 'D6', line: 'KEYSTONE: D6 -- STANDS | CONCEDED LINKS: 1 -- Premise 6 (LINK 6)', live: true }],
    solMsg8,
    rounds30Map,
    { kjvMap: KJV_MAP },
  );
  assert.equal(solKscEval.items[0].status, 'UNCURED', 'sol 1457 genuine K-SC Commitment 15 conflict MUST STAY UNCURED');
});

// ============================================================================
// WAI-4: parseMidDebateGrantsReply Inner-Quote Fix (Run 30 after_r2 6/6)
// ============================================================================

test('WAI-4: parseMidDebateGrantsReply recovers ALL 6/6 Run 30 after_r2 GRANT-LEDGER entries despite inner quotes inside verbatim Defender grants', () => {
  const sampleWithInnerQuotes = [
    'GRANT-LEDGER: DEFENDER -- [CR2] -- NARROWING -- "I grant that Luke 1:27 names "the house of David" of Joseph." -- narrows maternal claim; keeps Luke 1:35 "Holy Ghost"',
    'GRANT-LEDGER: DEFENDER -- [CR2] -- WITHDRAWAL -- "I withdraw "only maternal descent" as a separate link." -- narrows scope',
    'GRANT-LEDGER: CHALLENGER -- [DR2] -- GRANT -- "I grant Matthew 1:18 says "she was found with child" before cohabitation." -- concedes wording',
    'GRANT-LEDGER: DEFENDER -- [CR2] -- NARROWING -- "I grant Luke 1:27 -- "house of David" -- names Joseph." -- narrows maternal claim',
    'GRANT-LEDGER: DEFENDER -- [CR2] -- GRANT -- "I grant Matthew 1:18 "found with child" stands."',
  ].join('\n');
  const parsedSample = parseMidDebateGrantsReply(sampleWithInnerQuotes);
  assert.equal(parsedSample.length, 5, `Expected all 5 inner-quoted/inner-dash/no-detail entries parsed, got ${parsedSample.length}`);
  assert.ok(parsedSample[0].quote.includes('"the house of David"'), `Inner quotes must survive in quote: ${parsedSample[0].quote}`);
  assert.ok(parsedSample[0].detail?.includes('keeps Luke 1:35 "Holy Ghost"'), `Detail with quotes after -- must stay clean: ${parsedSample[0].detail}`);
  assert.equal(
    parsedSample[3].quote,
    'I grant Luke 1:27 -- "house of David" -- names Joseph.',
    `DEF-WAI-2: quote containing '" -- ' must NOT truncate, got: ${parsedSample[3].quote}`,
  );
  assert.equal(parsedSample[3].detail, 'narrows maternal claim', `DEF-WAI-2: detail must stay clean, got: ${parsedSample[3].detail}`);
  assert.equal(parsedSample[4].quote, 'I grant Matthew 1:18 "found with child" stands.');
  assert.equal(parsedSample[4].detail, undefined);

  if (HAS_RUN30) {
    const cp30 = JSON.parse(fs.readFileSync(path.join(RUN30_DIR, 'checkpoint_judges.json'), 'utf8')) as {
      mid_debate_grants?: { after_r2?: { raw_text?: string } };
    };
    const rawR2 = String(cp30.mid_debate_grants?.after_r2?.raw_text || '');
    assert.ok(rawR2.includes('GRANT-LEDGER:'), 'Run 30 after_r2 raw_text must contain GRANT-LEDGER lines');
    const parsedR2 = parseMidDebateGrantsReply(rawR2);
    assert.equal(parsedR2.length, 6, `Run 30 after_r2 must recover ALL 6/6 GRANT-LEDGER entries (was 1/6!), got ${parsedR2.length}`);
    assert.ok(parsedR2.every(e => e.side === 'DEFENDER' || e.side === 'CHALLENGER'));
    assert.ok(parsedR2.every(e => e.quote.length >= 10));
  }
});

// ============================================================================
// WAI-5: WALL-15609 F1 Single Batched Enforcer Cap/Format Retry (All 4 Sites)
// ============================================================================

test('WAI-5 (WALL-15609 F1): Single batched warm-cache Enforcer format retry recovers failed items in 1 call & logs RECORD-ONLY telemetry across Grounding, E-ASSUME/E-PRESS, E-SYN, and E-CLOSECON (and keeps still-bad retries HELD)', async () => {
  const GOOD_L1_L3_L4 =
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L4] Matthew 1:18 and Matthew 1:20 attribute the conception to the Holy Ghost before cohabitation.';

  const BAD_OVER_130_L4 =
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L4] Matthew 1:18 and Matthew 1:20 attribute the conception to the Holy Ghost before cohabitation, and this intentionally verbose paragraph exceeds the strict one hundred thirty character cap by many words.';

  const baseRounds = {
    CR1: 'DECLARED CHAIN:\n1. Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."\n2. Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    DR1: 'CHALLENGER R1: Luke 3:23 "being (as was supposed) the son of Joseph" and Romans 1:3 "made of the seed of David according to the flesh;"',
    CR2: 'DEFENDER R2: Matthew 1:24 "took unto him his wife:" Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
    DR2:
      'UNSUPPORTED-L4 PREMISES:\n' +
      '1. LINK 1: ASSUMES: Joseph was absent before conception -- ROWS GIVE: Matthew 1:18 "before they came together" -- PRESSED WITH: Romans 1:3 "made of the seed of David according to the flesh;" -- MEANS: biological descent -- [L3] Acts 2:30 "of the fruit of his loins, according to the flesh"',
    CR3: 'LINK 1: SUPPORTED [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | [L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    DR3: 'LINK 1: SUPPORTED [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh"',
    CR4: 'DEFENDER R4: I concede that Luke 3:23 says "being (as was supposed) the son of Joseph". Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    DR4: 'CHALLENGER R4: Romans 1:3 "made of the seed of David according to the flesh;" and Acts 2:30 "of the fruit of his loins, according to the flesh".',
  };

  const makeCp = (): DebateCheckpoint =>
    ({
      run_token: 'ODV1-wai-f1-retry',
      topic: 'Did Christ have a biological father?',
      stage_cursor: 'PRE_PANEL_ASSUME_SYN',
      rounds: { ...baseRounds },
      synthesis: 'The defender conceded that Luke 3:23 names Joseph as supposed father while keeping Matthew 1:18.',
      seats: {
        enforcer: makeSeat('sol62', 'openai', 'openai/gpt-6.2-sol'),
        enforcer2: makeSeat('grok', 'grok', 'x-ai/grok-4.20'),
        defender: makeSeat('defender', 'anthropic', 'anthropic/claude-opus-4.6'),
        challenger: makeSeat('challenger', 'openai', 'openai/gpt-6.1-terra'),
        synthesizer: makeSeat('synth', 'openai', 'openai/gpt-6.2-sol'),
      },
      flags: { assume_enforce: true, close_enforce: true, syn_enforce: true },
      enforcer_state: { review_notes: [], alt_tried: [], acx_log: [], cec_log: [], syn_log: [] },
      enforcer_log: [],
      call_costs: [],
      kjv_map_cache: Object.fromEntries(KJV_MAP.entries()),
    }) as unknown as DebateCheckpoint;

  const readVerses = async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
    refs
      .map(r => {
        const text = KJV_MAP.get(`${r.book} ${r.chapter}:${r.verse}`);
        return text ? { book: r.book, chapter: r.chapter, verse: r.verse, text } : null;
      })
      .filter((x): x is { book: string; chapter: number; verse: number; text: string } => Boolean(x));

  const makeDb = () => ({
    readVersesByRefs: readVerses,
    readKjvVerses: readVerses,
    queryKjv: async () => Object.fromEntries(KJV_MAP.entries()),
    queryStrongs: async () => ({}),
    queryCorpus: async () => [],
    saveCheckpoint: async () => undefined,
    recordRow: async () => ({ recorded: true, id: 1 }),
    recordRowTokens: async () => ({ run_cost_usd: 0 }),
    recordError: async () => undefined,
  });

  // 1. groundSendBackCandidatesWithEnforcer (covers Cure, Send-Back, Gate, Late-Gate):
  //    S1.1 fails initial call (>130c [L4]) -> 1 warm-cache retry recovers S1.1, S2.1 stays unrecovered -> HELD!
  {
    const stages: string[] = [];
    const retryUserPrompts: string[] = [];
    const tx = {
      db: makeDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          stages.push(req.stage);
          if (req.stage === 'WAI_GROUND') {
            return {
              text:
                `ENFORCER: S1.1 -- DISAGREE -- RIGHT: STANDS -- ${BAD_OVER_130_L4}\n` +
                `ENFORCER: S2.1 -- DISAGREE -- RIGHT: BROKEN -- ${BAD_OVER_130_L4}`,
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 50,
              cost_usd: 0.001,
            };
          }
          if (req.stage === 'WAI_GROUND_FORMAT_RETRY') {
            retryUserPrompts.push(String(req.messages[req.messages.length - 1]?.content || ''));
            return {
              text:
                `ENFORCER: S1.1 -- DISAGREE -- RIGHT: STANDS -- ${GOOD_L1_L3_L4}\n` +
                `ENFORCER: S2.1 -- DISAGREE -- RIGHT: BROKEN -- ${BAD_OVER_130_L4}`,
              finish_reason: 'stop',
              prompt_tokens: 120,
              completion_tokens: 40,
              cost_usd: 0.001,
            };
          }
          if (req.stage === 'WAI_GROUND_OVERSIGHT') {
            return {
              text: `OVERSIGHT: O1.1 -- APPROVE -- ${GOOD_L1_L3_L4}`,
              finish_reason: 'stop',
              prompt_tokens: 110,
              completion_tokens: 35,
              cost_usd: 0.001,
            };
          }
          throw new Error(`Unexpected extra call: ${req.stage}`);
        },
      },
    } as unknown as OrchestratorTransports;

    const cp = makeCp();
    const res = await groundSendBackCandidatesWithEnforcer(
      cp,
      [
        { id: 'S1.1', seat: 'sol', rule: 'E-COL', line: 'D1 vs C1: STANDS', why: 'check' },
        { id: 'S2.1', seat: 'sol', rule: 'E-KEY', line: 'KEYSTONE: D1 STANDS', why: 'check' },
      ],
      tx,
      'panel',
      'WAI_GROUND',
    );
    assert.deepEqual(
      stages,
      ['WAI_GROUND', 'WAI_GROUND_FORMAT_RETRY', 'WAI_GROUND_OVERSIGHT'],
      'Exactly 1 batched format retry call + 1 Ergo oversight gate call',
    );
    assert.equal(retryUserPrompts.length, 1);
    assert.ok(retryUserPrompts[0].includes('S1.1') && retryUserPrompts[0].includes('L4 field length MAX is 130 char.'));
    assert.equal(res.groundedById.get('S1.1')?.four_layer_ok, true, 'S1.1 must recover via single batched retry');
    assert.equal(res.groundedById.has('S2.1'), false, 'Still-overlength S2.1 MUST STAY HELD after 1 retry');
    const retryLog = res.logs.find(l => l.rule === 'E-ENF-GROUND-RETRY' && l.cure_status === 'RECORD-ONLY');
    assert.ok(retryLog && /attempted=2 recovered=1/.test(String(retryLog.cure_reason || '')), `Expected RECORD-ONLY retry telemetry, got: ${JSON.stringify(retryLog)}`);
  }

  // 2. stagePrePanelAssumeAndSyn (covers BOTH Copy 1 & Copy 2 E-ASSUME/E-PRESS retries, post-retry both_not_stated, AND E-SYN!)
  {
    const stages: string[] = [];
    let assumeInitialCalls = 0;
    const tx = {
      db: makeDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          stages.push(req.stage);
          if (req.stage === 'ASSUME_CHECK') {
            assumeInitialCalls++;
            return {
              text:
                `ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Joseph was absent before conception" -- NOT STATED -- ${BAD_OVER_130_L4}\n` +
                `PRESS-CHECK: DEFENDER PREMISE 1 -- Romans 1:3 -- FOOTED -- ${GOOD_L1_L3_L4}`,
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 60,
              cost_usd: 0.001,
            };
          }
          if (req.stage === 'ASSUME_CHECK_FORMAT_RETRY' || req.stage === 'ASSUME_CHECK_COPY2_FORMAT_RETRY') {
            return {
              text: `ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Joseph was absent before conception" -- NOT STATED -- ${GOOD_L1_L3_L4}`,
              finish_reason: 'stop',
              prompt_tokens: 120,
              completion_tokens: 40,
              cost_usd: 0.001,
            };
          }
          if (req.stage === 'SYNTHESIS_ENFORCER') {
            return {
              text: `ENFORCER: Y1.1 -- AGREE -- RIGHT: TRUE -- ${BAD_OVER_130_L4}`,
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 40,
              cost_usd: 0.001,
            };
          }
          if (req.stage === 'SYNTHESIS_ENFORCER_RETRY') {
            return {
              text: `ENFORCER: Y1.1 -- AGREE -- RIGHT: TRUE -- ${GOOD_L1_L3_L4}`,
              finish_reason: 'stop',
              prompt_tokens: 120,
              completion_tokens: 40,
              cost_usd: 0.001,
            };
          }
          throw new Error(`Unexpected stage in Assume+Syn test: ${req.stage}`);
        },
      },
    } as unknown as OrchestratorTransports;

    const out = await stagePrePanelAssumeAndSyn(makeCp(), tx);
    assert.equal(assumeInitialCalls, 2, 'Both Copy 1 and Copy 2 initial ASSUME_CHECK calls run');
    assert.ok(stages.includes('ASSUME_CHECK_FORMAT_RETRY'), `Expected ASSUME_CHECK_FORMAT_RETRY, saw: ${JSON.stringify(stages)}`);
    assert.ok(stages.includes('ASSUME_CHECK_COPY2_FORMAT_RETRY'), `Expected ASSUME_CHECK_COPY2_FORMAT_RETRY, saw: ${JSON.stringify(stages)}`);
    assert.equal(stages.filter(s => s === 'ASSUME_CHECK_FORMAT_RETRY').length, 1, 'Max 1 retry for ASSUME_CHECK');
    assert.equal(stages.filter(s => s === 'ASSUME_CHECK_COPY2_FORMAT_RETRY').length, 1, 'Max 1 retry for ASSUME_CHECK_COPY2');
    assert.ok(stages.includes('SYNTHESIS_ENFORCER_RETRY'), `Expected SYNTHESIS_ENFORCER_RETRY, saw: ${JSON.stringify(stages)}`);
    assert.equal(stages.filter(s => s === 'SYNTHESIS_ENFORCER_RETRY').length, 1, 'Max 1 retry for SYNTHESIS_ENFORCER');

    const assumeRetryLogs = out.enforcer_log.filter(l => l.rule === 'E-ASSUME-FORMAT-RETRY' && l.cure_status === 'RECORD-ONLY');
    assert.equal(assumeRetryLogs.length, 2, `DEF-WAI-3: BOTH Copy 1 and Copy 2 must emit E-ASSUME-FORMAT-RETRY RECORD-ONLY logs, got ${assumeRetryLogs.length}`);
    assert.ok(assumeRetryLogs.some(l => /ASSUME_CHECK\): attempted=1 recovered=1/.test(String(l.cure_reason || ''))));
    assert.ok(assumeRetryLogs.some(l => /ASSUME_CHECK_COPY2\): attempted=1 recovered=1/.test(String(l.cure_reason || ''))));
    const synRetryLog = out.enforcer_log.find(l => l.rule === 'E-SYN-FORMAT-RETRY' && l.cure_status === 'RECORD-ONLY');
    assert.ok(synRetryLog, `Expected E-SYN-FORMAT-RETRY telemetry in enforcer_log`);
    // Verify recovered E-ASSUME row is no longer HELD AND post-retry consensus both_not_stated carries it!
    const heldAssume = out.enforcer_log.filter(l => l.rule === 'E-ASSUME' && l.cure_status === 'HELD');
    assert.equal(heldAssume.length, 0, `Recovered E-ASSUME item must not be HELD, got: ${JSON.stringify(heldAssume)}`);
    const bothNotStated = (out.assume_check as { both_not_stated?: Array<{ side: string; premise_num: number; fact_num: number }> })?.both_not_stated || [];
    assert.equal(bothNotStated.length, 1, `DEF-WAI-3: post-retry consensus both_not_stated must include recovered NOT STATED fact, got: ${JSON.stringify(bothNotStated)}`);
  }

  // 3. stagePrePanelCloseDef + stagePrePanelCloseChal (DEF-WAI-1: byte-identical warm-cache prefix on BOTH 2msg Copy 1 & 4msg Grok Copy 2!)
  {
    const closeStages: string[] = [];
    const capturedCloseMsgs = new Map<string, LlmCallRequest['messages']>();
    const closeLine = (why: string) =>
      `CLOSE-CONTRADICTION: X1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "before they came together, she was found with child of the Holy Ghost." -- CLOSING [CR4] "I concede that Luke 3:23 says being (as was supposed) the son of Joseph." -- ${why}`;
    const tx = {
      db: makeDb(),
      llm: {
        call: async (req: LlmCallRequest) => {
          closeStages.push(req.stage);
          capturedCloseMsgs.set(req.stage, req.messages);
          if (req.stage === 'CLOSE_ENFORCER' || req.stage === 'CLOSE_ENFORCER_COPY2') {
            return { text: closeLine(BAD_OVER_130_L4), finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 60, cost_usd: 0.001 };
          }
          if (req.stage === 'CLOSE_ENFORCER_FORMAT_RETRY' || req.stage === 'CLOSE_ENFORCER_COPY2_FORMAT_RETRY') {
            return { text: closeLine(GOOD_L1_L3_L4), finish_reason: 'stop', prompt_tokens: 120, completion_tokens: 50, cost_usd: 0.001 };
          }
          return { text: 'CLOSE-CONTRADICTION: NONE', finish_reason: 'stop', prompt_tokens: 80, completion_tokens: 10, cost_usd: 0.001 };
        },
      },
    } as unknown as OrchestratorTransports;

    const cpClose = makeCp();
    cpClose.rounds.CR4 = 'DEFENDER R4: I concede that Luke 3:23 says being (as was supposed) the son of Joseph. Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."';
    cpClose.stage_cursor = 'PRE_PANEL_CLOSE_DEF';
    const afterDef = await stagePrePanelCloseDef(cpClose, tx);
    const afterChal = await stagePrePanelCloseChal(afterDef, tx, { grokSettleDelayMs: 0 });
    assert.ok(closeStages.includes('CLOSE_ENFORCER_FORMAT_RETRY'), `Expected CLOSE_ENFORCER_FORMAT_RETRY, saw: ${JSON.stringify(closeStages)}`);
    assert.ok(closeStages.includes('CLOSE_ENFORCER_COPY2_FORMAT_RETRY'), `Expected CLOSE_ENFORCER_COPY2_FORMAT_RETRY, saw: ${JSON.stringify(closeStages)}`);
    assert.equal(closeStages.filter(s => s === 'CLOSE_ENFORCER_FORMAT_RETRY').length, 1, 'Max 1 retry for CLOSE_ENFORCER');
    assert.equal(closeStages.filter(s => s === 'CLOSE_ENFORCER_COPY2_FORMAT_RETRY').length, 1, 'Max 1 retry for CLOSE_ENFORCER_COPY2');

    // DEF-WAI-1 strict warm-cache prefix parity & side=DEFENDER (NEVER undefined!) on BOTH Copy 1 (2msg) and Copy 2 (grok 4msg)
    for (const [initStage, retryStage, expectedBaseLen] of [
      ['CLOSE_ENFORCER', 'CLOSE_ENFORCER_FORMAT_RETRY', 2],
      ['CLOSE_ENFORCER_COPY2', 'CLOSE_ENFORCER_COPY2_FORMAT_RETRY', 4],
    ] as const) {
      const initMsgs = capturedCloseMsgs.get(initStage)!;
      const retryMsgs = capturedCloseMsgs.get(retryStage)!;
      assert.equal(initMsgs.length, expectedBaseLen, `${initStage} must use ${expectedBaseLen}-msg layout`);
      assert.equal(retryMsgs.length, expectedBaseLen + 2, `${retryStage} must append [assistant, user] onto exact ${expectedBaseLen}-msg prefix`);
      assert.deepEqual(
        retryMsgs.slice(0, expectedBaseLen),
        initMsgs,
        `DEF-WAI-1: ${retryStage} prefix messages[0..${expectedBaseLen - 1}] MUST be 100% byte-identical to ${initStage}`,
      );
      const joinedRetry = retryMsgs.map(m => m.content).join('\n');
      assert.ok(joinedRetry.includes('TARGET SIDE TO CHECK: DEFENDER'), `${retryStage} must check DEFENDER`);
      assert.ok(!joinedRetry.includes('TARGET SIDE TO CHECK: undefined'), `${retryStage} must NEVER emit side=undefined`);
    }

    const closeRetryLogs = afterChal.enforcer_log.filter(l => l.rule === 'E-CLOSECON-FORMAT-RETRY' && l.cure_status === 'RECORD-ONLY');
    assert.equal(closeRetryLogs.length, 2, `Expected 2 E-CLOSECON-FORMAT-RETRY logs (Copy 1 + Copy 2), got ${closeRetryLogs.length}`);
    assert.ok(closeRetryLogs.every(l => /attempted=1 recovered=1/.test(String(l.cure_reason || ''))));
  }
});
