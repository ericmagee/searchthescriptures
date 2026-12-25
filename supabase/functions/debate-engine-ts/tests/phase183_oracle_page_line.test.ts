/** Wall 18962 C 4: the line stands once on the Oracle's page, on both seats, and never on the plain side's page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitSystemPrompts, ORACLE_LEVITICUS_19_19_LINE } from '../prompts/intake_prompts.ts';

const TEXT =
  'Lay Leviticus 19:19 inside an answer, where the order of the served sight puts it, with Hebrews 2:16-17 and Genesis 1:11-12. Do not declare it as a link of its own.';
const build = (oracle: string, father: boolean): any =>
  buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?', guardsText: 'GUARDS', conclusionsText: 'CONCLUSIONS', tensionsText: '', isBioFatherTopic: father,
    defenderProfile: oracle === 'defender' ? 'oracle' : 'plain', challengerProfile: oracle === 'challenger' ? 'oracle' : 'plain',
  } as any);

for (const [oracle, own, other] of [['defender', 'dsys', 'csys'], ['challenger', 'csys', 'dsys']]) {
  test(`P183 ORACLE_LEVITICUS_19_19_LINE, the Oracle as ${oracle}`, () => {
    assert.equal(ORACLE_LEVITICUS_19_19_LINE, TEXT);
    const page = build(oracle, true);
    assert.equal(page[own].split(TEXT).length, 2, 'once');
    assert.ok(page[own].includes(TEXT + "\n\nTHE ROWS NAMED IN YOUR INSTRUCTIONS"), 'its place');
    assert.ok(!page[other].includes(TEXT.slice(0, 50)), 'the plain side never reads it');
    assert.equal(build(oracle, false)[own].includes(TEXT), false, 'on another topic');
  });
}
