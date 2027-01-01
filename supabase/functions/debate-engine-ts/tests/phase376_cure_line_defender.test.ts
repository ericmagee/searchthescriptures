/**
 * The Oracle as Defender reads how ONE entered line is narrowed without its link; the other three seats read what they read before (Wall 22380).
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase376_cure_line_defender.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractDeclaredNarrowedLinkIds } from '../core/verdict_ledger.ts';
import { ADDED_TEXTS, OPEN_ENTRIES_WITH_CURE_LINE } from '../prompts/oracle_defender_added_texts.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';

const WORDS = 'To narrow an entered line, write THE ENTERED LINE, NARROWED TO: and then the line as it now stands. The heading D3: NARROWED TO: or LINK 3: NARROWED TO: narrows the whole of that link.';
const NEXT = ' A line laid again with none of these counts one more.';
const withLine = (t: string): string => t.replace(NEXT, () => ` ${WORDS}${NEXT}`);
const NAME = 'CURE_LINE_DEFENDER_ENABLED';
const ENGINE = fileURLToPath(new URL('..', import.meta.url));
type Seat = 'C' | 'D';

async function under<T>(value: 'true' | 'false', f: () => Promise<T>): Promise<T> {
  const was = process.env[NAME];
  process.env[NAME] = value;
  try { return await f(); } finally { if (was === undefined) delete process.env[NAME]; else process.env[NAME] = was; }
}
const FATHER = 'Did Christ have a biological father?';
const request = (oracle: Seat, topic = FATHER) => ({
  topic,
  defender: { engine: 'sonnet', profile: oracle === 'D' ? 'oracle' : 'plain' },
  challenger: { engine: 'terra', profile: oracle === 'C' ? 'oracle' : 'plain' },
  bad_testimony_dashboard: { enabled: true, readingsEnabled: true, concedeByCountEnabled: true, debatersEntriesEnabled: true },
});
const seat = (name: string, fam: string, api_model: string) => ({ seat: name, fam, family: fam, api_model, active: true, max_tokens: 32000 });
/** One entry of each side is open. */
function atRound(round: string, oracle: Seat, topic = FATHER): any {
  const cp: any = createInitialCheckpoint(request(oracle, topic) as any);
  cp.stage_cursor = `ROUND_${round}`;
  cp.seats = { defender: seat('sonnet', 'anthropic', 'claude-sonnet-5-5'), challenger: seat('terra', 'openai', 'gpt-6.1-terra'), judges: [] };
  cp.arsenal = { oracle_side: oracle === 'C' ? 'challenger' : 'defender', guards: [], conclusions: [], tensions: [] };
  cp.arsenal_raw = { guards_text: '\n\nGUARDS', conclusions_text: 'SIGHTS', tensions_text: '\n\nTENSIONS', served_labels: ['DG-8'], guards_loaded: 1, sight_links: [] };
  cp.rounds = { ...cp.rounds, CR1: 'DECLARED CHAIN\nD1. A\nD2. KEYSTONE: B\nD3. C\n\nend', DR1: 'DECLARED CHAIN\nC1. X\nC2. KEYSTONE: Y\nC3. Z\n\nend', CR2: 'Two.', DR2: 'Two.', CR3: 'LINK 1: EXHIBITED', DR3: round[1] === '4' ? 'LINK 1: EXHIBITED' : '', CR4: round === 'C4' ? 'Close.' : '' };
  const entry = (side: string, p: Seat) => ({ id: `E${p}`, side, status: 'OPEN', class: 'CLASS 1', link_id: `${p}3`, round: p === 'D' ? 'CR1' : 'DR1', quote: 'a line of mine', count: 1, card: {} });
  cp.bad_testimony_dashboard = { ...cp.bad_testimony_dashboard, phase2_ledger: [entry('DEFENDER', 'D'), entry('CHALLENGER', 'C')] };
  return cp;
}
const transports = (asked: any[]): any => ({
  db: { readVersesByRefs: async (refs: any[]) => refs.map(r => ({ ...r, text: 'words' })), readVersesForTopic: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] },
  drive: { createTextFile: async () => ({ fileId: 'x', name: 'x' }) },
  llm: { call: async (req: any) => { asked.push(req); return { text: 'A reply.', prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop', ms: 1 }; } },
});
async function sent(round: string, oracle: Seat, value: 'true' | 'false', topic = FATHER): Promise<any[]> {
  const asked: any[] = [];
  await under(value, () => stageSingleRound(atRound(round, oracle, topic), transports(asked), round as any));
  assert.equal(asked.length, 1, `${round} ${oracle}`);
  return asked[0].messages;
}

test('P376-1 the new head is the old one with the two sentences before the sentence on a line laid again', () => {
  assert.equal(ADDED_TEXTS.OPEN_ENTRIES.split(NEXT).length, 2);
  assert.equal(OPEN_ENTRIES_WITH_CURE_LINE, withLine(ADDED_TEXTS.OPEN_ENTRIES));
});

test('P376-2 Rounds 3 and 4 of the Oracle as Defender hold the words, on both kinds of topic, and nothing else of its messages moves', async () => {
  for (const topic of [FATHER, 'Is the Sabbath still binding?']) for (const round of ['D3', 'D4']) {
    const [off, on] = [await sent(round, 'D', 'false', topic), await sent(round, 'D', 'true', topic)];
    assert.ok(off.at(-1).content.includes(ADDED_TEXTS.OPEN_ENTRIES), 'the entry is on the page');
    assert.deepEqual(on.slice(0, -1), off.slice(0, -1));
    assert.equal(on.at(-1).content, withLine(off.at(-1).content));
  }
});

test('P376-3 every other page of the four seats is the same, letter for letter', async () => {
  for (const [side, oracle] of [['C', 'C'], ['D', 'D'], ['C', 'D'], ['D', 'C']] as [Seat, Seat][]) for (const n of [1, 2, 3, 4]) {
    if (side === 'D' && oracle === 'D' && n > 2) continue;
    const round = `${side}${n}`;
    const [off, on] = [await sent(round, oracle, 'false'), await sent(round, oracle, 'true')];
    assert.deepEqual(on, off, `${round}, the Oracle as ${oracle}`);
    assert.ok(!JSON.stringify(on).includes(WORDS), round);
  }
});

/** A copy of the engine with one place changed takes one step of Round 3 or a new debate. */
async function changed(file: string, was: string, now: string, f: (runner: any) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cure-line-'));
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
    for (const part of ['core', 'orchestrator', 'prompts', 'schemas', 'handlers', 'index.ts']) fs.cpSync(path.join(ENGINE, part), path.join(dir, part), { recursive: true });
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(text.split(was).length, 2, was);
    fs.writeFileSync(path.join(dir, file), text.replace(was, () => now));
    await f(await import(pathToFileURL(path.join(dir, 'orchestrator/runner.ts')).href));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('P376-4a with no line entered the page is as before', async () => {
  for (const round of ['D3', 'D4']) {
    const pages: any[] = [];
    for (const value of ['false', 'true'] as const) {
      const asked: any[] = [], cp = atRound(round, 'D');
      cp.bad_testimony_dashboard.phase2_ledger = cp.bad_testimony_dashboard.phase2_ledger.filter((e: any) => e.side === 'CHALLENGER');
      await under(value, () => stageSingleRound(cp, transports(asked), round as any));
      pages.push(asked[0].messages);
    }
    assert.deepEqual(pages[1], pages[0]);
    assert.ok(pages[1].at(-1).content.includes(ADDED_TEXTS.OPEN_ENTRIES_NONE));
  }
});

test('P376-4 a letter of the words changed, or the other head than the setting names: the debate stops and no call is paid', async () => {
  const CHOICE = "side === 'defender' && isOracle(profile) && cureLineDefenderEnabled()";
  const cases: [string, string, string, 'true' | 'false', RegExp, RegExp][] = [
    ['prompts/oracle_defender_added_texts.ts', 'write THE ENTERED LINE, NARROWED TO: and', 'write THE ENTERED LINE NARROWED TO: and', 'true', /OPEN_ENTRIES_WITH_CURE_LINE was changed/, /OPEN_ENTRIES_WITH_CURE_LINE was changed/],
    ['core/debater_added_texts.ts', CHOICE, 'false as boolean', 'true', /the words around the open entries/, /the words around the open entries/],
    ['core/debater_added_texts.ts', CHOICE, "side === 'defender' && isOracle(profile)", 'false', /the words around the open entries/, /the words around the open entries/],
  ];
  for (const [file, was, now, value, atStart, atThree] of cases) {
    await changed(file, was, now, async runner => under(value, async () => {
      const asked: any[] = [];
      const begun = await runner.runDebateToCompletion(runner.createInitialCheckpoint(request('D')), transports(asked));
      assert.equal(begun.stage_cursor, 'FAILED');
      assert.match(begun.error, atStart);
      const three = await runner.stepDebate(atRound('D3', 'D'), transports(asked));
      assert.equal(three.stage_cursor, 'FAILED');
      assert.match(three.error, atThree);
      assert.equal(asked.length, 0);
    }));
  }
  for (const value of ['true', 'false'] as const) {
    const begun = await under(value, () => stepDebate(createInitialCheckpoint(request('D') as any), transports([])));
    assert.notEqual(begun.stage_cursor, 'FAILED', begun.error || '');
  }
});

test('P376-5 the heading the words give narrows no link; the heading of a link still does', () => {
  const read = (round: string, p: Seat, close: string) =>
    [...extractDeclaredNarrowedLinkIds({ CR1: 'DECLARED CHAIN:\nD1: a\nD2: b\nD3: c\nD4: d', DR1: 'DECLARED CHAIN:\nC1: a\nC2: b\nC3: c\nC4: d', [round]: close }, p === 'C' ? 'CHALLENGER' : 'DEFENDER')].map(String);
  for (const round of ['CR3', 'CR4']) {
    assert.deepEqual(read(round, 'D', 'THE ENTERED LINE, NARROWED TO: a lesser line'), [], round);
    for (const heading of ['D3: NARROWED TO:', 'LINK 3: NARROWED TO:'])
      assert.ok(read(round, 'D', `${heading} a lesser line`).some(x => x.includes('D3')), `${round} ${heading}`);
  }
});
