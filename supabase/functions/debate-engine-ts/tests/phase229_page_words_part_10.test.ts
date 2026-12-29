/** The Oracle's page words, Part 10 (the operator's yes by card, 07:33 CST 12-26; Wall 19731 A). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as P from '../prompts/intake_prompts.ts';
import { answerBlocks } from '../core/recon_shown.ts';
import { sideAnsweredPressedVerse } from '../core/verdict_ledger.ts';
import { extractStrongsFromTexts, extractVerseRefsFromTexts, verseListRefsOf } from '../orchestrator/stages_rounds.ts';
import { before11 } from './part11_fixture.ts';
import { before12 } from './part12_fixture.ts';
import { before10, PART_10, PART_10_FILE, PART_10_LINES, PART_10_REPAIRS } from './part10_fixture.ts';

const times = (t: string, part: string): number => t.split(part).length - 1;
const system = (d: string, c: string, father = true): any =>
  P.buildInitSystemPrompts({ topic: 'T', defenderProfile: d, challengerProfile: c, guardsText: 'GUARDS', isBioFatherTopic: father, includeRev49SummaryTag: true } as any);
const own = system('oracle', 'plain').dsys, chal = system('plain', 'oracle').csys;
const key = (r: any): string => `${r.book} ${r.chapter}:${r.verse}`;
const blocks = P.ORACLE_DEF_PART_10_ANSWERS.split('\n').map(l => ({ line: l, l1: l.match(/\[L1\] (.*?); \[L2\]/)![1], l3: l.match(/\[L3\] (.*?); \[L4\]/)![1].split(', ') }));

test('P229-1: every quoted line of the approved file stands on the page letter for letter, and nothing is added', () => {
  assert.equal(createHash('md5').update(PART_10_FILE).digest('hex'), 'b69ebb9b5d1914c5c8e5e255bc8e096f');
  assert.deepEqual(before12(PART_10.join('\n')).split('\n'), PART_10_LINES);
  assert.ok(PART_10_FILE.includes(`"${P.ORACLE_DEF_G4905_BLOCK_STANDS_ALONE}"`));
  assert.ok(PART_10_FILE.includes('the head of the block names both: "ANSWER: Luke 1:34 and Luke 1:35".'));
});
test('P229-2: the new words of Section C are those of its table', () => {
  const rows = PART_10_FILE.split('\n').filter(l => /^\| C\d+\./.test(l)).map(l => l.split(' | '));
  assert.equal(rows.length, 12);
  const page = `${own}\n${P.ORACLE_NO_MAN_BEGAT_HIM}`;
  for (const r of rows) {
    const id = r[0].match(/C\d+/)![0], cell = r[2].replace(/ \|$/, '');
    if (id === 'C9' || id === 'C11') continue; // C11 stood on the Challenger's page alone; that page is held by phase320.
    const words = id === 'C4' ? cell.match(/step \(4\): "(.*)"$/)![1] : id === 'C6' ? cell.match(/^"(.*?)" The line/)![1] : cell.replace(/^"|"$/g, '');
    // C12 ends with B 7's sentence on the page; its own words stand whole.
    assert.ok(page.includes(words), `${id} ${words}`);
  }
  assert.equal(page.includes('Matthew 1:20 does not say'), false);
  assert.equal(page.includes('no row laid says this of Mary'), false);
  assert.ok(P.ORACLE_DEF_OF_WHOM_WAS_BORN.includes('Never give (3) without (1) and (2).'));
  for (const [now, was] of PART_10_REPAIRS) { if (chal.includes(was)) continue; assert.ok(page.includes(now), now); assert.equal(page.includes(was), false, was); }
});
test('P229-3: the new blocks stand once on the page of the Oracle as Defender and on no other', () => {
  for (const p of [...PART_10, P.ORACLE_DEF_G4905_BLOCK_STANDS_ALONE]) {
    assert.equal(times(own, p), 1);
    for (const t of [chal, system('oracle', 'plain').csys, system('plain', 'oracle').dsys, system('oracle', 'plain', false).dsys]) assert.equal(times(t, p), 0);
  }
  assert.ok(own.includes(`naming verses only and never a guard or sight). ${P.ORACLE_DEF_G4905_BLOCK_STANDS_ALONE} An answer on `));
});
test('P229-4: the plain pages have no byte of it', () => {
  for (const t of [system('oracle', 'plain').csys, system('plain', 'oracle').dsys]) assert.equal(before10(t), before11(t));
});
test('P229-5: every verse and every word number is served in Rounds 2 to 4; Round 1 keeps its list', () => {
  const texts = [P.ORACLE_DEF_PART_10_ANSWERS, P.ORACLE_DEF_PART_10_POINTERS];
  const named = extractVerseRefsFromTexts(texts, 500).map(key);
  assert.ok(['Acts 1:8', 'Matthew 17:5', 'Judges 13:2', 'Judges 13:24', 'Genesis 16:4', 'Genesis 16:11', 'Luke 1:76', 'Luke 2:27', 'Luke 2:49', 'Luke 4:22', 'John 1:45', 'John 6:42', 'Matthew 5:32', 'Deuteronomy 24:1', '1 Corinthians 7:3', 'Acts 1:6'].every(v => named.includes(v)));
  for (const k of ['D2', 'D3', 'D4']) {
    const list = verseListRefsOf(k, ['Romans 1:3'], true, true);
    assert.ok(list.length <= P.SHEET_CAP_V, `${k} ${list.length}`);
    assert.deepEqual(named.filter(v => !list.includes(v)), [], k);
    const strongs = extractStrongsFromTexts(P.oraclePagePartsOf(k, true));
    assert.deepEqual(extractStrongsFromTexts(texts).filter(g => !strongs.includes(g)), [], k);
  }
  assert.equal(P.oraclePagePartsOf('D1', true).includes(P.ORACLE_DEF_PART_10_ANSWERS), false);
  assert.equal(P.oraclePagePartsOf('C3', true).includes(P.ORACLE_DEF_PART_10_ANSWERS), false);
});
test('P229-6: each block has one [L1], at most six [L3], and all four layers', () => {
  assert.equal(blocks.length, 13);
  for (const b of blocks) {
    assert.ok(b.l3.length >= 4 && b.l3.length <= 6, b.line.slice(0, 40));
    assert.equal(b.l3.includes(b.l1), false);
    for (const n of [1, 2, 3, 4]) assert.ok(b.line.includes(`[L${n}] `));
  }
});
// The Oracle as Challenger has its own prompt since 29 December 2026: tests/phase320_oracle_challenger_own_page.test.ts holds it.
test('P229-7: no line that the page of the Oracle as Defender orders is one that the round check strikes', () => {
  const src = readFileSync(new URL('../orchestrator/stages_rounds.ts', import.meta.url), 'utf8');
  const re = new RegExp(src.match(/const BAR_SILENCE_RE =\s*\n\s*\/(.*)\/i;/)![1], 'i');
  assert.ok(re.test('The verse does not say that he took it in another way.'));
  const examples = ['"They do not name the parent." Run 33149 [CR4]:', '"It does not say through whom."'];
  for (const page of [own]) {
    const hits = page.split('\n').flatMap((l: string) => l.split(/(?<=[.;:!?])\s+/)).filter((x: string) => re.test(x));
    assert.deepEqual(hits, examples);
  }
  for (const k of ['D1', 'D2', 'D3', 'D4']) for (const p of P.oraclePagePartsOf(k, true)) assert.equal(re.test(p), false, k);
});
test('P229-8: two blocks under one head, and one head of two verses, are printed at each verse they answer', () => {
  const block = (head: string, l1: string, n: number): string => `ANSWER: ${head} -- D3 --\n[L1] ${l1}: "row"\n[L2] word (G1097): "gloss"\n[L3] Luke 1:27: "row"\n[L4] step number ${n}`;
  const both = 'Luke 1:34 and Luke 1:35';
  const cr2 = [block('Matthew 1:23', 'Matthew 1:23', 1), block('Matthew 1:23', 'Matthew 1:23', 2), block(both, 'Luke 1:34', 3), block('Luke 1:27', 'Matthew 1:23', 4)].join('\n\n');
  const at = (v: string): string => answerBlocks({ CR2: cr2 }, 'DEFENDER', v).map((b: any) => b.text).join('\n');
  assert.ok(at('Matthew 1:23').includes('step number 1') && at('Matthew 1:23').includes('step number 2'));
  for (const v of both.split(' and ')) { assert.ok(at(v).includes('step number 3'), v); assert.ok(sideAnsweredPressedVerse({ CR2: cr2 }, 'DEFENDER', v), v); }
  assert.ok(at('Luke 1:27').includes('step number 4'));
});
