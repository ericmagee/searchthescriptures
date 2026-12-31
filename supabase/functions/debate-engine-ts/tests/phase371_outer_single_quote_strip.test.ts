/**
 * Outer single-quote strip in quote matching (`core/stands_shown.ts`, `core/miss_ground.ts`; Wall 22257, 2).
 * Leading and trailing single-quote marks come off each word on both compared texts, never inside a word ("David's" stays,
 * "loins'" reads the same on both sides). One setting per seat (`OUTER_SINGLE_QUOTE_STRIP_{DEFENDER,CHALLENGER}_ENABLED`);
 * off leaves today's reading unchanged.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHALLENGER_OUTER_SINGLE_QUOTE_SWITCH,
  DEFENDER_OUTER_SINGLE_QUOTE_SWITCH,
  plainWords,
} from '../core/miss_ground_field.ts';
import { sentencesThatHold, wordsStandIn } from '../core/miss_ground.ts';
import { defenderMissGroundLacks } from '../core/miss_ground_defender.ts';
import { challengerMissGroundLacks } from '../core/miss_ground_challenger.ts';
import { pressesOnDefenderLinks } from '../core/missed_press_defender.ts';
import { pressesOnChallengerLinks } from '../core/missed_press_challenger.ts';
import { answerWordsStand } from '../core/grant_footing.ts';
import { holdsWordsOfSide, standsWithoutWords } from '../core/stands_shown.ts';
import {
  deriveSeatOutcome,
  validateJudgeLedger,
  type CanonicalChecklist,
  type LedgerSide,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';

const SIDES: LedgerSide[] = ['DEFENDER', 'CHALLENGER'];
const SWITCH: Record<LedgerSide, string> = {
  DEFENDER: DEFENDER_OUTER_SINGLE_QUOTE_SWITCH,
  CHALLENGER: CHALLENGER_OUTER_SINGLE_QUOTE_SWITCH,
};

async function withEnv(vars: Record<string, string | undefined>, fn: () => void | Promise<void>): Promise<void> {
  const old = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const put = (v: Record<string, string | undefined>) => {
    for (const [k, x] of Object.entries(v)) {
      if (x === undefined) delete process.env[k];
      else process.env[k] = x;
    }
  };
  put(vars);
  try {
    await fn();
  } finally {
    put(old);
  }
}

const stripEnv = (on: LedgerSide[]): Record<string, string | undefined> => ({
  [DEFENDER_OUTER_SINGLE_QUOTE_SWITCH]: on.includes('DEFENDER') ? 'true' : undefined,
  [CHALLENGER_OUTER_SINGLE_QUOTE_SWITCH]: on.includes('CHALLENGER') ? 'true' : undefined,
});

const fullSeatEnv = (on: LedgerSide[]): Record<string, string | undefined> => ({
  ...stripEnv(on),
  UNDECIDED_PRESSES_FINAL_ENABLED: 'true',
  DECISION_STATEMENTS_ENABLED: 'true',
  MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true',
  MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
  MISS_GROUND_DEFENDER_ENABLED: 'true',
  MISS_GROUND_CHALLENGER_ENABLED: 'true',
  STANDS_SHOWN_DEFENDER_ENABLED: 'true',
  STANDS_SHOWN_CHALLENGER_ENABLED: 'true',
  PRESS_REASON_DEFENDER_ENABLED: 'true',
  PRESS_REASON_CHALLENGER_ENABLED: 'true',
  KEYSTONE_STATEMENT_ENABLED: 'true',
  GRANT_FOOTING_DEFENDER_ENABLED: 'true',
  GRANT_FOOTING_CHALLENGER_ENABLED: 'true',
});

// All 6 distinct real stored/paid STANDS cases (2 stored live debates + 4 Run 92 paid Terra).
const REAL_CASES: ReadonlyArray<{
  label: string;
  side: LedgerSide;
  roundKey: string;
  roundText: string;
  reason: string;
}> = [
  {
    label: 'Live 2026-12-28_0818 chatgpt P3 DEFENDER',
    side: 'DEFENDER',
    roundKey: 'CR3',
    roundText: 'So Isaac is "after the Spirit", and of him it is told that the promise stands in the seed.',
    reason: `Matthew 1:20 and Galatians 4:29: [CR3] "So Isaac is 'after the Spirit'" alongside Sarah bearing Abraham a son.`,
  },
  {
    label: 'Live 2026-12-29_1104 chatgpt P9 CHALLENGER',
    side: 'CHALLENGER',
    roundKey: 'DR3',
    roundText: `In Matthew 1:20 "of the Holy Ghost" marks the child's covenant origin in the Davidic line.`,
    reason: `Matthew 1:20; John 3:6. [DR3] "'of the Holy Ghost' marks the child's covenant origin."`,
  },
  {
    label: 'Paid Terra run92_asis_terra P2 DEFENDER',
    side: 'DEFENDER',
    roundKey: 'CR3',
    roundText: 'In Matthew 1:20 "of the Holy Ghost" is said of "that which is conceived", so it gives the source of the conceived.',
    reason: `Amos 1:13; answer Matthew 1:20. Source: [CR3] "'of the Holy Ghost' is said of 'that which is conceived'".`,
  },
  {
    label: 'Paid Terra run92_asis_terra P11 CHALLENGER',
    side: 'CHALLENGER',
    roundKey: 'DR3',
    roundText: `**[L4]** "Of the Holy Ghost" marks the child's holy origin without removing Davidic paternity.`,
    reason: `Matthew 1:20; answer John 3:6. Origin: [DR3] "'Of the Holy Ghost' marks the Anointed."`,
  },
  {
    label: 'Paid Terra run92_asis_terra_return P2 DEFENDER',
    side: 'DEFENDER',
    roundKey: 'CR3',
    roundText: 'Here "of Gilead" tells whose women these are.',
    reason: `Amos 1:13; answer Matthew 1:20. Source: [CR3] "Here 'of Gilead' tells whose women these are."`,
  },
  {
    label: 'Paid Terra run92_turned_terra P8 CHALLENGER',
    side: 'CHALLENGER',
    roundKey: 'DR3',
    roundText: 'In Matthew 1:20 "of the Holy Ghost" is said of "that which is conceived", so it gives the source of the conceived.',
    reason: `Amos 1:13; Matthew 1:20: source. [DR3] "In Matthew 1:20 'of the Holy Ghost' is said of 'that which is conceived'."`,
  },
];

test('OQ-1: all 6 distinct stored/paid STANDS cases pass when ON for their seat, fail when OFF or only other seat ON', async () => {
  for (const c of REAL_CASES) {
    const other: LedgerSide = c.side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
    const rounds = { [c.roundKey]: c.roundText };
    await withEnv(stripEnv([]), () => {
      assert.equal(holdsWordsOfSide(c.reason, rounds, c.side), false, `${c.label}: must stay false OFF`);
    });
    await withEnv(stripEnv([other]), () => {
      assert.equal(holdsWordsOfSide(c.reason, rounds, c.side), false, `${c.label}: other seat ON must not leak`);
    });
    await withEnv(stripEnv([c.side]), () => {
      assert.equal(holdsWordsOfSide(c.reason, rounds, c.side), true, `${c.label}: must pass when ON`);
    });
  }
});

for (const side of SIDES) {
  const other: LedgerSide = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const rk = side === 'DEFENDER' ? 'CR3' : 'DR3';

  test(`OQ-2 ${side}: internal apostrophe ("David's") stays intact; "loins'" reads the same on both compared texts`, async () => {
    await withEnv(stripEnv([side]), () => {
      // Internal apostrophe preserved
      assert.deepEqual(plainWords("David's seed", side), ["david's", 'seed']);
      assert.deepEqual(plainWords("'David's' seed", side), ["david's", 'seed']);
      assert.equal(
        holdsWordsOfSide("the fruit of David's loins stands", { [rk]: "the fruit of David's loins stands here" }, side),
        true,
      );
      assert.equal(
        holdsWordsOfSide("the fruit of Davids loins stands", { [rk]: "the fruit of David's loins stands here" }, side),
        false,
      );
      assert.equal(wordsStandIn("of David's loins", "fruit of David's loins", side), true);
      assert.equal(wordsStandIn('of Davids loins', "fruit of David's loins", side), false);

      // Trailing single quote ("loins'") equal on BOTH sides (and curly quotes normalized too)
      assert.deepEqual(plainWords("loins'", side), ['loins']);
      assert.deepEqual(plainWords("loins\u2019", side), ['loins']);
      assert.equal(
        holdsWordsOfSide("fruit of his loins' according to", { [rk]: 'fruit of his loins according to the flesh' }, side),
        true,
      );
      assert.equal(
        holdsWordsOfSide('fruit of his loins according to', { [rk]: "fruit of his loins' according to the flesh" }, side),
        true,
      );
      assert.equal(
        holdsWordsOfSide("\u2018of the Holy Ghost\u2019 marks the child", { [rk]: 'In Matt 1:20 "of the Holy Ghost" marks the child' }, side),
        true,
      );
      assert.equal(wordsStandIn("his loins' according", 'of his loins according to the flesh', side), true);
      assert.equal(wordsStandIn('his loins according', "of his loins' according to the flesh", side), true);
    });
  });

  test(`OQ-3 ${side}: wrong cases refused (6 words differing by 1 word, 5 words, and quote marks alone)`, async () => {
    const round = { [rk]: 'the seed of David according to the flesh stands' };
    await withEnv(stripEnv([side]), () => {
      // 6 words differing by ONE word -> refused
      assert.equal(holdsWordsOfSide("'the seed of David' according by", round, side), false);
      assert.equal(holdsWordsOfSide("the seed of David's according to", round, side), false);
      assert.equal(wordsStandIn("'the seed of David' according by", round[rk], side), false);

      // 5 matching words only -> refused
      assert.equal(holdsWordsOfSide("'the seed of David' according", round, side), false);

      // Single quote mark alone or repeated marks alone -> refused
      for (const bad of ["'", "''", " ' ' ' ' ' ' ", "''' ''' ''' ''' ''' '''", "'word'", "'word' '"]) {
        assert.equal(holdsWordsOfSide(bad, round, side), false, `holdsWordsOfSide must refuse: ${bad}`);
        assert.equal(wordsStandIn(bad, round[rk], side), false, `wordsStandIn must refuse: ${bad}`);
      }
      assert.deepEqual(plainWords(" ' ' '' ", side), []);
    });
  });

  test(`OQ-4 ${side}: miss_ground (link_words, press_words, answer_words, withdrawal, sentencesThatHold) respects per-seat switch`, async () => {
    const r1 = side === 'DEFENDER' ? 'CR1' : 'DR1';
    const r2 = side === 'DEFENDER' ? 'CR2' : 'DR2';
    const linkId = side === 'DEFENDER' ? 'D5' : 'C6';
    const rounds = {
      [r1]: `LINK ${linkId.slice(1)}: The phrase "of the Holy Ghost" names the divine covenant origin of David's seed.`,
      [r2]: [
        `ANSWER TO Romans 1:3: [L1] Romans 1:3 "made of the seed of David according to the flesh" [L4] Here "of the Holy Ghost" names the covenant origin and not fleshly paternity.`,
        `I withdraw the step that "of the Holy Ghost" replaces Joseph's line.`,
      ].join('\n'),
    };
    const press = {
      id: 'V1',
      verse: 'Romans 1:3',
      link: linkId,
      means: 'The phrase "seed of David" requires fleshly descent from David.',
      link_verses: ['Romans 1:3'],
    };
    const checkLacks = side === 'DEFENDER' ? defenderMissGroundLacks : challengerMissGroundLacks;

    const groundNotTakenUp = {
      case: 'NOT TAKEN UP',
      link_words: `The phrase 'of the Holy Ghost' names`,
      press_words: `The phrase 'seed of David' requires`,
      rows: ['Romans 1:3'],
    };
    const groundWithdrawn = {
      case: 'WITHDRAWN',
      link_words: `The phrase 'of the Holy Ghost' names`,
      answer_words: `Here 'of the Holy Ghost' names the covenant origin`,
      withdrawal: `I withdraw the step that 'of the Holy Ghost' replaces Joseph's line`,
      rows: ['Romans 1:3'],
    };

    // OFF: outer single quotes fail lookup (today's reading)
    await withEnv(fullSeatEnv([]), () => {
      assert.ok(checkLacks(groundNotTakenUp, press, rounds).length >= 2);
      assert.ok(checkLacks(groundWithdrawn, press, rounds).length >= 3);
      assert.equal(answerWordsStand(groundWithdrawn.answer_words, rounds[r2], rounds, side), false);
    });

    // Only OTHER seat ON: still fails (per-seat isolation)
    await withEnv(fullSeatEnv([other]), () => {
      assert.ok(checkLacks(groundWithdrawn, press, rounds).length >= 3);
      assert.equal(answerWordsStand(groundWithdrawn.answer_words, rounds[r2], rounds, side), false);
    });

    // Own seat ON: passes cleanly; wrong 1-word-off quote still fails
    await withEnv(fullSeatEnv([side]), () => {
      assert.deepEqual(checkLacks(groundNotTakenUp, press, rounds), []);
      assert.deepEqual(checkLacks(groundWithdrawn, press, rounds), []);
      assert.equal(answerWordsStand(groundWithdrawn.answer_words, rounds[r2], rounds, side), true);
      assert.equal(
        sentencesThatHold(`Here 'of the Holy Ghost' names the covenant`, rounds, side, ['Romans 1:3']).length,
        1,
      );
      const wrongOneWord = checkLacks(
        { ...groundWithdrawn, answer_words: `Here 'of the Holy Ghost' denies the covenant origin` },
        press,
        rounds,
      );
      assert.ok(wrongOneWord.some(x => x.includes('answer_words')));
      const markOnly = checkLacks({ ...groundWithdrawn, link_words: "'" }, press, rounds);
      assert.ok(markOnly.some(x => x.includes('link_words')));
    });
  });

  test(`OQ-5 ${side}: keystone (${side === 'DEFENDER' ? 'D5' : 'C6'}) end-to-end validateJudgeLedger -> deriveSeatOutcome -> winner`, async () => {
    const isDef = side === 'DEFENDER';
    const ownKs = isDef ? 'D5' : 'C6';
    const oppKs = isDef ? 'C6' : 'D5';
    const rOwn1 = isDef ? 'CR1' : 'DR1';
    const rOwn3 = isDef ? 'CR3' : 'DR3';
    const rOpp1 = isDef ? 'DR1' : 'CR1';
    const rOpp2 = isDef ? 'DR2' : 'CR2';
    const kjvRom13 = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
    const kjvMatt120 = 'Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.';
    const rounds: Record<string, string> = {
      [rOwn1]: `DECLARED CHAIN\nLINK ${ownKs.slice(1)} (KEYSTONE): The phrase "of the Holy Ghost" names the divine covenant origin of David's seed.`,
      [rOpp1]: `DECLARED CHAIN\nLINK ${oppKs.slice(1)} (KEYSTONE): The Davidic seed passes according to the flesh.`,
      [rOpp2]: `PRESS ON ${ownKs}\n[L1] Romans 1:3: "${kjvRom13}"\nMEANS: "seed of David" requires fleshly descent.`,
      [rOwn3]: `ANSWER TO Romans 1:3:\n[L1] Matthew 1:20: "${kjvMatt120}"\n[L4] Here "of the Holy Ghost" marks the child's covenant origin in David's house.`,
    };
    const checklist: CanonicalChecklist = {
      defender_links: [
        { id: isDef ? ownKs : oppKs, side: 'DEFENDER', claim: 'Defender keystone', is_keystone: true },
      ],
      challenger_links: [
        { id: isDef ? oppKs : ownKs, side: 'CHALLENGER', claim: 'Challenger keystone', is_keystone: true },
      ],
      pressed_verses: [
        { id: 'V1', side, verse: 'Romans 1:3', target_link: ownKs, means: '"seed of David" requires fleshly descent.' },
      ],
      collisions: [
        {
          id: 'P1',
          def_link: isDef ? ownKs : oppKs,
          chal_link: isDef ? oppKs : ownKs,
          verse: 'Romans 1:3',
          verses: ['Romans 1:3'],
          target_side: side,
        },
      ],
      defender_keystone_id: isDef ? ownKs : oppKs,
      challenger_keystone_id: isDef ? oppKs : ownKs,
    };

    const kjvMap = new Map<string, string>([
      ['romans 1:3', kjvRom13],
      ['matthew 1:20', kjvMatt120],
    ]);
    const validLayers = {
      l1: `Romans 1:3 "${kjvRom13}"`,
      l2: 'sperma G4690 seed',
      l3: `Matthew 1:20 "${kjvMatt120}"`,
      l4: 'The laid rows establish the reading.',
      links: {
        l1: 'Romans 1:3 states seed of David.',
        l2: 'sperma names literal seed.',
        l3: 'Matthew 1:20 names the Holy Ghost.',
      },
    };

    // Part A: STANDS on keystone with outer single-quoted 6-word match
    const standsLedger: VerdictLedger = {
      links: [
        { id: isDef ? ownKs : oppKs, side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Stands on laid rows.', layers: validLayers },
        { id: isDef ? oppKs : ownKs, side: 'CHALLENGER', status: 'STANDS', is_keystone: true, reason: 'Stands on laid rows.', layers: validLayers },
      ],
      answer_checks: [
        { id: 'V1', side, verse: 'Romans 1:3', grade: 'MEETS', reason: 'Answer meets the press.', layers: validLayers },
      ],
      collisions: [
        {
          id: 'P1',
          def_link: isDef ? ownKs : oppKs,
          chal_link: isDef ? oppKs : ownKs,
          verse: 'Romans 1:3',
          grade: 'STANDS',
          reason: `Step on origin: [${rOwn3}] "Here 'of the Holy Ghost' marks the child's covenant origin."`,
          layers: validLayers,
        },
      ],
    };

    await withEnv(fullSeatEnv([]), () => {
      assert.ok(standsWithoutWords(standsLedger.collisions[0].reason, rounds, side).length > 0);
      const valOff = validateJudgeLedger(standsLedger, rounds, () => ({ valid: true }), checklist, {
        checkStandsKjv: true,
        requireAllChecklistItems: true,
        kjvTextByRef: kjvMap,
      });
      assert.ok(valOff.defects.some(d => d.code === 'STANDS_REASON_RETURN' && d.item_id === 'P1'));
    });

    const deriveOpts = {
      defender_presses_on_links: pressesOnDefenderLinks(checklist),
      challenger_presses_on_links: pressesOnChallengerLinks(checklist),
      defender_miss_ground_rounds: rounds,
      challenger_miss_ground_rounds: rounds,
    };

    await withEnv(fullSeatEnv([side]), () => {
      assert.equal(standsWithoutWords(standsLedger.collisions[0].reason, rounds, side), '');
      const valOn = validateJudgeLedger(standsLedger, rounds, () => ({ valid: true }), checklist, {
        checkStandsKjv: true,
        requireAllChecklistItems: true,
        kjvTextByRef: kjvMap,
      });
      assert.equal(valOn.defects.some(d => d.code === 'STANDS_REASON_RETURN'), false, JSON.stringify(valOn.defects));
      const out = deriveSeatOutcome(standsLedger, deriveOpts);
      const standing = isDef ? out.defense_standing : out.challenge_standing;
      assert.notEqual(standing, 'KEYSTONE BROKEN');
    });

    // Part B: MISSES(c) on keystone with outer single-quoted link_words & answer_words -> fails keystone when ON, not when OFF
    const missesLedger: VerdictLedger = {
      links: standsLedger.links,
      answer_checks: [
        {
          id: 'V1',
          side,
          verse: 'Romans 1:3',
          grade: 'MISSES',
          reason: 'Inference lacks two lower layers.',
          layers: {
            ...validLayers,
            miss_ground: {
              case: 'NOT FOOTED',
              link_words: `The phrase 'of the Holy Ghost' names`,
              answer_words: `Here 'of the Holy Ghost' marks the child's covenant origin`,
              not_shown: 'Fewer than two lower layers bear on the step.',
              rows: ['Matthew 1:20'],
            },
          },
        },
      ],
      collisions: [
        {
          id: 'P1',
          def_link: isDef ? ownKs : oppKs,
          chal_link: isDef ? oppKs : ownKs,
          verse: 'Romans 1:3',
          grade: 'UNDERDETERMINED',
          reason: 'OPEN: (b) inference not footed.',
          layers: validLayers,
        },
      ],
    };

    await withEnv(fullSeatEnv([]), () => {
      const outOff = deriveSeatOutcome(missesLedger, deriveOpts);
      const standingOff = isDef ? outOff.defense_standing : outOff.challenge_standing;
      assert.notEqual(standingOff, 'KEYSTONE BROKEN', 'OFF: outer-quoted miss_ground stays ungrounded');
    });

    await withEnv(fullSeatEnv([side]), () => {
      const outOn = deriveSeatOutcome(missesLedger, deriveOpts);
      const standingOn = isDef ? outOn.defense_standing : outOn.challenge_standing;
      assert.equal(standingOn, 'KEYSTONE BROKEN', 'ON: outer-quoted miss_ground passes and breaks keystone');
      assert.equal(outOn.result_word, isDef ? 'CHALLENGER WINS' : 'DEFENDER WINS');
      assert.equal(outOn.verdict_tag, isDef ? 'BROKEN' : 'HELD');
    });
  });

  test(`OQ-6 ${side}: switch constant exported cleanly`, () => {
    assert.ok(SWITCH[side].endsWith('_ENABLED'));
  });
}
