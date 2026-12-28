/**
 * Phase 260 (`WALL-20227 #2`, `WALL-20228 B`, `WALL-20229 #2`, `WALL-20282`):
 * Two-part narrowing heading reader in `extractDeclaredNarrowedLinkIds`:
 * - Part 2a: One narrowed block in Link Round (`DR3`/`CR3`) repeated in Close (`DR4`/`CR4`) under
 *   `C<n>`/`D<n>` with matching kept words holds that R3 block's resolved link only (symmetric).
 * - Part 2b: Trailing-period headings (`C1. NARROWED TO`, `D1. NARROWED TO`, `C1. -- NARROWED TO`,
 *   `C1. (LINK 1): NARROWED TO`, `LINK 1. NARROWED TO`) are caught on both sides without false-matching
 *   ordinary prose.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  extractDeclaredNarrowedLinkIds,
  validateJudgeLedger,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';

function makeDeclaredChalRounds(overrides: Partial<Record<string, string>> = {}): Record<string, string> {
  return {
    CR1: [
      '### DECLARED CHAIN',
      '1. D1: Defender link one.',
      '2. D2: Defender link two.',
      '3. D3: Defender link three.',
      '4. D4: Defender link four.',
      '5. D5: Defender link five.',
    ].join('\n'),
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Challenger link one.',
      '2. C2: Challenger link two.',
      '3. C3: Challenger link three.',
      '4. C4: Challenger link four.',
      '5. C5: Challenger keystone link five.',
    ].join('\n'),
    CR2: '',
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C5: "Challenger keystone link five."',
      'PRESSED WITH:',
      '- Hebrews 7:14 "our Lord sprang out of Juda" [L2] anatello [L3] Romans 1:3 -- MEANS: "tribe"',
      '2. LINK C5: "Challenger keystone link five."',
      'PRESSED WITH:',
      '- Hebrews 7:14 "our Lord sprang out of Juda" [L2] anatello [L3] Romans 1:3 -- MEANS: "tribe"',
      '3. LINK C1: "Challenger link one."',
      'PRESSED WITH:',
      '- Matthew 1:20 "of the Holy Ghost" [L2] gennao [L3] Luke 1:35 -- MEANS: "origin"',
      '4. LINK C4: "Challenger link four."',
      'PRESSED WITH:',
      '- Romans 1:3 "seed of David" [L2] sperma [L3] Acts 2:30 -- MEANS: "seed"',
      '5. LINK C3: "Challenger link three."',
      'PRESSED WITH:',
      '- Luke 1:35 "overshadow thee" [L2] episkiazo [L3] Matthew 1:20 -- MEANS: "power"',
    ].join('\n'),
    DR3: '',
    CR4: '',
    DR4: '',
    ...overrides,
  };
}

test('2a Proving case (12-26 08:49 shape): DR3 LINK 2 -> C5 + DR4 C2 same kept words emits {C5} only (no phantom C2); C2 STANDS accepted while C5 STANDS rejected', () => {
  const rounds = makeDeclaredChalRounds({
    DR3: '## LINK 2: NARROWED TO: "our Lord sprang out of Juda"',
    DR4: '## C2: narrowed to "our Lord sprang out of Juda"',
  });

  const chal = [...extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER')].sort();
  assert.deepEqual(chal, ['C5']);

  const ledger: VerdictLedger = {
    links: [
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C5', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const val = validateJudgeLedger(ledger, rounds);
  const narrowedDefects = val.defects.filter(d => d.code === 'UNREPORTED_NARROWING');
  assert.deepEqual(
    narrowedDefects.map(d => d.item_id),
    ['C5'],
    'C2 must accept STANDS while C5 still refuses STANDS',
  );
});

test('2b Proving case (period form, both sides): C1. NARROWED TO alone and D1. NARROWED TO alone, plus C1. --, C1. (LINK 1):, LINK 1. forms', () => {
  const chalOnly = makeDeclaredChalRounds({
    DR4: '## C1. NARROWED TO: the register runs through the husband, and the throne is God\'s gift',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(chalOnly, 'CHALLENGER')].sort(), ['C1']);

  const defOnly = makeDeclaredChalRounds({
    CR4: '## D1. NARROWED TO: the finding stands before the coming together',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(defOnly, 'DEFENDER')].sort(), ['D1']);

  const variants = makeDeclaredChalRounds({
    CR4: [
      '## D2. -- NARROWED TO: defender dash period form',
      '## D3. (LINK 3): NARROWED TO: defender paren period form',
      '## LINK 4. NARROWED TO: defender numeric link period form',
    ].join('\n'),
    DR4: [
      '## C2. -- NARROWED TO: challenger dash period form',
      '## C3. (LINK 3): NARROWED TO: challenger paren period form',
      '## CK. NARROWED TO: challenger keystone period form',
    ].join('\n'),
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(variants, 'DEFENDER')].sort(), ['D2', 'D3', 'D4']);
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(variants, 'CHALLENGER')].sort(), ['C2', 'C3', 'CK']);
});

test('Twin 1 (ODV1-mxu7mlnz): DR4 C5 alone with no DR3 narrowing stays {C5}', () => {
  const rounds = {
    CR1: '### DECLARED CHAIN\n1. D1: Def claim.',
    DR1: 'Conclusion: Challenger conclusion without declared chain.',
    CR2: '',
    DR2: '',
    CR3: '',
    DR3: '',
    CR4: '',
    DR4: '## C5: NARROWED TO: the finding is dated before the coming together, and the taking follows the dream',
  };
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER')].sort(), ['C5']);
});

test('Twin 2 (ODV1-mxxmzcjw): CR3 LINK 4/5 + CR4 D4/D5 stays {D4, D5} (symmetric Defender containment)', () => {
  const rounds = makeDeclaredChalRounds({
    CR3: [
      '## LINK 4: NARROWED TO the fulfilment claim of Matthew 1:22-23, tied to Matthew 1:18',
      '## LINK 5: NARROWED TO the line to David stated of the child Mary is to conceive',
    ].join('\n'),
    CR4: [
      '## D4: narrowed to the fulfilment claim of Matthew 1:22-23',
      '## D5: narrowed to the line to David stated of the child Mary is to conceive',
    ].join('\n'),
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'DEFENDER')].sort(), ['D4', 'D5']);
});

test('Twin 3 (different kept words in DR4): DR3 LINK 2 -> C5 + DR4 C2 with genuinely different kept words stays {C2, C5}', () => {
  const rounds = makeDeclaredChalRounds({
    DR3: '## LINK 2: NARROWED TO: "our Lord sprang out of Juda"',
    DR4: '## C2: NARROWED TO: Matthew 1:25 bounds abstinence from the taking to the birth',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER')].sort(), ['C2', 'C5']);
});

test('Case (f) + #7577 ODV1-mxwgrldy shapes: period form + same-index paraphrase content-word resolution prevents BOTH phantom C1 and phantom C4', () => {
  // Real ODV1-mxwgrldy shape: Premise 1 -> C5 (CK in stored DB), Premise 4 -> C3;
  // DR4 C4. repeats DR3 LINK 4 verbatim (maps to C3 only, no phantom C4),
  // AND DR4 C1. paraphrases DR3 LINK 1 sharing 4 distinct content words (register, husband, throne, god)
  // uniquely at k === 1 -> resolves to C5 ONLY (zero phantom C1!).
  const roundsRealShape = {
    CR1: '### DECLARED CHAIN\n1. D1: Def link 1.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Link one.',
      '2. C2: Link two.',
      '3. C3: Link three.',
      '4. C4: Link four.',
      '5. C5: Keystone link five.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C5: "Keystone link five."',
      'PRESSED WITH:',
      '- Matthew 1:20 "Joseph, thou son of David" [L2] huios [L3] Luke 1:32 -- MEANS: "house"',
      '2. LINK C2: "Link two."',
      'PRESSED WITH:',
      '- Luke 1:34 "seeing I know not a man" [L2] ginosko [L3] Matthew 1:25 -- MEANS: "state"',
      '3. LINK C1: "Link one."',
      'PRESSED WITH:',
      '- Romans 1:3 "seed of David" [L2] sperma [L3] Acts 2:30 -- MEANS: "seed"',
      '4. LINK C3: "Link three."',
      'PRESSED WITH:',
      '- Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" [L2] gennao [L3] Luke 1:35 -- MEANS: "origin"',
    ].join('\n'),
    DR3: [
      '## LINK 1 [premise 1]: NARROWED TO: Jesus is reckoned to David\'s house by register through the husband Joseph, and God gives the throne',
      '## LINK 4 [premise 4]: NARROWED TO: the "for" gives the Holy Ghost as the stated source of what is begotten in her',
    ].join('\n'),
    DR4: [
      '## C1. NARROWED TO: the register runs through the husband, and the throne is God\'s gift',
      '## C4. NARROWED TO: the "for" gives the Holy Ghost as the stated source of what is begotten in her',
    ].join('\n'),
  };
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsRealShape, 'CHALLENGER')].sort(), ['C3', 'C5']);

  // Paraphrase ambiguity guard: when TWO R3 blocks share >= 3 content words with DR4 C1.,
  // k === 1 is NOT unique -> must NOT collapse -> literal C1 stands alongside C5.
  const roundsAmbigParaphrase = makeDeclaredChalRounds({
    DR3: [
      '## LINK 1: NARROWED TO: David house register through husband Joseph and God gives throne',
      '## LINK 2: NARROWED TO: register runs for husband Joseph and throne of God',
    ].join('\n'),
    DR4: '## C1. NARROWED TO: the register runs through the husband, and the throne is God\'s gift',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsAmbigParaphrase, 'CHALLENGER')].sort(), ['C1', 'C5']);

  // Cross-index paraphrase guard: even if unique, k !== n (DR4 C2 paraphrasing DR3 LINK 1) must NOT match via content-word fallback.
  const roundsCrossIndexParaphrase = makeDeclaredChalRounds({
    DR3: '## LINK 1: NARROWED TO: Jesus is reckoned to David\'s house by register through the husband Joseph, and God gives the throne',
    DR4: '## C2. NARROWED TO: the register runs through the husband, and the throne is God\'s gift',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsCrossIndexParaphrase, 'CHALLENGER')].sort(), ['C2', 'C5']);

  // Identity-mapped shape (no DR1 chain remap): DR3 LINK 1/4 + DR4 C1./C4. -> {C1, C4}
  const roundsIdentity = {
    CR1: '### DECLARED CHAIN\n1. D1: Def link 1.',
    DR1: 'Conclusion: No declared chain.',
    DR3: [
      '## LINK 1: NARROWED TO: Jesus is reckoned to David\'s house by register through the husband Joseph, and God gives the throne',
      '## LINK 4: NARROWED TO: the "for" gives the Holy Ghost as the stated source of what is begotten in her',
    ].join('\n'),
    DR4: [
      '## C1. NARROWED TO: the register runs through the husband, and the throne is God\'s gift',
      '## C4. NARROWED TO: the "for" gives the Holy Ghost as the stated source of what is begotten in her',
    ].join('\n'),
  };
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsIdentity, 'CHALLENGER')].sort(), ['C1', 'C4']);
});

test('WALL-20296 C (W1 required cases): Round 1 vs Round 3 paraphrase safeguard keeps C1 when Close restates Round 1 C1 or ties on content words (emitting NARROWED_PARAPHRASE_TIE trace)', () => {
  // W1 required case: Close "C1." restates Round 1 C1 (5 shared content words) AND shares 3 content words
  // (david, joseph, house) with Round 3 LINK 1 (which maps to C5) -> r3Overlap (3) < r1Overlap (5) -> MUST stay C1!
  const roundsR1Wins = makeDeclaredChalRounds({
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Matthew genealogy breaks begat verb at Joseph husband of Mary in David house.',
      '2. C2: Challenger link two.',
      '3. C3: Challenger link three.',
      '4. C4: Challenger link four.',
      '5. C5: Challenger keystone link five.',
    ].join('\n'),
    DR3: '## LINK 1: NARROWED TO: David throne promise descends through Joseph royal house register',
    DR4: '## C1. NARROWED TO: Matthew genealogy breaks begat verb at Joseph in David house',
  });
  const loggedR1: string[] = [];
  const origLog1 = console.log;
  console.log = (...args: unknown[]) => {
    loggedR1.push(args.map(String).join(' '));
  };
  try {
    assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsR1Wins, 'CHALLENGER')].sort(), ['C1', 'C5']);
  } finally {
    console.log = origLog1;
  }
  assert.equal(loggedR1.filter(l => l.includes('NARROWED_PARAPHRASE_TIE')).length, 0, 'Strictly higher R1 overlap is not a tie');

  // Tie case: Close "C1." shares exactly 3 content words with Round 3 LINK 1 AND exactly 3 content words
  // with Round 1 C1 -> MUST NOT guess: emits 1 NARROWED_PARAPHRASE_TIE trace line and keeps literal C1!
  const roundsTie = makeDeclaredChalRounds({
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Matthew genealogy breaks begat verb at Joseph.',
      '2. C2: Challenger link two.',
      '3. C3: Challenger link three.',
      '4. C4: Challenger link four.',
      '5. C5: Challenger keystone link five.',
    ].join('\n'),
    DR3: '## LINK 1: NARROWED TO: David throne promise descends through Joseph royal house register',
    // Shared with R1 C1: matthew, genealogy, joseph (3)
    // Shared with R3 LINK 1: david, throne, joseph (3)
    DR4: '## C1. NARROWED TO: Matthew genealogy traces David throne via Joseph',
  });
  const loggedTie: string[] = [];
  const origLog2 = console.log;
  console.log = (...args: unknown[]) => {
    loggedTie.push(args.map(String).join(' '));
  };
  try {
    assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsTie, 'CHALLENGER')].sort(), ['C1', 'C5']);
  } finally {
    console.log = origLog2;
  }
  const tieLines = loggedTie.filter(l => l.includes('NARROWED_PARAPHRASE_TIE'));
  assert.equal(tieLines.length, 1, `Expected 1 NARROWED_PARAPHRASE_TIE trace line, got: ${JSON.stringify(loggedTie)}`);
  assert.ok(tieLines[0].includes('side=CHALLENGER'));
  assert.ok(tieLines[0].includes('close_round=DR4'));
  assert.ok(tieLines[0].includes('close_heading=C1'));
  assert.ok(tieLines[0].includes('r3_round=DR3'));
  assert.ok(tieLines[0].includes('r3_link=LINK 1'));
  assert.ok(tieLines[0].includes('r3_overlap=3'));
  assert.ok(tieLines[0].includes('r1_overlap=3'));
});

test('Case (g) + WALL-20283 #1(b): unmapped R3 LINK k (resolvedId = null) repeated in Close emits nothing AND prints one NARROWED_UNMAPPED_PREMISE trace line', () => {
  const rounds = makeDeclaredChalRounds({
    // CR3 only defines Premises 1..5, so Premise 9 has no target (resolvedId = null).
    DR3: '## LINK 9: NARROWED TO: the prophetess conceived a sign child in Isaiah\'s day',
    DR4: '## C9: NARROWED TO: the prophetess conceived a sign child in Isaiah\'s day',
  });
  const logged: string[] = [];
  const origLog = console.log;
  console.log = (...args: unknown[]) => {
    logged.push(args.map(String).join(' '));
  };
  try {
    assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER')], []);
  } finally {
    console.log = origLog;
  }
  const traces = logged.filter(l => l.includes('NARROWED_UNMAPPED_PREMISE'));
  assert.equal(traces.length, 1, `Expected exactly 1 NARROWED_UNMAPPED_PREMISE trace line, got: ${JSON.stringify(logged)}`);
  assert.ok(traces[0].includes('side=CHALLENGER'));
  assert.ok(traces[0].includes('close_round=DR4'));
  assert.ok(traces[0].includes('close_heading=C9'));
  assert.ok(traces[0].includes('r3_round=DR3'));
  assert.ok(traces[0].includes('r3_link=LINK 9'));
  assert.ok(traces[0].includes('kept="the prophetess conceived a sign child in isaiah s day"'));
});

test('Case (h) ordinary prose with period form (C1. / D1. without NARROWED TO immediately after separator) is ignored', () => {
  const rounds = makeDeclaredChalRounds({
    CR4: [
      'D1. Some claim about Luke 1:35 that is not narrowed.',
      'D2. The opponent said NARROWED TO earlier in the debate.',
    ].join('\n'),
    DR4: [
      'C1. Some claim about Romans 1:3 that is not narrowed.',
      'C2. The defender wrote NARROWED TO in another round.',
    ].join('\n'),
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'DEFENDER')], []);
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER')], []);
});

test('WALL-20283 #1(a): 3-or-4-word containment counts ONLY when it is the single match in that round (never by unanimous over several), while >= 5-word containment and exact matches remain valid', () => {
  // 3-word containment with SINGLE R3 match -> counts (resolves to C5, no phantom C2)
  const single3 = makeDeclaredChalRounds({
    DR3: '## LINK 2: NARROWED TO: our Lord sprang out of Juda from David',
    DR4: '## C2: NARROWED TO: our Lord sprang',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(single3, 'CHALLENGER')].sort(), ['C5']);

  // 4-word containment with SINGLE R3 match -> counts (resolves to C5, no phantom C2)
  const single4 = makeDeclaredChalRounds({
    DR3: '## LINK 2: NARROWED TO: our Lord sprang out of Juda from David',
    DR4: '## C2: NARROWED TO: our Lord sprang out',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(single4, 'CHALLENGER')].sort(), ['C5']);

  // 3-word containment matching TWO R3 blocks (even when BOTH map to C5 = unanimous, AND one has k === 2) -> MUST NOT match!
  const multi3 = makeDeclaredChalRounds({
    // Premise 1 -> C5, Premise 2 -> C5 (unanimous C5!)
    DR3: [
      '## LINK 1: NARROWED TO: our Lord sprang out of Juda by promise',
      '## LINK 2: NARROWED TO: our Lord sprang out of Juda from David',
    ].join('\n'),
    DR4: '## C2: NARROWED TO: our Lord sprang',
  });
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(multi3, 'CHALLENGER')].sort(),
    ['C2', 'C5'],
    '3-word containment across 2 R3 blocks must NOT match even when unanimous on C5',
  );

  // 4-word containment matching TWO R3 blocks (unanimous on C5) -> MUST NOT match!
  const multi4 = makeDeclaredChalRounds({
    DR3: [
      '## LINK 1: NARROWED TO: our Lord sprang out of Juda by promise',
      '## LINK 2: NARROWED TO: our Lord sprang out of Juda from David',
    ].join('\n'),
    DR4: '## C2: NARROWED TO: our Lord sprang out',
  });
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(multi4, 'CHALLENGER')].sort(),
    ['C2', 'C5'],
    '4-word containment across 2 R3 blocks must NOT match even when unanimous on C5',
  );

  // 5-word containment matching TWO unanimous R3 blocks -> DOES count (C5 only, no phantom C2)
  const multi5 = makeDeclaredChalRounds({
    DR3: [
      '## LINK 1: NARROWED TO: our Lord sprang out of Juda by promise',
      '## LINK 2: NARROWED TO: our Lord sprang out of Juda from David',
    ].join('\n'),
    DR4: '## C2: NARROWED TO: our Lord sprang out of',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(multi5, 'CHALLENGER')].sort(), ['C5']);

  // Exact 3-word match alongside a longer containment match -> exact match counts cleanly
  const exactPlusContain = makeDeclaredChalRounds({
    DR3: [
      '## LINK 1: NARROWED TO: our Lord sprang out of Juda by promise',
      '## LINK 2: NARROWED TO: our Lord sprang',
    ].join('\n'),
    DR4: '## C2: NARROWED TO: our Lord sprang',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(exactPlusContain, 'CHALLENGER')].sort(), ['C5']);

  // Symmetric Defender check: 4-word containment across 2 CR3 blocks does NOT collapse D3 into D1/D2
  const defMulti4 = makeDeclaredChalRounds({
    CR3: [
      '## LINK 1: NARROWED TO: the finding stands before the coming together in Matthew',
      '## LINK 2: NARROWED TO: the finding stands before the coming together in Luke',
    ].join('\n'),
    CR4: '## D3: NARROWED TO: the finding stands before',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(defMulti4, 'DEFENDER')].sort(), ['D1', 'D2', 'D3']);
});

test('Normalization handles leading (kept) / [kept] / (kept as narrowed) and containment requires >= 3 words with whole-word boundaries', () => {
  const roundsKept = makeDeclaredChalRounds({
    DR3: '## LINK 2: NARROWED TO: Romans 1:3-4 sets the flesh clause beside the declaring clause. I drop "only."',
    DR4: '### C2: NARROWED TO (kept as narrowed): Romans 1:3-4 sets the flesh clause beside the declaring clause.',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsKept, 'CHALLENGER')].sort(), ['C5']);

  // Shorter clause with < 3 words must NOT trigger containment match (only exact match allowed for < 3 words)
  const roundsShort = makeDeclaredChalRounds({
    DR3: '## LINK 2: NARROWED TO: our Lord sprang out of Juda',
    DR4: '## C2: NARROWED TO: our Lord',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsShort, 'CHALLENGER')].sort(), ['C2', 'C5']);

  // Exact match with < 3 words still matches
  const roundsShortExact = makeDeclaredChalRounds({
    DR3: '## LINK 2: NARROWED TO: our Lord',
    DR4: '## C2: NARROWED TO: [kept] "our Lord"',
  });
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsShortExact, 'CHALLENGER')].sort(), ['C5']);

  // Tie-break prefers k === n when multiple >= 5-word R3 links match the same Close kept words
  const roundsTie = makeDeclaredChalRounds({
    // Premise 2 -> C5, Premise 3 -> C1
    DR3: [
      '## LINK 2: NARROWED TO: our Lord sprang out of Juda from David',
      '## LINK 3: NARROWED TO: our Lord sprang out of Juda from David',
    ].join('\n'),
    DR4: '## C2: NARROWED TO: our Lord sprang out of Juda',
  });
  // LINK 2 -> C5, LINK 3 -> C1; DR4 C2 (6 words) matches both, prefers k === 2 -> C5 (no phantom C2!)
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(roundsTie, 'CHALLENGER')].sort(), ['C1', 'C5']);
});

test('WALL-20324 B / WALL-20327 C: Challenger LINK head naming "chain C<n>" takes declared link before premise map (twins + 12-11 18:40 shape)', () => {
  // Twin 1 (WITH "chain C4"): Premise 1 maps to C5 in CR3, but DR3 head explicitly names "(premise 1, chain C4)"
  const twinWithChain = makeDeclaredChalRounds({
    DR3: '## LINK 1: NARROWED TO: the verb Paul sets over "the seed of David" is ginomai, not gennao (premise 1, chain C4)',
    DR4: '## C1: NARROWED TO: the verb Paul sets over "the seed of David" is ginomai, not gennao',
  });
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(twinWithChain, 'CHALLENGER')].sort(),
    ['C4'],
    'Twin with "chain C4" must take declared C4 before premise map (not C5, not phantom C1)',
  );

  // Twin 2 (WITHOUT "chain C4"): identical rounds without the "chain C4" phrase fall through to premise map (Premise 1 -> C5)
  const twinWithoutChain = makeDeclaredChalRounds({
    DR3: '## LINK 1: NARROWED TO: the verb Paul sets over "the seed of David" is ginomai, not gennao (premise 1)',
    DR4: '## C1: NARROWED TO: the verb Paul sets over "the seed of David" is ginomai, not gennao',
  });
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(twinWithoutChain, 'CHALLENGER')].sort(),
    ['C5'],
    'Twin without "chain C4" must go through premise map (Premise 1 -> C5)',
  );

  // Undeclared "chain C9" must NOT be taken -- falls back cleanly to premise map (Premise 1 -> C5)
  const undeclaredChain = makeDeclaredChalRounds({
    DR3: '## LINK 1: NARROWED TO: the verb Paul sets over "the seed of David" is ginomai, not gennao (premise 1, chain C9)',
  });
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(undeclaredChain, 'CHALLENGER')].sort(),
    ['C5'],
    'Undeclared "chain C9" must fall through to premise map',
  );

  // Range "chain C1 to C5" must NOT falsely match C1 -- falls through to premise map (Premise 1 -> C5)
  const rangeMention = makeDeclaredChalRounds({
    DR3: '## LINK 1: NARROWED TO: my chain C1 to C5 keeps the seed step without that gloss',
  });
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(rangeMention, 'CHALLENGER')].sort(),
    ['C5'],
    'Range "chain C1 to C5" must not hijack Premise 1 -> C5',
  );

  // Exact 12-11 18:40 (ODV1-mxjnh2sx-si1bq4m4) 6-head shape: heads 1,2,6 -> C4; 3 -> C3; 4 -> C2; 5 -> C1; C5 keystone untouched
  const dec11Shape = makeDeclaredChalRounds({
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C5: "p1"',
      '2. LINK C5: "p2"',
      '3. LINK C5: "p3"',
      '4. LINK C2: "p4"',
      '5. LINK C5: "p5"',
      '6. LINK C5: "p6"',
    ].join('\n'),
    DR3: [
      '## LINK 1: NARROWED TO: the verb Paul sets over "the seed of David" is ginomai, not gennao (premise 1, chain C4)',
      '## LINK 2: NARROWED TO: Scripture has a name-reckoning distinct from the begetting (premise 2, chain C4)',
      '## LINK 3: NARROWED TO: Matthew 1:16 changes the verb at Jesus, and gennao governs Matthew 1:20 (premise 3, chain C3)',
      '## LINK 4: NARROWED TO: Matthew sets the sign on the virgin with child, and Mary states her present knowing of no man (premise 4, chain C2)',
      '## LINK 5: NARROWED TO: Matthew 1:20 and Luke 1:35 state the Holy Ghost as the source answering Mary\'s question (premise 5, chain C1)',
      '## LINK 6: NARROWED TO: the bar of Jeremiah 22:30 lies on the seed of Jechonias, and Matthew 1:12 runs Joseph\'s line through him (premise 6, chain C4)',
    ].join('\n'),
    DR4: [
      '## C1: NARROWED TO: the verb Paul sets over "the seed of David" is ginomai, not gennao',
      '## C2: NARROWED TO: Scripture has a name-reckoning distinct from the begetting',
      '## C3: NARROWED TO: Matthew 1:16 changes the verb at Jesus, and gennao governs Matthew 1:20',
      '## C4: NARROWED TO: Matthew sets the sign on the virgin with child, and Mary states her present knowing of no man',
      '## C5: NARROWED TO: Matthew 1:20 and Luke 1:35 state the Holy Ghost as the source answering Mary\'s question',
      '## C6: NARROWED TO: the bar of Jeremiah 22:30 lies on the seed of Jechonias, and Matthew 1:12 runs Joseph\'s line through him',
    ].join('\n'),
  });
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(dec11Shape, 'CHALLENGER')].sort(),
    ['C1', 'C2', 'C3', 'C4'],
    '12-11 18:40 shape must yield exactly [C1, C2, C3, C4] with C5 untouched and no phantom C6',
  );
});
