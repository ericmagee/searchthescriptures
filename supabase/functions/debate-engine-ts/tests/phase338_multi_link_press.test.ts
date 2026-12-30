import assert from 'node:assert/strict';
import test from 'node:test';
import {
  challengerLinksWithMissedPress,
  pressesOnChallengerLinks,
} from '../core/missed_press_challenger.ts';
import {
  defenderLinksWithMissedPress,
  pressesOnDefenderLinks,
} from '../core/missed_press_defender.ts';
import {
  deriveSeatOutcome,
  extractCanonicalChecklist,
  normVerseRef,
  validateJudgeLedger,
  type CanonicalChecklist,
  type JudgeVerdictLedger,
  type LedgerSide,
} from '../core/verdict_ledger.ts';

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(vars)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

const sameVerse = (a: string, b: string): boolean =>
  (normVerseRef(a) || a.trim().toLowerCase()) === (normVerseRef(b) || b.trim().toLowerCase());

const BASE_CHAINS = {
  CR1: [
    'DECLARED CHAIN:',
    'D1: Mary was espoused to Joseph.',
    'D2: Joseph was of the house of David.',
    'D3: The child was conceived of the Holy Ghost.',
    'D4: Joseph named the child Jesus.',
    'D5 (KEYSTONE): Christ had no human biological father.',
  ].join('\n'),
  DR1: [
    'DECLARED CHAIN:',
    'C1: Davidic seed must proceed out of a man\'s body.',
    'C2: Joseph is named as father in the Gospels.',
    'C3: The phrase of the Holy Ghost denotes covenant origin.',
    'C4: Matthew 1:25 bounds abstinence to the pregnancy.',
    'C5 (KEYSTONE): Joseph was Christ\'s biological father.',
  ].join('\n'),
};

const pressLine = (ref: string, words: string, means: string): string =>
  `${ref} "${words}" -- MEANS: ${means} -- [L2] G4690 | [L3] Isaiah 28:10`;

function makeValidLayers(l4: string) {
  return {
    l1: 'Romans 1:3: "made of the seed of David according to the flesh"',
    l2: 'G4690 (sperma, "seed")',
    l3: 'Acts 2:30: "of the fruit of his loins, according to the flesh"',
    l4,
    links: {
      l1: 'Romans 1:3 states the fleshly seed.',
      l2: 'sperma grounds the lexical sense.',
      l3: 'Acts 2:30 confirms the fruit of his loins.',
    },
  };
}

function buildJudgeLedgerForChecklist(
  checklist: CanonicalChecklist,
  overrides: {
    answerGrades?: Record<string, 'MEETS' | 'MISSES'>;
    collisionGrades?: Record<string, 'STANDS' | 'DEFENDER_LINK_BROKEN' | 'CHALLENGER_LINK_BROKEN'>;
    linkStatuses?: Record<string, 'STANDS' | 'BROKEN'>;
    omitCollisionIds?: string[];
  } = {},
): JudgeVerdictLedger {
  const omit = new Set(overrides.omitCollisionIds || []);
  return {
    answer_checks: checklist.pressed_verses.map(v => ({
      id: v.id,
      side: v.side,
      verse: v.verse,
      grade: overrides.answerGrades?.[v.id] ?? 'MEETS',
      quoted_answer: 'Quoted answer from the record.',
      reason: `Grade for ${v.id}.`,
      layers: makeValidLayers(`Answer check ${v.id} assessed.`),
    })),
    collisions: checklist.collisions
      .filter(c => !omit.has(c.id))
      .map(c => ({
        id: c.id,
        target_side: c.target_side,
        def_link: c.def_link,
        chal_link: c.chal_link,
        verse: c.verse,
        grade: overrides.collisionGrades?.[c.id] ?? 'STANDS',
        reason: `Independent collision reason for ${c.id} on ${c.def_link || c.chal_link}.`,
        layers: makeValidLayers(`Collision ${c.id} on ${c.def_link || c.chal_link} assessed.`),
      })),
    links: [
      ...checklist.defender_links.map(l => ({
        id: l.id,
        side: 'DEFENDER' as LedgerSide,
        is_keystone: l.is_keystone,
        status: overrides.linkStatuses?.[l.id] ?? 'STANDS',
        reason: `Link ${l.id} graded.`,
        layers: makeValidLayers(`Link ${l.id} stands on record.`),
      })),
      ...checklist.challenger_links.map(l => ({
        id: l.id,
        side: 'CHALLENGER' as LedgerSide,
        is_keystone: l.is_keystone,
        status: overrides.linkStatuses?.[l.id] ?? 'STANDS',
        reason: `Link ${l.id} graded.`,
        layers: makeValidLayers(`Link ${l.id} stands on record.`),
      })),
    ],
  };
}

test('MLP-1: Multi-link press headers parse and file separate collisions in first-named order for BOTH Defender & Challenger (including Keystones)', () => {
  // 1a) Exact Run 90 CR3 Premise 6 shape: `it props C1 and C5.`
  const run90Rounds = {
    ...BASE_CHAINS,
    DR2: '',
    CR3: [
      '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
      '',
      '1. LINK C3: "The phrase of the Holy Ghost denotes covenant origin."',
      'PRESSED WITH:',
      pressLine('Luke 1:34', 'How shall this be, seeing I know not a man?', 'Mary questions how conception occurs'),
      '',
      '6. The demand of the seed rows for a man\'s body, as applied to this child\'s begetting, floats; it props C1 and C5.',
      '"Davidic seed must proceed out of a man\'s body."',
      'STEP: the seed rows require a man\'s body -- ASSUMES: a man begat the child -- ROWS GIVE: 2 Samuel 7:12',
      'PRESSED WITH:',
      pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'seed proceeds out of bowels'),
      pressLine('Acts 2:30', 'of the fruit of his loins, according to the flesh', 'fruit of loins'),
    ].join('\n'),
  };
  const clRun90 = withEnv({ CHECKS_PER_PRESS_ENABLED: 'true' }, () => extractCanonicalChecklist(run90Rounds));
  // Earlier P1 (C3) and P2 (C1) stay in place; secondary link C5 appends cleanly as P3.
  assert.deepEqual(
    clRun90.collisions.map(c => `${c.id}:${c.chal_link}:P${c.premise}:${c.verses.length}`),
    ['P1:C3:P1:1', 'P2:C1:P6:2', 'P3:C5:P6:2'],
  );
  // Pressed verses from P6 stay bound ONLY to first-named C1 (never duplicated onto C5).
  assert.deepEqual(
    clRun90.pressed_verses.map(v => `${v.id}:${v.verse}:${v.target_link}`),
    ['V1:Luke 1:34:C3', 'V2:2 Samuel 7:12:C1', 'V3:Acts 2:30:C1'],
  );

  // 1b) Defender multi-link header variants (numbered, unnumbered, LINKS, slash, 3-link, DK keystone first/second)
  const defShapes: Array<{ label: string; head: string; wantPrimary: string; wantAll: string[] }> = [
    { label: 'LINK D3, D5:', head: '1. LINK D3, D5: "Conceived of the Holy Ghost."', wantPrimary: 'D3', wantAll: ['D3', 'D5'] },
    { label: 'LINKS 3 AND 5:', head: '1. LINKS 3 AND 5: "Conceived of the Holy Ghost."', wantPrimary: 'D3', wantAll: ['D3', 'D5'] },
    { label: 'unnumbered LINK D3 / D5:', head: 'LINK D3 / D5: "Conceived of the Holy Ghost."', wantPrimary: 'D3', wantAll: ['D3', 'D5'] },
    { label: '1. D3, D4, D5:', head: '1. D3, D4, D5: "Conceived of the Holy Ghost."', wantPrimary: 'D3', wantAll: ['D3', 'D4', 'D5'] },
    { label: '1. LINK D3 and DK:', head: '1. LINK D3 and DK: "Conceived of the Holy Ghost."', wantPrimary: 'D3', wantAll: ['D3', 'D5'] },
    { label: '1. LINK DK, D3:', head: '1. LINK DK, D3: "No human biological father."', wantPrimary: 'D5', wantAll: ['D5', 'D3'] },
  ];

  for (const tc of defShapes) {
    const r = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        tc.head,
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'seed according to flesh'),
      ].join('\n'),
      CR3: '',
    };
    const cl = withEnv({ CHECKS_PER_PRESS_ENABLED: 'true' }, () => extractCanonicalChecklist(r));
    assert.deepEqual(
      cl.collisions.map(c => c.def_link),
      tc.wantAll,
      `Defender ${tc.label} collisions mismatch`,
    );
    assert.equal(cl.pressed_verses.length, 1, `Defender ${tc.label} must emit exactly 1 pressed_verse`);
    assert.equal(cl.pressed_verses[0].target_link, tc.wantPrimary, `Defender ${tc.label} pressed_verse must bind to first-named link`);
  }

  // 1c) Challenger explicit LINK/LINKS multi-link header variants
  const chalRounds = {
    ...BASE_CHAINS,
    DR2: '',
    CR3: [
      '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
      '',
      '1. LINKS 1, 2 AND CK: "Davidic seed and Joseph as father."',
      'PRESSED WITH:',
      pressLine('Matthew 1:20', 'that which is conceived in her is of the Holy Ghost', 'conceived of Holy Ghost'),
    ].join('\n'),
  };
  const clChal = withEnv({ CHECKS_PER_PRESS_ENABLED: 'true' }, () => extractCanonicalChecklist(chalRounds));
  assert.deepEqual(
    clChal.collisions.map(c => c.chal_link),
    ['C1', 'C2', 'C5'],
  );
  assert.equal(clChal.pressed_verses.length, 1);
  assert.equal(clChal.pressed_verses[0].target_link, 'C1');
});

test('MLP-2 (W4 Pin a): Missed verse on a multi-link press fails ONLY the FIRST link named (leaving keystone standing) while 2 separate heads still emit 2 checks', () => {
  const env = {
    CHECKS_PER_PRESS_ENABLED: 'true',
    MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true',
    MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
  };

  withEnv(env, () => {
    // (a) DEFENDER multi-link press `LINK D3, D5:` -> V1 on D3 ONLY; V1=MISSES fails ONLY D3, NOT keystone D5.
    const defRounds = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK D3, D5: "Conceived of the Holy Ghost."',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'seed according to flesh'),
      ].join('\n'),
      CR3: '',
    };
    const defCl = extractCanonicalChecklist(defRounds);
    assert.equal(defCl.pressed_verses.length, 1);
    assert.equal(defCl.pressed_verses[0].target_link, 'D3');
    assert.deepEqual(defCl.collisions.map(c => `${c.id}:${c.def_link}`), ['P1:D3', 'P2:D5']);

    const defLedger = buildJudgeLedgerForChecklist(defCl, { answerGrades: { V1: 'MISSES' } });
    const defMissed = defenderLinksWithMissedPress(
      defLedger.answer_checks,
      pressesOnDefenderLinks(defCl),
      sameVerse,
    );
    assert.deepEqual([...defMissed.keys()], ['D3']);
    assert.equal(defMissed.has('D5'), false, 'Missed press MUST NOT fail secondary keystone D5');
    const defOutcome = deriveSeatOutcome(defLedger, {
      keystone_ids: ['D5', 'C5'],
      defender_presses_on_links: pressesOnDefenderLinks(defCl),
    });
    assert.equal(defOutcome.conceded_links, 1, 'Exactly 1 Defender link (D3) failed via missed press');
    assert.ok(['STANDS', 'HELD'].includes(defOutcome.keystone), `Keystone D5 MUST stay standing on missed press of LINK D3, D5; got ${defOutcome.keystone}`);
    assert.equal(defOutcome.def_chain_failed, false, 'Single non-keystone D3 missed press must NOT fail Defender chain (keystone D5 stands)');
    assert.equal(defOutcome.defense_standing, 'KEYSTONE HELD', 'Only non-keystone D3 failed; keystone D5 still held and Defender wins');
    assert.equal(defOutcome.verdict_tag, 'HELD', 'Defender still wins HELD when only D3 fails on missed press');

    // (b) CHALLENGER multi-link press `it props C1 and C5.` -> V1 on C1 ONLY; V1=MISSES fails ONLY C1, NOT keystone C5.
    const chalRounds = {
      ...BASE_CHAINS,
      DR2: '',
      CR3: [
        '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
        '',
        '6. The demand of the seed rows floats; it props C1 and C5.',
        'PRESSED WITH:',
        pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'seed out of bowels'),
      ].join('\n'),
    };
    const chalCl = extractCanonicalChecklist(chalRounds);
    assert.equal(chalCl.pressed_verses.length, 1);
    assert.equal(chalCl.pressed_verses[0].target_link, 'C1');
    assert.deepEqual(chalCl.collisions.map(c => `${c.id}:${c.chal_link}`), ['P1:C1', 'P2:C5']);

    const chalLedger = buildJudgeLedgerForChecklist(chalCl, { answerGrades: { V1: 'MISSES' } });
    const chalMissed = challengerLinksWithMissedPress(
      chalLedger.answer_checks,
      pressesOnChallengerLinks(chalCl),
      sameVerse,
    );
    assert.deepEqual([...chalMissed.keys()], ['C1']);
    assert.equal(chalMissed.has('C5'), false, 'Missed press MUST NOT fail secondary keystone C5');
    const chalOutcome = deriveSeatOutcome(chalLedger, {
      keystone_ids: ['D5', 'C5'],
      challenger_presses_on_links: pressesOnChallengerLinks(chalCl),
    });
    assert.equal(chalOutcome.challenger_conceded_links, 1, 'Exactly 1 Challenger link (C1) failed via missed press');
    assert.equal(chalOutcome.chal_chain_failed, false, 'Single non-keystone C1 missed press must NOT fail Challenger chain (keystone C5 stands)');
    assert.equal(chalOutcome.challenge_standing, 'ONE LINK FAILED', 'Only non-keystone C1 failed while keystone C5 held');
    assert.equal(chalOutcome.verdict_tag, 'HELD', 'Defender holds when neither chain fails');

    // (c) Control (phase298 intact): TWO SEPARATE heads pressing the SAME verse on D3 and D5 still emit 2 checks!
    const twoHeadsDef = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK D3: "Conceived of the Holy Ghost."',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'first press on D3'),
        '',
        '2. LINK D5: "No human biological father."',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'second press on D5'),
      ].join('\n'),
      CR3: '',
    };
    const clTwoDef = extractCanonicalChecklist(twoHeadsDef);
    assert.deepEqual(
      clTwoDef.pressed_verses.map(v => `${v.id}:${v.verse}:${v.target_link}`),
      ['V1:Romans 1:3:D3', 'V2:Romans 1:3:D5'],
    );
  });
});

test('MLP-3 (W4 Pin b): Each named link has its own independent collision grade & reason (neither STANDS nor BROKEN carries over; omitting P2 fails MISSING_ITEM)', () => {
  const cases: Array<{ side: LedgerSide; link1: string; link2: string; rounds: Record<string, string> }> = [
    {
      side: 'DEFENDER',
      link1: 'D3',
      link2: 'D5',
      rounds: {
        ...BASE_CHAINS,
        DR2: [
          '[DR2] UNSUPPORTED-L4 PREMISES',
          '',
          '1. LINK D3, D5: "Conceived of the Holy Ghost."',
          'PRESSED WITH:',
          pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'seed according to flesh'),
        ].join('\n'),
        CR3: '',
      },
    },
    {
      side: 'CHALLENGER',
      link1: 'C1',
      link2: 'C5',
      rounds: {
        ...BASE_CHAINS,
        DR2: '',
        CR3: [
          '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
          '',
          '6. The demand of the seed rows floats; it props C1 and C5.',
          'PRESSED WITH:',
          pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'seed out of bowels'),
        ].join('\n'),
      },
    },
  ];

  for (const tc of cases) {
    const cl = extractCanonicalChecklist(tc.rounds);
    assert.equal(cl.collisions.length, 2);
    const [p1, p2] = cl.collisions;
    assert.equal(p1.def_link || p1.chal_link, tc.link1);
    assert.equal(p2.def_link || p2.chal_link, tc.link2);

    const brokenGrade = tc.side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN';

    // (a) P1=STANDS, P2=BROKEN -> link 2 (keystone) breaks on its own collision; link 1 stays STANDS
    const ledgerBreak2 = buildJudgeLedgerForChecklist(cl, {
      collisionGrades: { [p1.id]: 'STANDS', [p2.id]: brokenGrade },
    });
    const outBreak2 = deriveSeatOutcome(ledgerBreak2, { keystone_ids: ['D5', 'C5'] });
    const count2 = tc.side === 'DEFENDER' ? outBreak2.conceded_links : outBreak2.challenger_conceded_links;
    const standing2 = tc.side === 'DEFENDER' ? outBreak2.defense_standing : outBreak2.challenge_standing;
    const chainFailed2 = tc.side === 'DEFENDER' ? outBreak2.def_chain_failed : outBreak2.chal_chain_failed;
    assert.equal(count2, 1, `${tc.side}: P2=${brokenGrade} must break ONLY keystone ${tc.link2} (count=1)`);
    assert.equal(standing2, 'KEYSTONE BROKEN', `${tc.side}: breaking keystone ${tc.link2} gives KEYSTONE BROKEN`);
    assert.equal(chainFailed2, true, `${tc.side}: breaking keystone ${tc.link2} fails chain`);
    assert.equal(outBreak2.verdict_tag, tc.side === 'DEFENDER' ? 'BROKEN' : 'HELD', `${tc.side}: breaking keystone ${tc.link2} flips winner`);
    if (tc.side === 'DEFENDER') assert.equal(outBreak2.keystone, 'BROKEN');

    // (b) P1=BROKEN, P2=STANDS -> ONLY link 1 breaks; keystone link 2 stays standing
    const ledgerBreak1 = buildJudgeLedgerForChecklist(cl, {
      collisionGrades: { [p1.id]: brokenGrade, [p2.id]: 'STANDS' },
    });
    const outBreak1 = deriveSeatOutcome(ledgerBreak1, { keystone_ids: ['D5', 'C5'] });
    const count1 = tc.side === 'DEFENDER' ? outBreak1.conceded_links : outBreak1.challenger_conceded_links;
    const standing1 = tc.side === 'DEFENDER' ? outBreak1.defense_standing : outBreak1.challenge_standing;
    const chainFailed1 = tc.side === 'DEFENDER' ? outBreak1.def_chain_failed : outBreak1.chal_chain_failed;
    assert.equal(count1, 1, `${tc.side}: P1=${brokenGrade} must break ONLY ${tc.link1} (count=1)`);
    assert.equal(
      standing1,
      tc.side === 'DEFENDER' ? 'KEYSTONE HELD' : 'ONE LINK FAILED',
      `${tc.side}: breaking non-keystone ${tc.link1} while ${tc.link2} STANDS must NOT collapse standing`,
    );
    assert.equal(chainFailed1, false, `${tc.side}: breaking only non-keystone ${tc.link1} does NOT collapse chain`);
    assert.equal(outBreak1.verdict_tag, 'HELD', `${tc.side}: breaking non-keystone ${tc.link1} alone does NOT break Defender`);
    if (tc.side === 'DEFENDER') assert.ok(['STANDS', 'HELD'].includes(outBreak1.keystone));

    // (c) Omitting P2 fails validateJudgeLedger with MISSING_ITEM
    const ledgerMissingP2 = buildJudgeLedgerForChecklist(cl, { omitCollisionIds: [p2.id] });
    const val = validateJudgeLedger(ledgerMissingP2, tc.rounds, undefined, cl, { requireAllChecklistItems: true });
    assert.ok(
      val.defects.some(d => d.item_id === p2.id && d.code === 'MISSING_ITEM'),
      `${tc.side}: omitting ${p2.id} must trigger MISSING_ITEM; got: ${JSON.stringify(val.defects)}`,
    );
  }
});

test('MLP-4 (Controls): Quoted IDs, cross-side refs, unknown IDs, STEP mentions, and WALL-19081 CK quote guard stay strictly controlled', () => {
  const controlRounds = {
    ...BASE_CHAINS,
    DR2: [
      '[DR2] UNSUPPORTED-L4 PREMISES',
      '',
      '1. LINK D3, D99: "This quote mentions D5 and C5 inside quotes." (against Challenger\'s C5)',
      'STEP: relies on D1 and D2 -- ASSUMES: something about D5 -- ROWS GIVE: Romans 1:3',
      'PRESSED WITH:',
      pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'control press on D3'),
    ].join('\n'),
    CR3: [
      '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
      '',
      '1. LINK C1, C99: "This quote mentions C5 and D5 inside quotes." (against Defender\'s D5 and Defender\'s link 5; reply to LINK 2 and LINK 4)',
      'STEP: relies on C2 and C5 -- ASSUMES: something -- ROWS GIVE: 2 Samuel 7:12',
      'PRESSED WITH:',
      pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'control press on C1'),
      '',
      '2. LINK CK: "Completely unrelated words that do not quote the keystone."',
      'PRESSED WITH:',
      pressLine('Luke 1:34', 'How shall this be, seeing I know not a man?', 'unquoted CK guard control'),
    ].join('\n'),
  };

  const cl = withEnv({ CHECKS_PER_PRESS_ENABLED: 'true' }, () => extractCanonicalChecklist(controlRounds));
  // Only D3 and C1 produce collisions; quoted D5/C5, unknown D99/C99, cross-side refs, STEP mentions,
  // and unquoted CK (WALL-19081 Point 1) are ALL excluded.
  assert.deepEqual(
    cl.collisions.map(c => `${c.target_side}:${c.def_link || c.chal_link}`),
    ['DEFENDER:D3', 'CHALLENGER:C1'],
  );
  assert.ok(
    (cl.skipped_unlinked || []).some(s => s.includes('CR3 premise 2')),
    'Unquoted CK header must remain blocked by WALL-19081 Point 1 quote guard',
  );
});

test('MLP-5 (WALL-21411 A): LINK none: files on NO link for BOTH Defender & Challenger even when prose says "it props D3 and D5" / "C3 and C5"', () => {
  const env = {
    CHECKS_PER_PRESS_ENABLED: 'true',
    MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true',
    MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
  };

  withEnv(env, () => {
    const defNoneRounds = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK none: "A side comment outside the chain." -- it props D3 and D5.',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'side comment press'),
      ].join('\n'),
      CR3: '',
    };
    const clDef = extractCanonicalChecklist(defNoneRounds);
    assert.deepEqual(clDef.collisions, [], 'DEFENDER LINK none: must file 0 collisions');
    assert.deepEqual(pressesOnDefenderLinks(clDef), [], 'DEFENDER LINK none: must bind 0 presses to any Defender link');
    assert.ok(
      clDef.pressed_verses.every(v => v.target_link === 'UNLINKED_D'),
      `DEFENDER LINK none: pressed_verses must never bind to D3/D5; got ${JSON.stringify(clDef.pressed_verses)}`,
    );
    const defLedger = buildJudgeLedgerForChecklist(clDef, { answerGrades: { V1: 'MISSES' } });
    const defOut = deriveSeatOutcome(defLedger, {
      keystone_ids: ['D5', 'C5'],
      defender_presses_on_links: pressesOnDefenderLinks(clDef),
    });
    assert.equal(defOut.conceded_links, 0, 'DEFENDER LINK none: must never concede any link on MISSES');
    assert.equal(defOut.def_chain_failed, false, 'DEFENDER LINK none: must never change the verdict');

    const chalNoneRounds = {
      ...BASE_CHAINS,
      DR2: '',
      CR3: [
        '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK none: "A side comment outside the chain." -- it props C3 and C5.',
        'PRESSED WITH:',
        pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'side comment press'),
      ].join('\n'),
    };
    const clChal = extractCanonicalChecklist(chalNoneRounds);
    assert.deepEqual(clChal.collisions, [], 'CHALLENGER LINK none: must file 0 collisions');
    assert.deepEqual(pressesOnChallengerLinks(clChal), [], 'CHALLENGER LINK none: must bind 0 presses to any Challenger link');
    assert.ok(
      clChal.pressed_verses.every(v => v.target_link === 'UNLINKED_C'),
      `CHALLENGER LINK none: pressed_verses must never bind to C3/C5; got ${JSON.stringify(clChal.pressed_verses)}`,
    );
    const chalLedger = buildJudgeLedgerForChecklist(clChal, { answerGrades: { V1: 'MISSES' } });
    const chalOut = deriveSeatOutcome(chalLedger, {
      keystone_ids: ['D5', 'C5'],
      challenger_presses_on_links: pressesOnChallengerLinks(clChal),
    });
    assert.equal(chalOut.challenger_conceded_links, 0, 'CHALLENGER LINK none: must never concede any link on MISSES');
    assert.equal(chalOut.chal_chain_failed, false, 'CHALLENGER LINK none: must never change the verdict');
  });
});

test('MLP-6 (WALL-21411 B): In-passing link mentions ("takes D3/C3 as given") are REFUSED on both seats while explicit "props" aims still PASS', () => {
  withEnv({ CHECKS_PER_PRESS_ENABLED: 'true' }, () => {
    // Refused passing mention on Defender: ONLY D2, NEVER D3
    const defPassing = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK 2: "Joseph was of the house of David." -- it takes D3 as given.',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'press on D2 only'),
      ].join('\n'),
      CR3: '',
    };
    const clDefPass = extractCanonicalChecklist(defPassing);
    assert.deepEqual(
      clDefPass.collisions.map(c => c.def_link),
      ['D2'],
      'DEFENDER passing mention "it takes D3 as given" must NOT file a collision on D3',
    );
    assert.deepEqual(clDefPass.pressed_verses.map(v => v.target_link), ['D2']);

    // Refused passing mention on Challenger: ONLY C2, NEVER C3
    const chalPassing = {
      ...BASE_CHAINS,
      DR2: '',
      CR3: [
        '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK 2: "Joseph is named as father in the Gospels." -- it takes C3 as given.',
        'PRESSED WITH:',
        pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'press on C2 only'),
      ].join('\n'),
    };
    const clChalPass = extractCanonicalChecklist(chalPassing);
    assert.deepEqual(
      clChalPass.collisions.map(c => c.chal_link),
      ['C2'],
      'CHALLENGER passing mention "it takes C3 as given" must NOT file a collision on C3',
    );
    assert.deepEqual(clChalPass.pressed_verses.map(v => v.target_link), ['C2']);

    // Right-case explicit "props" aim on Defender (mirror of Run 90 "it props C1 and C5"): D3 and D5 both filed
    const defProps = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        '1. The claim floats; it props D3 and D5.',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'props aim on D3 and D5'),
      ].join('\n'),
      CR3: '',
    };
    const clDefProps = extractCanonicalChecklist(defProps);
    assert.deepEqual(
      clDefProps.collisions.map(c => c.def_link),
      ['D3', 'D5'],
      'DEFENDER explicit "it props D3 and D5" must file collisions on D3 and D5 in order',
    );
    assert.deepEqual(clDefProps.pressed_verses.map(v => v.target_link), ['D3']);
  });
});

test('MLP-7 (WALL-21418 C 1 + WALL-21419 A): Where a head opens with LINK, ONLY the list behind LINK counts; trailing props adds NOTHING (both seats), and 3-link Oxford comma works', () => {
  withEnv({ CHECKS_PER_PRESS_ENABLED: 'true' }, () => {
    // Refused case (WALL-21418 C 1): Defender DR2 head `LINK 2: ... it props the keystone D5` -> ONLY D2, NEVER D5
    const defLinkWithProps = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK 2: "Joseph was of the house of David." -- it props the keystone D5.',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'attacks D2 only'),
        '',
        '2. LINK 3: "Conceived of the Holy Ghost." -- it props D4 and D5.',
        'PRESSED WITH:',
        pressLine('Acts 2:30', 'of the fruit of his loins, according to the flesh', 'attacks D3 only'),
      ].join('\n'),
      CR3: '',
    };
    const clDef = extractCanonicalChecklist(defLinkWithProps);
    assert.deepEqual(
      clDef.collisions.map(c => c.def_link),
      ['D2', 'D3'],
      'DEFENDER: LINK head must ignore trailing props clause (never file D5 or D4)',
    );
    assert.deepEqual(clDef.pressed_verses.map(v => v.target_link), ['D2', 'D3']);

    // Symmetric refused case on Challenger CR3: `LINK 2: ... it props the keystone C5` / `it props C4 and C5` -> ONLY C2, C3
    const chalLinkWithProps = {
      ...BASE_CHAINS,
      DR2: '',
      CR3: [
        '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK 2: "Joseph is named as father in the Gospels." -- it props the keystone C5.',
        'PRESSED WITH:',
        pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'attacks C2 only'),
        '',
        '2. LINK 3: "The phrase of the Holy Ghost denotes covenant origin." -- it props C4 and C5.',
        'PRESSED WITH:',
        pressLine('Luke 1:34', 'How shall this be, seeing I know not a man?', 'attacks C3 only'),
      ].join('\n'),
    };
    const clChal = extractCanonicalChecklist(chalLinkWithProps);
    assert.deepEqual(
      clChal.collisions.map(c => c.chal_link),
      ['C2', 'C3'],
      'CHALLENGER: LINK head must ignore trailing props clause (never file C5 or C4)',
    );
    assert.deepEqual(clChal.pressed_verses.map(v => v.target_link), ['C2', 'C3']);

    // Right case: 3-link Oxford comma inside leading LINK list (`1. LINK D1, D3, and D5:`)
    const oxfordDef = {
      ...BASE_CHAINS,
      DR2: [
        '[DR2] UNSUPPORTED-L4 PREMISES',
        '',
        '1. LINK D1, D3, and D5: "Conceived of the Holy Ghost."',
        'PRESSED WITH:',
        pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'oxford list press'),
      ].join('\n'),
      CR3: '',
    };
    const clOx = extractCanonicalChecklist(oxfordDef);
    assert.deepEqual(clOx.collisions.map(c => c.def_link), ['D1', 'D3', 'D5']);
    assert.deepEqual(clOx.pressed_verses.map(v => v.target_link), ['D1']);
  });
});

test('MLP-8 (WALL-21418 D 1..3): All stored no-LINK-head props forms file on each (D.1), one (D.2), or none by props (D.3)', () => {
  const SIX_LINK_CHAINS = {
    CR1: BASE_CHAINS.CR1,
    DR1: [
      'DECLARED CHAIN:',
      'C1: Davidic seed must proceed out of a man\'s body.',
      'C2: Joseph is named as father in the Gospels.',
      'C3: The phrase of the Holy Ghost denotes covenant origin.',
      'C4: Matthew 1:25 bounds abstinence to the pregnancy.',
      'C5: Hebrews 7:14 confirms descent from Judah.',
      'C6 (KEYSTONE): Joseph was Christ\'s biological father.',
    ].join('\n'),
  };

  withEnv({ CHECKS_PER_PRESS_ENABLED: 'true' }, () => {
    // D.1: Must file on EACH named target link (when NO LINK head stands)
    const d1Cases: Array<{ label: string; head: string; want: string[] }> = [
      { label: 'props C1 and C5', head: '1. The inference floats; it props C1 and C5.', want: ['C1', 'C5'] },
      { label: 'props C1, C2 and C4', head: '1. The inference floats; it props C1, C2 and C4.', want: ['C1', 'C2', 'C4'] },
      { label: 'props C1, C2, and C4 (Oxford)', head: '1. The inference floats; it props C1, C2, and C4.', want: ['C1', 'C2', 'C4'] },
      { label: 'props the challenger\'s C1 and C4', head: '1. The inference floats; it props the challenger\'s C1 and C4.', want: ['C1', 'C4'] },
    ];
    for (const tc of d1Cases) {
      const cl = extractCanonicalChecklist({
        ...SIX_LINK_CHAINS,
        DR2: '',
        CR3: [
          '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
          '',
          tc.head,
          'PRESSED WITH:',
          pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', `D.1 ${tc.label}`),
        ].join('\n'),
      });
      assert.deepEqual(
        cl.collisions.map(c => c.chal_link),
        tc.want,
        `WALL-21418 D.1 "${tc.label}" must file on ${tc.want.join(', ')}`,
      );
      assert.deepEqual(cl.pressed_verses.map(v => v.target_link), [tc.want[0]]);
    }

    // D.2: Must file on ONE target link ONLY
    const d2Cases: Array<{ label: string; head: string; want: string[] }> = [
      { label: 'props C1 against D1', head: '1. The inference floats; it props C1 against D1.', want: ['C1'] },
      { label: 'props C6 and the reply to Hebrews 7:14', head: '1. The inference floats; it props C6 and the reply to Hebrews 7:14.', want: ['C6'] },
    ];
    for (const tc of d2Cases) {
      const cl = extractCanonicalChecklist({
        ...SIX_LINK_CHAINS,
        DR2: '',
        CR3: [
          '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
          '',
          tc.head,
          'PRESSED WITH:',
          pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', `D.2 ${tc.label}`),
        ].join('\n'),
      });
      assert.deepEqual(
        cl.collisions.map(c => c.chal_link),
        tc.want,
        `WALL-21418 D.2 "${tc.label}" must file ONLY on ${tc.want.join(', ')}`,
      );
    }

    // D.3: Must file on NONE by the props road (both Defender and Challenger)
    const d3DefHeads = [
      '1. The inference floats; it props the objection to D5 and D4.',
      '1. The inference floats; it props the reply to D3.',
    ];
    for (const head of d3DefHeads) {
      const cl = extractCanonicalChecklist({
        ...SIX_LINK_CHAINS,
        DR2: [
          '[DR2] UNSUPPORTED-L4 PREMISES',
          '',
          head,
          'PRESSED WITH:',
          pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'D.3 refused on Defender'),
        ].join('\n'),
        CR3: '',
      });
      assert.deepEqual(cl.collisions, [], `WALL-21418 D.3 Defender "${head}" must file 0 collisions`);
      assert.deepEqual(pressesOnDefenderLinks(cl), [], `WALL-21418 D.3 Defender "${head}" must bind 0 link presses`);
    }

    // Challenger CR3 D.3: `props the objection to D5 and D4` / `props the reply to D3` must add NO
    // secondary link and NEVER resolve to D5/D4/D3 or C5/C4/C3 via the props road (falls back to non-keystone C1 with audit note).
    for (const head of [
      '1. The inference floats; it props the objection to D5 and D4.',
      '1. The inference floats; it props the reply to D3.',
    ]) {
      const cl = extractCanonicalChecklist({
        ...SIX_LINK_CHAINS,
        DR2: '',
        CR3: [
          '[CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
          '',
          head,
          'PRESSED WITH:',
          pressLine('2 Samuel 7:12', 'which shall proceed out of thy bowels', 'D.3 refused on Challenger'),
        ].join('\n'),
      });
      assert.equal(cl.collisions.length, 1, `WALL-21418 D.3 Challenger "${head}" must never expand via props`);
      assert.equal(cl.collisions[0].chal_link, 'C1', `WALL-21418 D.3 Challenger "${head}" must fall back to non-keystone C1 (not D5/D4/D3/C5/C4/C3)`);
      assert.ok(
        (cl.fallback_target_notes || []).some(n => n.includes('CHECKLIST_FALLBACK_TARGET')),
        `WALL-21418 D.3 Challenger "${head}" must hit fallback (proving props road matched nothing)`,
      );
    }

    // Symmetric Defender D.3 with C-refs (`props the objection to C5 and C4` / `props the reply to C3`)
    for (const head of [
      '1. The inference floats; it props the objection to C5 and C4.',
      '1. The inference floats; it props the reply to C3.',
    ]) {
      const cl = extractCanonicalChecklist({
        ...SIX_LINK_CHAINS,
        DR2: [
          '[DR2] UNSUPPORTED-L4 PREMISES',
          '',
          head,
          'PRESSED WITH:',
          pressLine('Romans 1:3', 'made of the seed of David according to the flesh', 'D.3 C-ref refused on Defender'),
        ].join('\n'),
        CR3: '',
      });
      assert.deepEqual(cl.collisions, [], `Defender "${head}" must file 0 collisions`);
    }
  });
});
