/**
 * THE CHALLENGER'S OWN WORDS for a missed press (ruling 372; Walls 20905 C, 20907, 20912, 20915). They stand on every page
 * that holds the rule, they name no Defender link, and with them off every page is as it was.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGER_MISSED_PRESS_WORDS as W, challengerMissedPressWordsOn } from '../core/missed_press_words_challenger.ts';
import { COUNTS_NEW, MISSES_FORM_LINE, MISSES_LAYERS_LINE, missedPressVetoShown } from '../core/missed_press_page.ts';
import {
  applyUndecidedToOversightVetoLine, buildCentralEnforcerUndecidedReturnPrompt, findUndecidedPressesEnforcerReturns, findUndecidedPressesJudgeDefects,
  getEffectiveIntakePosturePart2, getEffectiveIntakePosturePrompt, hasOpenGroundInReason, mergeCentralEnforcerUndecidedReturn, undecidedFindingLines,
} from '../core/undecided_presses.ts';
import { pressStandsAsCast } from '../core/verdict_ledger.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildVerdictLedgerJudgeMessages, buildVerdictLedgerRetryUserPrompt, getPhase2CommitmentsText, getPhase2EnforcerJagrText } from '../prompts/panel_prompts.ts';

type Any = any;
const OWN = ['UNDECIDED_PRESSES_FINAL_ENABLED', 'MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED', 'MISSED_PRESS_WORDS_CHALLENGER_ENABLED'];
const OTHER = ['OWN_SHEET_QUESTIONS_DEFENDER_ENABLED', 'OWN_SHEET_QUESTIONS_CHALLENGER_ENABLED', 'BREAK_BY_MEANING_DEFENDER_ENABLED', 'BREAK_BY_MEANING_CHALLENGER_ENABLED', 'MISS_GROUND_DEFENDER_ENABLED', 'MISS_GROUND_CHALLENGER_ENABLED', 'MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED', 'MISSED_PRESS_WORDS_DEFENDER_ENABLED', 'JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED', 'JUDGES_NEW_SIGNED_WORDS_ENABLED', 'BREAK_RULE_SIGNED_WORDS_ENABLED'];
function withEnv<T>(on: string[], f: () => T): T {
  const names = [...OWN, ...OTHER];
  const was = names.map(n => process.env[n]);
  names.forEach(n => (on.includes(n) ? (process.env[n] = 'true') : delete process.env[n]));
  try { return f(); } finally { names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
}
const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
const text = (m: Any[]): string => m.map(x => x.content).join('\n');
const pages = (): Record<string, string> => ({
  agreement: getPhase2CommitmentsText(true, true, true),
  enforcersCopy: getPhase2EnforcerJagrText(true, true, true),
  intakePart2: getEffectiveIntakePosturePart2(),
  intakePrompt: getEffectiveIntakePosturePrompt(),
  judge: text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)),
  enforcer: text(buildCentralEnforcerMessages({}, EMPTY)),
  oversight: text(buildFinalOversightMessages({}, [], [])),
});
const times = (t: string, s: string): number => t.split(s).length - 1;

const CHECKLIST: Any = {
  links: [{ id: 'C3', side: 'CHALLENGER' }, { id: 'D3', side: 'DEFENDER' }],
  pressed_verses: [
    { id: 'V1', side: 'CHALLENGER', verse: 'Hebrews 7:10', target_link: 'C3' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Hebrews 7:14', target_link: 'C3' },
    { id: 'V3', side: 'CHALLENGER', verse: 'Acts 2:30', target_link: 'C4' },
    { id: 'V4', side: 'DEFENDER', verse: 'Luke 1:32', target_link: 'D3' },
  ],
  collisions: [
    { id: 'P1', target_side: 'CHALLENGER', def_link: 'D3', chal_link: 'C3', verse: 'Hebrews 7:14' },
    { id: 'P2', target_side: 'DEFENDER', def_link: 'D3', chal_link: 'C3', verse: 'Luke 1:32' },
  ],
};
const LAYERS = {
  l1: 'Hebrews 7:14 "our Lord sprang out of Juda"', l2: 'anatello (G393), to spring up', l3: 'Hebrews 7:10 "For he was yet in the loins of his father"',
  l4: 'the loins of the father are left unmet by the answer', links: { l1: 'names the tribe he sprang from', l2: 'the word of the springing', l3: 'names the loins of the father' },
};
const sheet = (reason: string, grades: Record<string, string> = {}, id = 'P1', grade = 'UNDERDETERMINED'): Any => ({
  links: [],
  collisions: [{ id, grade, reason, layers: LAYERS }],
  answer_checks: CHECKLIST.pressed_verses.map((p: Any) => ({ id: p.id, side: p.side, verse: p.verse, grade: grades[p.id] || 'MEETS' })),
});
const returned = (s: Any): Any[] => withEnv(OWN, () => findUndecidedPressesJudgeDefects(s, CHECKLIST, false));

test('MWC-1: the words stand only with the count of the same seat and the rule on open presses', () => {
  const e = Object.fromEntries(OWN.map(n => [n, 'true']));
  assert.equal(challengerMissedPressWordsOn(e), true);
  for (const n of OWN) assert.equal(challengerMissedPressWordsOn({ ...e, [n]: undefined }), false, n);
});

test('MWC-2: with the words off every page is byte for byte the page before', () => {
  const before = withEnv(OWN.slice(0, 1), pages);
  assert.deepEqual(withEnv(OWN.slice(0, 2), pages), before);
  assert.deepEqual(withEnv([OWN[0], OWN[2]], pages), before);
});

test('MWC-3: each copy of the agreement holds the words once, at Commitments 5, 7 and 13', () => {
  const p = withEnv(OWN, pages);
  for (const k of ['agreement', 'enforcersCopy', 'intakePart2', 'intakePrompt']) {
    for (const s of [W.caseB_I, W.commitment5, W.namesCase, MISSES_LAYERS_LINE]) assert.equal(times(p[k], s), 1, `${k}: ${s.slice(0, 40)}`);
    assert.equal(times(p[k], 'FORCED, MISSES, FAILS'), 0, k);
    assert.equal(times(p[k], 'FORCED, FAILS, UNEXHIBITED'), 1, k);
    assert.ok(p[k].indexOf(W.commitment5) > p[k].indexOf('### Commitment 5.') && p[k].indexOf(W.commitment5) < p[k].indexOf('### Commitment 6.'), k);
    assert.ok(p[k].indexOf(W.caseB_I) > p[k].indexOf('### Commitment 7.') && p[k].indexOf(W.caseB_I) < p[k].indexOf('### Commitment 8.'), k);
  }
  for (const k of ['agreement', 'enforcersCopy']) {
    assert.equal(times(p[k], `${COUNTS_NEW} ${W.commitment7}`), 1, k);
    assert.equal(times(p[k], 'for visibility only'), 0, k);
  }
});

test('MWC-4: the judge, the Central Enforcer and Final Oversight read the same rule', () => {
  const p = withEnv(OWN, pages);
  for (const k of ['judge', 'enforcer', 'oversight']) {
    for (const s of [W.caseB_you, W.finalGrade, W.namesCase]) assert.equal(times(p[k], s), 1, `${k}: ${s.slice(0, 40)}`);
    assert.equal(times(p[k], MISSES_FORM_LINE), k === 'oversight' ? 0 : 1, k);
  }
});

test('MWC-5: no added sentence that fails a link speaks of a Defender link', () => {
  for (const s of Object.values(W)) {
    assert.doesNotMatch(s, /Defender link|link is the Defender/);
    assert.match(s, /Challenger/);
  }
});

test('MWC-6: Final Oversight may veto an UNANSWERED, and a finding on a press asks for the case', () => {
  assert.equal(times(withEnv(OWN, pages).oversight, '"MISSES", "UNANSWERED", '), 1);
  const line = 'Keep "VETO" for an ungrounded adverse grade ("CONCEDED", "UNFOOTED_L4", "MISSES", or "*_LINK_BROKEN").';
  assert.match(withEnv(OWN, () => applyUndecidedToOversightVetoLine(line)), /"MISSES", "UNANSWERED", "UNDERDETERMINED"/);
  assert.doesNotMatch(withEnv(OWN.slice(0, 1), () => applyUndecidedToOversightVetoLine(line)), /UNANSWERED/);
  assert.ok(withEnv(OWN, () => undecidedFindingLines([{ kind: 'collision' }]))[0].endsWith(W.namesCase));
});

test('MWC-7: case (b) with no MISSES on that link goes back once, naming the checks of that link alone', () => {
  const d = returned(sheet('OPEN: (b) the loins of Abraham are left unmet'));
  assert.equal(d.length, 1);
  assert.deepEqual([d[0].item_id, d[0].code], ['P1', 'OPEN_CASE_RETURN']);
  assert.match(d[0].send_line, /V1 Hebrews 7:10, V2 Hebrews 7:14/);
  assert.doesNotMatch(d[0].send_line, /V3|V4|\b[DC]3\b/);
  assert.match(d[0].send_line, /This return asks for no particular grade\./);
  const page = withEnv(OWN, () => buildVerdictLedgerRetryUserPrompt(d, true, { onlyItemsAtFault: true, resultStatement: false }));
  assert.match(page, /V1 Hebrews 7:10/);
});

test('MWC-8: a MISSES or UNANSWERED on that link, or case (a), is not sent back; one on another link does not count', () => {
  for (const g of ['MISSES', 'UNANSWERED']) assert.deepEqual(returned(sheet('OPEN: (b) the loins are left unmet', { V1: g })), []);
  assert.deepEqual(returned(sheet('OPEN: (a) the rows conflict with the step')), []);
  assert.equal(returned(sheet('OPEN: (b) the loins are left unmet', { V3: 'MISSES' })).length, 1);
});

test('MWC-9: a ground that names no case goes back once; the name alone is no ground', () => {
  assert.match(returned(sheet('OPEN: the loins of Abraham are left unmet'))[0].send_line, /names no case/);
  // A press with no answer check on its link is asked for its case alone.
  const bare = withEnv(OWN, () => findUndecidedPressesJudgeDefects(sheet('OPEN: the loins are left unmet'), { ...CHECKLIST, pressed_verses: [] }, false));
  assert.match(bare[0].send_line, /by Commitment 7, with its layers\. This return/);
  assert.doesNotMatch(bare[0].send_line, /answer check/);
  assert.equal(withEnv(OWN, () => hasOpenGroundInReason('OPEN: (b)', 'CHALLENGER')), false);
  assert.equal(withEnv(OWN, () => hasOpenGroundInReason('OPEN: (b) the loins are unmet', 'CHALLENGER')), true);
  assert.equal(withEnv(OWN.slice(0, 1), () => hasOpenGroundInReason('OPEN: (b)', 'CHALLENGER')), true);
  // The other seat's press keeps its own rule.
  assert.equal(withEnv(OWN, () => hasOpenGroundInReason('OPEN: (b)', 'DEFENDER')), true);
  assert.equal(withEnv(OWN, () => hasOpenGroundInReason('OPEN: (b)', 'CHALLENGER')), false);
});

test('MWC-10: a press on a Defender link is never sent back by this rule', () => {
  assert.deepEqual(returned(sheet('OPEN: (b) the throne is left unmet', {}, 'P2')), []);
  assert.deepEqual(returned(sheet('OPEN: the throne is left unmet', {}, 'P2')), []);
});

test('MWC-11: no press that stands or breaks is sent back, and nothing is with the words off', () => {
  assert.deepEqual(returned(sheet('OPEN: (b) left unmet', {}, 'P1', 'STANDS')), []);
  assert.deepEqual(returned(sheet('OPEN: (b) left unmet', {}, 'P1', 'CHALLENGER_LINK_BROKEN')), []);
  assert.deepEqual(withEnv(OWN.slice(0, 2), () => findUndecidedPressesJudgeDefects(sheet('OPEN: (b) left unmet'), CHECKLIST, false)), []);
});

test('MWC-12: the Central Enforcer is asked the same, and its answer may change the check or the collision, no other item', () => {
  const items: Any[] = [
    { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', reason: 'OPEN: (b) the loins are left unmet', layers: LAYERS },
    ...['V1', 'V2', 'V3'].map(id => ({ id, kind: 'answer_check', grade: 'MEETS' })),
  ];
  const back = withEnv(OWN, () => findUndecidedPressesEnforcerReturns(items, CHECKLIST, false));
  assert.deepEqual(back.map(b => [b.id, b.checks]), [['P1', ['V1', 'V2']]]);
  assert.match(buildCentralEnforcerUndecidedReturnPrompt(back, false), /"id":"V1","kind":"answer_check"/);
  const asked = back.flatMap(b => [b.id, ...(b.checks || [])]);
  const m = mergeCentralEnforcerUndecidedReturn(items, { items: [{ id: 'V1', grade: 'MISSES' }, { id: 'V3', grade: 'MISSES' }, { id: 'V2', grade: 'STANDS' }] }, asked);
  assert.deepEqual((m.items as Any[]).map(x => `${x.id} ${x.grade}`), ['P1 UNDERDETERMINED', 'V1 MISSES', 'V2 MEETS', 'V3 MEETS']);
});

test('MWC-13: a missing case refuses no change of a grade, also where the press itself is corrected: a vetoed break does not come back for want of it', () => {
  const d: Any = { item_id: 'P1', code: 'OPEN_CASE_RETURN', reason: 'x' };
  const [broken, open] = ['CHALLENGER_LINK_BROKEN', 'UNDERDETERMINED'].map(g => sheet('OPEN: (b) left unmet', {}, 'P1', g));
  assert.equal(pressStandsAsCast(d, broken, open), true);
  assert.equal(pressStandsAsCast(d, broken, open, [{ idKey: 'P1' }]), true);
});

test('MWC-14: a check that is not entered is no case (b); a ground that names no case is asked for it also beside a MISSES', () => {
  const s = sheet('OPEN: (b) left unmet', { V1: 'MISSES' });
  assert.deepEqual(returned(s), []);
  s.answer_checks[0].not_entered_no_layers = true;
  assert.equal(returned(s).length, 1);
  assert.match(returned(sheet('OPEN: left unmet', { V1: 'MISSES' }))[0].send_line, /names no case/);
});

test('MWC-15: where the side of a press is not known, no words of a seat reach it', () => {
  assert.equal(withEnv(OWN, () => hasOpenGroundInReason('OPEN: (b)')), true);
});

test('MWC-16: the page of Final Oversight that lost the word UNANSWERED is refused', () => {
  assert.throws(() => withEnv(OWN, () => missedPressVetoShown('Keep "VETO" for "MISSES".')), /UNANSWERED/);
  assert.equal(withEnv([], () => missedPressVetoShown('x')), 'x');
});

test('MWC-17: case (b) on a link that has no answer check goes back once, and names no check', () => {
  const back = withEnv(OWN, () => findUndecidedPressesJudgeDefects(sheet('OPEN: (b) left unmet'), { ...CHECKLIST, pressed_verses: [] }, false));
  assert.equal(back.length, 1);
  assert.match(back[0].send_line, /no answer check stands on that link\. Grade the collision again by Commitment 7, or name case \(a\)/);
});

test('MWC-18: a "MISSES" of the Central Enforcer that is not entered is no case (b), so the press it left open goes back', () => {
  const items = (out: boolean): Any[] => [
    { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', reason: 'OPEN: (b) the loins are left unmet', layers: LAYERS },
    { id: 'V1', kind: 'answer_check', grade: 'MISSES', ...(out ? { not_entered_no_layers: true } : {}) },
    { id: 'V2', kind: 'answer_check', grade: 'MEETS' },
  ];
  assert.deepEqual([false, true].map(out => withEnv(OWN, () => findUndecidedPressesEnforcerReturns(items(out), CHECKLIST, false)).length), [0, 1]);
});
