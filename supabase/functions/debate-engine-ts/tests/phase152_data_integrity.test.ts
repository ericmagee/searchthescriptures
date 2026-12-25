/**
 * Data integrity of the layers, second version (words: W1 draft 4, git a47ee1092, parts C, D, G, H).
 * Each case stands on a link of the Defender and on one of the Challenger. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { INTEGRITY_GROUND_A, RESTS_ON_SPEC, blocksOfLink, integrityWords, wordsStandIn } from '../core/data_integrity.ts';
import { LAYERS_STRUCTURE_RULE } from '../core/original_words.ts';
import { buildPressedWitnessLedger } from '../core/panel_artifacts.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import {
  deriveSeatOutcome,
  isWeighFirstFormDefect,
  parseJudgeLedgerJson,
  renderLedgerMarkdown,
  stampUnresolvedWeighFirstLacks,
  validateJudgeLedger,
  type CanonicalChecklist,
} from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';
import { withFourLayers } from '../orchestrator/four_layers_request.ts';
import { buildWaveBjLedgerRules1To4Lines } from '../prompts/panel_prompts.ts';

const BUILD = 'LAYERS_DATA_INTEGRITY_ENABLED';
const LAYERS = 'FOUR_LAYERS_REQUIRED_ENABLED';
async function on(fn: () => unknown, set: Record<string, string> = { [BUILD]: 'true', [LAYERS]: 'true' }) {
  const all = { [BUILD]: 'false', [LAYERS]: 'false', ...set };
  const prev = Object.fromEntries(Object.keys(all).map(k => [k, process.env[k]]));
  Object.assign(process.env, all);
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}

const L1 = 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost."';
const L2 = 'gennao (G1080), "to beget"';
const L3 = 'John 3:6 "that which is born of the Spirit is spirit."';
const OTHER = 'Romans 1:3 "made of the seed of David according to the flesh"';

const SIDES = {
  DEFENDER: { id: 'D2', head: '## LINK 2: SUPPORTED', own: 'CR3', other: 'DR3', otherHead: '## LINK 1: SUPPORTED', first: 'CR1' },
  CHALLENGER: { id: 'C2', head: '### LINK 2: SUPPORTED', own: 'DR3', other: 'CR3', otherHead: '## LINK 1: SUPPORTED', first: 'DR1' },
} as const;

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const x = SIDES[side];
  const link = { id: x.id, side, num: 2, claim: 'The conception is ascribed to the Holy Ghost: Matthew 1:20.', is_keystone: false };
  const checklist: CanonicalChecklist = {
    defender_links: side === 'DEFENDER' ? [link] : [],
    challenger_links: side === 'CHALLENGER' ? [link] : [],
    pressed_verses: [],
    collisions: [],
  };
  const rounds: Record<string, string> = {
    CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '',
    [x.own]: `${x.head}\n\n**[L1]** ${L1}\n[L2] ${L2}\n[L3] ${L3}\n[L4] The child is of the Spirit.\n\n## LINK 5: SUPPORTED\n\n[L1] Luke 3:23 "being (as was supposed) the son of Joseph"\n`,
    [x.other]: `${x.otherHead}\n\n[L1] ${OTHER}\n[L2] sperma (G4690)\n`,
  };
  const rests = [
    { tag: 'L1', words: L1, leads_to: 'The row names the Spirit as the source.' },
    { tag: 'L2', words: 'gennao (G1080)', leads_to: 'The word is the word of begetting.' },
  ];
  const sheet = (entry: Record<string, unknown>) =>
    parseJudgeLedgerJson(JSON.stringify({ links: [{ id: x.id, side, ...entry }], answer_checks: [], collisions: [] }), checklist)!;
  const faults = (entry: Record<string, unknown>, r = rounds) =>
    validateJudgeLedger(sheet(entry), r, undefined, checklist).defects.filter(d => isWeighFirstFormDefect(d));

  test(`DI-1 ${side}: two layers of that side, with their words, pass; one layer, or two of one kind, goes back`, () =>
    on(() => {
      assert.deepEqual(faults({ status: 'STANDS', rests_on: rests }), []);
      assert.equal(faults({ status: 'STANDS' }).length, 1);
      assert.equal(faults({ status: 'STANDS', rests_on: [rests[0]] }).length, 1);
      assert.equal(faults({ status: 'NARROWED_SPARED', reason: 'x', rests_on: [rests[0], { ...rests[0], words: L3 }] }).length, 1);
      const same = faults({ status: 'STANDS', rests_on: [rests[0], { ...rests[0], tag: 'L3' }] });
      assert.equal(same.length, 1);
      assert.match(same[0].reason, /the same words for every layer/);
    }));

  test(`DI-2 ${side}: words of the other side, words of another link and invented words go back`, () =>
    on(() => {
      const theirs = faults({ status: 'STANDS', rests_on: [rests[0], { tag: 'L3', words: OTHER, leads_to: 'It leads there.' }] });
      assert.equal(theirs.length, 1);
      assert.match(theirs[0].reason, /other side/);
      assert.equal(faults({ status: 'STANDS', rests_on: [rests[0], { tag: 'L3', words: 'Luke 3:23 "being (as was supposed) the son of Joseph"', leads_to: 'So.' }] }).length, 1);
      assert.equal(faults({ status: 'STANDS', rests_on: [rests[0], { tag: 'L3', words: 'Isaiah 7:14 "a virgin shall conceive"', leads_to: 'So.' }] }).length, 1);
      assert.equal(faults({ status: 'STANDS', rests_on: [rests[0], { tag: 'L2', words: 'ek (G1537)', leads_to: 'So.' }] }).length, 1);
    }));

  test(`DI-3 ${side}: a layer without its sentence goes back; a CONCEDED link is not asked`, () =>
    on(() => {
      assert.equal(faults({ status: 'STANDS', rests_on: [rests[0], { ...rests[1], leads_to: '' }] }).length, 1);
      assert.deepEqual(faults({ status: 'CONCEDED', reason: 'It was dropped.' }), []);
    }));

  test(`DI-4 ${side}: STRUCTURE names the layer that is missing, and a layer that is given goes back with its words`, () =>
    on(() => {
      const unfooted = (reason: string, r = rounds) => faults({ status: 'UNFOOTED_L4', reason }, r);
      const given = unfooted('STRUCTURE fails: [L3] is not given for it.');
      assert.equal(given.length, 1);
      assert.match(given[0].reason, /John 3:6/);
      assert.equal(unfooted('STRUCTURE fails.').length, 1);
      const without = { ...rounds, [x.own]: rounds[x.own].replace(`[L3] ${L3}\n`, '') };
      assert.deepEqual(unfooted('STRUCTURE fails: [L3] is not given for it.', without), []);
      assert.deepEqual(unfooted('STRUCTURE: [L1] and [L2] stand; [L3] is missing.', without), []);
    }));

  test(`DI-5 ${side}: INTEGRITY quotes the words it does not count; a circular step is left to its own test; no ground goes back`, () =>
    on(() => {
      const unfooted = (reason: string) => faults({ status: 'UNFOOTED_L4', reason });
      assert.deepEqual(unfooted('INTEGRITY fails: "that which is born of the Spirit is spirit" speaks of the new birth.'), []);
      assert.equal(unfooted('INTEGRITY fails: the rows do not bear on it.').length, 1);
      assert.deepEqual(unfooted('The step is circular: "the child is of the Spirit" takes the answer as given.'), []);
      assert.equal(unfooted('No verse states it.').length, 1);
    }));

  test(`DI-6 ${side}: after one send-back the grade stands and the page prints what is not shown`, () =>
    on(() => {
      const ledger = sheet({ status: 'STANDS', rests_on: [rests[0]] });
      stampUnresolvedWeighFirstLacks(ledger, validateJudgeLedger(ledger, rounds, undefined, checklist).defects);
      assert.equal(ledger.links[0].status, 'STANDS');
      assert.match(renderLedgerMarkdown('sol', ledger, deriveSeatOutcome(ledger)), /RESTS ON: \[L1\].*NOT SHOWN: /);
      stampUnresolvedWeighFirstLacks(ledger, []);
      assert.doesNotMatch(renderLedgerMarkdown('sol', ledger, deriveSeatOutcome(ledger)), /NOT SHOWN/);
    }));

  test(`DI-7 ${side}: PROVEN IN brings in the block of the named round, at the verse beside it`, () =>
    on(() => {
      const r = { ...rounds, [x.own]: `${x.head}\n[L1] ${L1} PROVEN IN [${x.first}]\n`, [x.first]: `# Opening\n\n## The source\n[L1] ${L1}\n[L2] ${L2}\n[L3] ${L3}\n` };
      assert.deepEqual(faults({ status: 'STANDS', rests_on: rests }, r), []);
      assert.ok(blocksOfLink(r, link).some(b => b.round === x.first));
    }));

  test(`DI-8 ${side}: with the build out nothing is asked and the sheet reads as before`, () =>
    on(() => {
      const ledger = sheet({ status: 'STANDS', rests_on: [rests[0]] });
      assert.equal(ledger.links[0].rests_on, undefined);
      assert.deepEqual(faults({ status: 'STANDS' }), []);
    }, { [LAYERS]: 'true' }));

  test(`DI-9 ${side}: a press is proven with [L2] and [L3], or in a block that holds all three`, () => {
    // The press stands in a round of the other side: DR2 against the Defender, CR3 against the Challenger.
    const [round, first] = side === 'DEFENDER' ? ['DR2', 'DR1'] : ['CR3', 'CR1'];
    const press = (tail: string, block = `[L3] ${L3}`) => {
      const verse = 'Luke 1:34: "How shall this be, seeing I know not a man?" -- MEANS: she knew no man';
      const r = {
        [first]: `## A\n[L1] Luke 1:34 "How shall this be"\n[L2] ginosko (G1097)\n${block}\n\n## B\n[L3] Luke 1:35 "The Holy Ghost shall come upon thee"\n`,
        [round]: `## ${side === 'DEFENDER' ? '' : "CHALLENGER'S "}UNSUPPORTED-L4 PREMISES\n1. The inference that he knew her.\n   "He knew her."\n   PRESSED WITH: ${verse} ${tail}\n`,
      };
      return buildPressedWitnessLedger(r).entries.filter(e => e.side === side).map(e => e.status);
    };
    return on(() => {
      const one = press('-- [L2] ginosko (G1097)');
      const both = press('-- [L2] ginosko (G1097) -- [L3] Matthew 1:25 "And knew her not"');
      const proven = press(`-- PROVEN IN [${first}]`);
      const short = press(`-- PROVEN IN [${first}]`, '');
      assert.deepEqual([one, both, proven, short], [['UNPROVEN'], ['PROVEN'], ['PROVEN BY REFERENCE'], ['UNPROVEN']]);
    });
  });
}

test('DI-10: a word is known by its number or by its letters without accents', () => {
  assert.ok(wordsStandIn('L2', 'gennaō', 'the word gennao is used'));
  assert.ok(wordsStandIn('L2', 'G1080', 'gennao (G1080)'));
  assert.ok(!wordsStandIn('L1', 'G1080', 'gennao (G1081)'));
  assert.ok(wordsStandIn('L1', '"found with child ... of the Holy Ghost"', 'she was found with child of the Holy Ghost.'));
  assert.ok(!wordsStandIn('L1', '"found with child ... of Joseph"', 'she was found with child of the Holy Ghost.'));
});

test('DI-11: the judges are asked for the field before the grade, and the ground is the one of the words', () =>
  on(() => {
    const page = integrityWords(buildWaveBjLedgerRules1To4Lines({}).join('\n'));
    assert.ok(page.includes(RESTS_ON_SPEC));
    assert.ok(page.includes(INTEGRITY_GROUND_A));
    assert.ok(!page.includes('(a) the [L4] fails this rule:'));
    assert.equal(integrityWords(page), page);
    const once = integrityWords('L4 must have two supporting layers.');
    assert.equal(integrityWords(once), once);
  }));

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`DI-16 ${side}: where the [L1] is an Apocrypha verse, [L1] and [L3] are enough, and a missing [L2] breaks no link`, () =>
    on(() => {
      const { id, head, own } = SIDES[side];
      const link = { id, side, num: 2, claim: 'She left her husband.', is_keystone: false };
      const list: CanonicalChecklist = { defender_links: side === 'DEFENDER' ? [link] : [], challenger_links: side === 'CHALLENGER' ? [link] : [], pressed_verses: [], collisions: [] };
      const at = (verse: string, entry: Record<string, unknown>) => {
        const rounds = { [own]: `${head}\n\n[L1] ${verse}\n[L3] ${L3}\n[L4] She left him.\n` };
        const ledger = parseJudgeLedgerJson(JSON.stringify({ links: [{ id, side, ...entry }], answer_checks: [], collisions: [] }), list)!;
        return validateJudgeLedger(ledger, rounds, undefined, list).defects.filter(d => isWeighFirstFormDefect(d));
      };
      const sirach = 'Sirach 23:22 "Thus shall it go also with the wife that leaveth her husband"';
      const broken = { status: 'UNFOOTED_L4', reason: 'STRUCTURE: [L2] is not given for it.' };
      assert.deepEqual(at(sirach, { status: 'STANDS', rests_on: [{ tag: 'L1', words: sirach, leads_to: 'It tells of a wife.' }, { tag: 'L3', words: L3, leads_to: 'It bears on it.' }] }), []);
      assert.match(at(sirach, broken)[0].reason, /no \[L2\] is asked for/);
      assert.deepEqual(at(L1, broken), []);
    }));
}

test('DI-15: CK is asked for its layers like any link, goes back once and keeps its grade', () =>
  on(() => {
    const ck = { id: 'CK', side: 'CHALLENGER' as const, num: 0, claim: 'No father is told.', is_keystone: true };
    const list: CanonicalChecklist = { defender_links: [], challenger_links: [ck], pressed_verses: [], collisions: [] };
    for (const rests_on of ['NOT SHOWN', undefined]) {
      const ledger = parseJudgeLedgerJson(JSON.stringify({ links: [{ id: 'CK', side: 'CHALLENGER', status: 'STANDS', reason: 'It stands.', rests_on }], answer_checks: [], collisions: [] }), list)!;
      const found = validateJudgeLedger(ledger, { DR1: 'CK: No father is told.' }, undefined, list).defects.filter(d => d.code === 'RESTS_ON_NOT_SHOWN');
      assert.equal(found.length, 1);
      assert.equal(ledger.links[0].status, 'STANDS');
    }
  }));

test('DI-12: every row of the table finds its text in the prompts', () => {
  const read = (f: string) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\\(["'])/g, '$1');
  const prompts = ['../prompts/intake_prompts.ts', '../prompts/panel_prompts.ts', '../core/bad_testimony_dashboard.ts', '../orchestrator/stages_panel.ts', '../orchestrator/stages_rounds.ts', '../orchestrator/stages_persist.ts'].map(read).join('\n');
  const table = read('../core/data_integrity.ts').split('const DEBATERS_WORDS')[1].split('export function integrityWords')[0];
  const rows = [...table.matchAll(/^  \[\n    (["'])(.*)\1,\n    (["'])(.*)\3,\n  \],/gm)].map(m => m[2].replace(/\\n/g, '\n'));
  assert.equal(rows.length, 36);
  for (const out of rows) assert.ok(prompts.includes(out), out);
});

test('DI-13: the words go to the debaters and to the judges, and not to the keystone questions', () =>
  on(async () => {
    const sent: Record<string, string> = {};
    const t = withFourLayers({
      db: {},
      llm: { call: async (q: any) => ((sent[q.stage] = q.messages.map((m: any) => m.content).join('\n')), { text: '' }) },
    } as any);
    const text = `Two exhibited prior layers is the floor. ${CHAPTER2_LAYER4_RULE_VERBATIM}`;
    for (const stage of ['ROUND_D1', 'ROUND_C1', 'PANEL_JUDGING', 'ORDER7_KEYSTONE']) {
      await t.llm.call({ stage, messages: [{ role: 'user', content: text }] } as any);
    }
    for (const stage of ['ROUND_D1', 'ROUND_C1', 'PANEL_JUDGING']) {
      assert.ok(sent[stage].startsWith('All three are given, and at least two support the premise: that is the floor.'), stage);
      assert.equal(sent[stage].split(LAYERS_STRUCTURE_RULE).length, 2, stage);
    }
    assert.equal(sent.ORDER7_KEYSTONE, text);
  }));

test('DI-14: the first round of each side is served the Hebrew and Greek of its verses', async () => {
  const row = { book: 'Matthew', chapter: 1, verse: 20, text: 'that which is conceived in her is of the Holy Ghost.' };
  const seat = (s: string) => ({ seat: s, fam: 'openai', api_model: 'gpt-6.1-terra', max_tokens: 16000 });
  const first = async (key: 'D1' | 'C1') => {
    let asked = '';
    const cp = {
      ...createInitialCheckpoint({ topic: 'Did Christ have a biological father?', defender: { engine: 'a', profile: 'plain' }, challenger: { engine: 'b', profile: 'plain' }, run_token: 'T' } as any),
      seats: { defender: seat('a'), challenger: seat('b'), panel: [], alternates: [] },
      rounds: key === 'C1' ? { CR1: '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost."' } : {},
    } as any;
    await stageSingleRound(cp, {
      llm: { call: async (q: any) => ((asked ||= q.messages.at(-1).content), { text: 'DECLARED CHAIN\n1. A.', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cost_usd: 0 }) },
      db: {
        readVersesForTopic: async () => [row],
        readVersesByRefs: async () => [row],
        readOriginalWords: async () => [{ ...row, word_position: 1, strongs_number: 'G1080', morph: 'V-APP-NSN', english: 'conceived' }],
        readLexiconWords: async () => [{ strongs_number: 'G1080', transliteration: 'gennao', gloss: 'to procreate' }],
      },
    } as any, key);
    return asked;
  };
  for (const key of ['D1', 'C1'] as const) {
    await on(async () => assert.match(await first(key), /G1080/, key));
    await on(async () => assert.doesNotMatch(await first(key), /G1080/, key), {});
  }
});
