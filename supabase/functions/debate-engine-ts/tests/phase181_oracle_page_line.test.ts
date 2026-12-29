/** Walls 18962 C 2 and 18979 D: the line stands once on the page of the Oracle as Defender, and on no other page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitSystemPrompts, ORACLE_LAYING_LINE } from '../prompts/intake_prompts.ts';
import { PART_11 } from './part11_fixture.ts';

const LINE =
  'Where a served sight holds a reply between BEGIN ORACLE DEBATE and END ORACLE DEBATE for a verse that is pressed, lay that reply whole in the same round, without the two marks: BLOCK 1 in the ANSWER: block of the link it is pressed against, and each further BLOCK straight after it, as a block of its own under that link and with no heading; where the [L1] verse of such a BLOCK is itself pressed, it stands under its own ANSWER: head. As Challenger in Round 3, BLOCK 1 stands in the MEANS block of that press, each further BLOCK straight after it; a BLOCK whose own [L1] verse is itself pressed stands in the MEANS block of that other press. Then quote the press, answer its own words at [L4], and state there how the pressed verse agrees with your link. Keep the reply whole in each later round where the verse is still pressed. In Round 4 lay only rows already laid. Each block holds at most six [L3] verses.';
// Item A10 of Part 11 (Wall 19827 A) adds to the end of the line.
const PART_11_LAST = PART_11.find((p) => p.item === 'A10')!;
const TEXT = LINE.replace(PART_11_LAST.now, () => PART_11_LAST.new);
const build = (oracle: string, father: boolean): any =>
  buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?', guardsText: 'GUARDS', conclusionsText: 'CONCLUSIONS', tensionsText: '', isBioFatherTopic: father,
    defenderProfile: oracle === 'defender' ? 'oracle' : 'plain', challengerProfile: oracle === 'challenger' ? 'oracle' : 'plain',
  } as any);

for (const [oracle, own, other] of [['defender', 'dsys', 'csys'], ['challenger', 'csys', 'dsys']]) {
  test(`P181 ORACLE_LAYING_LINE, the Oracle as ${oracle}`, () => {
    assert.equal(ORACLE_LAYING_LINE, TEXT);
    const page = build(oracle, true);
    if (oracle === 'challenger') return assert.ok(!page.csys.includes(TEXT.slice(0, 50)) && !page.dsys.includes(TEXT.slice(0, 50)), 'the Challenger has its own prompt (phase320)');
    assert.equal(page[own].split(TEXT).length, 2, 'once');
    assert.ok(page[own].includes(TEXT + "\n\nCONCLUSIONS"), 'its place');
    assert.ok(!page[other].includes(TEXT.slice(0, 50)), 'the plain side never reads it');
    assert.equal(build(oracle, false)[own].includes(TEXT), true, 'on another topic');
  });
}
