/** Walls 18969 A 2 and 18979 D: the line stands once on the page of the Oracle as Defender, and on no other page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitSystemPrompts, ORACLE_MATTHEW_1_20_LINE } from '../prompts/intake_prompts.ts';

const TEXT =
  'When Matthew 1:20 is pressed, and wherever you state that the father is the man the row names, state at [L4] that this step rests on the seed and knowing chain, and quote 2 Samuel 7:12, Acts 2:30, Romans 1:3 and Genesis 4:1 whole in that block. Where they would pass its six [L3] verses, give that [L4] step and its four rows in a block of their own straight after it, under the same link and with no heading, with all four layers and Matthew 1:20 at its [L1].';
/** Wall 19612 A: on the Defender's page the further block takes the ANSWER: head of the block before it. */
const OWN: Record<string, string> = {
  challenger: TEXT,
  defender: TEXT.replace('and with no heading', 'and, where the block before it stands under an ANSWER: head, with that head written again above it; where it does not, with no heading'),
};
const build = (oracle: string, father: boolean): any =>
  buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?', guardsText: 'GUARDS', conclusionsText: 'CONCLUSIONS', tensionsText: '', isBioFatherTopic: father,
    defenderProfile: oracle === 'defender' ? 'oracle' : 'plain', challengerProfile: oracle === 'challenger' ? 'oracle' : 'plain',
  } as any);

for (const [oracle, own, other] of [['defender', 'dsys', 'csys'], ['challenger', 'csys', 'dsys']]) {
  test(`P182 ORACLE_MATTHEW_1_20_LINE, the Oracle as ${oracle}`, () => {
    assert.equal(ORACLE_MATTHEW_1_20_LINE, TEXT);
    const page = build(oracle, true);
    if (oracle === 'challenger') return assert.ok(!page.csys.includes(TEXT.slice(0, 50)) && !page.dsys.includes(TEXT.slice(0, 50)), 'the Challenger has its own prompt (phase320)');
    assert.equal(page[own].split(OWN[oracle]).length, 2, 'once');
    assert.ok(page[own].includes(`${OWN[oracle]}\n\n${oracle === 'defender' ? 'THE JOINED STEP.' : 'PROVE IT FROM THE TEXT'}`), 'its place');
    assert.ok(!page[other].includes(TEXT.slice(0, 50)), 'the plain side never reads it');
    assert.equal(build(oracle, false)[own].includes(TEXT.slice(0, 50)), false, 'on another topic');
  });
}
