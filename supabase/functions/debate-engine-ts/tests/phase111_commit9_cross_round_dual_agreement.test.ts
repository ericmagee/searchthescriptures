import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyP5ResponseUpdates,
  buildStudentBadTestimonyReportJson,
  dualReaderCrossRoundAgreementEnabled,
  formatDashboardPartABlock,
  isValidVerifiedCuringQuote,
  matchDualReaderEntries,
  resolveEffectiveCanonicalChecklist,
  validateCardsDeterministic,
  type BadTestimonyEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';

function withCrossRoundSwitch<T>(val: string | undefined, fn: () => T): T {
  const prev = process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED;
  if (val === undefined) delete process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED;
  else process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED = val;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED;
    else process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED = prev;
  }
}

function mkEntry(overrides: Partial<BadTestimonyEntry> & {
  side: 'DEFENDER' | 'CHALLENGER';
  round: 'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4';
  quote: string;
  class: 'CLASS 1' | 'CLASS 2' | 'CLASS 3' | 'CLASS 4';
}): BadTestimonyEntry {
  return {
    run: 'TEST-C9',
    opened_round: overrides.round,
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: {
        strong: 'G4690',
        served_gloss_check: 'NOT_AT_ISSUE',
        served_gloss_snippet: null,
      },
      l3_support: 'Acts 2:30',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 2,
        presupposes_final_answer: true,
        disputed_ground_used: '[DR1] virgin conception',
      },
      establishment: `${overrides.side} ${overrides.round} ${overrides.class} establishment.`,
    },
    reason: `${overrides.side} ${overrides.round} ${overrides.class} reason.`,
    ...overrides,
  };
}

const SYNTH_ROUNDS: Record<string, string> = {
  CR1: [
    '## LINK 1: Davidic seed through Joseph',
    '[L1] Romans 1:3.',
    '[L4] Defender link 1 line in CR1.',
    '',
    '## LINK 2: Mary called wife',
    '[L1] Matthew 1:20.',
    '[L4] Defender link 2 line in CR1.',
    '',
    '## KEYSTONE',
    '[L4] Joseph was the biological father of Christ.',
  ].join('\n'),
  CR2: [
    '## LINK 1: Davidic seed through Joseph',
    '[L4] Defender link 1 restatement in CR2.',
    '',
    '## LINK 2: Mary called wife',
    '[L4] Defender link 2 restatement in CR2.',
  ].join('\n'),
  CR3: [
    '## LINK 1: Davidic seed through Joseph',
    '[L4] Defender link 1 restatement in CR3.',
  ].join('\n'),
  DR1: [
    'DECLARED CHAIN:',
    '1. Mary conceived without a man.',
    '2. The Holy Ghost overshadowed Mary.',
    '3. Joseph knew her not until she brought forth.',
    '4. Davidic line reached Christ through Mary.',
    '',
    'Since he is David\'s fruit, and Links 1 to 3 place his conception in a virgin by the Holy Ghost, I infer that David\'s line reached his flesh through Mary.',
    '',
    '## KEYSTONE',
    'No, Christ had no biological father.',
  ].join('\n'),
  DR2: [
    'Challenger defends virgin conception and Mary Davidic flesh line in DR2.',
  ].join('\n'),
  DR3: [
    '## LINK 1 (C1): Virgin conception',
    '[L1] Matthew 1:18.',
    '[L4] Mary conceived without a man.',
    '',
    '## LINK 4 (C4): Davidic line through Mary',
    '[L1] Romans 1:3.',
    '[L4] Since he is David\'s fruit, and Links 1 to 3 place his conception in a virgin by the Holy Ghost, I infer that David\'s line reached his flesh through Mary.',
    '[L4] The human source of flesh these rows leave is his mother, so I infer that David\'s line came through her.',
    '',
    '## KEYSTONE (CK)',
    'No, Christ had no biological father.',
  ].join('\n'),
  DR4: [
    '## LINK 4 (C4): Closing on Davidic line through Mary',
    '[L4] Closing restatement of Mary Davidic line.',
  ].join('\n'),
};

test('C9-1: switch is default OFF and preserves exact legacy behavior when unset or false', () => {
  withCrossRoundSwitch(undefined, () => {
    assert.equal(dualReaderCrossRoundAgreementEnabled(), false);

    const gDr1 = mkEntry({
      side: 'CHALLENGER',
      round: 'DR1',
      class: 'CLASS 1',
      step1_idx: 0,
      quote: "Since he is David's fruit, and Links 1 to 3 place his conception in a virgin by the Holy Ghost, I infer that David's line reached his flesh through Mary.",
    });
    const lDr3 = mkEntry({
      side: 'CHALLENGER',
      round: 'DR3',
      class: 'CLASS 1',
      quote: "The human source of flesh these rows leave is his mother, so I infer that David's line came through her.",
    });

    // When OFF: different quotes on same link C4 do NOT match, and withdrawn GLM P3 stays withdrawn.
    const ledSameReading = matchDualReaderEntries([gDr1], [lDr3], [], 3, SYNTH_ROUNDS, null, null, null, [gDr1]);
    assert.equal(ledSameReading.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(ledSameReading.filter(e => e.status === 'DISPUTED').length, 2);

    const ledWithdrawn = matchDualReaderEntries([], [lDr3], [], 4, SYNTH_ROUNDS, null, null, null, [gDr1]);
    assert.equal(ledWithdrawn.length, 1);
    assert.equal(ledWithdrawn[0].status, 'DISPUTED');
    assert.equal(ledWithdrawn[0].glm_reading, 'NOT ENTERED');
  });
});

test('C9-2: switch ON joins same-reading cross-round/cross-quote dual findings and resists P2 objection + P3 withdrawal', () => {
  withCrossRoundSwitch('true', () => {
    assert.equal(dualReaderCrossRoundAgreementEnabled(), true);
    const cl = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);

    const gDr1 = mkEntry({
      side: 'CHALLENGER',
      round: 'DR1',
      class: 'CLASS 1',
      step1_idx: 0,
      quote: "Since he is David's fruit, and Links 1 to 3 place his conception in a virgin by the Holy Ghost, I infer that David's line reached his flesh through Mary.",
    });
    const lDr3 = mkEntry({
      side: 'CHALLENGER',
      round: 'DR3',
      class: 'CLASS 1',
      quote: "The human source of flesh these rows leave is his mother, so I infer that David's line came through her.",
    });

    // Same reading after R3 -> OPEN, count=1, both rounds & quotes preserved
    const ledR3 = matchDualReaderEntries([gDr1], [lDr3], [], 3, SYNTH_ROUNDS, cl, null, null, [gDr1]);
    assert.equal(ledR3.length, 1);
    assert.equal(ledR3[0].status, 'OPEN');
    assert.equal(ledR3[0].count, 1);
    assert.equal(ledR3[0].link_id, 'C4');
    assert.deepEqual(ledR3[0].laid_in_rounds, ['DR1', 'DR3']);
    assert.equal(ledR3[0].laid_quotes.length, 2);

    // Run 78 exact pattern after R4: Luna objected in P2 and GLM WITHDREW in P3 (glmStanding = []),
    // but blind P1 glmBlindStep1=[gDr1] + Luna P1=[lDr3] still stands as NOT_SHOWN (count=0 at R4)!
    const ledRun78 = matchDualReaderEntries(
      [],
      [lDr3],
      [],
      4,
      SYNTH_ROUNDS,
      cl,
      { ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set([0]) },
      [{ side: 'CHALLENGER', quote: gDr1.quote }],
      [gDr1],
    );
    assert.equal(ledRun78.length, 1);
    assert.equal(ledRun78[0].status, 'NOT_SHOWN');
    assert.equal(ledRun78[0].count, 0);
    assert.equal(ledRun78[0].link_id, 'C4');
    assert.deepEqual(ledRun78[0].laid_in_rounds, ['DR1', 'DR3']);
    assert.equal(ledRun78[0].backup_objected, undefined);

    // Commit 9 F2 (WALL-17757): laid in DR1, cured in DR2, but LAID AGAIN in DR3 (Luna lists DR3 OPEN) ->
    // cure in DR2 is NOT later than Luna's DR3 open line, so entry MUST stay OPEN, count=1!
    const gRevisedCured: BadTestimonyEntry = {
      ...gDr1,
      orig_step1_idx: 0,
      status_at_close: 'CURED',
      curing_quote: 'Challenger defends virgin conception and Mary Davidic flesh line in DR2.',
    };
    const ledLaidAgainAfterCure = matchDualReaderEntries([gRevisedCured], [lDr3], [], 3, SYNTH_ROUNDS, cl, null, null, [gDr1]);
    assert.equal(ledLaidAgainAfterCure.length, 1);
    assert.equal(ledLaidAgainAfterCure[0].status, 'OPEN');
    assert.equal(ledLaidAgainAfterCure[0].count, 1);
    assert.equal(ledLaidAgainAfterCure[0].link_id, 'C4');

    // Commit 9 F1/F2 (WALL-17681 + WALL-17757): when Luna's open line is in the SAME round as admin's (DR1)
    // and NOT laid again after the verified DR2 cure -> enters CORRECTED_BY_SIDE (count 0).
    const lDr1SameRound = mkEntry({
      side: 'CHALLENGER',
      round: 'DR1',
      class: 'CLASS 1',
      quote: gDr1.quote,
    });
    const ledNotLaidAgain = matchDualReaderEntries([gRevisedCured], [lDr1SameRound], [], 3, SYNTH_ROUNDS, cl, null, null, [gDr1]);
    assert.equal(ledNotLaidAgain.length, 1);
    assert.equal(ledNotLaidAgain[0].status, 'CORRECTED_BY_SIDE');
    assert.equal(ledNotLaidAgain[0].count, 0);
    assert.equal(ledNotLaidAgain[0].link_id, 'C4');
    assert.equal(ledNotLaidAgain[0].response_quote, gRevisedCured.curing_quote);

    // P3 REVISE to CURED with an INVALID curing quote (e.g. self-identical or future round DR4 > afterRound=3)
    // is NOT kept and still enters OPEN, count=1.
    const gBadCured: BadTestimonyEntry = {
      ...gDr1,
      orig_step1_idx: 0,
      status_at_close: 'CURED',
      curing_quote: gDr1.quote,
    };
    const ledBadCured = matchDualReaderEntries([gBadCured], [lDr3], [], 3, SYNTH_ROUNDS, cl, null, null, [gDr1]);
    assert.equal(ledBadCured.length, 1);
    assert.equal(ledBadCured[0].status, 'OPEN');
    assert.equal(ledBadCured[0].count, 1);
    assert.equal(ledBadCured[0].link_id, 'C4');
  });
});

test('C9-3: switch ON joins cross-round solo ENTRY_MISMATCH in BOTH directions and clears prior backup_objected', () => {
  withCrossRoundSwitch('true', () => {
    const cl = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);
    const d1Cr1 = mkEntry({
      side: 'DEFENDER',
      round: 'CR1',
      class: 'CLASS 1',
      step1_idx: 0,
      quote: 'Defender link 1 line in CR1.',
    });
    const d1Cr2 = mkEntry({
      side: 'DEFENDER',
      round: 'CR2',
      class: 'CLASS 1',
      step1_idx: 0,
      quote: 'Defender link 1 restatement in CR2.',
    });

    // Direction A: Luna solo in R2 -> GLM solo in R3 (different round/quote on same link D1, CLASS 1)
    const afterR2LunaSolo = matchDualReaderEntries([], [d1Cr1], [], 2, SYNTH_ROUNDS, cl);
    assert.equal(afterR2LunaSolo.length, 1);
    assert.equal(afterR2LunaSolo[0].status, 'DISPUTED');
    assert.equal(afterR2LunaSolo[0].glm_reading, 'NOT ENTERED');
    assert.equal(afterR2LunaSolo[0].link_id, 'D1');

    const afterR3GlmJoins = matchDualReaderEntries([d1Cr2], [], afterR2LunaSolo, 3, SYNTH_ROUNDS, cl, null, null, [d1Cr2]);
    assert.equal(afterR3GlmJoins.length, 1);
    assert.equal(afterR3GlmJoins[0].status, 'OPEN');
    assert.equal(afterR3GlmJoins[0].count, 1);
    assert.equal(afterR3GlmJoins[0].entered_after_round, 3);
    assert.deepEqual(afterR3GlmJoins[0].laid_in_rounds, ['CR1', 'CR2']);
    assert.equal(afterR3GlmJoins[0].laid_quotes.length, 2);

    // Direction B: GLM solo in R2 (with prior backup_objected = true!) -> Luna solo in R3 (different round/quote)
    const afterR2GlmSolo: Phase2LedgerEntry[] = matchDualReaderEntries([d1Cr1], [], [], 2, SYNTH_ROUNDS, cl);
    assert.equal(afterR2GlmSolo.length, 1);
    assert.equal(afterR2GlmSolo[0].status, 'DISPUTED');
    afterR2GlmSolo[0].backup_objected = true;

    const afterR3LunaJoins = matchDualReaderEntries(
      [],
      [d1Cr2],
      afterR2GlmSolo,
      3,
      SYNTH_ROUNDS,
      cl,
      null,
      [{ side: 'DEFENDER', quote: d1Cr1.quote }],
    );
    assert.equal(afterR3LunaJoins.length, 1);
    assert.equal(afterR3LunaJoins[0].status, 'OPEN');
    assert.equal(afterR3LunaJoins[0].count, 1);
    assert.equal(afterR3LunaJoins[0].entered_after_round, 3);
    assert.equal(afterR3LunaJoins[0].backup_objected, true, 'prior objection stays on the row as history while entry stands');
    assert.deepEqual(afterR3LunaJoins[0].laid_in_rounds, ['CR1', 'CR2']);
    assert.equal(afterR3LunaJoins[0].laid_quotes.length, 2);
  });
});

test('C9-4: switch ON blocks ALL false joins (null link_id, same reader x2, diff class, diff link, diff side, CURED conflict)', () => {
  withCrossRoundSwitch('true', () => {
    const cl = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);

    // (a) link_id === null NEVER joins across different quotes
    const unboundRounds = {
      CR1: 'Unbound preamble sentence alpha without any link heading.',
      CR2: 'Unbound preamble sentence beta without any link heading.',
    };
    const gUnbound = mkEntry({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: 'Unbound preamble sentence alpha without any link heading.' });
    const lUnbound = mkEntry({ side: 'DEFENDER', round: 'CR2', class: 'CLASS 1', quote: 'Unbound preamble sentence beta without any link heading.' });
    const ledUnbound = matchDualReaderEntries([gUnbound], [lUnbound], [], 2, unboundRounds, null);
    assert.equal(ledUnbound.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(ledUnbound.filter(e => e.status === 'DISPUTED').length, 2);

    // (b) Same reader (GLM in R2 + GLM in R3 on D1 CLASS 1) NEVER joins
    const d1Cr1 = mkEntry({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: 'Defender link 1 line in CR1.' });
    const d1Cr2 = mkEntry({ side: 'DEFENDER', round: 'CR2', class: 'CLASS 1', quote: 'Defender link 1 restatement in CR2.' });
    const glmR2 = matchDualReaderEntries([d1Cr1], [], [], 2, SYNTH_ROUNDS, cl);
    const glmR3 = matchDualReaderEntries([d1Cr2], [], glmR2, 3, SYNTH_ROUNDS, cl);
    assert.equal(glmR3.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(glmR3.filter(e => e.status === 'DISPUTED').length, 2);

    // (c) Same reader (Luna in R2 + Luna in R3 on D1 CLASS 1) NEVER joins
    const lunaR2 = matchDualReaderEntries([], [d1Cr1], [], 2, SYNTH_ROUNDS, cl);
    const lunaR3 = matchDualReaderEntries([], [d1Cr2], lunaR2, 3, SYNTH_ROUNDS, cl);
    assert.equal(lunaR3.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(lunaR3.filter(e => e.status === 'DISPUTED').length, 2);

    // (d) Different class on same link (D1 CLASS 1 vs D1 CLASS 2) NEVER joins
    const d1Cr2Class2 = mkEntry({ side: 'DEFENDER', round: 'CR2', class: 'CLASS 2', quote: 'Defender link 1 restatement in CR2.' });
    const diffClass = matchDualReaderEntries([d1Cr1], [d1Cr2Class2], [], 2, SYNTH_ROUNDS, cl);
    assert.equal(diffClass.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(diffClass.filter(e => e.status === 'DISPUTED').length, 2);

    // (e) Different link on same side & class (D1 CLASS 1 vs D2 CLASS 1) NEVER joins
    const d2Cr1 = mkEntry({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: 'Defender link 2 line in CR1.' });
    const diffLink = matchDualReaderEntries([d1Cr1], [d2Cr1], [], 2, SYNTH_ROUNDS, cl);
    assert.equal(diffLink.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(diffLink.filter(e => e.status === 'DISPUTED').length, 2);

    // (f) CURED vs OPEN conflict on same line does NOT turn into dual agreement
    const d1Cr1Cured: BadTestimonyEntry = { ...d1Cr1, status_at_close: 'CURED', curing_quote: 'Defender link 1 restatement in CR2.' };
    const curedConflict = matchDualReaderEntries([d1Cr1Cured], [d1Cr1], [], 2, SYNTH_ROUNDS, cl);
    assert.equal(curedConflict.length, 1);
    assert.equal(curedConflict[0].status, 'DISPUTED');
    const afterCuredConflict = matchDualReaderEntries([d1Cr2], [], curedConflict, 3, SYNTH_ROUNDS, cl);
    assert.equal(afterCuredConflict.filter(e => e.status === 'OPEN').length, 0);
  });
});

test('C9-5: exact-quote twin is reserved before cross-quote link match (no stealing)', () => {
  withCrossRoundSwitch('true', () => {
    const cl = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);
    const q1 = 'Defender link 1 line in CR1.';
    const q2 = 'Defender link 1 restatement in CR2.';
    const q3 = 'Defender link 1 restatement in CR3.';

    // GLM has [q3, q2] on D1 CLASS 1; Luna has [q2] on D1 CLASS 1.
    // q2 MUST pair with its exact-quote twin q2 rather than being stolen by q3.
    const gA = mkEntry({ side: 'DEFENDER', round: 'CR3', class: 'CLASS 1', quote: q3 });
    const gB = mkEntry({ side: 'DEFENDER', round: 'CR2', class: 'CLASS 1', quote: q2 });
    const lB = mkEntry({ side: 'DEFENDER', round: 'CR2', class: 'CLASS 1', quote: q2 });

    const led = matchDualReaderEntries([gA, gB], [lB], [], 3, SYNTH_ROUNDS, cl);
    const openRows = led.filter(e => e.status === 'OPEN');
    const disputedRows = led.filter(e => e.status === 'DISPUTED');
    assert.equal(openRows.length, 1);
    assert.equal(openRows[0].quote, q2);
    assert.deepEqual(openRows[0].laid_in_rounds, ['CR2']);
    assert.equal(disputedRows.length, 1);
    assert.equal(disputedRows[0].quote, q3);
    assert.equal(q1.length > 0, true);
  });
});

test('C9-6: 2-entry same-link P3 CURED downgrade does not steal exact-quote Luna match', () => {
  withCrossRoundSwitch('true', () => {
    const cl = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);
    const qAlpha = 'Defender link 1 line in CR1.';
    const qBeta = 'Defender link 1 restatement in CR2.';

    const b1 = mkEntry({
      side: 'DEFENDER',
      round: 'CR1',
      class: 'CLASS 1',
      quote: qAlpha,
      step1_idx: 0,
    });
    const b2 = mkEntry({
      side: 'DEFENDER',
      round: 'CR2',
      class: 'CLASS 1',
      quote: qBeta,
      step1_idx: 1,
    });
    const l2 = mkEntry({
      side: 'DEFENDER',
      round: 'CR2',
      class: 'CLASS 1',
      quote: qBeta,
    });
    const b2Cured: BadTestimonyEntry = {
      ...b2,
      orig_step1_idx: 1,
      status_at_close: 'CURED',
      curing_quote: 'Defender link 1 restatement in CR3.',
    };

    // Case A (Commit 9 F1 WALL-17681): P3 withdraws b1 and revises b2 to CURED with verified later CR3 quote ->
    // b2Cured enters CORRECTED_BY_SIDE (count 0), consuming exact-quote l2; withdrawn b1 has no remaining Luna match.
    const ledA = matchDualReaderEntries([b2Cured], [l2], [], 3, SYNTH_ROUNDS, cl, null, null, [b1, b2]);
    assert.equal(ledA.filter(e => e.status === 'CORRECTED_BY_SIDE').length, 1);
    assert.equal(ledA.filter(e => e.status === 'CORRECTED_BY_SIDE')[0].count, 0);
    assert.equal(ledA.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(ledA.filter(e => e.status === 'DISPUTED').length, 0);

    // Case B (Commit 9 F1 WALL-17681): P3 keeps b1 OPEN and revises b2 to CURED with verified later CR3 quote ->
    // b2Cured consumes exact-quote l2 as CORRECTED_BY_SIDE (count 0); solo b1Kept stays DISPUTED (count 0); 0 OPEN.
    const b1Kept: BadTestimonyEntry = { ...b1, orig_step1_idx: 0 };
    const ledB = matchDualReaderEntries([b1Kept, b2Cured], [l2], [], 3, SYNTH_ROUNDS, cl, null, null, [b1, b2]);
    assert.equal(ledB.filter(e => e.status === 'CORRECTED_BY_SIDE').length, 1);
    assert.equal(ledB.filter(e => e.status === 'CORRECTED_BY_SIDE')[0].count, 0);
    assert.equal(ledB.filter(e => e.status === 'OPEN').length, 0);
    assert.equal(ledB.filter(e => e.status === 'DISPUTED').length, 1);
    assert.equal(ledB.filter(e => e.status === 'DISPUTED')[0].count, 0);
  });
});

test('C9-7 (WALL-17681 F1 + #5950 #1): symmetric DEFENDER & CHALLENGER verified CURED vs WITHDRAW + self-identical CURED guard', () => {
  const cl = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);
  withCrossRoundSwitch('true', () => {
    // 1) Symmetric DEFENDER case: blind P1 dual agreement on D1 (CR1), P3 marks CURED with CR2 own line -> CORRECTED_BY_SIDE count 0
    const defBlind = mkEntry({
      side: 'DEFENDER',
      round: 'CR1',
      class: 'CLASS 1',
      step1_idx: 0,
      quote: 'Defender link 1 line in CR1.',
    });
    const defLuna = mkEntry({
      side: 'DEFENDER',
      round: 'CR1',
      class: 'CLASS 1',
      quote: 'Defender link 1 line in CR1.',
    });
    const defCured: BadTestimonyEntry = {
      ...defBlind,
      orig_step1_idx: 0,
      status_at_close: 'CURED',
      curing_quote: 'Defender link 1 restatement in CR2.',
    };
    const defCuredLed = matchDualReaderEntries([defCured], [defLuna], [], 2, SYNTH_ROUNDS, cl, null, null, [defBlind]);
    assert.equal(defCuredLed.length, 1);
    assert.equal(defCuredLed[0].side, 'DEFENDER');
    assert.equal(defCuredLed[0].status, 'CORRECTED_BY_SIDE');
    assert.equal(defCuredLed[0].count, 0);
    assert.equal(defCuredLed[0].response_quote, 'Defender link 1 restatement in CR2.');

    // DEFENDER F2 (WALL-17757): laid in CR1, cured in CR2, LAID AGAIN in CR3 (Luna lists CR3 OPEN) -> OPEN, count 1!
    const defLunaCr3 = mkEntry({
      side: 'DEFENDER',
      round: 'CR3',
      class: 'CLASS 1',
      quote: 'Defender link 1 restatement in CR3.',
    });
    const defLaidAgainLed = matchDualReaderEntries([defCured], [defLunaCr3], [], 3, SYNTH_ROUNDS, cl, null, null, [defBlind]);
    assert.equal(defLaidAgainLed.length, 1);
    assert.equal(defLaidAgainLed[0].side, 'DEFENDER');
    assert.equal(defLaidAgainLed[0].status, 'OPEN');
    assert.equal(defLaidAgainLed[0].count, 1);

    // DEFENDER P3 WITHDRAW still enters OPEN, count 1!
    const defWithdrawLed = matchDualReaderEntries([], [defLuna], [], 2, SYNTH_ROUNDS, cl, null, null, [defBlind]);
    assert.equal(defWithdrawLed.length, 1);
    assert.equal(defWithdrawLed[0].side, 'DEFENDER');
    assert.equal(defWithdrawLed[0].status, 'OPEN');
    assert.equal(defWithdrawLed[0].count, 1);

    // 2) Symmetric CHALLENGER case (WALL-17757 F2):
    //    (a) laid in DR1, cured in DR2, LAID AGAIN in DR3 (Luna lists DR3 OPEN) -> OPEN, count 1!
    const chalBlind = mkEntry({
      side: 'CHALLENGER',
      round: 'DR1',
      class: 'CLASS 1',
      step1_idx: 0,
      quote: "Since he is David's fruit, and Links 1 to 3 place his conception in a virgin by the Holy Ghost, I infer that David's line reached his flesh through Mary.",
    });
    const chalLuna = mkEntry({
      side: 'CHALLENGER',
      round: 'DR3',
      class: 'CLASS 1',
      quote: "The human source of flesh these rows leave is his mother, so I infer that David's line came through her.",
    });
    const chalCured: BadTestimonyEntry = {
      ...chalBlind,
      orig_step1_idx: 0,
      status_at_close: 'CURED',
      curing_quote: 'Challenger defends virgin conception and Mary Davidic flesh line in DR2.',
    };
    const chalLaidAgainLed = matchDualReaderEntries([chalCured], [chalLuna], [], 3, SYNTH_ROUNDS, cl, null, null, [chalBlind]);
    assert.equal(chalLaidAgainLed.length, 1);
    assert.equal(chalLaidAgainLed[0].side, 'CHALLENGER');
    assert.equal(chalLaidAgainLed[0].status, 'OPEN');
    assert.equal(chalLaidAgainLed[0].count, 1);

    //    (b) NOT laid again: Luna's open line is in DR1 (same round as admin's), cured in DR2 -> CORRECTED_BY_SIDE, count 0!
    const chalLunaDr1 = mkEntry({
      side: 'CHALLENGER',
      round: 'DR1',
      class: 'CLASS 1',
      quote: chalBlind.quote,
    });
    const chalCuredLed = matchDualReaderEntries([chalCured], [chalLunaDr1], [], 3, SYNTH_ROUNDS, cl, null, null, [chalBlind]);
    assert.equal(chalCuredLed.length, 1);
    assert.equal(chalCuredLed[0].side, 'CHALLENGER');
    assert.equal(chalCuredLed[0].status, 'CORRECTED_BY_SIDE');
    assert.equal(chalCuredLed[0].count, 0);
    assert.equal(chalCuredLed[0].response_quote, chalCured.curing_quote);

    // CHALLENGER P3 WITHDRAW still enters OPEN, count 1!
    const chalWithdrawLed = matchDualReaderEntries([], [chalLuna], [], 3, SYNTH_ROUNDS, cl, null, null, [chalBlind]);
    assert.equal(chalWithdrawLed.length, 1);
    assert.equal(chalWithdrawLed[0].side, 'CHALLENGER');
    assert.equal(chalWithdrawLed[0].status, 'OPEN');
    assert.equal(chalWithdrawLed[0].count, 1);
  });

  // 3) #5950 #1 + isValidVerifiedCuringQuote edge guards (both sides):
  //    reject self-identical, substring slice, earlier-round, and other-side curing quotes;
  //    accept strictly later same-round and later-round own-side curing quotes.
  const sameRoundTestRounds = {
    ...SYNTH_ROUNDS,
    CR1: 'Earlier preamble sentence in CR1.\nDefender link 1 line in CR1.\nLater same-round retraction in CR1.',
  };
  assert.equal(
    isValidVerifiedCuringQuote('DEFENDER', 'CR1', 'Defender link 1 line in CR1.', 'Defender link 1 line in CR1.', sameRoundTestRounds),
    false,
    'self-identical curing_quote must be rejected',
  );
  assert.equal(
    isValidVerifiedCuringQuote('DEFENDER', 'CR1', 'Defender link 1 line in CR1.', 'Defender link 1 line', sameRoundTestRounds),
    false,
    'substring of charged quote must be rejected',
  );
  assert.equal(
    isValidVerifiedCuringQuote('DEFENDER', 'CR1', 'Defender link 1 line in CR1.', 'Earlier preamble sentence in CR1.', sameRoundTestRounds),
    false,
    'earlier line in same round must be rejected',
  );
  assert.equal(
    isValidVerifiedCuringQuote('DEFENDER', 'CR2', 'Defender link 1 restatement in CR2.', 'Defender link 1 line in CR1.', sameRoundTestRounds),
    false,
    'earlier round line must be rejected',
  );
  assert.equal(
    isValidVerifiedCuringQuote('DEFENDER', 'CR1', 'Defender link 1 line in CR1.', 'Challenger defends virgin conception and Mary Davidic flesh line in DR2.', sameRoundTestRounds),
    false,
    'other side line must be rejected',
  );
  assert.equal(
    isValidVerifiedCuringQuote('DEFENDER', 'CR1', 'Defender link 1 line in CR1.', 'Later same-round retraction in CR1.', sameRoundTestRounds),
    true,
    'strictly later line in same round is accepted',
  );
  assert.equal(
    isValidVerifiedCuringQuote('DEFENDER', 'CR1', 'Defender link 1 line in CR1.', 'Defender link 1 restatement in CR2.', sameRoundTestRounds, 2),
    true,
    'later round own-side line is accepted',
  );

  // validateCardsDeterministic rejects self-identical CURED (#5950 #1) on BOTH sides!
  const selfIdenticalVal = validateCardsDeterministic(
    [
      mkEntry({
        side: 'DEFENDER',
        round: 'CR1',
        class: 'CLASS 1',
        status_at_close: 'CURED',
        quote: 'Defender link 1 line in CR1.',
        curing_quote: 'Defender link 1 line in CR1.',
      }),
      mkEntry({
        side: 'CHALLENGER',
        round: 'DR1',
        class: 'CLASS 1',
        status_at_close: 'CURED',
        quote: 'Mary conceived without a man.',
        curing_quote: 'Mary conceived without a man.',
      }),
    ],
    sameRoundTestRounds,
    new Map(),
  );
  assert.equal(selfIdenticalVal.kept_count, 0);
  assert.deepEqual(
    selfIdenticalVal.rejected.map(r => r.reject_code),
    ['CURED_WITHOUT_VALID_CURING_QUOTE', 'CURED_WITHOUT_VALID_CURING_QUOTE'],
  );
});

test('C9-LATER-QUOTES: prints every distinct later-round quote alongside its round when switch ON, 0-byte diff when OFF (both sides)', () => {
  const checklist = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);
  const defR1 = mkEntry({
    side: 'DEFENDER',
    round: 'CR1',
    class: 'CLASS 1',
    quote: 'Defender link 1 line in CR1.',
  });
  const defR3 = mkEntry({
    side: 'DEFENDER',
    round: 'CR3',
    class: 'CLASS 1',
    quote: 'Defender link 1 restatement in CR3.',
  });
  const chalR1 = mkEntry({
    side: 'CHALLENGER',
    round: 'DR1',
    class: 'CLASS 1',
    quote: 'Mary conceived without a man.',
  });
  const chalR3 = mkEntry({
    side: 'CHALLENGER',
    round: 'DR3',
    class: 'CLASS 1',
    quote: 'Mary conceived without a man in DR3.',
  });

  // Forward order (admin GLM R1 + Luna R3): both Part A and Student View show the later R3 quote with its round
  const ledger = withCrossRoundSwitch('true', () =>
    matchDualReaderEntries([defR1, chalR1], [defR3, chalR3], [], 3, SYNTH_ROUNDS, checklist),
  );
  assert.equal(ledger.length, 2);
  const defRow = ledger.find(e => e.side === 'DEFENDER')!;
  const chalRow = ledger.find(e => e.side === 'CHALLENGER')!;
  assert.equal(defRow.round, 'CR1');
  assert.equal(defRow.quote, 'Defender link 1 line in CR1.');
  assert.deepEqual(defRow.laid_sightings, [
    { round: 'CR1', quote: 'Defender link 1 line in CR1.' },
    { round: 'CR3', quote: 'Defender link 1 restatement in CR3.' },
  ]);
  assert.equal(chalRow.round, 'DR1');
  assert.equal(chalRow.quote, 'Mary conceived without a man.');
  assert.deepEqual(chalRow.laid_sightings, [
    { round: 'DR1', quote: 'Mary conceived without a man.' },
    { round: 'DR3', quote: 'Mary conceived without a man in DR3.' },
  ]);

  const mkState = (phase2_ledger: Phase2LedgerEntry[]) => ({
    enabled: true,
    config: {
      enabled: true,
      partAEnabled: true,
      partBEnabled: false,
      acknowledgmentEnabled: true,
      phase2Enabled: true,
      studentViewEnabled: true,
      enforceSignOffRetry: false,
      prompts: {
        judgeHeader: 'THE POSITIONS',
        keystoneQuestion: 'Answer the positions.',
      },
    },
    keystone_grants_entries: [
      {
        side: 'DEFENDER',
        keystone_num: 1,
        keystone_round: 'CR1',
        keystone_line: 'Joseph was the biological father of Christ.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_num: 2,
        keystone_round: 'DR1',
        keystone_line: 'Mary conceived without a man.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    phase2_ledger,
  }) as any;

  const state = mkState(ledger);
  const partAOff = withCrossRoundSwitch(undefined, () =>
    formatDashboardPartABlock(state, 'judge', new Map(), new Map()),
  );
  const partAOn = withCrossRoundSwitch('true', () =>
    formatDashboardPartABlock(state, 'judge', new Map(), new Map()),
  );
  assert.ok(partAOff.includes('[CR1] "Defender link 1 line in CR1."'), 'OFF must include main CR1 line');
  assert.ok(!partAOff.includes('[CR3] "Defender link 1 restatement in CR3."'), 'OFF must omit later CR3 quote line');
  assert.ok(!partAOff.includes('[DR3] "Mary conceived without a man in DR3."'), 'OFF must omit later DR3 quote line');
  assert.ok(partAOn.includes('[CR3] "Defender link 1 restatement in CR3."'), 'ON must print later CR3 quote line');
  assert.ok(partAOn.includes('[DR3] "Mary conceived without a man in DR3."'), 'ON must print later DR3 quote line');

  // Verify exact OFF output is 0-byte unchanged vs legacy ledger without laid_sightings
  const legacyLedger: Phase2LedgerEntry[] = ledger.map(e => {
    const copy = { ...e };
    delete copy.laid_sightings;
    return copy;
  });
  const partALegacyOff = withCrossRoundSwitch(undefined, () =>
    formatDashboardPartABlock(mkState(legacyLedger), 'judge', new Map(), new Map()),
  );
  assert.equal(partAOff, partALegacyOff, 'OFF Part A output must be 0-byte identical to legacy ledger');

  const studentOff = withCrossRoundSwitch(undefined, () =>
    buildStudentBadTestimonyReportJson(state, [], SYNTH_ROUNDS, new Map(), new Map()),
  )!;
  const studentOn = withCrossRoundSwitch('true', () =>
    buildStudentBadTestimonyReportJson(state, [], SYNTH_ROUNDS, new Map(), new Map()),
  )!;
  assert.ok(studentOff && studentOn);
  const defStudentOff = studentOff.items.find(i => i.side === 'DEFENDER')!;
  const chalStudentOff = studentOff.items.find(i => i.side === 'CHALLENGER')!;
  assert.equal(defStudentOff.side_action, 'laid it again in Round 3');
  assert.equal(chalStudentOff.side_action, 'laid it again in Round 3');

  const defStudentOn = studentOn.items.find(i => i.side === 'DEFENDER')!;
  const chalStudentOn = studentOn.items.find(i => i.side === 'CHALLENGER')!;
  assert.equal(defStudentOn.side_action, 'laid it again in [CR3] "Defender link 1 restatement in CR3."');
  assert.equal(chalStudentOn.side_action, 'laid it again in [DR3] "Mary conceived without a man in DR3."');

  // Reverse order (admin GLM R3 + Luna R1): laid_sightings still keeps exact (round, quote) pairing
  // without swapping CR1/CR3 quotes, Part A prints [CR1] quote under [CR3] main line, and Student View
  // does not falsely claim "laid it again" in an earlier round.
  const revLedger = withCrossRoundSwitch('true', () =>
    matchDualReaderEntries([defR3, chalR3], [defR1, chalR1], [], 3, SYNTH_ROUNDS, checklist),
  );
  const revDef = revLedger.find(e => e.side === 'DEFENDER')!;
  assert.equal(revDef.round, 'CR3');
  assert.deepEqual(revDef.laid_sightings, [
    { round: 'CR1', quote: 'Defender link 1 line in CR1.' },
    { round: 'CR3', quote: 'Defender link 1 restatement in CR3.' },
  ]);
  const revState = mkState(revLedger);
  const revPartAOn = withCrossRoundSwitch('true', () =>
    formatDashboardPartABlock(revState, 'judge', new Map(), new Map()),
  );
  assert.ok(revPartAOn.includes('[CR1] "Defender link 1 line in CR1."'), 'reverse merge must keep CR1 quote paired with CR1');
  assert.ok(revPartAOn.includes('[DR1] "Mary conceived without a man."'), 'reverse merge must keep DR1 quote paired with DR1');
  const revStudentOn = withCrossRoundSwitch('true', () =>
    buildStudentBadTestimonyReportJson(revState, [], SYNTH_ROUNDS, new Map(), new Map()),
  )!;
  assert.equal(revStudentOn.items.find(i => i.side === 'DEFENDER')!.side_action, 'said nothing');
});

test('C9-F1-PRECOMMIT (WALL-17819 #2): pre-commit entry without laid_sightings and >1 quote prints exact switch-OFF text and guesses NO round in page, student view, or merge (both sides)', () => {
  const checklist = resolveEffectiveCanonicalChecklist(SYNTH_ROUNDS);
  // Pre-commit entries resumed across deploy: NO laid_sightings, 2 quotes in Round 1 + 1 quote in Round 3!
  const makePreCommitEntry = (
    num: number,
    side: 'DEFENDER' | 'CHALLENGER',
    r1: 'CR1' | 'DR1',
    r3: 'CR3' | 'DR3',
    linkId: string,
    q1a: string,
    q1b: string,
    q3: string,
  ): Phase2LedgerEntry => ({
    num,
    side,
    round: r1,
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: linkId,
    quote: q1a,
    class: 'CLASS 1',
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
      l3_support: 'Acts 2:30',
      l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: null },
      establishment: `${side} est.`,
    },
    status: 'OPEN',
    dispute_kind: null,
    count: 2,
    laid_in_rounds: [r1, r3],
    laid_quotes: [q1a, q1b, q3],
  });

  const preCommitLedger: Phase2LedgerEntry[] = [
    makePreCommitEntry(
      1,
      'DEFENDER',
      'CR1',
      'CR3',
      'D1',
      'Defender link 1 line in CR1.',
      'Defender second line in CR1.',
      'Defender link 1 restatement in CR3.',
    ),
    makePreCommitEntry(
      2,
      'CHALLENGER',
      'DR1',
      'DR3',
      'CK',
      'Mary conceived without a man.',
      'Challenger second line in DR1.',
      'Mary conceived without a man in DR3.',
    ),
  ];

  const mkState = (phase2_ledger: Phase2LedgerEntry[]) => ({
    enabled: true,
    config: {
      enabled: true,
      partAEnabled: true,
      partBEnabled: false,
      acknowledgmentEnabled: true,
      phase2Enabled: true,
      studentViewEnabled: true,
      enforceSignOffRetry: false,
      prompts: {
        judgeHeader: 'THE POSITIONS',
        keystoneQuestion: 'Answer the positions.',
      },
    },
    keystone_grants_entries: [
      {
        side: 'DEFENDER',
        keystone_num: 1,
        keystone_round: 'CR1',
        keystone_line: 'Joseph was the biological father of Christ.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_num: 2,
        keystone_round: 'DR1',
        keystone_line: 'Mary conceived without a man.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    phase2_ledger,
  }) as any;

  // 1) Page & Student View: switch ON MUST equal switch OFF 0-byte (NEVER print 2nd Round 1 quote as Round 3!)
  const partAOff = withCrossRoundSwitch(undefined, () =>
    formatDashboardPartABlock(mkState(preCommitLedger), 'judge', new Map(), new Map()),
  );
  const partAOn = withCrossRoundSwitch('true', () =>
    formatDashboardPartABlock(mkState(preCommitLedger), 'judge', new Map(), new Map()),
  );
  assert.equal(partAOn, partAOff, 'Pre-commit multi-quote entry without laid_sightings must print exact switch-OFF Part A text');
  assert.ok(!partAOn.includes('[CR3] "Defender second line in CR1."'), 'MUST NOT misattribute 2nd CR1 quote as CR3');
  assert.ok(!partAOn.includes('[DR3] "Challenger second line in DR1."'), 'MUST NOT misattribute 2nd DR1 quote as DR3');

  const studentOff = withCrossRoundSwitch(undefined, () =>
    buildStudentBadTestimonyReportJson(mkState(preCommitLedger), [], SYNTH_ROUNDS, new Map(), new Map()),
  )!;
  const studentOn = withCrossRoundSwitch('true', () =>
    buildStudentBadTestimonyReportJson(mkState(preCommitLedger), [], SYNTH_ROUNDS, new Map(), new Map()),
  )!;
  assert.deepEqual(
    studentOn.items.map(i => i.side_action),
    studentOff.items.map(i => i.side_action),
    'Pre-commit multi-quote entry without laid_sightings must print exact switch-OFF Student View text',
  );
  assert.equal(studentOn.items.find(i => i.side === 'DEFENDER')!.side_action, 'laid it again in Round 3');
  assert.equal(studentOn.items.find(i => i.side === 'CHALLENGER')!.side_action, 'laid it again in Round 3');

  // 2) Merge function (matchDualReaderEntries promoting prior pre-commit solo mismatch with >1 quote):
  // MUST NOT fabricate laid_sightings pairs on either side!
  const preCommitMismatchLedger: Phase2LedgerEntry[] = preCommitLedger.map(e => ({
    ...e,
    status: 'DISPUTED',
    dispute_kind: 'ENTRY_MISMATCH',
    count: 0,
    glm_reading: 'NOT ENTERED',
    luna_reading: 'OPEN (CLASS 1): prior luna reading',
  }));
  const merged = withCrossRoundSwitch('true', () =>
    matchDualReaderEntries(
      [
        mkEntry({ side: 'DEFENDER', round: 'CR3', class: 'CLASS 1', quote: 'Defender link 1 restatement in CR3.' }),
        mkEntry({ side: 'CHALLENGER', round: 'DR3', class: 'CLASS 1', quote: 'Mary conceived without a man in DR3.' }),
      ],
      [],
      preCommitMismatchLedger,
      3,
      SYNTH_ROUNDS,
      checklist,
    ),
  );
  for (const row of merged) {
    assert.equal(row.laid_sightings, undefined, `${row.side} merge MUST NOT guess laid_sightings for pre-commit multi-quote entry`);
  }
  const mergedPartAOff = withCrossRoundSwitch(undefined, () =>
    formatDashboardPartABlock(mkState(merged), 'judge', new Map(), new Map()),
  );
  const mergedPartAOn = withCrossRoundSwitch('true', () =>
    formatDashboardPartABlock(mkState(merged), 'judge', new Map(), new Map()),
  );
  assert.equal(mergedPartAOn, mergedPartAOff);

  // 3) P5 later-round check appending to pre-commit multi-quote entry without laid_sightings:
  // MUST ALSO NOT fabricate laid_sightings pairs!
  const p5After = applyP5ResponseUpdates(
    preCommitLedger,
    [
      { num: 1, laid_again: 'YES', laid_quote: 'Defender CR4 repeat.', response: 'NONE', response_quote: null, layers_round: null, carries: null, why: '' },
      { num: 2, laid_again: 'YES', laid_quote: 'Challenger DR4 repeat.', response: 'NONE', response_quote: null, layers_round: null, carries: null, why: '' },
    ],
    [
      { num: 1, laid_again: 'YES', laid_quote: 'Defender CR4 repeat.', response: 'NONE', response_quote: null, layers_round: null, carries: null, why: '' },
      { num: 2, laid_again: 'YES', laid_quote: 'Challenger DR4 repeat.', response: 'NONE', response_quote: null, layers_round: null, carries: null, why: '' },
    ],
    4,
    { ...SYNTH_ROUNDS, CR4: 'Defender CR4 repeat.', DR4: 'Challenger DR4 repeat.' },
  );
  for (const row of p5After) {
    assert.equal(row.laid_sightings, undefined, `${row.side} P5 append MUST NOT guess laid_sightings for pre-commit multi-quote entry`);
  }
  const p5PartAOff = withCrossRoundSwitch(undefined, () =>
    formatDashboardPartABlock(mkState(p5After), 'judge', new Map(), new Map()),
  );
  const p5PartAOn = withCrossRoundSwitch('true', () =>
    formatDashboardPartABlock(mkState(p5After), 'judge', new Map(), new Map()),
  );
  assert.equal(p5PartAOn, p5PartAOff, 'P5-appended pre-commit multi-quote entry must still print exact switch-OFF Part A text');
  const p5StudentOff = withCrossRoundSwitch(undefined, () =>
    buildStudentBadTestimonyReportJson(mkState(p5After), [], { ...SYNTH_ROUNDS, CR4: 'Defender CR4 repeat.', DR4: 'Challenger DR4 repeat.' }, new Map(), new Map()),
  )!;
  const p5StudentOn = withCrossRoundSwitch('true', () =>
    buildStudentBadTestimonyReportJson(mkState(p5After), [], { ...SYNTH_ROUNDS, CR4: 'Defender CR4 repeat.', DR4: 'Challenger DR4 repeat.' }, new Map(), new Map()),
  )!;
  assert.deepEqual(
    p5StudentOn.items.map(i => i.side_action),
    p5StudentOff.items.map(i => i.side_action),
    'P5-appended pre-commit multi-quote entry must still print exact switch-OFF Student View text',
  );
});
