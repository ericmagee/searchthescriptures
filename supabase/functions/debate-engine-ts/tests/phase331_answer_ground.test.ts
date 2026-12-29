/** A refusal of an answer names its ground, one word of five; one that rests on NOT STATED, of an answer on two lower layers, goes back once and then stands; each side has its own text and its own setting (Walls 21214, 21217 to 21221). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates, parseP5ResponseReply, refusalFormOf, refusalsWithoutForm, resolveBadTestimonyPrompts } from '../core/bad_testimony_dashboard.ts';
import { refusalSendBackText, withItemsGivenAgain } from '../core/refused_answer.ts';
import { callDashboardModelWithRetry } from '../orchestrator/stages_dashboard.ts';
import { ANSWER_GROUND_DEFENDER, ANSWER_GROUND_RETURN_DEFENDER } from '../prompts/answer_ground_defender.ts';
import { ANSWER_GROUND_CHALLENGER, ANSWER_GROUND_RETURN_CHALLENGER } from '../prompts/answer_ground_challenger.ts';

process.env.REFUSED_ANSWER_NAMES_LAYER_ENABLED = 'true';
process.env.REFUSED_ANSWER_KEPT_ENABLED = 'true';
for (const s of ['DEFENDER', 'CHALLENGER']) process.env[`ANSWER_READ_TOGETHER_${s}_ENABLED`] = 'true';
const TEXT = { DEFENDER: [ANSWER_GROUND_DEFENDER, ANSWER_GROUND_RETURN_DEFENDER], CHALLENGER: [ANSWER_GROUND_CHALLENGER, ANSWER_GROUND_RETURN_CHALLENGER] };
type Side = keyof typeof TEXT;
const on = (...sides: Side[]): void => { for (const s of ['DEFENDER', 'CHALLENGER'] as const) process.env[`ANSWER_GROUND_${s}_ENABLED`] = sides.includes(s) ? 'true' : 'false'; };

const LINE = 'I infer that the servant went out before the feast.';
const ROWS = '[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n\n[L2] ebed (H5650), servant\n\n[L3] Genesis 24:54: "And they did eat and drink, he and the men that [were] with him"';
const ONE_ROW = '[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n[L2] NOT LAID';
const LAYERS = { l1: 'Genesis 24:10: "And the servant took ten camels"', l2: 'ebed (H5650), servant', l3: 'Genesis 24:54: "And they did eat and drink"', l4: 'The step does not follow from the rows.', links: { l1: 'It tells the going out.', l2: 'It names the man.', l3: 'It tells the meal.' } };
const FORM = { fails: { layer: 'Genesis 24:54', words: 'they did eat and drink' }, together: 'Genesis 24:10 and Genesis 24:54 together give a departure and then a meal.', unreached: 'before the feast' };
const NOT_SHOWN = { fails: { layer: 'NOT SHOWN', words: 'the servant went out before the feast' } };

for (const [side, p, other] of [['DEFENDER', 'CR', 'CHALLENGER'], ['CHALLENGER', 'DR', 'DEFENDER']] as const) {
  const [words, back] = TEXT[side];
  const mine = back.replace('(number)', '6');
  const entry = (over = {}): any => ({ num: 6, side, round: `${p}1`, entered_after_round: 2, line_pos_in_round: 0, link_id: null, quote: LINE, class: 'CLASS 1', card: { establishment: 'x' }, status: 'OPEN', count: 1, laid_in_rounds: [`${p}1`], laid_quotes: [LINE], ...over });
  const says = (over = {}): any => ({ num: 6, laid_again: 'NO', laid_quote: null, response: 'NONE', layers_round: null, response_quote: null, carries: 'NOT CARRIED', why: 'The feast is not placed.', layers: LAYERS, ...FORM, ...over });
  const rounds = (rows = ROWS): Record<string, string> => ({ [`${p}1`]: `${LINE}\nMy answer is yes, he is the son.`, [`${p}2`]: 'Second.', [`${p}3`]: `Entry 6: "${LINE}"\n\n**ANSWERED.**\n\n${rows}\n\n[L4] The rows together give it.` });
  const goesBack = (over = {}, rows?: string, e = {}): any[] => refusalsWithoutForm({ items: [says(over)] }, [entry(e)], 3, rounds(rows));

  test(`P331-1 ${side}: a refusal of an answer on two layers names one of the five grounds; with only the other side's setting nothing changes`, () => {
    on(other);
    assert.deepEqual([goesBack(), goesBack({ ground: 'NOT STATED' })], [[], []]);
    on(side);
    for (const ground of [undefined, null, '', 'null', 'NONE', 'STATED', 'MISSING', 'the link is missing', 7]) {
      const [x] = goesBack({ ground });
      assert.deepEqual([x?.form, x?.lacks, x?.notStated], ['NO GROUND', ['ground'], undefined], String(ground));
    }
    for (const ground of ['LINK MISSING', 'LAYER AGAINST', 'NOT SHOWN', 'OWN ANSWER', 'link_missing', ' "Layer against": Genesis 24:54']) assert.deepEqual(goesBack({ ground }), [], ground);
    assert.deepEqual(goesBack({ fails: null })[0].lacks, ['fails', 'ground']);
  });

  test(`P331-2 ${side}: NOT STATED goes back where the answer quotes two layers, and only there`, () => {
    on(side);
    for (const ground of ['NOT STATED', 'not stated', 'NOT_STATED', 'NOT STATED: no row narrates it']) assert.deepEqual(goesBack({ ground }).map(x => [x.num, x.form, x.notStated]), [[6, 'GIVEN', true]], ground);
    // Layers that have nothing to do with the step (Wall 21219, 1): once, and the admin may keep its answer.
    assert.equal(goesBack({ ground: 'NOT STATED', why: 'The rows speak of another matter.' }).length, 1);
    // Fewer than two layers: Chapter 2 refuses the answer; neither the ground nor the return is asked.
    for (const ground of ['NOT STATED', 'NOT SHOWN', undefined]) assert.deepEqual(goesBack({ ...NOT_SHOWN, ground }, ONE_ROW), [], String(ground));
    // No refusal, or no step marked as inference: nothing.
    assert.deepEqual(goesBack({ response: 'WITHDRAWN', ground: 'NOT STATED' }), []);
    assert.deepEqual(goesBack({ ground: 'NOT STATED' }, undefined, { class: 'CLASS 3' }), []);
    // An answer that is NOT CARRIED is a refusal.
    assert.equal(goesBack({ response: 'ANSWERED', ground: 'NOT STATED' }).length, 1);
  });

  test(`P331-3 ${side}: the page and the return hold the words of this side alone; without the setting both are as before`, () => {
    const page = (): string => String(resolveBadTestimonyPrompts({} as any).prompts.responseP5Prompt);
    on();
    const [before, backBefore] = [page(), refusalSendBackText([{ num: 6, form: 'MISSING', side, lacks: ['fails'] }])];
    on(side);
    const now = page();
    assert.equal(now.split(words).length, 2);
    assert.ok(!now.includes(TEXT[other][0]) && now.indexOf(words) < now.lastIndexOf('Return strict JSON'));
    assert.match(now, /"why":"<.*"fails":\{[^}]*\} or null,"ground":"<[^>]*>"\}\]\}/);
    assert.equal(now.replace(`${words}\n`, '').replace(/,"ground":"<[^>]*>"/, ''), before);
    on(other);
    assert.equal(refusalSendBackText([{ num: 6, form: 'MISSING', side, lacks: ['fails'] }]), backBefore);
    on(side);
    const text = refusalSendBackText(goesBack({ ground: 'NOT STATED' }));
    assert.ok(text.includes(mine) && text.includes(words) && !text.includes(TEXT[other][0]) && !text.includes('(number)') && !text.includes('and without'));
    assert.equal(text.split('you may keep your `response` or change it').length, 2);
    assert.match(text, /"ground":"<[^>]*>"\}\]\}\. For these items, you may keep your `response` or change it\.$/);
  });

  test(`P331-4 ${side}: a missing field and NOT STATED go back together in one return`, () => {
    on(side);
    const text = refusalSendBackText(goesBack({ ground: 'NOT STATED', unreached: null }));
    assert.match(text, /^These items came .* without `unreached` in its form: 6\./);
    assert.ok(text.includes(mine));
    // Entries of both sides in one reply: each with the text of its own side.
    on(side, other);
    const o = entry({ num: 7, side: other, round: side === 'DEFENDER' ? 'DR1' : 'CR1' });
    const both = { ...rounds(), ...Object.fromEntries(Object.entries(rounds()).map(([k, v]) => [(side === 'DEFENDER' ? 'DR' : 'CR') + k[2], v])) };
    const two = refusalSendBackText(refusalsWithoutForm({ items: [says({ ground: 'NOT STATED' }), says({ num: 7, ground: 'NOT STATED' })] }, [entry(), o], 3, both));
    assert.ok(two.includes(mine) && two.includes(TEXT[other][1].replace('(number)', '7')));
  });

  const run = async (first: any, returns: any[]): Promise<any> => {
    const asked: string[] = [];
    const llm = { call: async (req: any) => {
      asked.push(req.messages.at(-1).content);
      const r = asked.length === 1 ? { items: [first] } : returns[asked.length - 2];
      if (r instanceof Error) throw r;
      return { text: JSON.stringify(r), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 };
    } };
    const res = await callDashboardModelWithRetry({ run_token: 't', rounds: {} } as any, { llm } as any, {
      role: 'ADMIN_STEP1', stage: 'P5', seat: 'btd_admin', model: 'glm-5.3-flashx-legal', fam: 'zai', maxTokens: 10, temperature: null, timeoutMs: 60_000, stream: false,
      systemPrompt: String(resolveBadTestimonyPrompts({} as any).prompts.responseP5Prompt), userPrompt: 'u', requiredArrayKey: 'items', class1Nums: new Set([6]),
      refusals: (o: any) => refusalsWithoutForm(o, [entry()], 3, rounds()),
    } as any, [], Date.now() + 600_000, []);
    return { asked, res, item: parseP5ResponseReply(res.parsedObj as any)[0] };
  };
  const applied = (a: any, b: any): any => applyP5ResponseUpdates([entry()], [a], [b], 3, rounds())[0];

  test(`P331-5 ${side}: one return and no second; NOT STATED given again stands, a ground still missing is not taken, a changed answer is taken`, async () => {
    on(side);
    const again = await run(says({ ground: 'NOT STATED' }), [{ items: [says({ ground: 'NOT STATED' })] }]);
    assert.equal(again.asked.length, 2);
    assert.ok(again.asked[1].includes(mine));
    assert.equal(refusalFormOf(again.item, entry(), 3, rounds()), 'GIVEN');
    assert.deepEqual([applied(again.item, again.item).status, applied(again.item, again.item).count], ['OPEN', 1]);
    const named = await run(says({ ground: 'NOT STATED' }), [{ items: [{ num: 6, ground: 'LINK MISSING', why: 'No row dates the feast.' }] }]);
    assert.deepEqual([named.item.ground, named.item.why, named.item.response], ['LINK MISSING', 'No row dates the feast.', 'NONE']);
    const none = await run(says(), [{ items: [says()] }]);
    assert.equal(none.asked.length, 2);
    assert.equal(refusalFormOf(none.item, entry(), 3, rounds()), 'NO GROUND');
    assert.deepEqual([applied(none.item, none.item).status, applied(none.item, none.item).count], ['DISPUTED', 0]);
    const taken = await run(says({ ground: 'NOT STATED' }), [{ items: [says({ response: 'LAYERS SHOWN', layers_round: `${p}3`, response_quote: 'And they did eat and drink', carries: 'both rows lead there', ground: 'NOT STATED' })] }]);
    assert.deepEqual([taken.asked.length, taken.item.response, taken.item.ground, taken.item.together], [2, 'LAYERS SHOWN', undefined, undefined]);
    assert.equal((await run(says({ ground: 'LAYER AGAINST' }), [])).asked.length, 1);
    const failed = await run(says({ ground: 'NOT STATED' }), [new Error('down'), new Error('down')]);
    assert.deepEqual([failed.asked.length, failed.res.record.refusals_held], [3, [6]], 'a return that failed leaves the entry as it was');
  });

  test(`P331-6 ${side}: the ground comes through the reply and leaves with another decision`, () => {
    on(side);
    assert.equal(parseP5ResponseReply({ items: [says({ ground: ' NOT STATED ' })] })[0].ground, 'NOT STATED');
    const first = { items: [says({ ground: 'NOT STATED' })] };
    const get = (now: object): any => (withItemsGivenAgain(first, { items: [{ num: 6, ...now }] }, [6], () => true).items as any[])[0];
    assert.equal(get({ response: 'ANSWERED', carries: 'both rows lead there' }).ground, undefined);
    assert.equal(get({ why: 'As before.' }).ground, 'NOT STATED');
  });

  test(`P331-8 ${side}: the answer stood in Round 3 and Round 4 is silent: NOT STATED goes back once, and nothing else is asked (debate of 12-28 19:01, Wall 21226 B)`, () => {
    on(side);
    const four = (over = {}, r4 = 'Of another matter.', rows?: string): any[] =>
      refusalsWithoutForm({ items: [says({ response_quote: 'And they did eat and drink', ...over })] }, [entry({ status: 'DISPUTED', count: 0 })], 4, { ...rounds(rows), [`${p}4`]: r4 });
    const [x] = four({ ground: 'NOT STATED' });
    assert.deepEqual([x?.form, x?.notStated, x?.lacks], ['NOT NEEDED', true, []]);
    const text = refusalSendBackText([x]);
    assert.ok(text.includes(mine) && !text.includes('and without'));
    for (const over of [{}, { ground: 'LINK MISSING' }, { ground: 'OWN ANSWER' }, { together: null }, { ground: 'NOT STATED', response: 'WITHDRAWN' }]) assert.deepEqual(four(over), [], JSON.stringify(over));
    assert.deepEqual(four({ ground: 'NOT STATED' }, undefined, ONE_ROW), [], 'fewer than two layers');
    // A newer answer with layers is the one refused.
    assert.deepEqual(four({ ...NOT_SHOWN, ground: 'NOT STATED' }, rounds(ONE_ROW)[`${p}3`]), []);
    on(other);
    assert.deepEqual(four({ ground: 'NOT STATED' }), []);
    // What stood before the entry was made is no answer to it.
    on(side);
    const before = { [`${p}1`]: LINE, [`${p}2`]: rounds()[`${p}3`], [`${p}3`]: 'Of another matter.', [`${p}4`]: 'Of another matter.' };
    assert.deepEqual(refusalsWithoutForm({ items: [says({ ground: 'NOT STATED' })] }, [entry()], 4, before), []);
  });
}

test('P331-7: the two texts are the same sentences with the name of their own side', () => {
  for (const i of [0, 1]) {
    assert.equal(TEXT.DEFENDER[i].replaceAll('Defender', 'Challenger'), TEXT.CHALLENGER[i]);
    assert.ok(!/Challenger/.test(TEXT.DEFENDER[i]) && !/Defender/.test(TEXT.CHALLENGER[i]));
  }
});
