/** An admin that refuses an answer names the layer that fails, by form; after one return a refusal that names none is not taken (Walls 19598 D, 19612 B, 19618 D, 19625 F, 19626 B). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates, refusalFormOf, refusalsWithoutForm, resolveBadTestimonyPrompts } from '../core/bad_testimony_dashboard.ts';
import { refusedLineOf } from '../core/entry_reply.ts';
import { FAILS_FIELD_RULE, REFUSED_ANSWER_RULE, refusalSendBackText, withItemsGivenAgain } from '../core/refused_answer.ts';
import { buildLayersSendBackPrompt } from '../core/readers_layers_rule.ts';
import { callDashboardModelWithRetry } from '../orchestrator/stages_dashboard.ts';

// `fails` alone is tested here; the two fields beside it have their own settings and stand in phase329.
for (const side of ['DEFENDER', 'CHALLENGER']) for (const k of ['READ_TOGETHER', 'GROUND']) process.env[`ANSWER_${k}_${side}_ENABLED`] = 'false';
process.env.REFUSED_ANSWER_NAMES_LAYER_ENABLED = 'true';
process.env.REFUSED_ANSWER_KEPT_ENABLED = 'true';
const LINE = 'I infer that the servant went out before the feast.';
const ROWS = '[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n\n[L2] ebed (H5650), servant\n\n[L3] Genesis 24:54: "And they did eat and drink, he and the men that [were] with him"';
const LAYERS = { l1: 'Genesis 24:10: "And the servant took ten camels"', l2: 'ebed (H5650), servant', l3: 'Genesis 24:54: "And they did eat and drink"', l4: 'The step does not follow from the rows.', links: { l1: 'It tells the going out.', l2: 'It names the man.', l3: 'It tells the meal.' } };
const good = { layer: 'Genesis 24:54', words: 'they did eat and drink' };

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  const reply = (rows = ROWS) => `Entry 6: "${LINE}"\n\n**ANSWERED.**\n\n${rows}\n\n[L4] The rows together give it.`;
  const entry = (over = {}): any => ({ num: 6, side, round: `${p}1`, entered_after_round: 2, line_pos_in_round: 0, link_id: null, quote: LINE, class: 'CLASS 1', card: { establishment: 'x' }, status: 'OPEN', count: 1, laid_in_rounds: [`${p}1`], laid_quotes: [LINE], ...over });
  const says = (over = {}): any => ({ num: 6, laid_again: 'YES', laid_quote: 'The servant went out first, as I hold.', response: 'NONE', layers_round: null, response_quote: null, carries: 'NOT CARRIED', why: 'No row states it.', layers: LAYERS, ...over });
  const rounds = (text = reply()) => ({ [`${p}1`]: `${LINE}\nMy answer is yes, he is the son.\n[L3] Genesis 24:61: "and the servant took Rebekah, and went his way."`, [`${p}2`]: 'Second.', [`${p}3`]: `${text}\n\n## CLOSE\n\nThe servant went out first, as I hold.` }) as any;
  const form = (fails: unknown, text?: string, over = {}, said = {}) => refusalFormOf(says({ fails, ...said }), entry(over), 3, rounds(text));
  const read = (a: any, b: any, over = {}, text?: string) => applyP5ResponseUpdates([entry(over)], [a], [b], 3, rounds(text))[0];

  test(`P224-1 ${side}: a refusal that names a quoted layer with its words has its form, in each way of writing it`, () => {
    for (const fails of [
      good, { layer: 'Genesis 24:54', words: '"And they did eat and drink, he and the men that [were] with him"' }, { layer: 'Genesis 24:54', words: 'he and the men that with him' },
      { layer: '[L3] Genesis 24:54', words: '\u201cthey did eat ... with him\u201d' }, { layer: 'H5650', words: 'servant' }, { layer: 'L3', words: 'they did eat and drink' },
      { layer: 'Genesis 24:61', words: 'took Rebekah, and went his way' }, { layer: 'Genesis 24:54', words: 'Genesis 24:54: "And they did eat"' },
      { layer: 'OWN ANSWER', words: 'My answer is yes, he is the son' }, { layer: 'OWN ANSWER', words: 'My answer' }, [good], { layer: 'Genesis 24:54', words: ['they did eat', 'with him'] },
    ]) assert.equal(form(fails), 'GIVEN', JSON.stringify(fails));
  });

  test(`P224-2 ${side}: blank, a word for nothing, another verse, words that do not stand there: no form`, () => {
    for (const x of [undefined, null, '', {}, [], 'Genesis 24:54', ...['', 'null', 'none', 'N/A', '-', '\u2013', '\u2014', 'NOT LAID'].flatMap(b => [{ layer: b, words: 'they did eat and drink' }, { layer: 'Genesis 24:54', words: b }]),
      { layer: 'Genesis 24:54', words: 'took ten camels' }, { layer: 'Genesis 1:1', words: 'they did eat and drink' }, { layer: 'OWN ANSWER', words: 'they did eat and drink' }, { layer: 'OWN ANSWER', words: 'they did' }, { layer: 'OWN ANSWER', words: 'answer' }, { layer: 'the rows', words: 'No row states it' },
    ]) assert.equal(form(x), 'MISSING', JSON.stringify(x));
  });

  test(`P224-3 ${side}: NOT SHOWN holds where fewer than two kinds of lower layers are quoted, and goes back where two are`, () => {
    const one = reply('[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n[L2] NOT LAID');
    const f = { layer: 'NOT SHOWN', words: 'the servant went out before the feast' };
    assert.equal(form(f, one), 'GIVEN');
    assert.equal(form(f), 'TWO LAYERS SHOWN');
    assert.equal(form({ layer: 'NOT SHOWN', words: '' }, one), 'MISSING');
    const V = 'Genesis 24:10: "And the servant took ten camels, and departed"';
    for (const [l, want] of [
      ['[L3] Genesis 24:10: "and departed"', 'GIVEN'], ['[L3] "and departed" (Genesis 24:10)', 'GIVEN'], ['[L3] "as I have said, he went out"', 'GIVEN'], ['[L2] "and departed"', 'GIVEN'],
      ['[L2] ebed (H5650), servant', 'TWO LAYERS SHOWN'], ['[L3] Genesis 24:54: "And they did eat and drink"', 'TWO LAYERS SHOWN'], ['[L3] Genesis 24:10: "and departed"; Genesis 24:54: "And they did eat and drink"', 'TWO LAYERS SHOWN'],
    ] as const) assert.equal(form(f, reply(`[L1] ${V}\n${l}`)), want, l);
  });

  test(`P224-4 ${side}: not asked of classes 3 and 4, of silence, of a reply without layers, of a step not marked, of an answer that is taken`, () => {
    for (const cls of ['CLASS 3', 'CLASS 4']) assert.equal(form(null, undefined, { class: cls }), 'NOT NEEDED');
    assert.equal(form(null, 'Of another matter.'), 'NOT NEEDED');
    assert.equal(form(null, reply('It stands.')), 'NOT NEEDED');
    assert.equal(form(null, undefined, {}, { response: 'WITHDRAWN' }), 'NOT NEEDED');
    assert.equal(form(null, undefined, {}, { response: 'LAYERS SHOWN', carries: 'both lead there' }), 'NOT NEEDED');
    assert.equal(form(null, undefined, {}, { response: 'ANSWERED' }), 'MISSING', 'an answer that is NOT CARRIED is a refusal');
    const plainLine = 'The servant went out before the feast.';
    assert.equal(form(null, reply().replaceAll(LINE, plainLine).replace('[L4] ', ''), { quote: plainLine, laid_quotes: [plainLine] }), 'NOT NEEDED');
  });

  test(`P224-5 ${side}: no refusal with its form: disputed, counts nothing, the answer and both refusals stay; one good refusal keeps the entry`, () => {
    const none = read(says(), says());
    assert.deepEqual([none.status, none.dispute_kind, none.count, none.prior_count_before_dispute], ['DISPUTED', 'ANSWER_DISPUTED', 0, 1]);
    assert.match(refusedLineOf(none)!, /^ITS SIDE REPLIED IN .*NOT TAKEN BY THE DASHBOARD ADMIN, NO LAYER NAMED: No row states it\. NOT TAKEN BY THE BACKUP, NO LAYER NAMED: No row states it\.$/);
    for (const [a, b] of [[says({ fails: good }), says()], [says(), says({ fails: good })], [says({ fails: good }), says({ fails: good })]]) {
      const e = read(a, b);
      assert.deepEqual([e.status, e.count], ['OPEN', 2], 'as the good refusal leaves it');
    }
    const shown = says({ response: 'LAYERS SHOWN', carries: 'both rows lead there' });
    assert.equal(read(shown, says()).status, 'DISPUTED');
    assert.deepEqual([read(shown, says({ fails: good })).status, read(shown, says({ fails: good })).count], ['OPEN', 1]);
    assert.equal(read(says({ response: 'WITHDRAWN' }), says()).status, 'OPEN', 'a withdrawal that one admin sees is no refusal');
    // Withdrawn before: it stays as it was, and its count does not rise.
    const gone = read(says(), says(), { status: 'WITHDRAWN' });
    assert.deepEqual([gone.status, gone.count], ['WITHDRAWN', 1]);
    // Laid again after the withdrawal, it counts where a refusal has its form (Wall 19650 B, D 8).
    const relaid = read(says({ fails: good }), says({ fails: good }), { status: 'WITHDRAWN' });
    assert.deepEqual([relaid.status, relaid.count], ['OPEN', 2]);
  });

  test(`P224-11 ${side}: an address, a number or a layer mark is no word of the layer; a verse only named in a step is no quoted layer (Wall 19663 B)`, () => {
    for (const x of [{ layer: 'Genesis 24:54', words: 'Genesis 24:54' }, { layer: 'H5650', words: 'H5650' }, { layer: 'H5650', words: 'L2' }, { layer: 'Genesis 24:54', words: '[L3] Genesis 24:54:' }]) assert.equal(form(x), 'MISSING', JSON.stringify(x));
    const prose = reply().replace('[L4] The rows', '[L4] Matthew 1:25 cannot undo the servant. Because Genesis 24:54 says "they did eat and drink", he had gone. The rows');
    assert.equal(form({ layer: 'Matthew 1:25', words: 'cannot undo the servant' }, prose), 'MISSING');
    assert.equal(form({ layer: 'OWN ANSWER', words: 'Because Genesis 24:54 says "they did eat and drink", he had gone' }, prose), 'GIVEN');
    assert.equal(form({ layer: 'OWN ANSWER', words: 'He says "they did eat and drink"' }, prose), 'MISSING');
    const list = reply(`${ROWS}\n- Matthew 1:25: "And knew her not till she had brought forth her firstborn son"`);
    assert.equal(form({ layer: 'Matthew 1:25', words: 'knew her not till' }, list), 'GIVEN', 'a row of a list');
    // An argument that begins with an address and quotes a few words (Wall 19684, A 5).
    for (const arg of ['- Matthew 1:25 says "knew her not till" and therefore the servant had gone out', '- Matthew 1:25: "knew her not till" and therefore the servant had gone out', '* **Matthew 1:25** (KJV) \u201cknew her not till\u201d and therefore the servant had gone out']) {
      const said = reply(`${ROWS}\n${arg}`);
      assert.equal(form({ layer: 'Matthew 1:25', words: 'therefore the servant had gone out' }, said), 'MISSING', arg);
      assert.equal(form({ layer: 'OWN ANSWER', words: 'therefore the servant had gone out' }, said), 'GIVEN', arg);
      assert.equal(form({ layer: 'Matthew 1:25', words: 'knew her not till' }, said), 'GIVEN', arg);
      assert.equal(form({ layer: 'OWN ANSWER', words: 'knew her not till' }, said), 'MISSING', arg);
    }
    for (const row of ['- Matthew 1:25 says "And knew her not till"', '- Matthew 1:25 reads: "And knew her not till"', '- Matthew 1:25 (KJV): "And knew her not till"', '- Matthew 1:24-25, "And knew her not till"', '- Matthew 1:25, in part: "And knew her not till"', '**Matthew 1:25.** [L1] "And knew her not till"'])
      assert.equal(form({ layer: 'Matthew 1:25', words: 'knew her not till' }, reply(`${ROWS}\n${row}`)), 'GIVEN', row);
    const word = reply(`${ROWS}\n- Acts 2:29: "David is both dead and buried" *prod\u0113los* (G4271, "plain before all men"). I affirm it.`);
    assert.equal(form({ layer: 'G4271', words: 'plain before all men' }, word), 'GIVEN', 'the word of such a line');
    assert.equal(form({ layer: 'G4271', words: 'I affirm it' }, word), 'MISSING');
    assert.equal(form({ layer: 'Genesis 24:54', words: 'and 24:55' }), 'MISSING');
  });

  test(`P224-12 ${side}: disputed after Round 3, a later mention without layers does not bring the count back; a refusal with its form does`, () => {
    const e = read(says(), says());
    const r4 = { ...rounds(), [`${p}4`]: `Entry 6: "${LINE}" I stand on my Round 3 layers above.` };
    const four = (fails?: unknown) => applyP5ResponseUpdates([e], [says({ laid_again: 'NO', fails })], [says({ laid_again: 'NO' })], 4, r4)[0];
    assert.deepEqual([four().status, four().count], ['DISPUTED', 0]);
    assert.equal(four().answer_refused!.round, `${p}3`, 'the reply with its layers stays the one shown');
    assert.match(refusedLineOf(four())!, /they did eat and drink/);
    assert.deepEqual([four(good).status, four(good).count], ['OPEN', 1]);
    // A reply that takes the line back, or quotes a row without its mark, is a reply of its own (Wall 19700 A 1).
    for (const later of [`Entry 6: "${LINE}" I withdraw it.`, `Entry 6: "${LINE}" Genesis 24:54 has "And they did eat and drink".`, `Entry 6: "${LINE}"\n[L1] Genesis 24:54: "And they did eat and drink"`]) {
      const four2 = applyP5ResponseUpdates([e], [says({ laid_again: 'NO' })], [says({ laid_again: 'NO' })], 4, { ...rounds(), [`${p}4`]: later })[0];
      assert.deepEqual([four2.answer_refused!.round, four2.answer_refused!.words], [`${p}4`, later], later);
    }
    const bare = applyP5ResponseUpdates([e], [says({ laid_again: 'NO' })], [says({ laid_again: 'NO' })], 4, { ...rounds(), [`${p}4`]: `Entry 6: **"${LINE}"** I hold it still.` })[0];
    assert.equal(bare.answer_refused!.round, `${p}3`, 'a bare mention');
    // The same where only one of the two named no layer (Wall 19703 A 1).
    const half = read(says({ fails: good }), says());
    const r4b = applyP5ResponseUpdates([half], [says({ laid_again: 'NO' })], [says({ laid_again: 'NO' })], 4, { ...rounds(), [`${p}4`]: `Entry 6: "${LINE}" I hold it still.` })[0];
    assert.equal(r4b.answer_refused!.round, `${p}3`);
  });

  test(`P224-6 ${side}: disputed after Round 3; a refusal with its form after Round 4 brings the count back`, () => {
    const e = read(says(), says());
    const r4 = { ...rounds(), [`${p}4`]: reply() };
    const back = applyP5ResponseUpdates([e], [says({ fails: good, laid_again: 'NO' })], [says({ laid_again: 'NO' })], 4, r4)[0];
    assert.deepEqual([back.status, back.count], ['OPEN', 1]);
    const still = applyP5ResponseUpdates([e], [says()], [says()], 4, r4)[0];
    assert.deepEqual([still.status, still.count, still.prior_count_before_dispute], ['DISPUTED', 0, 1]);
    // Silent in Round 4: the reply of Round 3 is still the one refused.
    const silent = { ...rounds(), [`${p}4`]: 'Of another matter.' };
    const four = (a: any, b: any) => applyP5ResponseUpdates([e], [a], [b], 4, silent)[0];
    const quiet = four(says({ laid_again: 'NO' }), says({ laid_again: 'NO' }));
    assert.deepEqual([quiet.status, quiet.count, quiet.answer_refused!.round], ['DISPUTED', 0, `${p}3`]);
    const shown = four(says({ fails: good, why: 'The meal comes after.', laid_again: 'NO' }), says({ laid_again: 'NO' }));
    assert.deepEqual([shown.status, shown.count], ['OPEN', 1]);
    assert.match(refusedLineOf(shown)!, /NOT TAKEN BY THE DASHBOARD ADMIN: The meal comes after\. NOT TAKEN BY THE BACKUP, NO LAYER NAMED: /);
    const open = applyP5ResponseUpdates([read(says({ fails: good }), says({ fails: good }))], [says({ laid_again: 'NO' })], [says({ laid_again: 'NO' })], 4, silent)[0];
    assert.deepEqual([open.status, open.count], ['OPEN', 2], 'a refusal that had its form is not asked for again');
  });

  const run = async (first: any, returns: Array<any>) => {
    const asked: string[] = [];
    const llm = { call: async (req: any) => {
      asked.push(req.messages.at(-1).content);
      const r = asked.length === 1 ? (first.items ? first : { items: [first] }) : returns[asked.length - 2];
      if (r instanceof Error) throw r;
      return { text: typeof r === 'string' ? r : JSON.stringify(r), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 };
    } };
    const res = await callDashboardModelWithRetry({ run_token: 't', rounds: {} } as any, { llm } as any, {
      role: 'ADMIN_STEP1', stage: 'P5', seat: 'btd_admin', model: 'glm-5.3-flashx-legal', fam: 'zai', maxTokens: 10, temperature: null, timeoutMs: 60_000, stream: false,
      systemPrompt: String(resolveBadTestimonyPrompts({} as any).prompts.responseP5Prompt), userPrompt: 'u', requiredArrayKey: 'items', class1Nums: new Set([6]),
      refusals: (o: any) => refusalsWithoutForm(o, [entry()], 3, rounds()),
    } as any, [], Date.now() + 600_000, []);
    return { asked, res, item: (res.parsedObj as any).items[0] };
  };

  test(`P224-7 ${side}: one return, and what each kind of return gives`, async () => {
    assert.equal((await run(says({ fails: good }), [])).asked.length, 1, 'a refusal with its form does not go back');
    for (const b of [undefined, null, '', 'null', 'none', 'n/a', '-', '\u2014']) {
      const kept = await run(says(), [{ items: [says({ fails: b })] }]);
      assert.equal(kept.asked.length, 2, 'once, and no more');
      assert.equal(refusalFormOf(kept.item, entry(), 3, rounds()), 'MISSING');
      assert.equal(kept.res.record.refusals_held, undefined);
    }
    const named = await run(says(), [{ items: [{ num: 6, fails: good }] }]);
    assert.deepEqual([named.item.fails, named.item.response, named.item.laid_again, named.item.layers], [good, 'NONE', 'YES', LAYERS]);
    const changed = await run(says(), [{ items: [says({ response: 'LAYERS SHOWN', carries: 'both lead there' })] }]);
    assert.equal(changed.item.response, 'LAYERS SHOWN');
    const bare = await run(says(), [{ items: [{ num: 6, response: 'WITHDRAWN' }] }]);
    assert.equal(bare.item.layers, undefined, 'another decision needs its own layers');
    assert.ok(named.asked[1].includes(REFUSED_ANSWER_RULE) && named.asked[1].includes(FAILS_FIELD_RULE));
  });

  test(`P224-14 ${side}: layers by ID and an item given again are read from one object, and the two parts do not forbid each other (Wall 19717, P1-M1)`, async () => {
    const names = ['LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_LAYERS_RULE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED'];
    const was = names.map(n => process.env[n]);
    names.forEach(n => { process.env[n] = 'true'; });
    try {
      const taken = { ...says({ num: 7, response: 'WITHDRAWN', carries: null }), layers: undefined };
      const first: any = { items: [says(), taken] };
      for (const back of [{ items: [says({ fails: good, why: 'now said' })], 'items[1]': { layers: LAYERS } }, { items: [says({ fails: good, why: 'now said' }), { id: 'items[1]', layers: LAYERS }] }]) {
        const r = await run(first, [back]);
        const [a, b] = (r.res.parsedObj as any).items;
        assert.deepEqual([r.asked.length, a.fails, a.why, b.response, b.layers?.l1], [2, good, 'now said', 'WITHDRAWN', LAYERS.l1]);
        assert.ok(r.asked[1].includes('for those IDs only, without changing their decision') && !/nothing else\.|Do not add, change/.test(r.asked[1]), r.asked[1]);
      }
    } finally { names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
    assert.ok(/"why":/.test(String(resolveBadTestimonyPrompts({} as any).prompts.responseP5Prompt)), '`why` is the name in the form');
  });

  test(`P224-8 ${side}: a return that fails is made once more; where that fails too, the entry is held as it was`, async () => {
    for (const bad of [new Error('cut'), '', 'no json']) {
      const second = await run(says(), [bad, { items: [{ num: 6, fails: good }] }]);
      assert.deepEqual([second.asked.length, second.item.fails, second.res.record.refusals_held], [3, good, undefined]);
      const lost = await run(says(), [bad, bad]);
      assert.deepEqual([lost.asked.length, lost.res.record.refusals_held], [3, [6]]);
    }
  });
}

test('P224-9: the page holds the rule and the field once, before and at the end of its form; without the switch it is unchanged', () => {
  const page = () => String(resolveBadTestimonyPrompts({} as any).prompts.responseP5Prompt);
  const on = page();
  for (const words of [REFUSED_ANSWER_RULE, FAILS_FIELD_RULE, '"fails":{"layer":']) assert.equal(on.split(words).length, 2, words);
  assert.ok(on.endsWith(' or null}]}'));
  assert.ok(on.indexOf(FAILS_FIELD_RULE) < on.indexOf('Return strict JSON'));
  process.env.REFUSED_ANSWER_NAMES_LAYER_ENABLED = 'false';
  assert.ok(!page().includes('fails') && refusalsWithoutForm({ items: [] }, [], 3, {}).length === 0);
  process.env.REFUSED_ANSWER_NAMES_LAYER_ENABLED = 'true';
});

test('P224-10: the return names the items, and says of NOT SHOWN where two layers are quoted', () => {
  const t = refusalSendBackText([{ num: 1, form: 'MISSING' }, { num: 3, form: 'TWO LAYERS SHOWN' }]);
  assert.ok(t.includes('with its `layers` and `why`: {"items"') && t.endsWith('For these items, you may keep your `response` or change it.'));
  for (const ask of [buildLayersSendBackPrompt(['items[0]'], undefined, true), buildLayersSendBackPrompt(['items[0]'], { items: [{ num: 1, layers: LAYERS }] }, true)]) {
    assert.ok(ask.includes('for those IDs only, without changing their decision, in the same JSON object as the items asked again below.'), ask);
    assert.ok(!/nothing else|Do not add, change/.test(ask), ask);
  }
  assert.ok(t.includes('in its form: 1, 3.') && t.includes('The reply to 3 quotes at least two lower layers;'));
  assert.deepEqual(withItemsGivenAgain({ items: [{ num: 1, response: 'NONE' }] }, { 'items[0]': { fails: good } }, [1], () => false).items, [{ num: 1, response: 'NONE', fails: good, layers: undefined }]);
});
test('P224-13: an answer that is carried now is another decision than one that was not: it needs layers of its own (Wall 19663 B, P2-D)', () => {
  const old = { num: 1, response: 'ANSWERED', carries: 'NOT CARRIED', layers: LAYERS };
  const again = (x: any): any => (withItemsGivenAgain({ items: [old] }, { items: [{ num: 1, ...x }] }, [1], l => Boolean(l)) as any).items[0];
  assert.equal(again({ response: 'ANSWERED', carries: 'both lead there' }).layers, undefined);
  assert.deepEqual(again({ response: 'NONE', fails: good }).layers, LAYERS, 'still a refusal');
  assert.deepEqual(again({ fails: good }).layers, LAYERS);
});
