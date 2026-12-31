/** The reason of a press graded "STANDS" (words: Wall 21702; the operator's yes to build and test: Wall 21707). Each seat has its own words and setting. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressReasonLeft } from '../core/press_reason.ts';
import { isUndecidedPressesReturnDefect } from '../core/undecided_presses.ts';
import { pressStandsAsCast, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { buildVerdictLedgerJudgeMessages, buildVerdictLedgerRetryUserPrompt } from '../prompts/panel_prompts.ts';
// The words on where a pressed link STANDS replace lines that this file holds; phase363 holds them, and here they are off.
Object.assign(process.env, { STANDS_SHOWN_DEFENDER_ENABLED: '', STANDS_SHOWN_CHALLENGER_ENABLED: '' });

type Any = any;
const set = (d: string, c: string): void => void Object.assign(process.env, { PRESS_REASON_DEFENDER_ENABLED: d, PRESS_REASON_CHALLENGER_ENABLED: c });
const page = (): string => buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, { links: [], pressed_verses: [], collisions: [] } as Any).map((m: Any) => m.content).join('\n');
const count = (text: string, part: string): number => text.split(part).length - 1;

const LIVE_RULE = 'REASON RULE: every `UNDERDETERMINED` collision, and every link and collision on a keystone link, MUST carry `reason`.';
const NEW_RULE = 'REASON RULE: every `UNDERDETERMINED` collision, every collision on a Defender link graded `STANDS`, every collision on a Challenger link graded `STANDS`, and every link and collision on a keystone link, MUST carry `reason`.';
const AT = 'On a collision, `reason` names the pressed verse and the answering verse by book, chapter and verse.';
const SAYS = {
  Defender: 'On a collision on a Defender link graded "STANDS", `reason` names the meaning of the pressed verse that `layers` show and the words of the link that agree with it, and says how. That the side answered is not the ground by itself.',
  Challenger: 'On a collision on a Challenger link graded "STANDS", `reason` names the meaning of the pressed verse that `layers` show and the words of the link that agree with it, and says how. That the side answered is not the ground by itself.',
};

test('PR-1 the page holds the agreed words once, each seat by its own setting; with both off it is the page of before', () => {
  set('', '');
  const off = page();
  assert.equal(count(off, LIVE_RULE), 1);
  assert.equal(count(off, AT), 1);
  assert.doesNotMatch(off, /link graded `STANDS`|link graded "STANDS", `reason`/);
  set('true', 'true');
  const both = page();
  assert.equal(count(both, NEW_RULE), 1);
  assert.equal(count(both, `${AT} ${SAYS.Defender} ${SAYS.Challenger}`), 1);
  assert.equal(both.replace(NEW_RULE, LIVE_RULE).replace(` ${SAYS.Defender} ${SAYS.Challenger}`, ''), off);
  for (const [d, c, own, other] of [['true', '', 'Defender', 'Challenger'], ['', 'true', 'Challenger', 'Defender']] as const) {
    set(d, c);
    const one = page();
    const rule = `, every collision on a ${own} link graded \`STANDS\``;
    assert.equal(count(one, rule), 1);
    assert.equal(count(one, SAYS[own]), 1);
    assert.equal(count(one, SAYS[other]) + count(one, `every collision on a ${other} link graded`), 0);
    assert.equal(one.replace(rule, '').replace(` ${SAYS[own]}`, ''), off);
  }
});

const L = { l1: 'Matthew 1:16 "of whom was born Jesus"', l2: 'G1080 gennao', l3: 'Luke 1:35 "shall be born of thee"', l4: 'z', links: 'l1: a; l2: b' };
const WHOLE = 'Matthew 1:16 tells of whom he was born; the link says the same of Mary, and Luke 1:35 agrees.';
const CHECKLIST: Any = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [
  { id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, verse: 'Matthew 1:16' }, { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'C1', verse: 'Matthew 1:16' },
] };
const sheet = (grade: string, reason?: string): Any => ({
  links: [], answer_checks: [], concede_answers: [],
  collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:16', grade, layers: L, reason }, { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Matthew 1:16', grade, layers: L, reason }],
});
const back = (s: Any): Any[] => validateJudgeLedger(s, {}, undefined, CHECKLIST).defects.filter((d: Any) => d.code === 'STANDS_REASON_RETURN');

test('PR-2 a press that STANDS goes back for a reason that is empty or one word, on the side whose setting is on, and for nothing else', () => {
  for (const [d, c, ids] of [['true', 'true', ['P1', 'P2']], ['true', '', ['P1']], ['', 'true', ['P2']], ['', '', []]] as const) {
    set(d, c);
    for (const empty of [undefined, '', '  ', 'STANDS']) assert.deepEqual(back(sheet('STANDS', empty)).map(q => q.item_id), ids, String(empty));
    assert.deepEqual(back(sheet('STANDS', WHOLE)), []);
    for (const grade of ['UNDERDETERMINED', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN']) assert.deepEqual(back(sheet(grade, '')), [], grade);
  }
  set('true', 'true');
  const [p1, p2] = back(sheet('STANDS'));
  assert.equal(p1.send_line, `COLLISION P1 on a Defender link is graded "STANDS", and \`reason\` is empty. ${SAYS.Defender} Give this collision once more, whole, with its \`reason\`, or grade it again, with its layers. This return asks for no particular grade.`);
  assert.equal(p2.send_line, `COLLISION P2 on a Challenger link is graded "STANDS", and \`reason\` is empty. ${SAYS.Challenger} Give this collision once more, whole, with its \`reason\`, or grade it again, with its layers. This return asks for no particular grade.`);
  assert.match(back(sheet('STANDS', 'answered'))[0].send_line, /`reason` holds one word/);
});

test('PR-3 the return is the one of an undecided press: it asks for that press alone, removes no judge and refuses no later grade', () => {
  set('true', 'true');
  const s = sheet('STANDS');
  const [q] = back(s);
  assert.ok(isUndecidedPressesReturnDefect(q));
  assert.ok(pressStandsAsCast(q, sheet('UNDERDETERMINED', 'OPEN: x y'), s, [{ idKey: 'P1' }]), 'a correction to STANDS without a reason is not refused');
  assert.equal(count(buildVerdictLedgerRetryUserPrompt([q], true, { onlyItemsAtFault: true, resultStatement: false } as Any), q.send_line), 1);
  assert.deepEqual(s.collisions.map((c: Any) => c.grade), ['STANDS', 'STANDS']);
  assert.equal(pressReasonLeft(back(s)), '; no reason given for "STANDS" on: P1, P2');
  assert.equal(pressReasonLeft([{ item_id: 'P3', code: 'ROWS_NOT_WEIGHED' }]) + pressReasonLeft(undefined), '');
});
