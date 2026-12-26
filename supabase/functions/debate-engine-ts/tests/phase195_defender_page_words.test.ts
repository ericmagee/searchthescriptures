/** The Oracle's new page words (Wall 19190, his yes of 16:51 CST 12-25): by string, in their seats and rounds, and on no other page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as P from '../prompts/intake_prompts.ts';
import { before10 } from './part10_fixture.ts';
import { extractVerseRefsFromTexts, verseListRefsOf } from '../orchestrator/stages_rounds.ts';

const md5 = (t: string): string => createHash('md5').update(t).digest('hex');
const PARTS: Array<[string, string, string[]]> = [
  // text, md5 of the text in the document, the pages that hold it
  [P.ORACLE_DEF_SEED_MEANS, 'b713882fb85aaed4cfc92a303441ca80', ['D3']],
  [P.ORACLE_DEF_SEED_PRESS, 'bac63f56f2c646e6b190226618a7f0a6', ['D2', 'D3']],
  [P.ORACLE_DEF_SEED_CLOSE, 'ce1346fdd57ccce577bddd98e48b77b0', ['D4']],
  [P.ORACLE_NO_MAN_BEGAT_HIM, '6d8ba89c166f5265b7b2ba6ec555e0e3', ['D2', 'D3', 'D4', 'C2', 'C3', 'C4']],
  [P.ORACLE_DEF_KEYSTONE_PREMISE, '353fecc16ae50eb2064b740a60771430', ['D3']],
];
const SYSTEM: Array<[string, string]> = [
  [P.ORACLE_DEF_JOINED_STEP, '81820c158d2e8aa22e215e4be2508843'],
  [P.ORACLE_DEF_OF_THE_HOLY_GHOST, 'c7214915e374f461fd7c61ad9dd6e7e6'],
  [P.ORACLE_DEF_HOW_SHALL_THIS_BE, 'f7493ab38899a07d07034ee38cbac3c6'],
];
/** Wall 19612 A, on the Defender's system page alone: the words of three older lines, and Part 9. */
const AGAIN = 'and, where the block before it stands under an ANSWER: head, with that head written again above it; where it does not, with no heading';
const before9 = (t: string): string => t.replaceAll(AGAIN, 'and with no heading');
const PART9 = [P.ORACLE_DEF_WITH_CHILD_BY, P.ORACLE_DEF_GODS_PART_TOLD, P.ORACLE_DEF_OF_WHOM_WAS_BORN, P.ORACLE_DEF_WHOSE_HOUSE, P.ORACLE_DEF_EIGHT_REPLIES].map(p => `\n\n${p}`).join('');
const ROUNDS = ['D1', 'D2', 'D3', 'D4', 'C1', 'C2', 'C3', 'C4'];
const page = (k: string, isOracle: boolean, father = true): string =>
  P.buildRoundUserPrompt({ roundKey: k, topic: 'Did Christ have a biological father?', rounds: {}, isOracle, isBioFatherTopic: father, dpos: 'd', cpos: 'c', extras: {} } as any);
const system = (d: string, c: string, father = true) =>
  P.buildInitSystemPrompts({ topic: 'T', defenderProfile: d, challengerProfile: c, guardsText: 'GUARDS', isBioFatherTopic: father } as any);
/** The md5 of each page at b3c428f80, before the parts: round, Oracle's seat, topic of the biological father. */
const BEFORE: Record<string, string> = {
  'D1|true|true': '1c084653adb40c02d51f4228b61f340f',
  'D1|true|false': '1c084653adb40c02d51f4228b61f340f',
  'D1|false|true': 'e7bf87dbfdff67734cecc5c463dec887',
  'D1|false|false': 'e7bf87dbfdff67734cecc5c463dec887',
  'D2|true|true': '81e38de9240a1158452f1c2ab0464172',
  'D2|true|false': '81e38de9240a1158452f1c2ab0464172',
  'D2|false|true': '0f75c59ccea198a4321d425c84146b41',
  'D2|false|false': '0f75c59ccea198a4321d425c84146b41',
  'D3|true|true': '2e3fc9ef11cebd3fc8654c47f8d8338b',
  'D3|true|false': '2e3fc9ef11cebd3fc8654c47f8d8338b',
  'D3|false|true': 'c75a093dce975ae3e5b74b3ad7664ecf',
  'D3|false|false': 'c75a093dce975ae3e5b74b3ad7664ecf',
  'D4|true|true': '7f1babcd190b96d45e4e6eedda8b1281',
  'D4|true|false': '7f1babcd190b96d45e4e6eedda8b1281',
  'D4|false|true': '43915314fca933218ace2839d1275854',
  'D4|false|false': '43915314fca933218ace2839d1275854',
  'C1|true|true': '76dad72266aff02dde05fdccaf2c113b',
  'C1|true|false': '4730783ef7a69eacebe38975779bf42c',
  'C1|false|true': '53a40c0ae7f5b9634a89e1ab98777527',
  'C1|false|false': '53a40c0ae7f5b9634a89e1ab98777527',
  'C2|true|true': '32ea4681b9a55d9f3788e655157702f1',
  'C2|true|false': 'b4f462474d6ceb484b71249cdb93ddef',
  'C2|false|true': '685ac8a21f2760ca04c165fd328e8971',
  'C2|false|false': '685ac8a21f2760ca04c165fd328e8971',
  'C3|true|true': '800082df241d4b8cd21326bce19f0a6b',
  'C3|true|false': '70676bf727b3553b2292c5953516b28c',
  'C3|false|true': '5cb2169eb6080c8858da64a106e8f4d5',
  'C3|false|false': '5cb2169eb6080c8858da64a106e8f4d5',
  'C4|true|true': 'b782c73b65024cd6adc99fe6c8276019',
  'C4|true|false': '185359429463085b462b93ba614cf3b7',
  'C4|false|true': 'ac0c8eb7e766ee6b4cdca8e1ee937fca',
  'C4|false|false': 'ac0c8eb7e766ee6b4cdca8e1ee937fca',
  'sys|od': 'f1cf2394c4e03f4e5bb2c9458d555548',
  'sys|pc': 'c2f0ff75e44cdedd6fd77b3a8db0d7ac',
  'sys|oc': '0c932d25b3502a4dbde6bf133da7ae9f',
  'sys|pd': '39c39ea3c8d1260e38ba86281cfd0466',
};
const times = (t: string, part: string): number => t.split(part).length - 1;

test('P195-1: every text is the approved one', () => {
  for (const [t, sum] of [...PARTS, ...SYSTEM]) assert.equal(md5(before9(before10(t))), sum, t.slice(0, 60));
  for (const [t] of [...PARTS, ...SYSTEM]) assert.equal(t.includes('$'), false);
});
test('P195-2: each round part stands once on its own pages and on no other', () => {
  for (const [t, , on] of PARTS)
    for (const k of ROUNDS) {
      // Two texts of Part 4 stand on the Challenger's pages since Wall 19037; P195-5 holds those pages.
      if (k.startsWith('D') || t === P.ORACLE_NO_MAN_BEGAT_HIM) assert.equal(times(page(k, true), t), on.includes(k) ? 1 : 0, `${k} ${t.slice(0, 40)}`);
      assert.equal(times(page(k, false), t) + times(page(k, true, false), t), 0);
    }
});
test('P195-3: Parts 1 to 3 stand once on the system page of the Oracle as Defender and nowhere else', () => {
  const own = system('oracle', 'plain');
  for (const [t] of SYSTEM) {
    assert.equal(times(own.dsys, t), 1);
    assert.equal(times(own.csys, t), 0);
    const other = system('plain', 'oracle');
    assert.equal(times(other.csys, t) + times(other.dsys, t), 0);
    assert.equal(times(system('oracle', 'plain', false).dsys, t), 0);
  }
  assert.ok(own.dsys.includes(`${P.LUKE_1_34_LINE_END} ${P.ORACLE_DEF_HOW_SHALL_THIS_BE}`));
});
test('P195-4: Part 5 follows the line on John 3:6, Part 7 opens the words on the premise list', () => {
  const d3 = page('D3', true);
  const at = (t: string): number => d3.indexOf(t);
  assert.ok(at('6. BOTH HALVES') < at(P.ORACLE_NO_MAN_BEGAT_HIM) && at(P.ORACLE_NO_MAN_BEGAT_HIM) < d3.indexOf('Each later round answers', at(P.ORACLE_NO_MAN_BEGAT_HIM)));
  assert.ok(d3.includes(`No commentary after the list.\n\n${P.ORACLE_DEF_KEYSTONE_PREMISE}\n${P.ORACLE_DEF_SEED_MEANS}`));
});
test('P195-5: the pages without the parts are the pages that stood before', () => {
  const bare = (t: string, k: string): string =>
    PARTS.filter(([p]) => k.startsWith('D') || p === P.ORACLE_NO_MAN_BEGAT_HIM).reduce((s, [p]) => s.replace(`\n\n${p}`, '').replace(`\n${p}`, ''), t);
  const sums: Record<string, string> = BEFORE;
  for (const k of ROUNDS) for (const o of [true, false]) for (const f of [true, false]) assert.equal(md5(before10(bare(page(k, o, f), k), o)), sums[`${k}|${o}|${f}`], `${k} ${o} ${f}`);
  const own = system('oracle', 'plain');
  const bareSystem = before10(own.dsys, true).replace(` ${P.ORACLE_DEF_HOW_SHALL_THIS_BE}`, '').replace(`\n\n${P.ORACLE_DEF_JOINED_STEP}\n\n${before10(P.ORACLE_DEF_HEAD_OF_EACH_BLOCK)}\n\n${before10(P.ORACLE_DEF_OF_THE_HOLY_GHOST)}${before10(PART9)}`, '');
  assert.equal(md5(before9(bareSystem)), sums['sys|od']);
  assert.equal(md5(before10(own.csys)), sums['sys|pc']);
  assert.equal(md5(before10(system('plain', 'oracle').csys, true)), sums['sys|oc']);
  assert.equal(md5(before10(system('plain', 'oracle').dsys)), sums['sys|pd']);
});
test('P195-6: the verses that the parts name join the list after the cited ones, and no cited verse falls off', () => {
  const cited = Array.from({ length: 150 }, (_, i) => `Psalms ${1 + Math.floor(i / 6)}:${1 + (i % 6)}`);
  const list = verseListRefsOf('D3', [cited.join('; ')], true, true);
  assert.deepEqual(list.slice(0, 150), cited);
  const key = (r: { book: string; chapter: number; verse: number }) => `${r.book} ${r.chapter}:${r.verse}`;
  const named = extractVerseRefsFromTexts(P.oraclePagePartsOf('D3', true)).map(key);
  assert.ok(named.includes('Hebrews 7:5') && named.includes('Genesis 46:26') && named.length + 150 > 180 - 10);
  assert.ok(named.every(n => list.includes(n)));
  assert.deepEqual(verseListRefsOf('D3', ['Romans 1:3'], false, true), ['Romans 1:3']);
  assert.deepEqual(verseListRefsOf('D3', ['Romans 1:3'], true, false), ['Romans 1:3']);
  assert.deepEqual(verseListRefsOf('C1', ['Romans 1:3'], true, true), ['Romans 1:3']);
});
test('P195-7: the list holds 180 verses and 28,000 characters, for both sides', () => {
  assert.equal(P.SHEET_CAP_V, 180);
  assert.equal(P.SHEET_CAP_C, 28000);
  const refs = Array.from({ length: 200 }, (_, i) => `Psalms ${1 + Math.floor(i / 6)}:${1 + (i % 6)}`);
  assert.equal(verseListRefsOf('D3', [refs.join('; ')], false, true).length, 180);
});
