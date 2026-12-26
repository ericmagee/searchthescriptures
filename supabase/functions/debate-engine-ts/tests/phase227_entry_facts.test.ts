/** The facts of the entries that count or concede, printed on the page of their own side (plan of the appeal, 3.3; Walls 19671 A, 19675). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countedSightings, entryFactsBlock } from '../core/entry_facts.ts';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';

const NAME = 'DEBATERS_ENTRY_FACTS_ENABLED';
const on = async (value: string | undefined, f: () => unknown): Promise<void> => {
  const was = process.env[NAME];
  if (value === undefined) delete process.env[NAME];
  else process.env[NAME] = value;
  try { await f(); } finally { if (was === undefined) delete process.env[NAME]; else process.env[NAME] = was; }
};
const LINE = 'I infer that the servant ate at the well.';
const AGAIN = 'So the servant ate at the well, as I said.';
const FALSE_NONE = [undefined, null, '', '   '];

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const [me, other] = side === 'DEFENDER' ? ['CR', 'DR'] : ['DR', 'CR'];
  const L = side === 'DEFENDER' ? 'D' : 'C';
  const rounds: Record<string, string> = {
    [`${me}1`]: `${L}1. The meal.\n\n[L1] Genesis 24:54: "And they did eat and drink"\n[L2] H398 akal, "to eat"\n[L3] Genesis 24:33 "I will not eat"\n[L4] ${LINE}\n\n### Next part\nOther words.`,
    [`${me}2`]: 'Nothing on it.',
    [`${me}3`]: `Entry 1: "${LINE}" ANSWERED. It stood on [L1] Genesis 24:54 "And they did eat and drink" and [L3] Genesis 24:33 "I will not eat".\n\n### Close\n${AGAIN}`,
    [`${other}1`]: 'The other side speaks.',
  };
  const entry = (over: object = {}): any => ({
    num: 1, side, round: `${me}1`, entered_after_round: 2, line_pos_in_round: 5, link_id: `${L}1`, quote: LINE, class: 'CLASS 1', status: 'OPEN', count: 2,
    card: { l1_verse: '', l2_lexicon: {}, l3_support: '', l4_footing: { disputed_ground_used: `[${me}1] "the servant ate"` }, establishment: 'No row states the meal.' },
    laid_in_rounds: [`${me}1`, `${me}3`], laid_quotes: [LINE, AGAIN], laid_line_positions: [5, 3],
    laid_sightings: [{ round: `${me}1`, quote: LINE }, { round: `${me}3`, quote: AGAIN }], ...over,
  });
  const print = (ledger: any[], over: object = {}, o: object = {}) => entryFactsBlock({ phase2_ledger: ledger, ...over } as any, side, rounds, o);

  test(`P227-1 ${side}: with nothing that counts it prints nothing; else the whole print`, async () => {
    await on('true', () => {
      for (const status of ['ANSWERED', 'DISPUTED', 'NOT_SHOWN', 'CORRECTED_BY_SIDE']) assert.equal(print([entry({ status })]), '', status);
      assert.equal(print([entry({ count: 0 })]), '');
      assert.equal(print([entry({ side: side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER' })]), '', 'the entry of the other side');
      for (const state of [null, undefined, {}]) assert.equal(entryFactsBlock(state as any, side, rounds), '');
      const p = print([entry()]);
      for (const part of [
        `ENTRY 1 | circular | LINK ${L}1 | counts 2 | open | entered after Round 2`,
        `THE LINE CHARGED: [${me}1] "${LINE}"\nWHY IT IS ENTERED: [L1] `, `ITS BLOCK AS IT STOOD IN [${me}1]:`, "[L4] No row states the meal.", '[L2] H398 akal, "to eat"', '[L3] Genesis 24:33 "I will not eat"',
        `THE REASON OF THE STEP, AS THE DASHBOARD ADMIN COPIED IT: [${me}1] "the servant ate"`,
        `WHAT MADE THE COUNT: (1) [${me}1] "${LINE}" (2) [${me}3] "${AGAIN}"`,
        `YOUR ANSWER: [${me}3] "Entry 1: `, 'YOUR COUNT: 2.',
      ]) assert.ok(p.includes(part), part);
      assert.ok(!/Other words|undefined|null|NOT TAKEN|YOU WITHDREW|CONCEDES LINK/.test(p), p);
    });
  });

  test(`P227-7 ${side}: an open entry's layers stand once on the page of a round; no answer is asked for before its turn`, () => on('true', () => {
    const why = 'WHY IT IS ENTERED:';
    for (const page of [3, 4]) {
      assert.ok(!print([entry()], {}, { page }).includes(why), 'printed just above');
      assert.ok(print([entry({ status: 'WITHDRAWN', count: 1 })], {}, { page }).includes(why));
    }
    assert.ok(print([entry()]).includes(why), 'before the appeal, of every entry');
    const bare = { quote: 'Words of no reply.', laid_quotes: ['Words of no reply.'], laid_sightings: undefined, laid_in_rounds: [`${me}1`], count: 1 };
    for (const [after, page, want] of [[2, 3, 'NONE YET. This round is your turn to answer it.'], [3, 4, 'NONE YET. This round is your turn to answer it.'], [2, 4, 'NONE FOUND'], [2, undefined, 'NONE FOUND'], [3, undefined, 'NONE FOUND'], [4, undefined, 'NONE. The entry was made after the last round.']] as const)
      assert.ok(print([entry({ ...bare, entered_after_round: after })], {}, { page }).includes(`YOUR ANSWER: ${want}\n`), `${after} ${page}`);
  }));

  test(`P227-8 ${side}: withdrawals in every form of a reply, the state in the head line, the newest reply, the round of an answer (Walls 19720 A, 19723 C)`, () => on('true', () => {
    const with4 = (text: string, over: object = {}) => entryFactsBlock({ phase2_ledger: [entry(over)] } as any, side, { ...rounds, [`${me}4`]: text });
    for (const t of [`I withdraw "${LINE}"`, `Entry 1: I withdraw "${LINE}"`, `**Entry 1:** I withdraw "${LINE}"`, `Entry 1: "${LINE}"\nI withdraw it.`, `Entry on my first line: "${LINE}" I withdraw it.`, `I withdraw:\n\n- "${LINE}"`, `I withdraw "${AGAIN}"`, `WITHDRAWN: I withdraw "${LINE}"`])
      assert.ok(with4(t).includes(`YOU WITHDREW: [${me}4]`), t);
    for (const t of [`I do not withdraw "${LINE}"`, `Entry 1: "${LINE}"\nI withdraw nothing.`, `The other side should withdraw "${LINE}"`, 'I withdraw "another line that was never entered here"', `"${LINE}" stands.`]) assert.ok(!with4(t).includes('YOU WITHDREW'), t);
    for (const [status, word] of [['OPEN', 'open'], ['WITHDRAWN', 'withdrawn'], ['NARROWED', 'narrowed'], ['LAYERS_SHOWN', 'layers added']]) assert.ok(print([entry({ status })]).includes(`| counts 2 | ${word} | entered`), status);
    const refused = { answer_refused: { round: `${me}3`, words: 'My layers stand.', admin: { reason: 'a' }, backup: { reason: 'b' } } };
    const two = with4(`Entry 1: "${LINE}" ANSWERED. It stands.`, refused);
    assert.ok(two.indexOf(`YOUR ANSWER: [${me}3] "My layers stand."\nNOT TAKEN BY THE DASHBOARD ADMIN: a`) > 0 && two.indexOf(`YOUR ANSWER: [${me}4] "Entry 1:`) > two.indexOf('NOT TAKEN'), two);
    assert.equal(print([entry(refused)]).split('YOUR ANSWER:').length, 2, 'the same reply is printed once');
    assert.ok(print([entry({ status: 'WITHDRAWN', response_round: `${me}3`, response_quote: `[${me}1] "${LINE}" I take it back.` })]).includes(`YOUR ANSWER: [${me}3] "[${me}1]`));
    assert.ok(print([entry({ status: 'WITHDRAWN', response_round: `${me}3`, response_quote: `[${me}3] "I take it back."` })]).includes(`YOUR ANSWER: [${me}3] "I take it back."`));
    assert.ok(!entryFactsBlock({ phase2_ledger: [entry()] } as any, side, { ...rounds, [`${me}3_RAW`]: `Entry 1: "${LINE}" raw words` }).includes('raw words'));
    const three = [entry(), entry({ num: 2, link_id: `${L}2`, count: 1 })];
    assert.ok(!print(three, { config: { concedeByCountEnabled: false } }).includes('CONCEDES') && print(three).includes('CONCEDES'));
  }));

  test(`P227-9 ${side}: a withdrawal with its tags or as a list, printed whole; as the answer where none was found; a reading of a round where the code found no words (Walls 19757 A, 19758 A)`, () => on('true', () => {
    const bare = { quote: 'The servant sat by the well at the evening.', laid_quotes: ['The servant sat by the well at the evening.'], laid_sightings: undefined, laid_in_rounds: [`${me}1`], count: 1 };
    const with4 = (text: string, over: object = {}) => entryFactsBlock({ phase2_ledger: [entry({ ...bare, ...over })] } as any, side, { ...rounds, [`${me}4`]: text });
    const MORE = 'The camels knelt down there without the city.';
    for (const t of [`I withdraw "[${me}1] ${bare.quote}"`, `I withdraw "[L4] ${bare.quote}"`, `I withdraw:\n- "${MORE}"\n- [${me}1] "${bare.quote}"`, `I withdraw:\n\n- "${MORE}"\n- "${bare.quote}"`, `I withdraw:\n\n> "${bare.quote}"\n> "${MORE}"`]) {
      const p = with4(t);
      assert.ok(p.includes(`YOUR ANSWER: [${me}4] "`) && !p.includes('NONE FOUND') && !/> "/.test(p), `${t}\n${p}`);
      if (t.includes(MORE)) assert.ok(p.includes(MORE) && p.includes(`"${bare.quote}"`), `${t}\n${p}`);
      assert.equal(p.split('I withdraw').length <= 3, true, p);
    }
    // Before the entry was shown it is a withdrawal and no answer.
    const early = with4(`I withdraw "${bare.quote}"`, { entered_after_round: 4 });
    assert.ok(early.includes('YOUR ANSWER: NONE. The entry was made after the last round.') && early.includes(`YOU WITHDREW: [${me}4]`), early);
    for (const words of [null, '']) {
      const read3 = { answer_refused: { round: `${me}3`, words, admin: { reason: 'It narrows.', taken: 'NARROWED' }, backup: { reason: 'It does not.' } } };
      const p = with4(`Entry 1: "${bare.quote}" ANSWERED. It stands.`, read3);
      const at = ['YOUR ANSWER: NONE FOUND', 'TAKEN BY THE DASHBOARD ADMIN AS NARROWED: It narrows.', `YOUR ANSWER: [${me}4] "Entry 1:`].map(x => p.indexOf(x));
      assert.ok(at[0] > 0 && at[0] < at[1] && at[1] < at[2], p);
      assert.ok(with4('Nothing on it.', read3).includes('YOUR ANSWER: NONE FOUND\nTAKEN BY THE DASHBOARD ADMIN'));
    }
  }));

  test(`P227-2 ${side}: a refused answer comes with both reasons, in the words of the judges' page; no reply, no reasons`, () => on('true', () => {
    const refused = (over: object) => print([entry({ answer_refused: { round: `${me}3`, words: 'My layers stand.', admin: { reason: 'The row\nnames no meal.' }, backup: { reason: 'It names the errand.', no_layer_named: true }, ...over } })]);
    assert.ok(refused({}).includes(`YOUR ANSWER: [${me}3] "My layers stand."\nNOT TAKEN BY THE DASHBOARD ADMIN: The row names no meal. NOT TAKEN BY THE BACKUP, NO LAYER NAMED: It names the errand.`));
    assert.ok(refused({ backup: { reason: 'It is gone.', taken: 'WITHDRAWN' } }).includes('TAKEN BY THE BACKUP AS WITHDRAWN: It is gone.'));
    assert.ok(!refused({ words: null }).includes('NOT TAKEN'));
  }));

  test(`P227-3 ${side}: each kind has the name it has in the open entries; empty fields print no empty line`, () => on('true', () => {
    for (const [cls, name] of [['CLASS 1', 'circular'], ['CLASS 2', 'unstated fact'], ['CLASS 3', 'outside sense'], ['CLASS 4', 'silent change']]) {
      const p = print([entry({ class: cls })]);
      assert.ok(p.includes(`ENTRY 1 | ${name} |`), cls);
      assert.equal(p.includes('THE REASON OF THE STEP'), cls === 'CLASS 1');
    }
    for (const bare of FALSE_NONE) {
      const p = print([entry({ link_id: bare, response_quote: bare, response_round: bare, answer_refused: undefined, laid_sightings: undefined, card: { l4_footing: { disputed_ground_used: bare } } })]);
      assert.ok(p.includes('| NO LINK |') && !/THE REASON OF THE STEP|undefined|null/.test(p), p);
    }
    for (const card of [undefined, null, {}, { l4_footing: null }, { l4_footing: { disputed_ground_used: 'NONE' } }]) assert.ok(!print([entry({ card })]).includes('THE REASON'), String(card));
    assert.ok(print([entry({ quote: 'Words that stand in no round.', laid_quotes: ['Words that stand in no round.'], laid_sightings: undefined, laid_in_rounds: [`${me}1`], count: 1 })]).includes('YOUR ANSWER: NONE FOUND'));
  }));

  test(`P227-4 ${side}: the third count concedes, a withdrawal is shown, a keystone concede stands with its lines`, () => on('true', () => {
    const p = print([entry(), entry({ num: 2, round: `${me}2`, link_id: `${L}2`, quote: 'Nothing on it.', laid_quotes: ['Nothing on it.'], laid_in_rounds: [`${me}2`], laid_line_positions: [0], laid_sightings: undefined, count: 1 })]);
    assert.ok(p.endsWith(`YOUR COUNT: 3. Conceded by count: LINK ${L}1.`), p);
    assert.ok(p.includes(`THIS ENTRY CONCEDES LINK ${L}1.`));
    const gone = { ...rounds, [`${me}4`]: `I withdraw "${LINE}"` };
    assert.ok(entryFactsBlock({ phase2_ledger: [entry()] } as any, side, gone).includes(`YOU WITHDREW: [${me}4]`));
    const line = (n: number) => ({ line_num: n, round: `${me}3`, line: `Line ${n} against my keystone.` });
    const key = { order7_keystone: { [side]: { joined_lines: [line(7)], own_words_lines: [line(8), line(9)] } }, phase2_entered_conceded: [{ side, id: `${L}5`, source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: [7, 8] }] };
    const k = print([], key);
    for (const s of [`KEYSTONE CONCEDE | LINK ${L}5 | entered after Round 4`, '(line 7)', '(line 8)', 'YOUR COUNT: 0.']) assert.ok(k.includes(s), s);
    assert.ok(!k.includes('(line 9)'), 'a line that was not entered');
    assert.equal(print([], { ...key, phase2_entered_conceded: [] }), '');
  }));
}

test('P227-5: the lines of the count are its first and its last ones where one step is counted once, else its first ones', () => {
  const was = process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
  process.env.ONE_STEP_COUNTS_ONCE_ENABLED = 'false';
  assert.deepEqual(countedSightings({ laid_sightings: [1, 2, 3].map(n => ({ round: 'CR1', quote: `line ${n}` })), count: 2 } as any).map(x => x.quote), ['line 1', 'line 2']);
  process.env.ONE_STEP_COUNTS_ONCE_ENABLED = 'true';
  const s = [1, 2, 3, 4].map(n => ({ round: 'CR1', quote: `line ${n}` }));
  assert.deepEqual(countedSightings({ laid_sightings: s, count: 2 } as any).map(x => x.quote), ['line 1', 'line 4']);
  assert.deepEqual(countedSightings({ laid_quotes: [], count: 1, round: 'CR2', quote: 'q' } as any), [{ round: 'CR2', quote: 'q' }]);
  if (was === undefined) delete process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
  else process.env.ONE_STEP_COUNTS_ONCE_ENABLED = was;
});

test('P227-6: it reaches the page of its own side in Rounds 3 and 4; off, the request is the same to the letter', async () => {
  const mk = (num: number, side: string, round: string, quote: string, link_id: string): any => ({ num, side, round, entered_after_round: 2, line_pos_in_round: 1, link_id, quote, class: 'CLASS 2', status: 'OPEN', count: 1, card: { l1_verse: '', l2_lexicon: {}, l3_support: 'NONE_CITED', l4_footing: {}, establishment: 'x' }, laid_in_rounds: [round], laid_quotes: [quote], laid_line_positions: [1] });
  const cfg = { enabled: true, readingsEnabled: true, debatersEntriesEnabled: true, concedeByCountEnabled: true };
  const seat = (role: string, fam = 'openrouter', api_model = 'minimax/minimax-m4') => ({ seat: role, fam, api_model, max_tokens: 8192, role });
  const cp = (): any => ({
    schema_version: '2.0', run_token: 'p227', stage_cursor: 'ROUND_D3', created_at: '', updated_at: '', flags: {},
    request: { topic: 'Did the servant eat?', defender: { seat: 'minimax', profile: 'oracle' }, challenger: { seat: 'sonnet', profile: 'plain' }, defender_position: 'yes', challenger_position: 'no', bad_testimony_dashboard: cfg },
    seats: { defender: { ...seat('defender'), seat: 'minimax' }, challenger: { ...seat('challenger'), seat: 'sonnet' }, panel: [], alternates: [], enforcer: seat('enforcer'), enforcer2: seat('enforcer2'), judge_order_id: 1, judge_order_label: 't' },
    arsenal: { oracle_side: 'defender', guards: [], conclusions: [], tensions: [] },
    rounds: { CR1: '[L1] row\nDefender words here.', DR1: '[L1] row\nChallenger words here.', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x' },
    verse_sheets: {}, l2_sheets: {}, conversation_history: { defender: [], challenger: [] }, round_records: [], call_costs: [], enforcer_log: [],
    bad_testimony_dashboard: { config: cfg, phase2_ledger: [mk(1, 'DEFENDER', 'CR1', 'Defender words here.', 'D1'), mk(2, 'CHALLENGER', 'DR1', 'Challenger words here.', 'C1')] },
  });
  const ask = async (round: string, value: string | undefined): Promise<string> => {
    const seen: any[] = [];
    await on(value, () => stageSingleRound(cp(), {
      db: { readVersesByRefs: async () => [], readVersesForTopic: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] },
      llm: { call: async (req: any) => { seen.push(req.messages); return { text: 'LINK 1: SUPPORTED.', usage: { input_tokens: 1, output_tokens: 1 }, cost_usd: 0, finish_reason: 'stop' }; } },
    } as any, round as any));
    return JSON.stringify(seen[0]);
  };
  for (const [round, own, not] of [['D3', 'Defender', 'Challenger'], ['C3', 'Challenger', 'Defender'], ['D4', 'Defender', 'Challenger'], ['C4', 'Challenger', 'Defender']]) {
    const [off, yes] = [await ask(round, undefined), await ask(round, 'true')];
    assert.equal(off, await ask(round, 'false'));
    assert.ok(!off.includes('THE RECORD OF YOUR ENTRIES'), round);
    const at = yes.indexOf('THE RECORD OF YOUR ENTRIES');
    assert.ok(at > 0 && yes.slice(at).includes(`${own} words here.`) && !yes.slice(at).includes(`${not} words here.`), round);
    assert.equal(yes.slice(0, at - 4), off.slice(0, at - 4), `${round}: what stands before it is the same`);
  }
});
