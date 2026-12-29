/** The withdrawn answer at the collision (Wall 18906 A 6, plan 18990). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withdrawnAnswerItems, wordsWithdrawn, WITHDRAWN_ANSWER_MARKS, WITHDRAWN_ANSWER_REPLY } from '../core/withdrawn_answer.ts';
import { applyReconsiderationAndOversight, resolveValidatedReconAcceptGrade } from '../core/verdict_ledger.ts';
import { buildReconsiderationUserPrompt, POSTURE_PART2 } from '../prompts/panel_prompts.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

// These tests hold the rule on a break at a "MEETS" as it is without the builds on a break by meaning; phase315 and phase316 test those.
for (const n of ['BREAK_BY_MEANING_DEFENDER_ENABLED', 'BREAK_BY_MEANING_CHALLENGER_ENABLED']) delete process.env[n];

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
  // The list on the next lines, or below a blank line, in each form (Walls 19757 A 2, 19758 A 2).
  const two = ['his line comes to him by her', 'the line runs through his mother alone.'];
  for (const mark of ['- ', '* ', '\u2022 ', '1. ', '> ', '> - ', '', '**']) for (const tag of ['', '[CR2] ', '[DR3]: ']) {
    const list = two.map(q => `${mark}${tag}"${q}"${mark === '**' ? '**' : ''}`).join('\n');
    assert.deepEqual(wordsWithdrawn(`I withdraw:\n${list}`), two, list);
    assert.deepEqual(wordsWithdrawn(`I withdraw the same claim where I laid it elsewhere:\n${list}\nWhat stands is the row: "the child is of the seed of David".`), two, list);
    assert.deepEqual(wordsWithdrawn('I withdraw:', list), two, list);
    assert.deepEqual(wordsWithdrawn(`I withdraw nothing:\n${list}`), []);
    assert.deepEqual(wordsWithdrawn(`These stand:\n${list}`), []);
  }
  assert.deepEqual(wordsWithdrawn(`I withdraw:\n- "${two[0]}"`, `"${two[1]}"\nLAYERS SHOWN.`), [two[0]], 'the next entry is not in the list');
  assert.deepEqual(wordsWithdrawn('I withdraw it for this reason:', `"${two[1]}"\nThat row stands.`), []);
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
  assert.ok(buildReconsiderationUserPrompt([], false, false, undefined, null, null, [{ ...item, judge_grade: 'STANDS', own_marks: {} }]).includes(`LAID IN THE SAME ROUND, [CR4]:\n${now}`));
});

test('the item prints the record and Commitment 7 by string, and names no grade but the judge\'s own', async () => {
  const [item] = await on(() => withdrawnAnswerItems(debate('CR'), checklist('DEFENDER')));
  const text = buildReconsiderationUserPrompt([], false, false, undefined, null, null, [{ ...item, judge_grade: 'UNDERDETERMINED', own_marks: { V1: 'MEETS' } }]);
  const block = text.slice(text.indexOf('### Commitment 7. '), text.indexOf('RETURN STRICT JSON'));
  const signed = POSTURE_PART2.slice(POSTURE_PART2.indexOf('### Commitment 7. '), POSTURE_PART2.indexOf('### Commitment 8. ')).trim();
  assert.ok(signed.length > 1500 && block.startsWith(`${signed}\n\n${WITHDRAWN_ANSWER_REPLY}\n\n${WITHDRAWN_ANSWER_MARKS}\n\n`));
  assert.ok(block.includes('ITEM P1 (collision -- DEFENDER D5): YOUR GRADE = UNDERDETERMINED'));
  assert.ok(block.includes('- V1 Acts 2:30: He is the fruit of the loins. -- YOUR GRADE = MEETS') && block.includes(ANSWER));
  assert.doesNotMatch(block.slice(signed.length), /BROKEN|ENFORCER/i);
  assert.equal(buildReconsiderationUserPrompt([], true), buildReconsiderationUserPrompt([], true, false, undefined, null, null, []));
});

const ledger = (): any => ({
  links: [{ id: 'D5', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: LAYERS }],
  answer_checks: [],
  collisions: ['P1', 'P2'].map(id => ({ id, target_side: 'DEFENDER', def_link: 'D5', chal_link: null, verse: 'Acts 2:30', grade: 'UNDERDETERMINED', layers: { ...LAYERS, l4: 'old' } })),
});
const SAID = 'What stands is that he is of the seed of David.';
const reply = (o: object): any => ({ item_id: 'P1', action: 'ACCEPT', own_grade: 'collision', new_grade: 'UNDERDETERMINED', reason: SAID, layers: LAYERS, ...o });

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
    const { sent, res } = await ask(checkpoint(agreed), { item_id: 'P1', action: 'HOLD', statement: SAID, layers: LAYERS });
    assert.equal(sent.length, 1);
    assert.equal(res.itemsSent, 1);
    assert.equal(res.repliesBySeat.sol[0].own_grade, 'collision');
    assert.equal(res.repliesBySeat.sol[0].new_grade, 'UNDERDETERMINED', 'no grade given: the judge keeps its own');
    assert.equal(res.logs.find(l => l.rule === 'E-RECON')?.item, 'P1');
    assert.equal(res.logs.find(l => l.rule === 'E-WITHDRAWN-ANSWER')?.cure_status, 'SAME_GRADE');
    assert.doesNotMatch(sent[0], /ACCEPT|HOLD|Enforcer/, 'there is no grade to accept');
    const silent = await ask(checkpoint(agreed), { item_id: 'P9', new_grade: 'STANDS' });
    assert.equal(silent.res.logs.find(l => l.rule === 'E-WITHDRAWN-ANSWER')?.cure_status, 'MISSING');
    const link = { id: 'D5', kind: 'link', grade: 'CONCEDED', layers: LAYERS, reason: 'r' };
    const both = await ask(checkpoint([...agreed, link]), { item_id: 'P1', new_grade: 'STANDS', statement: SAID, layers: LAYERS });
    assert.match(both.sent[0], /ITEM D5 \(link\)[\s\S]+ITEM P1 \(collision -- DEFENDER D5\)[\s\S]+In `replies`, for P1: \{"item_id":"P1","new_grade"/);
    assert.equal(both.res.logs.find(l => l.rule === 'E-WITHDRAWN-ANSWER')?.cure_reason, 'UNDERDETERMINED -> STANDS');
    const differs = await ask(checkpoint([{ ...agreed[0], grade: 'STANDS' }]), { item_id: 'P1', action: 'HOLD', statement: SAID, layers: LAYERS });
    assert.ok(!differs.sent[0].includes('### Commitment 7. '));
    assert.equal(differs.res.repliesBySeat.sol[0].own_grade, undefined);
  });
  await on(async () => assert.equal((await ask(checkpoint(agreed), {})).sent.length, 0), 'false');
});

/** The one judge of a debate whose own mark on the pressed answer is MEETS; `answers` are its replies in turn. */
const askMarked = async (answers: object[]) => {
  const cp = checkpoint([]);
  const o = outcome('sol');
  o.verdict_ledger.answer_checks = [{ id: 'V1', side: 'DEFENDER', verse: 'Acts 2:30', grade: 'MEETS', layers: LAYERS }];
  const sent: string[] = [];
  const t: any = { llm: { async call(r: any) { sent.push(r.messages.at(-1).content); return { text: JSON.stringify(answers[Math.min(sent.length, answers.length) - 1]), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } } };
  const res = await runWaveBjReconPhaseForOutcomes(cp, [o], t, Date.now() + 600_000);
  const out = applyReconsiderationAndOversight(o.verdict_ledger, 'sol', { items: [] }, res.repliesBySeat.sol, [], undefined, { rounds: cp.rounds, checklist: cp.canonical_checklist } as any, { oversightFindingsToJudgeOnly: true });
  return {
    sent,
    replies: res.repliesBySeat.sol,
    grades: [out.ledger.collisions[0].grade, out.ledger.answer_checks[0].grade],
    log: Object.fromEntries(res.logs.filter(l => l.rule === 'E-WITHDRAWN-ANSWER').map(l => [l.item, l.cure_status])),
  };
};
const KEPT = "What stands is that he is of David's seed.";
const BREAK = { item_id: 'P1', new_grade: 'DEFENDER_LINK_BROKEN', pressed_verse: 'Acts 2:30 "of the fruit of his loins, according to the flesh"', quoted_answer: KEPT, why_not_fit: 'It names no carrier of the loins.', layers: LAYERS };
const MARK = { item_id: 'V1', new_grade: 'MISSES', quoted_answer: KEPT, statement: SAID, layers: LAYERS };

test('the judge may change its own mark and the collision in one reply; the mark is entered first', async () => {
  await on(async () => {
    const both = await askMarked([{ replies: [BREAK, MARK] }]);
    assert.equal(both.sent.length, 1);
    assert.deepEqual(both.grades, ['DEFENDER_LINK_BROKEN', 'MISSES']);
    assert.deepEqual(both.log, { P1: 'NEW_GRADE', V1: 'NEW_GRADE' });
  });
});

test('a refused grade goes back once, and the judge is told which of the two was refused and why', async () => {
  await on(async () => {
    const alone = await askMarked([{ replies: [BREAK] }, { links: [], answer_checks: [{ ...MARK, id: 'V1', grade: 'MISSES' }], collisions: [] }]);
    assert.equal(alone.sent.length, 2);
    assert.match(alone.sent[1], /1\. ITEM P1 \[INTERNAL_CONTRADICTION\]: P1 breaks DEFENDER on Acts 2:30/);
    assert.ok(alone.sent[1].includes(`2. ITEM V1 [INTERNAL_CONTRADICTION]: ${WITHDRAWN_ANSWER_MARKS}`));
    assert.deepEqual(alone.grades, ['DEFENDER_LINK_BROKEN', 'MISSES'], 'the break given before is tried again with the new mark');

    const bare = await askMarked([{ replies: [BREAK, { ...MARK, layers: { l4: 'x' } }] }, { answer_checks: [{ ...MARK, id: 'V1', grade: 'MISSES' }] }]);
    assert.match(bare.sent[1], /ITEM V1 \[MISSING_FOUR_PARTS\]: fewer than 2 substantive lower layers/);
    assert.match(bare.sent[1], /ITEM P1 \[INTERNAL_CONTRADICTION\]/);
    assert.deepEqual(bare.grades, ['DEFENDER_LINK_BROKEN', 'MISSES']);

    const kept = await askMarked([{ replies: [BREAK] }]);
    assert.equal(kept.sent.length, 2, 'one return, no more');
    assert.deepEqual(kept.grades, ['UNDERDETERMINED', 'MEETS']);
    assert.deepEqual(kept.log, { P1: 'REFUSED' });
  });
});

test('UNANSWERED is offered only where the sheet check would enter it: no answer block stands at the verse', async () => {
  const form = async (verse: string) => {
    const cl = checklist('DEFENDER');
    cl.pressed_verses[0].verse = verse;
    const [item] = await on(() => withdrawnAnswerItems(debate('CR'), cl));
    return buildReconsiderationUserPrompt([], false, false, false, null, null, [{ ...item, judge_grade: 'UNDERDETERMINED', own_marks: { V1: 'MEETS' } }]);
  };
  assert.match(await form('Romans 1:3'), /\{"item_id":"V1","new_grade":"MEETS\|MISSES","quoted_answer"/);
  assert.match(await form('Acts 2:30'), /\{"item_id":"V1","new_grade":"MEETS\|MISSES\|UNANSWERED","quoted_answer"/);
});

test('a return that gives only what was missing keeps the rest of the first reply, for the collision and for the mark (Wall 19340 C)', async () => {
  await on(async () => {
    // The mark lacks its layers; the return brings them alone. The break is named by its reason alone and keeps its grade and layers.
    const r = await askMarked([{ replies: [BREAK, { ...MARK, layers: { l4: 'x' } }] }, { replies: [{ item_id: 'P1', reason: 'It names no carrier.' }, { item_id: 'V1', layers: LAYERS }] }]);
    assert.match(r.sent[1], /ITEM V1 \[MISSING_FOUR_PARTS\]/);
    assert.match(r.sent[1], /ITEM P1 /);
    assert.deepEqual(r.grades, ['DEFENDER_LINK_BROKEN', 'MISSES']);
    assert.deepEqual(r.log, { P1: 'NEW_GRADE', V1: 'NEW_GRADE' });
    // A grade given in the return takes the place of the first.
    const other = await askMarked([{ replies: [BREAK, { ...MARK, layers: { l4: 'x' } }] }, { replies: [{ item_id: 'V1', new_grade: 'MEETS', layers: LAYERS }, { item_id: 'P1', new_grade: 'STANDS', statement: SAID, layers: LAYERS }] }]);
    assert.deepEqual(other.grades, ['STANDS', 'MEETS']);
  });
});

test('a return that changes the grade carries nothing of the first argument over, for the collision and for the mark (Wall 19391 A)', async () => {
  const was = process.env.DECISION_STATEMENTS_ENABLED;
  try {
    for (const value of ['true', 'false']) {
      process.env.DECISION_STATEMENTS_ENABLED = value;
      await on(async () => {
        const first = { replies: [{ ...BREAK, statement: 'The words are broken off from the loins.', layers: { l4: 'x' } }, { ...MARK, layers: { l4: 'x' } }] };
        const bare = await askMarked([first, { replies: [{ item_id: 'P1', new_grade: 'STANDS' }, { item_id: 'V1', new_grade: 'UNANSWERED' }] }]);
        assert.deepEqual(bare.grades, ['UNDERDETERMINED', 'MEETS'], 'another grade without its own layers is refused');
        const P1 = bare.replies.find((r: any) => r.item_id === 'P1');
        assert.deepEqual([P1.new_grade, P1.reason, P1.pressed_verse, P1.quoted_answer, P1.why_not_fit, P1.layers?.l1], ['STANDS', undefined, undefined, undefined, undefined, undefined]);
        // With its layers and no statement: refused where a statement is asked for, as before.
        const noWord = await askMarked([first, { replies: [{ item_id: 'P1', new_grade: 'STANDS', layers: LAYERS }, { item_id: 'V1', layers: LAYERS }] }]);
        assert.deepEqual(noWord.grades, [value === 'true' ? 'UNDERDETERMINED' : 'STANDS', 'MISSES']);
        const whole = await askMarked([first, { replies: [{ item_id: 'P1', new_grade: 'STANDS', statement: SAID, layers: LAYERS }, { item_id: 'V1', layers: LAYERS }] }]);
        assert.deepEqual(whole.grades, ['STANDS', 'MISSES']);
        const same = await askMarked([first, { replies: [{ item_id: 'P1', new_grade: 'defender_link_broken', layers: LAYERS }, { item_id: 'V1', new_grade: 'MISSES', layers: LAYERS }] }]);
        assert.deepEqual(same.grades, ['DEFENDER_LINK_BROKEN', 'MISSES'], 'the same grade keeps the rest of the first reply');
      });
    }
  } finally {
    if (was === undefined) delete process.env.DECISION_STATEMENTS_ENABLED;
    else process.env.DECISION_STATEMENTS_ENABLED = was;
  }
});

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const)
  for (const head of ['### ANSWER: Acts 2:30 and Luke 1:27', 'MEANS: "He is the fruit of the loins."', '**ANSWER: Acts 2:30**\nMEANS: "He is the fruit of the loins."', '### ANSWER: Acts 2:30\nI take it as it stands.\nMEANS: "He is the fruit of the loins."'])
    test(`under the head "${head.split('\n').map(h => h.slice(0, 6)).join(' + ')}" every set of layers is printed, with its head: ${side} (Wall 19438 C 2)`, async () => {
      const first = '[L1] Acts 2:30: "of the fruit of his loins"\n[L4] The first step.';
      const third = '[L1] Luke 1:27: "of the house of David"\n[L4] The last step.';
      const whole = [head, first, '', ANSWER, '', '---', third].join('\n');
      const lines = (s: string): string => s.split('\n').filter(l => l && l !== '---').join('\n');
      const rounds = { ...debate(p), [`${p}3`]: `## The answers\n\n[L1] Mark 1:1: "The beginning"\n\n${whole}\n\n### ANSWER: Mark 1:2\n[L1] Mark 1:2: "Behold"`, [`${p}4`]: `${CLOSE}\n\n${head}\n${first}\n\n${third}` };
      const [item] = await on(() => withdrawnAnswerItems(rounds, checklist(side)));
      assert.deepEqual([item.answer.round, lines(item.answer.text)], [`${p}3`, lines(whole)]);
      assert.deepEqual(item.new_answers.map(lines), [`${head}\n${first}\n${third}`]);
    });

test('an answer is found by its head where a MEANS line stands between and the [L1] is another verse (Wall 19449 WA-1)', async () => {
  const cl = checklist('DEFENDER');
  cl.collisions = [{ ...cl.collisions[0], verse: 'Luke 1:27', verses: ['Luke 1:27'] }];
  const whole = `### ANSWER: Luke 1:27\nMEANS: "It names the house of the man."\n${ANSWER}`;
  const [item] = await on(() => withdrawnAnswerItems({ ...debate('CR'), CR3: `x\n\n${whole}` }, cl));
  assert.equal(item.answer.text, whole);
});
