import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyP5ResponseUpdates,
  buildUserPromptP5Response,
  buildUserPromptStep1,
  matchDualReaderEntries,
  mergeStep2Decisions,
  parseP5ResponseReply,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  type BadTestimonyEntry,
} from '../core/bad_testimony_dashboard.ts';
import { linkFieldFor, READER_LINK_WORDS } from '../core/reader_link.ts';

const BASE = { CIRCULAR_STEP_DRAFT5_ENABLED: 'true', DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED: 'true' };
const ON = { ...BASE, READER_NAMES_LINK_ENABLED: 'true' };
const OFF = { ...BASE, READER_NAMES_LINK_ENABLED: undefined };
function under<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const was = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const put = (all: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(all)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  };
  put(vars);
  try { return fn(); } finally { put(was); }
}

const STEP = 'The covenant is the origin of the child and not the begetter of him.';
const HEADED = 'The mother is named first in the row and so the line is hers.';
const CHAIN = '## DECLARED CHAIN\n1. The act is told of men.\n2. The covenant is the origin of the child.';
const ROUNDS: Record<string, string> = {
  CR1: `## 1. The line comes by the mother\n[L4] ${HEADED}\n## 2. The promise stands\n[L4] The promise is told twice.\n\n## DECLARED CHAIN\n1. The line comes by the mother.\n2. The promise stands.`,
  DR1: `The other rows speak against it.\n[L4] ${STEP}\n\n${CHAIN}`,
  // WALL-20120 #2b: give synthetic CR3 a Challenger premise list so DR3 LINK 1 -> C1 and LINK 2 -> C2 under live C3_USER_TEMPLATE.
  CR3: [
    `## LINK 1: SUPPORTED\n[L4] ${HEADED}`,
    '## LINK 2: SUPPORTED\n[L4] The promise is told twice.',
    '',
    "## CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK C1: The act is told of men.',
    'PRESSED WITH: Genesis 4:1 "And Adam knew Eve his wife" [L2] yada -- MEANS: knowing is stated',
    '2. LINK C2: The covenant is the origin of the child.',
    'PRESSED WITH: Genesis 4:17 "And Cain knew his wife" [L2] yada -- MEANS: knowing is stated',
  ].join('\n'),
  // The step is said again under link 1 before the link that declares it.
  DR3: `## LINK 1: SUPPORTED\n[L1] Genesis 4:1 "And Adam knew Eve his wife"\n[L4] ${STEP}\n## LINK 2: SUPPORTED\n[L1] Genesis 4:17 "And Cain knew his wife"\n[L4] ${STEP}`,
};
const card = (side: string, round: string, quote: string, link?: string): BadTestimonyEntry =>
  ({
    side, round, class: 'CLASS 2', quote, curing_quote: null, status_at_close: 'OPEN', opened_round: round, reason: 'r',
    card: {
      l1_verse: 'Genesis 4:1', l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: 'NONE_CITED',
      l4_footing: { tagged_l4: true, lower_layers_shown: 1, presupposes_final_answer: false, disputed_ground_used: null }, establishment: 'e',
    },
    ...(link ? { link_said: link } : {}),
  }) as unknown as BadTestimonyEntry;
const enter = (side: string, round: string, quote: string, a?: string, b?: string) =>
  matchDualReaderEntries([card(side, round, quote, a)], [card(side, round, quote, b)], [], 3, ROUNDS)[0];
const promptsNow = () => resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true })).prompts;

test('RL-1: the list and the words stand in both requests after Round 3; before it, or without the build, nothing', () => {
  const cp = { run_token: 't', request: { topic: 'x' }, rounds: ROUNDS };
  under(ON, () => {
    for (const text of [buildUserPromptStep1(cp, { maxRound: 3 }), buildUserPromptP5Response([], 3, ROUNDS)]) {
      const block = text.slice(text.indexOf('DECLARED LINKS'), text.indexOf(READER_LINK_WORDS));
      for (const id of ['D1', 'D2', 'C1', 'C2']) assert.match(block, new RegExp(`^${id}: .+`, 'm'));
    }
    assert.ok(!buildUserPromptStep1(cp, { maxRound: 2 }).includes('DECLARED LINKS'));
    const p = promptsNow();
    for (const t of [p.step1SystemPrompt, String(p.responseP5Prompt)]) assert.equal(t.split('"link":"<the number, or NONE>"').length, 2);
    assert.equal(linkFieldFor(p.step1SystemPrompt, 2), under(OFF, () => promptsNow().step1SystemPrompt));
  });
  under(OFF, () => {
    assert.ok(!buildUserPromptStep1(cp, { maxRound: 3 }).includes('DECLARED LINKS'));
    assert.ok(!buildUserPromptP5Response([], 3, ROUNDS).includes('DECLARED LINKS'));
  });
});

test('RL-2: a step said again under another link goes to the link the reader names', () => {
  // Under A5, DR1's DECLARED CHAIN binds STEP by words to C2 ("The covenant is the origin of the child.").
  under(OFF, () => assert.equal(enter('CHALLENGER', 'DR1', STEP, 'C1', 'C1').link_id, 'C2'));
  under(ON, () => {
    assert.equal(enter('CHALLENGER', 'DR1', STEP, 'C1', 'C1').link_id, 'C1');
    assert.equal(enter('CHALLENGER', 'DR1', STEP, 'C1').link_id, 'C1', 'one reader says it');
    assert.equal(enter('CHALLENGER', 'DR1', STEP, undefined, 'C1').link_id, 'C1');
    assert.equal(enter('CHALLENGER', 'DR1', STEP).link_id, 'C2', 'no word of a reader: as before');
    assert.equal(enter('CHALLENGER', 'DR1', STEP, 'C2', 'C1').link_id, 'C2', 'the readers differ: as before');
    assert.equal(enter('CHALLENGER', 'DR1', STEP, 'C9', 'C9').link_id, 'C2', 'a number that is not declared');
    assert.equal(enter('CHALLENGER', 'DR1', STEP, 'D2', 'D2').link_id, 'C2', 'a number of the other side');
  });
});

test('RL-3: a line under its own heading keeps that link, with the other number or NONE beside it, on both sides; without a heading NONE decides', () => {
  under(ON, () => {
    for (const [side, round, quote, own, other] of [
      ['DEFENDER', 'CR3', HEADED, 'D1', 'D2'],
      ['CHALLENGER', 'DR3', STEP, 'C1', 'C2'],
    ]) {
      for (const said of [other, 'NONE']) {
        const e = enter(side, round, quote, said, said);
        assert.deepEqual([e.link_id, e.link_said], [own, said], side);
      }
    }
    assert.equal(enter('CHALLENGER', 'DR1', STEP, 'NONE', 'NONE').link_id, null);
  });
});

test('RL-4: an entry of Round 2 takes its link from the readers of the answers and is not bound again by the words', () => {
  const [old] = under(ON, () => matchDualReaderEntries([card('CHALLENGER', 'DR1', STEP)], [card('CHALLENGER', 'DR1', STEP)], [], 2, { CR1: ROUNDS.CR1, DR1: ROUNDS.DR1 }));
  const reply = (link: string) => parseP5ResponseReply({ items: [{ num: old.num, laid_again: 'NO', response: 'NONE', why: 'w', link }] });
  const after = (a: string, b: string) => matchDualReaderEntries([], [], applyP5ResponseUpdates([old], reply(a), reply(b), 3, ROUNDS), 3, ROUNDS)[0];
  under(ON, () => {
    assert.equal(after('C1', 'c1').link_id, 'C1');
    assert.equal(after('NONE', 'NONE').link_id, null);
    assert.equal(after('C1', 'C2').link_id, 'C2', 'the readers differ: bound by the words');
    assert.equal(after('', '').link_id, 'C2');
  });
  under(OFF, () => assert.equal(after('C1', 'C1').link_id, 'C2'));
});

test('RL-5: a revised entry keeps the link its reader named', () => {
  under(ON, () => {
    const first = { ...card('CHALLENGER', 'DR1', STEP, 'C2'), step1_idx: 0 };
    const out = JSON.stringify(mergeStep2Decisions([first] as never, [{ step1_idx: 0, action: 'REVISE', rationale: 'r', updated_entry: card('CHALLENGER', 'DR1', STEP) }] as never, [] as never));
    assert.ok(out.includes('"link_said":"C2"'), out.slice(0, 400));
  });
});
