/** A decision whose only ground is that no verse states the point goes back once, both sides alike (Wall 18906 B 6). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { decisionsGroundedOnSilence, onlyGroundIsSilence, SILENCE_IS_NO_GROUND } from '../core/silence_ground.ts';
import { isWeighFirstFormDefect, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { buildVerdictLedgerRetryUserPrompt, POSTURE_PART2 } from '../prompts/panel_prompts.ts';

const CODE = 'SILENCE_IS_THE_ONLY_GROUND';

test('P177-1: the words sent are the sentence of the page, unchanged', () => {
  assert.equal(POSTURE_PART2.split(SILENCE_IS_NO_GROUND).length, 2);
});

test('P177-2: silence alone is seen; any other ground beside it leaves the decision alone', () => {
  for (const alone of [
    'No row states espousal knowing.', 'The text nowhere narrates the act; conceded.', "No witness's own words state it, so the link fails.",
    'The sign rows do not state an exception to father-house pedigree reckoning.', 'The act is unstated.', 'The begetting is not narrated.',
    'Husband wife plus pattern states no espousal relations; conceded.', 'The rows do not expressly say so.', 'Matthew 1:25 does not state the act before the taking.', 'Matthew 1:18-19 does not narrate his begetting; Luke 1:35 never says it.',
    'Matthew 1:23 says nothing of the act.', 'The row is silent on the act.', 'The text says nothing of a man.', 'It is not stated.', 'Luke 1:35 and Matthew 1:18 are silent on it.', 'Matthew 1:18 and 1:20 do not state it.', 'Matthew 1:18, 1:20 and 1:25 say nothing of it.', 'The verse remains silent.', 'Matthew 1:23 is altogether silent on the act.', 'Matthew 1:18 clearly says nothing of it.', 'The rows are still silent on it.',
    'Romans 1:3 and Acts 2:30 do not state it.', 'Matthew 1:18, 20 do not state the act.', 'The verse says nothing more of the act.', 'The verses remain silent on it.', 'Song of Solomon 6:8, Isaiah 7:14 and 1 Corinthians 7:34 do not say so.',
  ]) assert.equal(onlyGroundIsSilence([undefined, alone]), true, alone);
  for (const more of [
    'No row states espousal knowing; assumes father, so CIRCULAR maps to UNFOOTED_L4.', 'No row states it; conceded by count, grade CONCEDED.',
    'Matthew 1:25 does not state the act before the taking, and Genesis 4:1 has the knowing first.', 'Matthew 1:25 says he knew her not.', 'The row says nothing of the act, and its [L2] gloss does not lead to the step.', 'Matthew 1:23 is silent on the act; Genesis 4:1 has the knowing before the conceiving.', 'The word is not stated of the act, but of the taking at Matthew 1:24.', 'Romans 1:3 and Acts 2:30 tell of his seed, and Luke 1:35 does not state it.', "'without knowing' is not stated by the command, and the whence claim survives.",
    'Kingdom scope does not meet stated condition that the nation turn from evil.', 'The rows place the birth of the child in the house of David.', "The withdrawal removes an unstated route, not the keystone's own evidence.",
    'The link says nothing that the verse denies.', 'The gloss of G435 says nothing of an espousal, for it reads "a man".', 'Zacharias was silent until John was born.', 'The Defender was silent on this press.', 'The text is not silent on his lineage.', 'The text is never silent about the seed.', 'The verse says be silent before the LORD.',
    'The verse does not remain silent on it.', 'Scripture never remains silent on it.', 'The text cannot stay silent on it.', 'The text is hardly silent on it.', 'The record says that Zacharias was silent.', 'The text says nothing more than seed.', 'The row says nothing less than full Davidic seed.', 'The witness tells nothing false.', 'Romans 1:3 says nothing less than seed.',
    'Scripture, read precept upon precept, does not give a father of this child.', '',
  ]) assert.equal(onlyGroundIsSilence([more]), false, more);
  assert.equal(onlyGroundIsSilence(['The act is unstated.', 'The pressed verse excludes the link.']), false, 'one field gives another ground');
});

const layers = (l4: string) => ({ l1: 'Numbers 1:2 "Take ye the sum"', l2: 'ab (H1), father', l3: 'Numbers 1:18', l4, links: { l1: 'The press rests on it.', l2: 'The word names him.', l3: 'It says the same.' } });
const L4 = 'No row states the begetting.';
const sheet = (d: string, side: string): any => ({
  links: [{ id: `${d}1`, side, status: 'UNFOOTED_L4', layers: layers(L4) }, { id: `${d}2`, side, status: 'STANDS', layers: layers(L4) }, { id: `${d}3`, side, status: 'CONCEDED', layers: layers(L4) }],
  answer_checks: [{ id: 'V1', side, verse: 'Numbers 1:2', grade: 'MISSES', layers: layers(L4) }, { id: 'V2', side, verse: 'Numbers 1:3', grade: 'UNANSWERED', layers: layers(L4) }],
  collisions: [{ id: 'P1', target_side: side, def_link: 'D1', chal_link: 'C1', verse: 'Numbers 1:2', grade: 'UNDERDETERMINED', layers: layers(L4) }],
});

for (const [d, side] of [['D', 'DEFENDER'], ['C', 'CHALLENGER']]) {
  test(`P177-3 ${side}: one rule for every grade; no answer and a concede by count are grounds of their own`, () => {
    const ids = (l: any) => decisionsGroundedOnSilence(l).map(x => x.item_id);
    assert.deepEqual(ids(sheet(d, side)), [`${d}1`, `${d}2`, `${d}3`, 'V1', 'P1']);
    assert.deepEqual(ids({ ...sheet(d, side), concede_answers: [{ id: `${d}3`, answer: 'AGREE' }] }), [`${d}1`, `${d}2`, 'V1', 'P1']);
  });

  test(`P177-4 ${side}: the switch, the send-back, and no judge is removed for it`, () => {
    const was = process.env.SILENCE_NOT_A_GROUND_ENABLED;
    const found = () => validateJudgeLedger(sheet(d, side), {}).defects.filter(x => x.code === CODE);
    process.env.SILENCE_NOT_A_GROUND_ENABLED = 'false';
    assert.equal(found().length, 0);
    process.env.SILENCE_NOT_A_GROUND_ENABLED = 'true';
    const defects = found();
    if (was === undefined) delete process.env.SILENCE_NOT_A_GROUND_ENABLED;
    else process.env.SILENCE_NOT_A_GROUND_ENABLED = was;
    assert.equal(defects.length, 5);
    assert.ok(defects.every(isWeighFirstFormDefect), 'recorded after the one send-back, never a ground to remove a judge or refuse a grade');
    assert.ok(buildVerdictLedgerRetryUserPrompt(defects, true).includes(`1. ${d}1: ${SILENCE_IS_NO_GROUND}`));
  });
}
