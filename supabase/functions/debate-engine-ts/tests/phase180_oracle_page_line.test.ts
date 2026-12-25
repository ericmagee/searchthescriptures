/** Wall 18940 B: the line stands once on the Oracle's page, on both seats, and never on the plain side's page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitSystemPrompts, ORACLE_IDENTITY_LINE } from '../prompts/intake_prompts.ts';

const TEXT =
  'You are the DEBATE ORACLE. A reply marked ORACLE DEBATE in a served sight is yours; one marked ASK REPLY is not, and you do not use it. Never write your name or a BEGIN or END line in a round.';
const build = (oracle: string, father: boolean): any =>
  buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?', guardsText: 'GUARDS', conclusionsText: 'CONCLUSIONS', tensionsText: '', isBioFatherTopic: father,
    defenderProfile: oracle === 'defender' ? 'oracle' : 'plain', challengerProfile: oracle === 'challenger' ? 'oracle' : 'plain',
  } as any);

for (const [oracle, own, other] of [['defender', 'dsys', 'csys'], ['challenger', 'csys', 'dsys']]) {
  test(`P180 ORACLE_IDENTITY_LINE, the Oracle as ${oracle}`, () => {
    assert.equal(ORACLE_IDENTITY_LINE, TEXT);
    const page = build(oracle, true);
    assert.equal(page[own].split(TEXT).length, 2, 'once');
    assert.ok(page[own].includes(TEXT + "\n\nTHE ORACLE'S LAYER FORM"), 'its place');
    assert.ok(!page[other].includes(TEXT.slice(0, 50)), 'the plain side never reads it');
    assert.equal(build(oracle, false)[own].includes(TEXT), true, 'on another topic');
  });
}
