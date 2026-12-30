import test from 'node:test';
import assert from 'node:assert/strict';
import { noChangeWithStep } from '../core/withdrawn_step.ts';
import {
  CHAIN_CLOSING, DIFFERS_OPENING, HEADING_OPENING, MARK_OPENING, ONE_SENTENCE_OPENING,
  afterRoundKeystoneLine, keystoneLinePage, stageKeystoneLine, approvalQuestion, notApprovedOpening,
} from '../orchestrator/stages_keystone_line.ts';
import { FROZEN_BLOCK, FROZEN_BLOCK_DEBATERS, readerWordsFrozen } from '../core/frozen_keystone_words.ts';
import { PHASE2_KEYSTONE_P4_PROMPT, applyPhase2DebaterSystemPrompt, buildKeystoneVsGrantsEntries, getEffectiveOrder7KeystoneSystemPrompt } from '../core/bad_testimony_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports, RoundKey } from '../orchestrator/types.ts';

process.env.KEYSTONE_FROZEN_ENABLED = 'true';
const TOPIC = 'Did Christ have a biological father';
const SIDES = [
  { d: 'D', first: 'CR1', third: 'CR3', side: 'defender' },
  { d: 'C', first: 'DR1', third: 'DR3', side: 'challenger' },
] as const;
type Side = (typeof SIDES)[number];
const chain = (d: string, last = 'KEYSTONE: Christ had a biological father, Joseph.') =>
  `Opening.\n\nDECLARED CHAIN\n${d}1: The first claim. [L1] Romans 1:3\n${d}2: ${last}`;

function cpOf(s: Side, rounds: Record<string, string>, key: RoundKey, lines: unknown[] = []): DebateCheckpoint {
  const text = rounds[key[1] === '1' ? s.first : s.third];
  return {
    run_token: 'T', flags: {}, request: { topic: TOPIC }, call_costs: [], rounds, stage_cursor: 'NEXT',
    round_records: [{ round_key: key, side: s.side, text }],
    seats: { defender: { seat: 'a', fam: 'f', api_model: 'm' }, challenger: { seat: 'b', fam: 'f', api_model: 'm' }, enforcer: { seat: 'enf', fam: 'f', api_model: 'e' }, judges: [] },
    conversation_history: { defender: [], challenger: [], [s.side]: [{ role: 'user', content: 'q' }, { role: 'assistant', content: text }] },
    keystone_lines: lines,
  } as unknown as DebateCheckpoint;
}
const enforcerSays = (answer: string) => JSON.stringify({ items: [{ num: 1, answer, quote: 'a father', statement: 'It says so.', undecided: answer === 'APPROVED' ? 'NONE' : 'Whether he had one', layers: { l1: 'NONE', l2: 'NONE', l3: 'NONE', l4: 'NONE' } }] });
/** The debater's replies, in `seen` the pages it got; the Central Enforcer answers as told. */
function answers(text: string | Error, seen: string[] = [], enforcer = 'APPROVED', asked: string[] = []): OrchestratorTransports {
  return { llm: { call: async (r: { stage: string; seat: string; messages: Array<{ content: string }> }) => {
    const page = r.messages.at(-1)!.content;
    if (r.seat === 'enf') {
      asked.push(page);
      return { text: enforcerSays(enforcer), usage: {}, cost_usd: 0 };
    }
    seen.push(page);
    if (text instanceof Error) throw text;
    return { text, usage: {}, cost_usd: 0 };
  } } } as unknown as OrchestratorTransports;
}
const FIRST = (s: Side) => [{ round_key: `${s.d}1`, state: 'SAME', declared: '' }];

test('P286-1: a round 1 as it should be is read by the Central Enforcer and goes on; nothing goes back', async () => {
  for (const s of SIDES) {
    const moved = chain(s.d).replace(`${s.d}2: KEYSTONE:`, `KEYSTONE: ${s.d}2:`);
    for (const first of [chain(s.d), moved]) {
      const wait = afterRoundKeystoneLine(cpOf(s, { [s.first]: first }, `${s.d}1`), `${s.d}1`);
      assert.equal(wait.stage_cursor, 'KEYSTONE_LINE');
      assert.equal(wait.conversation_history![s.side][1].content, chain(s.d));
      const [seen, asked]: string[][] = [[], []];
      const out = await stageKeystoneLine(wait, answers('unasked', seen, 'APPROVED', asked));
      assert.deepEqual([out.stage_cursor, out.keystone_lines?.[0].state, out.rounds[s.first], seen.length], ['NEXT', 'SAME', chain(s.d), 0]);
      assert.deepEqual(asked, [approvalQuestion(TOPIC, 'Christ had a biological father, Joseph.', '')]);
      assert.deepEqual(out.keystone_lines?.[0].approvals?.map(r => r.answer), ['APPROVED']);
    }
  }
});

test('P286-1b: where the enforcer does not approve it, the line goes back for the topic', async () => {
  for (const s of SIDES) {
    const wait = afterRoundKeystoneLine(cpOf(s, { [s.first]: chain(s.d, 'KEYSTONE: Joseph was a just man.') }, `${s.d}1`), `${s.d}1`);
    const seen: string[] = [];
    const out = await stageKeystoneLine(wait, answers(chain(s.d), seen, 'NOT APPROVED'));
    assert.deepEqual(seen, [[notApprovedOpening(TOPIC, 'Whether he had one'), CHAIN_CLOSING].join('\n')]);
    assert.deepEqual([out.rounds[s.first], out.keystone_lines?.[0].state], [chain(s.d), 'RETYPED']);
  }
});

test('P286-2: round 1 goes back once, with every opening on one page, and only the last link is taken', async () => {
  for (const s of SIDES) {
    const bad = chain(s.d, 'Joseph is the father. He is of David.');
    const wait = afterRoundKeystoneLine(cpOf(s, { [s.first]: bad }, `${s.d}1`), `${s.d}1`);
    assert.equal(wait.stage_cursor, 'KEYSTONE_LINE');
    const seen: string[] = [];
    const out = await stageKeystoneLine(wait, answers(`DECLARED CHAIN\n${s.d}1: Another claim.\n${s.d}2: KEYSTONE: Joseph is the father.`, seen));
    assert.equal(seen[0], [MARK_OPENING, ONE_SENTENCE_OPENING, CHAIN_CLOSING].join('\n'));
    assert.equal(out.rounds[s.first], bad.replace('Joseph is the father. He is of David.', 'KEYSTONE: Joseph is the father.'));
    // Another keystone than before is read by the Central Enforcer again, and then the round goes on.
    assert.deepEqual([out.stage_cursor, out.keystone_lines?.[0].state], ['KEYSTONE_LINE', 'RETYPED']);
    const on = await stageKeystoneLine(out, answers('unasked', seen));
    assert.deepEqual([on.stage_cursor, on.keystone_lines?.[0].state, on.pending_keystone_line, seen.length], ['NEXT', 'RETYPED', null, 1]);
    // Not right the second time either: it stands as sent, and nothing goes back again.
    const still = await stageKeystoneLine(wait, answers('No.'));
    assert.deepEqual([still.stage_cursor, still.keystone_lines?.[0].state, still.rounds[s.first]], ['NEXT', 'STANDS_AS_SENT', bad]);
  }
});

test('P286-3: a miss type is typed again by its side and nothing is held against it', async () => {
  for (const s of SIDES) {
    for (const [round, opening] of [
      ['MY KEYSTONE, AS DECLARED: Christ had a biologcal father, Joseph.\nLINK 1', DIFFERS_OPENING],
      ['LINK 1\nText.', HEADING_OPENING],
    ]) {
      const rounds = { [s.first]: chain(s.d), [s.third]: round };
      const wait = afterRoundKeystoneLine(cpOf(s, rounds, `${s.d}3`, FIRST(s)), `${s.d}3`);
      const seen: string[] = [];
      const out = await stageKeystoneLine(wait, answers('MY KEYSTONE, AS DECLARED: Christ had a biological father, Joseph.', seen));
      assert.ok(seen[0].startsWith(`${opening}\nYOUR DECLARED LINE: Christ had a biological father, Joseph.`));
      assert.equal(out.keystone_lines?.at(-1)?.state, 'RETYPED');
      assert.equal(keystoneLinePage(out, `${s.d}3`), '');
      assert.equal(out.round_records[0].text, out.rounds[s.third]);
      assert.equal(out.conversation_history![s.side][1].content, out.rounds[s.third]);
    }
  }
});

test('P286-4: a second different line is kept beside the first for the readers; a failed call is held against nobody', async () => {
  for (const s of SIDES) {
    const round = 'MY KEYSTONE, AS DECLARED: Christ had a legal father, Joseph.\nLINK 1';
    const wait = afterRoundKeystoneLine(cpOf(s, { [s.first]: chain(s.d), [s.third]: round }, `${s.d}3`, FIRST(s)), `${s.d}3`);
    const out = await stageKeystoneLine(wait, answers('MY KEYSTONE, AS DECLARED: Christ had an adoptive father, Joseph.'));
    // A reply that is no such line comes into no round: the first line stands for the readers.
    for (const reply of ['I will comply with this request.', 'Christ had an adoptive father, Joseph.']) {
      const none = await stageKeystoneLine(wait, answers(reply));
      assert.deepEqual([none.keystone_lines?.at(-1)?.state, none.keystone_lines?.at(-1)?.wrote_again, none.rounds[s.third]], ['DIFFERENT_AGAIN', undefined, round]);
    }
    const rec = out.keystone_lines?.at(-1);
    assert.deepEqual([rec?.state, rec?.wrote, rec?.wrote_again], ['DIFFERENT_AGAIN', 'Christ had a legal father, Joseph.', 'Christ had an adoptive father, Joseph.']);
    // Its last word stands in the round, and only there the readers read it.
    assert.equal(out.rounds[s.third], round.replace('a legal father', 'an adoptive father'));
    const rows = buildKeystoneVsGrantsEntries(out.rounds).find(k => k.side === s.side.toUpperCase())!.later_restated_keystone_lines;
    assert.deepEqual(rows.map(l => l.line), ['MY KEYSTONE, AS DECLARED: Christ had an adoptive father, Joseph.']);
    const right = { ...out.rounds, [s.third]: round.replace('legal', 'biological') };
    assert.deepEqual(buildKeystoneVsGrantsEntries(right).find(k => k.side === s.side.toUpperCase())!.later_restated_keystone_lines, []);
    const failed = await stageKeystoneLine(wait, answers(new Error('timeout')));
    assert.deepEqual([failed.keystone_lines?.at(-1)?.state, failed.stage_cursor], ['NOT_ASKED', 'NEXT']);
  }
});

test('P286-4b: a side that says it narrows its keystone gets no page; its own word stands', () => {
  for (const s of SIDES) {
    for (const own of ['I narrow my keystone: Joseph raised him.', 'Withdrawn. Christ had no named father.']) {
      const round = `MY KEYSTONE, AS DECLARED: ${own}\nLINK 1`;
      const out = afterRoundKeystoneLine(cpOf(s, { [s.first]: chain(s.d), [s.third]: round }, `${s.d}3`, FIRST(s)), `${s.d}3`);
      assert.deepEqual([out.stage_cursor, out.keystone_lines?.at(-1)?.state, out.rounds[s.third]], ['NEXT', 'OWN_WORD_STANDS', round]);
    }
  }
});

test('P286-4c: a heading still missing, or a call that failed, is set by the engine and marked', async () => {
  for (const s of SIDES) {
    const wait = afterRoundKeystoneLine(cpOf(s, { [s.first]: chain(s.d), [s.third]: 'LINK 1\nText.' }, `${s.d}3`, FIRST(s)), `${s.d}3`);
    for (const [reply, state] of [['I will comply.', 'MISSING_AGAIN'], ['', 'NOT_ASKED'], [new Error('timeout'), 'NOT_ASKED']] as const) {
      const out = await stageKeystoneLine(wait, answers(reply));
      assert.equal(out.keystone_lines?.at(-1)?.state, state);
      assert.equal(out.rounds[s.third], 'MY KEYSTONE, AS DECLARED: Christ had a biological father, Joseph.\nHEADING MISSING\n\nLINK 1\nText.');
    }
  }
});

test('P286-5: off, during a retry, on a regrade and in a debate begun before the setting nothing changes', () => {
  const s = SIDES[0];
  const cp = cpOf(s, { [s.first]: chain('D', 'No mark.'), [s.third]: 'Text.' }, 'D3');
  assert.equal(afterRoundKeystoneLine(cp, 'D3'), cp);
  const regrade = { ...cp, flags: { ...cp.flags, regrade: true } };
  assert.equal(afterRoundKeystoneLine(regrade, 'D1'), regrade);
  const retry = { ...cp, pending_round_retry: {} } as unknown as DebateCheckpoint;
  assert.equal(afterRoundKeystoneLine(retry, 'D1'), retry);
  process.env.KEYSTONE_FROZEN_ENABLED = 'false';
  assert.equal(afterRoundKeystoneLine(cp, 'D1'), cp);
  process.env.KEYSTONE_FROZEN_ENABLED = 'true';
});

test('P286-6: each page has the frozen keystone words once with the setting on, and its live words with it off', () => {
  const pages = (): string[] => [
    getEffectiveOrder7KeystoneSystemPrompt(true, true),
    readerWordsFrozen(PHASE2_KEYSTONE_P4_PROMPT),
    applyPhase2DebaterSystemPrompt('S', 'plain', true),
  ];
  const on = pages();
  assert.equal(on[0].split(noChangeWithStep(FROZEN_BLOCK)).length, 2);
  assert.equal(on[1].split(FROZEN_BLOCK).length, 2);
  // The debaters' page has the same words without the name of a rule it does not explain.
  assert.equal(on[2].split(FROZEN_BLOCK_DEBATERS).length, 2);
  assert.equal(on[2].includes('the KEPT-LIMB RULE governs it'), false);
  for (const p of on.slice(0, 2)) assert.match(p, /or narrow, change or take back its declared sentence\?/);
  process.env.KEYSTONE_FROZEN_ENABLED = 'false';
  for (const p of pages()) assert.ok(!/FROZEN|MY KEYSTONE/.test(p));
  process.env.KEYSTONE_FROZEN_ENABLED = 'true';
  assert.throws(() => readerWordsFrozen('another page'), /not on this page/);
});

test('P286-7: the topic and the line keep their own end mark, and get no second one', () => {
  const q = approvalQuestion('Did Christ have a biological father?', 'No man begot him.', '');
  assert.ok(q.startsWith("The topic is: Did Christ have a biological father? One side's keystone line is: No man begot him. The footing the side declared with it: NONE DECLARED. You check"), q);
  assert.ok(approvalQuestion('The seed of David', 'He is the seed', '[L1] Romans 1:3').startsWith("The topic is: The seed of David. One side's keystone line is: He is the seed. The footing the side declared with it: [L1] Romans 1:3. You"));
  assert.ok(notApprovedOpening('Did Christ have a biological father?', 'Whether he had one.').endsWith('biological father? What it leaves undecided: "Whether he had one." If the line you return is not approved, your keystone is NULL and your side cannot win.'));
});

test('P286-8: an empty reply, or one cut by its length, is a failed call and no word of the side (Wall 20731 B); both sides', async () => {
  const cut = (finish_reason: string, text: string, no = false): OrchestratorTransports => ({ llm: { call: async (r: { seat: string; messages: Array<{ content: string }> }) =>
    r.seat === 'enf'
      ? { text: enforcerSays(no ? 'NOT APPROVED' : 'APPROVED'), usage: {}, cost_usd: 0 }
      : { text, finish_reason, usage: {}, cost_usd: 0 } } }) as unknown as OrchestratorTransports;
  for (const s of SIDES) {
    for (const [finish, text] of [['stop', ''], ['length', 'DECLARED CH'], ['max_tokens', `MY KEYSTONE, AS DECLARED: Christ had`]]) {
      const one = await stageKeystoneLine(afterRoundKeystoneLine(cpOf(s, { [s.first]: chain(s.d) }, `${s.d}1`), `${s.d}1`), cut(finish, text, true));
      assert.deepEqual([one.keystone_lines?.at(-1)?.state, one.keystone_lines?.at(-1)?.null_link], ['NOT_ASKED', undefined]);
      assert.equal(one.call_costs.filter(c => c.stage === 'KEYSTONE_LINE').length, 2, 'round 1 is asked once more, and each call is paid for all the same');
      const third = await stageKeystoneLine(afterRoundKeystoneLine(cpOf(s, { [s.first]: chain(s.d), [s.third]: 'MY KEYSTONE, AS DECLARED: Joseph was a just man.' }, `${s.d}3`, FIRST(s)), `${s.d}3`), cut(finish, text));
      assert.equal(third.keystone_lines?.at(-1)?.state, 'NOT_ASKED');
      assert.equal(third.rounds[s.third], 'MY KEYSTONE, AS DECLARED: Joseph was a just man.');
    }
  }
});
