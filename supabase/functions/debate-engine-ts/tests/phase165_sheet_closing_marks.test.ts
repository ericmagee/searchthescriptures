import assert from 'node:assert/strict';
import test from 'node:test';
import { firstFault, mendClosingMarks, mendedLine, mendSheet, readWholeSheet, unreadableSheetReason } from '../core/sheet_mend.ts';

const layers = { l1: 'Genesis 4:1 "And Adam knew }}] his wife"', l2: 'knew (H3045) "to {know"', l3: 'Genesis 4:17', links: { l1: 'a', l2: 'b', l3: 'c' }, l4: 'd' };
const linksLast = { l1: 'v', l2: 'w', l3: 'x', l4: 'd', links: { l1: 'a', l2: 'b', l3: 'c' } };
const SHEET = {
  concede_answers: [{ id: 'D5', answer: 'OVERRIDE', lines: [1], fact: 'f', ground: 'ROW', shown: [{ row: 'Genesis 4:1', words: 'knew', link: 'g' }], layers: linksLast }],
  statement_answers: [{ side: 'DEFENDER', point: 'STRONGEST', id: 'D1', grade: 'STANDS', layers }],
  links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'r', layers }, { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED', layers }],
  answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Genesis 4:1', grade: 'MISSES', layers }],
  collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, verse: 'Genesis 4:1', layers, grade: 'STANDS', reason: 'r' }],
};
const CHECKLIST = {
  defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'a' }],
  challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'b' }],
  pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Genesis 4:1', round: 'DR2' }],
  collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, point: 'Genesis 4:1' }],
} as never;
const TEXT = JSON.stringify(SHEET);
const same = (t: string | undefined) => assert.deepEqual(JSON.parse(String(t)), SHEET);
/** Every closing mark of the sheet that is not inside a quote. */
const places = (): number[] => {
  const ends: Array<{ end: number; mark: boolean; item: number }> = [];
  assert.equal(firstFault(TEXT, ends), null);
  return ends.filter(e => e.mark).map(e => e.end - 1);
};
function withSwitches<T>(on: boolean, fn: () => T): T {
  const names = ['JUDGE_SHEET_CLOSING_MARKS_MENDED_ENABLED', 'JUDGE_SHEET_FAULT_PLACE_NAMED_ENABLED'];
  const was = names.map(n => process.env[n]);
  names.forEach(n => (on ? (process.env[n] = 'true') : delete process.env[n]));
  try { return fn(); } finally { names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
}

test('SM-1: one mark too many, one missing or one of the wrong kind, at every place, gives the same sheet back or none', () => {
  for (const p of places()) {
    const c = TEXT[p];
    for (const bad of [TEXT.slice(0, p) + c + TEXT.slice(p), TEXT.slice(0, p) + TEXT.slice(p + 1), TEXT.slice(0, p) + (c === '}' ? ']' : '}') + TEXT.slice(p + 1)]) {
      const m = mendClosingMarks(bad);
      if (m) same(m.text);
    }
  }
  const p = TEXT.indexOf('}],"statement_answers"');
  const spark = mendClosingMarks(`${TEXT.slice(0, p)}}${TEXT.slice(p)}`);
  same(spark?.text);
  assert.deepEqual([spark!.marks.length, spark!.marks[0].change, spark!.marks[0].mark, spark!.marks[0].list, spark!.marks[0].item], [1, 'TAKEN OUT', '}', 'concede_answers', 'D5']);
});

test('SM-2: two mendings that read whole with different content: neither is used', () => {
  // The lost mark can stand after the 1 or after the 2: [[1],[2]] or [[1,[2]]].
  assert.equal(mendClosingMarks('{"concede_answers":[{"id":"D5","lines":[[1,[2]]}],"links":[]}'), null);
});

test('SM-3: a fault that is no closing mark, and a sheet with an item left out, are not mended; without the switch nothing is', () => {
  const p = TEXT.indexOf('}],"statement_answers"');
  const bad = `${TEXT.slice(0, p)}}${TEXT.slice(p)}`;
  withSwitches(true, () => {
    assert.equal(readWholeSheet(bad, CHECKLIST).marks.length, 1);
    assert.equal(readWholeSheet(`\`\`\`json\n${bad}\n\`\`\``, CHECKLIST).ledger?.links.length, 2);
    assert.equal(readWholeSheet(TEXT, CHECKLIST).text, TEXT);
    assert.equal(readWholeSheet(bad.replace('"id":"C1",', ''), CHECKLIST).ledger, null, 'no number on an item');
    const short = JSON.stringify({ ...SHEET, answer_checks: [] });
    const q = short.indexOf('}],"statement_answers"');
    assert.equal(readWholeSheet(`${short.slice(0, q)}}${short.slice(q)}`, CHECKLIST).ledger, null, 'an item without a grade');
    assert.equal(mendClosingMarks(TEXT.replace('"id":"D1",', '"id":"D1"')), null, 'a comma left out');
    assert.equal(mendClosingMarks(TEXT.replace('"reason":"r"', '"reason":"r"r"')), null, 'a mark inside the words');
  });
  withSwitches(false, () => assert.equal(readWholeSheet(bad, CHECKLIST).ledger, null));
});

test('SM-4: the send-back names the list, the item and the ten characters before the fault', () => {
  const at = TEXT.indexOf(',"status":"CONCEDED"');
  const bad = `${TEXT.slice(0, at)}${TEXT.slice(at + 1)}`;
  withSwitches(true, () => {
    const why = unreadableSheetReason(bad, 'BEFORE');
    assert.ok(why.includes('"links", item C1') && why.endsWith(bad.slice(at - 10, at)), why);
  });
  withSwitches(false, () => assert.equal(unreadableSheetReason(bad, 'BEFORE'), 'BEFORE'));
});

const FOOTING = { l1: 'Luke 1:34 "Then said {Mary"', l2: 'NOT LAID', l3: 'Matthew 1:25' };
const LISTED = {
  ...SHEET,
  links: SHEET.links.map(l => ({
    id: l.id,
    side: l.side,
    keystone_lines: [
      { line: 'Luke 1:34', words: '[CR3] "a word ]}"', footing: FOOTING },
      { line: 'Matthew 1:25', words: '[CR2] "b"', footing: FOOTING },
      { line: 'G1', words: 'NONE', footing: 'NO FOOTING' },
    ],
    layers: l.layers,
    status: l.status,
  })),
};

test('SM-5: a sheet with the list of the keystone statement: one mark too many or one missing is mended at every place (Wall 19141 A)', () => {
  const text = JSON.stringify(LISTED);
  const ends: Array<{ end: number; mark: boolean; item: number }> = [];
  assert.equal(firstFault(text, ends), null);
  const at = ends.filter(e => e.mark).map(e => e.end - 1);
  for (const p of at) {
    const c = text[p];
    assert.equal(mendClosingMarks(text.slice(0, p) + c + text.slice(p))?.text, text, `too many at ${p}`);
    assert.equal(mendClosingMarks(text.slice(0, p) + text.slice(p + 1))?.text, text, `missing at ${p}`);
    const m = mendClosingMarks(text.slice(0, p) + (c === '}' ? ']' : '}') + text.slice(p + 1));
    if (m) assert.equal(m.text, text, `wrong kind at ${p}`);
  }
});

test('SM-6: with the list, the send-back names the true place, and a key of the list stands nowhere else', () => {
  const text = JSON.stringify(LISTED);
  const cut = text.indexOf(',"status":"CONCEDED"');
  const bad = `${text.slice(0, cut)}${text.slice(cut + 1)}`;
  withSwitches(true, () => {
    const why = unreadableSheetReason(bad, 'BEFORE');
    assert.ok(why.includes('"links", item C1') && why.endsWith(bad.slice(cut - 10, cut)), why);
  });
  const entry = '{"line":"G1","words":"NONE","footing":"NO FOOTING"}';
  const kind = (t: string) => firstFault(t)?.kind ?? null;
  assert.equal(kind(`{"links":[{"id":"D1","keystone_lines":[${entry}]}]}`), null);
  assert.equal(kind(`{"collisions":[{"id":"P1","keystone_lines":[${entry}]}]}`), 'PLACE');
  assert.equal(kind('{"links":[{"id":"D1","footing":"NO FOOTING"}]}'), 'PLACE');
  assert.equal(kind('{"links":[{"id":"D1","line":"G1"}]}'), 'PLACE');
  assert.equal(kind('{"links":[{"id":"D1","keystone_lines":[{"words":"NONE"}]}]}'), 'PLACE');
  assert.equal(kind('{"links":[{"id":"D1","keystone_lines":[{"line":"G1","status":"STANDS"}]}]}'), 'PLACE');
  assert.equal(kind('{"statement":[{"point":"STRONGEST","line":"a line of the side"}]}'), null, 'the statement keeps its own line');
});

// 12-28: Spark 1.3 closed four entries directly behind the footing, one on D6 and three on C5, and lost its seat.
const FIRST_FOOTING = {
  ...LISTED,
  links: LISTED.links.map(l => ({ ...l, keystone_lines: l.keystone_lines.slice(0, 2).map(e => ({ footing: e.footing, line: e.line, words: e.words })) })),
};
const footingEnds = (text: string): number[] => [...text.matchAll(/\},"line":/g)].map(m => m.index!);

test('SM-7: the same slip in several places, on the links of one side or of both, is mended place by place', () => {
  const text = JSON.stringify(FIRST_FOOTING);
  const at = footingEnds(text);
  assert.equal(at.length, 4);
  const c1 = text.indexOf('"id":"C1"');
  for (const where of [at, at.slice(1), at.filter(p => p < c1), at.filter(p => p > c1)]) {
    for (const slip of ['}}', '']) {
      let bad = text;
      for (const p of [...where].reverse()) bad = bad.slice(0, p) + slip + bad.slice(p + 1);
      const m = mendClosingMarks(bad);
      assert.equal(m?.text, text, `${where.length} places, ${slip || 'missing'}`);
      assert.equal(m!.marks.length, where.length);
      assert.ok(m!.marks.every(x => x.list === 'links' && x.mark === '}' && x.change === (slip ? 'TAKEN OUT' : 'ADDED')));
    }
  }
});

test('SM-8: a place that can be mended in two ways, or by no closing mark, keeps the whole sheet unmended', () => {
  const text = JSON.stringify(FIRST_FOOTING);
  let bad = text;
  for (const p of footingEnds(text).reverse()) bad = `${bad.slice(0, p)}}${bad.slice(p)}`;
  assert.equal(mendClosingMarks(bad)?.text, text);
  assert.equal(mendClosingMarks(bad.replace('"lines":[1]', '"lines":[[1,[2]]')), null, 'two ways');
  assert.equal(mendClosingMarks(bad.replace('"status":"CONCEDED"', '"status" "CONCEDED"')), null, 'no closing mark');
});

test('SM-9: a stray word outside every quote is taken out, beside a missing mark too, and the record keeps it (Wall 20838, 2)', () => {
  withSwitches(true, () => {
    for (const p of places().slice(0, -1)) {
      for (const bad of [`${TEXT.slice(0, p + 1)} созна${TEXT.slice(p + 1)}`, `${TEXT.slice(0, p)} созна ${TEXT.slice(p)}`]) {
        const r = readWholeSheet(bad, CHECKLIST);
        assert.ok(r.ledger, bad.slice(p - 20, p + 20));
        same(r.text);
        assert.match(mendedLine(r.marks), /^STRAY WORD TAKEN OUT BY CODE: созна TAKEN OUT at .*, after /);
      }
      const instead = mendSheet(`${TEXT.slice(0, p)} созна${TEXT.slice(p + 1)}`);
      if (instead) same(instead.text);
    }
    const side = (id: string) => TEXT.indexOf('"layers"', TEXT.indexOf(`"id":"${id}"`));
    for (const id of ['D1', 'C1']) assert.ok(readWholeSheet(`${TEXT.slice(0, side(id) - 1)} aside ${TEXT.slice(side(id) - 1)}`, CHECKLIST).ledger, id);
  });
  withSwitches(false, () => assert.equal(readWholeSheet(`${TEXT.slice(0, -1)} созна}`, CHECKLIST).ledger, null, 'not set'));
});

test('SM-10: a word in the place of a value, a word of a quote that is broken, and more than three words are left to the judge', () => {
  for (const bad of [
    TEXT.replace('"status":"STANDS"', '"status":STANDS'),
    TEXT.replace('"lines":[1]', '"lines":[one]'),
    TEXT.replace('"reason":"r"', '"reason":"he said "knew" again"'),
    TEXT.replace('"reason":"r"', '"reason":"he said knew, again'),
    TEXT.replace('"lines":[1]', '"lines":[1 a b c d]'),
  ]) assert.equal(mendSheet(bad), null, bad.slice(0, 400));
});
