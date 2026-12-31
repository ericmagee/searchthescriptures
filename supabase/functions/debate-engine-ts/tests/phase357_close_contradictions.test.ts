/** The Oracle's Close as Challenger that enters no X line while the Defender withdrew, narrowed or cured (Walls 21932 B, 21939 (a), 21946). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changesOf, closeContradictionsNote } from '../core/close_contradictions_challenger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageSingleRound, stageSingleRoundRetry } from '../orchestrator/stages_rounds.ts';
import { CONTRADICTIONS_CHECK } from '../prompts/oracle_challenger_added_texts.ts';
import * as page from '../prompts/oracle_challenger_page.ts';

const NAMES = ['CLOSE_CONTRADICTIONS_CHALLENGER_ENABLED', 'CLOSE_RETURN_GUARD_CHALLENGER_ENABLED'];
const set = (v: string): void => { for (const n of NAMES) process.env[n] = v; };
const g = (round: string, text: string) => ({ round, text });
const NO_X = "OPPONENT'S CONTRADICTIONS:\nNone entered.\n";
const X = 'X1 LINK 4 | EARLIER [CR3] "a" | CLOSING [CR4] "b"\n';
const CURED = 'CURED: I withdraw the line. My grant stays: Christ is of the seed of David.';

test('CX-1 the note is the agreed words, with each line and its own round tag, and its quoted part stands on the page', () => {
  assert.equal(closeContradictionsNote(NO_X, [g('CR2', 'I grant that he is of David.'), g('CR3', 'LINK 2: NARROWED TO: the source clause'), g('CR4', CURED)]),
    `OPPONENT'S CONTRADICTIONS CHECK -- computed by the system from the transcript, not by a model. Your Closing Statement enters no X line, and your opponent wrote in [CR3]: "LINK 2: NARROWED TO: the source clause", and wrote in [CR4]: "${CURED}". Your page: "Also flag (a) any [CR4] admission that drops or leaves a pressed [L1]/[L3] row without a stated carrier, and (b) any [CR4] restatement of keystone D<n> that exceeds or contradicts the defender's [CR3] LINK n narrowing itself". Enter each as an X line in the form given, or write under the heading why neither stands in [CR4].`);
  const quoted = CONTRADICTIONS_CHECK.match(/"(Also flag [^"]+)"/)![1];
  assert.ok(Object.values(page).some(t => typeof t === 'string' && t.includes(quoted)), 'the quoted sentence is on the page');
});

test('CX-2 no note where the Close holds an X line, or where no own words of the Defender hold a change', () => {
  assert.equal(closeContradictionsNote(NO_X + X, [g('CR4', CURED)]), null);
  for (const text of ['I grant that he is of David.', 'I narrow none and concede none.', 'I do not withdraw it. I grant the row.', 'No link is conceded, nor is one narrowed.', 'I grant "narrow is the way" (Matthew 7:14).']) {
    assert.deepEqual(changesOf([g('CR4', text)]), [], text);
    assert.equal(closeContradictionsNote(NO_X, [g('CR4', text)]), null, text);
  }
  for (const text of [CURED, 'I withdrew that gloss.', 'I do not withdraw D1. I withdraw D2.', 'LINK 1: NARROWED TO: a', 'This narrows my claim.']) assert.equal(changesOf([g('CR3', text)]).length, 1, text);
});

type Seat = 'C' | 'D';
const request = (oracle: Seat) => ({
  topic: 'Did Christ have a biological father?',
  defender: { engine: 'sonnet', profile: oracle === 'D' ? 'oracle' : 'plain' },
  challenger: { engine: 'terra', profile: oracle === 'C' ? 'oracle' : 'plain' },
  bad_testimony_dashboard: { enabled: true, readingsEnabled: true, concedeByCountEnabled: true, debatersEntriesEnabled: true },
});
const seat = (name: string, fam: string, api_model: string) => ({ seat: name, fam, family: fam, api_model, active: true, max_tokens: 32000 });
const BLOCKS = "## C1: a\n[L1] Romans 1:3: \"made of the seed of David according to the flesh\"\n[L4] The flesh is of David's seed.\n";
const GRANTS = "OPPONENT'S GRANTS\nG1 [CR4] \"I withdraw the line. My grant stays: he is of David's seed.\" SUPPORTS: C1\n";
/** Round 4 of the Challenger, whose first Close is `first`; `ret` is what it gives back. */
async function close(oracle: Seat, first: string, ret: string): Promise<{ cp: any; asked: any[]; note: string }> {
  const cp: any = createInitialCheckpoint(request(oracle) as any);
  cp.stage_cursor = 'ROUND_C4';
  cp.seats = { defender: seat('sonnet', 'anthropic', 'claude-sonnet-5-5'), challenger: seat('terra', 'openai', 'gpt-6.1-terra'), judges: [] };
  cp.arsenal = { oracle_side: oracle === 'C' ? 'challenger' : 'defender', guards: [], conclusions: [], tensions: [] };
  cp.arsenal_raw = { guards_text: '\n\nGUARDS', conclusions_text: 'SIGHTS', tensions_text: '\n\nTENSIONS', served_labels: ['DG-8'], guards_loaded: 1, sight_links: [] };
  cp.rounds = { ...cp.rounds, CR1: 'DECLARED CHAIN\nD1. A\nD2. KEYSTONE: B\n\nend', DR1: 'DECLARED CHAIN\nC1. X\nC2. KEYSTONE: Y\n\nend', CR2: 'Two.', DR2: 'Two.', CR3: 'LINK 1: EXHIBITED', DR3: 'LINK 1: EXHIBITED\n[L1] Romans 1:3 "a"', CR4: "I withdraw the line. My grant stays: he is of David's seed." };
  const asked: any[] = [];
  const t: any = {
    db: { readVersesByRefs: async (refs: any[]) => refs.map(r => ({ ...r, text: 'words' })), readVersesForTopic: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] },
    drive: { createTextFile: async () => ({ fileId: 'x', name: 'x' }) },
    llm: { call: async (req: any) => { asked.push(req); return { text: req.stage === 'ROUND_C4B' ? ret : first, prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop', ms: 1 }; } },
  };
  let after: any = await stageSingleRound(cp, t, 'C4');
  const note = String(after.pending_round_retry?.retry_user_msg?.content ?? '');
  if (after.pending_round_retry) after = await stageSingleRoundRetry(after, t, 'C4');
  return { cp: after, asked, note };
}
const FIRST = GRANTS + NO_X + BLOCKS;
const GOOD = GRANTS + "OPPONENT'S CONTRADICTIONS:\n" + X + BLOCKS;
const NOTE = "OPPONENT'S CONTRADICTIONS CHECK";

test('CX-3 in Round 4 the Close of the Oracle as Challenger goes back once with the note and is replaced by the Close given back', async () => {
  set('true');
  const { cp, asked, note } = await close('C', FIRST, GOOD);
  assert.ok(note.includes(NOTE) && note.includes("wrote in [CR4]: \"I withdraw the line. My grant stays: he is of David's seed.\"") && note.includes('REISSUE THE COMPLETE ROUND C4 IN FULL'), note);
  assert.equal(asked.filter(a => a.stage === 'ROUND_C4B').length, 1);
  assert.equal(cp.rounds.DR4, GOOD);
  assert.ok(cp.round_records.at(-1).resend_reasons.includes('C4X'));
});

test('CX-4 a Close given back without its blocks leaves the first standing; one that still has no X line is taken and asked no more', async () => {
  set('true');
  assert.equal((await close('C', FIRST, X)).cp.rounds.DR4, FIRST);
  const again = await close('C', FIRST, `${FIRST}\nNeither stands in [CR4].`);
  assert.equal(again.asked.filter(a => a.stage === 'ROUND_C4B').length, 1);
  assert.ok(again.cp.rounds.DR4.endsWith('Neither stands in [CR4].'));
});

test('CX-5 the plain Challenger, a Close with an X line, and the setting off: no note', async () => {
  set('true');
  assert.ok(!(await close('D', FIRST, GOOD)).note.includes(NOTE));
  assert.ok(!(await close('C', GOOD, GOOD)).note.includes(NOTE));
  set('');
  assert.ok(!(await close('C', FIRST, GOOD)).note.includes(NOTE));
});
