/** The Oracle's marked replies (Wall 18950 B): its words come first in its own list, its name and the marks reach no round. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { namesTheOracle, numbersOfMarkedReplies, ORACLE_NAME_LINE, withoutMarkLines } from '../core/marked_replies.ts';
import { stageSingleRound, stageSingleRoundRetry } from '../orchestrator/stages_rounds.ts';

const reply = (kind: string, verse: string, n: string) => `BEGIN ${kind}: ${verse}\nBLOCK 1\n[L1] ${verse}: "words"\n[L2] "childless" is (${n}): "bare".\n[L4] So.\nEND ${kind}: ${verse}`;
const J = reply('ORACLE DEBATE', 'Jeremiah 22:30', 'H6185');
const SERVED = `S-31 [x] (y): Title\n${J}\n${reply('ASK REPLY', 'Jeremiah 22:30', 'H1111')}\n${reply('ORACLE DEBATE', 'Isaiah 7:14', 'H5959')}`;
const V = 'Jeremiah 22:30 "Write ye this man childless"';

test('P179-1 only a debate reply on a cited verse gives its numbers', () => {
  assert.deepEqual(numbersOfMarkedReplies(SERVED, [`[L1] ${V}`]), ['H6185']);
  assert.deepEqual(numbersOfMarkedReplies(SERVED, ['[L1] Jeremiah 22:3 "x"']), []);
  assert.deepEqual(numbersOfMarkedReplies(J.replace(/(DEBATE): Jeremiah 22:30/g, '$1'), [V]), ['H6185'], 'no verse beside the mark: its [L1]');
  assert.deepEqual(numbersOfMarkedReplies(J.replace(/^(BEGIN.*|END.*)$/gm, '**$1**'), [V]), ['H6185']);
  assert.deepEqual(numbersOfMarkedReplies('S-31: no reply here (H6185)', [V]), []);
});

test('P179-2 a line that holds nothing but a mark is taken out, no other word', () => {
  const round = `### ANSWER: Jeremiah 22:30 -- D1 --\n\n**BEGIN ORACLE DEBATE: Jeremiah 22:30**\n\n[L1] ${V}\n[L4] So.\n\n> END ORACLE DEBATE\n\n## LINK 2`;
  assert.equal(withoutMarkLines(round), `### ANSWER: Jeremiah 22:30 -- D1 --\n\n[L1] ${V}\n[L4] So.\n\n## LINK 2`);
  assert.equal(withoutMarkLines('BEGIN ASK REPLY\nx\nEND ASK REPLY'), 'x');
  for (const t of ['In the beginning\n\n\nof the book', 'BEGIN ORACLE DEBATE: Jeremiah 22:30 is my reply', 'The end.\r\n']) assert.equal(withoutMarkLines(t), t);
});

test('P179-3 its name is seen; the oracle of the KJV is not its name', () => {
  for (const t of ['I am the DEBATE ORACLE.', 'as The Oracle I answer', 'the Oracle debate reply', 'my ASK REPLY says']) assert.equal(namesTheOracle(t), true, t);
  for (const t of ['as if a man had enquired at the oracle of God', 'the oracles of God', 'he made the most holy place, the oracle, twenty cubits', 'I ask, reply if you can']) assert.equal(namesTheOracle(t), false, t);
});

const cp = (oracle: 'defender' | 'challenger', rounds: any, more: any = {}): any => ({
  schema_version: 'x', run_token: 'T', debate_id: 'd', topic: 'Did Christ have a biological father?', flags: {}, call_costs: [], round_records: [], verse_sheets: {}, l2_sheets: {}, enforcer_log: [], posture_warnings: [], rounds,
  request: { topic: 'Did Christ have a biological father?', defender: { engine: 'claude', profile: oracle === 'defender' ? 'oracle' : 'plain' }, challenger: { engine: 'claude', profile: oracle === 'challenger' ? 'oracle' : 'plain' } },
  seats: { defender: { seat: 'def', fam: 'claude', api_model: 'm' }, challenger: { seat: 'chal', fam: 'claude', api_model: 'm' }, judges: [], alternates: [] },
  arsenal: { guards: [], tensions: [], oracle_side: oracle, conclusions: [{ id: 31, kind: 'SIGHT', status: 'SIGHT/x', link_note: 'GUARD SET (DG-8)', conclusion_text: SERVED }] },
  arsenal_raw: { guards_text: '', conclusions_text: SERVED, tensions_text: '', served_labels: ['S-31'], guards_loaded: [], sight_links: [] }, ...more,
});
// Sixty verses of long words stand before the pressed verse, so that the list is full before its eighth word.
const filler = Array.from({ length: 60 }, (_, v) => Array.from({ length: 9 }, (_, w) => ({ book: 'Genesis', chapter: 1, verse: v + 1, word_position: w + 1, strongs_number: `H${1000 + v * 9 + w}`, transliteration: 'x', morph: 'HNcmsa' }))).flat();
const pressed = Array.from({ length: 8 }, (_, w) => ({ book: 'Jeremiah', chapter: 22, verse: 30, word_position: w + 1, strongs_number: w === 7 ? 'H6185' : `H${2000 + w}`, transliteration: 'x', morph: 'HNcmsa' }));
const run = (texts: string[]) => {
  const asked: any[] = [];
  const transports: any = {
    llm: { async call(req: any) { asked.push(req); return { text: texts[asked.length - 1] ?? 'none', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 }; } },
    db: { async readVersesByRefs() { return []; }, async readVersesForTopic() { return []; }, async readOriginalWords() { return [...filler, ...pressed]; }, async readLexiconWords(n: string[]) { return n.map(s => ({ strongs_number: s, transliteration: 'x', anchor_gloss: `${s} ${'long '.repeat(40)}` })); } },
  };
  return { asked, transports };
};
const LAID = `### ANSWER: Jeremiah 22:30 -- D1 --\n[L1] ${V}\n[L4] So it stands.`;

for (const [side, own, key, next] of [['defender', 'D2', 'CR2', 'ROUND_C2'], ['challenger', 'C2', 'DR2', 'MID_DEBATE_GRANTS_R2']] as const) {
  const other = side === 'defender' ? 'challenger' : 'defender';
  test(`P179-4 the Oracle as ${side}: the word of its reply is in its own list, not in the other side's`, async () => {
    const rounds = { CR1: `[L1] ${V}`, DR1: `[L1] ${V}`, ...(own === 'C2' ? { CR2: `[L1] ${V}` } : {}) };
    const a = run([LAID]);
    assert.match((await stageSingleRound(cp(side, rounds), a.transports, own)).l2_sheets?.[own] || '', /^H6185 x: H6185/m);
    const b = run([LAID]);
    assert.doesNotMatch((await stageSingleRound(cp(other, rounds), b.transports, own)).l2_sheets?.[own] || '', /^(?:.* -- )?H6185 x: H6185/m, 'today it falls off');
    const c = run([LAID]);
    assert.doesNotMatch((await stageSingleRound(cp(side, { CR1: '[L1] John 1:1', DR1: '[L1] John 1:2', CR2: 'x' }), c.transports, own)).l2_sheets?.[own] || '', /^H6185 x: H6185/m, 'the verse is not cited');
  });
  test(`P179-5 the Oracle as ${side}: marks are taken out without a return; its name goes back once`, async () => {
    const rounds = { CR1: `[L1] ${V}`, DR1: `[L1] ${V}`, ...(own === 'C2' ? { CR2: `[L1] ${V}` } : {}) };
    const marked = LAID.replace('[L1]', 'BEGIN ORACLE DEBATE: Jeremiah 22:30\n[L1]') + '\nEND ORACLE DEBATE: Jeremiah 22:30';
    const a = run([marked]);
    const clean = await stageSingleRound(cp(side, rounds), a.transports, own);
    assert.equal(clean.rounds[key], LAID);
    assert.equal(clean.stage_cursor, next);
    const b = run([`${LAID}\nI am the DEBATE ORACLE.`, `${marked}\nIt stands.`]);
    const back = await stageSingleRound(cp(side, rounds), b.transports, own);
    assert.equal(back.stage_cursor, `ROUND_${own}B`);
    assert.deepEqual(back.pending_round_retry?.resend_reasons, ['ORACLE_NAMED']);
    assert.ok(String(back.pending_round_retry?.retry_user_msg.content).startsWith(`${ORACLE_NAME_LINE}\n\nREISSUE THE COMPLETE ROUND`));
    const done = await stageSingleRoundRetry(back, b.transports, own);
    assert.equal(done.rounds[key], `${LAID}\nIt stands.`);
    assert.equal(done.stage_cursor, next);
    const c = run([`${LAID}\nI am the DEBATE ORACLE.`]);
    assert.equal((await stageSingleRound(cp(other, rounds), c.transports, own)).stage_cursor, next, 'the plain side is not read');
  });
}

test('P179-6 Round 1 of the Defender goes back for its name alone, and is written down if the name stays', async () => {
  const named = `${LAID}\nThe text never states it. I am the DEBATE ORACLE.`;
  const a = run([named, named]);
  const back = await stageSingleRound(cp('defender', {}), a.transports, 'D1');
  assert.deepEqual(back.pending_round_retry?.resend_reasons, ['ORACLE_NAMED']);
  assert.doesNotMatch(String(back.pending_round_retry?.retry_user_msg.content), /BARRED MOVE/);
  const done = await stageSingleRoundRetry(back, a.transports, 'D1');
  assert.equal(done.rounds.CR1, named, 'no other word is touched');
  assert.ok(done.enforcer_state?.review_notes.some(n => n.includes('ORACLE NAME (D1B)')));
  assert.equal(done.stage_cursor, 'ROUND_C1');
  const b = run([`${LAID}\nThe text never states it.`]);
  assert.equal((await stageSingleRound(cp('defender', {}), b.transports, 'D1')).stage_cursor, 'ROUND_C1', 'a barred move alone still does not send Round 1 back');
});
