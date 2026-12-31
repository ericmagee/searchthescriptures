/** NO FOOTING or NONE in the keystone statement beside a press on that keystone at that verse graded "STANDS" (Walls 21923 D, 21924 B). Each seat has its own setting. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEYSTONE_STATEMENT } from '../core/keystone_statement.ts';
import { keystonePressLeft } from '../core/keystone_press.ts';
import { isOpenCaseReturnDefect, isUndecidedPressesReturnDefect } from '../core/undecided_presses.ts';
import { mergeLedgerPreservingEarlierValidGrades, pressStandsAsCast, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { buildVerdictLedgerRetryUserPrompt } from '../prompts/panel_prompts.ts';

type Any = any;
const set = (d: string, c: string): void => void Object.assign(process.env, { KEYSTONE_PRESS_DEFENDER_ENABLED: d, KEYSTONE_PRESS_CHALLENGER_ENABLED: c });
const L = { l1: 'Romans 1:3 "made of the seed of David"', l2: 'G4690 sperma', l3: 'Acts 2:30 "of the fruit of his loins"', l4: 'z', links: 'l1: a; l2: b' };
const FOOT = { l1: 'Romans 1:3', l2: 'G4690', l3: 'Acts 2:30' };
const entry = (line: string, words: string, footing: Any): Any => ({ line, words, footing });
const link = (id: string, side: string, keystone_lines?: Any[]): Any => ({ id, side, status: 'STANDS', layers: L, reason: 'r', ...(keystone_lines ? { is_keystone: true, keystone_lines } : {}) });
const col = (id: string, d: string | null, c: string | null, verse: string, grade = 'STANDS'): Any => ({ id, def_link: d, chal_link: c, verse, grade, layers: L, reason: 'the reason of the press' });
const sheet = (own: Any[], cols: Any[], other: Any[] = own): Any => ({ links: [link('D1', 'DEFENDER'), link('D4', 'DEFENDER', own), link('C1', 'CHALLENGER'), link('C5', 'CHALLENGER', other)], answer_checks: [], concede_answers: [], collisions: cols });
const CHECKLIST: Any = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D4', chal_link: null, verse: 'Romans 1:3' }] };
const back = (s: Any): Any[] => validateJudgeLedger(s, {}, undefined, CHECKLIST).defects.filter((d: Any) => d.code === 'KEYSTONE_PRESS_RETURN');
const NF = [entry('Romans 1:3', '[CR3] "it is his seed"', null)];
const BOTH = [col('P1', 'D4', null, 'Romans 1:3'), col('P2', null, 'C5', 'Romans 1:3')];

test('KP-1 it goes back on the side whose setting is on, once for the press, and names the keystone, the press and the verse', () => {
  for (const [d, c, ids] of [['true', 'true', ['P1', 'P2']], ['true', '', ['P1']], ['', 'true', ['P2']], ['', '', []]] as const) {
    set(d, c);
    assert.deepEqual(back(sheet(NF, BOTH)).map(q => q.item_id), ids);
  }
  set('true', 'true');
  const [d, c] = back(sheet(NF, BOTH)).map(q => q.send_line);
  for (const part of ['D4', 'P1', 'Romans 1:3', 'NO FOOTING', 'Defender']) assert.ok(d.includes(part), part);
  for (const part of ['C5', 'P2', 'Romans 1:3', 'NO FOOTING', 'Challenger']) assert.ok(c.includes(part), part);
  assert.match(back(sheet([entry('Romans 1:3', 'NONE', FOOT)], BOTH))[0].send_line, /\bNONE\b/);
  assert.equal(back(sheet([...NF, ...NF], BOTH)).length, 2, 'two entries at one verse bring one return for the press');
});

const WORDS = (side: string, k: string, p: string, reads: string, held = 'that verse'): string =>
  `KEYSTONE ${k} of the ${side}: ${reads}, and COLLISION ${p}, a press on this keystone that holds ${held}, is graded "STANDS". "Words that only set the two side by side do not show how they agree." On a collision graded "STANDS": "The ground is that fit, shown in the layers; a "MEETS" is not the ground by itself." Give both entries once more, whole, or grade them again, with their layers. A "STANDS" gives in \`reason\` the words of the keystone that agree with the meaning of the pressed verses, read together, and how; an "UNDERDETERMINED" begins \`reason\` with OPEN: and names its case, (a) or (b); a "${side.toUpperCase()}_LINK_BROKEN" carries \`quoted_answer\`, \`why_not_fit\` and \`rows_answered\`, by ROWS OF A BREAK. This return asks for no particular grade.`;

test('KP-1b the return is the agreed words (Wall 21933), and each sentence it quotes stands on the live page', () => {
  set('true', 'true');
  assert.deepEqual(back(sheet(NF, BOTH)).map(q => q.send_line), [WORDS('Defender', 'D4', 'P1', 'at Romans 1:3 the keystone statement reads NO FOOTING'), WORDS('Challenger', 'C5', 'P2', 'at Romans 1:3 the keystone statement reads NO FOOTING')]);
  assert.equal(back(sheet([entry('Romans 1:3', 'NONE', null)], BOTH))[1].send_line, WORDS('Challenger', 'C5', 'P2', 'at Romans 1:3 the keystone statement reads NONE'));
  const page = readFileSync(new URL('../core/undecided_presses.ts', import.meta.url), 'utf8');
  assert.ok(KEYSTONE_STATEMENT.includes('Words that only set the two side by side do not show how they agree.'));
  assert.ok(page.includes('The ground is that fit, shown in the layers; a "MEETS" is not the ground by itself.'));
});

test('KP-2 nothing goes back for words with footing, a grant line, another verse, a press on another link, or a grade other than STANDS', () => {
  set('true', 'true');
  assert.deepEqual(back(sheet([entry('Romans 1:3', '[CR3] "it is his seed"', FOOT)], BOTH)), []);
  assert.deepEqual(back(sheet([entry('G3', '[CR3] "it is his seed"', null), entry('NO GRANT', 'NONE', null)], BOTH)), []);
  for (const line of ['G3 (Romans 1:3)', '[G3] at Romans 1:3', 'NO GRANT at Romans 1:3', 'Grant G3, Romans 1:3']) {
    assert.deepEqual(back(sheet([entry(line, '[CR3] "it is his seed"', null)], BOTH)), [], `a grant line that names a verse: ${line}`);
    assert.equal(back(sheet([...NF, entry(line, 'NONE', null)], BOTH))[0].send_line, WORDS('Defender', 'D4', 'P1', 'at Romans 1:3 the keystone statement reads NO FOOTING'), 'nor does it write over the entry of the verse');
  }
  assert.deepEqual(back(sheet([entry('Romans 1:4', '[CR3] "it is his seed"', null)], BOTH)), []);
  assert.deepEqual(back(sheet(NF, [col('P1', 'D1', null, 'Romans 1:3'), col('P2', null, 'C1', 'Romans 1:3')])), []);
  for (const grade of ['UNDERDETERMINED', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN']) assert.deepEqual(back(sheet(NF, [col('P1', 'D4', null, 'Romans 1:3', grade)])), [], grade);
  assert.deepEqual(back(sheet([], BOTH)), []);
});

test('KP-3 a statement without footing on one side brings no return on the other side', () => {
  set('true', 'true');
  const shown = [entry('Romans 1:3', '[CR3] "it is his seed"', FOOT)];
  assert.deepEqual(back(sheet(NF, BOTH, shown)).map(q => q.item_id), ['P1']);
  assert.deepEqual(back(sheet(shown, BOTH, NF)).map(q => q.item_id), ['P2']);
});

test('KP-4 the link of a press that the sheet leaves out is read from the shared list', () => {
  set('true', '');
  assert.deepEqual(back(sheet(NF, [{ ...col('P1', null, null, 'Romans 1:3') }])).map(q => q.item_id), ['P1']);
});

test('KP-6 every verse that the press holds is read, and each one without footing is named', () => {
  set('true', 'true');
  const list: Any = { ...CHECKLIST, collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D4', chal_link: null, verse: 'Hebrews 7:14', verses: ['Hebrews 7:14', '2 Samuel 7:12', 'Acts 2:30'] }] };
  const of = (own: Any[], cols: Any[]): Any[] => validateJudgeLedger(sheet(own, cols), {}, undefined, list).defects.filter((d: Any) => d.code === 'KEYSTONE_PRESS_RETURN');
  const press = [col('P1', 'D4', null, 'Hebrews 7:14')];
  const two = of([entry('2 Samuel 7:12', '[CR3] "it is his seed"', null), entry('Acts 2:30', 'NONE', null), entry('Hebrews 7:14', '[CR3] "it is his seed"', FOOT)], press);
  assert.deepEqual(two.map(q => q.send_line), [WORDS('Defender', 'D4', 'P1', 'at 2 Samuel 7:12 the keystone statement reads NO FOOTING, at Acts 2:30 the keystone statement reads NONE', 'those verses')]);
  assert.deepEqual(of([entry('Romans 1:3', '[CR3] "it is his seed"', null)], press), [], 'a verse that the press does not hold');
});

test('KP-5 it is a return that removes no judge, refuses no later grade, and changes no grade; both entries can be given again', () => {
  set('true', 'true');
  const s = sheet(NF, BOTH);
  const [q] = back(s);
  assert.ok(isUndecidedPressesReturnDefect(q) && isOpenCaseReturnDefect(q));
  assert.ok(pressStandsAsCast(q, sheet(NF, [col('P1', 'D4', null, 'Romans 1:3', 'UNDERDETERMINED')]), s, [{ idKey: 'P1' }]));
  const page = buildVerdictLedgerRetryUserPrompt([q], true, { onlyItemsAtFault: true, resultStatement: false } as Any);
  assert.equal(page.split(q.send_line).length, 2);
  assert.deepEqual([...new Set(q.send_line.match(/\b(?:[DC](?:\d+|K)|[VP]\d+)\b/g))].sort(), ['D4', 'P1'], 'the items that the answer may change');
  assert.deepEqual(s.collisions.map((c: Any) => c.grade), ['STANDS', 'STANDS']);
  const after = mergeLedgerPreservingEarlierValidGrades(s, { links: [link('D4', 'DEFENDER', [entry('Romans 1:3', '[CR4] "through his house"', FOOT)])], answer_checks: [], collisions: [] } as Any)!;
  assert.deepEqual(back(after).map(x => x.item_id), ['P2']);
  assert.equal(keystonePressLeft(back(s)), '; the keystone statement without footing beside "STANDS" on: P1, P2');
  assert.equal(keystonePressLeft([{ item_id: 'P3', code: 'ROWS_NOT_WEIGHED' }]) + keystonePressLeft(undefined), '');
});
