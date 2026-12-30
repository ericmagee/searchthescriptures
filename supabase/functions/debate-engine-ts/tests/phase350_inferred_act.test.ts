/** A link failed on ground (c) for an inferred act goes back once, and Final Oversight is told to veto such a grade: each seat by its own file (Walls 21748, 21752, 21753, 21762). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footingLinkReturns, footingsNotShownNow } from '../core/footing_link_page.ts';
import { namesInferredAct } from '../core/inferred_act.ts';
import { CHALLENGER_INFERRED_ACT_VETO } from '../core/inferred_act_challenger.ts';
import { DEFENDER_INFERRED_ACT_VETO } from '../core/inferred_act_defender.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';

type Any = any;
const set = (d: string, c: string, given = 'true'): void => void Object.assign(process.env, {
  ROW_SHOWN_DEFENDER_ENABLED: '', ROW_SHOWN_CHALLENGER_ENABLED: '', GIVEN_FACT_DEFENDER_ENABLED: given, GIVEN_FACT_CHALLENGER_ENABLED: given, FOOTING_LINK_DEFENDER_ENABLED: 'true', FOOTING_LINK_CHALLENGER_ENABLED: 'true',
  INFERRED_ACT_DEFENDER_ENABLED: d, INFERRED_ACT_CHALLENGER_ENABLED: c,
});
const link = (id: string, reason: string, status = 'UNFOOTED_L4'): Any => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status, reason });
const KNEW = 'STEP: knowing in espousal before taking -- ASSUMES: Joseph knew her then -- ROWS GIVE: took wife and knew not till birth.';
const WITH_ROW = 'STEP: Joseph begat -- ASSUMES: Joseph knew her before taking -- ROWS GIVE: Matthew 1:24 "took unto him his wife"';
const HOUSE = "STEP: the flesh reached him through her -- ASSUMES: Mary carries David's seed -- ROWS GIVE: Matthew 1:16 \"the husband of Mary\"";
const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
const text = (m: Any[]): string => m.map(z => z.content).join('\n');
const oversight = (): string => text(buildFinalOversightMessages({}, [], []));
const others = (): string => text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)) + text(buildCentralEnforcerMessages({}, EMPTY));
const times = (page: string, words: string): number => page.split(words).length - 1;

test('IA-1 the act is read in the words of the judges and the debaters, with any name; a fact on a house, a knowledge, a verse or an angel is not', () => {
  for (const a of ['Joseph knew her then', 'Joseph knew her before taking', 'no man knew the wife before the birth', 'she knew no man till the birth', 'he never begat the child', 'a man begat him',
    'a begetting within the espousal', 'Boaz knew Ruth before the taking', 'a knowing by the husband in that interval', 'the knowing told of Adam and Eve is the means', 'he went in unto her before she conceived',
    'a union of Amram with Jochebed', 'an act of the husband with his wife inside that span', 'an act between the two took place', 'she had been known by a man', 'he came in unto her', 'he lay with her'])
    assert.ok(namesInferredAct(a), a);
  for (const a of ["Mary carries David's seed", "Mary's flesh carries David's seed", "Mary as carrier of David's seed", "a claim of that kind lies in the angel's words", "Mary is begotten of David's line", 'he is born of the house of David',
    'Joseph knew that the child was not his', 'Joseph knew the law on espousal', 'she is of the tribe of Levi', "men knew Joseph's house", 'men knew Jesus as the son of Joseph', 'he knew Matthew 1:20', 'the angel came in unto her',
    'the men went in to the house', 'the two dwelt in one house', 'the espousal was in the days of Herod', 'the fault lay with the reading'])
    assert.ok(!namesInferredAct(a), a);
});

for (const [id, other, name, d, c, veto, otherVeto] of [
  ['D3', 'C3', 'Defender', 'true', '', DEFENDER_INFERRED_ACT_VETO, CHALLENGER_INFERRED_ACT_VETO],
  ['C3', 'D3', 'Challenger', '', 'true', CHALLENGER_INFERRED_ACT_VETO, DEFENDER_INFERRED_ACT_VETO],
] as const) {
  test(`IA-2 a ${name} link failed for an inferred act gets this one return alone, with a row or without; no other link does`, () => {
    set(d, c);
    const line = (n: string): string => `LINK ${n} of the ${name} is graded "UNFOOTED_L4" on ground (c), and ASSUMES names an inferred act. An inferred act, such as a begetting or a knowing, is never an ASSUMES. Give this link once more, whole, or grade it again, with its layers. This return asks for no particular grade.`;
    for (const r of [KNEW, WITH_ROW, `(c) ${WITH_ROW}`]) assert.deepEqual(footingLinkReturns([link(id, r)]), [{ id, line: line(id) }]);
    assert.deepEqual(footingLinkReturns([link(id, HOUSE)]), []);
    assert.deepEqual(footingLinkReturns([link(id, WITH_ROW, 'STANDS')]), []);
    assert.deepEqual(footingLinkReturns([link(other, WITH_ROW)]), []);
    assert.match(footingLinkReturns([link(other, KNEW)])[0].line, /quotes no row after ROWS GIVE/);
    assert.deepEqual(footingLinkReturns([link(id, KNEW), link(`${id[0]}5`, HOUSE.replace('1:16', ''))]).map(r => [r.id, /inferred act/.test(r.line)]), [[id, true], [`${id[0]}5`, false]]);
  });

  test(`IA-3 the code changes no grade and no mark of a ${name} link, and Final Oversight alone holds the line of that seat, once`, () => {
    set('', '');
    const before = [oversight(), others()];
    const marks = footingsNotShownNow([link(id, KNEW), link(id, WITH_ROW)]);
    assert.deepEqual(footingLinkReturns([link(id, WITH_ROW)]), []);
    set(d, c);
    assert.deepEqual(footingsNotShownNow([link(id, KNEW), link(id, WITH_ROW)]), marks);
    const page = oversight();
    assert.equal(times(page, veto), 1);
    assert.equal(times(page, otherVeto), 0);
    assert.equal(page.replace(` ${veto}`, ''), before[0]);
    assert.equal(others(), before[1]);
    set(d, c, '');
    assert.equal(times(oversight(), veto), 0, 'without ground (c) there is no line on it');
  });
}

test('IA-4 the words of the seats are the same with the names exchanged', () => {
  assert.equal(DEFENDER_INFERRED_ACT_VETO.replace('Defender', 'Challenger'), CHALLENGER_INFERRED_ACT_VETO);
  set('true', 'true');
  const [a, b] = footingLinkReturns([link('D3', KNEW), link('C3', KNEW)]).map(r => r.line);
  assert.equal(a.replace('D3', 'C3').replace('Defender', 'Challenger'), b);
});
