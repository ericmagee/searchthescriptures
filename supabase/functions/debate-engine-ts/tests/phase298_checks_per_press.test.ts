/**
 * A verse pressed on two links has an answer check for each press, and a returned check stands under the id of its verse.
 * Found in the debate of 12-28: Matthew 1:20 pressed on D4 and on D6 had one check, and one judge's added check moved
 * every later id by one. Each case is asked for both sides.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase298_checks_per_press.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { checklistWithNullKeystones, extractCanonicalChecklist, parseJudgeLedgerJson, type CanonicalChecklist, type LedgerSide } from '../core/verdict_ledger.ts';

const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
// A verse outside the list is asked in phase342, with the setting of each seat.
for (const s of SIDES) process.env[`CHECK_NAMES_ITS_VERSE_${s}_ENABLED`] = 'false';
const on = <T>(run: () => T, value = 'true'): T => {
  const before = process.env.CHECKS_PER_PRESS_ENABLED;
  process.env.CHECKS_PER_PRESS_ENABLED = value;
  try {
    return run();
  } finally {
    if (before === undefined) delete process.env.CHECKS_PER_PRESS_ENABLED;
    else process.env.CHECKS_PER_PRESS_ENABLED = before;
  }
};

const press = (ref: string, words: string, means: string) =>
  `${ref} "${words}" -- MEANS: ${means} -- [L2] a word | [L3] Isaiah 28:10`;
const premise = (p: string, n: number, link: number, rows: string[]) =>
  `${n}. LINK ${p === 'D' ? '' : p}${link}: "line ${link}"\nSTEP: a step -- ASSUMES: a thing -- ROWS GIVE: Matthew 1:18\nPRESSED WITH:\n${rows.join('\n')}`;

/** Each side declares three links; `side` is pressed at Matthew 1:20 on its links 1 and 3, twice on link 3. */
function rounds(side: LedgerSide): Record<string, string> {
  const p = side === 'DEFENDER' ? 'D' : 'C';
  const list = [
    premise(p, 1, 1, [press('Matthew 1:20', 'of the Holy Ghost', 'the first meaning')]),
    premise(p, 2, 2, [press('Matthew 1:25', 'And knew her not', 'the second meaning')]),
    premise(p, 3, 3, [
      press('Matthew 1:16', 'of whom was born Jesus', 'the third meaning'),
      press('Matthew 1:20', 'of the Holy Ghost', 'the fourth meaning'),
      press('Matthew 1:20', 'of the Holy Ghost', 'the same press again'),
    ]),
  ].join('\n\n');
  return {
    CR1: 'DECLARED CHAIN:\nD1: line 1\nD2: line 2\nD3: line 3',
    DR1: 'DECLARED CHAIN:\nC1: line 1\nC2: line 2\nC3: line 3',
    CR2: '',
    DR2: side === 'DEFENDER' ? `[DR2] UNSUPPORTED-L4 PREMISES\n\n${list}` : '',
    CR3: side === 'CHALLENGER' ? `[CR3] CHALLENGER'S UNSUPPORTED-L4 PREMISES\n\n${list}` : '',
    DR3: '',
  };
}
const shown = (c: CanonicalChecklist) => c.pressed_verses.map(v => `${v.id} ${v.verse} ${v.target_link} ${v.means}`);

for (const side of SIDES) {
  const p = side === 'DEFENDER' ? 'D' : 'C';

  test(`P298-1 ${side}: the second press of a verse has its own check, after the others`, () => {
    const first = [`V1 Matthew 1:20 ${p}1 the first meaning`, `V2 Matthew 1:25 ${p}2 the second meaning`, `V3 Matthew 1:16 ${p}3 the third meaning`];
    assert.deepEqual(shown(on(() => extractCanonicalChecklist(rounds(side)), 'false')), first);
    const c = on(() => extractCanonicalChecklist(rounds(side)));
    assert.deepEqual(shown(c), [...first, `V4 Matthew 1:20 ${p}3 the fourth meaning`]);
    assert.ok(c.pressed_verses.every(v => v.side === side));
    assert.equal(c.collisions.length, 3);
  });

  test(`P298-2 ${side}: a check put in by the judge moves no other check`, () => {
    on(() => {
      const c = extractCanonicalChecklist(rounds(side));
      const other = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
      // The judge puts in a second check of Matthew 1:25 as V2; the rest move up by one.
      const sheet = {
        links: [],
        collisions: [],
        answer_checks: [
          { id: 'V1', side, verse: 'Matthew 1:20', grade: 'MEETS', quoted_answer: 'a' },
          { id: 'V2', side, verse: 'Matthew 1:25', grade: 'MEETS', quoted_answer: 'b' },
          { id: 'V3', side: other, verse: 'Matthew 1:25', grade: 'MISSES', quoted_answer: 'put in' },
          { id: 'V4', side, verse: 'Matthew 1:16', grade: 'MISSES', quoted_answer: 'c' },
          { id: 'V5', side, verse: 'Matthew 1:20', grade: 'MEETS', quoted_answer: 'd' },
        ],
      };
      const read = parseJudgeLedgerJson(JSON.stringify(sheet), c)!;
      assert.deepEqual(
        read.answer_checks.map(a => `${a.id} ${a.verse} ${a.grade} ${a.quoted_answer}`),
        ['V1 Matthew 1:20 MEETS a', 'V2 Matthew 1:25 MEETS b', 'V3 Matthew 1:16 MISSES c', 'V4 Matthew 1:20 MEETS d'],
      );
    });
  });

  test(`P298-3 ${side}: a sheet in order, a check without a verse and a verse outside the list stay as they are`, () => {
    on(() => {
      const c = extractCanonicalChecklist(rounds(side));
      const answer_checks = [
        { id: 'V1', verse: 'Matthew 1:20', grade: 'MEETS' },
        { id: 'V2', grade: 'MEETS' },
        { id: 'V3', verse: 'Luke 1:35', grade: 'MISSES' },
        { id: 'V4', verse: 'Matthew 1:20', grade: 'MISSES' },
      ];
      const read = parseJudgeLedgerJson(JSON.stringify({ links: [], collisions: [], answer_checks }), c)!;
      assert.deepEqual(read.answer_checks.map(a => `${a.id} ${a.grade}`), ['V1 MEETS', 'V2 MEETS', 'V3 MISSES', 'V4 MISSES']);
    });
  });

  test(`P298-4 ${side}: with a NULL keystone the check of the other link stays, once`, () => {
    const c = on(() => extractCanonicalChecklist(rounds(side)));
    const left = checklistWithNullKeystones(c, [{ side, ids: [`${p}3`] }]);
    assert.deepEqual(left.pressed_verses.map(v => `${v.verse} ${v.target_link}`), [`Matthew 1:20 ${p}1`, `Matthew 1:25 ${p}2`]);
  });
}

/** Matthew 1:20 is pressed on both sides: V1 on the Defender's link 1, V2 on the Challenger's link 1. */
const bothSides = {
  defender_links: [],
  challenger_links: [],
  collisions: [],
  pressed_verses: [
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', means: 'a', target_link: 'D1' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Matthew 1:20', means: 'b', target_link: 'C1' },
    { id: 'V3', side: 'DEFENDER', verse: 'Luke 1:34', means: 'c', target_link: 'D2' },
  ],
} as unknown as CanonicalChecklist;
const readBoth = (rows: Array<[string, string | undefined, string, string, string]>) =>
  on(() =>
    parseJudgeLedgerJson(
      JSON.stringify({
        links: [],
        collisions: [],
        answer_checks: rows.map(([id, side, verse, grade, quoted_answer]) => ({ id, ...(side ? { side } : {}), verse, grade, quoted_answer })),
      }),
      bothSides,
    )!.answer_checks.map(a => `${a.id} ${a.side} ${a.grade} ${a.quoted_answer}`),
  );

for (const [grades, d, c] of [['the Defender misses', 'MISSES', 'MEETS'], ['the Challenger misses', 'MEETS', 'MISSES']] as const) {
  test(`P298-5 ${grades}: a check put in first moves no grade to the other side`, () => {
    assert.deepEqual(
      readBoth([
        ['V1', 'DEFENDER', 'Mark 1:1', 'MEETS', 'put in'],
        ['V2', 'DEFENDER', 'Matthew 1:20', d, 'd'],
        ['V3', 'CHALLENGER', 'Matthew 1:20', c, 'c'],
        ['V4', 'DEFENDER', 'Luke 1:34', 'MEETS', 'l'],
      ]),
      [`V1 DEFENDER ${d} d`, `V2 CHALLENGER ${c} c`, 'V3 DEFENDER MEETS l'],
    );
  });
}

for (const side of SIDES) {
  const other = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  test(`P298-6 ${side}: a second check of one side never takes the place of the other side`, () => {
    const own = side === 'DEFENDER' ? 'V1' : 'V2';
    const theirs = side === 'DEFENDER' ? 'V2' : 'V1';
    assert.deepEqual(
      readBoth([
        [own, side, 'Matthew 1:20', 'MEETS', 'first'],
        ['V3', side, 'Matthew 1:20', 'MISSES', 'put in'],
        ['V4', other, 'Matthew 1:20', 'MEETS', 'theirs'],
        ['V5', 'DEFENDER', 'Luke 1:34', 'MEETS', 'l'],
      ]),
      [`${own} ${side} MEETS first`, `${theirs} ${other} MEETS theirs`, 'V3 DEFENDER MEETS l'],
    );
  });

  test(`P298-7 ${side}: a slip in the side alone loses no check, and a check without a side crosses to neither`, () => {
    assert.deepEqual(readBoth([['V3', 'CHALLENGER', 'Luke 1:34', 'MISSES', 'slip']]), ['V3 DEFENDER MISSES slip']);
    assert.deepEqual(readBoth([['V3', undefined, 'Matthew 1:20', 'MISSES', 'whose']]), []);
  });
}
