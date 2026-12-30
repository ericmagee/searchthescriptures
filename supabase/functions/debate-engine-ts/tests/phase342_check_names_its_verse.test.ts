/**
 * AN ANSWER CHECK STANDS FOR THE VERSE IT NAMES (BUG-TS87-4, Wall 21505). A check returned under the id of a press, on a
 * verse that the press does not name, was taken for that press. Each case is asked for the answers of both sides.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase342_check_names_its_verse.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGER_CHECK_VERSE_SWITCH } from '../core/check_verse_challenger.ts';
import { DEFENDER_CHECK_VERSE_SWITCH } from '../core/check_verse_defender.ts';
import {
  applyUnfinishedSheetReply,
  extractCanonicalChecklist,
  mergeLedgerPreservingEarlierValidGrades,
  parseJudgeLedgerJson,
  readSheetReplyItems,
  type LedgerSide,
  type UnfinishedSheetItem,
} from '../core/verdict_ledger.ts';

const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
const SWITCH = { DEFENDER: DEFENDER_CHECK_VERSE_SWITCH, CHALLENGER: CHALLENGER_CHECK_VERSE_SWITCH };
const within = <T>(on: readonly LedgerSide[], run: () => T): T => {
  const vars: Record<string, string> = { CHECKS_PER_PRESS_ENABLED: 'true', [SWITCH.DEFENDER]: String(on.includes('DEFENDER')), [SWITCH.CHALLENGER]: String(on.includes('CHALLENGER')) };
  const before = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    return run();
  } finally {
    for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};

const press = (ref: string, words: string) => `${ref} "${words}" -- MEANS: a meaning -- [L2] a word | [L3] Isaiah 28:10`;
/** `side` is pressed at Matthew 1:20 (V1), Matthew 1:25 (V2) and Matthew 1:18 (V3). */
function rounds(side: LedgerSide): Record<string, string> {
  const p = side === 'DEFENDER' ? '' : 'C';
  const list = [['Matthew 1:20', 'of the Holy Ghost'], ['Matthew 1:25', 'And knew her not'], ['Matthew 1:18', 'before they came together']]
    .map(([ref, words], i) => `${i + 1}. LINK ${p}${i + 1}: "line ${i + 1}"\nSTEP: a step -- ASSUMES: a thing -- ROWS GIVE: Matthew 1:18\nPRESSED WITH:\n${press(ref, words)}`)
    .join('\n\n');
  return {
    CR1: 'DECLARED CHAIN:\nD1: line 1\nD2: line 2\nD3: line 3',
    DR1: 'DECLARED CHAIN:\nC1: line 1\nC2: line 2\nC3: line 3',
    CR2: '',
    DR2: side === 'DEFENDER' ? `[DR2] UNSUPPORTED-L4 PREMISES\n\n${list}` : '',
    CR3: side === 'CHALLENGER' ? `[CR3] CHALLENGER'S UNSUPPORTED-L4 PREMISES\n\n${list}` : '',
    DR3: '',
  };
}
type Check = { id: string; verse?: string; grade: string; side?: string };
const json = (answer_checks: Check[]) => JSON.stringify({ links: [], collisions: [], answer_checks });

for (const side of SIDES) {
  const other = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const c = within([], () => extractCanonicalChecklist(rounds(side)));
  const asked: UnfinishedSheetItem[] = c.pressed_verses.map(v => ({ kind: 'answer_check', id: v.id, side: v.side, verse: v.verse }));
  const sheet = (given: Check[]) => parseJudgeLedgerJson(json(given), c, { noDefaultGradeOnInvalid: true })!;
  const grades = (l: { answer_checks: Array<{ id: string; grade: string }> }) => l.answer_checks.map(a => `${a.id} ${a.grade}`);
  const RIGHT: Check[] = [{ id: 'V1', verse: 'Matthew 1:20', grade: 'MEETS' }, { id: 'V2', verse: 'Matthew 1:25', grade: 'MISSES' }, { id: 'V3', verse: 'Matthew 1:18-19', grade: 'MEETS' }];
  const all = ['V1 MEETS', 'V2 MISSES', 'V3 MEETS'];
  const WRONG: Check[] = [{ id: 'V1', verse: 'Luke 1:35', grade: 'MISSES' }, ...RIGHT.slice(1)];

  test(`CV-0 ${side}: the three presses stand in the list`, () => {
    assert.deepEqual(c.pressed_verses.map(v => `${v.id} ${v.side} ${v.verse}`), [`V1 ${side} Matthew 1:20`, `V2 ${side} Matthew 1:25`, `V3 ${side} Matthew 1:18`]);
  });

  test(`CV-1 ${side}: WRONG, a verse that nobody pressed: the grade is not taken, and the press keeps no grade`, () => {
    assert.deepEqual(within([side], () => grades(sheet(WRONG))), ['V2 MISSES', 'V3 MEETS']);
    // Off, and with the setting of the other seat alone: as before.
    for (const on of [[], [other]] as LedgerSide[][]) assert.deepEqual(within(on, () => grades(sheet(WRONG))), ['V1 MISSES', 'V2 MISSES', 'V3 MEETS']);
  });

  test(`CV-2 ${side}: RIGHT, each verse under its id, a range that holds it, or no verse named: all taken`, () => {
    within([side], () => {
      assert.deepEqual(grades(sheet(RIGHT)), all);
      assert.deepEqual(grades(sheet(RIGHT.map(({ verse: _, ...x }) => x))), all);
    });
  });

  test(`CV-3 ${side}: an earlier MEETS at Matthew 1:20 is not turned by a returned check at Luke 1:35`, () => {
    const after = (on: LedgerSide[]) => within(on, () => grades(mergeLedgerPreservingEarlierValidGrades(sheet(RIGHT), sheet([WRONG[0]]))!));
    assert.deepEqual(after([side]), all);
    assert.deepEqual(after([]), ['V1 MISSES', 'V2 MISSES', 'V3 MEETS']);
  });

  test(`CV-4 ${side}: a reply asked for its missing items: the wrong verse leaves the item asked, the right one fills it`, () => {
    const ask = (on: LedgerSide[], given: Check[]) => within(on, () => {
      const r = applyUnfinishedSheetReply({ ledger: sheet([]), checklist: c, asked, rawReply: json(given) });
      return [grades(r.ledger), r.still_missing.filter(m => m.kind === 'answer_check').map(m => m.id)];
    });
    assert.deepEqual(ask([side], WRONG), [['V2 MISSES', 'V3 MEETS'], ['V1']]);
    assert.deepEqual(ask([side], RIGHT), [all, []]);
    assert.deepEqual(ask([], WRONG), [['V1 MISSES', 'V2 MISSES', 'V3 MEETS'], []]);
  });

  test(`CV-5 ${side}: a sheet given in parts: the same, and ids moved up by one go back to their verses`, () => {
    const part = (on: LedgerSide[], given: Check[]) => within(on, () => {
      const r = readSheetReplyItems(json(given), asked, c);
      return [Object.values(r.entries).map(e => `${e.id} ${e.grade}`), r.missing.map(m => m.id)];
    });
    assert.deepEqual(part([side], WRONG), [['V2 MISSES', 'V3 MEETS'], ['V1']]);
    assert.deepEqual(part([side], RIGHT), [all, []]);
    const moved: Check[] = [{ id: 'V1', verse: 'Luke 1:35', grade: 'MISSES' }, { id: 'V2', verse: 'Matthew 1:20', grade: 'MEETS' }, { id: 'V3', verse: 'Matthew 1:25', grade: 'MISSES' }, { id: 'V4', verse: 'Matthew 1:18', grade: 'MEETS' }];
    assert.deepEqual(part([side], moved), [all, []]);
    // An id that the list does not have, with no other id moved, answers nothing: as before.
    const unknown = [{ ...RIGHT[0], id: 'V01' }, ...RIGHT.slice(1)];
    for (const on of [[side], []] as LedgerSide[][]) assert.deepEqual(part(on, unknown), [['V2 MISSES', 'V3 MEETS'], ['V1']]);
    assert.deepEqual(part([], moved), [['V1 MISSES', 'V2 MEETS', 'V3 MISSES'], []]);
  });
}
