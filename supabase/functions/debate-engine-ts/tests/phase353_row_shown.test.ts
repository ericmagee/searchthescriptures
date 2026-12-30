/** The checks of the first page take what that page asks for, and the return of a grade says that chapter and verse are missing: each seat by its own file (Walls 21836, 21837). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_GROUND_QUOTED } from '../core/circular_ground.ts';
import { footingLinkReturns, footingsNotShownNow } from '../core/footing_link_page.ts';
import { challengerNoAddressLine } from '../core/row_shown_challenger.ts';
import { defenderNoAddressLine } from '../core/row_shown_defender.ts';
import { parseStatementArray, validateJudgeStatement } from '../core/verdict_ledger.ts';

type Any = any;
const set = (d: string, c: string): void => void Object.assign(process.env, {
  CIRCULAR_GROUND_QUOTED_ENABLED: 'true', GIVEN_FACT_DEFENDER_ENABLED: 'true', GIVEN_FACT_CHALLENGER_ENABLED: 'true', FOOTING_LINK_DEFENDER_ENABLED: 'true', FOOTING_LINK_CHALLENGER_ENABLED: 'true',
  UNFOOTED_GROUND_DEFENDER_ENABLED: 'true', UNFOOTED_GROUND_CHALLENGER_ENABLED: 'true', INFERRED_ACT_DEFENDER_ENABLED: 'true', INFERRED_ACT_CHALLENGER_ENABLED: 'true',
  ROW_SHOWN_DEFENDER_ENABLED: d, ROW_SHOWN_CHALLENGER_ENABLED: c,
});
const SEATS = [
  { side: 'DEFENDER', id: 'D2', other: 'CHALLENGER', otherId: 'C2', d: 'true', c: '', line: defenderNoAddressLine },
  { side: 'CHALLENGER', id: 'C2', other: 'DEFENDER', otherId: 'D2', d: '', c: 'true', line: challengerNoAddressLine },
] as const;
const VERSES: Record<string, string> = {
  '1 samuel 25:42': 'And she went after the messengers of David, and became his wife. [after her: Heb. at her feet]',
  '1 samuel 25:3': 'The man [was] churlish; and he [was] of the house of Caleb.',
};
const ROW = `[L1] 1 Samuel 25:42: "${VERSES['1 samuel 25:42']}"\n[L3] 1 Samuel 25:3: "${VERSES['1 samuel 25:3']}"`;
const checklist: Any = { defender_links: [{ id: 'D2', side: 'DEFENDER', num: 2, claim: 'x' }], challenger_links: [{ id: 'C2', side: 'CHALLENGER', num: 2, claim: 'x' }], pressed_verses: [], collisions: [] };
const facts = { charges: [], bad_testimony: [], not_stated: [17, 18], keystone_charges: [], lines_by_num: { 17: 'that the origin in the Spirit displaces a father of the flesh', 18: "that Abigail's flesh carries the seed of Caleb" }, quoted_lines_by_num: {} };
const read = (side: string, id: string, unfooted_ground: string, passed_over: string | null = null, fault = 'UNFOOTED', kjv?: Any, rounds: Any = { CR1: ROW }): Any => {
  const p: Any = parseStatementArray([{ side, point: 'WEAKEST', id, fault, unfooted_ground, passed_over, round: side === 'DEFENDER' ? 'CR3' : 'DR3', line: 'the line of the debater', layers: {}, same_test: { line: 'x', weakens: 'NO', why: 'x' } }] as Any)![0];
  const codes = validateJudgeStatement([p], rounds, kjv, { phase2S1Enabled: true, checklist, listedPageItemsBySide: { DEFENDER: facts, CHALLENGER: facts } } as Any).defects.map(d => d.code);
  return { ground: codes.includes('UNFOOTED_GROUND_NOT_SHOWN'), passed: codes.includes('PASSED_OVER_REQUIRED'), mark: p.ground_check };
};
const ground = (assumes: string, rows: string): string => `STEP: David is of that house by her -- ASSUMES: ${assumes} -- ROWS GIVE: ${rows}`;
const HER = 'Abigail was by birth of the house of Caleb';
const QUOTED = '"she went after the messengers of David, and became his wife"; "he [was] of the house of Caleb."';

for (const s of SEATS) {
  test(`RS-1 a ${s.side} point shows its rows by their own words; words that the record does not hold are asked for`, () => {
    set('', '');
    assert.deepEqual([read(s.side, s.id, ground(HER, QUOTED)).ground, read(s.side, s.id, ground(HER, QUOTED)).mark], [true, NO_GROUND_QUOTED]);
    set(s.d, s.c);
    for (const rows of [QUOTED, '\u201CAnd she went after the messengers of David\u201D', '1 Samuel 25:42 "became his wife"']) assert.deepEqual([read(s.side, s.id, ground(HER, rows)).ground, read(s.side, s.id, ground(HER, rows)).mark], [false, undefined], rows);
    for (const rows of ['no row', 'she went after the messengers of David', '"his wife"', '"she was a daughter of the house of Caleb"', '""']) assert.deepEqual([read(s.side, s.id, ground(HER, rows)).ground, read(s.side, s.id, ground(HER, rows)).mark], [true, NO_GROUND_QUOTED], rows);
    // The words of a debater that stand in no verse are no row, also in quotation marks; a verse named and not quoted is read in the book.
    const own = `${ROW}\nThe line reads "She came of the house of Nabal by birth", and so she did.`, named = '1 Samuel 25:42 and 1 Samuel 25:3 stand.';
    const book = (ref: string, q: string): string => (VERSES[ref.toLowerCase()]?.replace(/[[\]]/g, '').includes(q.replace(/[[\]"]/g, '')) ? 'OK' : 'MISMATCH');
    for (const [rows, CR1, kjv, asked] of [['"She came of the house of Nabal by birth"', own, book, true], ['"She came of the house of Nabal by birth"', own, undefined, true], [QUOTED, named, book, false], [QUOTED, named, undefined, true]] as const)
      assert.equal(read(s.side, s.id, ground(HER, rows), null, 'UNFOOTED', kjv, { CR1 }).ground, asked, `${rows} ${CR1}`);
    assert.equal(read(s.side, s.id, ground('David knew her before the taking', QUOTED)).ground, true, 'an inferred act is asked for as before');
    assert.equal(read(s.other, s.otherId, ground(HER, QUOTED)).ground, true, 'the other seat is not read by it');
  });

  test(`RS-2 a ${s.side} point whose ASSUMES is a listed fact is that line; one that takes another fact names the numbers`, () => {
    const own = ground("Abigail's flesh carried the seed of Caleb", QUOTED);
    set('', '');
    assert.equal(read(s.side, s.id, own).passed, true);
    set(s.d, s.c);
    assert.equal(read(s.side, s.id, own).passed, false);
    for (const other of [
      HER,
      "Abigail was by birth of Hebron, besides that Abigail's flesh carries the seed of Caleb",
      "Abigail's flesh carries the seed of Caleb, and Nabal was her brother",
      "that no one says Abigail's flesh carries the seed of Caleb",
      "Abigail's flesh carries not the seed of Caleb",
      "Caleb's flesh carries the seed of Abigail",
      'none',
    ]) assert.equal(read(s.side, s.id, ground(other, QUOTED)).passed, true, other);
    assert.equal(read(s.side, s.id, ground("Abigail's flesh carried the seed of Caleb", 'no row')).passed, true, 'only a point whose ground is shown');
    assert.equal(read(s.side, s.id, own, null, 'NONE').passed, true, 'only a point on UNFOOTED');
    assert.equal(read(s.side, s.id, ground(HER, QUOTED), '17 rests on two rows; 18 speaks of the seed and presses less.').passed, false, 'the numbers with a reason stand as before');
    assert.equal(read(s.other, s.otherId, own).passed, true, 'the other seat is not read by it');
  });

  test(`RS-3 a ${s.side} grade without chapter and verse fails no link as before, and its return says what is missing`, () => {
    const link = (side: string, id: string, reason: string): Any => ({ id, side, status: 'UNFOOTED_L4', reason, layers: {} });
    const bare = ground(HER, QUOTED);
    set('', '');
    const before = footingLinkReturns([link(s.side, s.id, bare)])[0].line;
    const others = [bare.replace(HER, ''), 'STEP: x -- ROWS GIVE: y -- ASSUMES: z', 'plain words', 'SHOWN: [L1], [L3]; NOT SHOWN: [L2].'].map(r => footingLinkReturns([link(s.side, s.id, r)]));
    set(s.d, s.c);
    assert.deepEqual(footingLinkReturns([link(s.side, s.id, bare)]), [{ id: s.id, line: s.line(s.id) }]);
    assert.ok(before !== s.line(s.id) && s.line(s.id).includes('with chapter and verse'));
    assert.equal(footingsNotShownNow([link(s.side, s.id, bare)]).length, 1, 'the check of a grade stays as it is');
    assert.equal(footingLinkReturns([link(s.side, s.id, ground(HER, '1 Samuel 25:42 "became his wife"'))]).length, 0);
    assert.deepEqual([bare.replace(HER, ''), 'STEP: x -- ROWS GIVE: y -- ASSUMES: z', 'plain words', 'SHOWN: [L1], [L3]; NOT SHOWN: [L2].'].map(r => footingLinkReturns([link(s.side, s.id, r)])), others);
    assert.equal(footingLinkReturns([link(s.other, s.otherId, bare)])[0].line, before.replace(`LINK ${s.id} of the ${s.side === 'DEFENDER' ? 'Defender' : 'Challenger'}`, `LINK ${s.otherId} of the ${s.side === 'DEFENDER' ? 'Challenger' : 'Defender'}`));
  });
}
