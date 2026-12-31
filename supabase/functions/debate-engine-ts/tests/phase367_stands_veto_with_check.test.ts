/** Final Oversight's veto of a press that STANDS goes to the judge beside its veto of the check it rests on, in the one return (Wall 22201, 3). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { stagePanelOversightAnswers } from '../orchestrator/stages_panel.ts';

type Any = any;
const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const other = (s: Side): Side => (s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');
const seats = (d: boolean, c: boolean): void => void Object.assign(process.env, {
  CHANGED_CHECK_RETURNS_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', ANSWER_CHECK_CONDITION_ENABLED: 'true',
  STANDS_VETO_WITH_CHECK_DEFENDER_ENABLED: d ? 'true' : '', STANDS_VETO_WITH_CHECK_CHALLENGER_ENABLED: c ? 'true' : '',
});
const only = (s: Side): void => seats(s === 'DEFENDER', s === 'CHALLENGER');

const KJV: Record<string, string> = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
};
const v = (r: string): string => `${r} "${KJV[r]}"`;
const KEPT = 'He is of the fruit of the loins of David, and that descent I hold.';
const layers = (l4 = 'The step stands on the two rows.'): Any => ({ l1: v('Romans 1:3'), l2: 'G4690 sperma: something sown, seed, offspring', l3: v('Hebrews 7:14'), links: { l1: 'The row states the seed of David in the flesh.', l2: 'The word is the word for seed.', l3: 'The row names the tribe that he sprang out of.' }, l4 });
const L = { DEFENDER: 'D', CHALLENGER: 'C' } as const;
const at = (side: Side, n: number): Any => ({ def_link: side === 'DEFENDER' ? `D${n}` : null, chal_link: side === 'CHALLENGER' ? `C${n}` : null });
/** V1 and P1 speak to link 5 at Romans 1:3; V2 to link 5 at another verse; V3 and P3 to link 2 at Romans 1:3; V4 and P4 to the other side. */
const checklistOf = (side: Side): Any => ({
  defender_links: [], challenger_links: [],
  pressed_verses: [['V1', side, 5, 'Romans 1:3'], ['V2', side, 5, 'Luke 1:34'], ['V3', side, 2, 'Romans 1:3'], ['V4', other(side), 5, 'Romans 1:3']].map(([id, s, n, verse]) => ({ id, side: s, verse, target_link: `${L[s as Side]}${n}`, means: 'x' })),
  collisions: [['P1', side, 5], ['P3', side, 2], ['P4', other(side), 5]].map(([id, s, n]) => ({ id, target_side: s, premise: 1, verse: 'Hebrews 7:14', verses: ['Hebrews 7:14', 'Romans 1:3'], ...at(s as Side, n as number) })),
});
const ledgerOf = (side: Side, press = 'STANDS', check = 'MEETS'): Any => ({
  links: SIDES.flatMap(s => [2, 5].map(n => ({ id: `${L[s]}${n}`, side: s, status: 'STANDS', layers: layers(), reason: 'It stands.' }))),
  answer_checks: checklistOf(side).pressed_verses.map((p: Any) => ({ id: p.id, side: p.side, verse: p.verse, grade: check, layers: { ...layers(), statement: `The answer says "${KEPT}"` } })),
  collisions: checklistOf(side).collisions.map((c: Any) => ({ ...c, grade: press, layers: layers(), reason: `The side showed it, "${KEPT}"` })),
});
const veto = (item_id: string, o: Any = {}): Any => ({ seat: 'sol', item_id, verdict: 'VETO', reason: `The answer at ${item_id} names no row for this step.`, layers: layers(), ...o });
const play = (side: Side, vetoes: Any[], ledger = ledgerOf(side)): { sent: string[]; unsent: string[]; findings: Any[]; ledger: Any } => {
  const r = applyReconsiderationAndOversight(ledger, 'sol', { items: [] } as Any, [], vetoes, undefined, { rounds: {}, checklist: checklistOf(side) } as Any, { oversightFindingsToJudgeOnly: true });
  return { sent: r.pending_oversight_findings!.map(f => `${f.item_id} ${f.kind} ${f.current_grade}`), unsent: (r.vetoes_without_finding || []).map(x => x.item_id), findings: r.pending_oversight_findings!, ledger: r.ledger };
};

test('VC-1 both vetoes go to the judge together, in whatever order Oversight wrote them; the setting of the other seat does not send it', () => {
  for (const side of SIDES) for (const vetoes of [[veto('V1'), veto('P1')], [veto('P1'), veto('V1')]]) {
    only(side);
    assert.deepEqual([play(side, vetoes).sent, play(side, vetoes).unsent], [['V1 answer_check MEETS', 'P1 collision STANDS'], []]);
    only(other(side));
    assert.deepEqual([play(side, vetoes).sent, play(side, vetoes).unsent], [['V1 answer_check MEETS'], ['P1']]);
  }
});

test('VC-2 a veto of STANDS stays unsent alone, and beside a check of another verse, another link or the other side', () => {
  seats(true, true);
  for (const side of SIDES) {
    assert.deepEqual([play(side, [veto('P1')]).sent, play(side, [veto('P1')]).unsent], [[], ['P1']]);
    for (const v of ['V2', 'V3', 'V4']) assert.deepEqual(play(side, [veto(v), veto('P1')]).unsent, ['P1'], v);
    assert.deepEqual(play(side, [veto('V1', { verdict: 'APPROVE' }), veto('P1')]).unsent, ['P1']);
    assert.deepEqual(play(side, [veto('V1', { seat: 'terra' }), veto('P1')]).unsent, ['P1']);
    assert.deepEqual(play(side, [veto('V1'), veto('V3'), veto('P1'), veto('P3')]).sent.length, 4);
  }
});

test('VC-3 a veto of STANDS without its layers or its reason stays unsent, one given twice goes once, and no grade is changed by code', () => {
  seats(true, true);
  for (const side of SIDES) {
    for (const o of [{ layers: undefined }, { reason: '' }]) assert.deepEqual(play(side, [veto('V1'), veto('P1', o)]).unsent, ['P1']);
    const r = play(side, [veto('V1'), veto('P1'), veto('P1')]);
    assert.equal(r.sent.length, 2);
    assert.deepEqual([...r.ledger.collisions, ...r.ledger.answer_checks].map((x: Any) => x.grade), [...ledgerOf(side).collisions, ...ledgerOf(side).answer_checks].map((x: Any) => x.grade));
  }
});

test('VC-4 a press that is broken or undecided goes as before, whatever the setting', () => {
  for (const side of SIDES) for (const g of ['UNDERDETERMINED', `${side}_LINK_BROKEN`]) {
    seats(false, false); const was = play(side, [veto('P1'), veto('V1')], ledgerOf(side, g)).sent;
    seats(true, true); assert.deepEqual(play(side, [veto('P1'), veto('V1')], ledgerOf(side, g)).sent, was);
    assert.equal(was.length, 2);
  }
});

const answer = (side: Side, item_id: string, grade: string | null, o: Any = {}): Any => ({
  item_id, answer: grade ? 'CORRECTED' : 'KEPT', grade, words: grade === 'UNDERDETERMINED' ? 'OPEN: (b) Romans 1:3 and the step of the link: the step is not shown.' : `The answer says "${KEPT}" and does no more.`, layers: layers(),
  ...(grade === 'MISSES' ? { miss_ground: { link_words: 'It stands', case: 'NOT FOOTED', answer_words: KEPT, not_shown: 'the step' }, rows_answered: [{ rows: ['Romans 1:3', 'Hebrews 7:14'], answer: 'They give the seed.' }] } : {}), ...o,
});
async function stage(side: Side, replies: Any[][]): Promise<{ pages: string[]; of: (id: string) => string; violations: Any[] }> {
  const findings = play(side, [veto('V1'), veto('P1')]).findings;
  const pages: string[] = [];
  const text = `The round. ${KEPT}`;
  let cp: Any = {
    run_token: 't', topic: 'x', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS', wave_bj_phase: 'RECON_DONE', rounds: Object.fromEntries(['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'].map(k => [k, text])),
    canonical_checklist: checklistOf(side), bad_testimony_dashboard: { config: {}, phase2_judge_violations: { sol: [] }, phase2_oversight_pending_findings: { sol: findings } },
    request: { bad_testimony_dashboard: { enabled: true, violationStatementsEnabled: true } }, seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm' }], alternates: [] },
    panel_judgments: [{ seat: 'sol', fam: 'openai', api_model: 'm', role: 'panel', raw_text: '', removed: false, verdict_ledger: { ...ledgerOf(side), collisions: ledgerOf(side).collisions.filter((c: Any) => c.id !== 'P3') }, conversation_messages: [{ role: 'system', content: 's' }] }],
    call_costs: [], enforcer_log: [], flags: { enableFactualAppeal: false },
  };
  const llm = { call: async (x: Any) => { pages.push(x.messages.at(-1).content); return { usage: {}, cost_usd: 0, text: JSON.stringify({ oversight_answers: replies[pages.length - 1] ?? [], result_statement: 'The result, in my words.' }) }; } };
  const db = { readVersesByRefs: async () => Object.entries(KJV).map(([ref, t]) => { const [, book, chapter, verse] = ref.match(/^(.*) (\d+):(\d+)$/)!; return { book, chapter: Number(chapter), verse: Number(verse), text: t }; }) };
  for (let i = 0; cp.stage_cursor === 'PANEL_OVERSIGHT_ANSWERS' && i < 5; i++) cp = await stagePanelOversightAnswers(cp, { llm, db } as Any);
  const l = cp.panel_judgments[0].verdict_ledger;
  return { pages, of: id => [...l.answer_checks, ...l.collisions].find((x: Any) => x.id === id).grade, violations: cp.bad_testimony_dashboard.phase2_judge_violations.sol };
}

test('VC-5 one page holds both findings with the reasons of Oversight; both corrected, nothing more is asked', async () => {
  for (const side of SIDES) {
    only(side);
    const r = await stage(side, [[answer(side, 'V1', 'MISSES'), answer(side, 'P1', 'UNDERDETERMINED')]]);
    assert.equal(r.pages.length, 1);
    for (const id of ['V1', 'P1']) assert.ok(r.pages[0].includes(`REASON: The answer at ${id} names no row for this step.`));
    assert.match(r.pages[0], /ITEM P1 \(collision\) \| YOUR GRADE: STANDS \| OVERSIGHT VERDICT: VETO/);
    assert.deepEqual([r.of('V1'), r.of('P1'), r.of('P4')], ['MISSES', 'UNDERDETERMINED', 'STANDS']);
  }
});

test('VC-6 the vote stays the judge\'s: both kept, or the check alone corrected and the press kept', async () => {
  for (const side of SIDES) {
    only(side);
    const kept = await stage(side, [[answer(side, 'V1', null), answer(side, 'P1', null)]]);
    assert.deepEqual([kept.pages.length, kept.of('V1'), kept.of('P1'), kept.violations.length], [1, 'MEETS', 'STANDS', 0]);
    const one = await stage(side, [[answer(side, 'V1', 'MISSES'), answer(side, 'P1', null)]]);
    assert.deepEqual([one.pages.length, one.of('V1'), one.of('P1')], [1, 'MISSES', 'STANDS']);
  }
});

test('VC-7 a press left without an answer comes back once for its changed check, as before', async () => {
  for (const side of SIDES) {
    only(side);
    const r = await stage(side, [[answer(side, 'V1', 'MISSES')], [answer(side, 'P1', 'UNDERDETERMINED')]]);
    assert.equal(r.pages.length, 2);
    assert.match(r.pages[1], /ITEM P1 \(collision\) \| YOUR GRADE: STANDS \| YOUR CHECK V1 \(Romans 1:3\): MEETS, now MISSES/);
    assert.equal(r.of('P1'), 'UNDERDETERMINED');
  }
});
