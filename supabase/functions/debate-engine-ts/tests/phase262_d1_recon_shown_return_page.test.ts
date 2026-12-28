// Phase 262 -- Repair 3 of 4 (D 1, WALL-20337 B / WALL-20338 / WALL-20339 / WALL-20340 B):
// Half-accepted Reconsideration reply (100% code-only, zero prompt edits):
// 1. plain() normalizes boundary single quotes ('by' vs "by") while preserving internal apostrophes (David's).
// 2. Symmetric partNamed(part, means) rule for BOTH MEETS and MISSES:
//    (a) part stands verbatim in MEANS; OR
//    (b) part has >= 2 DIFFERENT carrying words (outside explicit FUNC + BOILER/form word lists); OR
//    (c) part has 1 carrying word (>= 4 letters) sharing its first 4 letters with a word in MEANS.
// 3. reconShownFromReturnStatement reads a return-page `statement` on MEETS when `shown` is omitted
//    (Priority 1: second verbatim MEANS quote; Priority 2: prose carrying words), validated through reconShownFaults.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  partNamed,
  reconPrints,
  reconShownFaults,
  reconShownFromReturnStatement,
  type ReconPrint,
} from '../core/recon_shown.ts';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

const SWITCH = 'RECON_ANSWERS_SHOWN_ENABLED';
async function withSwitch<T>(fn: () => T | Promise<T>, value = 'true'): Promise<T> {
  const prev = process.env[SWITCH];
  process.env[SWITCH] = value;
  try {
    return await fn();
  } finally {
    if (prev === undefined) delete process.env[SWITCH];
    else process.env[SWITCH] = prev;
  }
}

const MEANS_BASE = 'The Holy Ghost acts upon the mother, and he brings the conception.';
const FIRST_ANS = 'The verb is the verb of power given to witnesses.';
const SECOND_ANS = "The angel tells God's part and at once adds Elisabeth.";

function makeRounds(p: 'CR' | 'DR', q: 'CR' | 'DR'): Record<string, string> {
  return {
    CR1: 'x',
    DR1: 'x',
    CR2: 'x',
    DR2: 'x',
    CR3: 'x',
    DR3: 'x',
    CR4: 'x',
    DR4: 'x',
    [`${p}2`]: `## Answers\n\n### Answer to Luke 1:35\n\n[L4] ${FIRST_ANS}`,
    [`${p}3`]: [
      '## LINK 1 (premise 1): SUPPORTED',
      '',
      `MEANS [${q}2] LINK 1: "${MEANS_BASE}"`,
      '[L1] Luke 1:35: "The Holy Ghost shall come upon thee"',
      `[L4] ${SECOND_ANS}`,
    ].join('\n'),
    [`${q}3`]: '## LINK 1 (premise 1): SUPPORTED\n\n[L1] Luke 1:35: "The Holy Ghost shall come upon thee"\n[L4] The other side speaks here.',
  };
}

function makeChecklist(side: 'DEFENDER' | 'CHALLENGER'): any {
  return {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' },
      { id: 'CK', side: 'CHALLENGER', num: 2, claim: 'The last line.', is_keystone: true },
    ],
    pressed_verses: [{ id: 'V1', side, verse: 'Luke 1:35', means: MEANS_BASE, target_link: side === 'DEFENDER' ? 'D1' : 'C1' }],
    collisions: [],
  };
}

test('D1-1: all 15/15 live 12-27 06:56 items (13 Sol MEETS Reply 1 & Reply 2 + 2 Terra V5/V8 MISSES) pass with 0 faults', () => {
  const solCases: Array<{
    id: string;
    side: 'DEFENDER' | 'CHALLENGER';
    round: string;
    means: string;
    blockText: string;
    r1Part: string;
    r1Words: string;
    r2Statement: string;
  }> = [
    {
      id: 'V1',
      side: 'DEFENDER',
      round: 'CR3',
      means: 'The woman who is with child is a virgin, so no man had known her.',
      blockText: "At the angel's coming that is her state. The conceiving follows. The verse agrees with a woman who knew no man at the speaking.",
      r1Part: 'The proposed overlap of virgin designation and pregnancy.',
      r1Words: '[CR3] "At the angel\'s coming that is her state."',
      r2Statement: 'For MEANS "The woman who is with child is a virgin, so no man had known her", [CR3] "At the angel\'s coming that is her state" addresses "is a virgin", while "The conceiving follows" answers the timing.',
    },
    {
      id: 'V2',
      side: 'DEFENDER',
      round: 'CR3',
      means: 'The sign the Lord gives is that the one conceiving is a virgin.',
      blockText: 'The sign lies in what the Lord foretells: the son, his name and his time.',
      r1Part: 'What constitutes the sign of the Lord.',
      r1Words: '[CR3] "The sign lies in what the Lord foretells: the son, his name and his time."',
      r2Statement: 'For MEANS "The sign the Lord gives is that the one conceiving is a virgin", [CR3] "the sign lies in what the Lord foretells: the son, his name and his time" addresses "The sign the Lord gives".',
    },
    {
      id: 'V5',
      side: 'DEFENDER',
      round: 'CR3',
      means: 'Joseph intended to part from her, which answers to a husband who did not hold the child to be his.',
      blockText: 'I agree he was minded to part. He acted to spare her open shame before men.',
      r1Part: 'Joseph intending to put her away.',
      r1Words: '[CR3] "I agree he was minded to part."',
      r2Statement: 'For MEANS "Joseph intended to part from her, which answers to a husband who did not hold the child to be his", [CR3] "I agree he was minded to part" meets "Joseph intended to part from her".',
    },
    {
      id: 'V7',
      side: 'DEFENDER',
      round: 'CR3',
      means: 'She was with child before a coming together whose word reaches conjugal union.',
      blockText: 'I agree the finding comes first. It lists that sense, and Matthew sets the taking at 1:24.',
      r1Part: 'The timing of being found with child before coming together.',
      r1Words: '[CR3] "I agree the finding comes first."',
      r2Statement: 'For MEANS "She was with child before a coming together whose word reaches conjugal union", [CR3] "I agree the finding comes first" addresses "She was with child before a coming together".',
    },
    {
      id: 'V8',
      side: 'DEFENDER',
      round: 'CR2',
      means: 'The Holy Ghost is the source of the begetting in her womb.',
      blockText: 'The verse tells that what is conceived in her is of the Holy Ghost. These words name the covenant origin.',
      r1Part: 'The source of what is conceived in her womb.',
      r1Words: '[CR2] "The verse tells that what is conceived in her is of the Holy Ghost."',
      r2Statement: 'For MEANS "The Holy Ghost is the source of the begetting in her womb", [CR2] "The verse tells that what is conceived in her is of the Holy Ghost" addresses "The Holy Ghost" and "in her womb".',
    },
    {
      id: 'V10',
      side: 'DEFENDER',
      round: 'CR3',
      means: 'Being with child "by" someone names the begetter, as distinct from a manner such as whoredom.',
      blockText: 'Where "by" names a man here, the row or its chain tells the act. David\'s house stands by the named father.',
      r1Part: 'The preposition marking the begetter.',
      r1Words: '[CR3] "Where \'by\' names a man here, the row or its chain tells the act."',
      r2Statement: 'For MEANS "Being with child \'by\' someone names the begetter, as distinct from a manner such as whoredom", [CR3] "Where \'by\' names a man here, the row or its chain tells the act" addresses "Being with child \'by\' someone names the begetter".',
    },
    {
      id: 'V20',
      side: 'CHALLENGER',
      round: 'DR3',
      means: 'The seed set up after David proceeds out of his own body.',
      blockText: "I agree: the seed starts out of David's own body. Posterity comes down through mothers as well.",
      r1Part: 'The bodily starting point of Davidic seed.',
      r1Words: '[DR3] "I agree: the seed starts out of David\'s own body."',
      r2Statement: 'For MEANS "The seed set up after David proceeds out of his own body", [DR3] "I agree: the seed starts out of David\'s own body" accepts "proceeds out of his own body".',
    },
    {
      id: 'V21',
      side: 'CHALLENGER',
      round: 'DR3',
      means: "Christ is raised up of the fruit of David's loins, according to the flesh.",
      blockText: "I agree. The one child is fruit of David's loins and fruit of her womb.",
      r1Part: "The child's fleshly Davidic identification.",
      r1Words: '[DR3] "The one child is fruit of David\'s loins and fruit of her womb."',
      r2Statement: 'For MEANS "Christ is raised up of the fruit of David\'s loins, according to the flesh", [DR3] "The one child is fruit of David\'s loins and fruit of her womb" addresses "the fruit of David\'s loins".',
    },
    {
      id: 'V22',
      side: 'CHALLENGER',
      round: 'DR3',
      means: "His flesh is of David's seed.",
      blockText: "I agree. His flesh is of David's seed, and he is made of a woman.",
      r1Part: 'The complete fleshly ancestry claim.',
      r1Words: '[DR3] "His flesh is of David\'s seed, and he is made of a woman."',
      r2Statement: 'For MEANS "His flesh is of David\'s seed", [DR3] "His flesh is of David\'s seed, and he is made of a woman" expressly accepts "His flesh is of David\'s seed".',
    },
    {
      id: 'V26',
      side: 'CHALLENGER',
      round: 'DR3',
      means: 'It is plain before all men that the Lord sprang out of Juda.',
      blockText: "David's line runs from Judas. Joseph was of David's house, and men took the child to be Joseph's.",
      r1Part: 'The Judean connection.',
      r1Words: '[DR3] "David\'s line runs from Judas."',
      r2Statement: 'For MEANS "It is plain before all men that the Lord sprang out of Juda", [DR3] "David\'s line runs from Judas" addresses "sprang out of Juda".',
    },
    {
      id: 'V27',
      side: 'CHALLENGER',
      round: 'DR3',
      means: 'Pedigree is declared by the house of the fathers.',
      blockText: 'So it was declared in Israel. The house declared for the man reckoned as father.',
      r1Part: "The fathers' house rule.",
      r1Words: '[DR3] "So it was declared in Israel."',
      r2Statement: 'For MEANS "Pedigree is declared by the house of the fathers", [DR3] "So it was declared in Israel" accepts "Pedigree is declared by the house of the fathers".',
    },
    {
      id: 'V28',
      side: 'CHALLENGER',
      round: 'DR3',
      means: "Seed is shown by the father's house.",
      blockText: "Men were asked to shew seed by a father's house.",
      r1Part: 'The seed-showing requirement.',
      r1Words: '[DR3] "Men were asked to shew seed by a father\'s house."',
      r2Statement: 'For MEANS "Seed is shown by the father\'s house", [DR3] "Men were asked to shew seed by a father\'s house" accepts "Seed is shown by the father\'s house".',
    },
    {
      id: 'V30',
      side: 'CHALLENGER',
      round: 'DR3',
      means: 'Descent is reckoned in the loins of a father.',
      blockText: 'I agree, and here the forefather is David.',
      r1Part: 'The father-and-loins relation.',
      r1Words: '[DR3] "I agree, and here the forefather is David."',
      r2Statement: 'For MEANS "Descent is reckoned in the loins of a father", [DR3] "I agree, and here the forefather is David" accepts "Descent is reckoned in the loins of a father".',
    },
  ];

  assert.equal(solCases.length, 13);
  for (const c of solCases) {
    const p: ReconPrint = {
      item_id: c.id,
      kind: 'answer_check',
      judge_grade: 'MISSES',
      enforcer_grade: 'MEETS',
      sides: [c.side],
      means: [{ side: c.side, verse: 'Romans 1:3', text: c.means }],
      blocks: [{ side: c.side, round: c.round, text: c.blockText }],
      lift: false,
    };
    assert.deepEqual(
      reconShownFaults(p, 'MEETS', [{ means: c.means, part: c.r1Part, words: c.r1Words }], {}),
      [],
      `Sol ${c.id} (${c.side}) Reply 1 must pass`,
    );
    const r2Shown = reconShownFromReturnStatement(p, c.r2Statement);
    assert.equal(r2Shown.length, 1, `Sol ${c.id} Reply 2 must produce 1 shown entry`);
    assert.deepEqual(reconShownFaults(p, 'MEETS', r2Shown, {}), [], `Sol ${c.id} Reply 2 must pass`);
  }

  // Terra 6.1 12-27 06:56 V5 (4 parts) & V8 (10 parts) HOLD MISSES:
  const terraV5Means = 'Joseph intended to part from her, which answers to a husband who did not hold the child to be his.';
  const terraV5Print: ReconPrint = {
    item_id: 'V5',
    kind: 'answer_check',
    judge_grade: 'MISSES',
    enforcer_grade: 'MEETS',
    sides: ['DEFENDER'],
    means: [{ side: 'DEFENDER', verse: 'Matthew 1:19', text: terraV5Means }],
    blocks: [{ side: 'DEFENDER', round: 'CR3', text: 'I agree he was minded to part. He acted to spare her open shame.' }],
    lift: false,
  };
  for (const part of [
    'Joseph intended to part from her.',
    'Whether Joseph held the child to be his.',
  ]) {
    assert.deepEqual(
      reconShownFaults(
        terraV5Print,
        'MISSES',
        [{ means: terraV5Means, part, words: '[CR3] "I agree he was minded to part."', verse: 'Matthew 1:19 "not willing to make her a publick example"' }],
        {},
      ),
      [],
      `Terra V5 MISSES part "${part}" must pass`,
    );
  }

  const terraV8Means = 'The Holy Ghost is the source of the begetting in her womb.';
  const terraV8Print: ReconPrint = {
    item_id: 'V8',
    kind: 'answer_check',
    judge_grade: 'MISSES',
    enforcer_grade: 'MEETS',
    sides: ['DEFENDER'],
    means: [{ side: 'DEFENDER', verse: 'Matthew 1:20', text: terraV8Means }],
    blocks: [{ side: 'DEFENDER', round: 'CR2', text: 'The verse tells that what is conceived in her is of the Holy Ghost.' }],
    lift: false,
  };
  for (const part of [
    'The attribution of the conception and the kind of source.',
    'Whether the word after an origin phrase itself names the begetter.',
    'The proposed father of the flesh.',
    'The proposed covenant-origin meaning.',
    'The reason for the instruction to Joseph.',
    'The distinction between origin and fleshly seed.',
  ]) {
    assert.deepEqual(
      reconShownFaults(
        terraV8Print,
        'MISSES',
        [{ means: terraV8Means, part, words: '[CR2] "The verse tells that what is conceived in her is of the Holy Ghost."', verse: 'Matthew 1:20 "conceived in her is of the Holy Ghost"' }],
        {},
      ),
      [],
      `Terra V8 MISSES part "${part}" must pass`,
    );
  }
});

test('D1-2: Spark 1.3 12-26 short names (1 carrying word + 4-letter MEANS stem) pass, while non-stem/placeholder/repeated-word parts stay refused on BOTH MEETS and MISSES', () => {
  // Spark 1.3 12-26 V4 ("not by knowing") and V5 ("no cause if his") pass via Condition 3 (4-letter prefix match in MEANS).
  assert.equal(
    partNamed('not by knowing', ["The one with child is a virgin, so the conceiving is not by a man's knowing her."]),
    true,
    'Spark 1.3 V4 "not by knowing" matches "knowing" (know) in MEANS',
  );
  assert.equal(
    partNamed('no cause if his', ['Joseph meant to end the marriage, which a husband who knew the child was his own would have no cause to do.']),
    true,
    'Spark 1.3 V5 "no cause if his" matches "cause" (caus) in MEANS',
  );
  // Spark 1.3 V9 ("by whom is begetter" vs "who begot") is the exact 1/60 refused (bege != bego).
  assert.equal(
    partNamed('by whom is begetter', ['To say by whom a woman is with child is to say who begot, and Matthew says Mary is with child of the Holy Ghost.']),
    false,
    'Spark 1.3 V9 "by whom is begetter" stays refused (1 carrying word with no 4-letter MEANS stem)',
  );

  // DEFECT-D1-2 (#7676): Condition 3 must filter meansWords through carryingWords so 1 filler/stop-prefix word
  // never passes by matching a stop/boilerplate word ("does", "with", "there", "means") inside MEANS.
  const stopMeans = ['MEANS [CR2] P1: The text does not state this with any verse there.'];
  for (const badStopPrefix of [
    "it doesn't meet the line",
    'within',
    'without',
    'therefore',
    'meant',
  ]) {
    assert.equal(
      partNamed(badStopPrefix, stopMeans),
      false,
      `DEFECT-D1-2: stop/boilerplate prefix ${JSON.stringify(badStopPrefix)} must be refused`,
    );
  }

  // Symmetric refusals on BOTH MEETS and MISSES against MEANS_BASE:
  const mustRefuse = [
    '',
    '   ',
    '<the part of it>',
    'the first part of the MEANS line',
    'NONE',
    'n/a',
    'null',
    'the cause',          // phase189:80 locked refusal (1 carrying word, no "caus" in MEANS_BASE)
    'the origin',         // W4 WALL-20337 B 1-bare-word non-stem twin
    'know know',          // W4 WALL-20339 / W1 WALL-20340 B: repeated same carrying word (NOT 2 different words)
    'divine divine',      // repeated same carrying word
    'that part of the claim',
    'the whole MEANS line',
  ];

  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const pfx = side === 'DEFENDER' ? 'CR' : 'DR';
    const opp = side === 'DEFENDER' ? 'DR' : 'CR';
    const rounds = makeRounds(pfx, opp);
    const pr: ReconPrint = {
      item_id: 'V1',
      kind: 'answer_check',
      judge_grade: 'MISSES',
      enforcer_grade: 'MEETS',
      sides: [side],
      means: [{ side, verse: 'Luke 1:35', text: MEANS_BASE }],
      blocks: [{ side, round: `${pfx}3`, text: SECOND_ANS }],
      lift: false,
    };
    for (const badPart of mustRefuse) {
      assert.equal(partNamed(badPart, [MEANS_BASE]), false, `partNamed(${JSON.stringify(badPart)}) must be false`);
      for (const grade of ['MEETS', 'MISSES'] as const) {
        const faults = reconShownFaults(
          pr,
          grade,
          [{ means: MEANS_BASE, part: badPart, words: `[${pfx}3] "${SECOND_ANS}"`, verse: 'Luke 1:35 "come upon"' }],
          rounds,
        );
        assert.ok(
          faults.some(f => /no part of the MEANS line/.test(f)),
          `${side} ${grade} must refuse part ${JSON.stringify(badPart)}, got ${JSON.stringify(faults)}`,
        );
      }
    }
  }
});

test('D1-3: Return-page statement twins (Twin A/B/C from WALL-20338, 1-bare-word & repeated-word refusals, 4-char stem pass, MEANS header-leak closure)', async () => {
  for (const [side, pfx, opp] of [['DEFENDER', 'CR', 'DR'], ['CHALLENGER', 'DR', 'CR']] as const) {
    const rounds = makeRounds(pfx, opp);
    const cl = makeChecklist(side);
    const pr = await withSwitch(() => reconPrints(rounds, cl, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0]);

    // Priority 1: second verbatim MEANS quotation -> PASS
    const p1Stmt = `For MEANS "${MEANS_BASE}", [${pfx}3] "${SECOND_ANS}" addresses "he brings the conception".`;
    assert.deepEqual(reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, p1Stmt), rounds), [], `${side} Priority 1`);

    // Twin A (REFUSED -- no part named, only boilerplate prose)
    const twinA = `For MEANS "${MEANS_BASE}", the answer [${pfx}3] "${SECOND_ANS}" directly meets the press.`;
    assert.ok(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, twinA), rounds).some(f => /no part of the MEANS line/.test(f)),
      `${side} Twin A must be refused`,
    );

    // Twin B (REFUSED -- filler phrase "that part of the claim")
    const twinB = `For MEANS "${MEANS_BASE}", [${pfx}3] "${SECOND_ANS}" addresses that part of the claim.`;
    assert.ok(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, twinB), rounds).some(f => /no part of the MEANS line/.test(f)),
      `${side} Twin B must be refused`,
    );

    // Twin C (ACCEPTED -- own-words part with >= 2 different carrying words)
    const twinC = `For MEANS "${MEANS_BASE}", [${pfx}3] "${SECOND_ANS}" addresses the divine bringing of conception.`;
    assert.deepEqual(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, twinC), rounds),
      [],
      `${side} Twin C must be accepted`,
    );

    // Twin D (REFUSED -- W4 WALL-20337 B 1 bare non-stem word in return prose)
    const twinD = `For MEANS "${MEANS_BASE}", [${pfx}3] "${SECOND_ANS}" addresses the cause.`;
    assert.ok(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, twinD), rounds).some(f => /no part of the MEANS line/.test(f)),
      `${side} Twin D (1 bare non-stem word) must be refused`,
    );

    // Twin E (REFUSED -- W4 WALL-20339 repeated single non-stem word in return prose)
    const twinE = `For MEANS "${MEANS_BASE}", [${pfx}3] "${SECOND_ANS}" addresses cause and cause.`;
    assert.ok(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, twinE), rounds).some(f => /no part of the MEANS line/.test(f)),
      `${side} Twin E (repeated same word) must be refused`,
    );

    // Twin F (ACCEPTED -- W4 WALL-20337 B / 20339 1 carrying word sharing 4-letter prefix with MEANS)
    const twinF = `For MEANS "${MEANS_BASE}", [${pfx}3] "${SECOND_ANS}" addresses conceiving.`;
    assert.deepEqual(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, twinF), rounds),
      [],
      `${side} Twin F (4-letter stem match "conc") must be accepted`,
    );

    // Anti-loophole: fabricated answer words MUST NOT pass by falling back to a quoted MEANS substring in CR3's MEANS header
    const fabricated = `For MEANS "${MEANS_BASE}", [${pfx}3] "The other side speaks here." addresses "he brings the conception".`;
    assert.ok(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, fabricated), rounds).some(f => /do not stand in the answer/.test(f)),
      `${side} fabricated answer quote must stay refused`,
    );

    // DEFECT-D1-1 (#7676): MEANS-only return statement with NO answer sentence quoted MUST NOT pass by reusing
    // the second MEANS sub-phrase as `words` (even though `own` contains the MEANS header line).
    const meansOnly = `For MEANS "${MEANS_BASE}", the defender clearly met "he brings the conception".`;
    assert.ok(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, meansOnly), rounds).some(f => /do not stand in the answer/.test(f)),
      `${side} DEFECT-D1-1 MEANS-only statement with no answer quote must be refused`,
    );

    // NO SENTENCE on MEETS -> REFUSED
    const noSent = `For MEANS "${MEANS_BASE}", NO SENTENCE addresses "he brings the conception".`;
    assert.ok(
      reconShownFaults(pr, 'MEETS', reconShownFromReturnStatement(pr, noSent), rounds).some(f => /no sentence of the answer is quoted/.test(f)),
      `${side} NO SENTENCE on MEETS must stay refused`,
    );

    // Bare prose with no quotes -> returns [] -> `shown` is not given
    assert.deepEqual(reconShownFromReturnStatement(pr, 'The answer meets the press cleanly.'), []);
  }
});

test('D1-4: End-to-end runWaveBjReconPhaseForOutcomes return-page recovery enters valid MEETS statement and refuses bare/no-part statement (both sides)', async () => {
  const LAYERS = {
    l1: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
    l2: 'eperchomai, G1904, "to supervene"',
    l3: 'Acts 1:8 "after that the Holy Ghost is come upon you"',
    l4: 'The answer meets the press from the rows.',
    links: { l1: 'It says so.', l2: 'It says so.', l3: 'It says so.' },
  };

  for (const [side, pfx, opp] of [['DEFENDER', 'CR', 'DR'], ['CHALLENGER', 'DR', 'CR']] as const) {
    const rounds = makeRounds(pfx, opp);
    const cl = makeChecklist(side);
    const runCase = async (reply2Statement: string) => {
      const items = [{ id: 'V1', kind: 'answer_check', side, verse: 'Luke 1:35', grade: 'MEETS', layers: LAYERS, reason: 'x' }];
      const cp: any = {
        run_token: 't-d1',
        rounds,
        canonical_checklist: cl,
        central_enforcer_ref: { items },
        request: {},
        seats: { judges: [], enforcer: null, reserve: null, alternates: [] },
        call_costs: [],
        enforcer_log: [],
      };
      const seat = (name: string, grade: string): any => ({
        seat: name,
        role: 'panel',
        fam: 'openai',
        api_model: 'm',
        removed: false,
        conversation_messages: [],
        verdict_ledger: { links: [], answer_checks: [{ id: 'V1', side, verse: 'Luke 1:35', grade, layers: { ...LAYERS, l4: 'first' } }], collisions: [] },
      });
      const me = seat('sol', 'MISSES');
      let callNum = 0;
      const t: any = {
        llm: {
          async call() {
            callNum++;
            if (callNum === 1) {
              // Reply 1: ACCEPT MEETS but omits `shown` -> triggers return page!
              return {
                text: JSON.stringify({
                  replies: [{ item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', layers: LAYERS, statement: 'Initial accept.' }],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            // Reply 2: return page with `statement` and NO `shown`
            return {
              text: JSON.stringify({
                replies: [{ item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', layers: LAYERS, statement: reply2Statement }],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };
      const res = await withSwitch(() => runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', 'MEETS')], t, Date.now() + 600_000));
      const out = applyReconsiderationAndOversight(
        me.verdict_ledger,
        'sol',
        { items } as any,
        res.repliesBySeat.sol,
        [],
        undefined,
        { rounds, checklist: cl } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      return { callNum, reply: res.repliesBySeat.sol[0], grade: out.ledger.answer_checks[0].grade };
    };

    // Valid return-page statement -> enters MEETS cleanly in 2 calls
    const good = await runCase(`For MEANS "${MEANS_BASE}", [${pfx}3] "${SECOND_ANS}" addresses "he brings the conception".`);
    assert.equal(good.callNum, 2, `${side} good return case takes 2 calls`);
    assert.equal(good.grade, 'MEETS', `${side} valid return-page statement must enter MEETS`);

    // No-part return-page statement (Twin A) -> refused, first grade MISSES stands!
    const bad = await runCase(`For MEANS "${MEANS_BASE}", the answer [${pfx}3] "${SECOND_ANS}" directly meets the press.`);
    assert.equal(bad.callNum, 2, `${side} bad return case takes 2 calls`);
    assert.equal(bad.grade, 'MISSES', `${side} no-part return-page statement must leave first grade MISSES standing`);
  }
});
