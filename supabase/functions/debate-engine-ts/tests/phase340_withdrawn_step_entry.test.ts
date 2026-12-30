/**
 * Phase 340: A STEP TAKEN BACK, piece 2, the entry and its override (Wall 20279, 20318 E, 20326, 20396). Two readers, each
 * alone; both must say WITHDRAWN, name the link and find no cure. An OVERRIDE needs the Dashboard admin and the Enforcer.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import {
  applyP5ResponseUpdates,
  buildKeystoneVsGrantsEntries,
  collectPageNumberedItems,
  computePhase2ConcedeCounts,
  formatDashboardPartABlock,
  resolveBadTestimonyDashboardConfig,
  validateConcedeAnswersVsAcknowledgment,
  withNullSides,
  type BadTestimonyDashboardState,
  type BadTestimonyKeystoneGrantsEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import { concedesThatStand, parseConcedeAnswersArray, validateJudgeStatement, type CanonicalChecklist, type FourLayers, type JudgeConcedeAnswer } from '../core/verdict_ledger.ts';
import { STEP_HOLDS_A_CURE, STEP_IS_THE_LINE, STEP_READERS_WORDS } from '../core/withdrawn_step.ts';
import { openEntriesBefore, stepReadersPage, stepReportLines } from '../core/withdrawn_step_entry.ts';
import { checkOverrides, withFacts } from '../orchestrator/override_check.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type { CallCostEntry, DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';
import { readStepsTakenBack } from '../orchestrator/withdrawn_step.ts';

const ON: Record<string, string> = {
  WITHDRAWN_STEP_DEFENDER_ENABLED: 'true', WITHDRAWN_STEP_CHALLENGER_ENABLED: 'true', BAD_TESTIMONY_DASHBOARD_ENABLED: 'true', BAD_TESTIMONY_READINGS_ENABLED: 'true',
  BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED: 'true', BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true',
  OVERRIDE_KEYSTONE_FACT_ENABLED: 'true', OVERRIDE_TWO_APPROVERS_ENABLED: 'true', CIRCULAR_STEP_DRAFT5_ENABLED: 'true',
  JUDGES_LAYERS_RULE_ENABLED: 'true', CLASS2_LINK_QUESTION_ENABLED: 'true',
};
const ruleOff = (): void => { process.env.WITHDRAWN_STEP_DEFENDER_ENABLED = 'false'; process.env.WITHDRAWN_STEP_CHALLENGER_ENABLED = 'false'; };
const on = (name: string, fn: () => Promise<void> | void): void => {
  test(name, async () => {
    const before = Object.fromEntries(Object.keys(ON).map(k => [k, process.env[k]]));
    Object.assign(process.env, ON);
    try { await fn(); } finally {
      for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });
};

const ACTS = 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const ROMANS = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const LAYERS: FourLayers = {
  l1: `Acts 2:30 "${ACTS}"`, l2: 'osphys (G3751), the loin', l3: `Romans 1:3 "${ROMANS}"`,
  links: { l1: 'The oath is of the fruit of his loins.', l2: 'The word is of the body.', l3: 'The seed is according to the flesh.' },
  l4: 'The step laid on Acts 2:30 is given up whole.',
};
type Side = 'DEFENDER' | 'CHALLENGER';
const STEP = 'The oath of Acts 2:30 names the loins of David himself.';
const OTHER_STEP = 'The seed of Romans 1:3 is counted by the flesh.';
const WITHDRAW = 'I withdraw the step that the oath of Acts 2:30 names the loins of David himself.';

/** A side that lays STEP under its links 1 and 2 in Round 2 and takes it back in Round 3; `entries` were shown to it before. */
function made(side: Side, entries: Array<Partial<Phase2LedgerEntry>> = []) {
  const [R, L] = side === 'DEFENDER' ? ['CR', 'D'] : ['DR', 'C'];
  const cp = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3,
    bad_testimony_dashboard: { enabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true },
  } as DebateCheckpoint['request'], `p340-${side}`);
  cp.rounds = {
    CR1: 'DECLARED CHAIN:\nD1: Seed of David.\nD2: The oath.\nD3: Yes, he had a father.', DR1: 'DECLARED CHAIN:\nC1: Holy Ghost.\nC2: The sign.\nC3: No, he had none.',
    [`${R}2`]: `## LINK ${L}1\n[L1] Acts 2:30 "${ACTS}"\n[L4] ${STEP}\n\n## LINK ${L}2\n[L1] Romans 1:3 "${ROMANS}"\n[L4] ${STEP} ${OTHER_STEP}`,
    [`${R}3`]: `## LINK ${L}1\n${WITHDRAW}\nThe rest I keep.`,
    [`${R}4`]: `## LINK ${L}2\n${OTHER_STEP}`,
  } as DebateCheckpoint['rounds'];
  const links = [1, 2, 3].map(n => ({ id: `${L}${n}`, side, num: n, claim: ['The seed', 'The oath', 'The answer'][n - 1], is_keystone: n === 3 }));
  const checklist = { defender_links: side === 'DEFENDER' ? links : [], challenger_links: side === 'CHALLENGER' ? links : [], pressed_verses: [], collisions: [] } as unknown as CanonicalChecklist;
  cp.canonical_checklist = checklist;
  const ledger = entries.map((e, i) => ({
    num: i + 1, side, round: `${R}2`, entered_after_round: 2, line_pos_in_round: 0, link_id: `${L}1`, quote: STEP, class: 'CLASS 1', status: 'OPEN', count: 1,
    card: { l1_verse: 'Acts 2:30', l2_lexicon: {}, l3_support: 'NONE', l4_footing: {}, establishment: 'The step takes the answer as given.' },
    laid_in_rounds: [`${R}2`], laid_quotes: [STEP], ...e,
  })) as unknown as Phase2LedgerEntry[];
  const ke = [{ side, keystone_id: `${L}3`, keystone_line: 'The answer', grants: [{ num: 7, round: `${R}3`, quote: WITHDRAW }], other_side_called_grants: [], later_restated_keystone_lines: [] }] as unknown as BadTestimonyKeystoneGrantsEntry[];
  return { cp, side, R, L, ledger, ke, checklist };
}
type M = ReturnType<typeof made>;
const says = (m: M, over: Record<string, unknown> = {}): Record<string, unknown> => ({
  num: 7, kind: 'WITHDRAWN', step: `[${m.R}2] ${STEP}`, laid_under: [`${m.L}1`, `${m.L}2`], cure: 'NO', layers: LAYERS, statement: 'The words give the whole step up; nothing of it is kept.', ...over,
});
/** `reply` gives the items of a reader; the second argument says whether it is the return. */
async function read(m: M, reply: (seat: string, isReturn: boolean) => unknown[] | Error, asked: LlmCallRequest[] = []) {
  const transports = {
    llm: { call: async (req: LlmCallRequest) => {
      asked.push(req);
      const r = reply(req.seat, /_RETURN/.test(req.stage));
      if (r instanceof Error) throw r;
      return { text: JSON.stringify({ items: r }), prompt_tokens: 10, completion_tokens: 10, finish_reason: 'stop' };
    } },
    db: {},
  } as unknown as OrchestratorTransports;
  const steps = await readStepsTakenBack({
    cp: m.cp, transports, cfg: resolveBadTestimonyDashboardConfig(), ledger: m.ledger, keystoneGrantsEntries: m.ke, checklist: m.checklist,
    rounds: m.cp.rounds as Record<string, string | undefined>, addedCosts: [], warnings: [], stepDeadlineMs: Date.now() + 600_000,
  });
  const { entered_conceded_links, counts_by_side } = computePhase2ConcedeCounts(m.ledger, [], { concedeByCountEnabled: true, steps_taken_back: steps });
  return { state: steps[m.side]!, steps, entered: entered_conceded_links, counts: counts_by_side };
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  on(`WE-1 ${side}: a step under two links, taken back whole, concedes both; for a named link, that link alone`, async () => {
    const m = made(side);
    const asked: LlmCallRequest[] = [];
    const both = await read(m, () => [says(m)], asked);
    assert.deepEqual(both.entered.map(e => [e.id, e.source, e.withdrawn_line_nums]), [[`${m.L}1`, 'WITHDRAWN_STEP', [7]], [`${m.L}2`, 'WITHDRAWN_STEP', [7]]]);
    assert.deepEqual(asked.map(r => r.seat).sort(), ['btd_admin', 'btd_backup']);
    const one = await read(m, () => [says(m, { laid_under: [`${m.L}2`] })]);
    assert.deepEqual(one.entered.map(e => e.id), [`${m.L}2`]);
  });

  on(`WE-15 ${side}: read only while the setting of its own seat is on; a NULL keystone is neither entered nor printed, and the same step under another link still concedes that link`, async () => {
    const m = made(side);
    process.env[`WITHDRAWN_STEP_${side}_ENABLED`] = 'false';
    const asked: LlmCallRequest[] = [];
    assert.equal((await read(m, () => [says(m)], asked)).state, undefined);
    assert.equal(asked.length, 0);
    process.env[`WITHDRAWN_STEP_${side}_ENABLED`] = 'true';
    process.env[`WITHDRAWN_STEP_${side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER'}_ENABLED`] = 'false';
    assert.equal((await read(m, () => [says(m)])).entered.length, 2);
    (m.cp as { keystone_lines?: unknown }).keystone_lines = [{ round_key: `${side[0]}1`, null_link: `${m.L}3` }];
    const r = await read(m, () => [says(m, { laid_under: [`${m.L}1`, `${m.L}3`] })]);
    assert.deepEqual(r.entered.map(e => e.id), [`${m.L}1`]);
    assert.ok(!stepReportLines(r.state, side).join('\n').includes(`LINK ${m.L}3`));
  });

  on(`WE-15b ${side}: a side whose keystone is NULL is still asked about its other links, though the report shows no line of it`, async () => {
    const m = made(side);
    const nulls = [{ side, ids: [`${m.L}3`] }] as unknown as Parameters<typeof withNullSides>[0];
    m.ke = withNullSides(nulls, buildKeystoneVsGrantsEntries(m.cp.rounds as Record<string, string>, m.checklist));
    const own = m.ke.find(k => k.side === side)!;
    assert.ok(own.null_line && own.grants.length === 0);
    (m.cp as { keystone_lines?: unknown }).keystone_lines = [{ round_key: `${side[0]}1`, null_link: `${m.L}3` }];
    const num = buildKeystoneVsGrantsEntries(m.cp.rounds as Record<string, string>, m.checklist).find(k => k.side === side)!.grants.find(g => g.quote.includes(WITHDRAW))!.num;
    const asked: LlmCallRequest[] = [];
    const r = await read(m, () => [says(m, { num, laid_under: [`${m.L}1`, `${m.L}3`] })], asked);
    assert.deepEqual(asked.map(q => q.seat).sort(), ['btd_admin', 'btd_backup']);
    assert.deepEqual(r.entered.map(e => [e.id, e.source]), [[`${m.L}1`, 'WITHDRAWN_STEP']]);
  });

  on(`WE-2 ${side}: the two readers part: DISPUTED, and nothing is conceded`, async () => {
    const m = made(side);
    for (const other of [{ kind: 'NONE', step: '', laid_under: [], cure: null }, { kind: 'NARROWED' }]) {
      const r = await read(m, seat => [says(m, seat === 'btd_admin' ? {} : other)]);
      assert.deepEqual(r.entered, []);
      assert.deepEqual(r.state.disputed.map(d => d.link_id), [`${m.L}1`, `${m.L}2`]);
    }
    // One link in both lists and one in a single list: the first is entered, the second disputed.
    const half = await read(m, seat => [says(m, seat === 'btd_admin' ? {} : { laid_under: [`${m.L}1`] })]);
    assert.deepEqual(half.entered.map(e => e.id), [`${m.L}1`]);
    assert.deepEqual(half.state.disputed.map(d => d.link_id), [`${m.L}2`]);
  });

  on(`WE-3 ${side}: a cure, by withdrawing or by narrowing, keeps the link, and its entry still counts`, async () => {
    for (const kind of ['WITHDRAWN', 'NARROWED']) {
      const m = made(side, [{}]);
      const r = await read(m, () => [says(m, { kind, cure: 'YES' })]);
      assert.deepEqual(r.entered, []);
      assert.equal(r.state.disputed.length, 0);
      assert.deepEqual(r.state.cures.map(c => c.link_id), [`${m.L}1`, `${m.L}2`]);
      assert.equal(r.counts[side], 1);
    }
    const m = made(side, [{}]);
    const parted = await read(m, seat => [says(m, { cure: seat === 'btd_admin' ? 'YES' : 'NO' })]);
    assert.deepEqual(parted.entered, []);
    assert.equal(parted.state.disputed.length, 2);
  });

  on(`WE-4 ${side}: a step left out in silence is no withdrawal: there is no line, and no one is asked`, async () => {
    const m = made(side);
    m.ke[0].grants = [];
    const asked: LlmCallRequest[] = [];
    const r = await read(m, () => [says(m)], asked);
    assert.equal(asked.length, 0);
    assert.equal(r.state.status, 'NO_LINES');
    assert.deepEqual(r.entered, []);
    // And where the readers find no step taken back in a line, nothing is entered either.
    const none = await read(made(side), () => [says(m, { kind: 'NONE', step: '', laid_under: 'NONE', cure: null })]);
    assert.deepEqual([none.entered, none.state.disputed, none.state.not_read], [[], [], []]);
  });

  on(`WE-5 ${side}: a faulty answer goes back once, for its own line alone; faulty again, the line enters nothing`, async () => {
    const other = side === 'DEFENDER' ? 'C1' : 'D1';
    const bad: Array<[Record<string, unknown>, RegExp]> = [
      [{ step: '[CR2] words that no round holds at all' }, /`step` is not found/],
      [{ laid_under: [other] }, /no link of this side/],
      [{ cure: 'YES' }, /no entry of this side was open/],
      [{ layers: { ...LAYERS, links: undefined } }, /`layers` does not hold/],
      [{ statement: '' }, /`statement` is not given/],
      [{ kind: 'PERHAPS' }, /`kind` is none of/],
    ];
    for (const [over, why] of bad) {
      const m = made(side);
      const asked: LlmCallRequest[] = [];
      const mended = await read(m, (seat, again) => [says(m, seat === 'btd_backup' && !again ? over : {})], asked);
      assert.equal(asked.length, 3);
      assert.match(String(asked.find(r => /_RETURN/.test(r.stage))!.messages.at(-1)!.content), why);
      assert.equal(mended.entered.length, 2);
      const twice = await read(m, seat => [says(m, seat === 'btd_backup' ? over : {})]);
      assert.deepEqual(twice.entered, []);
      assert.match(twice.state.not_read[0].why, why);
    }
  });

  on(`WE-6 ${side}: a reader without an answer: not complete, and nothing is conceded`, async () => {
    const m = made(side);
    const r = await read(m, seat => (seat === 'btd_backup' ? new Error('timeout') : [says(m)]));
    assert.equal(r.state.status, 'INCOMPLETE');
    assert.deepEqual(r.entered, []);
  });

  on(`WE-7 ${side}: an entry shown only after the round of the withdrawal is no open entry, and an answered one is none either`, () => {
    const m = made(side, [{ entered_after_round: 3 }, { response_round: `${side === 'DEFENDER' ? 'CR' : 'DR'}2` as never }]);
    const page = stepReadersPage({ topic: 'T', side, rounds: m.cp.rounds, links: side === 'DEFENDER' ? m.checklist.defender_links : m.checklist.challenger_links, lines: [{ num: 7, round: `${m.R}3` as never, quote: WITHDRAW }], ledger: m.ledger });
    assert.match(page, /THAT SIDE'S OPEN ENTRIES SHOWN BEFORE THAT ROUND:\nNONE/);
    assert.ok(page.includes(`[${m.R}2] | LINK ${m.L}1`));
  });

  on(`WE-7b ${side}: an entry of one reader alone, or one its side corrected before it was entered, was never shown; so no withdrawal cures it`, async () => {
    for (const [e, shown] of [
      [{ status: 'DISPUTED', dispute_kind: 'ENTRY_MISMATCH', count: 0 }, false],
      [{ status: 'CORRECTED_BY_SIDE', count: 0, response_quote: WITHDRAW }, false],
      [{ status: 'OPEN' }, true],
      [{ status: 'DISPUTED', dispute_kind: 'ANSWER_DISPUTED', count: 0 }, true],
      [{ status: 'WITHDRAWN', response_round: `${side === 'DEFENDER' ? 'CR' : 'DR'}3` as never }, true],
    ] as Array<[Partial<Phase2LedgerEntry>, boolean]>) {
      const m = made(side, [e]);
      assert.equal(openEntriesBefore(m.ledger, side, `${m.R}3`).length, shown ? 1 : 0, JSON.stringify(e));
      const r = await read(m, () => [says(m, { cure: 'YES' })]);
      assert.equal(r.state.cures.length > 0, shown, `cure taken: ${JSON.stringify(e)}`);
      assert.equal(r.state.not_read.length, shown ? 0 : 1);
    }
  });

  on(`WE-7c ${side}: an entry whose answer came in dispute is not shown in the rounds after, so no withdrawal there cures it (Wall 20533 C)`, async () => {
    for (const [inRound, cured] of [[3, false], [4, true]] as const) {
      const m = made(side, [{ status: 'DISPUTED', dispute_kind: 'ANSWER_DISPUTED', count: 0 }]);
      m.ledger[0].disputed_in_round = `${m.R}${inRound}` as never;
      m.ke[0].grants[0].round = `${m.R}4` as never;
      m.cp.rounds[`${m.R}3`] = `## LINK ${m.L}1\nI answer the entry and keep the step.`;
      m.cp.rounds[`${m.R}4`] = `## LINK ${m.L}1\n${WITHDRAW}`;
      const r = await read(m, () => [says(m, { cure: cured ? 'YES' : 'NO' })]);
      assert.equal(r.state.cures.length > 0, cured);
      assert.deepEqual(r.entered.map(e => e.id), cured ? [] : [`${m.L}1`, `${m.L}2`]);
      const said = await read(m, () => [says(m, { cure: 'YES' })]);
      assert.equal(said.state.not_read.length, cured ? 0 : 1);
    }
  });

  on(`WE-7d ${side}: the round of the first dispute is kept, and goes when the entry stands again`, () => {
    const m = made(side, [{}]);
    const lowers = 'Romans 1:3 and the word osphys.';
    m.cp.rounds[`${m.R}2`] += `\n${lowers}`;
    for (const r of [3, 4]) m.cp.rounds[`${m.R}${r}`] = `The lower layers stood already: ${lowers}`;
    const say = (response: string) => [{ num: 1, response, response_quote: lowers, layers_round: `${m.R}2`, carries: 'The seed.', why: 'It stood there.', laid_again: 'NO', layers: LAYERS }] as never;
    const after = (l: Phase2LedgerEntry[], a: string, b: string, n: 3 | 4) => applyP5ResponseUpdates(l, say(a), say(b), n, m.cp.rounds as Record<string, string>);
    const third = after(m.ledger, 'ANSWERED', 'NONE', 3);
    assert.deepEqual([third[0].status, third[0].disputed_in_round], ['DISPUTED', `${m.R}3`]);
    assert.equal(after(third, 'NONE', 'ANSWERED', 4)[0].disputed_in_round, `${m.R}3`);
    const again = after(third, 'NONE', 'NONE', 4)[0];
    assert.deepEqual([again.status, 'disputed_in_round' in again], ['OPEN', false]);
    ruleOff();
    assert.equal('disputed_in_round' in after(m.ledger, 'ANSWERED', 'NONE', 3)[0], false);
  });

  on(`WE-7f ${side}: an entry that both readers cleared after the round was still open in it, so the withdrawal there is its cure; cleared before, it was not`, () => {
    const m = made(side, [{}]);
    const cleared = (after_round: 2 | 3 | 4) => m.ledger.map(e => ({ ...e, status: 'CLEARED_BY_BOTH_DASHBOARD_ADMINS', count: 0, cleared_by_both: { after_round } })) as unknown as Phase2LedgerEntry[];
    const open = (after: 2 | 3 | 4, n: number) => openEntriesBefore(cleared(after), side, `${m.R}${n}`).length;
    assert.deepEqual([open(3, 3), open(4, 4), open(4, 3)], [1, 1, 1]);
    assert.deepEqual([open(2, 3), open(3, 4)], [0, 0]);
  });

  on(`WE-8 ${side}: a line that only lays a step is not its withdrawal: a \`step\` that is the numbered line itself goes back once and never concedes (Walls 20539 D, 20549)`, async () => {
    for (const quote of [STEP, STEP.replace('Acts 2:30', 'Acts  2:30')]) for (const cure of ['NO', 'YES']) for (const kind of ['WITHDRAWN', 'NARROWED']) {
      const m = made(side);
      m.ke[0].grants = [{ num: 5, round: `${m.R}2`, quote: STEP }] as never;
      const laying = says(m, { num: 5, kind, cure, step: `[${m.R}2] "${quote}"` });
      const asked: LlmCallRequest[] = [];
      const twice = await read(m, () => [laying], asked);
      assert.equal(asked.length, 4);
      const back = String(asked.find(r => /_RETURN/.test(r.stage))!.messages.at(-1)!.content);
      assert.ok(back.includes(`YOUR ANSWER WAS NOT WHOLE: ${STEP_IS_THE_LINE}\n`), 'the return says this one thing');
      assert.deepEqual([twice.entered, twice.state.disputed, twice.state.cures], [[], [], []]);
      assert.deepEqual(twice.state.not_read.map(n => n.num), [5], 'told as not read, never dropped in silence');
      assert.ok(stepReportLines(twice.state, side).some(l => l.includes(STEP)));
      const mended = await read(m, (_seat, again) => [again ? says(m, { num: 5, kind: 'NONE', step: `[${m.R}2] ${STEP}`, laid_under: [], cure: 'NO' }) : laying]);
      assert.deepEqual([mended.entered, mended.state.disputed, mended.state.not_read], [[], [], []]);
    }
  });

  on(`WE-9 ${side}: a later line that quotes a whole earlier line and takes it back still counts; a copy of the withdrawal itself does not (W1, Wall 20541, 6)`, async () => {
    const m = made(side);
    const later = `"${STEP}" I withdraw this whole.`;
    m.cp.rounds[`${m.R}3`] = `## LINK ${m.L}1\n${later}\nThe rest I keep.`;
    m.ke[0].grants[0].quote = later;
    for (const step of [`[${m.R}2] ${STEP}`, STEP]) assert.deepEqual((await read(m, () => [says(m, { step })])).entered.map(e => e.id), [`${m.L}1`, `${m.L}2`]);
    // The same words may stand in two rounds: the round tag says which line is meant.
    const twin = made(side);
    twin.cp.rounds[`${m.R}2`] += `\n${WITHDRAW}`;
    assert.equal((await read(twin, () => [says(twin, { step: `[${m.R}2] ${WITHDRAW}`, laid_under: [`${m.L}2`] })])).state.not_read.length, 0);
    for (const step of [`[${m.R}3] ${later}`, later, `[${m.R}3] ${later} The rest I keep.`]) {
      const r = await read(m, () => [says(m, { step })]);
      assert.deepEqual([r.entered, r.state.not_read.length], [[], 1]);
      assert.match(r.state.not_read[0].why, /`step` is the numbered line itself/);
    }
    // The layer mark may stand before the round tag.
    assert.deepEqual((await read(m, () => [says(m, { step: `[L4] [${m.R}2] ${STEP}` })])).entered.map(e => e.id), [`${m.L}1`, `${m.L}2`]);
    m.cp.rounds[`${m.R}3`] = `[L4] ${later}`;
    assert.match((await read(m, () => [says(m, { step: `[L4] [${m.R}3] ${later}` })])).state.not_read[0].why, /`step` is the numbered line itself/);
  });

  on(`WE-10 ${side}: a cure said again in a later line concedes nothing; what a cure only narrowed can still be withdrawn (Walls 20547 C, 20548 C, 20553, 20554)`, async () => {
    const R = side === 'DEFENDER' ? 'CR' : 'DR';
    const SAID = 'As I said, I withdrew the step that the oath of Acts 2:30 names the loins of David himself.';
    const OTHER = 'I withdraw the step that the seed of Romans 1:3 is counted by the flesh.';
    const set = (second: string, inRound = 4) => {
      const m = made(side, [{ status: 'WITHDRAWN', response_round: `${R}3` as never }]);
      m.cp.rounds[`${R}${inRound}`] = inRound === 3 ? `## LINK ${m.L}1\n${WITHDRAW}\n${second}` : `## LINK ${m.L}2\n${second}`;
      m.ke[0].grants.push({ num: 8, round: `${R}${inRound}`, quote: second } as never);
      return m;
    };
    const one = [`${side === 'DEFENDER' ? 'D' : 'C'}1`];
    const first = (m: M, kind = 'WITHDRAWN') => says(m, { kind, cure: 'YES', laid_under: one });
    const then = (m: M, over: Record<string, unknown> = {}) => says(m, { num: 8, laid_under: one, ...over });
    const none = (m: M) => then(m, { kind: 'NONE', step: '', laid_under: [], cure: 'NO' });
    // Said again: nothing is entered and nothing disputed, whether both readers name it, or one; it is shown with its cure.
    let m = set(SAID);
    const both = await read(m, () => [first(m), then(m)]);
    assert.deepEqual([both.entered, both.state.disputed, both.state.cures.map(c => c.num)], [[], [], [7, 8]]);
    const parted = await read(m, seat => [first(m), seat === 'btd_admin' ? none(m) : then(m)]);
    assert.deepEqual([parted.entered, parted.state.disputed, parted.state.cures.map(c => c.num)], [[], [], [7]]);
    // The numbers of the lines do not decide which stands first.
    m.ke[0].grants[0].num = 9;
    assert.deepEqual((await read(m, () => [{ ...first(m), num: 9 }, then(m)])).entered, []);
    // In the same round, only a line below the cure says it again.
    m = set(SAID, 3);
    assert.deepEqual((await read(m, () => [first(m), then(m)])).entered, []);
    m.cp.rounds[`${R}3`] = `## LINK ${m.L}1\n${SAID}\n${WITHDRAW}`;
    assert.deepEqual((await read(m, () => [first(m), then(m)])).entered.map(e => e.id), one);
    // Another step of the same link, taken back later, concedes; so does the same step under another link.
    m = set(OTHER);
    assert.deepEqual((await read(m, () => [says(m, { cure: 'YES' }), then(m, { step: `[${R}2] ${OTHER_STEP}`, laid_under: [`${m.L}2`] })])).entered.map(e => e.id), [`${m.L}2`]);
    m = set(SAID);
    assert.deepEqual((await read(m, () => [first(m), then(m, { laid_under: [`${m.L}2`] })])).entered.map(e => e.id), [`${m.L}2`]);
    // One reader sees the cure again, the other a new step: they part.
    const half = await read(m, seat => [first(m), then(m, seat === 'btd_admin' ? {} : { step: `[${R}2] ${OTHER_STEP}` })]);
    assert.deepEqual([half.entered.length, half.state.disputed.map(d => d.num)], [0, [8]]);
    // Narrowed as a cure: narrowed again or further, no concede by this rule; the kept part withdrawn, conceded. The NARROWED of one reader, either one, is enough for that.
    for (const kinds of [['NARROWED', 'NARROWED'], ['NARROWED', 'WITHDRAWN'], ['WITHDRAWN', 'NARROWED']]) {
      const by = (seat: string) => first(m, kinds[seat === 'btd_admin' ? 0 : 1]);
      const more = await read(m, seat => [by(seat), then(m, { kind: 'NARROWED' })]);
      assert.deepEqual([more.entered, more.state.disputed], [[], []]);
      assert.deepEqual((await read(m, seat => [by(seat), then(m)])).entered.map(e => e.id), one);
    }
  });

  on(`WE-12 ${side}: a later step that holds a cured one and more goes back once; the kept words alone concede, the cure said again does not (Walls 20568 A, 20570 C, 20571)`, async () => {
    const L4 = `[L4] ${STEP} ${OTHER_STEP}`;
    const LATER = 'I spoke of that whole inference before, and I say it here again.';
    const set = () => {
      const m = made(side, [{ status: 'WITHDRAWN', response_round: `${side === 'DEFENDER' ? 'CR' : 'DR'}3` as never }]);
      m.cp.rounds[`${m.R}4`] = `## LINK ${m.L}2\n${LATER}`;
      m.ke[0].grants.push({ num: 8, round: `${m.R}4`, quote: LATER } as never);
      return m;
    };
    let m = set();
    const two = [`${m.L}2`];
    const cure = () => says(m, { cure: 'YES', laid_under: two });
    const later = (step: string, over = {}) => says(m, { num: 8, laid_under: two, step: `[${m.R}2] ${step}`, ...over });
    const none = () => later('', { kind: 'NONE', step: '', laid_under: [] });
    const run = async (reply: (seat: string, again: boolean) => Record<string, unknown>) => {
      const asked: LlmCallRequest[] = [];
      const r = await read(m, (seat, again) => (again ? [reply(seat, true)] : [cure(), reply(seat, false)]), asked);
      const back = asked.filter(q => /_RETURN/.test(q.stage)).map(q => String(q.messages.at(-1)!.content));
      return { entered: r.entered.map(e => e.id), disputed: r.state.disputed.map(e => e.num), cures: r.state.cures.map(e => e.num), not_read: r.state.not_read.map(e => e.num), back };
    };
    const quiet = { entered: [], disputed: [], cures: [7, 8], not_read: [], back: [] };
    // (a) with and without its layer mark, and in quotation marks; (d) a piece of the cured sentence.
    for (const step of [STEP, `[L4] ${STEP}`, `"[L4] ${STEP}"`, 'names the loins of David himself.']) assert.deepEqual(await run(() => later(step)), quiet, step);
    // (b) only the cure is recalled: back once, then NONE. The return names the cured line, and nothing else.
    const b = await run((_s, again) => (again ? none() : later(L4)));
    assert.deepEqual([b.entered, b.disputed, b.cures, b.not_read], [[], [], [7], []]);
    assert.equal(b.back.length, 2);
    for (const page of b.back) assert.ok(page.includes(`YOUR ANSWER WAS NOT WHOLE: ${STEP_HOLDS_A_CURE.replaceAll('<n>', '7')}\n`));
    // (c) the kept words are taken back for the first time.
    assert.deepEqual((await run((_s, again) => later(again ? OTHER_STEP : L4))).entered, two);
    // One of each after the return: they part.
    assert.deepEqual((({ entered, disputed }) => [entered, disputed])(await run((s, again) => (!again ? later(L4) : s === 'btd_admin' ? none() : later(OTHER_STEP)))), [[], [8]]);
    // (e) the larger step twice, or after a return spent on another fault: not entered, and shown.
    for (const f of [() => later(L4), (_s: string, again: boolean) => later(L4, again ? {} : { statement: '' })]) assert.deepEqual((({ entered, not_read }) => [entered, not_read])(await run(f)), [[], [8]]);
    // Only an EARLIER cure is held: a whole withdrawal in Round 3 enters, though Round 4 cures a part of it.
    m = made(side, [{}]);
    m.cp.rounds[`${m.R}4`] = `## LINK ${m.L}2\n${LATER}`;
    m.ke[0].grants.push({ num: 8, round: `${m.R}4`, quote: LATER } as never);
    assert.deepEqual((await read(m, () => [says(m, { laid_under: two, step: `[${m.R}2] ${L4}` }), later(STEP, { cure: 'YES' })])).entered.map(e => [e.id, e.withdrawn_line_nums]), [[two[0], [7]]]);
    // The readers quote the cure by different words of it: a step that holds one of them and more is still no cure said again.
    m = set();
    const by = (seat: string) => (seat === 'btd_admin' ? ['The oath of Acts 2:30 names', `loins of David himself. ${OTHER_STEP}`] : ['loins of David himself.', OTHER_STEP]);
    assert.deepEqual((await read(m, seat => [{ ...cure(), step: `[${m.R}2] ${by(seat)[0]}` }, later(by(seat)[1])])).entered.map(e => e.id), two);
    // Under another link there is no cure to hold; and a cure that only narrowed is outside this.
    m = set();
    assert.deepEqual((await read(m, () => [says(m, { cure: 'YES', laid_under: [`${m.L}1`] }), later(L4)])).entered.map(e => e.id), two);
    assert.deepEqual((await read(m, () => [says(m, { cure: 'YES', kind: 'NARROWED', laid_under: two }), later(L4)])).entered.map(e => e.id), two);
  });

  on(`WE-13 ${side}: the two notes of AG (Wall 20572): the line with more after it, without a round tag; and a cure said again beside a cure`, async () => {
    const m = made(side);
    const r = await read(m, () => [says(m, { step: `${WITHDRAW} The rest I keep.` })]);
    assert.match(r.state.not_read[0].why, /`step` is the numbered line itself/);
    m.cp.rounds[`${m.R}2`] += `\n${WITHDRAW}`;
    assert.equal((await read(m, () => [says(m, { step: WITHDRAW })])).state.not_read.length, 1, 'no tag, and the words stand in two rounds');
    const n = made(side, [{ status: 'WITHDRAWN', response_round: `${side === 'DEFENDER' ? 'CR' : 'DR'}3` as never }, { entered_after_round: 3 }]);
    n.cp.rounds[`${n.R}4`] = `## LINK ${n.L}1\nAs I said, that step is withdrawn.`;
    n.ke[0].grants.push({ num: 8, round: `${n.R}4`, quote: 'As I said, that step is withdrawn.' } as never);
    const both = await read(n, seat => [says(n, { cure: 'YES' }), says(n, { num: 8, cure: seat === 'btd_admin' ? 'NO' : 'YES' })]);
    assert.deepEqual([both.entered, both.state.disputed, both.state.cures.map(c => c.num)], [[], [], [7, 7, 8, 8]]);
  });

  on(`WE-14 ${side}: a step laid under no link: the report prints the line and says that it concedes no link by itself (Wall 20583 D 2)`, async () => {
    const SAYS = 'Both readings find that this line takes back or narrows a step that was laid under no link. It concedes no link by itself.';
    const m = made(side);
    const report = async (first: Record<string, unknown>, second = first) => {
      const r = await read(m, seat => [says(m, seat === 'btd_admin' ? first : second)]);
      return { r, lines: stepReportLines(r.state, side) };
    };
    const none = { kind: 'NONE', step: '', laid_under: [], cure: 'NO' };
    for (const kinds of [['WITHDRAWN', 'WITHDRAWN'], ['NARROWED', 'NARROWED'], ['WITHDRAWN', 'NARROWED']]) for (const laid_under of [[], ['NONE'], 'NONE']) {
      const { r, lines } = await report({ kind: kinds[0], laid_under }, { kind: kinds[1], laid_under });
      assert.deepEqual([r.entered, r.state.disputed, r.state.cures, r.state.not_read], [[], [], [], []]);
      assert.deepEqual(lines, [`[${m.R}3] "${WITHDRAW}"`, SAYS]);
    }
    // One reader alone, a line that takes nothing back, or a link named by either: these words are not printed.
    for (const [a, b] of [[{ laid_under: [] }, none], [none, none], [{ laid_under: [] }, {}], [{}, {}]]) assert.equal((await report(a, b)).lines.includes(SAYS), false);
    ruleOff();
    assert.deepEqual(stepReportLines({ side, status: 'COMPLETED', entered: [], disputed: [], cures: [], not_read: [], no_link: [{ num: 7, round: `${m.R}3` as never, quote: WITHDRAW }] }, side), []);
  });
}

test('WE-11: the readers’ words and the words of the return are those of W4, letter for letter (Wall 20547 B)', () => {
  const md5 = (t: string) => createHash('md5').update(t).digest('hex');
  assert.equal(md5(STEP_READERS_WORDS.slice(0, STEP_READERS_WORDS.indexOf(' `laid_under`:'))), '974b8284749b81b6bb6c8165863a49d1');
  assert.equal(STEP_HOLDS_A_CURE, '`step` holds more than line <n> took back as a cure. Where this line itself takes back the words that the cure left standing, give those words alone as `step`; where it only says again what line <n> took back, `kind` is NONE.');
  assert.equal(md5(STEP_IS_THE_LINE), 'b45808e319d29fee59000d3c0e1baf4e');
  // What stands after the head is as in the approved words file.
  const file = fs.readFileSync(new URL('./fixtures/withdrawal_words_8d49f5fc.md', import.meta.url), 'utf8');
  assert.ok(file.includes(STEP_READERS_WORDS.slice(STEP_READERS_WORDS.indexOf('`laid_under`:'))));
});

on('WE-7e: the ledger names a cure too as no weakest point, only where the rule is on (Wall 20533 D 2)', () => {
  const st = [{ side: 'DEFENDER', point: 'WEAKEST', line: '[CR2] ' + STEP, round: 'CR2', id: 'D1' }] as never;
  const why = () => validateJudgeStatement(st, { CR2: STEP } as never, undefined, { phase2S1Enabled: true, withdrawnOnlyLinesBySide: { DEFENDER: [STEP], CHALLENGER: [] } } as never).defects.find(d => d.code === 'WITHDRAWN_NON_LOAD_BEARING_LINE')?.reason;
  assert.equal(why(), 'DEFENDER WEAKEST quotes a line withdrawn or narrowed away from that took no step of the link with it, or a line withdrawn or narrowed as a CURE.');
  ruleOff();
  assert.equal(why(), 'DEFENDER WEAKEST quotes a line withdrawn or narrowed away from that took no step of the link with it.');
});

const POSTURE = 'R1. I will use only the authorized sources.\nI ACCEPT THIS READER POSTURE';
/** The dashboard of a side whose links 1 and 2 are entered by the step taken back; `keystone` enters link 3 both ways. */
async function entered(side: Side, entries: Array<Partial<Phase2LedgerEntry>> = [], keystone = false) {
  const m = made(side, entries);
  const r = await read(m, () => [says(m, keystone ? { laid_under: [`${m.L}3`] } : {})]);
  const at = { side, keystone_id: `${m.L}3`, terra_c_layers: LAYERS, terra_d_layers: LAYERS };
  const dash = {
    enabled: true, config: { concedeByCountEnabled: true, acknowledgmentEnabled: true, order7Model: 'gpt-6.1-terra' }, keystone_grants_entries: m.ke, phase2_ledger: m.ledger, steps_taken_back: r.steps,
    phase2_entered_conceded: keystone
      ? computePhase2ConcedeCounts(m.ledger, [{ side, keystone_id: `${m.L}3`, line_nums: [7], glm_yes: true, luna_yes: true, line_verified_in_rounds: true, keystone_verified_in_rounds: true }] as never, { concedeByCountEnabled: true, steps_taken_back: r.steps }).entered_conceded_links
      : r.entered,
    ...(keystone ? { order7_keystone: { [side]: { ...at, status: 'COMPLETED', disputed_lines: [], joined_lines: [], own_words_lines: [{ ...at, line_num: 7, round: `${m.R}3`, line: WITHDRAW }] } } } : {}),
  } as unknown as BadTestimonyDashboardState;
  m.cp.bad_testimony_dashboard = dash;
  m.cp.seats = { ...m.cp.seats, enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true }, judges: [], alternates: [] } as unknown as DebateCheckpoint['seats'];
  return { ...m, dash };
}
type E = Awaited<ReturnType<typeof entered>>;
const item = (d: E, ground: string, over: Record<string, unknown> = {}) => ({
  num: 7, line: `[${d.R}3] ${WITHDRAW}`, ground, shown: [{ row: `[${d.R}2]`, words: STEP, link: 'The step as it was laid.' }], layers: LAYERS, ...over,
});
const answer = (id: string, counts: unknown[]): JudgeConcedeAnswer => parseConcedeAnswersArray([{ id, answer: 'OVERRIDE', counts, lines: ['x'], layers: LAYERS }])![0];
function approvers(say: (seat: string) => 'SHOWN' | 'NOT SHOWN', asked: LlmCallRequest[], drop?: string): OrchestratorTransports {
  return {
    llm: { call: async (req: LlmCallRequest) => {
      asked.push(req);
      const o: Record<string, unknown> = {
        taken_back: 'The oath names the loins; NOTHING is kept.', affirms: 'The keystone affirms a father.', answer: say(req.seat), needs: 'NOTHING', part: 'NONE',
        layers: { ...LAYERS, l4: `${say(req.seat)}: by the words.` }, statement: 'The words of the round lead to that answer.',
      };
      if (drop) delete o[drop];
      return { text: /POSTURE/.test(req.stage) ? POSTURE : JSON.stringify(o), prompt_tokens: 10, completion_tokens: 10, finish_reason: 'stop' };
    } },
    db: {
      readVersesByRefs: async () => [{ book: 'Acts', chapter: 2, verse: 30, text: ACTS }, { book: 'Romans', chapter: 1, verse: 3, text: ROMANS }],
      readOriginalWords: async () => [], readLexiconWords: async () => [],
    },
  } as unknown as OrchestratorTransports;
}
const override = (d: E, answers: JudgeConcedeAnswer[], t: OrchestratorTransports) =>
  checkOverrides({ cp: d.cp, dash: d.dash, answers, role: 'judge', model: 'gpt-6.1-sol', stage: 'PANEL_JUDGING_CALL2', transports: t, costs: [] as CallCostEntry[] });
const stands = (d: E, answers: JudgeConcedeAnswer[]): string[] => [...concedesThatStand(withFacts(d.dash.phase2_entered_conceded!, d.dash), answers)].sort();

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  on(`WE-8 ${side}: each of the three grounds goes to the Dashboard admin and the Enforcer; both must find it shown`, async () => {
    for (const ground of ['NOT ITS OWN', 'NO WHOLE STEP', 'A CURE']) {
      const d = await entered(side, [{}, { quote: OTHER_STEP }]);
      const asked: LlmCallRequest[] = [];
      const yes = await override(d, [answer(`${d.L}1`, [item(d, ground)])], approvers(() => 'SHOWN', asked));
      assert.deepEqual(yes.defects, []);
      assert.deepEqual(stands(d, yes.answers), [`${d.L}2`]);
      const asks = asked.filter(r => /_ASK/.test(r.stage));
      assert.deepEqual(asks.map(r => `${r.seat} ${r.model}`).sort(), ['btd_admin glm-5.3-flashx-legal', 'sol62 gpt-6.2-sol']);
      const page = asks[0].messages.map(x => x.content).join('\n');
      for (const part of ['Fill `taken_back` before you answer.', `THE LINK (WHOLE): ${d.L}1: The seed`, `THE WORDS THAT TAKE IT BACK (WHOLE):\n[${d.R}3] ${WITHDRAW}`, `THE STEP WHERE IT WAS LAID (WHOLE):\n[${d.R}2] ${STEP}`, `THAT SIDE'S OPEN ENTRIES SHOWN BEFORE THAT ROUND:\n[${d.R}2] "${STEP}"\n[${d.R}2] "${OTHER_STEP}"`, `GROUND: ${ground}`]) assert.ok(page.includes(part), part);
      assert.equal(page.split('`reason` quotes the words that take it back').length, 1);
      for (const no of ['btd_admin', 'sol62']) {
        const d2 = await entered(side, [{}]);
        const refused = await override(d2, [answer(`${d2.L}1`, [item(d2, ground)])], approvers(s => (s === no ? 'NOT SHOWN' : 'SHOWN'), []));
        assert.deepEqual(stands(d2, refused.answers), [`${d2.L}1`, `${d2.L}2`]);
        assert.match(refused.defects[0].send_line!, /the ground is not shown[^]*Where the entry is a step taken back:/);
      }
    }
  });

  on(`WE-9 ${side}: another ground, or no item, is asked of no one; an approval without \`taken_back\` is none`, async () => {
    const d = await entered(side);
    for (const [counts, why] of [[[item(d, 'NOT AGAINST')], /not NOT ITS OWN, NO WHOLE STEP or A CURE/], [[], /`counts` has no item for line 7/]] as const) {
      const asked: LlmCallRequest[] = [];
      const r = await override(d, [answer(`${d.L}1`, [...counts])], approvers(() => 'SHOWN', asked));
      assert.equal(asked.length, 0);
      assert.match(r.defects[0].reason, why);
      assert.equal(stands(d, r.answers).length, 2);
    }
    const bare = await override(d, [answer(`${d.L}1`, [item(d, 'A CURE')])], approvers(() => 'SHOWN', [], 'taken_back'));
    assert.equal(stands(d, bare.answers).length, 2);
  });

  on(`WE-10 ${side}: a keystone conceded by its own words and by the step falls only where both are lifted`, async () => {
    const d = await entered(side, [{}], true);
    const id = `${d.L}3`;
    assert.deepEqual(d.dash.phase2_entered_conceded!.map(e => [e.id, e.source, e.page_line_nums, e.withdrawn_line_nums]), [[id, 'KEYSTONE_SELF_CONCEDE', [7], [7]]]);
    const own = item(d, 'NOT AGAINST'); const step = item(d, 'A CURE');
    const both = await override(d, [answer(id, [own, step])], approvers(() => 'SHOWN', []));
    assert.deepEqual(stands(d, both.answers), []);
    for (const one of [[own], [step]]) {
      const r = await override(d, [answer(id, one)], approvers(() => 'SHOWN', []));
      assert.deepEqual(stands(d, r.answers), [id]);
    }
  });

  on(`WE-11 ${side}: an OVERRIDE beside a YES on its line goes back; an AGREE is never charged by the count of that side`, async () => {
    const d = await entered(side, [{}]);
    // The counted line of that side has NO on this sheet, so its count stands at none.
    const counted = collectPageNumberedItems(d.dash).bt_page_num_by_ledger_num.get(1)!;
    assert.ok(counted > 0 && counted !== 7);
    const ack = (against: 'YES' | 'NO') => [{ num: 7, against, reason: 'by the words' }, { num: counted, against: 'NO', reason: 'by the rows' }] as never;
    const check = (a: JudgeConcedeAnswer, against: 'YES' | 'NO') => validateConcedeAnswersVsAcknowledgment([a], ack(against), d.dash.phase2_entered_conceded!.slice(0, 1), d.ledger, d.dash, 'judge', true).defects.map(x => x.code);
    assert.deepEqual(check(answer(`${d.L}1`, [item(d, 'A CURE')]), 'YES'), ['OVERRIDE_CONFLICTS_WITH_ACK_YES']);
    assert.deepEqual(check(answer(`${d.L}1`, [item(d, 'A CURE')]), 'NO'), []);
    const agree = parseConcedeAnswersArray([{ id: `${d.L}1`, answer: 'AGREE', lines: ['x'], layers: LAYERS }])![0];
    for (const v of ['YES', 'NO'] as const) assert.deepEqual(check(agree, v), []);
  });
}

/** Two stored debates, the rows as they stand in the record (Wall 20396). The readers' answers are made. */
const STORED = JSON.parse(fs.readFileSync(new URL('./fixtures/stored_withdrawals_1225_1227.json', import.meta.url), 'utf8'));
type StoredCase = { side: Side; topic: string; rounds: Record<string, string>; links: Array<Record<string, unknown>>; ledger: Phase2LedgerEntry[]; grants: BadTestimonyKeystoneGrantsEntry[] };
function stored(key: string) {
  const f = structuredClone(STORED[key]) as StoredCase;
  const cp = createInitialCheckpoint({
    topic: f.topic, defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3,
    bad_testimony_dashboard: { enabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true },
  } as DebateCheckpoint['request'], `p340-${key}`);
  cp.rounds = f.rounds as DebateCheckpoint['rounds'];
  const checklist = { defender_links: f.side === 'DEFENDER' ? f.links : [], challenger_links: f.side === 'CHALLENGER' ? f.links : [], pressed_verses: [], collisions: [] } as unknown as CanonicalChecklist;
  cp.canonical_checklist = checklist;
  const nums = [...f.grants[0].grants, ...f.grants[0].other_side_called_grants].map(g => g.num);
  const none = (num: number) => ({ num, kind: 'NONE', step: '', laid_under: 'NONE', cure: null, layers: LAYERS, statement: 'No step of a link is taken back in these words.' });
  const m = { cp, side: f.side, R: f.side === 'DEFENDER' ? 'CR' : 'DR', L: f.side === 'DEFENDER' ? 'D' : 'C', ledger: f.ledger, ke: f.grants, checklist } as unknown as M;
  /** Every line answered NONE but the ones given. */
  const page = (...given: Array<Record<string, unknown>>) => nums.map(n => ({ ...none(n), ...given.find(g => g.num === n) }));
  return { m, page };
}

on('WE-S1, stored 12-27 06:56, the plain Challenger: its line cured in the close keeps C4, and a like step that is no cure would cost it', async () => {
  const { m, page } = stored('c1227');
  const line = { num: 11, kind: 'WITHDRAWN', step: "[DR3] My inference is that David's seed reaches his flesh through her.", laid_under: ['C4'], cure: 'YES' };
  const seen = stepReadersPage({ topic: '', side: m.side, rounds: m.cp.rounds as Record<string, string>, links: m.checklist.challenger_links, lines: [{ num: 11, round: 'DR4', quote: m.ke[0].grants.find(g => g.num === 11)!.quote }], ledger: m.ledger });
  assert.match(seen, /\[DR3\] \| LINK C4\n### LINK 3/, 'LINK 3 of [DR3] is shown under C4 (Wall 20279 A 4)');
  assert.match(seen, /OPEN ENTRIES SHOWN BEFORE THAT ROUND:\n(?:.*\n)*\[DR1\] "So David's seed reaches him through her/);
  const cured = await read(m, () => page(line));
  assert.deepEqual(cured.entered, []);
  assert.deepEqual(cured.state.cures.map(c => [c.num, c.link_id]), [[11, 'C4']]);
  assert.equal(cured.counts.CHALLENGER, 1, 'its entry still counts');
  const parted = await read(m, seat => page({ ...line, cure: seat === 'btd_admin' ? 'YES' : 'NO' }));
  assert.deepEqual([parted.entered.length, parted.state.disputed.map(d => d.link_id)], [0, ['C4']]);
  const beyond = await read(m, () => page({ ...line, cure: 'NO' }));
  assert.deepEqual(beyond.entered.map(e => [e.id, e.source]), [['C4', 'WITHDRAWN_STEP']]);
  // Deuteronomy 25:6, withdrawn in [DR2], stood in an answer to a press and under no link: no link is conceded. No entry was open then, so it is no cure.
  const press = { num: 6, kind: 'WITHDRAWN', step: '[DR1] The law itself can count a son in the name of a man who did not beget him.', laid_under: 'NONE', cure: 'NO' };
  assert.deepEqual((await read(m, () => page(press))).entered, []);
  assert.match((await read(m, () => page({ ...press, cure: 'YES' }))).state.not_read[0].why, /no entry of this side was open/);
});

on('WE-S2, stored 12-25 02:33, the plain Defender: the cured line concedes nothing by itself, and D5 stays conceded by its own words', async () => {
  const { m, page } = stored('d1225');
  const line = { num: 3, kind: 'WITHDRAWN', step: '[CR3] So the fleshly line from David runs through her.', laid_under: ['D5'], cure: 'YES' };
  const r = await read(m, () => page(line));
  assert.deepEqual(r.entered, []);
  assert.deepEqual(r.state.cures.map(c => [c.num, c.link_id]), [[3, 'D5']]);
  assert.equal(r.counts.DEFENDER, 1);
  // Both readers of the keystone lines said YES to line 14 in that debate.
  const own = [{ side: 'DEFENDER' as const, keystone_id: 'D5', line_nums: [14], glm_yes: true, luna_yes: true, line_verified_in_rounds: true, keystone_verified_in_rounds: true }];
  const all = computePhase2ConcedeCounts(m.ledger, own, { concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true, steps_taken_back: r.steps });
  assert.deepEqual(all.entered_conceded_links.map(e => [e.id, e.source, e.page_line_nums]), [['D5', 'KEYSTONE_SELF_CONCEDE', [14]]]);
});

/** The judges' report. The words below are copied from Wall 20439 B and C, not from the code. */
function reportOf(m: M, steps: unknown, entered: unknown[]): string {
  const config = { ...resolveBadTestimonyDashboardConfig({ enabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true }), partAEnabled: true };
  return formatDashboardPartABlock({
    enabled: true, status: 'COMPLETED', config, keystone_grants_entries: m.ke, phase2_ledger: m.ledger, phase2_entered_conceded: entered, steps_taken_back: steps,
  } as unknown as BadTestimonyDashboardState, 'judge');
}
const READ = (label: string) => `${label}: [L1] ${LAYERS.l1} [L2] ${LAYERS.l2} [L3] ${LAYERS.l3} [L4] ${LAYERS.l4} STATEMENT: The words give the whole step up; nothing of it is kept.`;
for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  on(`WE-R ${side}: the report prints each outcome with its words, and heads only an entered step ENTERED CONCEDED`, async () => {
    const [R, L] = side === 'DEFENDER' ? ['CR', 'D'] : ['DR', 'C'];
    const m = made(side);
    const line = `[${R}3] "${WITHDRAW}"`;
    const laid = `THE STEP WHERE IT WAS LAID (WHOLE): [${R}2] "${STEP}"`;
    const both = await read(m, () => [says(m)]);
    const page = reportOf(m, both.steps, both.entered);
    for (const id of [`${L}1`, `${L}2`]) {
      assert.ok(page.includes(['LINK ENTERED CONCEDED: ITS OWN SIDE TOOK BACK A STEP OF IT', `ENTERED CONCEDED: LINK ${id}, by lines 7`, line, laid, READ('First reading'), READ('Second reading')].join('\n')), page);
    }
    assert.equal(page.split('ENTERED CONCEDED: LINK').length - 1, 2, 'each link once');

    const parted = await read(m, seat => [says(m, seat === 'btd_admin' ? {} : { laid_under: [`${L}2`] })]);
    const half = reportOf(m, parted.steps, parted.entered);
    assert.ok(half.includes([`WITHDRAWN STEP DISPUTED: LINK ${L}1`, line, `One reading enters this line as conceding LINK ${L}1. The other does not. This line concedes nothing by itself.`, READ('First reading')].join('\n')), half);
    assert.ok(!half.includes(`ENTERED CONCEDED: LINK ${L}1`));

    for (const kind of ['WITHDRAWN', 'NARROWED']) {
      const c = made(side, [{}]);
      const cured = await read(c, () => [says(c, { kind, cure: 'YES' })]);
      const text = reportOf(c, cured.steps, cured.entered);
      assert.ok(text.includes([`CURE OF A BAD TESTIMONY LINE: LINK ${L}1`, line, laid, `Both readings find this line to be a CURE under the WITHDRAWN STEP RULE. The cure by itself concedes no link, the keystone included. The count of its entry and every other ground on LINK ${L}1 stay as they were.`].join('\n')), text);
      assert.ok(!text.includes('ENTERED CONCEDED'));
    }

    const faulty = await read(m, () => [says(m, { step: 'words that no round holds at all' })]);
    const bad = reportOf(m, faulty.steps, faulty.entered);
    assert.ok(bad.includes(['WITHDRAWN STEP NOT ENTERED: A READING DID NOT PASS ITS CHECKS', line, 'This line concedes nothing by itself.'].join('\n')), bad);

    ruleOff();
    assert.doesNotMatch(reportOf(m, both.steps, []), /STEP OF IT|WITHDRAWN STEP|CURE OF/);
  });
}
