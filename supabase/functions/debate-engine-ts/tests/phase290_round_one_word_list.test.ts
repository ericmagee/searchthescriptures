/** Round 1 has its word list, each seat by its own setting (Wall 20670 D 1; three conditions of Wall 20677 C 3; Wall 21512 A 2). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';

const D = 'ROUND_ONE_WORD_LIST_DEFENDER_ENABLED', C = 'ROUND_ONE_WORD_LIST_CHALLENGER_ENABLED';
const set = (defender: boolean, challenger: boolean) => { process.env[D] = String(defender); process.env[C] = String(challenger); };
set(true, true);

const cp = (oracle: 'defender' | 'challenger', rounds: any = {}): any => ({
  schema_version: 'x', run_token: 'T', debate_id: 'd', topic: 'Did Christ have a biological father?', flags: {}, call_costs: [], round_records: [], verse_sheets: {}, l2_sheets: {}, enforcer_log: [], posture_warnings: [], rounds,
  request: { topic: 'Did Christ have a biological father?', defender: { engine: 'claude', profile: oracle === 'defender' ? 'oracle' : 'plain' }, challenger: { engine: 'claude', profile: oracle === 'challenger' ? 'oracle' : 'plain' } },
  seats: { defender: { seat: 'def', fam: 'claude', api_model: 'm' }, challenger: { seat: 'chal', fam: 'claude', api_model: 'm' }, judges: [], alternates: [] },
  arsenal: { guards: [], tensions: [], oracle_side: oracle, conclusions: [{ id: 31, kind: 'SIGHT', status: 'SIGHT/x', link_note: 'GUARD SET (DG-8)', conclusion_text: 'S-31: Matthew 1:16' }] },
  arsenal_raw: { guards_text: '', conclusions_text: 'S-31 [x] (y): Title\n[L1] Matthew 1:16', tensions_text: 'TENSION H7777', served_labels: ['S-31'], guards_loaded: [], sight_links: [] },
});
const word = (book: string, chapter: number, verse: number, n: string, morph = 'N-NSM') => ({ book, chapter, verse, word_position: 1, strongs_number: n, transliteration: 'x', morph });
const run = (perWord = 1) => {
  const asked: any[] = [], refs: string[] = [];
  const verse = (book: string, chapter: number, v: number) => ({ book, chapter, verse: v, text: `text of ${book} ${chapter}:${v}` });
  const transports: any = {
    llm: { async call(req: any) { asked.push(req); return { text: '[L1] Matthew 1:16 "words"', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 }; } },
    db: {
      async readVersesByRefs(r: any[]) { return r.map(x => verse(x.book, x.chapter, x.verse)); },
      async readVersesForTopic() { return [verse('Matthew', 1, 16), verse('Luke', 3, 23)]; },
      async readOriginalWords(r: any[]) { refs.push(...r.map(x => `${x.book} ${x.chapter}:${x.verse}`)); return r.flatMap((x, i) => Array.from({ length: perWord }, (_, k) => word(x.book, x.chapter, x.verse, x.book === 'Matthew' && k === 0 ? 'G435' : `G${3000 + i * perWord + k}`))); },
      async readLexiconWords(n: string[]) { return n.map(s => ({ strongs_number: s, transliteration: 'x', anchor_gloss: `gloss of ${s} ${perWord > 1 ? 'long '.repeat(40) : ''}[source: MetaV Strongs.csv]` })); },
    },
  };
  return { asked, refs, transports };
};
const page = (r: any) => JSON.stringify(r.asked[0]);

test('P290-1 a plain Defender has the words of the verses its page serves', async () => {
  const r = run();
  const out = await stageSingleRound(cp('challenger'), r.transports, 'D1');
  const list = out.l2_sheets?.D1 || '';
  assert.deepEqual(r.refs, ['Matthew 1:16', 'Luke 3:23']);
  assert.match(list, /^Matthew 1:16 -- G435 x: gloss of G435/m);
  assert.match(list, /^Luke 3:23 -- G3001 x: /m);
  assert.match(page(r), /LEXICAL LIST/, 'the list stands on the page that the model reads');
});

test('P290-2 a plain Challenger has the words of the verses cited in the opening, and nothing of the served record', async () => {
  const r = run();
  const out = await stageSingleRound(cp('defender', { CR1: '[L1] Matthew 1:20 "x"\n[L2] publick example (G3856)' }), r.transports, 'C1');
  const list = out.l2_sheets?.C1 || '';
  assert.deepEqual(r.refs, ['Matthew 1:20']);
  assert.match(list, /^G3856 x: gloss of G3856/m, 'a number that the opening names stands first');
  assert.match(list, /^Matthew 1:20 -- G435 x: /m);
  assert.doesNotMatch(list, /S-31|SIGHT|TENSION|H7777|Title/);
});

for (const [oracle, key, rounds] of [['defender', 'D1', {}], ['challenger', 'C1', { CR1: '[L1] Luke 1:35 "x"' }]] as const) {
  test(`P290-3 the Oracle as ${oracle} has them too, and its list holds no gloss of the record`, async () => {
    const r = run();
    const list = (await stageSingleRound(cp(oracle, rounds), r.transports, key)).l2_sheets?.[key] || '';
    assert.ok(r.refs.includes('Matthew 1:16'), 'the verse of its served record');
    assert.match(list, /-- G435 x: gloss of G435/);
    assert.doesNotMatch(list, /S-31|SIGHT|TENSION|Title/);
  });
}

test('P290-4 one cut for both sides, 40,000 characters: the verses named most often stand first, each whole', async () => {
  const many = Array.from({ length: 60 }, (_, i) => `Genesis 1:${i % 31 + 1} and Exodus ${i % 40 + 1}:1`).join('; ') + '; Ruth 4:13, Ruth 4:13, Ruth 4:13, Ruth 4:13, Ruth 4:135';
  for (const oracle of ['defender', 'challenger'] as const) {
    const r = run(9);
    const list = (await stageSingleRound(cp(oracle, { CR1: many }), r.transports, 'C1')).l2_sheets?.C1 || '';
    const body = list.slice(list.indexOf('\n') + 1);
    assert.ok(body.length <= 40000 && body.length > 36000, `${oracle}: ${body.length}`);
    assert.match(body, /^Ruth 4:13 -- /, 'the verse named most often');
    const perVerse = new Map<string, number>();
    for (const l of body.split('\n')) { const v = l.split(' -- ')[0]; perVerse.set(v, (perVerse.get(v) || 0) + 1); }
    for (const [v, n] of perVerse) if (v !== 'Matthew 1:16') assert.equal(n, 9, `${oracle}: ${v} has all its words`);
  }
});

test('P290-5 where the table gives no word, no list is written', async () => {
  const r = run();
  r.transports.db.readOriginalWords = async () => [];
  assert.equal((await stageSingleRound(cp('challenger'), r.transports, 'D1')).l2_sheets?.D1 || '', '');
});

for (const [key, oracle, rounds] of [['D1', 'challenger', {}], ['C1', 'defender', { CR1: '[L1] Matthew 1:20 "x"' }]] as const)
  test(`P290-6 ${key}: with its own setting off, or the setting of the other seat alone on, the page is as before`, async () => {
    try {
      for (const on of [[false, false], key === 'D1' ? [false, true] : [true, false]] as const) {
        set(on[0], on[1]);
        const r = run();
        assert.equal((await stageSingleRound(cp(oracle, rounds), r.transports, key)).l2_sheets?.[key] || '', '');
        assert.deepEqual(r.refs, []);
        assert.doesNotMatch(page(r), /LEXICAL LIST/);
      }
    } finally { set(true, true); }
  });
