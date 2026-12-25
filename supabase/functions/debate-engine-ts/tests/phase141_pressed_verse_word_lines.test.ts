import assert from 'node:assert/strict';
import test from 'node:test';

import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';

const KEPT = 'PRESSED_VERSE_LINES_KEPT_ENABLED';
const WORD = 'PRESS_WORD_QUESTION_ENABLED';

const list = (heading: string, ref: string, words: string, code: string) =>
  `## ${heading}\n\n1. LINK 1: "A step of the chain stands here."\n` +
  `STEP: a step -- ASSUMES: a fact no row states -- ROWS GIVE: ${ref} "${words}"\nPRESSED WITH:\n` +
  `${ref} "${words}" -- MEANS: The word has this sense. -- [L2] word (${code}, "sense") | PROVEN IN [DR1]\n`;
const ROUNDS = {
  cr1: '[L1] Acts 16:13 "where prayer was wont to be made"\n[L1] Mark 3:20 "the multitude cometh together again"',
  gr1: '[L1] Hebrews 6:6 "and put him to an open shame"',
  cr2: 'Reply.',
  gr2: list('UNSUPPORTED-L4 PREMISES', 'Luke 3:23', 'being as was supposed the son of Joseph', 'G3543'),
  cr3: list("CHALLENGER'S UNSUPPORTED-L4 PREMISES", 'Matthew 1:19', 'make her a publick example', 'G3856'),
  dr3: 'Reply.',
};
// Glosses alone pass the limit of 80, so today every verse line is cut.
const fillers = Array.from({ length: 90 }, (_, i) => `G${4000 + i}`);
const SHEETS = {
  D4: [
    ...fillers.map(c => `${c} filler: a gloss.`),
    `Luke 3:23 -- ALSO IN THIS VERSE (see gloss above): G3543 enomizeto, ${fillers.slice(0, 45).join(' x, ')} x`,
    `Matthew 1:19 -- ALSO IN THIS VERSE (see gloss above): G3856 deigmatisai, ${fillers.slice(45).join(' x, ')} x`,
    'Acts 16:13 -- ALSO IN THIS VERSE (see gloss above): G3543 enomizeto',
    'Hebrews 6:6 -- G3856 paradeigmatizo: to expose to infamy.',
    'Mark 3:20 -- ALSO IN THIS VERSE (see gloss above): G4905 sunercetai',
    'John 6:42 -- ALSO IN THIS VERSE (see gloss above): G3543 enomizeto',
  ].join('\n'),
  C4: 'Luke 3:23 -- ALSO IN THIS VERSE (see gloss above): G3543 enomizeto\nLuke 3:23 -- ALSO IN THIS VERSE (see gloss above): G2424 ihsous',
};
function lines(kept: boolean, word: boolean, sheets: Record<string, string> = SHEETS): string[] {
  process.env[KEPT] = String(kept);
  process.env[WORD] = String(word);
  try {
    const out = runAssumeCheckBuild({
      init_seats: { run_token: 'p141' },
      resolve_seats: { enforcer: { api_model: 'm', max_tokens: 8000 } },
      rounds: ROUNDS,
      l2_sheets: sheets,
    })[0];
    assert.equal(out.acx_skip, false);
    const user = (out as { body: { messages: Array<{ content: string }> } }).body.messages[1].content;
    return (user.split('######## [L2] LEXICAL ENTRIES')[1] || '').split('\n').slice(1);
  } finally {
    delete process.env[KEPT];
    delete process.env[WORD];
  }
}
const refs = (ls: string[]) => [...new Set(ls.map(l => l.match(/^(.+?\d+:\d+) -- /)?.[1]).filter(Boolean))].sort();

test('P141-1: OFF is the live list, 80 lines, and the pressed verses of both sides are cut', () => {
  const off = lines(false, false);
  assert.equal(off.length, 80);
  assert.deepEqual(refs(off), []);
});

test('P141-2: KEPT alone keeps every word line of a pressed verse, both sides, takes nothing away and adds no other verse', () => {
  const off = lines(false, false);
  const on = lines(true, false);
  assert.ok(off.every(l => on.includes(l)));
  assert.deepEqual(refs(on), ['Luke 3:23', 'Matthew 1:19']);
  assert.ok(on.some(l => l.endsWith('G2424 ihsous')), 'a later sheet that adds a word is kept');
  assert.equal(on.filter(l => l === 'Luke 3:23 -- ALSO IN THIS VERSE (see gloss above): G3543 enomizeto').length, 0, 'a line that adds no word is left out');
});

test('P141-3: the press word switch adds the quoted verses with the same word, both sides, and no others', () => {
  const on = lines(false, true);
  assert.deepEqual(refs(on), ['Acts 16:13', 'Hebrews 6:6', 'Luke 3:23', 'Matthew 1:19']);
  assert.ok(!refs(on).includes('Mark 3:20'), 'quoted, but its word stands in no pressed verse');
  assert.ok(!refs(on).includes('John 6:42'), 'same word, but no side quoted the verse');
  assert.deepEqual(lines(true, true), on);
});

test('P141-4: no sheets, or empty sheets: no list, no error, whatever the switches', () => {
  for (const [k, w] of [[false, false], [true, false], [false, true]] as const) {
    assert.deepEqual(lines(k, w, {}), []);
    assert.deepEqual(lines(k, w, { D4: '' }), []);
  }
});
