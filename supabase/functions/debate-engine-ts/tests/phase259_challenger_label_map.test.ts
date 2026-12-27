/**
 * Phase 259 (`WALL-20138 #2` + `WALL-20143`): Challenger block-to-link label map tests.
 *
 * Covers:
 * - Exact approved intro wording (zero characters changed).
 * - All 5 approved row forms in both `[DR3]` and `[DR4]`.
 * - Exact placement immediately before `DEBATE TRANSCRIPT:` at all 4 Wave BJ sites
 *   (Judges Phase 1 & Phase 2 Call 1, Central Enforcer, Final Oversight).
 * - Negative / 0-byte-diff controls (no Challenger chain; Challenger chain with no numeric `LINK n`).
 * - All 4 `WALL-20143` rulings on exact named stored debates (`run25` / `ODV1-mxl72qi6-iv19ftju`,
 *   `ts70`, `run_ts35`, `ts66`, `run_ts49`, `run_ts1` / `ODV1-mxc7kxss-4598eb3a`,
 *   `run_ts2` / `ODV1-mxcfzigv-32uyyl4x`, plus `run_ts13` and `ts75`) AND self-contained synthetics.
 * - Stored-debate parity across all tracked fixtures and local stored debates.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CHALLENGER_LABEL_MAP_INTRO,
  challengerPremiseMapForRounds,
  extractCanonicalChecklist,
  formatChallengerLabelMapBlock,
  hasChallengerCr3PremiseList,
  hasDeclaredChallengerChain,
  ownLinkId,
  resolveChallengerLabelMapRows,
  type CanonicalChecklist,
} from '../core/verdict_ledger.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildPhase2JudgeCall1Messages,
  buildVerdictLedgerJudgeMessages,
} from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

function resolveInputsRoot(): string | null {
  const direct = path.join(REPO_ROOT, 'inputs');
  if (fs.existsSync(direct)) return direct;
  try {
    const commonDir = execFileSync('git', ['rev-parse', '--git-common-dir'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();
    const mainRoot = path.resolve(REPO_ROOT, commonDir, '..');
    const viaMain = path.join(mainRoot, 'inputs');
    if (fs.existsSync(viaMain)) return viaMain;
  } catch {
    // Clean checkout without git/inputs
  }
  return null;
}

const INPUTS_ROOT = resolveInputsRoot();

type Rounds = Record<string, string | null | undefined>;

function loadRoundsFromFile(filePath: string): Rounds {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const extract = (obj: any): Rounds | null => {
    if (!obj || typeof obj !== 'object') return null;
    if (Array.isArray(obj)) {
      if (obj.length > 0 && obj.every((x: any) => x && typeof x.round_code === 'string' && typeof x.content === 'string')) {
        const r: Rounds = {};
        for (const row of obj) r[row.round_code] = row.content;
        return r;
      }
      return extract(obj[0]);
    }
    if (typeof obj.CR1 === 'string' && typeof obj.DR1 === 'string') return obj as Rounds;
    if (typeof obj.defender_r1 === 'string' && typeof obj.challenger_r1 === 'string') {
      return {
        CR1: obj.defender_r1,
        CR2: obj.defender_r2,
        CR3: obj.defender_r3,
        CR4: obj.defender_r4,
        DR1: obj.challenger_r1,
        DR2: obj.challenger_r2,
        DR3: obj.challenger_r3,
        DR4: obj.challenger_r4,
      };
    }
    if (obj.rounds && typeof obj.rounds === 'object') return extract(obj.rounds);
    if (obj.state?.rounds && typeof obj.state.rounds === 'object') return extract(obj.state.rounds);
    if (obj.checkpoint?.rounds && typeof obj.checkpoint.rounds === 'object') return extract(obj.checkpoint.rounds);
    return null;
  };
  const found = extract(raw);
  assert.ok(found, `Could not extract rounds from ${filePath}`);
  return found;
}

const EXPECTED_INTRO =
  "THE CHALLENGER'S BLOCKS AND THEIR CHAIN LINKS. The number in a LINK n heading of [DR3] or [DR4] is not always the number of a [DR1] chain link. Each line below names only which [DR1] chain link that heading maps to; it is a label map, not a grade on the block or the link.";

function makeBaseRounds(overrides: Partial<Rounds> = {}): Rounds {
  return {
    CR1: [
      'DECLARED CHAIN',
      '1. Defender claim one on Romans 1:3.',
      '2. Defender keystone claim.',
    ].join('\n'),
    DR1: [
      'DECLARED CHAIN',
      '1. Mary was a virgin in Luke 1:27.',
      '2. Joseph knew her not in Matthew 1:25.',
      '3. The Holy Ghost came upon Mary in Luke 1:35.',
      '4. The child was born of Mary in Galatians 4:4.',
      '5. Davidic heirship runs through the promise in Luke 1:32.',
      '6. Therefore Jesus had no biological human father (Matthew 1:18).',
    ].join('\n'),
    CR2: 'Defender round 2.',
    DR2: 'Challenger round 2.',
    CR3: [
      '## LINK 1: SUPPORTED',
      'Defender link 1.',
      '',
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK C1: "Mary was a virgin in Luke 1:27."',
      'PRESSED WITH: Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma -- MEANS: Fleshly descent from David.',
      '2. LINK C5: "Davidic heirship runs through the promise in Luke 1:32."',
      'PRESSED WITH: Acts 2:30 "of the fruit of his loins, according to the flesh" [L2] osphys -- MEANS: Fruit of his loins.',
      '3. "An unlabeled assertion with unrelated wording."',
      'PRESSED WITH: Hebrews 7:14 "our Lord sprang out of Juda" [L2] anatello -- MEANS: Sprang out of Juda.',
      '4. LINK C6: "Therefore Jesus had no biological human father."',
      'PRESSED WITH: Luke 2:48 "thy father and I have sought thee sorrowing." [L2] pater -- MEANS: Joseph called father.',
      '5. LINK NONE: "No declared link targeted here."',
      'PRESSED WITH: John 1:45 "Jesus of Nazareth, the son of Joseph." [L2] huios -- MEANS: Called son of Joseph.',
    ].join('\n'),
    DR3: '',
    CR4: 'Defender closing.',
    DR4: '',
    ...overrides,
  };
}

test('T1: Exact approved WALL-20138 #2 intro wording (zero characters changed, zero em/en dashes)', () => {
  assert.equal(CHALLENGER_LABEL_MAP_INTRO, EXPECTED_INTRO);
  assert.equal(/[\u2013\u2014]/.test(CHALLENGER_LABEL_MAP_INTRO), false);
});

test('T2: All 5 approved WALL-20138 #2 row forms in BOTH [DR3] and [DR4]', () => {
  // Forms 1, 2, 3, 4 with CR3 premise list present
  const rounds = makeBaseRounds({
    DR3: [
      '## LINK 2: SUPPORTED',
      'Answer for premise 2 (maps to C5 -> Form 1).',
      '## LINK 6 [premise 4]: SUPPORTED',
      'Answer for premise 4 (maps to C6 -> Form 2).',
      '## LINK 3: SUPPORTED',
      'Answer for unlabeled premise 3 (fallback C3 -> Form 3).',
      '## LINK 5: SUPPORTED',
      'Answer for unlinked premise 5 (null -> Form 4).',
    ].join('\n'),
    DR4: [
      '## LINK 2: SUPPORTED',
      'Closing for premise 2 (Form 1 in DR4).',
      '## LINK 6 [premise 4]: SUPPORTED',
      'Closing for premise 4 (Form 2 in DR4).',
      '## LINK 3: SUPPORTED',
      'Closing for premise 3 (Form 3 in DR4).',
      '## LINK 5: SUPPORTED',
      'Closing for premise 5 (Form 4 in DR4).',
    ].join('\n'),
  });
  const cl = extractCanonicalChecklist(rounds);
  const block = formatChallengerLabelMapBlock(rounds, cl);
  assert.equal(
    block,
    [
      EXPECTED_INTRO,
      '[DR3] LINK 2: C5',
      '[DR3] LINK 6 [premise 4]: C6',
      "[DR3] LINK 3: C3 (by the engine's fallback; [CR3] premise 3 named no link)",
      '[DR3] LINK 5: no chain link',
      '[DR4] LINK 2: C5',
      '[DR4] LINK 6 [premise 4]: C6',
      "[DR4] LINK 3: C3 (by the engine's fallback; [CR3] premise 3 named no link)",
      '[DR4] LINK 5: no chain link',
    ].join('\n'),
  );

  // Form 5: no premise list in [CR3] -> [DR3] LINK n: C<n> and [DR4] LINK n: C<n>
  const roundsNoList = makeBaseRounds({
    CR3: '## LINK 1: SUPPORTED\nDefender link 1 only; no Challenger premise list.',
    DR3: '## LINK 2: SUPPORTED\nChallenger link 2.',
    DR4: '## LINK 2: SUPPORTED\nChallenger closing link 2.',
  });
  const clNoList = extractCanonicalChecklist(roundsNoList);
  assert.equal(hasChallengerCr3PremiseList(roundsNoList, clNoList), false);
  assert.equal(
    formatChallengerLabelMapBlock(roundsNoList, clNoList),
    [EXPECTED_INTRO, '[DR3] LINK 2: C2', '[DR4] LINK 2: C2'].join('\n'),
  );
});

test('T3: Exact placement immediately before DEBATE TRANSCRIPT at all 4 Wave BJ sites + 0-byte negative controls', () => {
  const activeRounds = makeBaseRounds({
    DR3: '## LINK 2: SUPPORTED\nMaps to C5.',
  });
  const activeChecklist = extractCanonicalChecklist(activeRounds);
  const expectedMap = [EXPECTED_INTRO, '[DR3] LINK 2: C5'].join('\n');

  const p1User = buildVerdictLedgerJudgeMessages(
    { topic: 'Test topic', rounds: activeRounds },
    activeChecklist,
  ).at(-1)!.content;
  const p2User = buildPhase2JudgeCall1Messages(
    { topic: 'Test topic', rounds: activeRounds },
    activeChecklist,
    { acknowledgmentEnabled: false, statementHeldAgainstGradesEnabled: false, concedeByCountEnabled: false },
    '',
  ).at(-1)!.content;
  const ceUser = buildCentralEnforcerMessages(activeRounds, activeChecklist).at(-1)!.content;
  const ovUser = buildFinalOversightMessages(activeRounds, [], []).at(-1)!.content;

  for (const [label, userText] of [
    ['Phase1Judge', p1User],
    ['Phase2JudgeCall1', p2User],
    ['CentralEnforcer', ceUser],
    ['FinalOversight', ovUser],
  ] as const) {
    assert.ok(
      userText.includes(`\n\n${expectedMap}\n\nDEBATE TRANSCRIPT:`),
      `${label} must place exact label map immediately before DEBATE TRANSCRIPT:`,
    );
  }

  // Negative Control A: NO Challenger chain declared (even with numeric LINK headings in DR3/DR4)
  const noChainRounds: Rounds = {
    CR1: 'DECLARED CHAIN\n1. Defender claim one.\n2. Defender keystone.',
    DR1: 'Challenger prose opening without any declared chain.',
    CR2: 'Defender round 2.',
    DR2: 'Challenger round 2.',
    CR3: '## LINK 1: SUPPORTED\nDefender round 3.',
    DR3: '## LINK 1: SUPPORTED\nChallenger link 1.\n## LINK 2: SUPPORTED\nChallenger link 2.',
    CR4: 'Defender closing.',
    DR4: '## LINK 1: SUPPORTED\nChallenger closing link 1.',
  };
  const noChainCl = extractCanonicalChecklist(noChainRounds);
  assert.equal(hasDeclaredChallengerChain(noChainRounds), false);
  assert.equal(formatChallengerLabelMapBlock(noChainRounds, noChainCl), '');

  // Negative Control B: Challenger chain declared, NO numeric LINK n heading in DR3 or DR4
  const noNumHeadingRounds = makeBaseRounds({
    DR3: [
      '## C1: SUPPORTED',
      'Explicit C-id heading only.',
      '### LINK 1 presses',
      'Not a LINK n: heading.',
      "## OPPONENT'S GRANTS",
      'LINK 1: quoted inside excluded section.',
    ].join('\n'),
    DR4: '## C1 (LINK 1): SUPPORTED\nNot a leading numeric LINK n heading.',
  });
  const noNumCl = extractCanonicalChecklist(noNumHeadingRounds);
  assert.equal(hasDeclaredChallengerChain(noNumHeadingRounds), true);
  assert.equal(formatChallengerLabelMapBlock(noNumHeadingRounds, noNumCl), '');

  for (const [caseName, r, cl] of [
    ['noChallengerChain', noChainRounds, noChainCl],
    ['noNumericHeading', noNumHeadingRounds, noNumCl],
  ] as const) {
    const u1 = buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: r }, cl).at(-1)!.content;
    const u2 = buildPhase2JudgeCall1Messages(
      { topic: 'T', rounds: r },
      cl,
      { acknowledgmentEnabled: false, statementHeldAgainstGradesEnabled: false, concedeByCountEnabled: false },
      '',
    ).at(-1)!.content;
    const u3 = buildCentralEnforcerMessages(r, cl).at(-1)!.content;
    const u4 = buildFinalOversightMessages(r, [], []).at(-1)!.content;

    for (const [site, txt] of [
      ['Phase1Judge', u1],
      ['Phase2JudgeCall1', u2],
      ['CentralEnforcer', u3],
      ['FinalOversight', u4],
    ] as const) {
      assert.equal(
        txt.includes("THE CHALLENGER'S BLOCKS AND THEIR CHAIN LINKS."),
        false,
        `${caseName}/${site} must print NOTHING`,
      );
    }
    // Exact byte-equal boundary checks vs e2946b26d (no extra blank lines inserted)
    assert.ok(u1.includes(`${JSON.stringify(cl, null, 2)}\n\nDEBATE TRANSCRIPT:`), `${caseName}/Phase1Judge byte-equal boundary`);
    assert.ok(u2.includes(`${JSON.stringify(cl, null, 2)}\n\nDEBATE TRANSCRIPT:`), `${caseName}/Phase2JudgeCall1 byte-equal boundary`);
    assert.ok(u3.includes(`${JSON.stringify(cl, null, 2)}\n\nDEBATE TRANSCRIPT:`), `${caseName}/CentralEnforcer byte-equal boundary`);
    assert.ok(u4.includes('FINAL ITEMS FOR OVERSIGHT REVIEW:\n[]\n\nDEBATE TRANSCRIPT:'), `${caseName}/FinalOversight byte-equal boundary`);
  }
});

test('T4 (WALL-20143 Ruling 1): Out-of-chain with no [CR3] list prints "no chain link" on stored run25 (ODV1-mxl72qi6-iv19ftju); ownLinkId unchanged', () => {
  const run25Path = path.join(ENGINE_ROOT, 'tests/fixtures/run25_e4l_rows.json');
  const rounds = loadRoundsFromFile(run25Path);
  const cl = extractCanonicalChecklist(rounds);

  assert.equal(hasDeclaredChallengerChain(rounds), true);
  assert.equal(hasChallengerCr3PremiseList(rounds, cl), false);
  assert.deepEqual(
    cl.challenger_links.map(l => l.id),
    ['C1', 'C2', 'C3', 'C4'],
  );

  // ownLinkId itself is NOT changed (WALL-20143 #1)
  assert.equal(
    ownLinkId('CHALLENGER', 5, '', { chalDeclaredInDr1: true, premiseToLink: null, roundKey: 'DR3' }),
    'C5',
  );
  assert.equal(
    ownLinkId('CHALLENGER', 6, '', { chalDeclaredInDr1: true, premiseToLink: null, roundKey: 'DR3' }),
    'C6',
  );

  const rows = resolveChallengerLabelMapRows(rounds, cl);
  assert.deepEqual(
    rows.map(r => r.line),
    [
      '[DR3] LINK 1: C1',
      '[DR3] LINK 3: C3',
      '[DR3] LINK 2: C2',
      '[DR3] LINK 4: C4',
      '[DR3] LINK 5: no chain link',
      '[DR3] LINK 6: no chain link',
    ],
  );
});

test('T5 (WALL-20143 Ruling 2 Option A): [premise m] only when m !== n, combining with fallback and no chain link (synthetic + stored ts70 & run_ts35)', () => {
  // Synthetic reproduction of W1's exact WALL-20143 #2 example:
  // `[DR3] LINK 9 [premise 4]: C4 (by the engine's fallback; [CR3] premise 4 named no link)`
  // plus `LINK 9 [premise 5]: no chain link` and same-number `LINK 4 [premise 4]` omitting bracket.
  const synthRounds: Rounds = {
    CR1: 'DECLARED CHAIN\n1. Def one.\n2. Def keystone.',
    DR1: [
      'DECLARED CHAIN',
      '1. First claim on Luke 1:27.',
      '2. Second claim on Matthew 1:25.',
      '3. Third claim on Luke 1:35.',
      '4. Fourth claim on Galatians 4:4.',
      '5. Keystone claim on Matthew 1:18.',
    ].join('\n'),
    CR2: 'Def 2.',
    DR2: 'Chal 2.',
    CR3: [
      '## LINK 1: SUPPORTED',
      'Def 3.',
      '',
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '4. "Completely unmatched unlabeled premise text."',
      'PRESSED WITH: Hebrews 7:14 "our Lord sprang out of Juda" [L2] anatello -- MEANS: Sprang out of Juda.',
      '5. LINK NONE: "Unlinked premise."',
      'PRESSED WITH: John 1:45 "Jesus of Nazareth, the son of Joseph." [L2] huios -- MEANS: Son of Joseph.',
    ].join('\n'),
    DR3: [
      '## LINK 9 [premise 4]: SUPPORTED',
      'C9 is outside C1..C5 so Step 0 falls through to Step 3 fallback C4.',
      '## LINK 9 [premise 5]: SUPPORTED',
      'Premise 5 has no chain link.',
    ].join('\n'),
    CR4: 'Def 4.',
    DR4: '## LINK 9 [premise 4]: SUPPORTED\nClosing fallback check.',
  };
  const synthCl = extractCanonicalChecklist(synthRounds);
  assert.deepEqual(
    resolveChallengerLabelMapRows(synthRounds, synthCl).map(r => r.line),
    [
      "[DR3] LINK 9 [premise 4]: C4 (by the engine's fallback; [CR3] premise 4 named no link)",
      '[DR3] LINK 9 [premise 5]: no chain link',
      "[DR4] LINK 9 [premise 4]: C4 (by the engine's fallback; [CR3] premise 4 named no link)",
    ],
  );

  // Stored debate ts70 (mxxhixyu) + run_ts35 + ts75 when local inputs/ is present
  if (INPUTS_ROOT) {
    const ts70Path = path.join(INPUTS_ROOT, 'ts70/checkpoint.json');
    if (fs.existsSync(ts70Path)) {
      const r70 = loadRoundsFromFile(ts70Path);
      const cl70 = extractCanonicalChecklist(r70);
      assert.deepEqual(
        resolveChallengerLabelMapRows(r70, cl70).map(r => r.line),
        [
          '[DR3] LINK 1: C1',
          '[DR3] LINK 3 [premise 2]: C3',
          '[DR3] LINK 3: C3',
          '[DR3] LINK 6 [premise 4]: C6',
          '[DR3] LINK 4 [premise 5]: C4',
          '[DR3] LINK 5 [premise 6]: C5',
        ],
      );
    }

    const ts35Path = path.join(INPUTS_ROOT, 'run_ts35/checkpoint.json');
    if (fs.existsSync(ts35Path)) {
      const r35 = loadRoundsFromFile(ts35Path);
      const cl35 = extractCanonicalChecklist(r35);
      assert.deepEqual(
        resolveChallengerLabelMapRows(r35, cl35).map(r => r.line),
        [
          '[DR3] LINK 1: C1',
          '[DR3] LINK 2: C1',
          '[DR3] LINK 3: C2',
          "[DR3] LINK 4: C4 (by the engine's fallback; [CR3] premise 4 named no link)",
          '[DR3] LINK 5: C4',
          '[DR3] LINK 6: C1',
        ],
      );
    }

    const ts75Path = path.join(INPUTS_ROOT, 'ts75/checkpoint.json');
    if (fs.existsSync(ts75Path)) {
      const r75 = loadRoundsFromFile(ts75Path);
      const cl75 = extractCanonicalChecklist(r75);
      const lines75 = resolveChallengerLabelMapRows(r75, cl75).map(r => r.line);
      assert.ok(
        lines75.includes("[DR3] LINK 3: C3 (by the engine's fallback; [CR3] premise 3 named no link)"),
        `ts75 must print exact Form 3 line; got ${JSON.stringify(lines75)}`,
      );
    }
  }
});

test('T6 (WALL-20143 Ruling 3): CK prints when resolver returns CK and CK is in declared chain (synthetic + stored ts66)', () => {
  const synthCkRounds: Rounds = {
    CR1: 'DECLARED CHAIN\n1. Def one.\n2. Def keystone.',
    DR1: [
      'DECLARED CHAIN',
      '1. Claim C1 on Luke 1:27.',
      '2. Claim C2 on Matthew 1:25.',
      'Conclusion: Jesus had no biological human father (Matthew 1:18).',
    ].join('\n'),
    CR2: 'Def 2.',
    DR2: 'Chal 2.',
    CR3: [
      '## LINK 1: SUPPORTED',
      'Def 3.',
      '',
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK CK: "Jesus had no biological human father."',
      'PRESSED WITH: Romans 1:3 "made of the seed of David according to the flesh;" [L2] sperma -- MEANS: Seed of David.',
    ].join('\n'),
    DR3: [
      '## LINK 1 [premise 1]: SUPPORTED',
      'Same-number heading -> [DR3] LINK 1: CK.',
      '## LINK 2 [premise 1]: SUPPORTED',
      'Differing-number heading -> [DR3] LINK 2 [premise 1]: CK.',
    ].join('\n'),
    CR4: 'Def 4.',
    DR4: '',
  };
  const synthCkCl = extractCanonicalChecklist(synthCkRounds);
  assert.ok(synthCkCl.challenger_links.some(l => l.id === 'CK'));
  assert.deepEqual(
    resolveChallengerLabelMapRows(synthCkRounds, synthCkCl).map(r => r.line),
    ['[DR3] LINK 1: CK', '[DR3] LINK 2 [premise 1]: CK'],
  );

  if (INPUTS_ROOT) {
    const ts66Path = path.join(INPUTS_ROOT, 'ts66/checkpoint.json');
    if (fs.existsSync(ts66Path)) {
      const r66 = loadRoundsFromFile(ts66Path);
      const cl66 = extractCanonicalChecklist(r66);
      assert.deepEqual(
        resolveChallengerLabelMapRows(r66, cl66).map(r => r.line),
        [
          '[DR3] LINK 1: CK',
          '[DR3] LINK 2: C7',
          '[DR3] LINK 3: C5',
          '[DR3] LINK 4: C3',
          '[DR3] LINK 5: C6',
          '[DR3] LINK 6: CK',
        ],
      );
    }
  }
});

test('T7 (WALL-20143 Ruling 4): Identical rows in one round print once; [DR3] and [DR4] never joined (stored run_ts49 + run_ts1 + run_ts2)', () => {
  // Synthetic duplicate heading in DR3 + matching heading in DR4 (must NOT be joined across rounds)
  const dupRounds = makeBaseRounds({
    DR3: [
      '## LINK 2 (block a, first part): SUPPORTED',
      'Part A.',
      '## LINK 2 (block b, second part): SUPPORTED',
      'Part B.',
    ].join('\n'),
    DR4: [
      '## LINK 2: SUPPORTED',
      'Closing part.',
      '## LINK 2 (restated): SUPPORTED',
      'Closing duplicate.',
    ].join('\n'),
  });
  const dupCl = extractCanonicalChecklist(dupRounds);
  assert.deepEqual(
    resolveChallengerLabelMapRows(dupRounds, dupCl).map(r => r.line),
    ['[DR3] LINK 2: C5', '[DR4] LINK 2: C5'],
  );

  // Tracked live [DR4] stored debates: run_ts1 (ODV1-mxc7kxss-4598eb3a) & run_ts2 (ODV1-mxcfzigv-32uyyl4x)
  for (const rel of [
    'tests/fixtures/wall14520_4runs/run_ts1_rounds.json',
    'tests/fixtures/wall14520_4runs/run_ts2_rounds.json',
  ]) {
    const r = loadRoundsFromFile(path.join(ENGINE_ROOT, rel));
    const cl = extractCanonicalChecklist(r);
    const rows = resolveChallengerLabelMapRows(r, cl);
    assert.ok(rows.some(x => x.round === 'DR3'), `${rel} must produce [DR3] rows`);
    assert.ok(rows.some(x => x.round === 'DR4'), `${rel} must produce [DR4] rows (never joined with [DR3])`);
    assert.equal(new Set(rows.map(x => x.line)).size, rows.length, `${rel} must have zero duplicate lines`);
  }

  // Stored run_ts49 (ODV1-mxs6q64i-h4c8aevm) + run_ts13 when local inputs/ is present
  if (INPUTS_ROOT) {
    const ts49Path = path.join(INPUTS_ROOT, 'run_ts49/debate_checkpoint.json');
    if (fs.existsSync(ts49Path)) {
      const r49 = loadRoundsFromFile(ts49Path);
      const cl49 = extractCanonicalChecklist(r49);
      const lines49 = resolveChallengerLabelMapRows(r49, cl49).map(r => r.line);
      assert.deepEqual(lines49, [
        '[DR3] LINK 1: C4',
        '[DR3] LINK 2: C3',
        '[DR3] LINK 3: C6',
        '[DR3] LINK 4: C3',
        '[DR3] LINK 5: C4',
      ]);
    }

    const ts13Path = path.join(INPUTS_ROOT, 'run_ts13/checkpoint.json');
    if (fs.existsSync(ts13Path)) {
      const r13 = loadRoundsFromFile(ts13Path);
      const cl13 = extractCanonicalChecklist(r13);
      assert.deepEqual(
        resolveChallengerLabelMapRows(r13, cl13).map(r => r.line),
        [
          '[DR3] LINK 1: no chain link',
          '[DR3] LINK 2: no chain link',
          '[DR3] LINK 3: no chain link',
          '[DR3] LINK 4: no chain link',
          '[DR3] LINK 5: no chain link',
          '[DR3] LINK 6: no chain link',
        ],
      );
    }
  }
});

test('T8: Stored-debates parity across all tracked fixtures and available local stored debates', () => {
  const fixtureFiles: string[] = [
    path.join(ENGINE_ROOT, 'tests/fixtures/run24_e4l_rows.json'),
    path.join(ENGINE_ROOT, 'tests/fixtures/run25_e4l_rows.json'),
    path.join(ENGINE_ROOT, 'tests/fixtures/wall14520_4runs/run_ts1_rounds.json'),
    path.join(ENGINE_ROOT, 'tests/fixtures/wall14520_4runs/run_ts2_rounds.json'),
    path.join(ENGINE_ROOT, 'tests/fixtures/wall14520_4runs/run_45685_rounds.json'),
    path.join(ENGINE_ROOT, 'tests/fixtures/wall14520_4runs/run_45808_rounds.json'),
  ];

  if (INPUTS_ROOT) {
    const candidateNames = [
      'run82/debate_checkpoints.json',
      'run84_full/checkpoint.json',
      'run_ts13/checkpoint.json',
      'run_ts16/checkpoint.json',
      'run_ts29/checkpoint_judges.json',
      'run_ts31/checkpoint_judges.json',
      'run_ts35/checkpoint.json',
      'run_ts36/checkpoint.json',
      'run_ts38/checkpoint.json',
      'run_ts40/checkpoint.json',
      'run_ts48/debate_checkpoint.json',
      'run_ts49/debate_checkpoint.json',
      'run_ts50/debate_checkpoint.json',
      'run_ts51/debate_checkpoint.json',
      'ts62/checkpoint.json',
      'ts63/checkpoint.json',
      'ts64/checkpoint.json',
      'ts65/checkpoint.json',
      'ts66/checkpoint.json',
      'ts67/checkpoint.json',
      'ts69/checkpoint.json',
      'ts70/checkpoint.json',
      'ts71/checkpoint.json',
      'ts72/checkpoint.json',
      'ts73/checkpoint.json',
      'ts74/checkpoint.json',
      'ts75/checkpoint.json',
      'ts76/checkpoint.json',
      'ts77/checkpoint.json',
      'ts78/checkpoint.json',
    ];
    for (const rel of candidateNames) {
      const full = path.join(INPUTS_ROOT, rel);
      if (fs.existsSync(full)) fixtureFiles.push(full);
    }
  }

  const approvedRowRe =
    /^\[(DR3|DR4)\] LINK (\d+)(?: \[premise (\d+)\])?: (?:(C\d+|CK)(?: \(by the engine's fallback; \[CR3\] premise (\d+) named no link\))?|no chain link)$/;

  let checkedDebates = 0;
  let checkedRows = 0;

  for (const f of fixtureFiles) {
    if (!fs.existsSync(f)) continue;
    const rounds = loadRoundsFromFile(f);
    checkedDebates++;
    const cl: CanonicalChecklist = extractCanonicalChecklist(rounds);
    const chalDeclared = hasDeclaredChallengerChain(rounds);
    const rows = resolveChallengerLabelMapRows(rounds, cl);

    if (!chalDeclared) {
      assert.equal(rows.length, 0, `${f}: undeclared Challenger chain must emit 0 rows`);
      assert.equal(formatChallengerLabelMapBlock(rounds, cl), '', `${f}: undeclared Challenger chain must emit ""`);
      continue;
    }

    const premMap = challengerPremiseMapForRounds(rounds, cl);
    const chalIdSet = new Set(cl.challenger_links.map(l => l.id.trim().toUpperCase()));
    const seen = new Set<string>();

    for (const row of rows) {
      checkedRows++;
      const m = row.line.match(approvedRowRe);
      assert.ok(m, `${f}: row does not match WALL-20138 #2 / WALL-20143 approved forms: ${row.line}`);
      assert.equal(seen.has(row.line), false, `${f}: duplicate line in map: ${row.line}`);
      seen.add(row.line);

      // Re-verify parity against ownLinkId + declared chain (WALL-20143 #1)
      const annotForOwn = row.usedPremise !== null ? `[premise ${row.usedPremise}]` : '';
      const engineId = ownLinkId('CHALLENGER', row.linkNum, annotForOwn, {
        chalDeclaredInDr1: true,
        premiseToLink: premMap,
        roundKey: row.round,
      });
      const expectedTarget = engineId && chalIdSet.has(engineId) ? engineId : null;
      assert.equal(row.targetId, expectedTarget, `${f}: row target must match ownLinkId checked against chalIdSet (${row.line})`);

      if (m[3]) {
        assert.notEqual(Number(m[3]), Number(m[2]), `${f}: [premise m] must only print when m !== n (${row.line})`);
      }
      if (m[5]) {
        assert.equal(Number(m[5]), row.usedPremise, `${f}: fallback premise number must match resolver premise (${row.line})`);
      }
    }
  }

  assert.ok(checkedDebates >= 6, `Expected >= 6 stored debates checked; got ${checkedDebates}`);
  assert.ok(checkedRows >= 20, `Expected >= 20 stored label-map rows checked; got ${checkedRows}`);
});
