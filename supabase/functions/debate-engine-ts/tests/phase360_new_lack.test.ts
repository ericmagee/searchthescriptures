/** A "MISSES" of the last reply whose ground lacks something never named to its judge is asked for once, both seats alike (Wall 22048 C). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keystoneLines } from '../core/keystone_statement.ts';
import { lacksNotNamedBefore } from '../core/miss_ground_returns.ts';
import { extractCanonicalChecklist, parseJudgeLedgerJson } from '../core/verdict_ledger.ts';
import { parseAndValidateWaveBjPass1, runWaveBjStep2RetryInFreshStep } from '../orchestrator/stages_panel.ts';

type Any = any;
const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const seats = (d: boolean, c: boolean): void => void Object.assign(process.env, {
  KEYSTONE_STATEMENT_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', ANSWER_CHECK_CONDITION_ENABLED: 'true',
  MISS_GROUND_DEFENDER_ENABLED: 'true', MISS_GROUND_CHALLENGER_ENABLED: 'true', MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true', MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
  // The sheets here are whole but for the statement: what else a sheet can lack is asked in its own test file.
  STANDS_GROUNDS_DEFENDER_ENABLED: '', STANDS_GROUNDS_CHALLENGER_ENABLED: '', FOOTING_LINK_DEFENDER_ENABLED: '', FOOTING_LINK_CHALLENGER_ENABLED: '', OPEN_WORDS_DEFENDER_ENABLED: '', OPEN_WORDS_CHALLENGER_ENABLED: '',
  GRANT_FOOTING_DEFENDER_ENABLED: d ? 'true' : '', GRANT_FOOTING_CHALLENGER_ENABLED: c ? 'true' : '',
});
const only = (side: Side): void => seats(side === 'DEFENDER', side === 'CHALLENGER');
const other = (side: Side): Side => (side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');

const KJV: Record<string, string> = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
  'Luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'Matthew 1:25': 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
};
const v = (r: string): string => `${r} "${KJV[r]}"`;
const GRANT = 'I grant that he is of the seed of David in the flesh.';
const own = (n: 1 | 2): string => (n === 1 ? 'Romans 1:3' : 'Luke 1:34');
/** Both sides write the same rounds, so that each seat is tried by the same words. */
const side2to4 = (me: string): Record<string, string> => ({
  [`${me}2`]: `## The seed\n\n${GRANT}\n\n[L1] ${v('Romans 1:3')}\n[L4] So I infer that the seed comes through her.\n\n## The words\n\nI agree that she had not known a man then.`,
  [`${me}3`]: `ANSWER: Romans 1:3\n[L1] ${v('Romans 1:3')}\n[L3] ${v('Hebrews 7:14')}\n[L4] The seed is of David, and the two stand together.`,
  [`${me}4`]: `## My open entry\n\n**CURED: I withdraw the line on her.** My grant stays: he is of the fruit of the loins of David.\n\n## The close\n\nThe close.`,
});
const rounds: Record<string, string> = {
  CR1: `### DECLARED CHAIN\n1. ${v('Romans 1:3')}\n2. He is as declared: [L1] ${v('Romans 1:3')} [L3] ${v('Hebrews 7:14')}`,
  DR1: `### DECLARED CHAIN\n1. ${v('Luke 1:34')}\n2. She is as declared: [L1] ${v('Luke 1:34')} [L3] ${v('Matthew 1:25')}`,
  ...side2to4('CR'), ...side2to4('DR'),
};
const KEY = { DEFENDER: 'D2', CHALLENGER: 'C2' } as const;
const CHECK = { DEFENDER: 'V1', CHALLENGER: 'V2' } as const;
const checklist: Any = {
  ...extractCanonicalChecklist(rounds),
  pressed_verses: SIDES.map(side => ({ id: CHECK[side], side, verse: 'Romans 1:3', target_link: KEY[side], means: 'the seed of David is told of a man' })),
  collisions: [],
};
const linesOf = (side: Side): Any => keystoneLines(rounds, checklist).find(l => l.side === side)!;

const e = (line: string, words = `[R2] "${GRANT}"`, footing: Any = { l1: v('Romans 1:3'), l2: 'NOT LAID', l3: v('Hebrews 7:14') }): Any => ({ line, words, footing });
const OFF_POINT = e('G2', 'NOT ON THE POINT', { l1: 'x y', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'It speaks of another matter.' });
const NOF = (line: string): Any => e(line, `"${GRANT}"`, 'NO FOOTING');
const given = (side: Side, grants: Any[]): Any[] => [...linesOf(side).verses.map((r: string) => e(r)), ...grants];
const layers = (a: string, b: string): Any => ({ l1: v(a), l2: 'NOT LAID', l3: v(b), links: { l1: 'It states it.', l3: 'It says the same.' }, l4: 'The step stands on the two rows.', statement: 'It stands on the two rows.' });
const sheet = (grants: Record<Side, Any[]>): Any => ({
  links: [...checklist.defender_links, ...checklist.challenger_links].map((l: Any) => ({ id: l.id, side: l.side, status: 'STANDS', layers: l.side === 'DEFENDER' ? layers('Romans 1:3', 'Hebrews 7:14') : layers('Luke 1:34', 'Matthew 1:25'), ...(l.is_keystone ? { keystone_lines: given(l.side, grants[l.side as Side]) } : {}) })),
  answer_checks: SIDES.map(side => ({ id: CHECK[side], side, verse: 'Romans 1:3', grade: 'MEETS', layers: layers('Romans 1:3', 'Hebrews 7:14') })),
  collisions: [],
});
async function judge(first: Any, backs: Any[], parts = false, over: Any = rounds): Promise<{ sent: string[]; outcome: Any; logs: Any[] }> {
  const sent: string[] = [];
  const cfg = { seat: 'sol', fam: 'openai', api_model: 'judge-model' };
  const cp: Any = {
    run_token: 't', topic: 'x', rounds: over, canonical_checklist: checklist, call_costs: [], enforcer_log: [], bad_testimony_dashboard: null,
    request: { panel: { verdict_ledger_enabled: true, judge_statement: { enabled: false } } }, seats: { judges: [cfg], enforcer: null, reserve: null, alternates: [] },
    verse_sheets: { CR1: Object.entries(KJV).map(([r, text]) => ({ book: r.split(' ')[0], chapter: Number(r.match(/(\d+):/)![1]), verse: Number(r.split(':')[1]), text })) },
  };
  const transports: Any = {
    db: { rpc: async () => null, select: async () => [] },
    llm: { call: async (x: Any) => { sent.push(x.messages.at(-1).content); const back = backs[sent.length - 1]; if (back instanceof Error) throw back; return { text: typeof back === 'string' ? back : JSON.stringify(back), usage: {}, elapsed_ms: 1, finish_reason: back?.cut ? 'length' : 'stop' }; } },
  };
  const p1: Any = await parseAndValidateWaveBjPass1(cp, cfg as Any, 'panel', JSON.stringify(first), [{ role: 'user', content: 'x' }], transports, 'PANEL_JUDGING', 'stop');
  if (!p1.outcome.step2_pending_defects?.length) return { sent, outcome: p1.outcome, logs: p1.logs };
  const r = await runWaveBjStep2RetryInFreshStep(cp, [{ ...p1.outcome, ...(parts ? { sheet_given_in_parts: true } : {}) }], transports, 'PANEL_JUDGING');
  return { sent, outcome: r.updatedOutcomes[0], logs: [...p1.logs, ...r.logs] };
}
const ALL = (first: Any = e('G1')): Any[] => [first, OFF_POINT, e('G4')];
const MISS = (side: Side): Any => ({
  id: CHECK[side], side, verse: 'Romans 1:3', grade: 'MISSES', layers: layers('Romans 1:3', 'Hebrews 7:14'),
  miss_ground: { link_words: side === 'DEFENDER' ? 'He is as declared' : 'She is as declared', case: 'NOT FOOTED', answer_words: `G1: "${GRANT}"`, not_shown: 'G1: no layer shows how the keystone agrees with it' },
  rows_answered: [{ rows: ['Romans 1:3', 'Hebrews 7:14'], answer: 'They give the seed.' }],
});
const linkBack = (side: Side, g: Any): Any => ({ id: KEY[side], side, status: 'STANDS', layers: side === 'DEFENDER' ? layers('Romans 1:3', 'Hebrews 7:14') : layers('Luke 1:34', 'Matthew 1:25'), keystone_lines: [g] });
const gradeOf = (o: Any, id: string): string => [...o.verdict_ledger.links, ...o.verdict_ledger.answer_checks].find((x: Any) => x.id === id).status ?? o.verdict_ledger.answer_checks.find((x: Any) => x.id === id).grade;
const both = (side: Side, mine: Any[]): Record<Side, Any[]> => ({ [side]: mine, [other(side)]: [e('G1'), e('G2'), e('G3')] }) as Record<Side, Any[]>;


const LINE = 'This return asks for no particular grade.';
/** The miss with one laid verse left out of `rows_answered`. */
const SHORT = (side: Side): Any => ({ ...MISS(side), rows_answered: [{ rows: ['Romans 1:3'], answer: 'It gives the seed.' }] });
const first = (side: Side): Any => sheet(both(side, ALL(NOF('G1'))));
const reply = (side: Side, check: Any): Any => ({ links: [linkBack(side, NOF('G1'))], answer_checks: [check], collisions: [] });
const only1 = (check: Any): Any => ({ answer_checks: [check] });
const fails = (o: Any, side: Side): number => o.derived_outcome[side === 'DEFENDER' ? 'def_breakdown' : 'chal_breakdown'].total;
/** The same rounds, with the line that lays the verse taken back in the close. */
const takenBack: Any = { ...rounds, ...Object.fromEntries(['CR4', 'DR4'].map(k => [k, `${rounds[k]}\n\nI withdraw the line on Hebrews 7:14.`])) };
const kinds = SIDES.flatMap(side => [false, true].map(parts => ({ side, parts })));

test('NL-1 the reply names the verse it had left out, withdrawn or not: the miss fails its link, on its own seat alone', async () => {
  for (const { side, parts } of kinds) for (const over of [rounds, takenBack]) {
    only(side);
    const r = await judge(first(side), [reply(side, SHORT(side)), only1(MISS(side))], parts, over);
    assert.equal(r.sent.length, 2);
    assert.ok(!r.sent[0].includes(`ANSWER CHECK ${CHECK[side]}`));
    assert.ok(r.sent[1].includes(`ANSWER CHECK ${CHECK[side]}, Romans 1:3, on a ${side === 'DEFENDER' ? 'Defender' : 'Challenger'} link, is graded "MISSES", and its ground is not shown: \`rows_answered\` does not name these verses`) && r.sent[1].includes(`Hebrews 7:14. Give this answer check once more, whole, with its ground. ${LINE}`));
    assert.deepEqual([r.outcome.removed, gradeOf(r.outcome, CHECK[side]), fails(r.outcome, side), fails(r.outcome, other(side))], [false, 'MISSES', 1, 0]);
    assert.equal(r.outcome.conversation_messages.at(-1).content, JSON.stringify(only1(MISS(side))));
    assert.ok(r.logs.some(l => l.cure_status === 'PASS' && String(l.cure_reason).includes(`was asked for once on: ${CHECK[side]}. Now ${CHECK[side]} MISSES`)));
  }
});

test('NL-2 only the verse left out is needed: what the first ground gave is joined to it', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const bare = { id: CHECK[side], grade: 'MISSES', rows_answered: [{ rows: ['Hebrews 7:14'], answer: 'It names the tribe.' }] };
    const r = await judge(first(side), [reply(side, SHORT(side)), only1(bare)], parts);
    assert.deepEqual([r.sent.length, r.outcome.removed, gradeOf(r.outcome, CHECK[side]), fails(r.outcome, side)], [2, false, 'MISSES', 1]);
  }
});

test('NL-3 still left out: the grade stands, no link fails, and it is not asked for again', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const r = await judge(first(side), [reply(side, SHORT(side)), only1(SHORT(side))], parts);
    assert.deepEqual([r.sent.length, r.outcome.removed, gradeOf(r.outcome, CHECK[side]), fails(r.outcome, side)], [2, false, 'MISSES', 0]);
    assert.ok(r.logs.some(l => String(l.cure_reason).includes(`the ground is still not shown on: ${CHECK[side]}`)));
  }
});

test('NL-4 the reply gives MEETS: MEETS stands, and nothing else of that reply is taken', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const met = { id: CHECK[side], side, verse: 'Romans 1:3', grade: 'MEETS', statement: 'The answer takes up the words.' };
    const more = { ...MISS(other(side)) };
    const r = await judge(first(side), [reply(side, SHORT(side)), { ...reply(side, met), links: [{ ...linkBack(side, NOF('G1')), status: 'CONCEDED' }], answer_checks: [met, more] }], parts);
    assert.deepEqual([r.sent.length, r.outcome.removed, gradeOf(r.outcome, CHECK[side]), gradeOf(r.outcome, KEY[side]), gradeOf(r.outcome, CHECK[other(side)]), fails(r.outcome, side)], [2, false, 'MEETS', 'STANDS', 'MEETS', 0]);
  }
});

test('NL-5 a reply that is lost, cut off, not readable or faulty leaves the sheet as it was', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    for (const back of [new Error('socket hang up'), { ...only1(MISS(side)), cut: true }, 'no sheet', { links: [] }, only1({ ...MISS(side), grade: 'BROKEN' }), only1(MISS(other(side))), only1({ ...MISS(side), grade: 'UNANSWERED' })]) {
      const r = await judge(first(side), [reply(side, SHORT(side)), back], parts);
      assert.deepEqual([r.sent.length, r.outcome.removed, gradeOf(r.outcome, CHECK[side]), gradeOf(r.outcome, CHECK[other(side)]), fails(r.outcome, side)], [2, false, 'MISSES', 'MEETS', 0], JSON.stringify(back)?.slice(0, 80));
      assert.ok(r.logs.some(l => String(l.cure_reason).includes('The sheet stands as before: ')));
    }
  }
});

test('NL-6 a lack that was named before is not asked for again; another lack of the same check is', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const whole = sheet(both(side, ALL()));
    const withCheck = (check: Any): Any => ({ ...whole, answer_checks: whole.answer_checks.map((a: Any) => (a.id === CHECK[side] ? check : a)) });
    const again = await judge(withCheck(SHORT(side)), [only1(SHORT(side))], parts);
    assert.deepEqual([again.sent.length, gradeOf(again.outcome, CHECK[side]), fails(again.outcome, side)], [1, 'MISSES', 0]);
    const { miss_ground: _g, rows_answered: _r, ...noGround } = MISS(side);
    const later = await judge(withCheck(noGround), [only1(SHORT(side)), only1(MISS(side))], parts);
    assert.ok(later.sent[0].includes('names none of its three grounds'));
    assert.deepEqual([later.sent.length, gradeOf(later.outcome, CHECK[side]), fails(later.outcome, side)], [2, 'MISSES', 1]);
  }
});

test('NL-7 the checks of both seats go in one call', async () => {
  for (const parts of [false, true]) {
    seats(true, true);
    const mine = sheet({ DEFENDER: ALL(NOF('G1')), CHALLENGER: ALL(NOF('G1')) });
    const r = await judge(mine, [{ links: SIDES.map(s => linkBack(s, NOF('G1'))), answer_checks: SIDES.map(SHORT), collisions: [] }, { answer_checks: SIDES.map(MISS) }], parts);
    assert.equal(r.sent.length, 2);
    for (const side of SIDES) assert.ok(r.sent[1].includes(`ANSWER CHECK ${CHECK[side]}, Romans 1:3, on a ${side === 'DEFENDER' ? 'Defender' : 'Challenger'} link`));
    assert.deepEqual(SIDES.map(s => fails(r.outcome, s)), [1, 1]);
  }
});

test('NL-8 beside a second fault of another class, repaired or not, the return is asked and its reply counts', async () => {
  for (const { side, parts } of kinds) for (const cured of [true, false]) {
    only(side);
    process.env.CIRCULAR_GROUND_QUOTED_ENABLED = 'true';
    const f = first(side);
    const sound = f.links.find((l: Any) => l.side === side && l.id !== KEY[side]);
    const bad = { ...sound, status: 'UNFOOTED_L4', reason: 'The step is circular.' };
    const faulty = { ...f, links: f.links.map((l: Any) => (l === sound ? bad : l)) };
    const r1 = reply(side, SHORT(side));
    const r = await judge(faulty, [{ ...r1, links: [...r1.links, cured ? sound : bad] }, only1(MISS(side))], parts);
    process.env.CIRCULAR_GROUND_QUOTED_ENABLED = '';
    assert.equal(r.sent.length, 2);
    assert.ok(!r.sent[1].includes('says that a step is circular'));
    if (cured) assert.deepEqual([r.outcome.removed, gradeOf(r.outcome, CHECK[side]), fails(r.outcome, side)], [false, 'MISSES', 1]);
    else if (!r.outcome.removed) assert.equal(gradeOf(r.outcome, CHECK[side]), 'MISSES');
  }
});

test('NL-9 what counts as named before: the kind of the lack, and each verse by itself', () => {
  const line = (id: string, lacks: string): string => `1. ANSWER CHECK ${id}, Romans 1:3, on a Defender link, is graded "MISSES", and its ground is not shown: ${lacks}. Give this answer check once more, whole, with its ground. ${LINE}`;
  const rows = (v: string): string => `\`rows_answered\` does not name these verses, which the Defender laid in its answers to Romans 1:3: ${v}`;
  const words = (w: string): string => `the words given as \`link_words\` ("${w}") do not stand in D4, which reads: "a claim\nof two lines"`;
  const asked = [line('V15', `${words('one')}; ${rows('Luke 1:31, Luke 1:32')}`), line('V1', rows('Luke 1:3'))];
  const is = (id: string, ...lacks: string[]): boolean => lacksNotNamedBefore({ id, lacks }, asked);
  assert.equal(is('V15', words('two'), rows('Luke 1:32')), false);
  assert.equal(is('V15', rows('Luke 1:32, Luke 1:3')), true);
  assert.equal(is('V15', '`not_shown` names no layer and no link that is not shown'), true);
  assert.equal(is('V1', words('one')), true);
  assert.equal(is('V1', rows('Luke 1:3')), false);
  assert.equal(is('V2', rows('Luke 1:3')), true);
  assert.equal(is('V15'), false);
});

/** A return that gives only `keystone_lines` for a link (Wall 22048 D). */
const linesOnly = (side: Side, g: Any): Any => ({ id: KEY[side], side, keystone_lines: [g] });
const linkOf = (o: Any, side: Side): Any => o.verdict_ledger.links.find((l: Any) => l.id === KEY[side]);

test('KL-1 a link given with its `keystone_lines` alone keeps its earlier status and layers, its lines are read, and it is no fault', async () => {
  for (const { side, parts } of kinds) for (const status of [undefined, null, '']) for (const whole of [true, false]) {
    only(side);
    const link = { ...linesOnly(side, e('G1')), ...(status === undefined ? {} : { status }) };
    const r = await judge(first(side), [whole ? { links: [link], answer_checks: [], collisions: [] } : { links: [link] }], parts);
    const l = linkOf(r.outcome, side);
    assert.deepEqual([r.sent.length, r.outcome.removed, l.status, !!l.layers?.l4, !!l.keystone_lines.find((x: Any) => x.line === 'G1').footing, l.keystone_lines.length], [1, false, 'STANDS', true, true, given(side, ALL()).length]);
    assert.ok(!JSON.stringify(r.logs.slice(-1)).includes('INVALID_ENUM'));
    assert.equal(fails(r.outcome, side), 0);
  }
});

test('KL-2 a link that was not graded STANDS keeps that status too', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const f = first(side);
    const unfooted = { ...f, links: f.links.map((l: Any) => (l.id === KEY[side] ? { ...l, status: 'UNFOOTED_L4', reason: 'Only one lower layer is shown.' } : l)) };
    const r = await judge(unfooted, [{ links: [linesOnly(side, e('G1'))], answer_checks: [], collisions: [] }], parts);
    assert.deepEqual([r.outcome.removed, linkOf(r.outcome, side).status], [false, 'UNFOOTED_L4']);
  }
});

test('KL-3 beside a miss in the same reply the lines and the miss are both taken, and the keystone fails', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const r = await judge(first(side), [{ links: [linesOnly(side, NOF('G1'))], answer_checks: [MISS(side)], collisions: [] }], parts);
    assert.deepEqual([r.outcome.removed, linkOf(r.outcome, side).status, gradeOf(r.outcome, CHECK[side]), fails(r.outcome, side), fails(r.outcome, other(side))], [false, 'STANDS', 'MISSES', 1, 0]);
  }
});

test('KL-4 what is a fault stays one: a status that is no grade, no lines and no status, and a first sheet without a status', () => {
  const read = (link: Any, earlier?: Any): Any => parseJudgeLedgerJson(JSON.stringify({ links: [link], answer_checks: [], collisions: [] }), checklist, { noDefaultGradeOnInvalid: true, ...(earlier ? { earlierLinks: [earlier] } : {}) })!;
  for (const side of SIDES) {
    only(side);
    const was = { id: KEY[side], side, status: 'STANDS' };
    const faultsOf = (l: Any): number => (l.parse_defects || []).length;
    assert.equal(faultsOf(read(linesOnly(side, e('G1')), was)), 0);
    assert.equal(faultsOf(read(linesOnly(side, e('G1')))), 1, 'no earlier sheet');
    assert.equal(faultsOf(read(linesOnly(side, e('G1')), { ...was, status: 'UNREADABLE' })), 1, 'no earlier status');
    assert.equal(faultsOf(read({ ...linesOnly(side, e('G1')), status: 'WEAK' }, was)), 1);
    assert.equal(faultsOf(read({ id: KEY[side], side }, was)), 1);
    assert.equal(faultsOf(read({ ...linesOnly(side, e('G1')), keystone_lines: [] }, was)), 1);
  }
});
