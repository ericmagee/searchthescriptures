/**
 * Phase 258: Commitment 15 + Unfooted Keystone Failure + A5 Symmetric Integration
 * (`WALL-20077 B`, `WALL-20086 A`, `80548f2c9:keystone_words_for_your_yes.md`).
 *
 * Proves:
 *  1. 16-case matrix (8 fail + 8 must-NOT-fail) for Defender & Challenger keystones across
 *     BROKEN, CONCEDED, WITHDRAWN, and UNFOOTED_L4 (including separate CK with same_as dedup
 *     and WALL-20055 B 3-narrowing excess where keystone STANDS).
 *  2. WALL-20077 B Point 2: C3 `hasAllFourNonBlankKeystoneLayers` requires ALL FOUR layers
 *     (`[L1]`, `[L2]`, `[L3]`, `[L4]`), NONE blank.
 *  3. WALL-20077 B Point 3: C2/C3/C6 `hasKeystoneOwnUnfootedEntry` handles commas, semicolons,
 *     bare-space (`D5 UNFOOTED_L4`), quoted words between ID and grade, while rejecting neighbour
 *     grades, negations (`D5 is not UNFOOTED_L4`), premise tags, and superseded lines (24 shapes).
 *  4. C4.4 (`own_grade` on CK) + C7 (`KEYSTONE: CONCEDED`, `syncKeystoneRulingCard`, `BROKEN-2`)
 *     + P12 `circular_ground.ts` anchor.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  deriveSeatOutcome,
  resolveValidatedReconAcceptGrade,
  STANDING_COLLAPSED,
  STANDING_KEYSTONE_BROKEN,
  STANDING_KEYSTONE_HELD,
  STANDING_KEYSTONE_NOT_CHALLENGED,
  STANDING_ONE_LINK_FAILED,
  STANDING_SELF_SUPPORTED,
  STANDING_UNBROKEN,
  KEYSTONE_STATUS_BROKEN,
  KEYSTONE_STATUS_NARROWED_EXCESS,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  hasAllFourNonBlankKeystoneLayers,
  hasKeystoneOwnUnfootedEntry,
} from '../core/cure.ts';
import {
  PHASE2_A1_ACKNOWLEDGMENT_RULE,
  PHASE2_S4_STATEMENT_ANSWERS_RULE,
} from '../core/bad_testimony_dashboard.ts';
import { answersWordsWithGround, NO_GROUND_BINDS_NO_GRADE_RULE } from '../core/circular_ground.ts';
import { syncKeystoneRulingCard } from '../core/sendback.ts';
import {
  ORACLE_CHAL_AGGRESSIVE_OBJECTIVE,
  ORACLE_CHAL_C2_COACHING,
  ORACLE_CHAL_PHASE_OBJECTIVE_CORE,
  ORACLE_DEF_PHASE_WEAKNESS_CORE,
  POSTURE_HEADS as INTAKE_POSTURE_HEADS,
  POSTURE_PART2 as INTAKE_POSTURE_PART2,
  POSTURE_PROMPT as INTAKE_POSTURE_PROMPT,
} from '../prompts/intake_prompts.ts';
import {
  CURE_RULE_GENERAL,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_HEADS,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';

function baseStandingLedger(): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C3', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Romans 1:3', grade: 'MEETS' },
      { id: 'V2', side: 'CHALLENGER', verse: 'Matthew 1:20', grade: 'MEETS' },
    ],
    collisions: [
      { id: 'P1', def_link: 'D3', chal_link: null, verse: 'Matthew 1:20', grade: 'STANDS' },
      { id: 'P2', def_link: null, chal_link: 'C3', verse: 'Romans 1:3', grade: 'STANDS' },
    ],
  };
}

test('C15-1 (WALL-20086 A Proof 3): 16-case symmetric matrix (8 fail + 8 must-NOT-fail) for Defender & Challenger keystones', () => {
  // ---- DEFENDER KEYSTONE (D3) ----
  // (1a) FAIL: Defender keystone BROKEN at collision -> CHALLENGER WINS, KEYSTONE BROKEN
  {
    const l = baseStandingLedger();
    l.collisions[0].grade = 'DEFENDER_LINK_BROKEN';
    const o = deriveSeatOutcome(l);
    assert.equal(o.keystone, 'BROKEN');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.def_links_summary?.keystone_status, KEYSTONE_STATUS_BROKEN);
    assert.equal(o.result_word, 'CHALLENGER WINS');
  }
  // (1a-safe) MUST NOT FAIL: Defender keystone collision UNDERDETERMINED (not broken) -> DEFENDER WINS, STANDS
  {
    const l = baseStandingLedger();
    l.collisions[0].grade = 'UNDERDETERMINED';
    const o = deriveSeatOutcome(l);
    assert.equal(o.keystone, 'STANDS');
    assert.equal(o.defense_standing, STANDING_UNBROKEN);
    assert.equal(o.result_word, 'DEFENDER WINS');
  }

  // (1b) FAIL: Defender keystone CONCEDED -> CHALLENGER WINS, KEYSTONE BROKEN
  {
    const l = baseStandingLedger();
    l.links[2].status = 'CONCEDED';
    const o = deriveSeatOutcome(l);
    assert.equal(o.keystone, 'BROKEN');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.result_word, 'CHALLENGER WINS');
  }
  // (1b-safe) MUST NOT FAIL: Defender non-keystone D1 CONCEDED (total=1) -> DEFENDER WINS, KEYSTONE HELD
  {
    const l = baseStandingLedger();
    l.links[0].status = 'CONCEDED';
    const o = deriveSeatOutcome(l);
    assert.equal(o.keystone, 'STANDS');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_HELD);
    assert.equal(o.result_word, 'DEFENDER WINS');
  }

  // (1c) FAIL: Defender keystone WITHDRAWN (entered concede / self-withdrawal on D3) -> CHALLENGER WINS, KEYSTONE BROKEN
  {
    const l = baseStandingLedger();
    const o = deriveSeatOutcome(l, { entered_conceded_links: [{ id: 'D3', side: 'DEFENDER' }] });
    assert.equal(o.keystone, 'BROKEN');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.result_word, 'CHALLENGER WINS');
  }
  // (1c-safe) MUST NOT FAIL: Defender non-keystone D2 withdrawn/entered-conceded (total=1) -> DEFENDER WINS, KEYSTONE HELD
  {
    const l = baseStandingLedger();
    const o = deriveSeatOutcome(l, { entered_conceded_links: [{ id: 'D2', side: 'DEFENDER' }] });
    assert.equal(o.keystone, 'STANDS');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_HELD);
    assert.equal(o.result_word, 'DEFENDER WINS');
  }

  // (1d) FAIL: Defender keystone WITHOUT FOOTING (UNFOOTED_L4) -> CHALLENGER WINS, KEYSTONE BROKEN
  {
    const l = baseStandingLedger();
    l.links[2].status = 'UNFOOTED_L4';
    const o = deriveSeatOutcome(l);
    assert.equal(o.keystone, 'BROKEN');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.def_links_summary?.keystone_status, KEYSTONE_STATUS_BROKEN);
    assert.equal(o.result_word, 'CHALLENGER WINS');
  }
  // (1d-safe) MUST NOT FAIL: Defender non-keystone D1 UNFOOTED_L4 (total=1), AND WALL-20055 B 3-narrowing excess -> keystone STANDS!
  {
    const l = baseStandingLedger();
    l.links[0].status = 'UNFOOTED_L4';
    const o = deriveSeatOutcome(l);
    assert.equal(o.keystone, 'STANDS');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_HELD);
    assert.equal(o.result_word, 'DEFENDER WINS');

    const lNarrow = baseStandingLedger();
    lNarrow.links[0].status = 'NARROWED_SPARED';
    lNarrow.links[1].status = 'NARROWED_SPARED';
    lNarrow.links[2].status = 'NARROWED_SPARED';
    const oN = deriveSeatOutcome(lNarrow);
    assert.equal(oN.keystone, 'STANDS', 'WALL-20055 B: keystone among 3 NARROWED_SPARED links MUST STAND');
    assert.equal(oN.defense_standing, STANDING_ONE_LINK_FAILED);
    assert.equal(oN.def_links_summary?.keystone_status, KEYSTONE_STATUS_NARROWED_EXCESS);
    assert.equal(oN.result_word, 'DEFENDER WINS');
  }

  // ---- CHALLENGER KEYSTONE (C3 & separate CK) ----
  // Make Defender chain collapse (D1+D2 CONCEDED) so Challenger WOULD win whenever Challenger keystone stands!
  const defCollapsedLedger = (): VerdictLedger => {
    const l = baseStandingLedger();
    l.links[0].status = 'CONCEDED';
    l.links[1].status = 'CONCEDED';
    return l;
  };

  // (2a) FAIL: Challenger keystone BROKEN at collision -> UNDERDETERMINED (Challenger does NOT win), KEYSTONE BROKEN
  {
    const l = defCollapsedLedger();
    l.collisions[1].grade = 'CHALLENGER_LINK_BROKEN';
    const o = deriveSeatOutcome(l);
    assert.equal(o.chal_keystone, 'BROKEN');
    assert.equal(o.challenge_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.chal_links_summary?.keystone_status, KEYSTONE_STATUS_BROKEN);
    assert.equal(o.result_word, 'UNDERDETERMINED');
  }
  // (2a-safe) MUST NOT FAIL: Challenger keystone collision UNDERDETERMINED -> CHALLENGER WINS, STANDS
  {
    const l = defCollapsedLedger();
    l.collisions[1].grade = 'UNDERDETERMINED';
    const o = deriveSeatOutcome(l);
    assert.equal(o.chal_keystone, 'STANDS');
    assert.equal(o.challenge_standing, STANDING_UNBROKEN);
    assert.equal(o.result_word, 'CHALLENGER WINS');
  }

  // (2b) FAIL: Challenger keystone CONCEDED -> UNDERDETERMINED, KEYSTONE BROKEN
  {
    const l = defCollapsedLedger();
    l.links[5].status = 'CONCEDED';
    const o = deriveSeatOutcome(l);
    assert.equal(o.chal_keystone, 'BROKEN');
    assert.equal(o.challenge_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.result_word, 'UNDERDETERMINED');
  }
  // (2b-safe) MUST NOT FAIL: Challenger non-keystone C1 CONCEDED (total=1) -> CHALLENGER WINS, KEYSTONE HELD
  {
    const l = defCollapsedLedger();
    l.links[3].status = 'CONCEDED';
    const o = deriveSeatOutcome(l);
    assert.equal(o.chal_keystone, 'STANDS');
    assert.equal(o.challenge_standing, STANDING_KEYSTONE_HELD);
    assert.equal(o.result_word, 'CHALLENGER WINS');
  }

  // (2c) FAIL: Challenger keystone WITHDRAWN (entered concede on C3) -> UNDERDETERMINED, KEYSTONE BROKEN
  {
    const l = defCollapsedLedger();
    const o = deriveSeatOutcome(l, { entered_conceded_links: [{ id: 'C3', side: 'CHALLENGER' }] });
    assert.equal(o.chal_keystone, 'BROKEN');
    assert.equal(o.challenge_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.result_word, 'UNDERDETERMINED');
  }
  // (2c-safe) MUST NOT FAIL: Challenger non-keystone C2 entered-conceded (total=1) -> CHALLENGER WINS, KEYSTONE HELD
  {
    const l = defCollapsedLedger();
    const o = deriveSeatOutcome(l, { entered_conceded_links: [{ id: 'C2', side: 'CHALLENGER' }] });
    assert.equal(o.chal_keystone, 'STANDS');
    assert.equal(o.challenge_standing, STANDING_KEYSTONE_HELD);
    assert.equal(o.result_word, 'CHALLENGER WINS');
  }

  // (2d) FAIL: Challenger keystone WITHOUT FOOTING (UNFOOTED_L4 on C3 AND on separate CK with same_as dedup!)
  {
    const l = defCollapsedLedger();
    l.links[5].status = 'UNFOOTED_L4';
    const o = deriveSeatOutcome(l);
    assert.equal(o.chal_keystone, 'BROKEN');
    assert.equal(o.challenge_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(o.chal_links_summary?.keystone_status, KEYSTONE_STATUS_BROKEN);
    assert.equal(o.result_word, 'UNDERDETERMINED');

    // Separate CK graded UNFOOTED_L4 with same_as pointing to C1 (also UNFOOTED_L4):
    // count MUST NOT double-count (bd.total === 1, KEYSTONE BROKEN not COLLAPSED), AND Challenger keystone STILL FAILS!
    const lCk = defCollapsedLedger();
    lCk.links = [
      ...lCk.links.filter(x => x.side === 'DEFENDER'),
      { id: 'C1', side: 'CHALLENGER', status: 'UNFOOTED_L4' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      {
        id: 'CK',
        side: 'CHALLENGER',
        status: 'UNFOOTED_L4',
        is_keystone: true,
        same_as: 'C1',
        same_as_ck_quote: '[DR1] Challenger thesis line.',
        same_as_link_quote: '[DR1] C1 thesis line.',
      },
    ];
    const oCk = deriveSeatOutcome(lCk);
    assert.equal(oCk.chal_breakdown?.total, 1, 'same_as dedup MUST keep total failed links at 1 (no double count)');
    assert.equal(oCk.chal_keystone, 'BROKEN', 'CK graded UNFOOTED_L4 MUST still fail Challenger keystone even after same_as dedup');
    assert.equal(oCk.challenge_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(oCk.result_word, 'UNDERDETERMINED');
  }
  // (2d-safe) MUST NOT FAIL: Challenger non-keystone C1 UNFOOTED_L4 (total=1), AND Challenger 3-narrowing excess -> keystone STANDS!
  {
    const l = defCollapsedLedger();
    l.links[3].status = 'UNFOOTED_L4';
    const o = deriveSeatOutcome(l);
    assert.equal(o.chal_keystone, 'STANDS');
    assert.equal(o.challenge_standing, STANDING_KEYSTONE_HELD);
    assert.equal(o.result_word, 'CHALLENGER WINS');

    const lNarrow = defCollapsedLedger();
    lNarrow.links[3].status = 'NARROWED_SPARED';
    lNarrow.links[4].status = 'NARROWED_SPARED';
    lNarrow.links[5].status = 'NARROWED_SPARED';
    const oN = deriveSeatOutcome(lNarrow);
    assert.equal(oN.chal_keystone, 'STANDS', 'WALL-20055 B: Challenger keystone among 3 NARROWED_SPARED links MUST STAND');
    assert.equal(oN.challenge_standing, STANDING_ONE_LINK_FAILED);
    assert.equal(oN.chal_links_summary?.keystone_status, KEYSTONE_STATUS_NARROWED_EXCESS);
    assert.equal(oN.result_word, 'CHALLENGER WINS');
  }

  // Both chains standing cleanly -> SELF-SUPPORTED, DEFENDER WINS
  {
    const o = deriveSeatOutcome(baseStandingLedger());
    assert.equal(o.defense_standing, STANDING_SELF_SUPPORTED);
    assert.equal(o.challenge_standing, STANDING_SELF_SUPPORTED);
    assert.equal(o.result_word, 'DEFENDER WINS');
  }

  // Unpressed keystone with 1 non-keystone fail -> KEYSTONE NOT CHALLENGED (still STANDS)
  {
    const l = baseStandingLedger();
    l.collisions = [];
    l.links[0].status = 'CONCEDED';
    const o = deriveSeatOutcome(l);
    assert.equal(o.keystone, 'STANDS');
    assert.equal(o.defense_standing, STANDING_KEYSTONE_NOT_CHALLENGED);
    assert.equal(o.result_word, 'DEFENDER WINS');

    // Both keystones unfooted -> UNDERDETERMINED, both KEYSTONE BROKEN
    const lBoth = baseStandingLedger();
    lBoth.links[2].status = 'UNFOOTED_L4';
    lBoth.links[5].status = 'UNFOOTED_L4';
    const oBoth = deriveSeatOutcome(lBoth);
    assert.equal(oBoth.keystone, 'BROKEN');
    assert.equal(oBoth.chal_keystone, 'BROKEN');
    assert.equal(oBoth.defense_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(oBoth.challenge_standing, STANDING_KEYSTONE_BROKEN);
    assert.equal(oBoth.result_word, 'UNDERDETERMINED');

    // 2+ failed links including unfooted keystone -> COLLAPSED + keystone BROKEN
    const lTwo = baseStandingLedger();
    lTwo.links[0].status = 'CONCEDED';
    lTwo.links[2].status = 'UNFOOTED_L4';
    const oTwo = deriveSeatOutcome(lTwo);
    assert.equal(oTwo.keystone, 'BROKEN');
    assert.equal(oTwo.defense_standing, STANDING_COLLAPSED);
    assert.equal(oTwo.def_links_summary?.keystone_status, KEYSTONE_STATUS_BROKEN);
    assert.equal(oTwo.result_word, 'CHALLENGER WINS');
  }
});

test('C15-2 (WALL-20077 B Point 2): hasAllFourNonBlankKeystoneLayers requires all 4 layers [L1]-[L4], none blank', () => {
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): KEYSTONE: D5 -- BROKEN -- D5: UNFOOTED_L4 | [L1] Romans 1:3 "seed of David" | [L2] sperma (G4690, seed) | [L3] Matthew 1:16 "Joseph" | [L4] D5 lacks footing.',
    ),
    true,
  );
  // Missing L2 -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): [L1] Romans 1:3 "seed of David" | [L3] Matthew 1:16 "Joseph" | [L4] D5 lacks footing.',
    ),
    false,
  );
  // Missing L3 -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): [L1] Romans 1:3 "seed of David" | [L2] sperma (G4690) | [L4] D5 lacks footing.',
    ),
    false,
  );
  // Blank L2 -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): [L1] Romans 1:3 "seed of David" | [L2]   | [L3] Matthew 1:16 "Joseph" | [L4] D5 lacks footing.',
    ),
    false,
  );
  // Punctuation-only L2 -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): [L1] Romans 1:3 "seed of David" | [L2] -- | [L3] Matthew 1:16 "Joseph" | [L4] D5 lacks footing.',
    ),
    false,
  );
  // Blank L3 -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): [L1] Romans 1:3 "seed of David" | [L2] sperma (G4690) | [L3] | [L4] D5 lacks footing.',
    ),
    false,
  );
  // Blank L4 -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): [L1] Romans 1:3 "seed of David" | [L2] sperma (G4690) | [L3] Matthew 1:16 "Joseph" | [L4] ',
    ),
    false,
  );
  // Missing L1 -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      'K-SC (D5): [L2] sperma (G4690) | [L3] Matthew 1:16 "Joseph" | [L4] D5 lacks footing.',
    ),
    false,
  );
  // Multiline layer value after [L1]:\n... (#7338 Defect 1) -> true!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      '[L1]:\nMatthew 1:1 "The book of the generation of Jesus Christ"\n[L2]:\nG1078 genesis (generation)\n[L3]:\nRomans 1:3 "seed of David"\n[L4]:\nD5 lacks footing.',
    ),
    true,
  );
  // Multiline blank layer ([L1]:\n[L2] ...) -> false!
  assert.equal(
    hasAllFourNonBlankKeystoneLayers(
      '[L1]:\n[L2]: G1078 genesis\n[L3]: Romans 1:3 "seed of David"\n[L4]: D5 lacks footing.',
    ),
    false,
  );
});

test('C15-3 (WALL-20077 B Point 3): hasKeystoneOwnUnfootedEntry handles all 24 shapes (commas, semicolons, bare space, quoted words, negations, neighbours)', () => {
  const positives: Array<[string, string, boolean?]> = [
    ['colon', 'D5: UNFOOTED_L4'],
    ['double-dash', 'D5 -- UNFOOTED_L4'],
    ['single-dash unexhibited', 'D5 - UNEXHIBITED'],
    ['keystone paren', 'D5 (keystone): UNFOOTED_L4'],
    ['LINK prefix', 'LINK D5: UNFOOTED_L4'],
    ['bullet', '- D5: UNFOOTED_L4'],
    ['numbered', '1. D5: UNEXHIBITED'],
    ['semicolon list', 'CONCEDED LINKS: 2 -- D3: UNFOOTED_L4; D5: UNFOOTED_L4'],
    ['comma list (WALL-20077 B 3)', 'CONCEDED LINKS: 2 -- D3: UNFOOTED_L4, D5: UNFOOTED_L4'],
    ['bare space no mark (WALL-20077 B 3)', 'D5 UNFOOTED_L4'],
    ['bare space unexhibited', 'D5 UNEXHIBITED'],
    ['quoted words with comma + colon (WALL-20077 B 3)', 'D5 "Jesus was of the seed of David, according to the flesh": UNFOOTED_L4'],
    ['quoted words + double dash', 'D5 "Jesus was of the seed of David" -- UNFOOTED_L4'],
    ['quoted words + bare space', 'D5 "Jesus was of the seed of David" UNFOOTED_L4'],
    ['comma list with quoted words', 'CONCEDED LINKS: 2 -- D3: UNFOOTED_L4, D5 "the seed of David, after the flesh" -- UNFOOTED_L4'],
    ['markdown bold/backticks underscore preserved', '**D5**: `UNFOOTED_L4`'],
    ['K-SC prefixed cure line', 'K-SC (D5): KEYSTONE: D5 -- BROKEN -- D5: UNFOOTED_L4', true],
    ['DEFENDER CONCEDED LINKS header (#7338)', 'DEFENDER CONCEDED LINKS: 1 -- D5: UNFOOTED_L4'],
    ['pipe-separated K-SC cure line (#7338)', 'K-SC (D5): KEYSTONE: D5 -- BROKEN | D5: UNFOOTED_L4 | [L1] Romans 1:3 | [L2] G4690 | [L3] Matt 1:16 | [L4] Unfooted.', true],
    ['parenthetical UNFOOTED_L4 (#7338)', 'CONCEDED LINKS: 1 -- D5 (UNFOOTED_L4)'],
    ['parenthetical UNEXHIBITED (#7338)', 'CONCEDED LINKS: 1 -- D5 (UNEXHIBITED)'],
    ['parenthesized quote + double dash (#7338)', 'D5 ("the seed of David") -- UNFOOTED_L4'],
  ];
  for (const [label, line, stripKsc] of positives) {
    assert.equal(
      hasKeystoneOwnUnfootedEntry([line], 'D5', { stripKscPrefix: stripKsc }),
      true,
      `Expected TRUE for shape [${label}]: ${line}`,
    );
  }
  assert.equal(
    hasKeystoneOwnUnfootedEntry(['CHALLENGER CONCEDED LINKS: 1 -- C5: UNFOOTED_L4'], 'C5'),
    true,
    'Expected TRUE for CHALLENGER CONCEDED LINKS header (#7338)',
  );

  const negatives: Array<[string, string]> = [
    ['neighbour only', 'CONCEDED LINKS: 1 -- D3: UNFOOTED_L4'],
    ['neighbour comma before D5 STANDS', 'D4: UNFOOTED_L4, D5: STANDS'],
    ['D5 STANDS semicolon before neighbour', 'D5: STANDS; D4: UNFOOTED_L4'],
    ['parenthetical negation (#7338)', 'D5: STANDS (not UNFOOTED_L4)'],
    ['D50 boundary (#7338)', 'D50: UNFOOTED_L4'],
    ['negation UNFOOTED_L4 (WALL-20077 B 3)', 'D5 is not UNFOOTED_L4'],
    ['negation UNEXHIBITED', 'D5 is not UNEXHIBITED'],
    ['premise tag on D5', 'D5 [premise 2]: UNFOOTED_L4'],
    ['superseded entry', 'D5: UNFOOTED_L4 [superseded by send-back]'],
    ['D50 prefix collision', 'D50: UNFOOTED_L4'],
    ['inline prose mention', 'Opponent claimed D5 is UNFOOTED_L4'],
    ['D5 STANDS parenthetical negation', 'D5: STANDS (not UNFOOTED_L4)'],
  ];
  for (const [label, line] of negatives) {
    assert.equal(
      hasKeystoneOwnUnfootedEntry([line], 'D5'),
      false,
      `Expected FALSE for negative shape [${label}]: ${line}`,
    );
  }
});

test('C15-4: C4.4 CK own_grade UNFOOTED_L4, C7 KEYSTONE CONCEDED sync, P12 circular_ground anchor, and 80548f2c9 lines 182/204', () => {
  // C4.4: resolveValidatedReconAcceptGrade accepts UNFOOTED_L4 on CK in own_grade branch
  const ckOwn = resolveValidatedReconAcceptGrade(
    {
      item_id: 'CK',
      action: 'HOLD',
      own_grade: 'link',
      new_grade: 'UNFOOTED_L4',
      layers: {
        l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
        l2: 'sperma (G4690, seed)',
        l3: 'Matthew 1:16 "Jacob begat Joseph"',
        l4: 'CK lacks two-layer footing in DR1.',
      },
      statement: 'CK is unfooted on the laid rows.',
    } as never,
    undefined,
  );
  assert.equal(ckOwn, 'UNFOOTED_L4');

  // C7.4: syncKeystoneRulingCard accepts CONCEDED
  const synced = syncKeystoneRulingCard('RULING -- KEYSTONE D5 -- STANDS -- held.', 'D5', 'CONCEDED', true);
  assert.ok(synced.includes('CONCEDED (derived by the engine from KEYSTONE)'), `Unexpected synced card: ${synced}`);

  // P12: PHASE2_A1 / PHASE2_S4 no longer exempt CK, and circular_ground anchor still injects rule!
  assert.equal(PHASE2_A1_ACKNOWLEDGMENT_RULE.includes('other than CK'), false);
  assert.equal(PHASE2_S4_STATEMENT_ANSWERS_RULE.includes('On CK, OWN WORDS alone moves the grade.'), false);
  const savedFlag = process.env.CIRCULAR_GROUND_QUOTED_ENABLED;
  process.env.CIRCULAR_GROUND_QUOTED_ENABLED = 'true';
  try {
    const withGround = answersWordsWithGround(PHASE2_S4_STATEMENT_ANSWERS_RULE);
    assert.ok(withGround.includes(NO_GROUND_BINDS_NO_GRADE_RULE), 'circular_ground.ts anchor MUST fire on updated PHASE2_S4_STATEMENT_ANSWERS_RULE');
  } finally {
    if (savedFlag === undefined) delete process.env.CIRCULAR_GROUND_QUOTED_ENABLED;
    else process.env.CIRCULAR_GROUND_QUOTED_ENABLED = savedFlag;
  }

  // 80548f2c9 lines 182 & 204 MUST carry "on [L1]-[L4]" restored per WALL-20077 B 1 / WALL-20086 A 1
  const wantLine = 'OR failing keystone Dn on [L1]-[L4] (broken, conceded, withdrawn or left without footing), while keeping your own chain and your own keystone intact';
  assert.ok(ORACLE_CHAL_PHASE_OBJECTIVE_CORE.includes(wantLine), 'intake_prompts.ts:182 MUST match 80548f2c9');
  assert.ok(ORACLE_CHAL_AGGRESSIVE_OBJECTIVE.includes(wantLine), 'intake_prompts.ts:204 MUST match 80548f2c9');
  assert.ok(ORACLE_DEF_PHASE_WEAKNESS_CORE.includes('or if keystone Dn fails (broken, conceded, withdrawn or left without footing))'), 'intake_prompts.ts:193 MUST match 80548f2c9');
  assert.ok(ORACLE_CHAL_C2_COACHING.includes('at an unbroken 0-to-0 tie the defender wins'), 'intake_prompts.ts:215 MUST match 80548f2c9');

  // Commitment 15 title & closing anchor preserved across panel_prompts and intake_prompts
  const c15Title = 'Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.';
  assert.ok(POSTURE_HEADS.includes(c15Title));
  assert.ok(INTAKE_POSTURE_HEADS.includes(c15Title));
  for (const txt of [POSTURE_PART2, JUDGE_ENFORCER_JAGR, INTAKE_POSTURE_PART2, INTAKE_POSTURE_PROMPT]) {
    assert.ok(txt.includes(`### ${c15Title}`));
    assert.ok(txt.includes('One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.'));
  }
  assert.ok(PANEL_METHOD_TOP.includes('[0 or 1 conceded/unexhibited non-keystone premises]'));
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('BROKEN-2: 2w > n, OR the keystone link is CONCEDED, WITHDRAWN or left without footing.'));
  assert.ok(JUDGE_ENFORCER_USER_ROLE_REMINDER.includes('Commitment 15 by count alone without textual [L1]-[L3] exclusion or proved lack of footing'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('for both sides alike (D<n> for the defender; C<n> or CK for the challenger)'));
  assert.ok(CURE_RULE_GENERAL.includes('or when D<n> itself is left without footing (UNFOOTED_L4 / UNEXHIBITED)'));
});
