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
  buildChallengerPremiseToLinkMap,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  extractDeclaredNarrowedLinkIds,
  findLastRoundOfOwnLinks,
  ownLinkId,
  resolveValidatedReconAcceptGrade,
  validateJudgeLedger,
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
import { blocksOfSide, ownLinksNamed } from '../core/side_blocks.ts';
import { linkBlocks } from '../core/recon_shown.ts';
import {
  hasAllFourNonBlankKeystoneLayers,
  hasKeystoneOwnUnfootedEntry,
} from '../core/cure.ts';
import {
  PHASE2_A1_ACKNOWLEDGMENT_RULE,
  PHASE2_S4_STATEMENT_ANSWERS_RULE,
  resolveLinkIdForQuotedLine,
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
  // (complete with layers.links + reason so it passes with BOTH switches OFF and live switches ON)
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
        links: {
          l1: 'Romans 1:3 states Davidic seed according to the flesh.',
          l2: 'G4690 sperma denotes bodily offspring.',
          l3: 'Matthew 1:16 traces Joseph as husband of Mary.',
        },
        l4: 'CK lacks two-layer footing in DR1.',
      },
      reason: 'CK is unfooted on the laid rows.',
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

// ============================================================================
// C15-5: WALL-20101 Point B -- Challenger DR3 LINK <n> Carry-Through Rule
// ============================================================================
test('C15-5 (WALL-20101 Point B): Challenger DR3 LINK n carries through CR3 premise to declared C<k>, explicit C<k> stays direct, unmapped premise gives null, across all 4 readers', () => {
  const rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Matthew 1:20 names the Holy Ghost.',
      '2. C2: Luke 1:35 names overshadowing.',
      '3. C3: Hebrews 7:14 states sprang out of Juda.',
      '4. C4: Romans 1:3 seed through Mary.',
      '5. C5: No man begot Christ.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C4: "Romans 1:3 seed through Mary."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh" [L2] sperma [L3] Acts 2:30 -- MEANS: "seed"',
      '2. LINK C1: "Matthew 1:20 names the Holy Ghost."',
      'PRESSED WITH:',
      '- Matthew 1:20 "that which is conceived in her is of the Holy Ghost" [L2] gennao [L3] Luke 1:35 -- MEANS: "origin"',
      '3. LINK C5: "No man begot Christ."',
      'PRESSED WITH:',
      '- Luke 1:35 "the power of the Highest shall overshadow thee" [L2] episkiazo [L3] Matthew 1:20 -- MEANS: "overshadow"',
    ].join('\n'),
    DR2: '### LINK 2: NARROWED TO: Bare DR2 heading must NOT claim C2.\n### C3: NARROWED TO: Explicit C3 narrowing.\n[L1] Hebrews 7:14\n[L4] C3 narrowed.',
    DR3: [
      '### LINK 1: SUPPORTED',
      '[L1] Romans 1:3',
      '[L4] Unique body text for DR3 LINK 1 answering Premise 1 on C4.',
      '',
      '### LINK 5 [premise 2]: SUPPORTED',
      '[L1] Matthew 1:20',
      '[L4] Unique body text for DR3 LINK 5 answering Premise 2 on C1.',
      '',
      '### LINK 9: SUPPORTED',
      '[L1] Genesis 1:1',
      '[L4] Unique body text for DR3 LINK 9 with no CR3 Premise 9 target.',
    ].join('\n'),
    DR4: '### LINK 3\n[L4] Answers Premise 3 on C5.\n### C2\n[L4] Explicit C2 defense.',
  };

  const cl = extractCanonicalChecklist(rounds);
  const premMap = buildChallengerPremiseToLinkMap(rounds, cl);
  assert.equal(premMap.get(1), 'C4');
  assert.equal(premMap.get(2), 'C1');
  assert.equal(premMap.get(3), 'C5');
  assert.equal(premMap.has(9), false);

  // ownLinkId direct tests
  assert.equal(ownLinkId('CHALLENGER', 1, '', { chalDeclaredInDr1: true, premiseToLink: premMap, roundKey: 'DR3' }), 'C4');
  assert.equal(ownLinkId('CHALLENGER', 5, '[premise 2]', { chalDeclaredInDr1: true, premiseToLink: premMap, roundKey: 'DR3' }), 'C1');
  assert.equal(ownLinkId('CHALLENGER', 9, '', { chalDeclaredInDr1: true, premiseToLink: premMap, roundKey: 'DR3' }), null);
  assert.equal(ownLinkId('CHALLENGER', 2, '', { chalDeclaredInDr1: true, premiseToLink: premMap, roundKey: 'DR2' }), null);

  // extractDeclaredNarrowedLinkIds: explicit C3 captured; bare DR2 LINK 2 NOT mapped to C2
  const narrowed = extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER');
  assert.equal(narrowed.has('C3'), true);
  assert.equal(narrowed.has('C2'), false);

  // findLastRoundOfOwnLinks: C4 -> 3, C1 -> 3, C5 -> 4, C2 -> 4
  const lastR = findLastRoundOfOwnLinks(rounds, 'CHALLENGER');
  assert.equal(lastR.get('C4'), 3);
  assert.equal(lastR.get('C1'), 3);
  assert.equal(lastR.get('C5'), 4);
  assert.equal(lastR.get('C2'), 4);

  // side_blocks: DR3 LINK 1 -> C4, DR3 LINK 5 [premise 2] -> C1, DR3 LINK 9 -> []
  assert.deepEqual(ownLinksNamed('LINK 1: SUPPORTED', 'CHALLENGER', 'DR3', true, true, premMap), ['C4']);
  assert.deepEqual(ownLinksNamed('LINK 5 [premise 2]: SUPPORTED', 'CHALLENGER', 'DR3', true, true, premMap), ['C1']);
  assert.deepEqual(ownLinksNamed('LINK 9: SUPPORTED', 'CHALLENGER', 'DR3', true, true, premMap), []);
  assert.deepEqual(ownLinksNamed('LINK C2: SUPPORTED', 'CHALLENGER', 'DR3', true, true, premMap), ['C2']);
  const sideBlks = blocksOfSide(rounds, 'CHALLENGER');
  assert.ok(sideBlks.some(b => b.round === 'DR3' && b.links.has('C4') && b.text.includes('Unique body text for DR3 LINK 1')));
  assert.ok(sideBlks.some(b => b.round === 'DR3' && b.links.has('C1') && b.text.includes('Unique body text for DR3 LINK 5')));
  assert.ok(!sideBlks.some(b => b.round === 'DR3' && b.links.has('C5') && b.text.includes('Unique body text for DR3 LINK 5')));

  // recon_shown: linkBlocks finds DR3 LINK 5 [premise 2] under C1 and NOT under C5
  assert.ok(linkBlocks(rounds, cl, 'C1').some(b => b.round === 'DR3' && b.text.includes('Unique body text for DR3 LINK 5')));
  assert.ok(!linkBlocks(rounds, cl, 'C5').some(b => b.round === 'DR3' && b.text.includes('Unique body text for DR3 LINK 5')));

  // bad_testimony_dashboard: resolveLinkIdForQuotedLine binds DR3 LINK 1 -> C4, LINK 5 [premise 2] -> C1, LINK 9 -> null
  assert.equal(resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', 'Unique body text for DR3 LINK 1 answering Premise 1 on C4.', rounds, cl).link_id, 'C4');
  assert.equal(resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', 'Unique body text for DR3 LINK 5 answering Premise 2 on C1.', rounds, cl).link_id, 'C1');
  assert.equal(resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', 'Unique body text for DR3 LINK 9 with no CR3 Premise 9 target.', rounds, cl).link_id, null);

  // Explicit `LINK C<n>` / `LINK CK` headings in extractDeclaredNarrowedLinkIds and findLastRoundOfOwnLinks (#7374 Defect 2)
  const explicitLinkRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: '### DECLARED CHAIN\n1. C1: Step one.\n2. C2: Step two.\n3. C4: Step four.',
    DR2: '## LINK C4: NARROWED TO: Narrowed C4 claim.\n[L4] Narrowed C4.',
    DR4: '## LINK CK: NARROWED TO: Narrowed CK claim.\n## LINK C2: Final defense of C2.',
  };
  const expNarrowed = extractDeclaredNarrowedLinkIds(explicitLinkRounds, 'CHALLENGER');
  assert.equal(expNarrowed.has('C4'), true, '## LINK C4: NARROWED TO must be captured');
  assert.equal(expNarrowed.has('CK'), true, '## LINK CK: NARROWED TO must be captured');
  const expLast = findLastRoundOfOwnLinks(explicitLinkRounds, 'CHALLENGER');
  assert.equal(expLast.get('C4'), 2, '## LINK C4 in DR2 must record last round 2');
  assert.equal(expLast.get('CK'), 4, '## LINK CK in DR4 must record last round 4');
  assert.equal(expLast.get('C2'), 4, '## LINK C2 in DR4 must record last round 4');
});

// ============================================================================
// C15-6: WALL-20101 Point C -- Unlabeled CR3 Premise Resolution (Zero Presses Lost)
// ============================================================================
test('C15-6 (WALL-20101 Point C): Unlabeled CR3 premises resolve via (1) unquoted link name, (2) quoted line text vs DR1, (3) deterministic fallback with audit note; zero presses lost', () => {
  const rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Matthew 1:20 names the Holy Ghost as origin.',
      '2. C2: Luke 1:35 names overshadowing power of the Highest.',
      '3. C3: No human father begot Christ.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. Under link C2 the challenger asserts overshadowing power ("Luke 1:35 names overshadowing power of the Highest.")',
      'PRESSED WITH:',
      '- Luke 1:35 "the power of the Highest shall overshadow thee" [L2] episkiazo [L3] Matthew 1:20 -- MEANS: "overshadow"',
      '2. "Matthew 1:20 names the Holy Ghost as origin."',
      'PRESSED WITH:',
      '- Matthew 1:20 "that which is conceived in her is of the Holy Ghost" [L2] gennao [L3] Luke 1:35 -- MEANS: "origin"',
      '3. "Unmatched paraphrase claim about Davidic lineage."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh" [L2] sperma [L3] Acts 2:30 -- MEANS: "seed"',
    ].join('\n'),
    DR3: [
      '### LINK 1: SUPPORTED\n[L1] Luke 1:35\n[L4] Step 1.',
      '### LINK 2: SUPPORTED\n[L1] Matthew 1:20\n[L4] Step 2.',
      '### LINK 3: SUPPORTED\n[L1] Romans 1:3\n[L4] Step 3.',
    ].join('\n'),
  };
  const cl = extractCanonicalChecklist(rounds);
  const chalCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
  assert.equal(chalCols.length, 3, 'ALL 3 unlabeled CR3 premises MUST produce collisions (zero presses lost)');
  assert.equal(chalCols.find(c => c.premise === 1)?.chal_link, 'C2', 'Step 1: unquoted link C2 resolved');
  assert.equal(chalCols.find(c => c.premise === 2)?.chal_link, 'C1', 'Step 2: quoted line matched DR1 C1');
  // WALL-20120 #1: Step 3 fallback MUST NEVER be the keystone (C3* is keystone of C1..C3*),
  // so unmatched premise 3 falls back to the last non-keystone link C2 with its audit note.
  assert.equal(chalCols.find(c => c.premise === 3)?.chal_link, 'C2', 'Step 3: unmatched premise fell back to last non-keystone C2 (never keystone C3)');
  assert.ok(
    (cl.fallback_target_notes || []).some(n => n.includes('CHECKLIST_FALLBACK_TARGET') && /premise 3/i.test(n) && n.includes('C2')),
    `Expected CHECKLIST_FALLBACK_TARGET audit note for Premise 3 -> C2, got ${JSON.stringify(cl.fallback_target_notes)}`,
  );
  assert.equal((cl.skipped_unlinked || []).length, 0, 'skipped_unlinked MUST be empty');

  // Negative control (#7374 Defect 3): "Defender's Link 1" in unquoted prose MUST NOT falsely bind to C1;
  // it must fall through to Step 2 quoted-line matching and bind to C3!
  const defLinkMentionRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Matthew 1:20 names the Holy Ghost as origin.',
      '2. C2: Luke 1:35 names overshadowing power of the Highest.',
      '3. C3: No human father begot Christ in the flesh.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. Pressing Defender\'s Link 1 ("No human father begot Christ in the flesh.")',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh" [L2] sperma [L3] Acts 2:30 -- MEANS: "seed"',
    ].join('\n'),
    DR3: '### LINK 1: SUPPORTED\n[L1] Romans 1:3\n[L4] Step 1.',
  };
  const clDefMention = extractCanonicalChecklist(defLinkMentionRounds);
  assert.equal(
    clDefMention.collisions.find(c => c.target_side === 'CHALLENGER' && c.premise === 1)?.chal_link,
    'C3',
    'Unquoted "Defender\'s Link 1" MUST NOT hijack Step 1 to C1; Step 2 quoted line must resolve to C3',
  );
});

// ============================================================================
// C15-7: WALL-20101 Point D(1) -- CK UNFOOTED_L4 Allowed When DR1 Declares a Chain
// ============================================================================
test('C15-7 (WALL-20101 Point D1): validateJudgeLedger allows UNFOOTED_L4 on CK when DR1 declares a chain even without separate [L4] block, and still refuses when DR1 has no declared chain and no [L4]', () => {
  const validLayers = {
    l1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
    l2: 'gennao (G1080, to beget)',
    l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
    links: { l1: 'Quotes Matthew 1:20.', l2: 'Cites G1080.', l3: 'Quotes Romans 1:3.' },
    l4: 'CK has no two lower layers in DR1.',
  };

  // Case 1: DR1 declares a chain (no [L4] block) -> UNFOOTED_L4 on CK MUST NOT raise UNFOOTED_L4_NOT_PROVED
  const declaredChainRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: '### DECLARED CHAIN\n1. C1: First step.\n2. C2: Keystone conclusion.',
  };
  const clDeclared = extractCanonicalChecklist(declaredChainRounds);
  const ledgerDeclared: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: validLayers, statement: 'D1 stands.' },
      { id: 'CK', side: 'CHALLENGER', status: 'UNFOOTED_L4', is_keystone: true, layers: validLayers, statement: 'CK is unfooted.' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const valDeclared = validateJudgeLedger(ledgerDeclared, declaredChainRounds, undefined, clDeclared);
  assert.equal(
    valDeclared.defects.some(d => d.item_id === 'CK' && /cannot be graded UNFOOTED_L4 without a \[DR1\] block/i.test(d.reason)),
    false,
    `Expected NO stray-sentence CK guard defect when DR1 declares a chain, got ${JSON.stringify(valDeclared.defects)}`,
  );

  // Case 2: DR1 declares NO chain and has NO [L4] tag -> UNFOOTED_L4 on CK MUST STILL raise stray-sentence guard defect
  const noChainNoL4Rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: 'No man begot Christ. Plain prose with no declared chain and no L4 tag.',
  };
  const valNoChain = validateJudgeLedger(ledgerDeclared, noChainNoL4Rounds, undefined, {
    defender_links: [{ id: 'D1', side: 'DEFENDER', claim: 'Seed of David.', is_keystone: true }],
    challenger_links: [{ id: 'CK', side: 'CHALLENGER', claim: 'No man begot Christ.', is_keystone: true }],
    pressed_verses: [],
    collisions: [],
  });
  assert.equal(
    valNoChain.defects.some(d => d.item_id === 'CK' && /cannot be graded UNFOOTED_L4 without a \[DR1\] block/i.test(d.reason)),
    true,
    `Expected stray-sentence CK guard defect when DR1 has neither declared chain nor [L4] tag, got ${JSON.stringify(valNoChain.defects)}`,
  );
});

// ============================================================================
// C15-8: WALL-20101 Point D(2) -- Joined-List Keystone UNFOOTED_L4 Shapes
// ============================================================================
test('C15-8 (WALL-20101 Point D2): hasKeystoneOwnUnfootedEntry matches joined-ID lists (D3 and D5, C3 and C5, D1, D3, and D5, D3 & D5) while rejecting neighbor-only grades & negations', () => {
  // Positives
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3 and D5: UNFOOTED_L4 (no two lower layers)'], 'D5'), true);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3 and D5: UNFOOTED_L4 (no two lower layers)'], 'D3'), true);
  assert.equal(hasKeystoneOwnUnfootedEntry(['C3 and C5: UNFOOTED_L4'], 'C5'), true);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D1, D3, and D5: UNFOOTED_L4'], 'D5'), true);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3 & D5 (UNFOOTED_L4)'], 'D5'), true);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3: STANDS and D5: UNFOOTED_L4'], 'D5'), true);

  // Negatives (MUST remain false! Includes #7374 Defect 1 prose & negation bypass controls)
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3: UNFOOTED_L4 and D5: STANDS'], 'D5'), false);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3 and D5 are not UNFOOTED_L4'], 'D5'), false);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3 and D4: UNFOOTED_L4; D5: STANDS'], 'D5'), false);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D5: STANDS; D3 and D4: UNFOOTED_L4'], 'D5'), false);
  assert.equal(hasKeystoneOwnUnfootedEntry(['Defender argued D3 and D5: UNFOOTED_L4 does not hold'], 'D5'), false);
  assert.equal(hasKeystoneOwnUnfootedEntry(['Not D3 and D5: UNFOOTED_L4'], 'D5'), false);
  assert.equal(hasKeystoneOwnUnfootedEntry(['I reject D3 and D5: UNFOOTED_L4'], 'D5'), false);
  assert.equal(hasKeystoneOwnUnfootedEntry(['D3: STANDS and D5: UNFOOTED_L4 does not hold'], 'D5'), false);
});

// ============================================================================
// C15-9: WALL-20120 Point 1 & 2a -- Non-Keystone Fallback, DR3 Dual-Number Rule, No-List CR3
// ============================================================================
test('C15-9 (WALL-20120 #1 & #2a): Non-keystone Step 3 fallback (own number if non-keystone, else last non-keystone), DR3 LINK n [premise m] differing-numbers pre-check, and no-list CR3 heading fallback', () => {
  // 1) Non-keystone fallback on 5-link chain C1..C5* (keystone=C5):
  //    - premise 3 (non-keystone) -> C3 + audit note
  //    - premise 5 (keystone!) -> C4 (last non-keystone!) + audit note
  //    - premise 6 (does not exist) -> C4 (last non-keystone!) + audit note
  const fbRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Alpha point.',
      '2. C2: Beta point.',
      '3. C3: Gamma point.',
      '4. C4: Delta point.',
      '5. C5: Final keystone point.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. "Unmatched remark one."',
      'PRESSED WITH: Genesis 1:1 "In the beginning" [L2] bereshith -- MEANS: start',
      '2. "Unmatched remark two."',
      'PRESSED WITH: Genesis 1:2 "And the earth" [L2] erets -- MEANS: earth',
      '3. "Unmatched remark three."',
      'PRESSED WITH: Genesis 1:3 "Let there be light" [L2] or -- MEANS: light',
      '4. "Unmatched remark four."',
      'PRESSED WITH: Genesis 1:4 "God saw the light" [L2] tov -- MEANS: good',
      '5. "Unmatched remark five."',
      'PRESSED WITH: Genesis 1:5 "God called the light Day" [L2] yom -- MEANS: day',
      '6. "Unmatched remark six."',
      'PRESSED WITH: Genesis 1:6 "Let there be a firmament" [L2] raqia -- MEANS: expanse',
    ].join('\n'),
    DR3: '### LINK 1: SUPPORTED\n[L4] Step.',
  };
  const clFb = extractCanonicalChecklist(fbRounds);
  const fbCols = clFb.collisions.filter(c => c.target_side === 'CHALLENGER');
  assert.equal(fbCols.find(c => c.premise === 1)?.chal_link, 'C1');
  assert.equal(fbCols.find(c => c.premise === 2)?.chal_link, 'C2');
  assert.equal(fbCols.find(c => c.premise === 3)?.chal_link, 'C3');
  assert.equal(fbCols.find(c => c.premise === 4)?.chal_link, 'C4');
  assert.equal(fbCols.find(c => c.premise === 5)?.chal_link, 'C4', 'Keystone C5* must never be fallback target');
  assert.equal(fbCols.find(c => c.premise === 6)?.chal_link, 'C4', 'Out-of-range premise 6 falls back to last non-keystone C4');
  assert.equal((clFb.fallback_target_notes || []).length, 6, 'All 6 fallback hits keep their audit note');
  assert.ok(!(clFb.fallback_target_notes || []).some(n => /\bC5\]/.test(n)), 'Zero fallback notes may target keystone C5');

  // 2) DR3 dual-number heading rule (`LINK 6 [premise 4]` with differing numbers -> C6 BEFORE word matching):
  const dualDiffRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Alpha.',
      '2. C2: Beta.',
      '3. C3: Unrelated wording about conceptions in Scripture.',
      '4. C4: Delta.',
      '5. C5: Epsilon.',
      '6. C6: Final keystone claim.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. Unlabeled premise one.',
      'PRESSED WITH: Genesis 1:1 "In the beginning" [L2] bereshith -- MEANS: start',
      '4. Unlabeled premise four echoing "Unrelated wording about conceptions in Scripture."',
      'PRESSED WITH: Genesis 4:1 "Adam knew Eve his wife" [L2] yada -- MEANS: conception',
    ].join('\n'),
    DR3: [
      '## LINK 1 [premise 1]: SUPPORTED',
      '[L4] Answer one.',
      '## LINK 6 [premise 4]: SUPPORTED',
      '[L4] Answer four on declared C6.',
    ].join('\n'),
  };
  const clDualDiff = extractCanonicalChecklist(dualDiffRounds);
  assert.equal(
    clDualDiff.collisions.find(c => c.target_side === 'CHALLENGER' && c.premise === 4)?.chal_link,
    'C6',
    'DR3 LINK 6 [premise 4] with differing numbers must bind unlabeled premise 4 to C6 BEFORE word matching (not C3)',
  );

  // 3) Negative control: when EVERY DR3 dual-number heading has n === m, it says nothing -> word matching still wins!
  const dualSameRounds: Record<string, string> = {
    ...dualDiffRounds,
    DR3: [
      '## LINK 1 [premise 1]: SUPPORTED',
      '[L4] Answer one.',
      '## LINK 4 [premise 4]: SUPPORTED',
      '[L4] Answer four where n === m.',
    ].join('\n'),
  };
  const clDualSame = extractCanonicalChecklist(dualSameRounds);
  assert.equal(
    clDualSame.collisions.find(c => c.target_side === 'CHALLENGER' && c.premise === 4)?.chal_link,
    'C3',
    'When every DR3 dual-number heading has n === m, dual-number rule says nothing and Step 2 word matching resolves to C3',
  );

  // 4) No-list [CR3] fallback: ownLinkId uses heading number C<n> when CR3 holds no Challenger premise list
  assert.equal(
    ownLinkId('CHALLENGER', 4, '[premise 2]', { chalDeclaredInDr1: true, premiseToLink: null, roundKey: 'DR3' }),
    'C4',
    'When CR3 has no Challenger premise list (premiseToLink=null), ownLinkId uses heading number C4',
  );
  assert.equal(
    ownLinkId('CHALLENGER', 4, '[premise 2]', { chalDeclaredInDr1: true, premiseToLink: new Map(), roundKey: 'DR3' }),
    null,
    'When CR3 DOES have a premise list (non-null Map) and premise 2 has no target, ownLinkId still returns null',
  );
});

test('C15-10 (WALL-20133): unlabeled premise pressed with two verses (one in another link footing) resolves to ONE single target', () => {
  // Unlabeled Challenger premise 6 pressed with TWO Defender pressing verses:
  //   1) Luke 1:45 (not in any link claim)
  //   2) Hebrews 7:14 (stands in the footing of keystone C6, alongside another shared verse/word)
  // Step 2 MUST NOT include Defender's pressedRef in premRefs, so BOTH presses of premise 6
  // resolve to the EXACT SAME SINGLE target (C5 via non-keystone fallback), never splitting across C5 and C6!
  const rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed of David.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Alpha claim on Matthew 1:1.',
      '2. C2: Beta claim on Matthew 1:16.',
      '3. C3: Gamma claim on Luke 1:35.',
      '4. C4: Delta claim on Acts 2:30.',
      '5. C5: Epsilon claim on Romans 1:3.',
      '6. C6: Keystone claim resting on Hebrews 7:14 and Jeremiah 22:30.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '6. Unlabeled premise citing Jeremiah 22:30.',
      'PRESSED WITH: Luke 1:45 "And blessed is she that believed" [L2] pisteuo -- MEANS: faith; Hebrews 7:14 "For it is evident that our Lord sprang out of Juda" [L2] anatello -- MEANS: Judah',
    ].join('\n'),
  };
  const cl = extractCanonicalChecklist(rounds);
  const p6Verses = cl.pressed_verses.filter(v => v.side === 'CHALLENGER');
  assert.equal(p6Verses.length, 2, `Expected both pressing verses on unlabeled premise 6, got ${JSON.stringify(p6Verses)}`);
  assert.deepEqual(
    [...new Set(p6Verses.map(v => v.target_link))],
    ['C5'],
    `Both pressing verses of unlabeled premise 6 MUST share ONE single target_link (C5), got ${JSON.stringify(p6Verses.map(v => ({ verse: v.verse, target_link: v.target_link })))}`,
  );
  const p6Cols = cl.collisions.filter(c => c.target_side === 'CHALLENGER' && c.premise === 6);
  assert.equal(
    p6Cols.length,
    1,
    `Unlabeled premise 6 pressed with two verses MUST resolve to ONE single collision/target, got ${JSON.stringify(p6Cols.map(c => ({ id: c.id, verse: c.verse, chal_link: c.chal_link })))}`,
  );
  assert.equal(p6Cols[0].chal_link, 'C5', 'Expected non-keystone fallback C5 on BOTH presses (never splitting onto keystone C6)');
  assert.deepEqual(
    p6Cols[0].verses,
    ['Luke 1:45', 'Hebrews 7:14'],
    `Single collision must keep both pressing verses, got ${JSON.stringify(p6Cols[0].verses)}`,
  );
  assert.ok(
    cl.collisions.every(c => c.chal_link !== 'C6'),
    'Keystone C6 must NOT be hit by Defender pressedRef leaking into premRefs',
  );
});
