/** ONE QUESTION ON YOUR OWN SHEET (Walls 20679 C, 20680 A and C, 20684, 20686, 20695 B). */
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { correctedItLine, isOwnSheetQuestion, openGroundIsOnTheAnswer, OVERRIDE_FIRST } from '../core/own_sheet_questions.ts';
import { findUndecidedPressesJudgeDefects } from '../core/undecided_presses.ts';
import { formatViolationStatementV1, validateConcedeAnswersVsAcknowledgment } from '../core/bad_testimony_dashboard.ts';
import { AGREE_AFTER_A_REFUSAL, overrideRuleNow } from '../core/concede_repairs.ts';
import { buildApprovedGroundPrompt, buildVerdictLedgerRetryUserPrompt } from '../prompts/panel_prompts.ts';

const env = process.env as Record<string, string | undefined>;
const NAMES = ['OWN_SHEET_QUESTIONS_DEFENDER_ENABLED', 'OWN_SHEET_QUESTIONS_CHALLENGER_ENABLED', 'UNDECIDED_PRESSES_FINAL_ENABLED', 'JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED', 'JUDGES_NEW_SIGNED_WORDS_ENABLED', 'BREAK_RULE_SIGNED_WORDS_ENABLED', 'CONCEDE_REPAIRS_ENABLED'];
const kept = NAMES.map(n => env[n]);
beforeEach(() => { for (const n of NAMES) delete env[n]; env.OWN_SHEET_QUESTIONS_DEFENDER_ENABLED = env.OWN_SHEET_QUESTIONS_CHALLENGER_ENABLED = env.UNDECIDED_PRESSES_FINAL_ENABLED = env.CONCEDE_REPAIRS_ENABLED = 'true'; });
after(() => NAMES.forEach((n, i) => { if (kept[i] === undefined) delete env[n]; else env[n] = kept[i]; }));

const layers = { l1: 'Luke 1:34 "words"', l2: 'G1097 ginwskw', l3: 'Matthew 1:18 "words"', links: { l1: 'a b', l2: 'a b', l3: 'a b' }, l4: 'it is open' };
const sheet = (side: 'DEFENDER' | 'CHALLENGER', reason: string, grades = ['MEETS', 'MEETS']): any => ({
  links: [],
  answer_checks: [
    { id: 'V1', side, verse: 'Luke 1:34', grade: grades[0], layers: { statement: 'It answers the word know.' } },
    { id: 'V2', side, verse: 'Luke 1:34', grade: grades[1], layers: { statement: 'It answers the word man.' } },
  ],
  collisions: [{ id: 'P1', target_side: side, def_link: side === 'DEFENDER' ? 'D2' : null, chal_link: side === 'CHALLENGER' ? 'C2' : null, verse: 'Luke 1:34', grade: 'UNDERDETERMINED', reason, layers }],
});
const UNMET = 'OPEN: the part of the press on "know" is left unmet, "seeing I know not a man".';

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P292-1 ${side}: MEETS beside a ground that says the answer leaves something unmet is asked once, with each of its lines`, () => {
    const before = sheet(side, UNMET);
    const d = findUndecidedPressesJudgeDefects(before, null, true);
    assert.equal(d.length, 1);
    const line = d[0].send_line!;
    assert.ok(isOwnSheetQuestion(line));
    assert.ok(line.includes('At Luke 1:34 you graded every answer MEETS: "It answers the word know." and "It answers the word man.".'));
    assert.match(line, /Give collision P1 in `collisions` and answer checks V1, V2 in `answer_checks`/);
    assert.equal(before.collisions[0].grade, 'UNDERDETERMINED');
    assert.match(buildVerdictLedgerRetryUserPrompt(d, true, { onlyItemsAtFault: true, resultStatement: false }), /ONE QUESTION ON YOUR OWN SHEET\./);
  });
}

test('P292-2 it is not asked where the ground is on rows that conflict with a step, or where an answer is graded MISSES', () => {
  assert.equal(openGroundIsOnTheAnswer('OPEN: Luke 1:34 conflicts with the step "he took her".'), false);
  assert.deepEqual(findUndecidedPressesJudgeDefects(sheet('DEFENDER', 'OPEN: Luke 1:34 conflicts with the step "he took her unto him".'), null, true), []);
  assert.deepEqual(findUndecidedPressesJudgeDefects(sheet('DEFENDER', UNMET, ['MEETS', 'MISSES']), null, true), []);
  env.OWN_SHEET_QUESTIONS_DEFENDER_ENABLED = 'false';
  assert.deepEqual(findUndecidedPressesJudgeDefects(sheet('DEFENDER', UNMET), null, true), []);
});

const state: any = { order7_keystone: { DEFENDER: { status: 'COMPLETED', joined_lines: [{ line_num: 7, round: 'CR3', line: 'I grant it', facts: ['the seed came by law'], row_ref: 'Matthew 1:20' }], own_words_lines: [] } } };
const agree: any = [{ id: 'D5', answer: 'AGREE', lines: ['[CR3] I grant it'], layers }];
const entered: any = [{ side: 'DEFENDER', id: 'D5', source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: [7] }];
const no: any = [{ num: 7, against: 'NO', reason: 'the line speaks of the angel only' }];

test('P292-3 NO beside AGREE is one question with the judge\'s answer and the ground of the page, never both lines', () => {
  const ask = (first: boolean) => validateConcedeAnswersVsAcknowledgment(agree, no, entered, [], state, 'judge', first).defects.filter(d => d.code === 'AGREE_WITH_ACK_NO');
  const d = ask(true);
  assert.equal(d.length, 1);
  assert.ok(d[0].send_line!.includes('On LINK D5 you answered NO: "the line speaks of the angel only". You then wrote AGREE'));
  assert.ok(d[0].send_line!.includes('that side takes for granted: "the seed came by law"'));
  assert.doesNotMatch(d[0].send_line!, /Give your answer once more: OVERRIDE/);
  assert.equal(ask(false).length, 0, 'asked once');
  assert.ok(overrideRuleNow('An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.') === AGREE_AFTER_A_REFUSAL);
  env.OWN_SHEET_QUESTIONS_DEFENDER_ENABLED = 'false';
  assert.match(ask(true)[0].send_line!, /Give your answer once more: OVERRIDE/);
});

test('P292-4 a corrected charge is printed as past, and one not corrected keeps its words', () => {
  const v: any = { num: 1, seat: 'sol', commitment: 9, commitment_sentence: 's', own_words: 'w', what_it_did: 'The item P1 on this sheet was sent back once for no layers and the fault still stands.', why_breaks_rule: 'r', judge_action: 'CORRECTED IT' };
  const page = formatViolationStatementV1(v);
  assert.ok(page.includes('WHAT THE JUDGE DID: CORRECTED IT. The charge as it stood before the correction: "The item P1 on this sheet was sent back once for no layers.".'));
  assert.doesNotMatch(page, /still stands|WHAT IT DID/);
  assert.match(formatViolationStatementV1({ ...v, judge_action: 'DID NOT ANSWER' }), /WHAT IT DID: .*still stands\./);
  assert.ok(correctedItLine('a').startsWith('CORRECTED IT.'));
});

test('P292-5 the page of an approved ground does not say that no approval exists', () => {
  assert.ok(!buildApprovedGroundPrompt([{ link_id: 'D5', num: 1, kind: 'x', line: 'l', item: { line: 'l' } }]).includes(OVERRIDE_FIRST.slice(0, 40)));
});

test('P292-6 each seat by its own switch, and where the return on the case (b) asks already, it stands alone', () => {
  env.OWN_SHEET_QUESTIONS_CHALLENGER_ENABLED = 'false';
  assert.equal(findUndecidedPressesJudgeDefects(sheet('DEFENDER', UNMET), null, true).length, 1);
  assert.equal(findUndecidedPressesJudgeDefects(sheet('CHALLENGER', UNMET), null, true).length, 0);
  const more = ['MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED', 'MISSED_PRESS_WORDS_DEFENDER_ENABLED'];
  const was = more.map(n => env[n]);
  for (const n of more) env[n] = 'true';
  try {
    const cl: any = { defender_links: [{ id: 'D2' }], challenger_links: [], pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Luke 1:34', target_link: 'D2' }, { id: 'V2', side: 'DEFENDER', verse: 'Luke 1:34', target_link: 'D2' }], collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D2', chal_link: null, verse: 'Luke 1:34', verses: ['Luke 1:34'] }] };
    const d = findUndecidedPressesJudgeDefects(sheet('DEFENDER', UNMET.replace('OPEN:', 'OPEN: (b)')), cl, true);
    assert.deepEqual(d.map(x => x.code), ['OPEN_CASE_RETURN']);
    assert.ok(!isOwnSheetQuestion(d[0].send_line!));
    // Case (b) whose "MISSES" stands on another verse of the link is whole, and is not asked about; a ground of case (a) is.
    const more2 = { ...cl, pressed_verses: [...cl.pressed_verses, { id: 'V3', side: 'DEFENDER', verse: 'Luke 1:35', target_link: 'D2' }] };
    const s = sheet('DEFENDER', UNMET.replace('OPEN:', 'OPEN: (b)'));
    s.answer_checks.push({ id: 'V3', side: 'DEFENDER', verse: 'Luke 1:35', grade: 'MISSES', layers });
    assert.deepEqual(findUndecidedPressesJudgeDefects(s, more2, true), []);
    const a = findUndecidedPressesJudgeDefects(sheet('DEFENDER', UNMET.replace('OPEN:', 'OPEN: (a)')), cl, true);
    assert.ok(a.length === 1 && isOwnSheetQuestion(a[0].send_line!));
  } finally {
    more.forEach((n, i) => { if (was[i] === undefined) delete env[n]; else env[n] = was[i]; });
  }
});
