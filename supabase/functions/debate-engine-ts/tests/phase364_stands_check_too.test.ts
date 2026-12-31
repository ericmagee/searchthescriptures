/** A judge that corrects a "STANDS" in its one return may give the answer check with it, and that check counts, both seats alike (Walls 22121, 22122). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checksOfPress, withCheckToo } from '../core/stands_shown.ts';
import { extractCanonicalChecklist, sameVerse } from '../core/verdict_ledger.ts';
import { parseAndValidateWaveBjPass1, runWaveBjStep2RetryInFreshStep } from '../orchestrator/stages_panel.ts';

type Any = any;
const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const PAIRS = ['MISS_GROUND', 'MISSED_PRESS_WORDS', 'PRESS_REASON', 'BREAK_BY_MEANING', 'BROKEN_LINK_WORDS'];
/** What else a sheet can lack is asked in its own test file. */
const OFF = ['STANDS_GROUNDS', 'FOOTING_LINK', 'OPEN_WORDS', 'GRANT_FOOTING', 'WEIGH_FIRST_ROWS'];
const seats = (d: boolean, c: boolean): void => void Object.assign(process.env, {
  DECISION_STATEMENTS_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', ANSWER_CHECK_CONDITION_ENABLED: 'true', KEYSTONE_STATEMENT_ENABLED: '', OWN_SHEET_QUESTIONS_ENABLED: '', JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: '',
  MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true', MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
  ...Object.fromEntries(PAIRS.flatMap(n => SIDES.map(s => [`${n}_${s}_ENABLED`, 'true']))),
  ...Object.fromEntries(OFF.flatMap(n => SIDES.map(s => [`${n}_${s}_ENABLED`, '']))),
  STANDS_SHOWN_DEFENDER_ENABLED: d ? 'true' : '', STANDS_SHOWN_CHALLENGER_ENABLED: c ? 'true' : '',
});
const only = (s: Side): void => seats(s === 'DEFENDER', s === 'CHALLENGER');
const other = (s: Side): Side => (s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');

const KJV: Record<string, string> = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
};
const v = (r: string): string => `${r} "${KJV[r]}"`;
const KEPT = 'So I infer that the child that is named here came by the house of the father.';
const chain = `### DECLARED CHAIN\n1. He is of the seed: [L1] ${v('Romans 1:3')} [L3] ${v('Hebrews 7:14')}\n2. He is as declared: [L1] ${v('Romans 1:3')} [L3] ${v('Hebrews 7:14')}`;
const answer = `ANSWER: Romans 1:3\n[L1] ${v('Romans 1:3')}\n[L3] ${v('Hebrews 7:14')}\n[L4] ${KEPT}`;
const rounds: Record<string, string> = { CR1: chain, DR1: chain, CR2: '', DR2: '', CR3: answer, DR3: answer };
const L = { DEFENDER: 'D', CHALLENGER: 'C' } as const;
/** Two links of one side are pressed at one verse: V1 and P1 on the second link, V2 and P2 on the first. */
const checklistOf = (side: Side): Any => {
  const at = side === 'DEFENDER' ? 'def_link' : 'chal_link';
  return {
    ...extractCanonicalChecklist(rounds),
    pressed_verses: [[1, 2], [2, 1]].map(([n, l]) => ({ id: `V${n}`, side, verse: 'Romans 1:3', target_link: `${L[side]}${l}`, means: 'the seed of David is told of a man' })),
    collisions: [[1, 2], [2, 1]].map(([n, l]) => ({ id: `P${n}`, target_side: side, def_link: null, chal_link: null, [at]: `${L[side]}${l}`, premise: n, verse: 'Romans 1:3', verses: ['Romans 1:3', 'Hebrews 7:14'] })),
  };
};
const layers = (): Any => ({ l1: v('Romans 1:3'), l2: 'NOT LAID', l3: v('Hebrews 7:14'), links: { l1: 'It states it.', l3: 'It says the same.' }, l4: 'The step stands on the two rows.', statement: 'It stands on the two rows.' });
const BARE = 'Romans 1:3 and Hebrews 7:14 agree with the link in every way that was pressed.';
const SAID = (side: Side): string => `Romans 1:3: the side showed it, [${side === 'DEFENDER' ? 'CR3' : 'DR3'}] "${KEPT}"`;
const press = (side: Side, n: number, grade: string, reason: string): Any => ({
  id: `P${n}`, side, verse: 'Romans 1:3', [side === 'DEFENDER' ? 'def_link' : 'chal_link']: `${L[side]}${3 - n}`, grade, reason, pressed_verse: v('Romans 1:3'), quoted_answer: KEPT, why_not_fit: '', layers: layers(),
});
const open = (side: Side): Any => press(side, 1, 'UNDERDETERMINED', `OPEN: (b) Romans 1:3 and "He is as declared": the step is not shown.`);
const met = (side: Side, n: number): Any => ({ id: `V${n}`, side, verse: 'Romans 1:3', grade: 'MEETS', statement: `The answer says "${KEPT}"` });
const missed = (side: Side, ground = true): Any => ({
  id: 'V1', side, verse: 'Romans 1:3', grade: 'MISSES', layers: layers(),
  ...(ground ? {
    miss_ground: { link_words: 'He is as declared', case: 'NOT FOOTED', answer_words: KEPT, not_shown: 'the step that he came by the house of the father: [L2] and [L3]' },
    rows_answered: [{ rows: ['Romans 1:3', 'Hebrews 7:14'], answer: 'They give the seed.' }],
  } : {}),
});
const sheet = (side: Side): Any => {
  const cl = checklistOf(side);
  return {
    links: [...cl.defender_links, ...cl.challenger_links].map((l: Any) => ({ id: l.id, side: l.side, status: 'STANDS', layers: layers() })),
    answer_checks: [met(side, 1), met(side, 2)], collisions: [press(side, 1, 'STANDS', BARE), press(side, 2, 'STANDS', SAID(side))],
  };
};
async function judge(side: Side, backs: Any[], parts = false, first = JSON.stringify(sheet(side))): Promise<{ sent: string[]; outcome: Any }> {
  const sent: string[] = [];
  const cfg = { seat: 'sol', fam: 'openai', api_model: 'judge-model' };
  const cp: Any = {
    run_token: 't', topic: 'x', rounds, canonical_checklist: checklistOf(side), call_costs: [], enforcer_log: [], bad_testimony_dashboard: null,
    request: { panel: { verdict_ledger_enabled: true, judge_statement: { enabled: false } } }, seats: { judges: [cfg], enforcer: null, reserve: null, alternates: [] },
    verse_sheets: { CR1: Object.entries(KJV).map(([r, text]) => ({ book: r.split(' ')[0], chapter: Number(r.match(/(\d+):/)![1]), verse: Number(r.split(':')[1]), text })) },
  };
  const transports: Any = {
    db: { rpc: async () => null, select: async () => [] },
    llm: { call: async (x: Any) => { sent.push(x.messages.at(-1).content); return { text: JSON.stringify(backs[sent.length - 1] ?? {}), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } },
  };
  const p1: Any = await parseAndValidateWaveBjPass1(cp, cfg as Any, 'panel', first, [{ role: 'user', content: 'x' }], transports, 'PANEL_JUDGING', 'stop');
  if (!p1.outcome.step2_pending_defects?.length) return { sent, outcome: p1.outcome };
  const r = await runWaveBjStep2RetryInFreshStep(cp, [{ ...p1.outcome, ...(parts ? { sheet_given_in_parts: true } : {}) }], transports, 'PANEL_JUDGING');
  return { sent, outcome: r.updatedOutcomes[0] };
}
const TOO = 'Where you now find that the step is not shown, give the answer check at that verse again with it (V1), whole.';
const of = (o: Any, id: string): string => [...o.verdict_ledger.answer_checks, ...o.verdict_ledger.collisions].find((x: Any) => x.id === id).grade;
const fails = (o: Any, side: Side): number => o.derived_outcome[side === 'DEFENDER' ? 'def_breakdown' : 'chal_breakdown'].total;
const kinds = SIDES.flatMap(side => [false, true].map(parts => ({ side, parts })));
const back = (collisions: Any[], answer_checks: Any[] = []): Any => ({ links: [], answer_checks, collisions });
const end = (r: { sent: string[]; outcome: Any }, side: Side): Any[] => [r.sent.length, r.outcome.removed, of(r.outcome, 'P1'), of(r.outcome, 'V1'), of(r.outcome, 'V2'), fails(r.outcome, side), fails(r.outcome, other(side))];

test('SC-1 the return names the check of that press alone and asks for it in its form; without the setting of the seat it does not', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const on = await judge(side, [back([press(side, 1, 'STANDS', SAID(side))])], parts);
    assert.ok(on.sent[0].includes(`or grade it again, with its layers. ${TOO} This return asks for no particular grade.`));
    assert.ok(on.sent[0].includes('ANSWER CHECKS, A CONDITION.') && on.sent[0].includes('Your other grades stay as given, except any answer check named above. Do not repeat them or change them.'));
    assert.ok(!on.sent[0].includes('COLLISION P2'));
    only(other(side));
    assert.equal((await judge(side, [], parts)).sent.length, 0);
  }
});

test('SC-2 UNDERDETERMINED with MISSES and its ground: that link fails, and the other link at that verse does not', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    assert.deepEqual(end(await judge(side, [back([open(side)], [missed(side)])], parts), side), [1, false, 'UNDERDETERMINED', 'MISSES', 'MEETS', 1, 0]);
    // A check that the return does not name is not taken.
    const more = { ...missed(side), id: 'V2', miss_ground: { ...missed(side).miss_ground, link_words: 'He is of the seed' } };
    assert.deepEqual(end(await judge(side, [back([open(side)], [missed(side), more])], parts), side), [1, false, 'UNDERDETERMINED', 'MISSES', 'MEETS', 1, 0]);
  }
});

test('SC-3 the other replies: no check, words of the side, no words again', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    assert.deepEqual(end(await judge(side, [back([open(side)])], parts), side), [1, false, 'UNDERDETERMINED', 'MEETS', 'MEETS', 0, 0]);
    assert.deepEqual(end(await judge(side, [back([press(side, 1, 'STANDS', SAID(side))])], parts), side), [1, false, 'STANDS', 'MEETS', 'MEETS', 0, 0]);
    assert.deepEqual(end(await judge(side, [back([press(side, 1, 'STANDS', BARE)])], parts), side), [1, false, 'STANDS', 'MEETS', 'MEETS', 0, 0]);
  }
});

test('SC-4 MISSES with no ground is asked for its ground once: given, the link fails; not given, it does not', async () => {
  for (const { side, parts } of kinds) {
    only(side);
    const bare = back([open(side)], [missed(side, false)]);
    assert.deepEqual(end(await judge(side, [bare, { answer_checks: [missed(side)] }], parts), side), [2, false, 'UNDERDETERMINED', 'MISSES', 'MEETS', 1, 0]);
    assert.deepEqual(end(await judge(side, [bare, { answer_checks: [missed(side, false)] }], parts), side), [2, false, 'UNDERDETERMINED', 'MISSES', 'MEETS', 0, 0]);
  }
});

test('SC-5 a press of several verses names each check of its own link, and no other', () => {
  for (const side of SIDES) {
    only(side);
    const cl = checklistOf(side);
    const v = (id: string, verse: string, of: Side, l: number): Any => ({ id, side: of, verse, target_link: `${L[of]}${l}`, means: 'x' });
    cl.pressed_verses = [v('V1', 'Romans 1:3', side, 2), v('V2', 'Romans 1:3', side, 1), v('V3', 'Hebrews 7:14', side, 2), v('V4', 'Luke 1:34', side, 2), v('V5', 'Hebrews 7:14', other(side), 2)];
    assert.deepEqual(checksOfPress(cl, 'P1', side, sameVerse), ['V1', 'V3']);
    assert.deepEqual([checksOfPress(cl, 'P1', null, sameVerse), checksOfPress(cl, 'P9', side, sameVerse), checksOfPress(null, 'P1', side, sameVerse)], [[], [], []]);
    assert.ok(withCheckToo(side, 'This return asks for no particular grade.', ['V1', 'V3', 'V6']).includes('give the answer check at each such verse again with it (V1, V3, V6), whole. This return'));
    only(other(side));
    assert.deepEqual(checksOfPress(cl, 'P1', side, sameVerse), []);
  }
});

test('SC-6 behind a first sheet that nobody could read, the check that only the text of the return names is taken all the same (Wall 22200, 1 b)', async () => {
  process.env.FIRST_READABLE_SHEET_RETURN_ENABLED = 'true';
  for (const side of SIDES) {
    only(side);
    const more = { ...missed(side), id: 'V2', miss_ground: { ...missed(side).miss_ground, link_words: 'He is of the seed' } };
    assert.deepEqual(end(await judge(side, [sheet(side), back([open(side)], [missed(side), more])], false, '{"links": ['), side), [2, false, 'UNDERDETERMINED', 'MISSES', 'MEETS', 1, 0]);
  }
  process.env.FIRST_READABLE_SHEET_RETURN_ENABLED = '';
});
