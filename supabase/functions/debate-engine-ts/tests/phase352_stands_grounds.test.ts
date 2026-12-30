/** A link graded "STANDS" is tried on every ground of "UNFOOTED_L4" (words: Walls 21738, 21741, 21756 C). Each seat has its own words and its own setting. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standsGroundsLeft } from '../core/stands_grounds.ts';
import { isOpenCaseReturnDefect, isUndecidedPressesReturnDefect } from '../core/undecided_presses.ts';
import { validateJudgeLedger } from '../core/verdict_ledger.ts';
import { buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';

type Any = any;
const set = (d: string, c: string, more: Record<string, string> = {}): void => void Object.assign(process.env, {
  DECISION_STATEMENTS_ENABLED: 'true', GIVEN_FACT_DEFENDER_ENABLED: 'true', GIVEN_FACT_CHALLENGER_ENABLED: 'true', FOOTING_LINK_DEFENDER_ENABLED: 'true', FOOTING_LINK_CHALLENGER_ENABLED: 'true',
  STANDS_GROUNDS_DEFENDER_ENABLED: d, STANDS_GROUNDS_CHALLENGER_ENABLED: c, ...more,
});
const page = (): string => buildVerdictLedgerJudgeMessages({ rounds: {}, judgesLayersRuleEnabled: true } as Any, { defender_links: [], challenger_links: [], links: [], pressed_verses: [], collisions: [] } as Any).map((m: Any) => m.content).join('\n');
const count = (text: string, part: string): number => text.split(part).length - 1;
const AT = 'Every grade of a link MUST carry its four layers, with `links`, and its statement.';
const SAYS = (own: string, other: string): string =>
  `On a ${own} link graded "STANDS", \`statement\`, or \`reason\` where the link gives one, says how the link passes each of the grounds (a), (b) and (c) of "UNFOOTED_L4", from the words and rows in \`layers\`. On (c) it names each fact about a person, house, time or act that the link takes as given, and quotes the words laid that give that fact under (c) (a row, the grant of the ${other}, or the [L4] of that side that draws it), or writes "takes none". An inferred act, such as a begetting or a knowing, is never such a fact, and neither is anything else that ground (c) says is not an ASSUMES. The 160 characters for \`reason\` do not count these words. This asks for no particular grade.`;
const D = SAYS('Defender', 'Challenger');
const C = SAYS('Challenger', 'Defender');

test('SG-1 the page holds the agreed words once after its sentence, each seat by its own setting; with both off it is the page of before', () => {
  set('', '');
  const off = page();
  assert.equal(count(off, AT), 1);
  assert.ok(!off.includes('link graded "STANDS", `statement`'));
  for (const [d, c, words] of [['true', 'true', ` ${D} ${C}`], ['true', '', ` ${D}`], ['', 'true', ` ${C}`]] as const) {
    set(d, c);
    const on = page();
    assert.equal(count(on, AT + words), 1);
    assert.equal(on.replace(words, () => ''), off);
  }
  set('true', 'true', { GIVEN_FACT_DEFENDER_ENABLED: '' });
  const noC = page();
  assert.equal(count(noC, 'On a Defender link graded "STANDS", `statement`, or `reason` where the link gives one, says how the link passes each of the grounds (a) and (b) of "UNFOOTED_L4", from the words and rows in `layers`. The 160 characters for `reason` do not count these words.'), 1);
  assert.equal(count(noC, C), 1);
  set('true', 'true', { DECISION_STATEMENTS_ENABLED: '' });
  assert.ok(!page().includes('graded "STANDS", `statement`'), 'no statement is asked for, so nothing is said of one');
});

const L = { l1: 'Matthew 1:16 "of whom was born Jesus"', l2: 'G1080 gennao', l3: 'Luke 1:35 "shall be born of thee"', l4: 'z', links: 'l1: a; l2: b' };
const sheet = (statement: unknown, reason?: string, status = 'STANDS'): Any => ({
  links: ['DEFENDER', 'CHALLENGER'].map(side => ({ id: `${side[0]}1`, side, status, is_keystone: false, reason, layers: { ...L, ...(statement ? { statement } : {}) } })),
  answer_checks: [], concede_answers: [], collisions: [],
});
const back = (s: Any): Any[] => validateJudgeLedger(s, {}, undefined, { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] } as Any).defects.filter((d: Any) => d.code === 'STANDS_GROUNDS_RETURN');
const AB = '(a) two layers are linked by "of whom" and gennao; (b) the topic is not its reason; ';

test('SG-2 a link that passes over a ground goes back once with the grounds named, on the side whose setting is on, and nothing else does', () => {
  const none = 'The rows stand and the answer holds.';
  for (const [d, c, ids] of [['true', 'true', ['D1', 'C1']], ['true', '', ['D1']], ['', 'true', ['C1']], ['', '', []]] as const) {
    set(d, c);
    for (const s of [undefined, none]) assert.deepEqual(back(sheet(s)).map(q => q.item_id), ids);
    for (const whole of [`${AB}(c) takes none.`, `${AB}(c) the house: "the son of David" gives it.`, `${AB}(c) the house: 'the son of David' gives it.`, 'Grounds (a) to (c): two layers linked; the link takes no fact as given.']) assert.deepEqual(back(sheet(whole)), [], whole);
    assert.deepEqual(back(sheet('The link stands on its rows.', `${AB}(c) takes none.`)), [], 'in `reason`');
    assert.deepEqual(back(sheet('(a) two layers linked; (b) not circular.', '(c) takes none')), [], 'the two fields are read together');
    for (const status of ['UNFOOTED_L4', 'CONCEDED', 'NARROWED_SPARED']) assert.deepEqual(back(sheet(none, undefined, status)), [], status);
  }
  set('true', 'true');
  const END = ' Give this link once more, whole, or grade it again, with its layers. This return asks for no particular grade.';
  const lines = (s: string): string[] => back(sheet(s)).map(q => q.send_line);
  assert.deepEqual(lines(none), [['D1', 'Defender'], ['C1', 'Challenger']].map(([id, who]) => `LINK ${id} of the ${who} is graded "STANDS", and neither \`statement\` nor \`reason\` says how it passes grounds (a), (b) and (c) of "UNFOOTED_L4".${END}`));
  assert.ok(lines(`(a) two layers linked; (c) takes none.`)[0].includes('says how it passes ground (b) of'));
  assert.equal(lines(`${AB}(c) the house of the man is given.`)[1], `LINK C1 of the Challenger is graded "STANDS", and on ground (c) it neither quotes the words that give the fact it names nor writes "takes none".${END}`);
  assert.ok(lines('(a) two layers linked; (c) the house is given.')[0].includes('grounds (b) and (c) of'));
  set('true', 'true', { GIVEN_FACT_DEFENDER_ENABLED: '', GIVEN_FACT_CHALLENGER_ENABLED: '' });
  assert.deepEqual(back(sheet('(a) two layers linked; (b) not circular.')), []);
});

test('SG-3 the return removes no judge, changes no grade and refuses no later "STANDS"; the log names the links that still pass over a ground', () => {
  set('true', 'true');
  const s = sheet('The rows stand and the answer holds.');
  const all = back(s);
  assert.ok(all.every(q => isUndecidedPressesReturnDefect(q) && isOpenCaseReturnDefect(q)));
  assert.deepEqual(s.links.map((l: Any) => l.status), ['STANDS', 'STANDS']);
  assert.equal(standsGroundsLeft(all), '; a ground passed over on "STANDS": D1, C1');
  assert.equal(standsGroundsLeft([{ item_id: 'P3', code: 'ROWS_NOT_WEIGHED' }]) + standsGroundsLeft(undefined), '');
});
