/** The Oracle's page words as Defender, Part 12 (the operator's yes by card, 11:35 CST 12-26; Wall 19908). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as P from '../prompts/intake_prompts.ts';
import { extractStrongsFromTexts, verseListRefsOf } from '../orchestrator/stages_rounds.ts';
import { PART_12_FILE, PART_12_ITEM_5, PART_12_ITEM_6, PART_12_REPLACES } from './part12_fixture.ts';

const times = (t: string, part: string): number => t.split(part).length - 1;
const ROUNDS = ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4'] as const;
const seats = (d: string, c: string, father = true): Record<string, string> => {
  const b = P.buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: d,
    challengerProfile: c,
    guardsText: 'GUARDS',
    isBioFatherTopic: father,
    includeRev49SummaryTag: true,
  } as any);
  const pages: Record<string, string> = { D: b.dsys, C: b.csys };
  for (const k of ROUNDS) {
    pages[k] = P.buildRoundUserPrompt({
      roundKey: k,
      topic: 'Did Christ have a biological father?',
      dpos: 'a',
      cpos: 'b',
      isOracle: (k[0] === 'D' ? d : c) === 'oracle',
      isBioFatherTopic: father,
      rounds: {},
    } as any);
  }
  return pages;
};

const def = seats('oracle', 'plain', true);
const chal = seats('plain', 'oracle', true);
const defOtherTopic = seats('oracle', 'plain', false);
const plainBoth = seats('plain', 'plain', true);

test('P244-1: approved Part 12 fixture matches exact operator-approved MD5 and excludes WHAT IT DOES', () => {
  assert.equal(createHash('md5').update(PART_12_FILE).digest('hex'), 'e90043a5053283b76d3ef7254b3103b3');
  assert.equal(PART_12_REPLACES.length, 9);
  for (const r of PART_12_REPLACES) {
    assert.ok(r.now.length > 0 && r.new.length > 0, `${r.item} parsed non-empty`);
  }
  const allPages = [def, chal, defOtherTopic, plainBoth].flatMap(s => Object.values(s));
  for (const page of allPages) {
    assert.equal(page.includes('WHAT IT DOES.'), false);
    assert.equal(page.includes('In this morning\'s debate six presses stayed open'), false);
  }
});

test('P244-2: Items 1..4 and 7(a)-(d) stand letter for letter on Oracle Defender system page only', () => {
  for (const r of PART_12_REPLACES) {
    if (r.item === 'ITEM 7(a) L3') {
      assert.equal(times(P.ORACLE_DEF_OF_THE_HOLY_GHOST, r.new), 1, r.item);
      assert.equal(times(P.ORACLE_DEF_OF_THE_HOLY_GHOST, r.now), 0, r.item);
      // Item 7(a) is strictly scoped to OF THE HOLY GHOST: other blocks keep Matthew 1:2.
      assert.equal(times(P.ORACLE_DEF_JOINED_STEP, 'Matthew 1:2,'), 1);
      assert.equal(times(P.ORACLE_DEF_SEED_PRESS, 'Matthew 1:2,'), 1);
      continue;
    }
    assert.equal(times(def.D, r.new), 1, `${r.item} on Oracle Defender dsys`);
    if (r.item !== 'ITEM 4') {
      assert.equal(times(def.D, r.now), 0, `${r.item} old text gone`);
    } else {
      assert.equal(times(def.D, r.now), 0, 'ITEM 4 old text gone');
    }
    for (const other of [def.C, chal.D, chal.C, defOtherTopic.D, plainBoth.D, plainBoth.C]) {
      assert.equal(times(other, r.new), 0, `${r.item} must not leak to other seat/topic`);
    }
  }
});

test('P244-3: Item 5 stands in D2..D4 and Item 6 stands straight after Item 5 in D3..D4, Oracle Defender only', () => {
  assert.equal(P.ORACLE_DEF_SIX_VERSES_CLOSING, PART_12_ITEM_5);
  assert.equal(P.ORACLE_DEF_BEFORE_CLOSING_SENTENCE, PART_12_ITEM_6);

  assert.equal(times(def.D, PART_12_ITEM_5), 0, 'Item 5 not in dsys (cache-stable)');
  assert.equal(times(def.D, PART_12_ITEM_6), 0, 'Item 6 not in dsys (cache-stable)');
  assert.equal(times(def.D1, PART_12_ITEM_5), 0);
  assert.equal(times(def.D1, PART_12_ITEM_6), 0);

  assert.equal(times(def.D2, PART_12_ITEM_5), 1);
  assert.equal(times(def.D2, PART_12_ITEM_6), 0);

  for (const rk of ['D3', 'D4'] as const) {
    assert.equal(times(def[rk], PART_12_ITEM_5), 1, `${rk} Item 5`);
    assert.equal(times(def[rk], PART_12_ITEM_6), 1, `${rk} Item 6`);
    assert.equal(
      times(def[rk], `${PART_12_ITEM_5}\n\n${PART_12_ITEM_6}`),
      1,
      `${rk} Item 6 straight after Item 5`,
    );
  }

  for (const rk of ROUNDS) {
    assert.equal(times(chal[rk], PART_12_ITEM_5) + times(chal[rk], PART_12_ITEM_6), 0, `chal ${rk}`);
    assert.equal(times(defOtherTopic[rk], PART_12_ITEM_5) + times(defOtherTopic[rk], PART_12_ITEM_6), 0, `other ${rk}`);
    assert.equal(times(plainBoth[rk], PART_12_ITEM_5) + times(plainBoth[rk], PART_12_ITEM_6), 0, `plain ${rk}`);
  }
  for (const rk of ['C1', 'C2', 'C3', 'C4'] as const) {
    assert.equal(times(def[rk], PART_12_ITEM_5) + times(def[rk], PART_12_ITEM_6), 0, `def ${rk}`);
  }
});

test('P244-4: every verse of Item 5 and Item 7 and G101 (adynateo) are served in Rounds 2 to 4', () => {
  const mustServe = [
    'Matthew 1:18', 'Matthew 1:19', 'Matthew 1:20', 'Matthew 1:24', 'Matthew 1:25',
    '2 Samuel 7:12', 'Genesis 4:1', 'Acts 2:30', 'Romans 1:3', 'Galatians 4:29', 'Genesis 21:2',
    'Luke 1:35', 'Acts 1:8', 'Matthew 17:5', 'Luke 1:27', 'Luke 1:31', 'Luke 1:34',
    'Luke 1:36', 'Luke 1:37', 'Luke 1:13', 'Genesis 18:14', 'Luke 3:23', 'Luke 2:48',
  ];
  for (const rk of ['D2', 'D3', 'D4'] as const) {
    const list = verseListRefsOf(rk, ['Romans 1:3'], true, true);
    assert.ok(list.length <= P.SHEET_CAP_V, `${rk} list cap ${list.length}`);
    assert.deepEqual(mustServe.filter(v => !list.includes(v)), [], `${rk} missing Part 12 verses`);
    const strongs = extractStrongsFromTexts(P.oraclePagePartsOf(rk, true));
    assert.ok(strongs.includes('G101'), `${rk} serves G101 adynateo`);
  }
  assert.equal(P.oraclePagePartsOf('D1', true).includes(P.ORACLE_DEF_SIX_VERSES_CLOSING), false);
  assert.equal(P.oraclePagePartsOf('D2', true).includes(P.ORACLE_DEF_BEFORE_CLOSING_SENTENCE), false);
  assert.equal(P.oraclePagePartsOf('D3', true).includes(P.ORACLE_DEF_BEFORE_CLOSING_SENTENCE), true);
  assert.equal(P.oraclePagePartsOf('D4', true).includes(P.ORACLE_DEF_BEFORE_CLOSING_SENTENCE), true);
  assert.equal(P.oraclePagePartsOf('C3', true).includes(P.ORACLE_DEF_SIX_VERSES_CLOSING), false);
});

test('P244-5: all four Item 7 blocks keep at most six [L3] verses and zero BAR_SILENCE_RE hits', () => {
  const countL3 = (line: string): number => line.match(/\[L3\] (.*?); \[L4\]/)![1].split(', ').length;
  assert.equal(countL3(P.ORACLE_DEF_OF_THE_HOLY_GHOST), 6);
  const b2 = P.ORACLE_DEF_PART_10_POINTERS.split('\n').find(l => l.startsWith('B2. '))!;
  assert.equal(countL3(b2), 6);
  const luke323 = P.ORACLE_DEF_OF_WHOM_WAS_BORN.split('\n').find(l => l.includes('[L1] Luke 3:23;'))!;
  assert.equal(countL3(luke323), 6);
  const matt119 = P.ORACLE_DEF_PART_10_ANSWERS.split('\n').find(l => l.startsWith('WHO WOULD READ IT SO.'))!;
  assert.equal(countL3(matt119), 6);

  const src = readFileSync(new URL('../orchestrator/stages_rounds.ts', import.meta.url), 'utf8');
  const re = new RegExp(src.match(/const BAR_SILENCE_RE =\s*\n\s*\/(.*)\/i;/)![1], 'i');
  assert.equal(re.test('The verse does not say that he took it in another way.'), true, 'BAR control catches');
  for (const txt of [
    P.ORACLE_DEF_SIX_VERSES_CLOSING,
    P.ORACLE_DEF_BEFORE_CLOSING_SENTENCE,
    P.ORACLE_DEF_OF_THE_HOLY_GHOST,
    b2,
    luke323,
    matt119,
  ]) {
    assert.equal(re.test(txt), false, `BAR_SILENCE_RE hit in: ${txt.slice(0, 60)}`);
  }
});
