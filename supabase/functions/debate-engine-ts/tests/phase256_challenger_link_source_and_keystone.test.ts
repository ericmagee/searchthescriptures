import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyJudgeOversightAnswers,
  applyReconsiderationAndOversight,
  applyTempLayerStatementReply,
  deriveSeatOutcome,
  enforcerItemsWithoutGrade,
  extractCanonicalChecklist,
  extractDeclaredNarrowedLinkIds,
  extractWholeLedgerReconFallback,
  findDr1KeystoneL4Block,
  findLastRoundOfOwnLinks,
  hasDeclaredChallengerChain,
  parseDeclaredChainSection,
  parseJudgeLedgerJson,
  parseJudgeOversightAnswersJson,
  parseSameAsFields,
  parseTempLayerStatementReply,
  resolveValidatedReconAcceptGrade,
  validateJudgeLedger,
  type FourLayers,
  type LedgerLinkEntry,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { resolveLinkIdForQuotedLine } from '../core/bad_testimony_dashboard.ts';
import { buildPressedWitnessLedger } from '../core/panel_artifacts.ts';
import { blocksOfSide, ownLinksNamed } from '../core/side_blocks.ts';
import { linkBlocks } from '../core/recon_shown.ts';

const VALID_LAYERS: FourLayers = {
  l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
  l2: 'sperma (G4690): seed; sarx (G4561): flesh',
  l3: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
  links: {
    l1: 'Romans 1:3 states bodily seed of David.',
    l2: 'sperma and sarx carry bodily descent.',
    l3: 'Acts 2:30 ties Christ to David loins according to flesh.',
  },
  l4: 'Inference rests on Romans 1:3 and Acts 2:30 without an unstated step.',
};

test('CLSK-1: Kimi WALL-20001 B "## Declared challenge chain" + "1. [L4] ..." parses symmetrically on both sides', () => {
  const kimiRounds: Record<string, string> = {
    CR1: [
      '## Declared defense chain',
      '1. [L4] Davidic seed is bodily descent.',
      '2. [L4] Joseph is of the house of David.',
      '3. [L4] Christ is David seed through Joseph.',
    ].join('\n'),
    DR1: [
      '## Declared challenge chain',
      '1. [L4] Matthew 1:20 names the Holy Ghost as the begetting origin.',
      '2. [L4] Mary supplied real flesh.',
      '3. [L4] No man begot Christ.',
    ].join('\n'),
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C3: "No man begot Christ."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma: seed [L3] Acts 2:30 -- MEANS: "bodily seed of David"',
    ].join('\n'),
    DR3: '',
  };

  assert.equal(hasDeclaredChallengerChain(kimiRounds), true);
  const parsedChal = parseDeclaredChainSection(kimiRounds.DR1, 'C', 'CHALLENGER');
  assert.deepEqual(
    parsedChal.links.map(l => l.id),
    ['C1', 'C2', 'C3'],
  );

  const cl = extractCanonicalChecklist(kimiRounds);
  assert.deepEqual(
    cl.defender_links.map(l => [l.id, l.is_keystone]),
    [
      ['D1', false],
      ['D2', false],
      ['D3', true],
    ],
  );
  assert.deepEqual(
    cl.challenger_links.map(l => [l.id, l.is_keystone]),
    [
      ['C1', false],
      ['C2', false],
      ['C3', true],
    ],
  );
  assert.equal(cl.challenger_links.some(l => l.id === 'CK'), false, 'No separate duplicate CK when C3 is keystone');
  assert.equal(cl.collisions.length, 1);
  assert.equal(cl.collisions[0].chal_link, 'C3');

  // Verify buildPressedWitnessLedger carries link_raw and formats (LINK C3)
  const pwl = buildPressedWitnessLedger(kimiRounds);
  assert.equal(pwl.entries[0].link, 3);
  assert.equal(pwl.entries[0].link_raw, 'C3');
  assert.ok(pwl.text.includes('(LINK C3)'));
});

test('CLSK-2: Real stored topologies (Run 84 double LINK C5, my2hfldr LINK 6, Run 82 trailing Conclusion -> CK)', () => {
  // (a) Run 84 / Run 83: DR1 declares C1..C5 (no trailing conclusion), CR3 premises 1 & 2 both aim at LINK C5 -> keystone C5 counted ONCE
  const run84Like: Record<string, string> = {
    CR1: [
      '### DECLARED CHAIN',
      '1. D1: Seed is bodily.',
      '2. D2: Joseph was father.',
    ].join('\n'),
    DR1: [
      '## MY CHAIN',
      '1. C1: Matthew 1:20 names Holy Ghost.',
      '2. C2: Luke 1:35 names Spirit.',
      '3. C3: Mary is mother.',
      '4. C4: Joseph did not know her.',
      '5. C5: His flesh came through Mary, and no man begot him.',
    ].join('\n'),
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C5: "His flesh came through Mary, and no man begot him."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma [L3] Acts 2:30 -- MEANS: "bodily seed"',
      '2. LINK C5: "His flesh came through Mary, and no man begot him."',
      'PRESSED WITH:',
      '- Acts 2:30 "of the fruit of his loins, according to the flesh" [L2] osphys [L3] 2 Samuel 7:12 -- MEANS: "fruit of loins"',
    ].join('\n'),
    DR3: '',
  };
  const cl84 = extractCanonicalChecklist(run84Like);
  assert.deepEqual(
    cl84.challenger_links.map(l => [l.id, l.is_keystone]),
    [
      ['C1', false],
      ['C2', false],
      ['C3', false],
      ['C4', false],
      ['C5', true],
    ],
  );
  const chalCols84 = cl84.collisions.filter(c => c.target_side === 'CHALLENGER');
  assert.equal(chalCols84.length, 2);
  assert.equal(chalCols84[0].chal_link, 'C5');
  assert.equal(chalCols84[1].chal_link, 'C5');

  // If BOTH premises break C5, deriveSeatOutcome counts keystone break ONCE (WALL-19081 Point 2)
  const doubleBreakLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C5', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: null, chal_link: 'C5', verse: 'Romans 1:3', grade: 'CHALLENGER_LINK_BROKEN' },
      { id: 'P2', def_link: null, chal_link: 'C5', verse: 'Acts 2:30', grade: 'CHALLENGER_LINK_BROKEN' },
    ],
  };
  const dDouble = deriveSeatOutcome(doubleBreakLedger);
  assert.equal(dDouble.chal_breakdown.breaks, 1, 'Two collisions breaking keystone C5 must count 1 failed link');
  assert.equal(dDouble.chal_keystone, 'BROKEN');
  assert.equal(dDouble.result_word, 'DEFENDER WINS');

  // (b) my2hfldr: LINK 6 -> keystone C6
  const my2hfldrLike: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: '### DECLARED CHAIN\n1. C1: a\n2. C2: b\n3. C3: c\n4. C4: d\n5. C5: e\n6. C6: No man begot him.',
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '5. LINK 6: "No man begot him."',
      'PRESSED WITH:',
      '- Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" [L2] anatello [L3] Numbers 1:2 -- MEANS: "tribe descent"',
    ].join('\n'),
    DR3: '',
  };
  const clHf = extractCanonicalChecklist(my2hfldrLike);
  assert.equal(clHf.challenger_links.find(l => l.is_keystone)?.id, 'C6');
  assert.equal(clHf.collisions.find(c => c.target_side === 'CHALLENGER')?.chal_link, 'C6');

  // (c) Run 82 (my3dwmzj): C1..C5 + trailing **Conclusion [L4]:** -> CK is keystone, and LINK CK: quoting CK targets CK!
  const run82Like: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Matthew 1:20 names Holy Ghost.',
      '2. C2: Luke 1:35 names Spirit.',
      '3. C3: Mary is mother.',
      '4. C4: Joseph did not know her.',
      '5. C5: Scripture names no human father.',
      '**Conclusion [L4]:** Christ was conceived of the Holy Ghost without any human biological father.',
    ].join('\n'),
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK CK: "Christ was conceived of the Holy Ghost without any human biological father."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma [L3] Acts 2:30 -- MEANS: "bodily seed"',
    ].join('\n'),
    DR3: '',
  };
  const cl82 = extractCanonicalChecklist(run82Like);
  assert.deepEqual(
    cl82.challenger_links.map(l => [l.id, l.is_keystone]),
    [
      ['C1', false],
      ['C2', false],
      ['C3', false],
      ['C4', false],
      ['C5', false],
      ['CK', true],
    ],
  );
  assert.equal(cl82.collisions.find(c => c.target_side === 'CHALLENGER')?.chal_link, 'CK');
});

test('CLSK-3: Case B (no [DR1] declared chain) promotes answering DR3 link to keystone and drops separate CK when LINK CK aims at it (WALL-19081 Points 1-2)', () => {
  const noDr1Chain: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: [
      '## POINT 1',
      '[L1] Matthew 1:20',
      '[L2] gennao: to beget',
      '[L3] Luke 1:35',
      '[L4] Conclusion: No human father begot Christ in the flesh.',
    ].join('\n'),
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK CK: "No human father begot Christ in the flesh."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma [L3] Acts 2:30 -- MEANS: "bodily seed"',
    ].join('\n'),
    DR3: [
      '### LINK 1 [premise 1]: SUPPORTED',
      '[L4] No human father begot Christ in the flesh.',
    ].join('\n'),
  };
  assert.equal(hasDeclaredChallengerChain(noDr1Chain), false);
  const cl = extractCanonicalChecklist(noDr1Chain);
  assert.deepEqual(
    cl.challenger_links.map(l => [l.id, l.is_keystone]),
    [['C1', true]],
  );
  assert.equal(cl.challenger_links.some(l => l.id === 'CK'), false, 'Separate duplicate CK dropped per WALL-19081 Point 2');
  assert.equal(cl.collisions.find(c => c.target_side === 'CHALLENGER')?.chal_link, 'C1');
});

test('CLSK-4: Legacy "CK allows only STANDS or CONCEDED" restriction removed across all code sites (WALL-19070 A/B)', () => {
  // 1. enforcerItemsWithoutGrade accepts UNFOOTED_L4 and NARROWED_SPARED on CK
  assert.deepEqual(enforcerItemsWithoutGrade([{ id: 'CK', kind: 'link', grade: 'UNFOOTED_L4' }]), []);
  assert.deepEqual(enforcerItemsWithoutGrade([{ id: 'CK', kind: 'link', grade: 'NARROWED_SPARED' }]), []);
  const badCk = enforcerItemsWithoutGrade([{ id: 'CK', kind: 'link', grade: 'BOGUS' }]);
  assert.equal(badCk.length, 1);
  assert.ok(badCk[0].line.includes('UNFOOTED_L4'), 'Unrecognized grade line for CK must list all 4 link grades');

  // 2. resolveValidatedReconAcceptGrade accepts UNFOOTED_L4 on CK
  const acc = resolveValidatedReconAcceptGrade(
    { item_id: 'CK', action: 'ACCEPT', new_grade: 'UNFOOTED_L4', layers: VALID_LAYERS, reason: 'Unfooted CK.' },
    { id: 'CK', kind: 'link', grade: 'UNFOOTED_L4', layers: VALID_LAYERS, reason: 'Unfooted CK.' },
  );
  assert.equal(acc, 'UNFOOTED_L4');

  // 3. applyJudgeOversightAnswers accepts CORRECTED -> UNFOOTED_L4 on CK (no INVALID KEYSTONE GRADE)
  const baseLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
    ],
    answer_checks: [],
    collisions: [],
  };
  const ovRes = applyJudgeOversightAnswers(
    baseLedger,
    [{ item_id: 'CK', kind: 'link', current_grade: 'STANDS', oversight_grade: 'UNFOOTED_L4', reason: 'Unfooted', layers: VALID_LAYERS }],
    [{ item_id: 'CK', answer: 'CORRECTED', grade: 'UNFOOTED_L4', words: 'Unfooted CK.', layers: VALID_LAYERS }],
  );
  assert.equal(ovRes.form_invalid_items.length, 0);
  assert.equal(ovRes.ledger.links.find(l => l.id === 'CK')?.status, 'UNFOOTED_L4');
});

test('CLSK-5: Separate CK UNFOOTED_L4 stray-sentence guard, same_as validation, and strict dedup rules (WALL-19070 B 1-2, 19081 Point 3)', () => {
  // (a) Stray-sentence guard: DR1 has NO [L4] block stating CK -> validateJudgeLedger refuses UNFOOTED_L4
  const strayRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: '## INTRO\nHere is some prose.\nTherefore no human father begot Christ in the flesh.',
    DR3: '### LINK 1: SUPPORTED\n[L4] Mary was mother.',
  };
  assert.equal(findDr1KeystoneL4Block(strayRounds.DR1, 'Therefore no human father begot Christ in the flesh.'), null);
  const strayVal = validateJudgeLedger(
    {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
        { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: VALID_LAYERS },
        {
          id: 'CK',
          side: 'CHALLENGER',
          status: 'UNFOOTED_L4',
          is_keystone: true,
          same_as: 'NONE',
          reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
          layers: VALID_LAYERS,
        },
      ],
      answer_checks: [],
      collisions: [],
    },
    strayRounds,
  );
  assert.ok(strayVal.defects.some(d => d.item_id === 'CK' && /stray last sentence/i.test(d.reason)));

  // (b) Valid [DR1] [L4] block stating CK: recon_shown.linkBlocks returns that [DR1] block, and missing same_as triggers 1 return
  const l4Rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: [
      '## CONCLUSION BLOCK',
      '[L1] Matthew 1:20',
      '[L2] gennao: to beget',
      '[L3] Luke 1:35',
      '[L4] No human father begot Christ in the flesh.',
    ].join('\n'),
    DR3: '### LINK 1: SUPPORTED\n[L4] No human father begot Christ in the flesh.',
  };
  const l4Cl = extractCanonicalChecklist(l4Rounds);
  const ckBlocks = linkBlocks(l4Rounds, l4Cl, 'CK');
  assert.equal(ckBlocks.length, 1);
  assert.equal(ckBlocks[0].round, 'DR1');
  assert.ok(ckBlocks[0].text.includes('[L4] No human father begot Christ in the flesh.'));

  // Missing same_as -> defect for 1 return
  const missingSameAsVal = validateJudgeLedger(
    {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
        { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: VALID_LAYERS },
        {
          id: 'CK',
          side: 'CHALLENGER',
          status: 'UNFOOTED_L4',
          is_keystone: true,
          reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
          layers: VALID_LAYERS,
        },
      ],
      answer_checks: [],
      collisions: [],
    },
    l4Rounds,
    undefined,
    l4Cl,
  );
  assert.ok(missingSameAsVal.defects.some(d => d.item_id === 'CK' && /same_as/i.test(d.reason)));

  // Valid same_as = "C1" with both lines quoted -> passes!
  const parsedWithSameAs = parseJudgeLedgerJson(
    JSON.stringify({
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
        {
          id: 'C1',
          side: 'CHALLENGER',
          status: 'UNFOOTED_L4',
          reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
          layers: VALID_LAYERS,
        },
        {
          id: 'CK',
          side: 'CHALLENGER',
          status: 'UNFOOTED_L4',
          is_keystone: true,
          reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
          same_as: {
            link: 'C1',
            ck_line: 'No human father begot Christ in the flesh.',
            link_line: 'No human father begot Christ in the flesh.',
          },
          layers: VALID_LAYERS,
        },
      ],
      answer_checks: [],
      collisions: [],
    }),
    l4Cl,
  );
  assert.ok(parsedWithSameAs);
  const validSameAsVal = validateJudgeLedger(parsedWithSameAs!, l4Rounds, undefined, l4Cl);
  assert.equal(validSameAsVal.defects.filter(d => d.item_id === 'CK').length, 0);

  // (c) deriveSeatOutcome dedup: same_as naming failed C1 counts ONE failed link (not 2!)
  const dedupSameAs = deriveSeatOutcome(parsedWithSameAs!);
  assert.equal(dedupSameAs.chal_breakdown.unfooted, 1, 'same_as dedup must count shared C1+CK fault ONCE');
  assert.equal(dedupSameAs.chal_breakdown.total, 1);

  // (d) deriveSeatOutcome dedup: BOTH CK and C1 UNFOOTED_L4 with same normalized L1 & L2 (even with same_as="NONE") -> counted ONCE
  const dedupBothUnfooted = deriveSeatOutcome({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'UNFOOTED_L4', layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'UNFOOTED_L4', is_keystone: true, same_as: 'NONE', layers: VALID_LAYERS },
    ],
    answer_checks: [],
    collisions: [],
  });
  assert.equal(dedupBothUnfooted.chal_breakdown.unfooted, 1, 'Both UNFOOTED_L4 with identical L1+L2 must count ONCE');
  assert.equal(dedupBothUnfooted.chal_breakdown.total, 1);

  // (e) STRICT WALL-19081 Point 3 limit: C1 broken in collision (NOT UNFOOTED_L4) + CK UNFOOTED_L4 with same L1+L2 and same_as="NONE" -> counts 2!
  const noHideCollisionBreak = deriveSeatOutcome({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'UNFOOTED_L4', is_keystone: true, same_as: 'NONE', layers: VALID_LAYERS },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'CHALLENGER_LINK_BROKEN' },
    ],
  });
  assert.equal(noHideCollisionBreak.chal_breakdown.breaks, 1);
  assert.equal(noHideCollisionBreak.chal_breakdown.unfooted, 1, 'Collision break on C1 must NEVER hide distinct UNFOOTED_L4 fault on CK');
  assert.equal(noHideCollisionBreak.chal_breakdown.total, 2);
});

test('CLSK-6: WALL-20101 B Challenger link-numbering readers carry DR3 LINK <n> through CR3 premise to declared C<k>, keep explicit C<k> direct, and leave bare DR2 LINK <n> unmapped', () => {
  const rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: '## Declared challenge chain\n1. C1: First step.\n2. C2: Second step.\n3. C3: Keystone step.',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C1: "First step."',
      'PRESSED WITH:',
      '- Matthew 1:20 "that which is conceived in her is of the Holy Ghost" [L2] gennao [L3] Luke 1:35 -- MEANS: "origin"',
      '2. LINK C2: "Second step."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh" [L2] sperma [L3] Acts 2:30 -- MEANS: "seed"',
    ].join('\n'),
    DR2: '### C2: NARROWED TO: Narrowed second step.\n[L1] Matthew 1:20\n[L4] Narrowed C2 claim.',
    DR3: [
      '### LINK 3 [premise 1]: SUPPORTED',
      '[L1] Luke 1:35',
      '[L4] Answers CR3 Premise 1 on C1.',
      '',
      '### LINK 2: SUPPORTED',
      '[L1] Romans 1:3',
      '[L4] Answers CR3 Premise 2 on C2.',
    ].join('\n'),
    DR4: 'C3 stands.',
  };

  // Explicit C2 NARROWED TO in DR2 is captured; bare DR2 LINK <n> is NOT mapped to C<n>
  const narrowed = extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER');
  assert.equal(narrowed.has('C2'), true, 'DR2 explicit C2 NARROWED TO must be captured');

  // WALL-20101 B: DR3 LINK 3 [premise 1] carries through CR3 Premise 1 -> C1 (NOT C3!),
  // DR3 LINK 2 carries through CR3 Premise 2 -> C2, and DR4 explicit C3 -> C3.
  const lastRounds = findLastRoundOfOwnLinks(rounds, 'CHALLENGER');
  assert.equal(lastRounds.get('C1'), 3);
  assert.equal(lastRounds.get('C2'), 3);
  assert.equal(lastRounds.get('C3'), 4);

  // side_blocks: DR3 LINK 3 [premise 1] maps via premiseToLink -> C1; explicit C2 in DR2 maps to C2
  const premMap = new Map<number, string>([[1, 'C1'], [2, 'C2']]);
  assert.deepEqual(ownLinksNamed('### LINK 3 [premise 1]', 'CHALLENGER', 'DR3', true, true, premMap), ['C1']);
  assert.deepEqual(ownLinksNamed('### LINK 2', 'CHALLENGER', 'DR2', true, true, premMap), []);
  const blks = blocksOfSide(rounds, 'CHALLENGER');
  assert.ok(blks.some(b => b.round === 'DR2' && b.links.has('C2')));
  assert.ok(blks.some(b => b.round === 'DR3' && b.links.has('C1')));
  assert.ok(blks.some(b => b.round === 'DR3' && b.links.has('C2')));
});

test('CLSK-7: Grade #7209/#7212 regressions (same_as recon+oversight plumbing, bare C<n>/D<n> headers, Case A mis-aimed CK fail-closed, Case B single keystone)', () => {
  // 1. Defect #1: same_as commits cleanly through Reconsideration (direct reply + whole-ledger fallback) AND Oversight Answers, and clears when changing away from UNFOOTED_L4
  const l4Rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: [
      '## CONCLUSION BLOCK',
      '[L1] Matthew 1:20',
      '[L2] gennao: to beget',
      '[L3] Luke 1:35',
      '[L4] No human father begot Christ in the flesh.',
    ].join('\n'),
    DR3: '### LINK 1: SUPPORTED\n[L4] No human father begot Christ in the flesh.',
  };
  const l4Cl = extractCanonicalChecklist(l4Rounds);
  const startLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'UNFOOTED_L4', reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].', layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
    ],
    answer_checks: [],
    collisions: [],
  };

  // (a) Direct Reconsideration ACCEPT reply with parseSameAsFields (as wired in stages_panel.ts toReply)
  const rawReconObj = {
    item_id: 'CK',
    action: 'ACCEPT',
    new_grade: 'UNFOOTED_L4',
    same_as: {
      link: 'C1',
      ck_line: 'No human father begot Christ in the flesh.',
      link_line: 'No human father begot Christ in the flesh.',
    },
    reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
    layers: VALID_LAYERS,
  };
  const reconRes = applyReconsiderationAndOversight(
    startLedger,
    'judge_1',
    {
      items: [{ id: 'CK', kind: 'link', grade: 'UNFOOTED_L4', reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].', layers: VALID_LAYERS }],
    },
    [
      {
        item_id: 'CK',
        action: 'ACCEPT',
        new_grade: 'UNFOOTED_L4',
        ...parseSameAsFields(rawReconObj),
        reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
        layers: VALID_LAYERS,
      },
    ],
    [],
    undefined,
    { rounds: l4Rounds, checklist: l4Cl },
  );
  assert.equal(reconRes.refused, 0, 'Recon ACCEPT CK -> UNFOOTED_L4 with same_as must pass validateJudgeLedger');
  assert.equal(reconRes.applied, 1);
  const ckRecon = reconRes.ledger.links.find(l => l.id === 'CK');
  assert.equal(ckRecon?.status, 'UNFOOTED_L4');
  assert.equal(ckRecon?.same_as, 'C1');
  assert.equal(ckRecon?.same_as_ck_quote, 'No human father begot Christ in the flesh.');
  assert.equal(ckRecon?.same_as_link_quote, 'No human father begot Christ in the flesh.');

  // (b) Whole-ledger fallback carries same_as fields too
  const wholeFallbackReplies = extractWholeLedgerReconFallback(
    {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
        { id: 'C1', side: 'CHALLENGER', status: 'UNFOOTED_L4', reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].', layers: VALID_LAYERS },
        {
          id: 'CK',
          side: 'CHALLENGER',
          status: 'UNFOOTED_L4',
          is_keystone: true,
          same_as: 'NONE',
          reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
          layers: VALID_LAYERS,
        },
      ],
      answer_checks: [],
      collisions: [],
    },
    [{ item_id: 'CK', kind: 'link', judge_grade: 'STANDS', enforcer_grade: 'UNFOOTED_L4', enforcer_reason: 'Unfooted.' }],
    l4Cl,
  );
  assert.equal(wholeFallbackReplies.length, 1);
  assert.equal(wholeFallbackReplies[0].same_as, 'NONE');

  // (c) Oversight Answers JSON + applyJudgeOversightAnswers carries same_as AND clears stale same_as when changing back to STANDS
  const parsedOv = parseJudgeOversightAnswersJson(
    JSON.stringify({
      oversight_answers: [
        {
          item_id: 'CK',
          answer: 'CORRECTED',
          grade: 'UNFOOTED_L4',
          same_as: {
            link: 'C1',
            ck_line: 'No human father begot Christ in the flesh.',
            link_line: 'No human father begot Christ in the flesh.',
          },
          words: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
          layers: VALID_LAYERS,
        },
      ],
    }),
  );
  assert.ok(parsedOv && parsedOv.length === 1);
  assert.equal(parsedOv![0].same_as, 'C1');
  const ovApplied = applyJudgeOversightAnswers(
    startLedger,
    [{ item_id: 'CK', kind: 'link', current_grade: 'STANDS', oversight_grade: 'UNFOOTED_L4', reason: 'Unfooted', layers: VALID_LAYERS }],
    parsedOv!,
  );
  assert.equal(ovApplied.form_invalid_items.length, 0);
  const ckOv = ovApplied.ledger.links.find(l => l.id === 'CK');
  assert.equal(ckOv?.status, 'UNFOOTED_L4');
  assert.equal(ckOv?.same_as, 'C1');
  assert.equal(validateJudgeLedger(ovApplied.ledger, l4Rounds, undefined, l4Cl).defects.filter(d => d.item_id === 'CK').length, 0);

  // Changing CK back from UNFOOTED_L4 -> STANDS must clear stale same_as* fields
  const ovRevert = applyJudgeOversightAnswers(
    ovApplied.ledger,
    [{ item_id: 'CK', kind: 'link', current_grade: 'UNFOOTED_L4', oversight_grade: 'STANDS', reason: 'Footed', layers: VALID_LAYERS }],
    [{ item_id: 'CK', answer: 'CORRECTED', grade: 'STANDS', words: 'Footed in [L1]-[L3].', layers: VALID_LAYERS }],
  );
  const ckReverted = ovRevert.ledger.links.find(l => l.id === 'CK');
  assert.equal(ckReverted?.status, 'STANDS');
  assert.equal(ckReverted?.same_as, undefined);
  assert.equal(ckReverted?.same_as_ck_quote, undefined);
  assert.equal(ckReverted?.same_as_link_quote, undefined);

  // 2. Defect #2: Run 82 bare leading C<n>'s (and Defender D<n>'s) without word "LINK" resolve exact targets with 0 dropped collisions
  const bareHeaderRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: First.\n2. D2: Second.\n3. D3: Third.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: First step.',
      '2. C2: Second step.',
      '3. C3: Third step.',
      '4. C4: Fourth step.',
      '5. C5: Fifth step.',
      '**Conclusion [L4]:** Christ was conceived of the Holy Ghost without any human father.',
    ].join('\n'),
    DR2: [
      "DEFENDER'S UNSUPPORTED-L4 PREMISES:",
      "1. D3's claim: \"Third.\"",
      'PRESSED WITH:',
      '- Matthew 1:20 "that which is conceived in her is of the Holy Ghost." [L2] gennao [L3] Luke 1:35 -- MEANS: "Holy Ghost conception"',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK CK: "Christ was conceived of the Holy Ghost without any human father."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma [L3] Acts 2:30 -- MEANS: "bodily seed"',
      "2. C5's claim: \"Fifth step.\"",
      'PRESSED WITH:',
      '- Acts 2:30 "of the fruit of his loins, according to the flesh" [L2] osphys [L3] 2 Samuel 7:12 -- MEANS: "fruit of loins"',
      "3. C2's claim: \"Second step.\"",
      'PRESSED WITH:',
      '- Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" [L2] anatello [L3] Numbers 1:2 -- MEANS: "tribe descent"',
      "4. C1's claim: \"First step.\"",
      'PRESSED WITH:',
      '- 2 Samuel 7:12 "which shall proceed out of thy bowels" [L2] zera [L3] Psalm 132:11 -- MEANS: "seed from bowels"',
      "5. C3's claim: \"Third step.\"",
      'PRESSED WITH:',
      '- Psalm 132:11 "Of the fruit of thy body will I set upon thy throne." [L2] peri [L3] Acts 2:30 -- MEANS: "fruit of body"',
      "6. C4's claim: \"Fourth step.\"",
      'PRESSED WITH:',
      '- Galatians 3:16 "and to thy seed, which is Christ." [L2] sperma [L3] Romans 1:3 -- MEANS: "singular seed"',
    ].join('\n'),
    DR3: '',
  };
  const clBare = extractCanonicalChecklist(bareHeaderRounds);
  assert.equal(clBare.skipped_unlinked?.length ?? 0, 0, 'All bare D<n>/C<n> premises must resolve with 0 skipped');
  assert.equal(clBare.collisions.find(c => c.target_side === 'DEFENDER')?.def_link, 'D3');
  assert.deepEqual(
    clBare.collisions.filter(c => c.target_side === 'CHALLENGER').map(c => [c.premise, c.chal_link]),
    [
      [1, 'CK'],
      [2, 'C5'],
      [3, 'C2'],
      [4, 'C1'],
      [5, 'C3'],
      [6, 'C4'],
    ],
  );

  // 3. Defect #3: Case A mis-aimed LINK CK: whose header quotes an unrelated line fails closed into skipped_unlinked (never falls back to C<premise>)
  const misAimedCkRounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: [
      '### DECLARED CHAIN',
      '1. C1: Matthew 1:20 names Holy Ghost.',
      '2. C2: Mary supplied real flesh.',
      '3. C3: No human biological father begot Christ.',
    ].join('\n'),
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK CK: "Unrelated quoted claim about taxation in Rome under Caesar Augustus."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma [L3] Acts 2:30 -- MEANS: "bodily seed"',
    ].join('\n'),
    DR3: '',
  };
  const clMis = extractCanonicalChecklist(misAimedCkRounds);
  assert.equal(clMis.collisions.filter(c => c.target_side === 'CHALLENGER').length, 0, 'Mis-aimed LINK CK must not fall back to C1');
  assert.ok((clMis.skipped_unlinked || []).some(s => /CR3 premise 1/.test(s)), 'Mis-aimed LINK CK must record skipped_unlinked');

  // 4. Defect #5: Case B (no [DR1] declared chain) with TWO LINK CK premises promotes ONLY C1 as keystone and routes both premises to C1
  const caseBDoubleCk: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: [
      '## POINT 1',
      '[L1] Matthew 1:20',
      '[L2] gennao: to beget',
      '[L3] Luke 1:35',
      '[L4] Conclusion: No human father begot Christ in the flesh.',
    ].join('\n'),
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK CK: "No human father begot Christ in the flesh."',
      'PRESSED WITH:',
      '- Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma [L3] Acts 2:30 -- MEANS: "bodily seed"',
      '2. LINK CK: "No human father begot Christ in the flesh."',
      'PRESSED WITH:',
      '- Acts 2:30 "of the fruit of his loins, according to the flesh" [L2] osphys [L3] 2 Samuel 7:12 -- MEANS: "fruit of loins"',
    ].join('\n'),
    DR3: [
      '### LINK 1 [premise 1]: SUPPORTED',
      '[L4] No human father begot Christ in the flesh.',
      '### LINK 2 [premise 2]: SUPPORTED',
      '[L4] Supporting secondary point.',
    ].join('\n'),
  };
  const clCaseB2 = extractCanonicalChecklist(caseBDoubleCk);
  const keystonesB2 = clCaseB2.challenger_links.filter(l => l.is_keystone);
  assert.equal(keystonesB2.length, 1, 'Case B multi-LINK CK must leave Challenger with exactly ONE keystone');
  assert.equal(keystonesB2[0].id, 'C1');
  assert.equal(clCaseB2.challenger_links.some(l => l.id === 'CK'), false);
  assert.deepEqual(
    clCaseB2.collisions.filter(c => c.target_side === 'CHALLENGER').map(c => [c.premise, c.chal_link]),
    [
      [1, 'C1'],
      [2, 'C1'],
    ],
  );
});

test('CLSK-8: Grade #7231/#7232 + WALL-20101 B regressions (bad_testimony_dashboard Case A Kimi chain + DR3 premise carry-through + coupled_links same_as)', () => {
  // 1. bad_testimony_dashboard recognizes Kimi "## Declared challenge chain", keeps DR1 C2 bound to C2,
  //    and per WALL-20101 B carries DR3 LINK 3 [premise 1] through CR3 Premise 1 to its declared target C1!
  const kimiWithDr3: Record<string, string> = {
    CR1: '## Declared defense chain\n1. D1: Seed is bodily.',
    DR1: [
      '## Declared challenge chain',
      '1. [L4] Matthew 1:20 names the Holy Ghost as the begetting origin.',
      '2. [L4] Mary supplied real flesh through her own line.',
      '3. [L4] No man begot Christ.',
    ].join('\n'),
    DR2: '',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C1: "Matthew 1:20 names the Holy Ghost as the begetting origin."',
      'PRESSED WITH:',
      '- Matthew 1:20 "that which is conceived in her is of the Holy Ghost" [L2] gennao [L3] Luke 1:35 -- MEANS: "origin"',
    ].join('\n'),
    DR3: '## LINK 3 [premise 1]: SUPPORTED\n[L4] Matthew 1:20 answers CR3 Premise 1 on C1.',
  };
  const clKimi = extractCanonicalChecklist(kimiWithDr3);
  const bC2 = resolveLinkIdForQuotedLine(
    'CHALLENGER',
    'DR1',
    'Mary supplied real flesh through her own line.',
    kimiWithDr3,
    clKimi,
  );
  assert.equal(bC2.link_id, 'C2', 'Kimi DR1 C2 must bind to C2 and not be wiped to null by DR3');
  const bDr3 = resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', 'Matthew 1:20 answers CR3 Premise 1 on C1.', kimiWithDr3, clKimi);
  assert.equal(bDr3.link_id, 'C1', 'WALL-20101 B: DR3 LINK 3 [premise 1] must carry through CR3 Premise 1 to target C1');

  // 2. Defect #2: parseTempLayerStatementReply + applyTempLayerStatementReply preserves same_as* on coupled_links CK -> UNFOOTED_L4
  const l4Rounds: Record<string, string> = {
    CR1: '### DECLARED CHAIN\n1. D1: Seed is bodily.',
    DR1: [
      '### DECLARED CHAIN',
      '1. No human father begot Christ in the flesh.',
      'Conclusion: Therefore no human father begot Christ in the flesh.',
      '',
      '### CONCLUSION',
      '[L1] Matthew 1:20',
      '[L2] gennao: to beget',
      '[L3] Luke 1:35',
      '[L4] Therefore no human father begot Christ in the flesh.',
    ].join('\n'),
    CR2: '### PRESSED VERSES ON CHALLENGER\n1. Matthew 1:20 (aimed at LINK CK)',
    DR2: '### ANSWERS TO PRESSED VERSES\n#### Matthew 1:20\nThe angel says it is of the Holy Ghost.',
  };
  const l4Cl = extractCanonicalChecklist(l4Rounds);
  assert.ok(l4Cl.challenger_links.some(l => l.id === 'C1') && l4Cl.challenger_links.some(l => l.id === 'CK' && l.is_keystone));
  l4Cl.pressed_verses.push({
    id: 'A1',
    side: 'CHALLENGER',
    verse: 'Matthew 1:20',
    target_link: 'CK',
    answered: true,
    answer_round: 'DR2',
  });
  const tempReplyJson = JSON.stringify({
    statements: [
      {
        id: 'A1',
        grade: 'MISSES',
        quoted_answer: 'The angel says it is of the Holy Ghost.',
        layers: VALID_LAYERS,
        links: VALID_LAYERS.links,
        reason: 'The laid answer misses the explicit clause in Matthew 1:20.',
      },
    ],
    coupled_changes: {
      links: [
        {
          id: 'CK',
          status: 'UNFOOTED_L4',
          same_as: {
            link: 'C1',
            ck_line: 'Therefore no human father begot Christ in the flesh.',
            link_line: 'No human father begot Christ in the flesh.',
          },
          reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].',
          layers: VALID_LAYERS,
        },
      ],
    },
  });
  const parsedTemp = parseTempLayerStatementReply(tempReplyJson);
  assert.ok(parsedTemp && parsedTemp.coupled_links.length === 1);
  assert.equal(parsedTemp!.coupled_links[0].same_as, 'C1');
  const baseLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'UNFOOTED_L4', reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. No lower layer supports [L4].', layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
    ],
    answer_checks: [
      { id: 'A1', side: 'CHALLENGER', verse: 'Matthew 1:20', grade: 'MEETS', layers: VALID_LAYERS },
    ],
    collisions: [],
  };
  const appliedTemp = applyTempLayerStatementReply({
    seat: 'Judge_1',
    ledger: baseLedger,
    targets: [
      {
        id: 'A1',
        kind: 'answer_check',
        side: 'CHALLENGER',
        link_label: 'CK',
        verse: 'Matthew 1:20',
        first_grade: 'MEETS',
      },
    ],
    targetVerses: ['Matthew 1:20'],
    rawReply: tempReplyJson,
    rounds: l4Rounds,
    checklist: l4Cl,
  });
  const ckAfter = appliedTemp.ledger.links.find(l => l.id === 'CK');
  assert.equal(ckAfter?.status, 'UNFOOTED_L4');
  assert.equal(ckAfter?.same_as, 'C1');
  assert.equal(ckAfter?.same_as_ck_quote, 'Therefore no human father begot Christ in the flesh.');
  assert.equal(ckAfter?.same_as_link_quote, 'No human father begot Christ in the flesh.');
});
