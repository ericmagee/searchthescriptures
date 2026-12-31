/**
 * WHY A LINK COUNTS AS FAILED, ON THE PRINTED SHEET (BUG-TS93-6, Walls 22237 D, 22238). Each case is run for each seat,
 * and nothing of one seat's setting is read for the other.
 */
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { deriveSeatOutcome, renderLedgerMarkdown } from '../core/verdict_ledger.ts';
import { olderMarkAfter } from '../core/failed_link_shown.ts';
import { inspectJudgeInternalConsistency } from '../core/factual_appeal.ts';
import { resolveSeatFinalVoteSide } from '../core/exit_interview.ts';

type Any = any;
const env = process.env as Record<string, string | undefined>;
const NAMES = ['FAILED_LINK_SHOWN_DEFENDER_ENABLED', 'FAILED_LINK_SHOWN_CHALLENGER_ENABLED', 'OLDER_RESULT_STATEMENT_MARKED_ENABLED', 'DECISION_STATEMENTS_ENABLED'];
const kept = NAMES.map(n => env[n]);
beforeEach(() => NAMES.forEach(n => { env[n] = 'true'; }));
after(() => NAMES.forEach((n, i) => { if (kept[i] === undefined) delete env[n]; else env[n] = kept[i]; }));

const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const LAYERS = { l1: 'Genesis 1:1 "In the beginning"', l2: 'x', l3: 'y', l4: 'z' };
const VERSES = ['Hebrews 7:10', 'Acts 2:30', '2 Samuel 7:12'];
const SENTENCE = 'The keystone stands on the rows it lays.';
/** Three links a side, the third the keystone; V1 and V2 press link 1 and 2, V3 and V4 the keystone. */
function sheet(side: Side, over: { missed?: string[]; broken?: number[]; status?: Record<string, string> } = {}): Any {
  return {
    result_statement: SENTENCE,
    links: SIDES.flatMap(s => [1, 2, 3].map(n => ({ id: `${s[0]}${n}`, side: s, status: over.status?.[`${s[0]}${n}`] || 'STANDS', is_keystone: n === 3, layers: LAYERS }))),
    collisions: SIDES.flatMap(s => [1, 2, 3].map(n => ({ id: `P${s[0]}${n}`, target_side: s, verse: VERSES[n - 1], def_link: s === 'DEFENDER' ? `D${n}` : null, chal_link: s === 'CHALLENGER' ? `C${n}` : null, grade: s === side && over.broken?.includes(n) ? `${s}_LINK_BROKEN` : 'STANDS', layers: LAYERS }))),
    answer_checks: PRESSES(side).map(p => ({ id: p.id, side, verse: p.verse, grade: over.missed?.includes(p.id) ? 'MISSES' : 'MEETS', layers: LAYERS })),
    concede_answers: [],
  };
}
const PRESSES = (side: Side): Any[] => [['V1', VERSES[0], 1], ['V2', VERSES[1], 2], ['V3', VERSES[2], 3], ['V4', 'Romans 1:3', 3]].map(([id, verse, n]) => ({ id, side, verse, link: `${side[0]}${n}` }));
const derive = (s: Any, side: Side, more: Any = {}): Any => deriveSeatOutcome(s, { [side === 'DEFENDER' ? 'defender_presses_on_links' : 'challenger_presses_on_links']: PRESSES(side), ...more });
const print = (s: Any, side: Side, more: Any = {}): string => renderLedgerMarkdown('sol', s, derive(s, side, more));
const linkLine = (text: string, side: Side, id: string): string => text.split('\n').find(l => l.startsWith(`- ${side} ${id}`))!;
const setting = (side: Side): string => `FAILED_LINK_SHOWN_${side}_ENABLED`;
const plainOf = (text: string): string => text.replace(/ \[(?:BROKEN|PRESS NOT ANSWERED) AT [^\]]+: IT COUNTS AS FAILED\]/g, '').replace(/^BY THE COUNT: .*\n/m, '');

for (const side of SIDES) {
  const K = `${side[0]}3`;
  test(`FLS-1 ${side}: a press that is not answered is named beside the grade and before the judge's sentence`, () => {
    const text = print(sheet(side, { missed: ['V3', 'V4'] }), side);
    assert.ok(linkLine(text, side, K).startsWith(`- ${side} ${K} (KEYSTONE): STANDS [PRESS NOT ANSWERED AT 2 Samuel 7:12, Romans 1:3: IT COUNTS AS FAILED]`));
    assert.ok(text.includes(`THE JUDGE'S STATEMENT OF THE RESULT\nBY THE COUNT: ${side} ${K} (KEYSTONE) FAILED, PRESS NOT ANSWERED AT 2 Samuel 7:12, Romans 1:3.\n${SENTENCE}\n`));
    assert.equal(text.split('IT COUNTS AS FAILED').length, 2, 'no other link is marked');
  });

  test(`FLS-2 ${side}: a link that fails by two grounds shows both`, () => {
    const s = sheet(side, { missed: ['V3'], broken: [3] });
    const text = print(s, side);
    assert.ok(linkLine(text, side, K).includes(`STANDS [BROKEN AT P${side[0]}3: IT COUNTS AS FAILED] [PRESS NOT ANSWERED AT 2 Samuel 7:12: IT COUNTS AS FAILED]`));
    assert.ok(text.includes(`${side} ${K} (KEYSTONE) FAILED, BROKEN AT P${side[0]}3 AND PRESS NOT ANSWERED AT 2 Samuel 7:12.`));
    const entered = { entered_conceded_links: [{ side, id: K, source: 'CIRCULAR_COUNT' }] };
    const both = print(sheet(side, { missed: ['V3'] }), side, entered);
    assert.ok(linkLine(both, side, K).includes('STANDS [ENTERED CONCEDED: IT COUNTS AS CONCEDED] [PRESS NOT ANSWERED AT 2 Samuel 7:12: IT COUNTS AS FAILED]'));
    assert.ok(both.includes(`${side} ${K} (KEYSTONE) FAILED, ENTERED CONCEDED AND PRESS NOT ANSWERED AT 2 Samuel 7:12.`));
  });

  test(`FLS-3 ${side}: a link whose own grade fails it gets no line before the sentence, and its missed press is still marked`, () => {
    const text = print(sheet(side, { missed: ['V1'], status: { [`${side[0]}1`]: 'UNFOOTED_L4' } }), side);
    assert.ok(linkLine(text, side, `${side[0]}1`).includes('UNFOOTED_L4 [PRESS NOT ANSWERED AT Hebrews 7:10: IT COUNTS AS FAILED]'));
    assert.ok(!text.includes('BY THE COUNT'));
  });

  test(`FLS-4 ${side}: no failed link, no word more; no sentence of the judge, no line before it`, () => {
    const clean = sheet(side);
    const on = print(clean, side);
    env[setting(side)] = 'false';
    assert.equal(on, print(clean, side));
    env[setting(side)] = 'true';
    const { result_statement: _r, ...noSentence } = sheet(side, { missed: ['V3'] });
    assert.ok(!print(noSentence, side).includes('BY THE COUNT'));
  });

  test(`FLS-5 ${side}: grades, count, result and the judge's words stay letter for letter, and the readers of the sheet read the same`, () => {
    for (const over of [{ missed: ['V3', 'V4'] }, { missed: ['V1'], broken: [1, 2] }, { missed: ['V2'] }]) {
      const s = sheet(side, over);
      const before = JSON.stringify(s);
      const [text, now] = [print(s, side), derive(s, side)];
      env[setting(side)] = 'false';
      const [was, then] = [print(s, side), derive(s, side)];
      env[setting(side)] = 'true';
      assert.equal(JSON.stringify(s), before);
      assert.notEqual(text, was);
      assert.equal(plainOf(text), was);
      for (const k of ['def_links_summary', 'chal_links_summary']) delete now[k].failed_by;
      assert.deepEqual(now, then);
      assert.deepEqual(inspectJudgeInternalConsistency(text), inspectJudgeInternalConsistency(was));
      assert.equal(resolveSeatFinalVoteSide({ raw_text: text } as Any), resolveSeatFinalVoteSide({ raw_text: was } as Any));
    }
  });

  test(`FLS-6 ${side}: the other seat's setting does nothing for it`, () => {
    env[setting(side)] = 'false';
    const text = print(sheet(side, { missed: ['V3'], broken: [1] }), side);
    assert.ok(!text.includes('IT COUNTS AS FAILED') && !text.includes('BY THE COUNT'));
  });
}

test('FLS-7 the sentence of Reconsideration is marked older only once a later one stands on the sheet', () => {
  assert.deepEqual(olderMarkAfter('a b', 'c d', 'c d'), { recon_result_statement_older: true });
  assert.deepEqual(olderMarkAfter('a b', 'c d', 'a b'), {}, 'the later one was not taken');
  assert.deepEqual(olderMarkAfter('a b', undefined, 'a b'), {}, 'no later one was given');
  assert.deepEqual(olderMarkAfter('a b', 'a b', 'a b'), {}, 'the same words');
  assert.deepEqual(olderMarkAfter(undefined, 'c d', 'c d'), {}, 'nothing to mark');
  env.OLDER_RESULT_STATEMENT_MARKED_ENABLED = 'false';
  assert.deepEqual(olderMarkAfter('a b', 'c d', 'c d'), {});
});
