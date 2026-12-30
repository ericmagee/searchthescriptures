/** The page that seals a fault holds the rule of the page that grades it, and a point on UNFOOTED shows its ground or binds no grade: each seat by its own file (Walls 21758, 21761 A). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findStatementVsGradePartings } from '../core/bad_testimony_dashboard.ts';
import { NO_GROUND_BINDS_NO_GRADE_RULE, NO_GROUND_QUOTED } from '../core/circular_ground.ts';
import { CHALLENGER_FOOTING_LINK_WORDS } from '../core/footing_link_challenger.ts';
import { DEFENDER_FOOTING_LINK_WORDS } from '../core/footing_link_defender.ts';
import { CHALLENGER_GIVEN_FACT_WORDS } from '../core/given_fact_challenger.ts';
import { DEFENDER_GIVEN_FACT_WORDS } from '../core/given_fact_defender.ts';
import { CHALLENGER_UNFOOTED_GROUND_WORDS } from '../core/unfooted_ground_challenger.ts';
import { DEFENDER_UNFOOTED_GROUND_WORDS } from '../core/unfooted_ground_defender.ts';
import { parseStatementArray, validateJudgeStatement } from '../core/verdict_ledger.ts';
import { buildPhase2JudgeCall1Messages, buildPhase2JudgeCall2UserPrompt, buildPhase2StatementRuleText, formatPhase2Call1StmtDefectLine } from '../prompts/panel_prompts.ts';

type Any = any;
const set = (d: string, c: string, more: Record<string, string> = {}): void => void Object.assign(process.env, {
  CIRCULAR_GROUND_QUOTED_ENABLED: 'true', GIVEN_FACT_DEFENDER_ENABLED: 'true', GIVEN_FACT_CHALLENGER_ENABLED: 'true', FOOTING_LINK_DEFENDER_ENABLED: 'true', FOOTING_LINK_CHALLENGER_ENABLED: 'true',
  UNFOOTED_GROUND_DEFENDER_ENABLED: d, UNFOOTED_GROUND_CHALLENGER_ENABLED: c, ...more,
});
const times = (page: string, words: string): number => page.split(words).length - 1;
const CFG: Any = { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: false };
const first = (): string => buildPhase2JudgeCall1Messages({ rounds: {} } as Any, { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] } as Any, CFG).map(m => m.content).join('\n');
const SEATS = [
  { side: 'DEFENDER', id: 'D2', name: 'Defender', d: 'true', c: '', a: DEFENDER_FOOTING_LINK_WORDS.grade, g: DEFENDER_GIVEN_FACT_WORDS.grade, tie: DEFENDER_UNFOOTED_GROUND_WORDS },
  { side: 'CHALLENGER', id: 'C2', name: 'Challenger', d: '', c: 'true', a: CHALLENGER_FOOTING_LINK_WORDS.grade, g: CHALLENGER_GIVEN_FACT_WORDS.grade, tie: CHALLENGER_UNFOOTED_GROUND_WORDS },
] as const;
const checklist: Any = { defender_links: [{ id: 'D2', side: 'DEFENDER', num: 2, claim: 'x', is_keystone: false }], challenger_links: [{ id: 'C2', side: 'CHALLENGER', num: 2, claim: 'x', is_keystone: false }], pressed_verses: [], collisions: [] };
const point = (side: string, id: string, unfooted_ground: unknown): Any => parseStatementArray([{ side, point: 'WEAKEST', id, fault: 'UNFOOTED', unfooted_ground, round: side === 'DEFENDER' ? 'CR3' : 'DR3', line: 'x', layers: {}, same_test: { line: 'x', weakens: 'NO', why: 'x' } }])![0];
const read = (p: Any): Any => {
  const defects = validateJudgeStatement([p], {}, undefined, { phase2S1Enabled: true, checklist } as Any).defects.filter(d => d.code === 'UNFOOTED_GROUND_NOT_SHOWN');
  return { asked: defects.length, mark: p.ground_check, defects };
};
const WHOLE = [
  'SHOWN: [L1]; NOT SHOWN: [L2], [L3]. The side writes no sentence that links them.',
  "STEP: the flesh reached him through her -- ASSUMES: she carries David's seed -- ROWS GIVE: Matthew 1:16 \"the husband of Mary\"",
];
const NOT_SHOWN: unknown[] = [
  undefined, 'null', '', 'The comparisons do not independently establish the claimed reading.', 'The step is circular.',
  'SHOWN: [L1], [L3]; NOT SHOWN: [L2]. None.',
  "STEP: x -- ASSUMES: she carries David's seed -- ROWS GIVE: no row",
  'STEP: x -- ASSUMES: the husband knew her before the taking -- ROWS GIVE: Matthew 1:24 "took unto him his wife"',
];

for (const s of SEATS) {
  test(`UG-1 the first page holds both rules of the ${s.name} whole and once, then the sentence, and none of the other seat; no other page changes`, () => {
    set('', '');
    const [off, second] = [buildPhase2StatementRuleText(), buildPhase2JudgeCall2UserPrompt([], CFG)];
    assert.ok(!first().includes('unfooted_ground'));
    set(s.d, s.c);
    const on = buildPhase2StatementRuleText();
    const part = `${s.a} ${s.g} ${s.tie} `;
    assert.equal(times(on, part), 1);
    assert.equal(on.replace(part, () => ''), off);
    assert.equal(times(first(), '"unfooted_ground":'), 1);
    assert.equal(buildPhase2JudgeCall2UserPrompt([], CFG), second);
    assert.ok(second.includes(NO_GROUND_BINDS_NO_GRADE_RULE), 'the second page says what the mark does');
    for (const off1 of ['GIVEN_FACT', 'FOOTING_LINK']) {
      set(s.d, s.c, { [`${off1}_${s.side}_ENABLED`]: '' });
      assert.ok(!buildPhase2StatementRuleText().includes('unfooted_ground'), off1);
    }
  });

  test(`UG-2 a ${s.name} point on UNFOOTED that shows its ground binds as before; one that does not is asked for once and has the mark`, () => {
    set(s.d, s.c);
    for (const g of WHOLE) assert.deepEqual({ ...read(point(s.side, s.id, g)), defects: 0 }, { asked: 0, mark: undefined, defects: 0 }, g);
    for (const g of NOT_SHOWN) {
      const r = read(point(s.side, s.id, g));
      assert.deepEqual([r.asked, r.mark], [1, NO_GROUND_QUOTED], String(g));
      const line = formatPhase2Call1StmtDefectLine(r.defects[0]);
      assert.ok(line.includes(`${s.a} ${s.g} ${s.tie}`) && !line.includes('UNFOOTED_GROUND_NOT_SHOWN'), line);
    }
    const mixed = read(point(s.side, s.id, "STEP: x -- ASSUMES: the man knew her and she is of David's house -- ROWS GIVE: Matthew 1:16 \"the husband of Mary\""));
    assert.deepEqual([mixed.asked, mixed.mark], [1, undefined], 'a house beside the act is a ground, so it is asked for and still binds');
    const other = SEATS.find(o => o !== s)!;
    assert.deepEqual([read(point(other.side, other.id, 'no form')).asked, read(point(other.side, other.id, 'no form')).mark], [0, undefined], 'the other seat is not read by it');
  });

  test(`UG-3 a sealed ${s.name} point with the mark presses the judge to no grade; without it the parting is found as before`, () => {
    set(s.d, s.c);
    const ledger: Any = { links: [{ id: s.id, side: s.side, status: 'STANDS', is_keystone: false }], statement_answers: [{ side: s.side, point: 'WEAKEST', id: s.id, grade: 'STANDS', layers: {} }] };
    const parts = (g: unknown): number => {
      const p = point(s.side, s.id, g);
      read(p);
      return findStatementVsGradePartings([p], ledger, {}).length;
    };
    assert.equal(parts('no form'), 0);
    assert.ok(parts(WHOLE[1]) > 0);
  });
}

test('UG-4 the sentence is the same for both seats with the names exchanged', () => {
  assert.equal(DEFENDER_UNFOOTED_GROUND_WORDS.replace('Defender', 'Challenger'), CHALLENGER_UNFOOTED_GROUND_WORDS);
});
