/** Wall 18975 C: the line stands once on the page of the Oracle as Defender, and on no other page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitSystemPrompts, ORACLE_ESPOUSAL_BLOCKS_LINE } from '../prompts/intake_prompts.ts';

const TEXT =
  'This order is kept in two blocks, and for this step the two stand in place of the one block. When an answer on Matthew 1:18 or Matthew 1:25 comes to the step that Joseph knew Mary his wife within the espousal, its ANSWER: block holds the order of events, with Matthew 1:18, Matthew 1:24 and Matthew 1:25, the pressed verse at [L1]; its [L4] states how the pressed verse agrees with the link: the withholding Matthew tells runs from the taking to the birth. The espousal step stands in the next block, straight after it, under the same link and with no heading of its own: [L1] Matthew 1:19; [L2] "husband" (aner, G435) with its lexicon line; [L3] Matthew 1:20, Luke 2:5, 2 Samuel 7:12, Acts 2:30, Romans 1:3 and Genesis 4:1, each quoted whole; [L4] the step, with the link from each row to it, naming the order in the block before it. This block takes up the word "husband" only; the putting away is answered where Matthew 1:19 is pressed.';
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
  test(`P184 ORACLE_ESPOUSAL_BLOCKS_LINE, the Oracle as ${oracle}`, () => {
    assert.equal(ORACLE_ESPOUSAL_BLOCKS_LINE, TEXT);
    const page = build(oracle, true);
    if (oracle === 'challenger') return assert.ok(!page.csys.includes(TEXT.slice(0, 50)) && !page.dsys.includes(TEXT.slice(0, 50)), 'the Challenger has its own prompt (phase320)');
    assert.equal(page[own].split(OWN[oracle]).length, 2, 'once');
    assert.ok(page[own].includes('never resting that block on Genesis 4:1 and 1 Samuel 1:19 alone. ' + OWN[oracle] + ' In the link round, a premise that states'), 'its place');
    assert.ok(!page[other].includes(TEXT.slice(0, 50)), 'the plain side never reads it');
    assert.equal(build(oracle, false)[own].includes(TEXT.slice(0, 50)), false, 'on another topic');
  });
}
