/** The reply to a return, mended in its closing marks alone, is taken where it answers every item that was asked for (Wall 22227, 1). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keystoneLines } from '../core/keystone_statement.ts';
import { extractCanonicalChecklist } from '../core/verdict_ledger.ts';
import { readWholeSheet } from '../core/sheet_mend.ts';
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
  const p1: Any = await parseAndValidateWaveBjPass1(cp, cfg as Any, 'panel', typeof first === 'string' ? first : JSON.stringify(first), [{ role: 'user', content: 'x' }], transports, 'PANEL_JUDGING', first?.cut ? 'length' : 'stop');
  if (!p1.outcome.step2_pending_defects?.length) return { sent, outcome: p1.outcome, logs: p1.logs };
  const r = await runWaveBjStep2RetryInFreshStep(cp, [{ ...p1.outcome, ...(parts ? { sheet_given_in_parts: true } : {}) }], transports, 'PANEL_JUDGING');
  return { sent, outcome: r.updatedOutcomes[0], logs: [...p1.logs, ...r.logs] };
}
const ALL = (first: Any = e('G1')): Any[] => [first, OFF_POINT, e('G4')];
// The reply of a judge that corrects itself.
const MISS = (side: Side): Any => ({
  id: CHECK[side], side, verse: 'Romans 1:3', grade: 'MISSES', layers: layers('Romans 1:3', 'Hebrews 7:14'),
  miss_ground: { link_words: side === 'DEFENDER' ? 'He is as declared' : 'She is as declared', case: 'NOT FOOTED', answer_words: `G1: "${GRANT}"`, not_shown: 'G1: no layer shows how the keystone agrees with it' },
  rows_answered: [{ rows: ['Romans 1:3', 'Hebrews 7:14'], answer: 'They give the seed.' }],
});
const linkBack = (side: Side, g: Any): Any => ({ id: KEY[side], side, status: 'STANDS', layers: side === 'DEFENDER' ? layers('Romans 1:3', 'Hebrews 7:14') : layers('Luke 1:34', 'Matthew 1:25'), keystone_lines: [g] });
const gradeOf = (o: Any, id: string): string => [...o.verdict_ledger.links, ...o.verdict_ledger.answer_checks].find((x: Any) => x.id === id).status ?? o.verdict_ledger.answer_checks.find((x: Any) => x.id === id).grade;
const both = (side: Side, mine: Any[]): Record<Side, Any[]> => ({ [side]: mine, [other(side)]: [e('G1'), e('G2'), e('G3')] }) as Record<Side, Any[]>;



const first = (side: Side): Any => sheet(both(side, ALL(NOF('G1'))));
const reply = (side: Side): Any => ({ links: [linkBack(side, NOF('G1'))], answer_checks: [MISS(side)], collisions: [] });
const fails = (o: Any, side: Side): number => o.derived_outcome[side === 'DEFENDER' ? 'def_breakdown' : 'chal_breakdown'].total;
const grades = (o: Any): Any => o.verdict_ledger && [...o.verdict_ledger.links.map((l: Any) => [l.id, l.status]), ...o.verdict_ledger.answer_checks.map((c: Any) => [c.id, c.grade])];


const MARKS = 'JUDGE_SHEET_CLOSING_MARKS_MENDED_ENABLED';
const ASKED = 'RETURN_MENDED_BY_ITEMS_ASKED_ENABLED';
const set = (v: boolean): void => void Object.assign(process.env, { [MARKS]: 'true', [ASKED]: v ? 'true' : '', FIRST_READABLE_SHEET_RETURN_ENABLED: '' });
/** The sentence stands beside the layers, as the form of the sheet has it. */
const inForm = (x: Any): Any => {
  if (Array.isArray(x)) return x.map(inForm);
  if (!x || typeof x !== 'object') return x;
  const { layers: ly, ...rest } = x;
  const { statement, ...four } = ly || {};
  return { ...Object.fromEntries(Object.entries(rest).map(([k, y]) => [k, inForm(y)])), ...(ly ? { layers: four } : {}), ...(statement ? { statement } : {}) };
};
/** One closing mark too many, after the first item of the first list that holds one: the slip of Spark 1.3 on 12-31. */
const slip = (o: Any): string => { const t = JSON.stringify(inForm(o)); const p = t.indexOf('}],"answer_checks"'); const q = p < 0 ? t.lastIndexOf('}]') : p; return `${t.slice(0, q)}}${t.slice(q)}`; };
const logOf = (logs: Any[]): number => logs.filter(l => /CLOSING MARK MENDED BY CODE/.test(JSON.stringify(l))).length;

test('RA-1 a mended reply that answers what was asked for is taken as the same reply without the slip; with the setting off nothing of it is', async () => {
  for (const side of SIDES) for (const parts of [true, false]) {
    only(side); set(true);
    const plain = await judge(first(side), [reply(side)], parts);
    const r = await judge(first(side), [slip(reply(side))], parts);
    assert.deepEqual(grades(r.outcome), grades(plain.outcome));
    assert.deepEqual([gradeOf(r.outcome, CHECK[side]), fails(r.outcome, side), fails(r.outcome, other(side)), logOf(r.logs)], ['MISSES', 1, 0, 1]);
    set(false);
    const was = await judge(first(side), [slip(reply(side))], parts);
    assert.deepEqual([gradeOf(was.outcome, CHECK[side]), fails(was.outcome, side), logOf(was.logs)], ['MEETS', 0, 0]);
  }
});

test('RA-2 a mended reply that leaves out one item asked for changes nothing', async () => {
  for (const side of SIDES) {
    only(side); set(true);
    const none = { ...reply(side), links: [], answer_checks: [{ ...MISS(other(side)) }] };
    const r = await judge(first(side), [slip(none)], true);
    set(false);
    const was = await judge(first(side), [slip(none)], true);
    assert.deepEqual([grades(r.outcome), r.outcome.removed, logOf(r.logs)], [grades(was.outcome), was.outcome.removed, 0]);
  }
});

test('RA-3 a grade that was not asked for stays as cast, also where the return went to a sheet given whole', async () => {
  for (const side of SIDES) for (const parts of [true, false]) {
    only(side); set(true);
    const o = other(side);
    const more = { ...reply(side), links: [...reply(side).links, { ...linkBack(o, e('G1')), status: 'CONCEDED' }], answer_checks: [MISS(side), MISS(o)] };
    const r = await judge(first(side), [slip(more)], parts);
    assert.deepEqual([gradeOf(r.outcome, CHECK[side]), gradeOf(r.outcome, KEY[o]), gradeOf(r.outcome, CHECK[o]), fails(r.outcome, o)], ['MISSES', 'STANDS', 'MEETS', 0]);
  }
});

test('RA-4 a first sheet keeps its measure: every item of the checklist', async () => {
  for (const side of SIDES) {
    only(side); set(true);
    assert.equal(readWholeSheet(slip(reply(side)), checklist).ledger, null);
    const r = await judge(slip(reply(side)), [first(side)]);
    assert.equal(logOf(r.logs), 0);
    const whole = readWholeSheet(slip(first(side)), checklist);
    assert.deepEqual([whole.marks.length, whole.askedOnly], [1, undefined]);
  }
});

test('RA-5 what counts as answered, for each kind of item', () => {
  for (const side of SIDES) {
    only(side); set(true);
    const o = other(side);
    const d = (item_id: string, more: Any = {}): Any => ({ item_id, code: 'MISSING_FOUR_PARTS', reason: 'x', ...more });
    const takes = (back: Any, ...asked: Any[]): boolean => readWholeSheet(slip(back), checklist, undefined, asked).askedOnly === true;
    const check = { ...MISS(side) };
    const answers = { answer_checks: [check] };
    assert.deepEqual([takes(answers, d(CHECK[side])), takes(answers, d(CHECK[side]), d(CHECK[o])), takes(answers, d(KEY[side]))], [true, false, false]);
    assert.equal(takes({ answer_checks: [{ ...check, grade: 'PERHAPS' }] }, d(CHECK[side])), false, 'no grade that can be read');
    assert.equal(takes({ answer_checks: [check, { ...check, grade: 'MEETS' }] }, d(CHECK[side])), false, 'two grades for one item');
    const lines = { links: [{ id: KEY[side], side, keystone_lines: [e('G1')] }] };
    assert.deepEqual([takes(lines, d(KEY[side], { phase2_part: 'KEYSTONE_STATEMENT' })), takes(lines, d(KEY[side], { code: 'GRANT_FOOTING_RETURN' })), takes(lines, d(KEY[side]))], [true, true, false]);
    assert.equal(takes(answers, d(KEY[side], { code: 'GRANT_FOOTING_RETURN', also_ids: [CHECK[side]] })), true, 'the press that a grant leads to');
    const agree = { concede_answers: [{ id: KEY[side], answer: 'AGREE', layers: layers('Romans 1:3', 'Hebrews 7:14') }] };
    assert.deepEqual([takes(agree, d(KEY[side], { phase2_part: 'B3' })), takes(agree, d(KEY[o], { phase2_part: 'B3' })), takes(agree, d(KEY[side]))], [true, false, false]);
    const own = { statement_answers: [{ side, point: 'WEAKEST', id: KEY[side], grade: 'STANDS', layers: layers('Romans 1:3', 'Hebrews 7:14') }] };
    assert.deepEqual([takes(own, d(`${side}_WEAKEST`, { phase2_part: 'S4' })), takes(own, d(`${side}_STRONGEST`, { phase2_part: 'S4' })), takes(own, d('D2_vs_C2', { phase2_part: 'S4' }))], [true, false, true]);
    assert.deepEqual([takes(answers, d('LEDGER')), takes(answers)], [false, false]);
  }
});

test('RA-6 the second return, on a lack that first appears in the reply, reads a mended reply by the same measure', async () => {
  for (const side of SIDES) {
    only(side);
    const bare = { ...reply(side), answer_checks: [{ ...MISS(side), miss_ground: undefined }] };
    const more = { links: [], answer_checks: [MISS(side), MISS(other(side))], collisions: [] };
    set(true);
    const plain = await judge(first(side), [bare, more], true);
    const r = await judge(first(side), [bare, slip(more)], true);
    assert.deepEqual([plain.sent.length, r.sent.length, grades(r.outcome), logOf(r.logs)], [2, 2, grades(plain.outcome), 1]);
    assert.deepEqual([fails(r.outcome, side), gradeOf(r.outcome, CHECK[other(side)])], [1, 'MEETS']);
    set(false);
    const was = await judge(first(side), [bare, slip(more)], true);
    assert.deepEqual([fails(was.outcome, side), logOf(was.logs)], [0, 0]);
  }
});
