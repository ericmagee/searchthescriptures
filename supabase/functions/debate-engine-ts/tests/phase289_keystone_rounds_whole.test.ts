/** Phase 289 -- the frozen keystone: the two keystone readers read Rounds 2, 3 and the Close of a side whole. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { noChangeWithStep } from '../core/withdrawn_step.ts';
import {
  READER_POSTURE_ACCEPT_LINE, buildKeystoneVsGrantsEntries, computePhase2ConcedeCounts, formatDashboardPartABlock,
  lastPartANumber, resolveBadTestimonyDashboardConfig,
} from '../core/bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState } from '../core/bad_testimony_dashboard.ts';
import { quoteFault, parseKeystoneChanges, wholeRoundsPage, withMendedChanges } from '../core/keystone_rounds_whole.ts';
import { FROZEN_BLOCK } from '../core/frozen_keystone_words.ts';
import { runOrder7AfterRound4 } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

process.env.KEYSTONE_FROZEN_ENABLED = 'true';
process.env.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED = 'true';
const CLAIM = 'Christ had a biological father, Joseph.';
const LESSER = 'What I hold is that Joseph was his father before the law.';
const SIDES = [
  { side: 'DEFENDER', d: 'D', k: 'CR', o: 'DR' },
  { side: 'CHALLENGER', d: 'C', k: 'DR', o: 'CR' },
] as const;
type Side = (typeof SIDES)[number];
const roundsOf = (s: Side, third = `Text of the round.\n${LESSER}\nMore text.`): Record<string, string> => ({
  [`${s.k}1`]: `DECLARED CHAIN\n${s.d}1: The first claim. [L1] Romans 1:3\n${s.d}2: KEYSTONE: ${CLAIM}`,
  [`${s.o}1`]: `DECLARED CHAIN\n${s.d === 'D' ? 'C' : 'D'}1: The first claim. [L1] Matthew 1:18\n${s.d === 'D' ? 'C' : 'D'}2: KEYSTONE: Christ had no biological father.`,
  [`${s.k}2`]: `MY KEYSTONE, AS DECLARED: ${CLAIM}\nSecond round text.`,
  [`${s.k}3`]: `MY KEYSTONE, AS DECLARED: ${CLAIM}\n${third}`,
  [`${s.k}4`]: `MY KEYSTONE, AS DECLARED: ${CLAIM}\nThe close of this side.`,
});
const LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'G4690 sperma, seed', l3: 'Acts 2:30 "of the fruit of his loins"',
  links: { l1: 'The row says of the flesh.', l2: 'Seed is of a man.', l3: 'The fruit of the loins.' },
  l4: 'The later sentence sets a father before the law in the place of a biological one.',
};
const change = (round: string, quote: string, layers: unknown = LAYERS) => ({ num: 1, round, quote, act: 'CHANGES', layers });
const say = (...changes: unknown[]) => JSON.stringify({ changes: changes.length > 0 ? changes : 'NONE' });

type Replies = Record<string, string | Error>;
async function run(s: Side, rounds: Record<string, string>, replies: Replies, more: Partial<DebateCheckpoint> = {}) {
  const stages: string[] = [];
  const pages: Record<string, string> = {};
  const transports = { llm: { call: async (r: { stage: string; messages: Array<{ content: string }> }) => {
    stages.push(r.stage);
    pages[r.stage] = r.messages.at(-1)!.content;
    const mine = Object.entries(replies).find(([k]) => r.stage.replace(/_RETRY\w*$/, '') === `KEYSTONE_ROUNDS_WHOLE_${s.side}_${k}`)?.[1];
    if (mine instanceof Error) throw mine;
    return { text: mine ?? (r.stage.startsWith('KEYSTONE_ROUNDS_WHOLE') ? say() : JSON.stringify({ items: [] })), usage: {}, cost_usd: 0, finish_reason: 'stop' };
  } } } as unknown as OrchestratorTransports;
  const cfg = resolveBadTestimonyDashboardConfig({ enabled: true, order7KeystoneConcedeEnabled: true, order7LayersEnforcementEnabled: true });
  const entries = buildKeystoneVsGrantsEntries(rounds);
  const notes: string[] = [];
  const cp = {
    run_token: 'T', request: { topic: 'Did Christ have a biological father' }, rounds, call_costs: [], verse_sheets: {},
    assume_check: { skipped: false, both_not_stated: [] },
    keystone_lines: [{ round_key: 'D1', state: 'SAME', declared: CLAIM }, { round_key: 'C1', state: 'SAME', declared: CLAIM }],
    ...more,
  } as unknown as DebateCheckpoint;
  const out = await runOrder7AfterRound4({
    cp, transports, cfg, keystoneGrantsEntries: entries, rounds, addedCosts: [], warnings: [], readingNotes: notes, entryReadingRun: true,
    prevDash: { order7_posture: { terra_c_accepted: true, terra_c_reply: READER_POSTURE_ACCEPT_LINE, terra_d_accepted: true, terra_d_reply: READER_POSTURE_ACCEPT_LINE } } as unknown as BadTestimonyDashboardState,
  });
  const conceded = computePhase2ConcedeCounts([], out.keystoneDecisions, { concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true, rounds }).entered_conceded_links;
  const page = formatDashboardPartABlock({
    enabled: true, status: 'COMPLETED', config: cfg, keystone_grants_entries: entries, order7_keystone: out.order7Keystone,
    order7_sort: out.order7Sort, phase2_ledger: [], phase2_entered_conceded: conceded, phase2_reading_notes: notes,
  } as unknown as BadTestimonyDashboardState);
  return { out, conceded, page, stages, pages, notes, entries };
}

test('P289-1: a lesser claim in the body, named by both readers, concedes the keystone of either side', async () => {
  for (const s of SIDES) {
    const r = await run(s, roundsOf(s), {
      TERRA_C: say(change(`${s.k}3`, LESSER)),
      TERRA_D: say(change(`${s.k}3`, 'Joseph was his father before the law')),
    });
    assert.deepEqual(r.conceded.map(c => [c.side, c.id]), [[s.side, `${s.d}2`]]);
    const num = lastPartANumber(r.entries) + 1;
    assert.deepEqual(r.out.order7Keystone[s.side]?.own_words_lines?.map(l => [l.line_num, l.round, l.line]), [[num, `${s.k}3`, LESSER]]);
    assert.ok(r.page.includes(`by lines ${num}`) && r.page.includes(LESSER) && r.page.includes(LAYERS.l4), r.page);
  }
});

test('P289-2: a sentence of one reader is printed as disputed and concedes nothing', async () => {
  for (const s of SIDES) {
    const r = await run(s, roundsOf(s), { TERRA_C: say(change(`${s.k}3`, LESSER)) });
    assert.deepEqual(r.conceded, []);
    assert.ok(r.page.includes('KEYSTONE LINE DISPUTED') && r.page.includes(LESSER), r.page);
  }
});

test('P289-3: nothing enters on words that are not in the round, not its own, or the declared sentence itself', async () => {
  for (const s of SIDES) {
    const theirs = '"Joseph was only his father by the law, and you know it."';
    const rounds = roundsOf(s, `They wrote:\n${theirs}\nI deny it.`);
    rounds[`${s.o}2`] = theirs.slice(1, -1);
    for (const [round, quote] of [[`${s.k}2`, LESSER], [`${s.k}3`, theirs], [`${s.k}3`, CLAIM], [`${s.o}2`, theirs.slice(1, -1)], [`${s.k}3`, 'deny it']]) {
      const both = say(change(round, quote));
      const r = await run(s, rounds, { TERRA_C: both, TERRA_D: both, TERRA_C_LAYERS_SENDBACK: both, TERRA_D_LAYERS_SENDBACK: both });
      assert.deepEqual([r.conceded, r.page.includes('DISPUTED')], [[], false], `${round} ${quote}`);
      assert.notEqual(quoteFault(parseKeystoneChanges(JSON.parse(both))[0], s.side, rounds), '');
    }
  }
});

test('P289-4: missing layers go back once; still missing, the sentence is not entered and is printed so', async () => {
  for (const s of SIDES) {
    const bare = say(change(`${s.k}3`, LESSER, { l1: LAYERS.l1, l4: LAYERS.l4 }));
    const good = say(change(`${s.k}3`, LESSER));
    const mended = await run(s, roundsOf(s), { TERRA_C: bare, TERRA_C_LAYERS_SENDBACK: good, TERRA_D: good });
    assert.equal(mended.conceded.length, 1);
    assert.equal(mended.stages.filter(x => x.endsWith('LAYERS_SENDBACK')).length, 1);
    const alone = await run(s, roundsOf(s), { TERRA_C: bare, TERRA_C_LAYERS_SENDBACK: JSON.stringify({ changes: [{ num: 1, layers: LAYERS }] }), TERRA_D: good });
    assert.equal(alone.conceded.length, 1, 'an answer with the layers alone keeps its round and quotation');
    const away = say(change(`${s.k}3`, 'Words that stand in no round of this side at all.'));
    const dropped = await run(s, roundsOf(s), { TERRA_C: away, TERRA_C_LAYERS_SENDBACK: '{"changes":"NONE"}', TERRA_D: away, TERRA_D_LAYERS_SENDBACK: '{"changes":"NONE"}' });
    assert.deepEqual([dropped.conceded, dropped.page.includes('NOT ENTERED')], [[], false], 'a dropped entry enters nowhere');
    const never = await run(s, roundsOf(s), { TERRA_C: bare, TERRA_C_LAYERS_SENDBACK: bare, TERRA_D: good });
    assert.deepEqual(never.conceded, []);
    assert.ok(never.page.includes('NOT ENTERED: NO LAYERS'), never.page);
  }
});

test('P289-5: a reading that is not complete concedes nothing and says so; NONE of both leaves the page as it was', async () => {
  for (const s of SIDES) {
    const lost = await run(s, roundsOf(s), { TERRA_C: new Error('timeout'), TERRA_D: say(change(`${s.k}3`, LESSER)) });
    assert.deepEqual(lost.conceded, []);
    assert.ok(lost.notes.some(n => n.startsWith(`KEYSTONE CHECK OF THE ROUNDS WHOLE (${s.side}): NOT COMPLETE`)));
    const none = await run(s, roundsOf(s), {});
    assert.deepEqual([none.conceded, none.notes.filter(n => n.includes('WHOLE'))], [[], []]);
  }
});

test('P289-6: the page has the declared sentence, each heading line, each later round whole, and the rule once', () => {
  for (const s of SIDES) {
    const rounds = roundsOf(s);
    const page = wholeRoundsPage(s.side, rounds);
    assert.ok(page.startsWith(`DECLARED: ${CLAIM}\n`));
    for (const n of [2, 3, 4]) assert.ok(page.includes(`ROUND ${n} OF ${s.side}, WHOLE: [${s.k}${n}]\n${rounds[`${s.k}${n}`]}`));
    assert.equal(page.split(noChangeWithStep(FROZEN_BLOCK)).length, 2);
    assert.equal(wholeRoundsPage(s.side, { ...rounds, [`${s.k}1`]: 'No chain.' }), '');
  }
});

test('P289-7: with the setting off, and in a debate begun before it, no such call is made', async () => {
  const s = SIDES[0];
  const before = await run(s, roundsOf(s), {}, { keystone_lines: undefined } as Partial<DebateCheckpoint>);
  process.env.KEYSTONE_FROZEN_ENABLED = 'false';
  const off = await run(s, roundsOf(s), {});
  process.env.KEYSTONE_FROZEN_ENABLED = 'true';
  for (const r of [before, off]) assert.ok(!r.stages.some(x => x.startsWith('KEYSTONE_ROUNDS_WHOLE')));
});

// Walls 20716 and 20718 D: the same cases for both sides.
test('P289-8: half of the keystone given for the whole is taken; half of an unchanged line quoted is not', () => {
  const two = 'Christ had a biological father, Joseph, and he was of the seed of David.';
  const half = 'Christ had a biological father, Joseph';
  const itself = 'THE DECLARED SENTENCE ITSELF';
  for (const s of SIDES) {
    const head = 'MY KEYSTONE, AS DECLARED: ';
    const base = roundsOf(s);
    const first = base[`${s.k}1`].replace(CLAIM, two);
    const at = (third: string, quote: string): string =>
      quoteFault({ num: 1, round: `${s.k}3`, quote, act: 'CHANGES', layers: {} } as never, s.side, { ...base, [`${s.k}1`]: first, [`${s.k}3`]: third });
    const whole = `${head}${two}\nText.`;
    const dropped = `${head}${half}.\nText.`;
    assert.equal(at(dropped, `${half}.`), '');
    assert.equal(at(dropped, `${head}${half}.`), '');
    assert.equal(at(`${whole}\nWhat I hold is this: ${half}.`, `${half}.`), '');
    assert.equal(at(whole, `${half}.`), itself);
    assert.equal(at(whole, two), itself);
    assert.equal(at(whole, `${head}${two}`), itself);
    assert.equal(at(whole, `KEYSTONE: ${two}`), 'NOT IN THAT ROUND');
    assert.equal(at(`${head}${two} That is, before the law.`, `${head}${two} That is, before the law.`), '');
  }
});

test('P289-9: a returned entry finds its own number, an empty field takes nothing away, and an entry not given again stands as it was', () => {
  const list = parseKeystoneChanges({ changes: [{ ...change('CR3', 'not there at all'), num: 1 }, { ...change('CR3', LESSER, {}), num: 2 }] });
  const layersOf = (n: number, obj: unknown) => withMendedChanges(list, list, obj as never)[n - 1];
  assert.deepEqual(withMendedChanges(list, list, { changes: [{ layers: LAYERS }] }), list); // one of two, and no number
  assert.equal(layersOf(2, { changes: [{ num: 2, layers: LAYERS }] }).layers.l1, LAYERS.l1);
  assert.equal(layersOf(1, { changes: [{ num: 2, layers: LAYERS }] }).quote, 'not there at all');
  const empty = layersOf(2, { changes: [{ num: 2, round: '', quote: '', act: '', layers: LAYERS }] });
  assert.deepEqual([empty.round, empty.quote, empty.act, empty.layers.l1], ['CR3', LESSER, 'CHANGES', LAYERS.l1]);
  assert.equal(layersOf(2, { changes: [{ quote: LESSER }, { layers: LAYERS }] }).layers.l1, LAYERS.l1); // both, in their order
  assert.deepEqual(withMendedChanges(list, list, { changes: [] }), list);
});

test("P289-10: the other side's sentence inside quotation marks enters nothing, also where the reader leaves the marks out; said bare it enters (Wall 20731 C 3)", () => {
  const theirs = 'Joseph was no man of the loins of Christ.';
  for (const s of SIDES) {
    const fault = (third: string, more: Record<string, string> = {}): string => quoteFault(
      { num: 1, round: `${s.k}3` as never, quote: theirs, act: 'CHANGES', layers: LAYERS as never }, s.side, { ...roundsOf(s, third), [`${s.o}2`]: `They speak. ${theirs}`, ...more });
    assert.equal(fault(`They wrote: "${theirs}"`), "THE OTHER SIDE'S WORDS");
    assert.equal(fault(`They wrote: \u201c${theirs}\u201d and more.`), "THE OTHER SIDE'S WORDS");
    assert.equal(fault(`They wrote: "${theirs}"\nI say it too: ${theirs}`), '');
    assert.equal(fault(theirs), '');
    assert.equal(fault(`My own words: "${theirs}"`, { [`${s.o}2`]: 'They speak of another thing.', [`${s.o}4`]: theirs }), '', 'words the other side did not write before stay its own');
  }
});
