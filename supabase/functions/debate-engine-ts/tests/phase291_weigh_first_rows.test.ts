/** WEIGH FIRST, the rows of the newest answers (Wall 20679 B, 20684 B, 20686 C). */
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { laidByRound, parseWeighed, rowsLaidBlock, weighedLacks, namedRows, weighFirstLines, weighFirstRowsDefects, weighFirstRowsEnabled, withWeighedForm } from '../core/weigh_first_rows.ts';
import { DEFENDER_WEIGH_FIRST as WEIGH_FIRST_RULE } from '../core/weigh_first_defender.ts';
import { isWeighFirstFormDefect, parseJudgeLedgerJson, stampUnresolvedWeighFirstLacks } from '../core/verdict_ledger.ts';
import { buildPhase2JudgeCall2UserPrompt } from '../prompts/panel_prompts.ts';

const env = process.env as Record<string, string | undefined>;
const NAMES = ['WEIGH_FIRST_ROWS_DEFENDER_ENABLED', 'WEIGH_FIRST_ROWS_CHALLENGER_ENABLED', 'JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED'];
const kept = NAMES.map(n => env[n]);
beforeEach(() => { env.WEIGH_FIRST_ROWS_DEFENDER_ENABLED = env.WEIGH_FIRST_ROWS_CHALLENGER_ENABLED = 'true'; delete env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED; });
after(() => NAMES.forEach((n, i) => { if (kept[i] === undefined) delete env[n]; else env[n] = kept[i]; }));

const answer = (verse: string, row: string, words: string) => `## ANSWER: ${verse}\n[L1] ${verse} "pressed words"\n[L3] ${row} "${words}"\n[L4] so it stands.\n`;
const rounds: any = {
  CR3: answer('Matthew 1:18', 'Luke 1:27', 'to a virgin espoused'),
  CR4: answer('Matthew 1:18', 'Matthew 1:24', 'took unto him his wife'),
  DR3: answer('Matthew 1:18', 'Luke 1:34', 'seeing I know not a man'),
};
const kjv = new Map([['matthew 1:24', 'and took unto him his wife:'], ['luke 1:34', 'How shall this be, seeing I know not a man?'], ['luke 1:27', 'To a virgin espoused to a man']]);
const checklist: any = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', verses: ['Matthew 1:18'] }] };
const entry = (side: string, round: string, row: string, words: string) => ({ side, pressed_verse: 'Matthew 1:18', round, row, words });
const whole = [entry('DEFENDER', 'CR4', 'Matthew 1:24', 'took unto him his wife'), entry('CHALLENGER', '[DR3]', 'Luke 1:34', 'seeing I know not a man')];
const col = (weighed: any, reason = 'Matthew 1:18 with Matthew 1:24.', more: any = {}): any => ({ id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'STANDS', reason, weighed: parseWeighed(weighed), ...more });

test('P291-1 the newest answer of each side is read by round, and the page prints its rows with their words', () => {
  assert.deepEqual(laidByRound(rounds, 'DEFENDER', 'Matthew 1:18').map(x => [x.round, x.rows]), [['CR4', ['Matthew 1:24']], ['CR3', ['Luke 1:27']]]);
  const block = rowsLaidBlock(rounds, checklist, kjv);
  assert.match(block, /^ROWS LAID AT Matthew 1:18, NEWEST ANSWER, DEFENDER: \[CR4\]\n- Matthew 1:24: "and took unto him his wife:"$/m);
  assert.match(block, /^ROWS LAID AT Matthew 1:18, NEWEST ANSWER, CHALLENGER: \[DR3\]\n- Luke 1:34: /m);
  assert.doesNotMatch(block, /Luke 1:27/, 'a row of an earlier answer is not printed as the newest');
});

test('P291-2 a whole entry for each side lacks nothing, and an earlier row may be entered with its own round', () => {
  assert.deepEqual(weighedLacks(col(whole), rounds, checklist, kjv), []);
  assert.deepEqual(weighedLacks(col([...whole, entry('DEFENDER', 'CR3', 'Luke 1:27', 'to a virgin espoused')], 'Matthew 1:18 with Luke 1:27.'), rounds, checklist, kjv), []);
});

test('P291-3 each lack is named, the same for either side', () => {
  assert.match(weighedLacks(col([whole[0]]), rounds, checklist, kjv).join(), /no entry.*CHALLENGER at Matthew 1:18/);
  assert.match(weighedLacks(col([whole[1]], 'Matthew 1:18.'), rounds, checklist, kjv).join(), /no entry.*DEFENDER at Matthew 1:18/);
  assert.match(weighedLacks(col(whole, 'Matthew 1:18 with Genesis 21:2.'), rounds, checklist, kjv).join(), /`reason` names Genesis 21:2/);
  assert.match(weighedLacks(col(whole, 'Matthew 1:18.', { why_not_fit: 'John 3:6 speaks' }), rounds, checklist, kjv).join(), /`why_not_fit` names John 3:6/);
  assert.equal(weighedLacks(col([entry('DEFENDER', 'CR4', 'Matthew 1:24', 'words not in the row'), whole[1]], 'x'), rounds, checklist, kjv).length, 1, 'words that are not in the row are no entry');
  assert.equal(weighedLacks(col([entry('DEFENDER', 'CR4', 'Luke 1:27', 'to a virgin espoused'), whole[1]], 'x'), rounds, checklist, kjv).length, 1, 'an earlier row under the newest tag is no entry');
});

test('P291-4 a verse at which no side laid rows asks for nothing', () => {
  assert.deepEqual(weighedLacks(col([], 'Matthew 1:18.'), {}, checklist, kjv), []);
});

test('P291-5 the lack goes back once as a form fault and is stamped, and the grade stays', () => {
  const c = col([]);
  const d = weighFirstRowsDefects(c, rounds, checklist, kjv);
  assert.equal(d.length, 1);
  assert.ok(isWeighFirstFormDefect(d[0]));
  const ledger: any = { links: [], answer_checks: [], collisions: [c] };
  stampUnresolvedWeighFirstLacks(ledger, d);
  assert.deepEqual(c.weigh_first_lacks, ['ROWS NOT WEIGHED']);
  assert.equal(c.grade, 'STANDS');
});

test('P291-6 the rule stands on the judge page, the rows above it, and the form asks for `weighed` before the layers', () => {
  const page = buildPhase2JudgeCall2UserPrompt([], { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true, judgesLayersRuleEnabled: true, rowsLaid: rowsLaidBlock(rounds, checklist, kjv) } as any);
  assert.ok(page.includes(WEIGH_FIRST_RULE));
  assert.ok(page.indexOf('ROWS LAID AT Matthew 1:18, NEWEST ANSWER, DEFENDER:') < page.indexOf(WEIGH_FIRST_RULE));
  const form = page.slice(page.lastIndexOf('"collisions":['));
  assert.ok(form.indexOf('"weighed"') > 0 && form.indexOf('"weighed"') < form.indexOf('"layers"'));
  assert.equal(form.split('"weighed"').length, form.split('"verse":"Book Ch:V"').length);
});

test('P291-7 the reply is read, and with the setting off nothing is read, printed or asked', () => {
  const raw = JSON.stringify({ links: [], answer_checks: [], collisions: [{ id: 'P1', verse: 'Matthew 1:18', grade: 'STANDS', weighed: whole }] });
  assert.equal(parseJudgeLedgerJson(raw, checklist)!.collisions[0].weighed!.length, 2);
  env.WEIGH_FIRST_ROWS_DEFENDER_ENABLED = env.WEIGH_FIRST_ROWS_CHALLENGER_ENABLED = 'false';
  assert.equal(parseJudgeLedgerJson(raw, checklist)!.collisions[0].weighed, undefined);
  assert.equal(rowsLaidBlock(rounds, checklist, kjv), '');
  assert.deepEqual(weighFirstRowsDefects(col([]), rounds, checklist, kjv), []);
  assert.equal(withWeighedForm('x'), 'x');
});

test('P291-8 it never runs beside the older setting', () => {
  env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = 'true';
  assert.throws(() => weighFirstRowsEnabled(), /only one of them/);
});

test('P291-9 the verses that a sentence names are read as written: a list, a run, and the number of the next book', () => {
  const said = (s: string) => namedRows(s).map(r => r.said);
  assert.deepEqual(said('answered through Luke 1:13, 1:36 and Genesis 21:1-2'), ['Luke 1:13', 'Luke 1:36', 'Genesis 21:1-2']);
  assert.deepEqual(said('Hebrews 7:5 and 1 Kings 8:19; Acts 2:30 and 1 Samuel 2:20'), ['Hebrews 7:5', '1 Kings 8:19', 'Acts 2:30', '1 Samuel 2:20']);
  assert.deepEqual(said('Matthew 1:18, 1:24-25; Luke 1:13,36'), ['Matthew 1:18', 'Matthew 1:24-25', 'Luke 1:13', 'Luke 1:36']);
  assert.deepEqual(weighedLacks(col(whole, 'Matthew 1:18, 1:24-25 with Luke 1:34 and 1 Kings.'), rounds, checklist, kjv), [], 'a run that holds a weighed verse is named once, and is weighed');
});

test('P291-10 each seat by itself: the other seat\'s links are not asked, and its words do not stand on the page', () => {
  const on = (d: string, c: string) => { env.WEIGH_FIRST_ROWS_DEFENDER_ENABLED = d; env.WEIGH_FIRST_ROWS_CHALLENGER_ENABLED = c; };
  const cl = { ...checklist, collisions: [...checklist.collisions, { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'C1', verse: 'Matthew 1:18', verses: ['Matthew 1:18'] }] };
  const other = { ...col([]), id: 'P2', def_link: null, chal_link: 'C1' };
  on('true', 'false');
  assert.equal(weighFirstLines('').length, 1);
  assert.match(weighFirstLines('')[0], /^WEIGH FIRST, ON A DEFENDER LINK:/);
  assert.equal(weighFirstRowsDefects(col([]), rounds, cl, kjv).length, 1);
  assert.equal(weighFirstRowsDefects(other, rounds, cl, kjv).length, 0);
  on('false', 'true');
  assert.match(weighFirstLines('')[0], /^WEIGH FIRST, ON A CHALLENGER LINK:/);
  assert.equal(weighFirstRowsDefects(col([]), rounds, cl, kjv).length, 0);
  assert.equal(weighFirstRowsDefects(other, rounds, cl, kjv).length, 1);
  on('true', 'true');
  const [d, c] = weighFirstLines('');
  // The least, not the most (W3, Wall 21462): straight after the sentence on the rows a reason may name.
  const least = ' One entry for each side and pressed verse is the least, not the most. `layers` are not limited by `weighed`.';
  const after = 'name no row that is not in `weighed`.';
  assert.equal(d.split(after + least).length, 2);
  assert.equal(c.split(after + least).length, 2);
  assert.equal(d.replaceAll('DEFENDER LINK', 'X').replaceAll('Defender', 'Y'), c.replaceAll('CHALLENGER LINK', 'X').replaceAll('Challenger', 'Y'), 'both seats bear the same');
});

test('P291-11 on a break the rows of its own `layers` may be named, and no other; on another grade they may not', () => {
  const layers = { l1: 'Matthew 1:18 "x"', l2: 'NOT LAID', l3: 'Genesis 4:1 "Adam knew Eve his wife"', l4: 'x' };
  const say = (grade: string, why: string) => weighedLacks(col(whole, 'Matthew 1:18.', { grade, layers, why_not_fit: why }), rounds, checklist, kjv);
  assert.deepEqual(say('DEFENDER_LINK_BROKEN', 'Genesis 4:1 [CR2] "knew"'), []);
  assert.match(say('DEFENDER_LINK_BROKEN', 'Genesis 21:2 [CR2] "bare"').join(), /names Genesis 21:2/);
  assert.match(say('STANDS', 'Genesis 4:1 [CR2] "knew"').join(), /names Genesis 4:1/);
});
