/** The withdrawn answer at the collision (Wall 18906 A 6, plan 18990). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withdrawnAnswerItems, wordsWithdrawn, WITHDRAWN_ANSWER_REPLY } from '../core/withdrawn_answer.ts';
import { applyReconsiderationAndOversight, resolveValidatedReconAcceptGrade } from '../core/verdict_ledger.ts';
import { buildReconsiderationUserPrompt, POSTURE_PART2 } from '../prompts/panel_prompts.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

const NAME = 'WITHDRAWN_ANSWER_AT_COLLISION_ENABLED';
async function on<T>(f: () => T | Promise<T>, value = 'true'): Promise<T> {
  const was = process.env[NAME];
  process.env[NAME] = value;
  try {
    return await f();
  } finally {
    if (was === undefined) delete process.env[NAME];
    else process.env[NAME] = was;
  }
}

const ANSWER = '**[L1]** Romans 1:3: "made of the seed of David according to the flesh;"\n**[L4]** So the line of David runs through his mother.';
const CLOSE = '# Close\n\n**"So the line of David runs through his mother."** CURED: I withdraw it.\n\nWhat stands is that he is of David\'s seed.\n\n## Next\n\nOther words.';
const debate = (p: 'CR' | 'DR', close = CLOSE): Record<string, string> => ({
  CR1: 'x', CR2: 'x', CR3: 'x', CR4: 'x', DR1: 'x', DR2: 'x', DR3: 'x', DR4: 'x',
  [`${p}3`]: `## LINK 5\n\n${ANSWER}\n\n## LINK 6\n\nMore.`,
  [`${p}4`]: close,
});
const checklist = (side: 'DEFENDER' | 'CHALLENGER'): any => ({
  defender_links: [{ id: 'D5', side: 'DEFENDER', num: 5, claim: 'a', is_keystone: true }],
  challenger_links: [{ id: 'C5', side: 'CHALLENGER', num: 5, claim: 'b', is_keystone: true }],
  pressed_verses: [{ id: 'V1', side, verse: 'Acts 2:30', means: 'He is the fruit of the loins.', target_link: 'D5' }],
  collisions: [
    { id: 'P1', target_side: side, def_link: 'D5', chal_link: 'C5', premise: 1, verse: 'Acts 2:30', verses: ['Acts 2:30', 'Romans 1:3'] },
    { id: 'P2', target_side: side, def_link: 'D5', chal_link: 'C5', premise: 2, verse: 'Luke 3:23', verses: ['Luke 3:23'] },
  ],
});
const LAYERS = {
  l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
  l2: 'osphys, G3751, "the loin, procreative power"',
  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
  l4: 'The verse sets the seed in the loins of David.',
  links: { l1: 'It names the loins as the source.', l2: 'The word is the procreative one.', l3: 'It says the same of the flesh.' },
};

test('the words are found in the withdrawing sentence, before it and in its list, and a denial finds none', () => {
  assert.deepEqual(wordsWithdrawn('**"So the line of David runs through his mother."** CURED: I withdraw it.'), ['So the line of David runs through his mother.']);
  assert.deepEqual(wordsWithdrawn('I also withdraw what hangs on it: "his line comes to him by her".'), ['his line comes to him by her']);
  assert.deepEqual(wordsWithdrawn('I withdraw the same claim where I laid it elsewhere:', '- [CR2] "his line comes to him by her"'), ['his line comes to him by her']);
  assert.deepEqual(wordsWithdrawn('I withdraw nothing. "his line comes to him by her" stands.'), []);
  assert.deepEqual(wordsWithdrawn('He wrote: "I withdraw it as a claim about that verse alone."'), []);
  assert.deepEqual(wordsWithdrawn('"his line comes to him by her" is the press. The row answers it. I withdraw it.'), []);
  assert.deepEqual(wordsWithdrawn('I withdraw "one short word".'), []);
});

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  test(`one item, only at the collision whose verse the answer stood under: ${side}`, async () => {
    const items = await on(() => withdrawnAnswerItems(debate(p), checklist(side)));
    assert.equal(items.length, 1);
    assert.equal(items[0].item_id, 'P1');
    assert.equal(items[0].link, side === 'DEFENDER' ? 'D5' : 'C5');
    assert.deepEqual(items[0].answer, { round: `${p}3`, text: ANSWER });
    assert.equal(items[0].withdrawal.round, `${p}4`);
    assert.ok(items[0].withdrawal.text.endsWith("What stands is that he is of David's seed."), 'what the side keeps is read beside it');
    assert.deepEqual(await on(() => withdrawnAnswerItems(debate(p), checklist(side)), 'false'), []);
    const other = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
    assert.deepEqual(await on(() => withdrawnAnswerItems(debate(p), checklist(other))), [], 'the press must stand against the side that withdrew');
    assert.deepEqual(await on(() => withdrawnAnswerItems(debate(p, 'I withdraw "words that stand in no round at all".'), checklist(side))), []);
  });
}

test('what is laid on the same verse in the round of the withdrawal is printed too', async () => {
  const now = '**[L1]** Romans 1:3: "made of the seed of David according to the flesh;"\n**[L4]** The seed is his by the promise.';
  const [item] = await on(() => withdrawnAnswerItems(debate('CR', `${CLOSE}\n\n## Romans\n\n${now}\n\n**[L1]** John 1:14: "And the Word was made flesh"`), checklist('DEFENDER')));
  assert.deepEqual(item.new_answers, [now]);
  assert.ok(buildReconsiderationUserPrompt([], false, false, undefined, null, null, [{ ...item, judge_grade: 'STANDS' }]).includes(`LAID IN THE SAME ROUND, [CR4]:\n${now}`));
});

test('the item prints the record and Commitment 7 by string, and names no grade but the judge\'s own', async () => {
  const [item] = await on(() => withdrawnAnswerItems(debate('CR'), checklist('DEFENDER')));
  const text = buildReconsiderationUserPrompt([], false, false, undefined, null, null, [{ ...item, judge_grade: 'UNDERDETERMINED' }]);
  const block = text.slice(text.indexOf('Commitment 7: "'), text.indexOf('RETURN STRICT JSON'));
  const signed = block.match(/^Commitment 7: "([\s\S]+?link agrees with\.)"/)?.[1] || '';
  assert.ok(signed.length > 400 && POSTURE_PART2.includes(signed));
  assert.ok(block.includes(WITHDRAWN_ANSWER_REPLY));
  assert.ok(block.includes('ITEM P1 (collision -- DEFENDER D5): YOUR GRADE = UNDERDETERMINED'));
  assert.ok(block.includes('- Acts 2:30: He is the fruit of the loins.') && block.includes(ANSWER));
  assert.doesNotMatch(block, /BROKEN|ENFORCER/i);
  assert.equal(buildReconsiderationUserPrompt([], true), buildReconsiderationUserPrompt([], true, false, undefined, null, null, []));
});

const ledger = (): any => ({
  links: [{ id: 'D5', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: LAYERS }],
  answer_checks: [],
  collisions: ['P1', 'P2'].map(id => ({ id, target_side: 'DEFENDER', def_link: 'D5', chal_link: null, verse: 'Acts 2:30', grade: 'UNDERDETERMINED', layers: { ...LAYERS, l4: 'old' } })),
});
const reply = (o: object): any => ({ item_id: 'P1', action: 'ACCEPT', own_grade: true, new_grade: 'UNDERDETERMINED', layers: LAYERS, ...o });

test('the judge\'s own grade is taken, the same or another; without layers nothing changes', () => {
  const run = (r: any) => applyReconsiderationAndOversight(ledger(), 'sol', { items: [] }, [r], []).ledger.collisions;
  const same = run(reply({}));
  assert.equal(same[0].grade, 'UNDERDETERMINED');
  assert.equal(same[0].layers?.l4, LAYERS.l4, 'a grade that is kept bears the new layers');
  const broken = run(reply({ new_grade: 'DEFENDER_LINK_BROKEN', pressed_verse: 'Acts 2:30 "of the fruit of his loins"', quoted_answer: 'What stands is that he is of David\'s seed.', why_not_fit: 'It names no carrier of the loins.' }));
  assert.equal(broken[0].grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(broken[1].grade, 'UNDERDETERMINED');
  const bare = run(reply({ new_grade: 'DEFENDER_LINK_BROKEN', layers: { l4: 'x' } }));
  assert.equal(bare[0].grade, 'UNDERDETERMINED');
  assert.equal(bare[0].layers?.l4, 'old');
  assert.equal(resolveValidatedReconAcceptGrade(reply({ new_grade: 'MEETS' }), undefined), null);
  assert.equal(resolveValidatedReconAcceptGrade({ ...reply({}), own_grade: undefined }, undefined), null, 'without the mark the Enforcer\'s item is still needed');
});

const outcome = (seat: string): any => ({ seat, role: 'panel', fam: 'openai', api_model: 'm', verdict_ledger: ledger(), conversation_messages: [], removed: false });
const checkpoint = (ref: any[]): any => ({
  run_token: 't', rounds: debate('CR'), canonical_checklist: checklist('DEFENDER'), central_enforcer_ref: { items: ref }, request: {},
  seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm' }], enforcer: null, reserve: null, alternates: [] }, bad_testimony_dashboard: null, call_costs: [], enforcer_log: [],
});
const ask = async (cp: any, answer: object) => {
  const sent: string[] = [];
  const t: any = { llm: { async call(r: any) { sent.push(r.messages.at(-1).content); return { text: JSON.stringify({ replies: [answer] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } } };
  return { sent, res: await runWaveBjReconPhaseForOutcomes(cp, [outcome('sol')], t) };
};

test('a judge whose grade equals the Enforcer\'s is asked; one that differs there gets the item of today alone', async () => {
  const agreed = [{ id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', layers: LAYERS, reason: 'r' }];
  await on(async () => {
    const { sent, res } = await ask(checkpoint(agreed), { item_id: 'P1', action: 'HOLD', layers: LAYERS });
    assert.equal(sent.length, 1);
    assert.equal(res.itemsSent, 1);
    assert.equal(res.repliesBySeat.sol[0].own_grade, true);
    assert.equal(res.repliesBySeat.sol[0].new_grade, 'UNDERDETERMINED', 'no grade given: the judge keeps its own');
    assert.equal(res.logs.find(l => l.rule === 'E-RECON')?.item, 'P1');
    assert.equal(res.logs.find(l => l.rule === 'E-WITHDRAWN-ANSWER')?.cure_status, 'SAME_GRADE');
    assert.doesNotMatch(sent[0], /ACCEPT|HOLD|Enforcer/, 'there is no grade to accept');
    const silent = await ask(checkpoint(agreed), { item_id: 'P9', new_grade: 'STANDS' });
    assert.equal(silent.res.logs.find(l => l.rule === 'E-WITHDRAWN-ANSWER')?.cure_status, 'MISSING');
    const link = { id: 'D5', kind: 'link', grade: 'CONCEDED', layers: LAYERS, reason: 'r' };
    const both = await ask(checkpoint([...agreed, link]), { item_id: 'P1', new_grade: 'STANDS', layers: LAYERS });
    assert.match(both.sent[0], /ITEM D5 \(link\)[\s\S]+ITEM P1 \(collision -- DEFENDER D5\)[\s\S]+In `replies`, for P1: \{"item_id":"P1","new_grade"/);
    assert.equal(both.res.logs.find(l => l.rule === 'E-WITHDRAWN-ANSWER')?.cure_reason, 'UNDERDETERMINED -> STANDS');
    const differs = await ask(checkpoint([{ ...agreed[0], grade: 'STANDS' }]), { item_id: 'P1', action: 'HOLD', layers: LAYERS });
    assert.ok(!differs.sent[0].includes('Commitment 7: "'));
    assert.equal(differs.res.repliesBySeat.sol[0].own_grade, undefined);
  });
  await on(async () => assert.equal((await ask(checkpoint(agreed), {})).sent.length, 0), 'false');
});
