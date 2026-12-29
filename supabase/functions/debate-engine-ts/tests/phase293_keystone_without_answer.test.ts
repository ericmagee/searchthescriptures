/** Phase 293 -- the Central Enforcer approves the keystone of either side; one that is refused twice is NULL (Walls 20740, 20741, 20743). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAIN_CLOSING, MARK_OPENING, NONE_DECLARED_OPENING, WHOLE_CHAIN_CLOSING, afterRoundKeystoneLine, approvalQuestion, notApprovedOpening, stageKeystoneLine } from '../orchestrator/stages_keystone_line.ts';
import { nullKeystones } from '../core/frozen_keystone.ts';
import { aggregatePanelOutcomes, checklistWithNullKeystones, deriveSeatOutcome, extractCanonicalChecklist, renderLedgerMarkdown } from '../core/verdict_ledger.ts';
import type { LedgerSide, NullKeystone, VerdictLedger } from '../core/verdict_ledger.ts';
import type { DebateCheckpoint, OrchestratorTransports, RoundKey } from '../orchestrator/types.ts';

process.env.KEYSTONE_FROZEN_ENABLED = 'true';
const TOPIC = 'Did Christ have a biological father';
const SIDES = [{ d: 'D', first: 'CR1', side: 'defender', up: 'DEFENDER' }, { d: 'C', first: 'DR1', side: 'challenger', up: 'CHALLENGER' }] as const;
type Side = (typeof SIDES)[number];
const GOOD = 'Christ had a biological father, Joseph.';
const TRUE_WORD = 'Scripture is true.';
const chain = (d: string, last: string): string => `DECLARED CHAIN\n${d}1: The first claim. [L1] Romans 1:3\n${d}2: ${last}`;
const NO_CHAIN = 'NO CHAIN';
const waiting = (s: Side, last: string): DebateCheckpoint => {
  const text = last === NO_CHAIN ? 'My case is plain.' : chain(s.d, last);
  return afterRoundKeystoneLine({
    run_token: 'T', flags: {}, request: { topic: TOPIC }, call_costs: [], rounds: { [s.first]: text }, stage_cursor: 'NEXT',
    round_records: [{ round_key: `${s.d}1`, side: s.side, text }],
    seats: { defender: { seat: 'a', fam: 'f', api_model: 'm' }, challenger: { seat: 'b', fam: 'f', api_model: 'm' }, enforcer: { seat: 'enf', fam: 'f', api_model: 'e' }, judges: [] },
    enforcer_posture_exchanges: { enf: { placed: true, exchange: [{ role: 'user', content: 'POSTURE' }, { role: 'assistant', content: 'SIGNED' }] } },
    conversation_history: { defender: [], challenger: [], [s.side]: [{ role: 'assistant', content: text }] },
  } as unknown as DebateCheckpoint, `${s.d}1` as RoundKey);
};
const said = (answer: string, more: Record<string, unknown> = {}): string =>
  JSON.stringify({ items: [{ num: 1, answer, quote: 'NONE', statement: 'It says so in plain words.', undecided: answer === 'APPROVED' ? 'NONE' : 'Whether he had a father', layers: { l1: 'NONE DECLARED', l2: 'NONE DECLARED', l3: 'NONE DECLARED', l4: 'NONE DECLARED' }, ...more }] });
const byLine = (page: string): string => said(page.includes(TRUE_WORD) ? 'NOT APPROVED' : 'APPROVED');
type Reply = string | Error | { text: string; finish_reason: string };
async function play(s: Side, last: string, replies: Array<string | Error>, enforcer: (page: string, n: number) => Reply = byLine) {
  const pages: string[] = [];
  const asked: Array<Array<{ role: string; content: string }>> = [];
  const t = { llm: { call: async (r: { seat: string; messages: Array<{ role: string; content: string }> }) => {
    const mine = r.seat === 'enf';
    (mine ? asked : pages as unknown[]).push(mine ? r.messages : r.messages.at(-1)!.content);
    const reply = mine ? enforcer(r.messages.at(-1)!.content, asked.length) : replies.shift();
    if (reply instanceof Error) throw reply;
    return { usage: {}, cost_usd: 0, ...(typeof reply === 'object' ? reply : { text: String(reply) }) };
  } } } as unknown as OrchestratorTransports;
  let cp = waiting(s, last);
  let steps = 0;
  while (cp.stage_cursor === 'KEYSTONE_LINE' && steps++ < 5) cp = await stageKeystoneLine(cp, t);
  const rec = cp.keystone_lines![0];
  return { cp, pages, asked, rec, answers: rec.approvals?.map(a => a.answer), nulls: nullKeystones(cp) };
}
const refusedPage = [notApprovedOpening(TOPIC, 'Whether he had a father'), CHAIN_CLOSING].join('\n');
const isNull = (s: Side): NullKeystone[] => [{ side: s.up, ids: [`${s.d}2`] }];

test('P293-1: approved at once, right or wrong; the same page for either side, behind the signed posture', async () => {
  for (const s of SIDES) {
    for (const line of [GOOD, 'Christ had no biological father.']) {
      const r = await play(s, `KEYSTONE: ${line} Footing: [L1] Romans 1:3`, []);
      assert.deepEqual([r.pages, r.answers, r.nulls, r.rec.state], [[], ['APPROVED'], [], 'SAME']);
      assert.deepEqual(r.asked[0].map(m => m.content).slice(1), ['POSTURE', 'SIGNED', approvalQuestion(TOPIC, line, '[L1] Romans 1:3')]);
    }
    assert.ok((await play(s, `KEYSTONE: ${GOOD}`, [])).asked[0].at(-1)!.content.includes('The footing the side declared with it: NONE DECLARED.'));
  }
});

test('P293-2: refused, sent back once, then approved: nothing stands against the side', async () => {
  for (const s of SIDES) {
    const r = await play(s, `KEYSTONE: ${TRUE_WORD}`, [chain(s.d, `KEYSTONE: ${GOOD}`)]);
    assert.deepEqual([r.pages, r.answers, r.rec.state, r.rec.declared, r.nulls], [[refusedPage], ['NOT APPROVED', 'APPROVED'], 'RETYPED', GOOD, []]);
  }
});

test('P293-3: refused twice, given back in the same words, blank, or with no chain: NULL', async () => {
  for (const s of SIDES) {
    for (const [reply, asked] of [[chain(s.d, `KEYSTONE: ${TRUE_WORD} So it is written.`), 2], [chain(s.d, `KEYSTONE: ${TRUE_WORD}`), 1], [chain(s.d, 'KEYSTONE:'), 1], ['I stand on it.', 1]] as const) {
      const r = await play(s, `KEYSTONE: ${TRUE_WORD}`, [reply]);
      assert.deepEqual([r.pages.length, r.asked.length, r.cp.stage_cursor, r.nulls], [1, asked, 'NEXT', isNull(s)], reply);
    }
  }
});

test('P293-4: an answer that failed, was cut or cannot be read is asked for once more; then nothing is held against the side', async () => {
  for (const s of SIDES) {
    for (const bad of [new Error('timeout'), '', 'I approve.', said('MAYBE'), said('NOT APPROVED', { statement: '' }), { text: said('NOT APPROVED'), finish_reason: 'length' }] as Reply[]) {
      const never = await play(s, `KEYSTONE: ${TRUE_WORD}`, [], () => bad);
      assert.deepEqual([never.asked.length, never.pages, never.answers, never.nulls], [2, [], ['NOT ASKED'], []]);
      const second = await play(s, `KEYSTONE: ${GOOD}`, [], (_, n) => (n === 1 ? bad : said('APPROVED')));
      assert.deepEqual([second.asked.length, second.answers], [2, ['APPROVED']]);
    }
    // A blank layer is asked for again; a decision that stands without it still counts.
    const blank = await play(s, `KEYSTONE: ${GOOD}`, [], () => said('APPROVED', { layers: {} }));
    assert.deepEqual([blank.asked.length, blank.answers], [2, ['APPROVED']]);
    const under = await play(s, `KEYSTONE: ${TRUE_WORD}`, [chain(s.d, `KEYSTONE: ${GOOD}`)], (p, n) => (n === 1 ? said('NOT_APPROVED', { undecided: 'NONE' }) : byLine(p)));
    assert.ok(!under.pages[0].includes('undecided') && under.pages[0].includes(`The topic is: ${TOPIC}.`));
    // The side's own call failed: it had no return.
    assert.deepEqual((await play(s, `KEYSTONE: ${TRUE_WORD}`, [new Error('timeout'), new Error('timeout')])).nulls, []);
    // It failed once: the return is asked for once more, and that one counts.
    const again = await play(s, `KEYSTONE: ${TRUE_WORD}`, [new Error('timeout'), chain(s.d, `KEYSTONE: ${TRUE_WORD}`)]);
    assert.deepEqual([again.pages.length, again.nulls], [2, isNull(s)]);
  }
});

test('P293-5: a line retyped only for its mark is not asked about again; mark and refusal go back on one page', async () => {
  for (const s of SIDES) {
    const mark = await play(s, GOOD, [chain(s.d, `KEYSTONE: ${GOOD}`)]);
    assert.deepEqual([mark.pages, mark.asked.length, mark.nulls], [[[MARK_OPENING, CHAIN_CLOSING].join('\n')], 1, []]);
    const both = await play(s, TRUE_WORD, [chain(s.d, `KEYSTONE: ${GOOD}`)]);
    assert.deepEqual(both.pages, [[MARK_OPENING, refusedPage].join('\n')]);
    // A return for the mark is no door to a line without a position; that has its own one return.
    const door = await play(s, GOOD, [chain(s.d, `KEYSTONE: ${TRUE_WORD}`), chain(s.d, `KEYSTONE: ${TRUE_WORD} Yea.`)]);
    assert.deepEqual([door.pages.length, door.nulls], [2, isNull(s)]);
  }
});

const ledger = (broken: string[] = [], keystones = ['D3', 'C3'], collisions: unknown[] = []): VerdictLedger => ({
  links: ['D1', 'D2', 'D3', 'C1', 'C2', 'C3'].map(id => ({
    id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status: broken.includes(id) ? 'UNFOOTED_L4' : 'FOOTED', is_keystone: keystones.includes(id), reason: '',
  })),
  collisions, answer_checks: [],
} as unknown as VerdictLedger);
const press = (id: string, grade = 'UNDERDETERMINED'): unknown => ({ id: 'P1', verse: 'Romans 1:3', def_link: id[0] === 'D' ? id : null, chal_link: id[0] === 'C' ? id : null, grade, reason: '', layers: {} });
const nullsOf = (...sides: LedgerSide[]): NullKeystone[] => sides.map(side => ({ side, ids: [side === 'DEFENDER' ? 'D3' : 'C3'] }));
const sheet = (sides: LedgerSide[], l: VerdictLedger = ledger()) => deriveSeatOutcome(l, { null_keystones: nullsOf(...sides) });

test('P293-6: a side with a NULL keystone wins on no sheet; the other wins only with its own chain, and a Challenger only with its keystone pressed and standing', () => {
  const pressed = ledger([], undefined, [press('C3')]);
  assert.equal(sheet([]).result_word, 'DEFENDER WINS');
  assert.equal(sheet(['DEFENDER'], pressed).result_word, 'CHALLENGER WINS');
  assert.equal(sheet(['DEFENDER']).result_word, 'UNDERDETERMINED');
  assert.equal(sheet(['DEFENDER'], ledger(['C3'], undefined, [press('C3')])).result_word, 'UNDERDETERMINED');
  assert.equal(sheet(['CHALLENGER']).result_word, 'DEFENDER WINS');
  assert.equal(sheet(['CHALLENGER'], ledger(['D3'])).result_word, 'UNDERDETERMINED');
  assert.equal(sheet(['DEFENDER', 'CHALLENGER'], pressed).result_word, 'UNDERDETERMINED');
  // Two other links of the Defender fell: its links decide, as they would without NULL.
  assert.equal(sheet([], ledger(['D1', 'D2'])).result_word, 'CHALLENGER WINS');
  assert.equal(sheet(['DEFENDER'], ledger(['D1', 'D2'])).result_word, 'CHALLENGER WINS');
});

test('P293-7: nothing written on a NULL keystone is counted, and the label says so', () => {
  for (const s of SIDES) {
    const k = `${s.d}3`;
    const plain = sheet([s.up]);
    const [standing, bd, sum, ks] = s.d === 'D'
      ? [plain.defense_standing, plain.def_breakdown, plain.def_links_summary, plain.keystone_status] : [plain.challenge_standing, plain.chal_breakdown, plain.chal_links_summary, plain.chal_keystone_status];
    assert.deepEqual([standing, bd.total, sum?.failed_links, ks], ['KEYSTONE NULL', 0, [], 'NULL']);
    for (const l of [ledger([k]), ledger([], undefined, [press(k, s.d === 'D' ? 'AGAINST_DEFENDER' : 'AGAINST_CHALLENGER')])]) {
      const d = sheet([s.up], l);
      assert.deepEqual([d.result_word, d.def_breakdown.total, d.chal_breakdown.total], [plain.result_word, 0, 0]);
    }
    for (const entry of [{ id: k, source: 'COUNT' }, { id: s.d === 'C' ? 'CK' : k, source: 'KEYSTONE_SELF_CONCEDE' }]) {
      const d = deriveSeatOutcome(ledger(), { null_keystones: nullsOf(s.up), entered_conceded_links: [{ side: s.up, ...entry }] as never });
      assert.deepEqual([d.result_word, d.def_breakdown.total + d.chal_breakdown.total], [plain.result_word, 0]);
    }
    const page = renderLedgerMarkdown('sol', ledger(), plain);
    assert.ok(page.includes('KEYSTONE NULL, 2 OTHER LINKS NOT CHALLENGED'), page.slice(0, 1500));
    assert.ok(page.includes('KEYSTONE NULL: this keystone takes no firm position on the topic'));
    assert.ok(!renderLedgerMarkdown('sol', ledger(), sheet([])).includes('KEYSTONE NULL'));
  }
});

test('P293-8: three sheets with a NULL side', () => {
  const seats = (...sides: LedgerSide[]) => ['a', 'b', 'c'].map(seat => ({ seat, removed: false, derived: sheet(sides, ledger([], undefined, [press('C3')])) }));
  assert.equal(aggregatePanelOutcomes(seats()).outcome, 'DEFENDER PREVAILS');
  assert.equal(aggregatePanelOutcomes(seats('DEFENDER')).outcome, 'CHALLENGER PREVAILS');
  assert.equal(aggregatePanelOutcomes(seats('CHALLENGER')).outcome, 'DEFENDER PREVAILS');
  assert.equal(aggregatePanelOutcomes(seats('DEFENDER', 'CHALLENGER')).outcome, 'UNDERDETERMINED');
});

test('P293-9: the list for the judges names it once and holds neither the link nor the presses on it', () => {
  const list = {
    defender_links: ['D1', 'D2'].map(id => ({ id, is_keystone: id === 'D2' })), challenger_links: ['C1', 'C2'].map(id => ({ id, is_keystone: id === 'C2' })),
    pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Romans 1:3', target_link: 'D2' }, { id: 'V2', side: 'DEFENDER', verse: 'Luke 1:35', target_link: 'D2' }],
    collisions: [
      { id: 'P1', target_side: 'DEFENDER', def_link: 'D2', chal_link: null, verses: ['Romans 1:3', 'Luke 1:35'] },
      { id: 'P2', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, verses: ['Romans 1:3'] },
    ],
  } as never;
  const out = checklistWithNullKeystones(list, [{ side: 'DEFENDER', ids: ['D2'] }]);
  assert.deepEqual([out.defender_links.map(l => l.id), out.challenger_links.length, out.collisions.map(c => c.id)], [['D1'], 2, ['P2']]);
  assert.deepEqual(out.pressed_verses.map(v => [v.id, v.target_link]), [['V1', 'D1']]);
  assert.equal(out.null_keystones?.length, 1);
  assert.equal(checklistWithNullKeystones(out, [{ side: 'DEFENDER', ids: ['D2'] }]), out);
  assert.equal(checklistWithNullKeystones(list, []), list);
});

test('P293-10: a conclusion under the chain is no second keystone; an older debate keeps it', () => {
  const DR1 = `${chain('C', "KEYSTONE: David's seed reaches him through Mary ([L1] Romans 1:3)")}\n\nConclusion [L4]: Christ had no biological father.`;
  const keystone = (rounds: Record<string, string>) => extractCanonicalChecklist(rounds).challenger_links.filter(l => l.is_keystone).map(l => l.id);
  assert.deepEqual(keystone({ DR1 }), ['C2']);
  assert.deepEqual(keystone({ DR1, DR2: 'MY KEYSTONE, AS DECLARED: x' }), ['C2']);
  assert.deepEqual(keystone({ DR1, DR2: 'A round of an older debate.' }), ['CK']);
  process.env.KEYSTONE_FROZEN_ENABLED = '';
  assert.deepEqual(keystone({ DR1 }), ['CK']);
  process.env.KEYSTONE_FROZEN_ENABLED = 'true';
});

test('P293-11: a side that declares no keystone, also after its one return, is NULL; nobody is asked (Wall 20765 A)', async () => {
  const none = [NONE_DECLARED_OPENING, CHAIN_CLOSING].join('\n');
  const cut = { text: 'I have', finish_reason: 'length' };
  for (const s of SIDES) {
    const blank = [{ side: s.up, ids: [`${s.d}2`], none_declared: true }];
    for (const last of ['KEYSTONE:', 'KEYSTONE: Footing: [L1] Romans 1:3']) {
      for (const reply of ['I stand on it.', chain(s.d, 'KEYSTONE:')]) {
        const r = await play(s, last, [reply]);
        assert.deepEqual([r.pages, r.asked.length, r.answers, r.nulls, r.cp.stage_cursor], [[none], 0, ['NO KEYSTONE DECLARED'], blank, 'NEXT'], `${last} / ${reply}`);
      }
      const back = await play(s, last, [chain(s.d, `KEYSTONE: ${GOOD}`)]);
      assert.deepEqual([back.asked.length, back.answers, back.nulls, back.rec.declared], [1, ['APPROVED'], [], GOOD]);
      // It comes back without its blank link: the last link that has words is its keystone.
      const shorter = await play(s, last, [`DECLARED CHAIN\n${s.d}1: KEYSTONE: ${GOOD}`]);
      assert.deepEqual([shorter.answers, shorter.nulls, shorter.cp.rounds[s.first]!.includes(`${s.d}2`)], [['APPROVED'], [], false]);
      for (const bad of [new Error('timeout'), '', cut] as never[]) assert.deepEqual((await play(s, last, [bad, bad])).nulls, [], String(bad));
    }
    // No chain at all: the page does not speak of other links, and no link is taken out.
    const without = await play(s, NO_CHAIN, ['My case is plain.']);
    assert.deepEqual([without.pages, without.asked.length, without.nulls], [[[NONE_DECLARED_OPENING, WHOLE_CHAIN_CLOSING].join('\n')], 0, [{ side: s.up, ids: [], none_declared: true }]]);
    assert.ok(!WHOLE_CHAIN_CLOSING.includes('other links'));
    assert.deepEqual((await play(s, NO_CHAIN, [chain(s.d, `KEYSTONE: ${GOOD}`)])).nulls, []);
  }
});

test('P293-12: a side without a keystone keeps all its links in the count, and the line says that it declared none', () => {
  for (const s of SIDES) {
    const nulls: NullKeystone[] = [{ side: s.up, ids: [], none_declared: true }];
    const d = deriveSeatOutcome(ledger([], undefined, [press('C3')]), { null_keystones: nulls });
    assert.equal(d.result_word, s.d === 'D' ? 'CHALLENGER WINS' : 'DEFENDER WINS');
    const page = renderLedgerMarkdown('sol', ledger([], undefined, [press('C3')]), d);
    assert.ok(page.includes(s.d === 'D' ? 'KEYSTONE NULL, 3 OTHER LINKS NOT CHALLENGED:' : 'KEYSTONE NULL, 1/1 OTHER LINKS SUSTAINED, 2 NOT CHALLENGED:'));
    assert.ok(page.includes(`${s.up} -- KEYSTONE NULL: this side declared no keystone, also after it was sent back once. This side cannot win.`));
    assert.ok(page.includes(`\n${s.d === 'D' ? '' : 'CHALLENGER '}KEYSTONE: NULL\n`) && !page.includes('NONE (no keystone named)'));
    assert.ok(!page.includes('undefined') && !page.includes('this keystone takes no firm position'));
  }
});
