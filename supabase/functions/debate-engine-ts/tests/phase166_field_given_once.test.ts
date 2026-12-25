import assert from 'node:assert/strict';
import test from 'node:test';
import { givenTwiceLine, parseGivenOnce } from '../core/given_once.ts';
import {
  applyJudgeLayersSendBackReply,
  findJudgeDecisionsMissingLayers,
  findUngradedChecklistItems,
  parseJudgeLedgerJson,
} from '../core/verdict_ledger.ts';

process.env.FOUR_LAYERS_REQUIRED_ENABLED = 'true';
const L = '{"l1":"Matthew 1:18 \\"she was found with child\\"","l2":"G4905 synerchomai, to convene","l3":"Matthew 1:25 \\"And knew her not\\"","l4":"The finding stands before the taking.","links":{"l1":"the row says found","l2":"the word is convene","l3":"the row says after"}}';
const DUMMY = '{"l1":"dummy","l2":"dummy","l3":"dummy","links":{"l1":"dummy","l2":"dummy"}}';
const sheet = (d: string, c: string, v: string, p: string) => `{"links":[{"id":"D1","side":"DEFENDER",${d}},{"id":"C1","side":"CHALLENGER",${c}}],"answer_checks":[{"id":"V1","side":"CHALLENGER","verse":"Matthew 1:18",${v}}],"collisions":[{"id":"P7","verse":"Matthew 1:18",${p}}]}`;
const CHECKLIST = {
  defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'a' }],
  challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'b' }],
  pressed_verses: [{ id: 'V1', side: 'CHALLENGER', verse: 'Matthew 1:18', round: 'DR2' }],
  collisions: [{ id: 'P7', def_link: 'D1', chal_link: null, point: 'Matthew 1:18' }],
} as never;
const read = (t: string) => parseJudgeLedgerJson(t, CHECKLIST, { noDefaultGradeOnInvalid: true })!;
const missing = (l: ReturnType<typeof read>) => findJudgeDecisionsMissingLayers(l, { consequenceEnabled: true }).map(m => [m.id, m.codes.join(), m.reason]);
function on<T>(v: boolean, fn: () => T): T {
  if (v) process.env.JUDGE_FIELD_GIVEN_ONCE_ENABLED = 'true';
  else delete process.env.JUDGE_FIELD_GIVEN_ONCE_ENABLED;
  try { return fn(); } finally { delete process.env.JUDGE_FIELD_GIVEN_ONCE_ENABLED; }
}
const ok = `"status":"STANDS","layers":${L}`;
const okG = `"grade":"MEETS","layers":${L}`;
const okP = `"grade":"UNDERDETERMINED","layers":${L}`;

test('GO-1: layers given twice with different content: neither is taken, on either side, and the item goes back in the agreed words', () => {
  for (const [a, b] of [[L, DUMMY], [DUMMY, L]]) {
    const t = sheet(`"status":"STANDS","layers":${a},"layers":${b}`, `"status":"STANDS","layers":${a},"layers":${b}`, okG, `"layers":${a},"grade":"UNDERDETERMINED","layers":${b}`);
    on(true, () => {
      const led = read(t);
      assert.deepEqual(missing(led), ['D1', 'C1', 'P7'].map(id => [id, 'FIELD_GIVEN_TWICE', givenTwiceLine(id, 'layers')]));
      assert.equal(findUngradedChecklistItems(led, CHECKLIST).length, 0, 'every grade stands');
      const items = findJudgeDecisionsMissingLayers(led, { consequenceEnabled: true });
      const back = applyJudgeLayersSendBackReply({ seat: 's', ledger: led, missingItems: items, rawReply: `{"items":[{"id":"D1","layers":${L}},{"id":"C1","layers":${L}},{"id":"P7","layers":${L},"layers":${DUMMY}}]}`, consequenceEnabled: true });
      assert.deepEqual(back.report.filled_ids, ['D1', 'C1']);
      assert.deepEqual(back.report.still_missing_ids, ['P7'], 'given twice again: recorded without layers');
      assert.equal(back.ledger.collisions[0].layers?.l1, undefined);
    });
    on(false, () => assert.equal(read(t).links[0].layers?.l1?.startsWith(b === L ? 'Matthew' : 'dummy'), true, 'as before'));
  }
});

test('GO-2: one layer, or one link, given twice; the same twice is no fault', () => {
  const l2 = L.replace('"l3":', '"l2":"H3045 yada","l3":');
  const link = L.replace('"l3":"the row says after"', '"l3":"the row says after","l3":"another"');
  on(true, () => {
    assert.deepEqual(missing(read(sheet(`"status":"STANDS","layers":${l2}`, ok, `"grade":"MEETS","layers":${link}`, okP))), [
      ['D1', 'FIELD_GIVEN_TWICE', givenTwiceLine('D1', 'l2')],
      ['V1', 'FIELD_GIVEN_TWICE', givenTwiceLine('V1', 'links')],
    ]);
    assert.deepEqual(missing(read(sheet(`${ok},"layers":${L}`, `${ok},"status":"STANDS"`, okG, okP))), []);
  });
});

test('GO-3: a grade given twice counts as no grade', () => {
  on(true, () => {
    const led = read(sheet(`${ok},"status":"CONCEDED"`, ok, `${okG},"grade":"MISSES"`, okP));
    assert.deepEqual(findUngradedChecklistItems(led, CHECKLIST).map(x => x.id), ['D1', 'V1']);
    assert.deepEqual(led.parse_defects?.map(d => d.reason), [givenTwiceLine('D1', 'status'), givenTwiceLine('V1', 'grade')]);
  });
});

test('GO-4: every other sheet reads as JSON.parse reads it', () => {
  on(true, () => {
    for (const t of [sheet(ok, ok, okG, okP), '{"a":[],"b":{},"c":[{"x":"}] \\" , :","n":-1.5e3},null,true],"links":[],"links":[1]}', ' { "k" : [ 1 , [ ] , { } ] } ']) {
      assert.deepEqual(parseGivenOnce(t, true), JSON.parse(t));
    }
    assert.throws(() => parseGivenOnce('{"a":1}}', true));
  });
});

test('OW-1: an l4 or a link of a single word gives nothing; two words do', () => {
  const l4 = L.replace('The finding stands before the taking.', 'dummy');
  const links = L.replace('the row says found', 'dummy').replace('the word is convene', 'dummy');
  const short = L.replace('The finding stands before the taking.', 'Manner meets.').replace('the word is convene', 'yada knowing.');
  const t = sheet(`"status":"STANDS","layers":${l4}`, `"status":"STANDS","layers":${links}`, `"grade":"MEETS","layers":${short}`, okP);
  const was = process.env.JUDGE_LAYER_ONE_WORD_REFUSED_ENABLED;
  delete process.env.JUDGE_LAYER_ONE_WORD_REFUSED_ENABLED;
  assert.deepEqual(missing(read(t)), []);
  process.env.JUDGE_LAYER_ONE_WORD_REFUSED_ENABLED = 'true';
  try {
    assert.deepEqual(missing(read(t)).map(m => m.slice(0, 2)), [['D1', 'LAYER_LEFT_BLANK,MISSING_L4'], ['C1', 'MISSING_LINKS']]);
    assert.ok(missing(read(t))[0][2].endsWith('Your answer on D1 gives no content in l4. Give that layer.'));
    assert.ok(missing(read(t))[1][2].endsWith('Your answer on C1 gives no content in links.l1. Give that layer.; Your answer on C1 gives no content in links.l2. Give that layer.'));
  } finally {
    if (was === undefined) delete process.env.JUDGE_LAYER_ONE_WORD_REFUSED_ENABLED;
    else process.env.JUDGE_LAYER_ONE_WORD_REFUSED_ENABLED = was;
  }
});
