/** Phase 293 -- a keystone that gives no answer to the topic, also after its one return: its side cannot prevail by it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAIN_CLOSING, MARK_OPENING, afterRoundKeystoneLine, sidesWithoutTopicAnswer, stageKeystoneLine, topicOpening } from '../orchestrator/stages_keystone_line.ts';
import { NO_TOPIC_ANSWER_LINE, aggregatePanelOutcomes, deriveSeatOutcome, renderLedgerMarkdown } from '../core/verdict_ledger.ts';
import type { VerdictLedger } from '../core/verdict_ledger.ts';
import type { DebateCheckpoint, OrchestratorTransports, RoundKey } from '../orchestrator/types.ts';

process.env.KEYSTONE_FROZEN_ENABLED = 'true';
const TOPIC = 'Did Christ have a biological father';
const SIDES = [{ d: 'D', first: 'CR1', side: 'defender', up: 'DEFENDER' }, { d: 'C', first: 'DR1', side: 'challenger', up: 'CHALLENGER' }] as const;
type Side = (typeof SIDES)[number];
const GOOD = 'Christ had a biological father, Joseph.';
const HEDGE = 'Joseph was a just man.';
const chain = (d: string, last: string): string => `DECLARED CHAIN\n${d}1: The first claim. [L1] Romans 1:3\n${d}2: ${last}`;
const waiting = (s: Side, last: string): DebateCheckpoint => {
  const text = chain(s.d, last);
  return afterRoundKeystoneLine({
    run_token: 'T', flags: {}, request: { topic: TOPIC }, call_costs: [], rounds: { [s.first]: text }, stage_cursor: 'NEXT',
    round_records: [{ round_key: `${s.d}1`, side: s.side, text }],
    seats: { defender: { seat: 'a', fam: 'f', api_model: 'm' }, challenger: { seat: 'b', fam: 'f', api_model: 'm' } },
    conversation_history: { defender: [], challenger: [], [s.side]: [{ role: 'assistant', content: text }] },
  } as unknown as DebateCheckpoint, `${s.d}1` as RoundKey);
};
/** The readers answer by the line on their page; the debater gives its replies in order. Runs until the round goes on. */
async function play(s: Side, last: string, replies: Array<string | Error>, reader: (line: string, seat: string) => string = l => (l.includes(HEDGE) ? 'NO' : 'YES')) {
  const pages: string[] = [];
  let read = 0;
  const t = { llm: { call: async (r: { seat: string; messages: Array<{ content: string }> }) => {
    const page = r.messages.at(-1)!.content;
    if (/^terra-/.test(r.seat)) {
      if (!page.startsWith('The topic is:')) return { text: 'I accept.', usage: {}, cost_usd: 0 };
      read++;
      return { text: JSON.stringify({ items: [{ num: 1, answer: reader(page, r.seat), quote: 'NONE', unanswered: 'All.' }] }), usage: {}, cost_usd: 0 };
    }
    pages.push(page);
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    return { text: String(reply), usage: {}, cost_usd: 0 };
  } } } as unknown as OrchestratorTransports;
  let cp = waiting(s, last);
  let steps = 0;
  while (cp.stage_cursor === 'KEYSTONE_LINE' && steps++ < 5) cp = await stageKeystoneLine(cp, t);
  return { cp, pages, read, steps, rec: cp.keystone_lines![0] };
}
const topicPage = [topicOpening(TOPIC), CHAIN_CLOSING].join('\n');

test('P293-1: sent back once for the topic; an answer then holds nothing against the side', async () => {
  for (const s of SIDES) {
    const r = await play(s, `KEYSTONE: ${HEDGE}`, [chain(s.d, `KEYSTONE: ${GOOD}`)]);
    assert.deepEqual([r.pages, r.read, r.rec.state, r.rec.declared, sidesWithoutTopicAnswer(r.cp)], [[topicPage], 4, 'RETYPED', GOOD, []]);
  }
});

test('P293-2: no answer again, in other words, in the same words or with no chain: that side is named', async () => {
  for (const s of SIDES) {
    for (const [reply, read] of [[chain(s.d, `KEYSTONE: ${HEDGE} So it is written.`), 4], [chain(s.d, `KEYSTONE: ${HEDGE}`), 2], ['I stand on it.', 2]] as const) {
      const r = await play(s, `KEYSTONE: ${HEDGE}`, [reply]);
      assert.deepEqual([r.pages.length, r.read, r.cp.stage_cursor, sidesWithoutTopicAnswer(r.cp)], [1, read, 'NEXT', [s.up]], reply);
    }
  }
});

test('P293-3: one reader is not enough, and a call that failed is held against nobody', async () => {
  for (const s of SIDES) {
    const split = await play(s, `KEYSTONE: ${HEDGE}`, [], (_, seat) => (seat === 'terra-C' ? 'NO' : 'YES'));
    assert.deepEqual([split.pages, sidesWithoutTopicAnswer(split.cp)], [[], []]);
    const failed = await play(s, `KEYSTONE: ${HEDGE}`, [new Error('timeout')]);
    assert.deepEqual([failed.rec.state, sidesWithoutTopicAnswer(failed.cp)], ['NOT_ASKED', []]);
    let n = 0;
    const later = await play(s, `KEYSTONE: ${HEDGE}`, [chain(s.d, `KEYSTONE: ${HEDGE} Yea.`)], (_, seat) => (n++ < 2 || seat === 'terra-C' ? 'NO' : 'YES'));
    assert.deepEqual(sidesWithoutTopicAnswer(later.cp), []);
  }
});

test('P293-4: a return for the mark is no door to a keystone without an answer; the topic has its own one return', async () => {
  for (const s of SIDES) {
    const r = await play(s, GOOD, [chain(s.d, `KEYSTONE: ${HEDGE}`), chain(s.d, `KEYSTONE: ${GOOD}`)]);
    assert.deepEqual([r.pages, sidesWithoutTopicAnswer(r.cp), r.rec.declared], [[[MARK_OPENING, CHAIN_CLOSING].join('\n'), topicPage], [], GOOD]);
    const again = await play(s, GOOD, [chain(s.d, `KEYSTONE: ${HEDGE}`), chain(s.d, `KEYSTONE: ${HEDGE} Yea.`)]);
    assert.deepEqual([again.pages.length, again.cp.stage_cursor, sidesWithoutTopicAnswer(again.cp)], [2, 'NEXT', [s.up]]);
  }
});

const ledger = (broken: string[] = [], keystones = ['D2', 'C2']): VerdictLedger => ({
  links: ['D1', 'D2', 'C1', 'C2'].map(id => ({
    id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status: broken.includes(id) ? 'UNFOOTED_L4' : 'FOOTED', is_keystone: keystones.includes(id), reason: '',
  })),
  collisions: [], answer_checks: [],
} as unknown as VerdictLedger);
const result = (silent: Array<'DEFENDER' | 'CHALLENGER'>, broken: string[] = []): string => deriveSeatOutcome(ledger(broken), { no_topic_answer_sides: silent }).result_word;

test('P293-5: such a side wins on no sheet; the other side wins only where its own chain stands', () => {
  assert.equal(result([]), 'DEFENDER WINS');
  assert.equal(result(['DEFENDER']), 'CHALLENGER WINS');
  assert.equal(result(['DEFENDER'], ['C2']), 'UNDERDETERMINED');
  assert.equal(result(['CHALLENGER'], ['D2']), 'UNDERDETERMINED');
  assert.equal(result([], ['D2']), 'CHALLENGER WINS');
  assert.equal(result(['CHALLENGER']), 'DEFENDER WINS');
  assert.equal(result(['DEFENDER', 'CHALLENGER']), 'UNDERDETERMINED');
});

test('P293-6: the keystone counts once as failed, and the sheet says why', () => {
  for (const s of SIDES) {
    for (const broken of [[], [`${s.d}2`]]) {
      const l = ledger(broken);
      const d = deriveSeatOutcome(l, { no_topic_answer_sides: [s.up] });
      const [bd, sum, standing] = s.d === 'D' ? [d.def_breakdown, d.def_links_summary, d.defense_standing] : [d.chal_breakdown, d.chal_links_summary, d.challenge_standing];
      assert.deepEqual([bd.total, sum?.failed_links, standing], [1, [`${s.d}2`], 'KEYSTONE BROKEN']);
      assert.ok(renderLedgerMarkdown('sol', l, d).includes(`\n${s.up} ${s.d}2 -- ${NO_TOPIC_ANSWER_LINE}\n`));
    }
    const none = deriveSeatOutcome(ledger());
    assert.equal(renderLedgerMarkdown('sol', ledger(), none).includes('NO ANSWER TO THE TOPIC'), false);
    // The sheet names no keystone: the last link of that side is it.
    const unnamed = deriveSeatOutcome(ledger([], []), { no_topic_answer_sides: [s.up] });
    assert.deepEqual((s.d === 'D' ? unnamed.def_links_summary : unnamed.chal_links_summary)?.failed_links, [`${s.d}2`]);
  }
});

test('P293-7: three sheets, one side without an answer: it does not prevail', () => {
  const seats = (silent: Array<'DEFENDER' | 'CHALLENGER'>) => ['a', 'b', 'c'].map(seat => ({ seat, removed: false, derived: deriveSeatOutcome(ledger(), { no_topic_answer_sides: silent }) }));
  assert.equal(aggregatePanelOutcomes(seats([])).outcome, 'DEFENDER PREVAILS');
  assert.equal(aggregatePanelOutcomes(seats(['DEFENDER'])).outcome, 'CHALLENGER PREVAILS');
  assert.equal(aggregatePanelOutcomes(seats(['DEFENDER', 'CHALLENGER'])).outcome, 'UNDERDETERMINED');
});
