import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  extractAnswerBlocksForVerse,
  stripOtherSideQuotesForAnswerMatch,
  validateJudgeLedger,
  verifyTempStatementQuotedAnswer,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';

function makeBreakLedger(
  side: 'DEFENDER' | 'CHALLENGER',
  pressedVerse: string,
  quotedAnswer: string,
): VerdictLedger {
  const isDef = side === 'DEFENDER';
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Defender keystone.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, reason: 'Challenger keystone.' },
    ],
    answer_checks: [
      {
        id: 'V1',
        side,
        verse: pressedVerse,
        grade: 'MISSES',
        quoted_answer: quotedAnswer,
        layers: {
          l1: `${pressedVerse} "quoted text"`,
          l2: 'Original word study.',
          l3: 'Supporting cross-reference verse.',
          l4: 'Inference tied to [L1] and [L2].',
        },
      },
    ],
    collisions: [
      {
        id: 'P1',
        ...(isDef ? { def_link: 'D1', target_side: 'DEFENDER' as const } : { chal_link: 'C1', target_side: 'CHALLENGER' as const }),
        verse: pressedVerse,
        pressed_verse: pressedVerse,
        grade: isDef ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN',
        quoted_answer: quotedAnswer,
        why_not_fit: 'The quoted answer does not meet the pressed text.',
        layers: {
          l1: `${pressedVerse} "quoted text"`,
          l2: 'Original word study.',
          l3: 'Supporting cross-reference verse.',
          l4: 'Inference tied to [L1] and [L2].',
        },
      },
    ],
  };
}

test('AQOS-1: stripOtherSideQuotesForAnswerMatch removes other-side quotes & MEANS headings symmetrically while keeping own words and self-quotes', () => {
  const defBlock = [
    'MEANS [DR2] P1: "The putting away itself needs a cause, and a child not his gives one."',
    '[L4] [DR3] "She was already with child before it, and the sentence names the source: "of the Holy Ghost"."',
    '[L4] You say [DR2] "No man was Christ\'s biological father." and [DR1] ""Made of the seed of David according to the flesh" requires true bodily descent." My own answer stands on Joseph.',
    '[L4] As I showed in [CR1] "Joseph is the named father of the house of David."',
    '[L4] The sign is given to the house of David, and "virgin" stands at [DR3]\'s own verse.',
  ].join('\n');

  const strippedDef = stripOtherSideQuotesForAnswerMatch(defBlock, 'DEFENDER');
  assert.ok(!strippedDef.includes('putting away itself needs a cause'), 'MEANS [DR2] heading removed');
  assert.ok(!strippedDef.includes('already with child before it'), 'nested double-quote [DR3] quote removed');
  assert.ok(!strippedDef.includes('of the Holy Ghost'), 'nested inner quote inside [DR3] removed');
  assert.ok(!strippedDef.includes("No man was Christ's biological father"), 'first inline [DR2] quote removed');
  assert.ok(!strippedDef.includes('requires true bodily descent'), 'double-open "" [DR1] quote removed');
  assert.ok(strippedDef.includes('My own answer stands on Joseph.'), 'Defender own words after [DRn] quotes kept');
  assert.ok(strippedDef.includes('Joseph is the named father of the house of David.'), 'Defender self-quote [CR1] kept');
  assert.ok(strippedDef.includes('stands at [DR3]\'s own verse.'), 'non-quoted [DR3] reference kept (phase178 parity)');

  const chalBlock = [
    'MEANS [CR3] P1: "The seed set up after David proceeds out of his own body."',
    '**G1** [CR2] "[L4] [DR1] "The answer states the means: the Holy Ghost coming upon her". I agree that the Holy Ghost comes upon her." My own reply holds Luke 1:35 as the act.',
    '[L4] As I stated in [DR1] "No man was involved in the conception."',
  ].join('\n');

  const strippedChal = stripOtherSideQuotesForAnswerMatch(chalBlock, 'CHALLENGER');
  assert.ok(!strippedChal.includes('seed set up after David'), 'MEANS [CR3] heading removed');
  assert.ok(!strippedChal.includes('I agree that the Holy Ghost comes upon her'), 'nested [CR2] quote removed');
  assert.ok(strippedChal.includes('My own reply holds Luke 1:35 as the act.'), 'Challenger own words after [CR2] quote kept');
  assert.ok(strippedChal.includes('No man was involved in the conception.'), 'Challenger self-quote [DR1] kept');
});

test('AQOS-2: validateJudgeLedger rejects other-side quotes and MEANS headings on BOTH sides while accepting own words and self-quotes', () => {
  const rounds = {
    CR1: '## LINK 1: Joseph is the named father.\n[L1] Matthew 1:19 "Joseph her husband"',
    CR3: [
      'ANSWER: Matthew 1:19 -- D1 --',
      'MEANS [DR2] P2: "Joseph wanted to divorce her for unfaithfulness."',
      '[L4] [DR3] "The putting away itself needs a cause, and a child not his gives one." Joseph acted to spare Mary public shame, not to charge sin.',
      '[L4] As stated in [CR1] "Joseph is the named father."',
    ].join('\n'),
    DR1: '## LINK 1: No man begot him.\n[L1] 2 Samuel 7:12 "seed after thee"',
    DR3: [
      'ANSWER: 2 Samuel 7:12 -- C1 --',
      'MEANS [CR3] P1: "The seed set up after David proceeds out of his own body."',
      '[L4] [CR2] "Only a human father supplies bodily seed." Mary supplied the human flesh from David\'s line.',
      '[L4] As I laid in [DR1] "No man begot him."',
    ].join('\n'),
  };

  // DEFENDER: Challenger's [DR3] sentence and MEANS [DR2] heading MUST fail ANSWER_QUOTE_NOT_IN_BLOCK
  for (const badDefQuote of [
    'The putting away itself needs a cause, and a child not his gives one.',
    'Joseph wanted to divorce her for unfaithfulness.',
  ]) {
    const val = validateJudgeLedger(makeBreakLedger('DEFENDER', 'Matthew 1:19', badDefQuote), rounds);
    const qDefects = val.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK');
    assert.equal(qDefects.length, 2, `Expected ANSWER_QUOTE_NOT_IN_BLOCK on both V1 and P1 for "${badDefQuote}", got ${JSON.stringify(qDefects)}`);
  }

  // DEFENDER: own words after [DR3] quote AND self-quote [CR1] MUST pass
  for (const goodDefQuote of [
    'Joseph acted to spare Mary public shame, not to charge sin.',
    'Joseph is the named father.',
  ]) {
    const val = validateJudgeLedger(makeBreakLedger('DEFENDER', 'Matthew 1:19', goodDefQuote), rounds);
    const qDefects = val.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK');
    assert.deepEqual(qDefects, [], `Own Defender words "${goodDefQuote}" must pass`);
  }

  // CHALLENGER: Defender's [CR2] sentence and MEANS [CR3] heading MUST fail ANSWER_QUOTE_NOT_IN_BLOCK
  for (const badChalQuote of [
    'Only a human father supplies bodily seed.',
    'The seed set up after David proceeds out of his own body.',
  ]) {
    const val = validateJudgeLedger(makeBreakLedger('CHALLENGER', '2 Samuel 7:12', badChalQuote), rounds);
    const qDefects = val.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK');
    assert.equal(qDefects.length, 2, `Expected ANSWER_QUOTE_NOT_IN_BLOCK on both V1 and P1 for "${badChalQuote}", got ${JSON.stringify(qDefects)}`);
  }

  // CHALLENGER: own words after [CR2] quote AND self-quote [DR1] MUST pass
  for (const goodChalQuote of [
    "Mary supplied the human flesh from David's line.",
    'No man begot him.',
  ]) {
    const val = validateJudgeLedger(makeBreakLedger('CHALLENGER', '2 Samuel 7:12', goodChalQuote), rounds);
    const qDefects = val.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK');
    assert.deepEqual(qDefects, [], `Own Challenger words "${goodChalQuote}" must pass`);
  }
});

test('AQOS-3: verifyTempStatementQuotedAnswer blocks other-side quotes inside own rounds while accepting own words on the same line', () => {
  const rounds = {
    CR3: '[L4] [DR3] "The putting away itself needs a cause." Joseph sought to spare Mary public shame.',
    DR3: 'MEANS [CR3] P1: "The seed set up after David proceeds out of his own body."\n[L4] [CR2] "Only Joseph carries seed." Mary carries flesh.',
  };

  const defBad = verifyTempStatementQuotedAnswer('[CR3] "The putting away itself needs a cause."', rounds, 'DEFENDER');
  assert.equal(defBad.verified, false);
  const defGood = verifyTempStatementQuotedAnswer('[CR3] "Joseph sought to spare Mary public shame."', rounds, 'DEFENDER');
  assert.equal(defGood.verified, true);

  const chalBadHeading = verifyTempStatementQuotedAnswer('The seed set up after David proceeds out of his own body.', rounds, 'CHALLENGER');
  assert.equal(chalBadHeading.verified, false);
  const chalBadInline = verifyTempStatementQuotedAnswer('[DR3] "Only Joseph carries seed."', rounds, 'CHALLENGER');
  assert.equal(chalBadInline.verified, false);
  const chalGood = verifyTempStatementQuotedAnswer('[DR3] "Mary carries flesh."', rounds, 'CHALLENGER');
  assert.equal(chalGood.verified, true);
});

test('AQOS-4: real Run 84 rounds (WALL-19950 D 1 / WALL-19952 B) reject Challenger sentences quoted inside Defender CR3/CR4 and MEANS [CR3] headings in DR3', () => {
  const run84Path = path.resolve(process.cwd(), 'inputs/run84_full/checkpoint.json');
  const fallbackRun84Path = 'c:/Users/ericm/My Drive/Claude.ai/Debate_Engine/inputs/run84_full/checkpoint.json';
  const targetPath = fs.existsSync(run84Path) ? run84Path : fallbackRun84Path;
  if (!fs.existsSync(targetPath)) return;

  const cp = JSON.parse(fs.readFileSync(targetPath, 'utf8')) as { rounds: Record<string, string> };
  const rounds = cp.rounds;

  const wrongSideCases: Array<{ side: 'DEFENDER' | 'CHALLENGER'; verse: string; quote: string }> = [
    {
      side: 'DEFENDER',
      verse: 'Matthew 1:18',
      quote: 'She was already with child before it, and the sentence names the source: "of the Holy Ghost".',
    },
    {
      side: 'DEFENDER',
      verse: 'Matthew 1:19',
      quote: 'The putting away itself needs a cause, and a child not his gives one.',
    },
    {
      side: 'DEFENDER',
      verse: 'Matthew 1:20',
      quote: 'What he has just told is a woman found with child before they came together, of the Holy Ghost.',
    },
    {
      side: 'DEFENDER',
      verse: 'Luke 3:23',
      quote: 'Luke, who records "thy father" and "his parents", also tells the reader how to take "the son of Joseph"',
    },
    {
      side: 'DEFENDER',
      verse: 'Luke 1:35',
      quote: 'The answer states the means: the Holy Ghost coming upon her',
    },
    {
      side: 'CHALLENGER',
      verse: '2 Samuel 7:12',
      quote: 'The seed set up after David proceeds out of his own body.',
    },
  ];

  for (const tc of wrongSideCases) {
    const blocks = extractAnswerBlocksForVerse(rounds, tc.side, tc.verse);
    assert.ok(blocks.length > 0, `Expected answer blocks for ${tc.side} ${tc.verse}`);
    const val = validateJudgeLedger(makeBreakLedger(tc.side, tc.verse, tc.quote), rounds);
    const qDefects = val.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK');
    assert.equal(
      qDefects.length,
      2,
      `Real Run 84 wrong-side quote for ${tc.side} ${tc.verse} MUST fail ANSWER_QUOTE_NOT_IN_BLOCK on both V1 & P1, got ${JSON.stringify(qDefects)}`,
    );
  }

  // Own Defender words on the VERY SAME LINE after [DR1] "..." at Luke 1:35 MUST still pass!
  const defOwnLuke135 = validateJudgeLedger(
    makeBreakLedger(
      'DEFENDER',
      'Luke 1:35',
      'I agree that the Holy Ghost comes upon her and the power of the Highest overshadows her.',
    ),
    rounds,
  );
  assert.deepEqual(
    defOwnLuke135.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'),
    [],
    'Defender own words after [DR1] quote on the same line at Luke 1:35 MUST pass',
  );

  // DEF-AQOS-1 & DEF-AQOS-2: Run 84 CR2 attribution-label quotes + CR3/DR2 UNSUPPORTED-L4 opponent premise lines.
  for (const tc of [
    { side: 'DEFENDER' as const, verse: 'Romans 1:3', quote: 'His flesh came through Mary, and no man begot him' },
    { side: 'DEFENDER' as const, verse: 'Romans 1:3', quote: '"Made of the seed of David according to the flesh" requires true bodily descent, which a mother gives.' },
    { side: 'DEFENDER' as const, verse: 'Matthew 1:19', quote: 'A husband who knew the child was his own would have no cause to put the mother away.' },
    { side: 'CHALLENGER' as const, verse: 'Matthew 1:19', quote: 'It can be derived that Joseph wanted to spare his wife the public shame of being with child before they became one household.' },
  ]) {
    const val = validateJudgeLedger(makeBreakLedger(tc.side, tc.verse, tc.quote), rounds);
    const qDefects = val.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK');
    assert.equal(
      qDefects.length,
      2,
      `Real Run 84 wrong-side quote (${tc.side} ${tc.verse}) "${tc.quote}" MUST fail ANSWER_QUOTE_NOT_IN_BLOCK on both V1 & P1, got ${JSON.stringify(qDefects)}`,
    );
  }

  // DEF-AQOS-3: Run 84 DR4:8 double-open ""Therefore" inside nested [CR2] "[L4] [DR1] ""Therefore"... What it brings in is a calling."
  const dr4Nested = verifyTempStatementQuotedAnswer('What it brings in is a calling.', rounds, 'CHALLENGER');
  assert.equal(dr4Nested.verified, false, 'Run 84 DR4:8 Defender sentence inside nested ""Therefore" [CR2] quote MUST be stripped');
});

test('AQOS-5: DEF-AQOS-1 strips ASCII double-dash (--), 1-word attribution labels/verbs, parenthetical link ids, mixed curly-open/straight-close quotes, and UNSUPPORTED-L4 opponent premise lines symmetrically', () => {
  const defText = [
    '[DR1] conclusion: "His flesh came through Mary, and no man begot him" My reply stands on Joseph.',
    '[DR1] grant: ""Made of the seed of David according to the flesh" requires true bodily descent, which a mother gives."',
    '[DR2] -- "No man was involved." My own line holds 2 Samuel 7:12.',
    'DR2 claims "Joseph was only legal." My own rebuttal answers from Luke 2:48.',
    '[DR1] (C1): "Spirit begot the flesh." My own answer cites John 3:6.',
    '[DR2] \u201CThe putting away needs a cause." My own line cites Matthew 1:19.',
    '## CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
    '1. LINK C5: The keystone line reads "**C5 and conclusion:** His flesh came through Mary, and no man begot him."',
    'Romans 1:3 "seed of David" -- MEANS: His flesh is David\'s seed.',
  ].join('\n');

  const strippedDef = stripOtherSideQuotesForAnswerMatch(defText, 'DEFENDER');
  assert.ok(!strippedDef.includes('His flesh came through Mary'), '[DR1] conclusion & UNSUPPORTED-L4 LINK C5 stripped');
  assert.ok(!strippedDef.includes('requires true bodily descent'), '[DR1] grant: nested quote stripped');
  assert.ok(!strippedDef.includes('No man was involved'), '[DR2] -- stripped');
  assert.ok(!strippedDef.includes('Joseph was only legal'), 'bare DR2 claims stripped');
  assert.ok(!strippedDef.includes('Spirit begot the flesh'), '[DR1] (C1): stripped');
  assert.ok(!strippedDef.includes('The putting away needs a cause'), 'mixed curly-open/straight-close stripped');
  assert.ok(strippedDef.includes('My reply stands on Joseph.'), 'Defender words after [DR1] conclusion kept');
  assert.ok(strippedDef.includes('My own line holds 2 Samuel 7:12.'), 'Defender words after [DR2] -- kept');
  assert.ok(strippedDef.includes('My own rebuttal answers from Luke 2:48.'), 'Defender words after DR2 claims kept');
  assert.ok(strippedDef.includes('My own answer cites John 3:6.'), 'Defender words after [DR1] (C1) kept');
  assert.ok(strippedDef.includes('My own line cites Matthew 1:19.'), 'Defender words after mixed quote kept');
  assert.ok(strippedDef.includes("His flesh is David's seed."), 'Defender own PRESSED WITH MEANS line kept');

  const chalText = [
    '[CR1] -- "Joseph knew Mary." My own line holds Matthew 1:25.',
    '[CR2] conclusion: "Joseph is the named biological father." My answer holds Luke 1:34.',
    'CR1 says "Seed proceeds from loins." My reply cites Galatians 4:4.',
    '[CR1] (D1): "Espoused meant married." My own reply cites Matthew 1:18.',
    '[CR2] \u201CJoseph spared her public shame." My own answer cites Matthew 1:19.',
    '## UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: "So I infer that Joseph knew Mary his wife within the espousal."',
    'Matthew 1:18 "before they came together" -- MEANS: She was with child before the marriage union.',
  ].join('\n');

  const strippedChal = stripOtherSideQuotesForAnswerMatch(chalText, 'CHALLENGER');
  assert.ok(!strippedChal.includes('Joseph knew Mary'), '[CR1] -- & UNSUPPORTED-L4 LINK 1 stripped');
  assert.ok(!strippedChal.includes('named biological father'), '[CR2] conclusion: stripped');
  assert.ok(!strippedChal.includes('Seed proceeds from loins'), 'bare CR1 says stripped');
  assert.ok(!strippedChal.includes('Espoused meant married'), '[CR1] (D1): stripped');
  assert.ok(!strippedChal.includes('Joseph spared her public shame'), 'mixed curly-open/straight-close stripped');
  assert.ok(strippedChal.includes('My own line holds Matthew 1:25.'), 'Challenger words after [CR1] -- kept');
  assert.ok(strippedChal.includes('My answer holds Luke 1:34.'), 'Challenger words after [CR2] conclusion kept');
  assert.ok(strippedChal.includes('My reply cites Galatians 4:4.'), 'Challenger words after CR1 says kept');
  assert.ok(strippedChal.includes('My own reply cites Matthew 1:18.'), 'Challenger words after [CR1] (D1) kept');
  assert.ok(strippedChal.includes('My own answer cites Matthew 1:19.'), 'Challenger words after mixed quote kept');
  assert.equal(
    strippedChal.includes('She was with child before the marriage union.'),
    true,
    'Challenger own PRESSED WITH MEANS line kept',
  );

  // WALL-19979: escaped inner quotes (\") inside opponent quotation must not stop closing-quote search early
  const defEscaped =
    '[L4] [DR2] "Mary said \\"I know not a man\\" to the angel, proving no human father." My own answer stands on Luke 1:34 present tense.';
  const strippedDefEsc = stripOtherSideQuotesForAnswerMatch(defEscaped, 'DEFENDER');
  assert.ok(!strippedDefEsc.includes('I know not a man'), 'escaped inner quote words stripped');
  assert.ok(!strippedDefEsc.includes('proving no human father'), 'tail after escaped inner quote stripped');
  assert.ok(strippedDefEsc.includes('My own answer stands on Luke 1:34 present tense.'), 'Defender own words after closing quote kept');

  const chalEscaped =
    '[L4] [CR2] "Luke calls Joseph \\"thy father\\" in 2:48, establishing paternity." My own reply holds Luke 3:23.';
  const strippedChalEsc = stripOtherSideQuotesForAnswerMatch(chalEscaped, 'CHALLENGER');
  assert.ok(!strippedChalEsc.includes('thy father'), 'Challenger escaped inner quote words stripped');
  assert.ok(!strippedChalEsc.includes('establishing paternity'), 'Challenger tail after escaped inner quote stripped');
  assert.ok(strippedChalEsc.includes('My own reply holds Luke 3:23.'), 'Challenger own words after closing quote kept');
});

test('AQOS-6: WALL-19972 A whole line with embedded other-side quote passes at all 5 sites for BOTH sides, while other-side words alone with tag fail at all 5 sites', () => {
  const defWholeLine =
    '[L4] [DR1] "Mary\'s question concerns the means: conceiving while she knows no man." Her words "I know not a man" give her state at that hour, and the conceiving is still ahead.';
  const defOppOnlyWithTag =
    '[DR1] "Mary\'s question concerns the means: conceiving while she knows no man."';

  const chalWholeLine =
    '[L4] [CR1] "Joseph knew Mary his wife within the espousal." Matthew 1:25 says he knew her not till she had brought forth her firstborn son.';
  const chalOppOnlyWithTag =
    '[CR1] "Joseph knew Mary his wife within the espousal."';

  const rounds = {
    CR1: '## LINK 1: Joseph is the named father.\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
    CR2: [
      'ANSWER: Luke 1:34 -- D1 --',
      defWholeLine,
    ].join('\n'),
    CR3: [
      'REBUTTAL NOTE (no ANSWER block for Matthew 1:25):',
      defWholeLine,
    ].join('\n'),
    DR1: '## LINK 1: No man begot him.\n[L1] Matthew 1:25 "knew her not"',
    DR2: [
      'ANSWER: Matthew 1:25 -- C1 --',
      chalWholeLine,
    ].join('\n'),
    DR3: [
      'REBUTTAL NOTE (no ANSWER block for Luke 1:34):',
      chalWholeLine,
    ].join('\n'),
  };

  // DEFENDER:
  // Sites 1 & 2 (answer_check + collision answerBlocks branch): whole line PASSES; opp-only+tag FAILS
  const defPassBlock = validateJudgeLedger(makeBreakLedger('DEFENDER', 'Luke 1:34', defWholeLine), rounds);
  assert.deepEqual(
    defPassBlock.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'),
    [],
    'DEFENDER whole line must pass answer_check (site 1) and collision answerBlocks (site 2)',
  );
  const defFailBlock = validateJudgeLedger(makeBreakLedger('DEFENDER', 'Luke 1:34', defOppOnlyWithTag), rounds);
  assert.equal(
    defFailBlock.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK').length,
    2,
    'DEFENDER opp-only+tag must fail answer_check (site 1) and collision answerBlocks (site 2)',
  );

  // Site 3 (collision nonConclusionRounds fallback branch -- verse with no ANSWER block):
  const defPassFallback = validateJudgeLedger(makeBreakLedger('DEFENDER', 'Matthew 1:25', defWholeLine), rounds);
  assert.deepEqual(
    defPassFallback.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'),
    [],
    'DEFENDER whole line must pass collision nonConclusionRounds fallback (site 3)',
  );
  const defFailFallback = validateJudgeLedger(makeBreakLedger('DEFENDER', 'Matthew 1:25', defOppOnlyWithTag), rounds);
  assert.equal(
    defFailFallback.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK').length,
    2,
    'DEFENDER opp-only+tag must fail collision nonConclusionRounds fallback (site 3)',
  );

  // Sites 4 & 5 (verifyTempStatementQuotedAnswer quoteRound branch + candidateKeys branch):
  assert.equal(verifyTempStatementQuotedAnswer(`[CR2] ${defWholeLine}`, rounds, 'DEFENDER').verified, true, 'DEFENDER site 4 whole line with [CR2] passes');
  assert.equal(verifyTempStatementQuotedAnswer(defWholeLine, rounds, 'DEFENDER').verified, true, 'DEFENDER site 5 whole line without round tag passes');
  assert.equal(verifyTempStatementQuotedAnswer(`[CR2] ${defOppOnlyWithTag}`, rounds, 'DEFENDER').verified, false, 'DEFENDER site 4 opp-only+tag with [CR2] fails');
  assert.equal(verifyTempStatementQuotedAnswer(defOppOnlyWithTag, rounds, 'DEFENDER').verified, false, 'DEFENDER site 5 opp-only+tag fails');
  assert.equal(verifyTempStatementQuotedAnswer(`[L4] ${defOppOnlyWithTag}`, rounds, 'DEFENDER').verified, false, 'DEFENDER bare [L4]+opp-only+tag fails');

  // CHALLENGER (symmetric):
  const chalPassBlock = validateJudgeLedger(makeBreakLedger('CHALLENGER', 'Matthew 1:25', chalWholeLine), rounds);
  assert.deepEqual(
    chalPassBlock.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'),
    [],
    'CHALLENGER whole line must pass answer_check (site 1) and collision answerBlocks (site 2)',
  );
  const chalFailBlock = validateJudgeLedger(makeBreakLedger('CHALLENGER', 'Matthew 1:25', chalOppOnlyWithTag), rounds);
  assert.equal(
    chalFailBlock.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK').length,
    2,
    'CHALLENGER opp-only+tag must fail answer_check (site 1) and collision answerBlocks (site 2)',
  );

  const chalPassFallback = validateJudgeLedger(makeBreakLedger('CHALLENGER', 'Luke 1:34', chalWholeLine), rounds);
  assert.deepEqual(
    chalPassFallback.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'),
    [],
    'CHALLENGER whole line must pass collision nonConclusionRounds fallback (site 3)',
  );
  const chalFailFallback = validateJudgeLedger(makeBreakLedger('CHALLENGER', 'Luke 1:34', chalOppOnlyWithTag), rounds);
  assert.equal(
    chalFailFallback.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK').length,
    2,
    'CHALLENGER opp-only+tag must fail collision nonConclusionRounds fallback (site 3)',
  );

  assert.equal(verifyTempStatementQuotedAnswer(`[DR2] ${chalWholeLine}`, rounds, 'CHALLENGER').verified, true, 'CHALLENGER site 4 whole line with [DR2] passes');
  assert.equal(verifyTempStatementQuotedAnswer(chalWholeLine, rounds, 'CHALLENGER').verified, true, 'CHALLENGER site 5 whole line without round tag passes');
  assert.equal(verifyTempStatementQuotedAnswer(`[DR2] ${chalOppOnlyWithTag}`, rounds, 'CHALLENGER').verified, false, 'CHALLENGER site 4 opp-only+tag with [DR2] fails');
  assert.equal(verifyTempStatementQuotedAnswer(chalOppOnlyWithTag, rounds, 'CHALLENGER').verified, false, 'CHALLENGER site 5 opp-only+tag fails');
  assert.equal(verifyTempStatementQuotedAnswer(`[L4] ${chalOppOnlyWithTag}`, rounds, 'CHALLENGER').verified, false, 'CHALLENGER bare [L4]+opp-only+tag fails');

  // DEF-AQOS-4: bare list/grant prefixes (**G1**, **G2**, 1.) and bare "vs" between opponent quotes must fail at all 5 sites
  const prefixCases: Array<{ side: 'DEFENDER' | 'CHALLENGER'; verse: string; fallbackVerse: string; roundTag: string; badQuote: string }> = [
    {
      side: 'DEFENDER',
      verse: 'Luke 1:34',
      fallbackVerse: 'Matthew 1:25',
      roundTag: 'CR2',
      badQuote: `1. ${defOppOnlyWithTag}`,
    },
    {
      side: 'DEFENDER',
      verse: 'Luke 1:34',
      fallbackVerse: 'Matthew 1:25',
      roundTag: 'CR2',
      badQuote: `${defOppOnlyWithTag} vs [DR2] "No man begot him."`,
    },
    {
      side: 'DEFENDER',
      verse: 'Luke 1:34',
      fallbackVerse: 'Matthew 1:25',
      roundTag: 'CR2',
      badQuote: `- ${defOppOnlyWithTag} (D1)`,
    },
    {
      side: 'DEFENDER',
      verse: 'Luke 1:34',
      fallbackVerse: 'Matthew 1:25',
      roundTag: 'CR2',
      badQuote: `ANSWERS GIVEN: ${defOppOnlyWithTag} | [DR2] "No man begot him."`,
    },
    {
      side: 'DEFENDER',
      verse: 'Luke 1:34',
      fallbackVerse: 'Matthew 1:25',
      roundTag: 'CR2',
      badQuote: `MY OPPONENT GRANTS OF IT: ${defOppOnlyWithTag}`,
    },
    {
      side: 'CHALLENGER',
      verse: 'Matthew 1:25',
      fallbackVerse: 'Luke 1:34',
      roundTag: 'DR2',
      badQuote: `**G1** ${chalOppOnlyWithTag}`,
    },
    {
      side: 'CHALLENGER',
      verse: 'Matthew 1:25',
      fallbackVerse: 'Luke 1:34',
      roundTag: 'DR2',
      badQuote: `**G2** ${chalOppOnlyWithTag}`,
    },
    {
      side: 'CHALLENGER',
      verse: 'Matthew 1:25',
      fallbackVerse: 'Luke 1:34',
      roundTag: 'DR2',
      badQuote: `- ${chalOppOnlyWithTag} (C1)`,
    },
  ];
  const roundsWithPrefixes = {
    ...rounds,
    CR2: [
      rounds.CR2,
      `1. ${defOppOnlyWithTag}`,
      `${defOppOnlyWithTag} vs [DR2] "No man begot him."`,
      `- ${defOppOnlyWithTag} (D1)`,
      `ANSWERS GIVEN: ${defOppOnlyWithTag} | [DR2] "No man begot him."`,
      `MY OPPONENT GRANTS OF IT: ${defOppOnlyWithTag}`,
    ].join('\n'),
    DR2: [
      rounds.DR2,
      `**G1** ${chalOppOnlyWithTag}`,
      `**G2** ${chalOppOnlyWithTag}`,
      `- ${chalOppOnlyWithTag} (C1)`,
    ].join('\n'),
  };
  for (const tc of prefixCases) {
    const vBlock = validateJudgeLedger(makeBreakLedger(tc.side, tc.verse, tc.badQuote), roundsWithPrefixes);
    assert.equal(
      vBlock.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK').length,
      2,
      `DEF-AQOS-4 (${tc.side}) "${tc.badQuote}" must fail sites 1 & 2`,
    );
    const vFallback = validateJudgeLedger(makeBreakLedger(tc.side, tc.fallbackVerse, tc.badQuote), roundsWithPrefixes);
    assert.equal(
      vFallback.defects.filter(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK').length,
      2,
      `DEF-AQOS-4 (${tc.side}) "${tc.badQuote}" must fail site 3`,
    );
    assert.equal(
      verifyTempStatementQuotedAnswer(`[${tc.roundTag}] ${tc.badQuote}`, roundsWithPrefixes, tc.side).verified,
      false,
      `DEF-AQOS-4 (${tc.side}) "${tc.badQuote}" must fail site 4`,
    );
    assert.equal(
      verifyTempStatementQuotedAnswer(tc.badQuote, roundsWithPrefixes, tc.side).verified,
      false,
      `DEF-AQOS-4 (${tc.side}) "${tc.badQuote}" must fail site 5`,
    );
  }
});
