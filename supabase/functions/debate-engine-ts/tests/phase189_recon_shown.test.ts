/** The Reconsideration page with the whole answer beside each grade (Walls 19052, 19055 B, 19060 B, 19062 C). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerBlocks, formatReconPrints, linkBlocks, RECON_SHOWN_WORDS, reconPrints, reconShownFaults } from '../core/recon_shown.ts';
import { reconStepWords } from '../core/signed_words.ts';
import { reconWordsDraft3 } from '../core/circular_draft3.ts';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { buildReconsiderationUserPrompt } from '../prompts/panel_prompts.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

const NAME = 'RECON_ANSWERS_SHOWN_ENABLED';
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
const HOLD_LINE = '- `HOLD`: keep your grade ONLY by directly refuting';
const MEANS = 'The Holy Ghost acts upon the mother, and he brings the conception.';
const FIRST = 'The verb is the verb of power given to witnesses.';
const SECOND = 'The angel tells God\'s part and at once adds Elisabeth.';
const SIDES = [['DEFENDER', 'CR', 'DR', 'D1'], ['CHALLENGER', 'DR', 'CR', 'C1']] as const;
const debate = (p: string, q: string): Record<string, string> => ({
  CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x', CR4: 'x', DR4: 'x',
  [`${p}2`]: `## Answers\n\nLuke 1:35 is named here in passing.\n\n### Answer to Luke 1:35\n\n[L4] ${FIRST}`,
  [`${p}3`]: [
    '## LINK 1 (premise 1): SUPPORTED', '', '[L1] Luke 1:34: "seeing I know not a man?"', '[L3] Luke 1:36: "she hath also conceived a son"', '[L4] The two rows stand together, for both women ask how.', '',
    '### The other row', '', '[L1] Romans 1:3: "made of the seed of David"', '[L4] He is of that seed.', '',
    '## CHALLENGER\'S UNSUPPORTED-L4 PREMISES', '', '1. LINK 1: "x"', '',
    `MEANS [${q}2] LINK 1: "${MEANS}"`, `[L1] Luke 1:36: "also"`, `[L4] ${SECOND}`,
  ].join('\n'),
  [`${q}3`]: '## LINK 1 (premise 1): SUPPORTED\n\n[L1] Luke 1:35: "The Holy Ghost shall come upon thee"\n[L4] The other side speaks here.',
});
const checklist = (side: string): any => ({
  defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }],
  challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }, { id: 'CK', side: 'CHALLENGER', num: 2, claim: 'The last line.', is_keystone: true }],
  pressed_verses: [{ id: 'V1', side, verse: 'Luke 1:35', means: MEANS, target_link: 'D1' }],
  collisions: [{ id: 'P1', target_side: side, def_link: 'D1', chal_link: 'C1', premise: 1, verse: 'Luke 1:35', verses: ['Luke 1:35'] }],
});
const ask = (kind: any, item_id: string, judge_grade: string, enforcer_grade: string) => ({ kind, item_id, judge_grade, enforcer_grade });

for (const [side, p, q, link] of SIDES) {
  const rounds = debate(p, q);
  const cl = checklist(side);
  const one = (a: ReturnType<typeof ask>) => on(() => reconPrints(rounds, cl, [a])[0]);

  test(`the answers from every round, and no passing mention: ${side}`, () => {
    const found = answerBlocks(rounds, side, 'Luke 1:35', MEANS);
    assert.deepEqual(found.map(b => b.round), [`${p}2`, `${p}3`]);
    assert.ok(found[0].text.includes(FIRST) && !found[0].text.includes('in passing'));
    assert.ok(found[1].text.includes(SECOND), 'the block whose MEANS quotes the press');
  });

  test(`a link's block ends before the list of the other side's premises: ${side}`, async () => {
    const [b] = linkBlocks(rounds, cl, link);
    assert.ok(b.text.includes('The two rows stand together') && b.text.includes('He is of that seed.') && !b.text.includes('UNSUPPORTED'));
    assert.deepEqual(linkBlocks(rounds, cl, 'CK'), [{ side: 'CHALLENGER', round: 'DR1', text: 'The last line.' }]);
  });

  test(`at a collision the pressed side is printed, the other only where a grade of either breaks its link: ${side}`, async () => {
    const other = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
    assert.deepEqual((await one(ask('collision', 'P1', 'UNDERDETERMINED', `${side}_LINK_BROKEN`))).sides, [side]);
    assert.deepEqual((await one(ask('collision', 'P1', 'UNDERDETERMINED', `${other}_LINK_BROKEN`))).sides, ['DEFENDER', 'CHALLENGER']);
    assert.deepEqual((await one(ask('collision', 'P1', `${other}_LINK_BROKEN`, 'UNDERDETERMINED'))).sides, ['DEFENDER', 'CHALLENGER']);
  });

  test(`what code checks on an answer: ${side}`, async () => {
    const x = await one(ask('answer_check', 'V1', 'MEETS', 'MISSES'));
    const s = { means: `"${MEANS}"`, part: 'he brings the conception', words: `[${p}3] "${SECOND}"`, verse: 'Luke 1:35 "shall come upon thee"' };
    const faults = (grade: string, o: object = {}) => reconShownFaults(x, grade, [{ ...s, ...o }], rounds);
    assert.deepEqual(faults('MISSES'), []);
    assert.deepEqual(faults('MEETS', { verse: '' }), []);
    assert.deepEqual(faults('MISSES', { words: 'NO SENTENCE', verse: '' }), []);
    assert.deepEqual(reconShownFaults(x, 'UNANSWERED', [], rounds), []);
    assert.match(faults('MEETS', { words: 'NO SENTENCE' })[0], /no sentence of the answer is quoted/);
    assert.match(faults('MISSES', { words: '"The other side speaks here."' })[0], /do not stand in the answer/);
    assert.match(faults('MISSES', { part: 'the cause' })[0], /no part of the MEANS line/);
    assert.match(faults('MISSES', { verse: '' })[0], /that rule against the sentence/);
    assert.deepEqual(reconShownFaults(x, 'MISSES', [], rounds), ['`shown` is not given']);
  });

  test(`what code checks on a link and on a broken link: ${side}`, async () => {
    const unfooted = await one(ask('link', link, 'STANDS', 'UNFOOTED_L4'));
    const l1 = { layer: '[L1]', words: `[${p}3] "seeing I know not a man?"`, link: '"for both women ask how"' };
    const l3 = { layer: '[L3]', words: '"she hath also conceived a son"', link: 'NO LINK' };
    for (const grade of ['STANDS', 'UNFOOTED_L4']) {
      assert.deepEqual(reconShownFaults(unfooted, grade, [l1, l3], rounds), [], 'ACCEPT and HOLD are shown alike');
      assert.deepEqual(reconShownFaults(unfooted, grade, [l1], rounds), ['the [L3] of the block is not quoted']);
      assert.match(reconShownFaults(unfooted, grade, [{ ...l1, link: '' }, l3], rounds)[0], /the link from \[L1\]/);
      assert.deepEqual(reconShownFaults(unfooted, grade, [{ layer: 'CIRCULAR STEP', words: '"He is of that seed."' }], rounds), []);
    }
    const conceded = await one(ask('link', link, 'STANDS', 'CONCEDED'));
    assert.deepEqual(reconShownFaults(conceded, 'STANDS', [{ layer: 'OWN WORDS', words: `[${p}2] "${FIRST}"` }], rounds), []);
    assert.deepEqual(reconShownFaults(conceded, 'CONCEDED', [{ layer: 'OWN WORDS', words: '"The other side speaks here."' }], rounds), ["the side's own words are not quoted"]);
    const broken = await one(ask('collision', 'P1', 'UNDERDETERMINED', `${side}_LINK_BROKEN`));
    const step = { step: `[${p}2] "${FIRST}"`, verse: 'Luke 1:35 "shall come upon thee"' };
    assert.deepEqual(reconShownFaults(broken, `${side}_LINK_BROKEN`, [step], rounds), []);
    assert.deepEqual(reconShownFaults(broken, 'UNDERDETERMINED', [], rounds), []);
    assert.equal(reconShownFaults(broken, `${side}_LINK_BROKEN`, [{ step: 'words of no one', verse: '' }], rounds).length, 2);
  });

  const LAYERS = { l1: 'Luke 1:35 "The Holy Ghost shall come upon thee"', l2: 'eperchomai, G1904, "to supervene"', l3: 'Acts 1:8 "after that the Holy Ghost is come upon you"', l4: 'The step stands on the rows.', links: { l1: 'It says so.', l2: 'It says so.', l3: 'It says so.' } };
  const run = async (answers: any[], value = 'true') => {
    const items = [{ id: 'V1', kind: 'answer_check', side, verse: 'Luke 1:35', grade: 'MISSES', layers: LAYERS, reason: 'x' }];
    const cp: any = { run_token: 't', rounds, canonical_checklist: cl, central_enforcer_ref: { items }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
    const seat = (name: string, grade: string): any => ({ seat: name, role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: { links: [], answer_checks: [{ id: 'V1', side, verse: 'Luke 1:35', grade, layers: { ...LAYERS, l4: 'first' } }], collisions: [] } });
    const me = seat('sol', 'MEETS');
    const sent: string[] = [];
    const t: any = { llm: { async call(r: any) {
      sent.push(r.messages.at(-1).content);
      const a = answers[Math.min(sent.length, answers.length) - 1];
      if (a instanceof Error) throw a;
      return { text: JSON.stringify(a), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
    } } };
    const res = await on(() => runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', 'MISSES')], t, Date.now() + 600_000), value);
    const [reply] = res.repliesBySeat.sol;
    const out = applyReconsiderationAndOversight(me.verdict_ledger, 'sol', { items } as any, res.repliesBySeat.sol, [], undefined, { rounds, checklist: cl } as any, { oversightFindingsToJudgeOnly: true });
    return { sent, reply, check: out.ledger.answer_checks[0], log: res.logs.filter(l => l.rule === 'E-RECON-SHOWN') };
  };
  const shown = [{ means: MEANS, part: 'he brings the conception', words: `"${SECOND}"`, verse: 'Luke 1:35 "shall come upon thee"' }];
  const bare = { item_id: 'V1', action: 'ACCEPT', new_grade: 'MISSES', quoted_answer: SECOND, layers: LAYERS, reason: 'The sentence brings the conception.' };

  test(`shown at first goes nowhere; not shown goes back once, in either form, and is then taken: ${side}`, async () => {
    const first = await run([{ replies: [{ ...bare, shown }] }]);
    assert.deepEqual([first.sent.length, first.check.grade, first.log[0].cure_status], [1, 'MISSES', 'SHOWN']);
    assert.ok(first.sent[0].includes(reconStepWords(reconWordsDraft3(RECON_SHOWN_WORDS))) && first.sent[0].includes(FIRST) && first.sent[0].includes(SECOND) && !first.sent[0].includes(HOLD_LINE));
    for (const back of [{ replies: [{ ...bare, shown }] }, { answer_checks: [{ id: 'V1', grade: 'MISSES', shown }] }, { replies: [{ item_id: 'V1', shown }] }]) {
      const r = await run([{ replies: [bare] }, back]);
      assert.deepEqual([r.sent.length, r.check.grade, r.log[0].cure_status], [2, 'MISSES', 'SHOWN']);
      assert.match(r.sent[1], /ITEM V1 \[MISSING_FOUR_PARTS\]: `shown` is not given/);
    }
  });

  test(`after one return without the quotes the first grade stands, with its own layers: ${side}`, async () => {
    for (const back of [{ replies: [bare] }, new Error('socket hang up'), { replies: [] }]) {
      const r = await run([{ replies: [bare] }, back]);
      assert.deepEqual([r.sent.length, r.check.grade, r.check.layers?.l4, r.log[0].cure_status], [2, 'MEETS', 'first', 'FIRST_GRADE_STANDS']);
      assert.deepEqual([r.reply.action, r.reply.reason], ['HOLD', undefined], 'the reason for the refused grade is not carried on');
    }
    const held = await run([{ replies: [bare] }, { answer_checks: [{ id: 'V1', grade: 'MEETS', shown: [{ ...shown[0], verse: '' }] }] }]);
    assert.deepEqual([held.check.grade, held.reply.action, held.log[0].cure_status], ['MEETS', 'HOLD', 'SHOWN']);
  });

  test(`NO SENTENCE is never sent back, and stands in the log with the MEANS line and the answer: ${side}`, async () => {
    const r = await run([{ replies: [{ ...bare, shown: [{ ...shown[0], words: 'NO SENTENCE' }] }] }]);
    assert.deepEqual([r.sent.length, r.check.grade, r.log[0].cure_status], [1, 'MISSES', 'NO_SENTENCE']);
    assert.ok(r.log[0].cure_reason!.includes(MEANS) && r.log[0].cure_reason!.includes(SECOND));
  });

  test(`with the switch off the page and the grade are as they were: ${side}`, async () => {
    const r = await run([{ replies: [bare] }], 'false');
    assert.deepEqual([r.sent.length, r.check.grade, r.log.length], [1, 'MISSES', 0]);
    assert.ok(r.sent[0].includes(HOLD_LINE) && !r.sent[0].includes('BLOCK 1') && !r.sent[0].includes('"shown"'));
  });
}

test('a block is printed once and named after that; the words of the Walls stand whole', async () => {
  const rounds = debate('CR', 'DR');
  const asked = [ask('answer_check', 'V1', 'MEETS', 'MISSES'), ask('collision', 'P1', 'UNDERDETERMINED', 'DEFENDER_LINK_BROKEN')];
  const text = [...(await on(() => formatReconPrints(reconPrints(rounds, checklist('DEFENDER'), asked)))).values()].join('\n');
  assert.equal(text.split(SECOND).length, 2);
  assert.match(text, /ANSWER \(DEFENDER\), \[CR3\]: printed above in BLOCK 2/);
  assert.deepEqual(await on(() => reconPrints(rounds, checklist('DEFENDER'), asked), 'false'), []);
  assert.equal(buildReconsiderationUserPrompt([], true), buildReconsiderationUserPrompt([], true, false, undefined, null, null, [], []));
});
