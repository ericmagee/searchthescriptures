/** NO in the acknowledgment with AGREE goes back once (Wall 19363 A 3, 19364). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGREE_AFTER_A_REFUSAL } from '../core/concede_repairs.ts';
import { validateConcedeAnswersVsAcknowledgment } from '../core/bad_testimony_dashboard.ts';
import { buildPhase2B3RuleText, formatPhase2ConcedeDefectLine } from '../prompts/panel_prompts.ts';

for (const n of ['OVERRIDE_KEYSTONE_FACT_ENABLED', 'OVERRIDE_TWO_APPROVERS_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED', 'JUDGES_LAYERS_RULE_ENABLED', 'DECISION_STATEMENTS_ENABLED', 'CIRCULAR_STEP_DRAFT5_ENABLED', 'RECON_ANSWERS_SHOWN_ENABLED']) process.env[n] = 'true';
const on = (yes = true): void => { if (yes) process.env.CONCEDE_REPAIRS_ENABLED = 'true'; else delete process.env.CONCEDE_REPAIRS_ENABLED; };
const ACTS = 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const ROMANS = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const LAYERS = { l1: `Acts 2:30 "${ACTS}"`, l2: 'osphys (G3751), the loin', l3: `Romans 1:3 "${ROMANS}"`, links: { l1: 'The oath is of the fruit of his loins.', l2: 'The word is of the body.', l3: 'The seed is according to the flesh.' }, l4: 'The step is drawn from the rows.' };

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const id = side === 'DEFENDER' ? 'D1' : 'C1';

  test(`CR-9 ${side}: NO in the acknowledgment with AGREE goes back once, on the first reply only`, () => {
    const check = (acks: string[], first = true, nums = [8]) =>
      validateConcedeAnswersVsAcknowledgment([{ id, answer: 'AGREE', layers: LAYERS } as any], nums.map((num, i) => ({ num, against: acks[i] })) as any, [{ id, side, source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: nums }], [], null, 'judge', first).defects;
    on();
    const [d] = check(['NO']);
    assert.equal(d.code, 'AGREE_WITH_ACK_NO');
    assert.match(formatPhase2ConcedeDefectLine(d), /answers NO on line 8, .*OVERRIDE with the ground and its layers, or AGREE with the reason the entry is right\./);
    assert.deepEqual(check(['YES']), []);
    assert.deepEqual(check(['NO'], false), [], 'the second reply is a full answer');
    assert.deepEqual(check(['NO', 'YES'], true, [8, 9]), [], 'a line that has YES still concedes the keystone');
    assert.equal(check(['NO', 'NO'], true, [8, 9]).length, 1);
    on(false);
    assert.deepEqual(check(['NO']), []);
    on();
  });
}

test('CR-10: the page sentence is the one of Wall 19363 A 3, and the live one with the switch off', () => {
  const live = 'An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.';
  on();
  for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
    const t = buildPhase2B3RuleText(role);
    assert.equal(t.split(AGREE_AFTER_A_REFUSAL).length, 2);
    assert.ok(!t.includes(live));
  }
  on(false);
  assert.ok(buildPhase2B3RuleText('judge').includes(live));
  assert.ok(!buildPhase2B3RuleText('judge').includes(AGREE_AFTER_A_REFUSAL));
  on();
});
