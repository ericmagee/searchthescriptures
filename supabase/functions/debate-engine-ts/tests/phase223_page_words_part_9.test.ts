/** The Oracle's page words as Defender, Part 9 (the operator's yes by card, 05:13 CST 12-26; Wall 19612 A). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as P from '../prompts/intake_prompts.ts';
import { before10 } from './part10_fixture.ts';
import { extractStrongsFromTexts, extractVerseRefsFromTexts, verseListRefsOf } from '../orchestrator/stages_rounds.ts';

const md5 = (t: string): string => createHash('md5').update(t).digest('hex');
/** The md5 of each quoted line of the approved file, in its order; the second is the one set into three older lines. */
const LINES = [
  '450dcae03621b3080d04fbb7cd7aacf8',
  'f87795ba6f9b6b11bbe109b9f99ac5ac',
  'acd3a19504721829c3a4cde973eb8ee2',
  '801ea66ac9ac944928452778a543a21e',
  '32124c95781fc58d38d02a3819fc5fb3',
  '37875bddcdb8a48e839be5c4db0e4aa6',
  '07531ee48158f956513531e2c000ea88',
  '9297c43ad8c7fcaadd89306102f1eea4',
  '3c0b8d956e01fddffc72027e6a0dae26',
  '4e44404e6d05ece1df2b6a62e9369e9c',
  'c93dfdb5d591f7e73bb71a2b0cd28740',
  'b2ff6cbf4c5fb6fda95dd835db3cf596',
  '876876e19c0d8ab412706b4d987a573c',
  '21d60a63f3701b4253ca5624111dad7f',
  '6cbc17f83127259a46fa6d9533b823ba',
  '9f3f24e169b3e30de4ca696ffd2e8a42',
  'ca7160226a7862e039db71598a1941ec',
  'cf6bb25578d76ea6efc7cc3d64f551a2',
  'd4ca44352c995fd73fcb446d35eadec5',
  'f818b1646bcf039d7cd91809eda928a5',
  '677a8f1520aed6a3006472c09324aeaf',
  'dd75f1b5c71d41a09bec9be2d23686b1',
  '74c5b8f1c0fb8c04cd33f9cf245b11d1',
];
const AGAIN = 'and, where the block before it stands under an ANSWER: head, with that head written again above it; where it does not, with no heading';
const PARTS = [P.ORACLE_DEF_HEAD_OF_EACH_BLOCK, P.ORACLE_DEF_WITH_CHILD_BY, P.ORACLE_DEF_GODS_PART_TOLD, P.ORACLE_DEF_OF_WHOM_WAS_BORN, P.ORACLE_DEF_WHOSE_HOUSE, P.ORACLE_DEF_EIGHT_REPLIES];
/** The two lines of the file that say where a block or a reply stands. */
const PLACE = ['"OF WHOM WAS BORN". Where Matthew 1:16 is pressed, or straight after reply b2)', 'EIGHT REPLIES. Each only where the opponent gives that answer, under its own head'];
const system = (d: string, c: string, father = true): any =>
  P.buildInitSystemPrompts({ topic: 'T', defenderProfile: d, challengerProfile: c, guardsText: 'GUARDS', isBioFatherTopic: father } as any);
const times = (t: string, part: string): number => t.split(part).length - 1;

test('P223-1: every line is the line of the approved file, and nothing is added', () => {
  const [rule, ...rest] = before10(PARTS.join('\n')).split('\n').filter(l => !PLACE.includes(l));
  assert.deepEqual([rule, AGAIN, ...rest].map(md5), LINES);
  assert.equal(PARTS.join('\n').split('\n').length, LINES.length - 1 + PLACE.length);
});
test('P223-2: the parts stand once, in their order, on the system page of the Oracle as Defender', () => {
  const own = system('oracle', 'plain').dsys;
  const [rule, a, ...rest] = PARTS;
  assert.equal(times(own, [P.ORACLE_DEF_JOINED_STEP, rule, P.ORACLE_DEF_OF_THE_HOLY_GHOST, a, ...rest].join('\n\n')), 1);
  for (const p of PARTS) assert.equal(times(own, p), 1);
  assert.equal(times(own, AGAIN), 3);
  assert.equal(times(own, 'its [L4] states how the pressed verse agrees with the link'), 1);
});
test('P223-3: no other page has them: the plain side, the Oracle as Challenger, another topic', () => {
  const pages = [system('oracle', 'plain').csys, system('plain', 'oracle').dsys, system('plain', 'oracle').csys, system('plain', 'plain').dsys, system('plain', 'plain').csys, system('oracle', 'plain', false).dsys];
  for (const page of pages) for (const p of [...PARTS, AGAIN, ...PLACE]) assert.equal(times(page, p), 0);
  assert.equal(times(system('plain', 'oracle').csys, 'and with no heading'), times(system('oracle', 'plain').dsys, 'and with no heading') + 2);
});
test('P223-4: the verses and the lexicon lines that the blocks name are served in Rounds 2 to 4', () => {
  const key = (r: any): string => `${r.book} ${r.chapter}:${r.verse}`;
  const named = extractVerseRefsFromTexts(PARTS, 500).map(key);
  assert.ok(['Genesis 38:24', '1 Samuel 1:20', 'Acts 16:13', '1 Chronicles 28:6', 'Matthew 11:11', 'Luke 1:72'].every(v => named.includes(v)));
  for (const k of ['D2', 'D3', 'D4']) {
    const list = verseListRefsOf(k, ['Romans 1:3'], true, true);
    assert.deepEqual(named.filter(v => !list.includes(v)), [], k);
    const strongs = extractStrongsFromTexts(P.oraclePagePartsOf(k, true));
    for (const g of ['G2845', 'G1904', 'G4100', 'G3543', 'G3965', 'G3962', 'G2564', 'H977', 'H1', 'G5088', 'G2596', 'G5547', 'H2233', 'G1096']) assert.ok(strongs.includes(g), `${k} ${g}`);
  }
  for (const k of ['C1', 'C2', 'C3', 'C4']) assert.equal(verseListRefsOf(k, ['Romans 1:3'], true, true).includes('Genesis 38:24'), false);
});
test('P223-5: Round 1, whose list is full, holds the rows of the block that stands in every round', () => {
  const cited = Array.from({ length: 150 }, (_, i) => `Psalms ${1 + Math.floor(i / 6)}:${1 + (i % 6)}`);
  const list = verseListRefsOf('D1', [cited.join('; ')], true, true).slice(0, 180);
  assert.equal(list.length, 180);
  assert.deepEqual(['Luke 2:4', 'Luke 1:27', 'Matthew 1:16', 'Matthew 1:20', 'Numbers 1:18', 'Luke 1:36', 'Luke 1:5'].filter(v => !list.includes(v)), []);
});
