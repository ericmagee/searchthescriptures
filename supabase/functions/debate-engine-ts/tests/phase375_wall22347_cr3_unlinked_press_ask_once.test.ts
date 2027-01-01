/**
 * WALL-22341 #4 / WALL-22347: Where an entry of Defender's [CR3] press list names no declared
 * Challenger link (neither at its head nor by C<number> outside quotes), return the round once
 * with exact letter-for-letter wording; reject a shorter retry press list while preserving any
 * co-occurring mended LINK 1..N; keep LINK none: on no link with its verses retained; keep
 * Challenger [DR2] and both debaters' pages unchanged; use 'first' in parsePremiseVerseListBlock.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deriveSeatOutcome,
  extractCanonicalChecklist,
  findExplicitChallengerLinkInPremiseHeader,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { challengerLinksWithMissedPress, pressesOnChallengerLinks } from '../core/missed_press_challenger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  computeRoundPromptExtras,
  cr3UnlinkedPressAskOnceOn,
  cr3UnlinkedPressReturnNote,
  findUnlinkedCr3PremiseEntries,
  guardCr3PressListNotShrunk,
  stageSingleRound,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

async function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void> | void): Promise<void> {
  const prev = Object.keys(vars).map(k => [k, process.env[k]] as const);
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of prev) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const CR1 = [
  'Opening defense.',
  '## DECLARED CHAIN',
  '1. D1: Mary was a virgin before the birth (Luke 1:34). Footing: [L1] Luke 1:34, [L2] G3933.',
  '2. D2: KEYSTONE: Christ had no biological human father (Matthew 1:20). Footing: [L1] Matthew 1:20, [L3] Luke 1:35.',
].join('\n');

const DR1 = [
  'Opening challenge.',
  '## DECLARED CHAIN',
  '1. C1: Christ was made of the seed of David according to the flesh (Romans 1:3). Footing: [L1] Romans 1:3, [L2] G4690.',
  '2. C2: KEYSTONE: Joseph was the biological father of Christ (Luke 2:48). Footing: [L1] Luke 2:48, [L3] Acts 2:30.',
].join('\n');

const CR2 = [
  'Defense Round 2.',
  '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
  '[L2] G1097 ginosko (to know).',
  '[L4] Mary states she knew not a man.',
].join('\n');

const DR2 = [
  'Challenge reply in Round 2.',
  '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  '[L2] G4690 sperma (seed).',
  '[L4] Davidic flesh requires seed from David.',
  '',
  'UNSUPPORTED-L4 PREMISES',
  '1. LINK 1: "Mary was a virgin before the birth."',
  'PRESSED WITH:',
  'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" -- MEANS: Present tense speaks of her state at that hour. -- [L2] G1097 ginosko (to know)',
  '',
  '2. LINK 2: "Christ had no biological human father."',
  'PRESSED WITH:',
  'Acts 2:30 "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" -- MEANS: Flesh proceeds from David loins. -- [L2] G3751 osphys (loin)',
  '',
  'PREMISE COUNT: 2',
].join('\n');

const DEFENDER_LINKS_CLEAN = [
  'MY KEYSTONE, AS DECLARED:',
  'Christ had no biological human father (Matthew 1:20).',
  '',
  '## LINK 1: SUPPORTED',
  '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
  '[L2] G1097 ginosko (to know).',
  '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
  '[L4] Mary states she knew not a man when the conception is announced.',
  '',
  '## LINK 2: SUPPORTED',
  '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
  '[L2] G1080 gennao (beget).',
  '[L3] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee:"',
  '[L4] The begetting is stated as of the Holy Ghost.',
].join('\n');

function makeCr3WithList(pressListBlock: string, linksPrefix: string = DEFENDER_LINKS_CLEAN): string {
  return `${linksPrefix}\n\n${pressListBlock}`;
}

const seat = (name: string, fam: string, api_model: string) => ({
  seat: name,
  fam,
  family: fam,
  api_model,
  active: true,
  max_tokens: 32000,
});

function makeCp(roundsOverride: Partial<DebateCheckpoint['rounds']> = {}): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'sonnet', profile: 'plain' },
    challenger: { engine: 'terra', profile: 'plain' },
  } as Parameters<typeof createInitialCheckpoint>[0]);
  cp.seats = {
    defender: seat('sonnet', 'anthropic', 'claude-sonnet-5-5'),
    challenger: seat('terra', 'openai', 'gpt-6.1-terra'),
    judges: [seat('spark', 'meta', 'meta-llama/muse-spark-1.3')],
    alternates: [],
  } as unknown as DebateCheckpoint['seats'];
  cp.arsenal = { oracle_side: null, guards: [], conclusions: [], tensions: [] } as unknown as DebateCheckpoint['arsenal'];
  cp.rounds = {
    ...cp.rounds,
    CR1,
    DR1,
    CR2,
    DR2,
    ...roundsOverride,
  };
  cp.stage_cursor = 'ROUND_D3';
  return cp;
}

function mockTransports(replyText: string): { transports: OrchestratorTransports; calls: Array<{ stage: string; messages: Array<{ role: string; content: string }> }> } {
  const calls: Array<{ stage: string; messages: Array<{ role: string; content: string }> }> = [];
  const transports = {
    db: {
      readVersesByRefs: async (refs: Array<Record<string, unknown>>) => refs.map(r => ({ ...r, text: 'words' })),
      readVersesForTopic: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    },
    drive: { createTextFile: async () => ({ fileId: 'x', name: 'x' }) },
    llm: {
      async call(req: { stage: string; messages: Array<{ role: string; content: string }> }) {
        calls.push({ stage: req.stage, messages: req.messages });
        return {
          text: replyText,
          prompt_tokens: 10,
          completion_tokens: 10,
          finish_reason: 'stop',
          ms: 1,
        };
      },
    },
  } as unknown as OrchestratorTransports;
  return { transports, calls };
}

test('T1 (WALL-22347 2a): switch default OFF vs ON and exact letter-for-letter singular and plural return words', async () => {
  const cr3OneUnnamed = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found with child before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. The inference that Joseph begat Christ: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
  ].join('\n'));

  // Default OFF (unset): zero return
  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: undefined, PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, async () => {
    assert.equal(cr3UnlinkedPressAskOnceOn(), false);
    const { transports } = mockTransports(cr3OneUnnamed);
    const out = await stageSingleRound(makeCp(), transports, 'D3');
    assert.equal(out.stage_cursor, 'ROUND_C3');
    assert.equal(out.pending_round_retry, null);
  });

  // Explicit OFF ('false'): zero return
  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: 'false', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, async () => {
    const { transports } = mockTransports(cr3OneUnnamed);
    const out = await stageSingleRound(makeCp(), transports, 'D3');
    assert.equal(out.stage_cursor, 'ROUND_C3');
    assert.equal(out.pending_round_retry, null);
  });

  // ON: exact singular wording
  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, async () => {
    assert.equal(cr3UnlinkedPressAskOnceOn(), true);
    const { transports } = mockTransports(cr3OneUnnamed);
    const out = await stageSingleRound(makeCp(), transports, 'D3');
    assert.equal(out.stage_cursor, 'ROUND_D3B');
    assert.ok(out.pending_round_retry);
    assert.ok(out.pending_round_retry.resend_reasons.includes('CR3_UNLINKED_PRESS'));
    const expectedSingular =
      "Entry 2 names no link. After its number, begin each entry with LINK C<number>: for the Challenger's link it presses, or LINK none: when it presses no link. Change nothing else in the list.";
    assert.equal(cr3UnlinkedPressReturnNote([2]), expectedSingular);
    assert.ok(out.pending_round_retry.retry_user_msg.content.includes(expectedSingular));
  });

  // Exact plural wording
  const expectedPlural =
    "Entries 1, 4 name no link. After its number, begin each entry with LINK C<number>: for the Challenger's link it presses, or LINK none: when it presses no link. Change nothing else in the list.";
  assert.equal(cr3UnlinkedPressReturnNote([4, 1, 4]), expectedPlural);
});

test('T2 (Rule 4 & WALL-22347 2b): right cases pass with 0 return; wrong cases (unlabeled, quoted-only C1, out-of-range prose C9, Defender-scoped D1, PROVEN IN [CR2]) trigger return', async () => {
  const dr1Four = [
    'Opening.',
    '## DECLARED CHAIN',
    '1. C1: Seed of David (Romans 1:3). Footing: [L1] Romans 1:3, [L2] G4690.',
    '2. C2: House of David (Luke 1:27). Footing: [L1] Luke 1:27, [L2] G3624.',
    '3. C3: Espousal (Matthew 1:19). Footing: [L1] Matthew 1:19, [L2] G435.',
    '4. C4: KEYSTONE: Joseph was the biological father (Luke 2:48). Footing: [L1] Luke 2:48, [L3] Acts 2:30.',
  ].join('\n');

  const cr3AllNamed = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: "Seed of David."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found with child before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. LINK none: "Objection to D1."',
    'PRESSED WITH:',
    'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: Conception is of the Holy Ghost. -- [L2] G1080 gennao (beget)',
    '',
    '3. The act floats; it props C3. "Joseph knew her."',
    'PRESSED WITH:',
    'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" -- MEANS: Knew not a man. -- PROVEN IN [CR2]',
    '',
    '4. The seed line (C1, C4): "Joseph was the biological father."',
    'PRESSED WITH:',
    'Luke 3:23 "being (as was supposed) the son of Joseph" -- MEANS: Supposed son. -- [L2] G3543 nomizo (suppose)',
    '',
    '5. LINK 5: "Explicit head even out-of-range (matches my8yhaww, never guessed)."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son" -- MEANS: Withheld knowing. -- [L2] G1097 ginosko (to know)',
    '',
    '6. Unnamed entry with no pressed verses.',
    'PRESSED WITH: none',
  ].join('\n'));

  assert.deepEqual(findUnlinkedCr3PremiseEntries({ CR1, DR1: dr1Four, CR2, DR2, CR3: cr3AllNamed }), []);

  // No declared Challenger chain in DR1 -> never triggers
  const cr3Unnamed = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. "Some claim."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
  ].join('\n'));
  assert.deepEqual(findUnlinkedCr3PremiseEntries({ CR1, DR1: 'Opening challenge with no chain.', CR2, DR2, CR3: cr3Unnamed }), []);

  // Wrong cases: (1) C1 only inside quotes, (2) out-of-range prose props C9, (3) against C1 / props D2, (4) PROVEN IN [CR2] unnamed
  const cr3Wrong = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. Quoted-only label: "As C1 states, seed of David."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. Out-of-range prose props C9: "Some claim."',
    'PRESSED WITH:',
    'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: Conception is of the Holy Ghost. -- [L2] G1080 gennao (beget)',
    '',
    '3. Defender-scoped prose props D2 and against C1: "Some claim."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son" -- MEANS: Withheld knowing. -- [L2] G1097 ginosko (to know)',
    '',
    '4. Unnamed entry proven only by reference to CR2: "Some claim."',
    'PRESSED WITH:',
    'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" -- MEANS: Knew not a man. -- PROVEN IN [CR2]',
  ].join('\n'));
  assert.deepEqual(findUnlinkedCr3PremiseEntries({ CR1, DR1: dr1Four, CR2, DR2, CR3: cr3Wrong }), [1, 2, 3, 4]);
});

test('T3 (W1 required): one return only; reply naming all accepted; reply still leaving one out accepted once and treated as today', async () => {
  const cr3First = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. The seed claim floats: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. The biological-father claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
  ].join('\n'));

  const cr3ReplyAllNamed = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: The seed claim floats: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. LINK C2: The biological-father claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
  ].join('\n'));

  const cr3ReplyStillOneOut = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: The seed claim floats: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. The biological-father claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
  ].join('\n'));

  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, async () => {
    const step1 = await stageSingleRound(makeCp(), mockTransports(cr3First).transports, 'D3');
    assert.equal(step1.stage_cursor, 'ROUND_D3B');
    assert.ok(step1.pending_round_retry!.retry_user_msg.content.includes('Entries 1, 2 name no link.'));

    // Reply naming all -> accepted, advances cleanly to ROUND_C3
    const step2All = await stageSingleRoundRetry(step1, mockTransports(cr3ReplyAllNamed).transports, 'D3');
    assert.equal(step2All.stage_cursor, 'ROUND_C3');
    assert.equal(step2All.pending_round_retry, null);
    assert.ok(step2All.rounds.CR3!.includes('1. LINK C1:'));
    assert.ok(step2All.rounds.CR3!.includes('2. LINK C2:'));

    // Reply leaving entry 2 still unnamed -> ONE return only (advances to ROUND_C3), treated as today
    const step2Partial = await stageSingleRoundRetry(step1, mockTransports(cr3ReplyStillOneOut).transports, 'D3');
    assert.equal(step2Partial.stage_cursor, 'ROUND_C3');
    assert.equal(step2Partial.pending_round_retry, null);
    assert.ok(step2Partial.rounds.CR3!.includes('1. LINK C1:'));
    const cl = extractCanonicalChecklist({ ...step2Partial.rounds, DR3: '' });
    const chalCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
    assert.equal(chalCols.length, 2, 'Still-unnamed entry 2 is treated as today and never dropped');
    assert.equal(chalCols[0].chal_link, 'C1');
    assert.equal(chalCols[1].chal_link, 'C2');
  });
});

test('T4 (W1 required & WALL-22336 B 2): shorter retry press list (fewer entries, fewer verses, or fewer proven verses) is rejected; co-occurring mended LINK 1..N is preserved', async () => {
  const firstList = [
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. The seed claim floats: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: Conception is of the Holy Ghost. -- [L2] G1080 gennao (beget)',
    '',
    '2. The biological-father claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
  ].join('\n');
  const firstCr3 = makeCr3WithList(firstList);

  // 4a: Fewer entries (dropped entry 2)
  const retryFewerEntries = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: The seed claim floats: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: Conception is of the Holy Ghost. -- [L2] G1080 gennao (beget)',
  ].join('\n'));
  const gEntries = guardCr3PressListNotShrunk(firstCr3, retryFewerEntries, { CR1, DR1, CR2, DR2 });
  assert.equal(gEntries.preserved, true);
  assert.ok(gEntries.text.includes('Matthew 1:25'));
  assert.ok(!gEntries.text.includes('1. LINK C1:'), 'Original press list kept whole');

  // 4b: Same 2 entries, fewer pressed verses (dropped Matthew 1:20)
  const retryFewerVerses = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: The seed claim floats: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. LINK C2: The biological-father claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
  ].join('\n'));
  const gVerses = guardCr3PressListNotShrunk(firstCr3, retryFewerVerses, { CR1, DR1, CR2, DR2 });
  assert.equal(gVerses.preserved, true);
  assert.ok(gVerses.text.includes('Matthew 1:20'));

  // 4c: Same 3 verses, 1 stripped of [L2] -> fewer proven verses
  const retryUnprovenVerse = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: The seed claim floats: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together.',
    'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: Conception is of the Holy Ghost. -- [L2] G1080 gennao (beget)',
    '',
    '2. LINK C2: The biological-father claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
  ].join('\n'));
  const gProven = guardCr3PressListNotShrunk(firstCr3, retryUnprovenVerse, { CR1, DR1, CR2, DR2 });
  assert.equal(gProven.preserved, true);
  assert.ok(gProven.text.includes('G4905 synerchomai'));

  // 4d: End-to-end ROUND_D3B where BAR co-occurs with CR3_UNLINKED_PRESS: retry fixes LINK 1 BAR
  //     AND drops press entry 2 -> mended LINK 1..2 is KEPT and original 2-entry press list is KEPT!
  const linksWithBarredMove = DEFENDER_LINKS_CLEAN.replace(
    '[L4] Mary states she knew not a man when the conception is announced.',
    '[L4] The text does not name Joseph as father here, and Mary states she knew not a man.',
  );
  const linksFixedInRetry = DEFENDER_LINKS_CLEAN.replace(
    '[L4] Mary states she knew not a man when the conception is announced.',
    '[L4] MENDED_LINK_1_BODY: Luke 1:34 states Mary knew not a man and Luke 1:35 names the Holy Ghost.',
  );
  const firstWithBar = makeCr3WithList(firstList, linksWithBarredMove);
  const retryFixedBarButShrunkList = makeCr3WithList(
    [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. LINK C1: The seed claim floats: "Christ was made of the seed of David according to the flesh."',
      'PRESSED WITH:',
      'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    ].join('\n'),
    linksFixedInRetry,
  );

  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, async () => {
    const s1 = await stageSingleRound(makeCp(), mockTransports(firstWithBar).transports, 'D3');
    assert.equal(s1.stage_cursor, 'ROUND_D3B');
    assert.ok(s1.pending_round_retry!.resend_reasons.includes('BAR'));
    assert.ok(s1.pending_round_retry!.resend_reasons.includes('CR3_UNLINKED_PRESS'));

    const s2 = await stageSingleRoundRetry(s1, mockTransports(retryFixedBarButShrunkList).transports, 'D3');
    assert.equal(s2.stage_cursor, 'ROUND_C3');
    assert.ok(s2.rounds.CR3!.includes('MENDED_LINK_1_BODY'), 'Co-occurring mended LINK 1..N must NOT be lost');
    assert.ok(!s2.rounds.CR3!.includes('[VOID (pkgBAR)'), 'Mended LINK 1 must not be struck');
    assert.ok(s2.rounds.CR3!.includes('Matthew 1:25'), 'Original 2-entry / 3-verse press list must be kept');
    assert.ok(s2.rounds.CR3!.includes('Matthew 1:20'), 'Original pressed verse must be kept');
  });
});

test('T5 (WALL-22347 2b): PRESS_LIST_UNREAD heading return always goes first (never stacked with CR3_UNLINKED_PRESS)', async () => {
  const cr3BadHeading = makeCr3WithList([
    "CHALLENGER'S PREMISE LIST",
    '1. Unnamed premise: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
  ].join('\n'));

  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, async () => {
    const out = await stageSingleRound(makeCp(), mockTransports(cr3BadHeading).transports, 'D3');
    assert.equal(out.stage_cursor, 'ROUND_D3B');
    assert.ok(out.pending_round_retry!.resend_reasons.includes('PRESS_LIST_UNREAD'));
    assert.ok(!out.pending_round_retry!.resend_reasons.includes('CR3_UNLINKED_PRESS'));
  });
});

test('T6 (WALL-22347 2c): LINK none: lies on no link and has no collision row of its own while its pressed verses stay', () => {
  const cr3WithNone = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. LINK none: "Objection to D1 that presses no Challenger chain link."',
    'PRESSED WITH:',
    'Leviticus 19:19 "Ye shall keep my statutes." -- MEANS: Statute objection. -- [L2] H2708 chuqqah (statute)',
  ].join('\n'));

  const cl = extractCanonicalChecklist({ CR1, DR1, CR2, DR2, CR3: cr3WithNone, DR3: '' });
  const chalCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
  assert.equal(chalCols.length, 1, 'LINK none: entry has no collision row of its own');
  assert.equal(chalCols[0].chal_link, 'C1');

  const levVerse = cl.pressed_verses.find(v => v.side === 'CHALLENGER' && /Leviticus 19:19/i.test(v.verse));
  assert.ok(levVerse, 'LINK none: pressed verse MUST stay in pressed_verses');
  assert.equal(levVerse!.target_link, 'UNLINKED_C');
  assert.ok(cl.skipped_unlinked.some(n => /CR3 premise 2/.test(n) && /link=NONE/i.test(n)));

  // Missed-press link fail check never fails a link for UNLINKED_C
  const chalPresses = pressesOnChallengerLinks(cl);
  assert.equal(chalPresses.some(p => /Leviticus 19:19/i.test(p.verse)), false, 'UNLINKED_C excluded from link-failing presses');
  const missed = challengerLinksWithMissedPress(
    [
      {
        id: levVerse!.id,
        side: 'CHALLENGER',
        verse: levVerse!.verse,
        grade: 'MISSES',
      },
    ],
    chalPresses,
    (a, b) => a.toLowerCase().trim() === b.toLowerCase().trim(),
  );
  assert.equal(missed.size, 0);
});

test('T7 (Rules 5 & 6): keystone C2 tested separately and followed end-to-end through ROUND_D3B -> next round [DR3] -> checklist -> winner', async () => {
  const cr3Before = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. The keystone claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
    '',
    '3. Side objection to D1: "God statute objection."',
    'PRESSED WITH:',
    'Leviticus 19:19 "Ye shall keep my statutes." -- MEANS: Statute objection. -- [L2] H2708 chuqqah (statute)',
  ].join('\n'));

  const cr3After = makeCr3WithList([
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. LINK C2: The keystone claim floats: "Joseph was the biological father of Christ."',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
    '',
    '3. LINK none: Side objection to D1: "God statute objection."',
    'PRESSED WITH:',
    'Leviticus 19:19 "Ye shall keep my statutes." -- MEANS: Statute objection. -- [L2] H2708 chuqqah (statute)',
  ].join('\n'));

  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true', KEYSTONE_FROZEN_ENABLED: 'true' }, async () => {
    const s1 = await stageSingleRound(makeCp(), mockTransports(cr3Before).transports, 'D3');
    assert.equal(s1.stage_cursor, 'ROUND_D3B');
    assert.ok(s1.pending_round_retry!.retry_user_msg.content.includes('Entries 2, 3 name no link.'));

    const s2 = await stageSingleRoundRetry(s1, mockTransports(cr3After).transports, 'D3');
    assert.equal(s2.stage_cursor, 'ROUND_C3');

    // Follow to next round [DR3] prompt extras
    const extrasC3 = computeRoundPromptExtras('C3', s2.rounds, '', false).extras;
    assert.ok(extrasC3.pv?.includes('Matthew 1:25'), 'Next round [DR3] receives keystone press verse');
    assert.ok(extrasC3.pv?.includes('Leviticus 19:19'), 'Next round [DR3] still receives LINK none: verse');

    // Follow to canonical checklist
    const cl = extractCanonicalChecklist({ ...s2.rounds, DR3: '' });
    const chalKeystone = cl.challenger_links.find(l => l.is_keystone);
    assert.equal(chalKeystone?.id, 'C2');
    const chalCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
    assert.deepEqual(chalCols.map(c => c.chal_link), ['C1', 'C2']);
    const levCheck = cl.pressed_verses.find(v => v.side === 'CHALLENGER' && /Leviticus 19:19/i.test(v.verse));
    assert.equal(levCheck?.target_link, 'UNLINKED_C');

    // Follow to final winner via deriveSeatOutcome:
    // (a) Keystone C2 broken -> chal_keystone='BROKEN', verdict_tag='HELD', result_word='DEFENDER WINS'
    const baseLinks = [
      ...cl.defender_links.map(l => ({ id: l.id, side: 'DEFENDER' as const, is_keystone: l.is_keystone, grade: 'STANDS' as const, reason: 'Stands.' })),
      ...cl.challenger_links.map(l => ({ id: l.id, side: 'CHALLENGER' as const, is_keystone: l.is_keystone, grade: 'STANDS' as const, reason: 'Stands.' })),
    ];
    const brokenKeystoneLedger: VerdictLedger = {
      judge_seat: 'sol',
      answer_checks: cl.pressed_verses.map(v => ({
        id: v.id,
        side: v.side,
        verse: v.verse,
        grade: 'MEETS' as const,
        reason: 'Met.',
      })),
      collisions: cl.collisions.map(c => ({
        id: c.id,
        target_side: c.target_side,
        def_link: c.def_link,
        chal_link: c.chal_link,
        grade: c.target_side === 'CHALLENGER' && c.chal_link === 'C2' ? ('CHALLENGER_LINK_BROKEN' as const) : ('STANDS' as const),
        reason: c.chal_link === 'C2' ? 'Keystone C2 broken.' : 'Stands.',
      })),
      links: baseLinks.map(l =>
        l.id === 'C2' ? { ...l, grade: 'CHALLENGER_LINK_BROKEN' as const, reason: 'Keystone C2 broken.' } : l,
      ),
      contradictions: [],
    };
    const brokenOutcome = deriveSeatOutcome(brokenKeystoneLedger, { checklist: cl });
    assert.equal(brokenOutcome.chal_keystone, 'BROKEN');
    assert.equal(brokenOutcome.verdict_tag, 'HELD');
    assert.equal(brokenOutcome.result_word, 'DEFENDER WINS');

    // (b) When C2 stands and only the LINK none: verse (Leviticus 19:19, UNLINKED_C) is MISSES,
    //     C2 stays STANDS and Challenger stays SELF-SUPPORTED (0 failed links).
    const linkNoneMissedLedger: VerdictLedger = {
      judge_seat: 'sol',
      answer_checks: cl.pressed_verses.map(v => ({
        id: v.id,
        side: v.side,
        verse: v.verse,
        grade: v.side === 'CHALLENGER' && /Leviticus 19:19/i.test(v.verse) ? ('MISSES' as const) : ('MEETS' as const),
        reason: /Leviticus 19:19/i.test(v.verse) ? 'Missed.' : 'Met.',
      })),
      collisions: cl.collisions.map(c => ({
        id: c.id,
        target_side: c.target_side,
        def_link: c.def_link,
        chal_link: c.chal_link,
        grade: 'STANDS' as const,
        reason: 'Stands.',
      })),
      links: baseLinks,
      contradictions: [],
    };
    const heldOutcome = deriveSeatOutcome(linkNoneMissedLedger, { checklist: cl });
    assert.equal(heldOutcome.chal_keystone, 'STANDS');
    assert.equal(heldOutcome.challenge_standing, 'UNBROKEN');
    assert.equal(heldOutcome.chal_breakdown.total, 0);
  });
});

test('T8 (Rule 4 & WALL-22347 2d): Challenger [DR2] path is 100% unchanged when switch is ON', async () => {
  const dr2Unnamed = [
    'MY KEYSTONE, AS DECLARED:',
    'Joseph was the biological father of Christ (Luke 2:48).',
    '',
    'Challenge reply in Round 2.',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L2] G4690 sperma (seed).',
    '[L3] Acts 2:30 "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
    '[L4] Davidic flesh requires seed from David.',
    '',
    'UNSUPPORTED-L4 PREMISES',
    '1. Unnamed premise in DR2: "Mary was a virgin before the birth."',
    'PRESSED WITH:',
    'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" -- MEANS: Present tense speaks of her state at that hour. -- [L2] G1097 ginosko (to know)',
    '',
    'PREMISE COUNT: 1',
  ].join('\n');

  const cpC2 = makeCp({ DR2: undefined });
  cpC2.stage_cursor = 'ROUND_C2';
  cpC2.rounds = { CR1, DR1, CR2 };

  await withEnv({ CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED: 'true', PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'true' }, async () => {
    const out = await stageSingleRound(cpC2, mockTransports(dr2Unnamed).transports, 'C2');
    assert.ok(!out.pending_round_retry?.resend_reasons.includes('CR3_UNLINKED_PRESS'));
    assert.equal(out.stage_cursor, 'MID_DEBATE_GRANTS_R2');
  });
});

test('T9 (Rule 1 & WALL-22347 2e): parsePremiseVerseListBlock uses first heading at BOTH callers (D3 from DR2 and C3 from CR3)', async () => {
  const dr2DoubleHeading = [
    'UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: "First list claim."',
    'PRESSED WITH:',
    'Philippians 3:5 "Circumcised the eighth day" -- MEANS: Lineage. -- [L2] G1445 hebraios (Hebrew)',
    'Ephesians 2:12 "aliens from the commonwealth of Israel" -- MEANS: Commonwealth. -- [L2] G4174 politeia (citizenship)',
    '',
    'UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: "Second list claim."',
    'PRESSED WITH:',
    'Romans 1:3 "made of the seed of David according to the flesh" -- MEANS: Seed. -- [L2] G4690 sperma (seed)',
    'PREMISE COUNT: 1',
  ].join('\n');

  const cr3DoubleHeading = [
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: "First CR3 list claim."',
    'PRESSED WITH:',
    'Galatians 1:6 "I marvel that ye are so soon removed" -- MEANS: Removed. -- [L2] G3346 metatithemi (transfer)',
    '',
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: "Second CR3 list claim."',
    'PRESSED WITH:',
    'Matthew 1:20 "of the Holy Ghost" -- MEANS: Holy Ghost. -- [L2] G1080 gennao (beget)',
  ].join('\n');

  for (const env of [
    { PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'false', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'false' },
    { PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' },
  ]) {
    await withEnv(env, () => {
      const d3Extras = computeRoundPromptExtras('D3', { DR2: dr2DoubleHeading }, '', false).extras;
      assert.ok(d3Extras.pv?.includes('Philippians 3:5'), 'D3 caller preserves first list verses');
      assert.ok(d3Extras.pv?.includes('Ephesians 2:12'), 'D3 caller preserves first list verses');
      assert.ok(d3Extras.pv?.includes('Romans 1:3'), 'D3 caller still includes subsequent lines before PREMISE COUNT');

      const c3Extras = computeRoundPromptExtras('C3', { CR3: cr3DoubleHeading }, '', false).extras;
      assert.ok(c3Extras.pv?.includes('Galatians 1:6'), 'C3 caller preserves first list verses');
      assert.ok(c3Extras.pv?.includes('Matthew 1:20'), 'C3 caller still includes subsequent lines');
    });
  }

  // With shape ON, mid-sentence prose mentioning UNSUPPORTED-L4 PREMISES before the real heading is ignored
  const dr2ProseThenHeading = [
    'In my UNSUPPORTED-L4 PREMISES below I will show Romans 1:3.',
    '',
    '## UNSUPPORATED-L4 PREMISES',
    '1. LINK 1: "Real heading claim."',
    'PRESSED WITH:',
    'Acts 2:30 "of the fruit of his loins" -- MEANS: Loins. -- [L2] G3751 osphys (loin)',
    'PREMISE COUNT: 1',
  ].join('\n');
  await withEnv({ PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, () => {
    const d3Extras = computeRoundPromptExtras('D3', { DR2: dr2ProseThenHeading }, '', false).extras;
    assert.ok(d3Extras.pv?.includes('Acts 2:30'));
    assert.ok(!d3Extras.pv?.includes('Romans 1:3'));
  });
});

test('T10 (Rule 1): shared findExplicitChallengerLinkInPremiseHeader matches Step 1 rules cleanly', () => {
  const valid = new Set(['C1', 'C2', 'C3', 'C4']);
  assert.equal(findExplicitChallengerLinkInPremiseHeader('1. The step floats; it props C3. "Quote"', valid), 'C3');
  assert.equal(findExplicitChallengerLinkInPremiseHeader('1. The seed rows (C1, C3): "Quote"', valid), 'C1');
  assert.equal(findExplicitChallengerLinkInPremiseHeader("1. Targets challenger's LINK 4: \"Quote\"", valid), 'C4');
  assert.equal(findExplicitChallengerLinkInPremiseHeader('1. "In C2 I argued..."', valid), null);
  assert.equal(findExplicitChallengerLinkInPremiseHeader('1. Props C9 outside quotes: "Quote"', valid), null);
  assert.equal(findExplicitChallengerLinkInPremiseHeader('1. Props D2 and against C3: "Quote"', valid), null);
  assert.equal(findExplicitChallengerLinkInPremiseHeader('1. My C1 is untouched: "Quote"', valid), null);
  assert.equal(findExplicitChallengerLinkInPremiseHeader('1. Props CK: "Quote"', new Set(['C1', 'CK'])), 'CK');
});
