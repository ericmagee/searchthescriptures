/** The debaters' page words, Part 11 (the operator's yes by card, 10:31 CST 12-26; Wall 19827 A). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as P from '../prompts/intake_prompts.ts';
import * as D from '../core/bad_testimony_dashboard.ts';
import { REV42_CHALLENGER_PROMPT_RULES } from '../core/prompt_rules.ts';
import { extractVerseRefsFromTexts } from '../orchestrator/stages_rounds.ts';
import { PART_11_FILE, PART_11 } from './part11_fixture.ts';
import { before12 } from './part12_fixture.ts';

const of = (item: string): Array<[string, string]> => PART_11.filter(p => p.item === item).map(p => [p.now, p.new]);
const times = (t: string, part: string): number => t.split(part).length - 1;
const ROUNDS = ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4'] as const;
const seats = (d: string, c: string, father = true): Record<string, string> => {
  const b = P.buildInitSystemPrompts({ topic: 'T', defenderProfile: d, challengerProfile: c, guardsText: 'GUARDS', isBioFatherTopic: father, includeRev49SummaryTag: true } as any);
  const pages: Record<string, string> = { D: b.dsys, C: b.csys };
  for (const k of ROUNDS) pages[k] = P.buildRoundUserPrompt({ roundKey: k, topic: 'T', dpos: 'a', cpos: 'b', isOracle: (k[0] === 'D' ? d : c) === 'oracle', isBioFatherTopic: father, rounds: {} } as any);
  return pages;
};
const def = seats('oracle', 'plain'), chal = seats('plain', 'oracle');
const everyPage = [def, chal, seats('oracle', 'plain', false), seats('plain', 'oracle', false)].flatMap(s => Object.values(s));

test('P241-1: the file is the approved one, with eighteen items', () => {
  assert.equal(createHash('md5').update(PART_11_FILE).digest('hex'), 'c24aa5dd1e55e1a1909fdb61ae0cdde2');
  assert.equal(new Set(PART_11.map(p => p.item)).size, 18);
});
test('P241-2: each new text stands on its pages as often as named here, and its old text on none', () => {
  // [item, on the Oracle as Defender, on the Oracle as Challenger], the system page of each.
  const WANT: Array<[string, number, number]> = [['A1', 1, 1], ['A2', 2, 2], ['A3', 1, 1], ['A4', 1, 1], ['A9', 1, 1], ['A10', 1, 1], ['A12', 1, 1], ['A13', 1, 1], ['A14', 1, 0]];
  for (const [item, d, c] of WANT) for (const [was, now] of of(item)) {
    assert.deepEqual([times(before12(def.D), now), times(chal.C, now)], [d, c], `${item} ${now.slice(0, 50)}`);
    // The old words of A10 begin the new ones.
    if (item !== 'A10') for (const page of everyPage) assert.equal(page.includes(was), false, `${item} ${was.slice(0, 50)}`);
  }
  for (const [i, [was, now]] of of('A8').entries()) {
    assert.deepEqual([times(def.D, now), times(chal.C, now)], [1, i === 6 ? 1 : 0], now);
    for (const page of everyPage) assert.equal(page.includes(was), false, was);
  }
});
test('P241-3: A5 stands on the Challenger\'s page alone, A6 on each with its own labels, A11 on the Defender\'s alone', () => {
  const [[a5was, a5]] = of('A5'), [[, a6d], [, a6c]] = of('A6'), [[a11was, a11]] = of('A11');
  assert.deepEqual([times(chal.C, a5), times(chal.C, a5was), times(def.D, a5), times(def.D, a5was)], [1, 0, 0, 1]);
  assert.deepEqual([times(def.D, a6d), times(def.D, a6c), times(chal.C, a6c), times(chal.C, a6d)], [1, 0, 1, 0]);
  assert.deepEqual([times(def.D, a11), times(def.D, a11was)], [1, 0]);
  assert.equal(chal.C.includes(a11), false);
  assert.equal(times(chal.C, 'introduce zero new verse references in DR4 that were not already quoted in DR1 through DR3'), 1);
});
test('P241-4: A7 leaves DD-2 out of Rounds 3 and 4 of the Oracle as Challenger, and nothing else', () => {
  const whole = P.REV50_CHAL_DD_DISCIPLINE, dd2 = whole.slice(whole.indexOf('DD-2. '), whole.indexOf('DD-3. '));
  assert.ok(dd2.startsWith('DD-2. NO IN-ROUND CONCESSION.') && dd2.endsWith("in the Oracle's favor.\n\n"));
  assert.equal(P.ORACLE_CHAL_DD_1_AND_3, whole.replace(dd2, ''));
  for (const k of ['C1', 'C2']) assert.equal(times(chal[k], whole), 1, k);
  for (const k of ['C3', 'C4']) { assert.equal(times(chal[k], P.ORACLE_CHAL_DD_1_AND_3), 1, k); assert.equal(chal[k].includes('DD-2'), false, k); }
  for (const k of ['D1', 'D2']) assert.equal(times(def[k], P.REV50_DD_DISCIPLINE), 1, k);
});
test('P241-5: B3, the line on an own entry names DD-2 on a page that holds DD-2 and on no other', () => {
  const [[live, now]] = of('B3');
  assert.deepEqual([D.PHASE2_C1_DEBATERS_ADD, D.PHASE2_C1_DEBATERS_ADD_WITHOUT_DD2], [live, now]);
  const holds: string[] = [];
  for (const [name, s, d, c] of [['oracle D', def, 'oracle', 'plain'], ['oracle C', chal, 'plain', 'oracle']] as const) for (const k of ROUNDS) {
    const sys = D.applyPhase2DebaterSystemPrompt(s[k[0]], k[0] === 'D' ? d : c, true, P.ORACLE_OPERATOR_ANCHOR);
    const page = D.entryLineForPage(sys, s[k]);
    assert.equal(times(page, 'is required of you'), 1);
    if (page.includes(live)) holds.push(`${name} ${k}`); else assert.equal(page, sys.replace(live, now));
  }
  assert.deepEqual(holds, ['oracle D D1', 'oracle D D2', 'oracle C C1', 'oracle C C2']);
});
test('P241-6: B1, B2 and B4 reach both sides, and no number of a ruling is left on a page', () => {
  const [[, whole], [, pressed]] = of('B1');
  for (const s of [def, chal]) { for (const k of ['D', 'C']) assert.equal(times(s[k], whole), 1); assert.equal(times(s.D4, pressed), 1); }
  for (const item of ['B1', 'B2', 'B4']) for (const [was, now] of of(item)) {
    assert.ok(everyPage.some(p => p.includes(now)), now);
    for (const page of everyPage) assert.equal(page.includes(was), false, was);
  }
  for (const page of everyPage) assert.equal(/[Rr]ulings? \d|RULING \d|COMMITMENT 6/.test(page), false);
  assert.ok(REV42_CHALLENGER_PROMPT_RULES.C1_BUILD_QUOTED_ABOVE.startsWith(of('B4')[0][1]));
});
test('P241-7: no new block passes six supporting verses', () => {
  const l3 = (t: string): string[] => extractVerseRefsFromTexts([t], 50).map((r: any) => `${r.book} ${r.chapter}:${r.verse}`);
  const [, a5] = of('A5')[0];
  const [first, second] = a5.split('; then [L1] Luke 1:35;');
  assert.equal(l3(first.slice(first.indexOf('Luke 1:34, with') + 10)).length, 5);
  assert.deepEqual(l3(second.slice(second.indexOf('[L3]'))), ['Luke 1:36', 'Luke 1:37', 'Genesis 18:14']);
  assert.equal(l3(of('A4')[0][1]).length, 6);
});
