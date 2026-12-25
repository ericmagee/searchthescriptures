/**
 * Data integrity of the layers, second version (words: W1 draft 4, git a47ee1092, parts C, D, G, H).
 * Each case stands on a link of the Defender and on one of the Challenger. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GIVEN_AND_SUPPORT, INTEGRITY_GROUND_A, INTEGRITY_ROWS, NO_L2_FOR_APOCRYPHA, RESTS_ON_SPEC, integrityWords, standsUnder, wordStandsIn } from '../core/data_integrity.ts';
import { blocksOfLink } from '../core/side_blocks.ts';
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
import {
  buildCentralEnforcerMessages,
  buildPhase2A1RuleText,
  buildPhase2JudgeCall1Messages,
  buildWaveBjLedgerRules1To4Lines,
} from '../prompts/panel_prompts.ts';
import { PHASE2_P6_AUDIT_PROMPT } from '../core/bad_testimony_dashboard.ts';
import { applyReadersLayersRule, applyReadersLayersRuleToSystemMessage } from '../core/readers_layers_rule.ts';

const BUILD = 'LAYERS_DATA_INTEGRITY_ENABLED';
const LAYERS = 'FOUR_LAYERS_REQUIRED_ENABLED';
const CIRCULAR = 'CIRCULAR_GROUND_QUOTED_ENABLED';
async function on(fn: () => unknown, set: Record<string, string> = { [BUILD]: 'true', [LAYERS]: 'true', [CIRCULAR]: 'true' }) {
  const all = { [BUILD]: 'false', [LAYERS]: 'false', [CIRCULAR]: 'false', ...set };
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
      assert.ok(same.some(d => /the same words for every layer/.test(d.reason)));
      assert.ok(same.some(d => /under no \[L3\]/.test(d.reason)));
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
      assert.deepEqual(unfooted(`The step is circular: "${L1.split('"')[1]}" takes the answer as given.`).map(d => d.code), ['CIRCULAR_GROUND_NOT_QUOTED'], 'a verse alone is no ground');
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

test('DI-10: a word is known by its number or by its letters without accents, a quotation by three words or more', () => {
  assert.ok(wordStandsIn('gennaō', 'the word gennao is used'));
  assert.ok(wordStandsIn('G1080', 'gennao (G1080)'));
  assert.ok(!wordStandsIn('G1080', 'gennao (G1081)'));
  const block = [{ text: '[L1] Matthew 1:18 "she was found with child of the Holy Ghost."' }];
  assert.ok(standsUnder('L1', '"found with child ... of the Holy Ghost"', block));
  assert.ok(!standsUnder('L1', '"found with child ... of Joseph"', block));
  assert.ok(!standsUnder('L1', '"with child"', block));
  assert.ok(!standsUnder('L3', '"found with child of the Holy Ghost"', block));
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
  const read = (f: string) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\\(["'`])/g, '$1').replace(/\\n/g, '\n');
  const prompts = ['../prompts/intake_prompts.ts', '../prompts/panel_prompts.ts', '../core/bad_testimony_dashboard.ts', '../orchestrator/stages_panel.ts', '../orchestrator/stages_rounds.ts', '../orchestrator/stages_persist.ts', '../core/readers_layers_rule.ts'].map(read).join('\n');
  for (const [from] of INTEGRITY_ROWS) assert.ok(prompts.includes(from), from);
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

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const { id, head, own } = SIDES[side];
  const link = { id, side, num: 2, claim: 'The child is of the Spirit.', is_keystone: false };
  const list: CanonicalChecklist = { defender_links: side === 'DEFENDER' ? [link] : [], challenger_links: side === 'CHALLENGER' ? [link] : [], pressed_verses: [], collisions: [] };
  const read = (body: string, entry: Record<string, unknown>) => {
    const ledger = parseJudgeLedgerJson(JSON.stringify({ links: [{ id, side, ...entry }], answer_checks: [], collisions: [] }), list)!;
    const found = validateJudgeLedger(ledger, { [own]: `${head}\n\n${body}\n` }, undefined, list).defects.filter(d => isWeighFirstFormDefect(d));
    assert.equal(ledger.links[0].status, entry.status, 'the grade stays');
    return found.map(d => d.reason);
  };
  const ALL = `[L1] ${L1}\n[L2] ${L2}\n[L3] ${L3}\n[L4] The child is of the Spirit, not of a man.`;
  const good = [{ tag: 'L1', words: L1, leads_to: 'It names the Spirit.' }, { tag: 'L3', words: L3, leads_to: 'Spirit is born of Spirit.' }];
  const stands = (body: string, rests_on: unknown = good) => read(body, { status: 'STANDS', rests_on });

  test(`DI-17 ${side}: words count only under the tag they are given for, and three words make a quotation`, () =>
    on(() => {
      assert.deepEqual(stands(ALL), []);
      const l2 = { tag: 'L2', words: 'gennao', leads_to: 'So.' };
      assert.deepEqual(stands(ALL, [good[0], l2]), []);
      const wrong = (tag: string, words: string) => stands(ALL, [good[tag === 'L1' ? 1 : 0], { tag, words, leads_to: 'So.' }]).length;
      assert.equal(wrong('L3', '"that which is conceived in her"'), 1, 'the [L1] verse under [L3]');
      assert.equal(wrong('L2', '"that which is born of the Spirit"'), 1, 'the [L3] verse under [L2]');
      assert.equal(wrong('L3', '"The child is of the Spirit, not of a man"'), 1, 'its own [L4]');
      assert.equal(wrong('L1', '"is"'), 1, 'one word');
    }));

  test(`DI-18 ${side}: a circular step quotes its words; the tests are read in capitals`, () =>
    on(() => {
      const two = ALL.replace('The child is of the Spirit, not of a man.', 'She knew no man at all. So the child is of the Spirit, not of a man.');
      const unfooted = (reason: string) => read(two, { status: 'UNFOOTED_L4', reason }).length;
      assert.equal(unfooted('It is circular.'), 1);
      assert.equal(unfooted('It is not circular but weak.'), 1);
      assert.equal(unfooted('Circular: "these words stand nowhere in it".'), 1);
      assert.equal(unfooted('Circular: "She knew no man at all" is the matter in dispute.'), 0);
      assert.equal(unfooted('The structure of the step is circular: "She knew no man at all" is the matter in dispute.'), 0);
      assert.equal(unfooted('Circular: "So the child is of the Spirit, not of a man."'), 1, 'the conclusion is not its ground');
      assert.equal(unfooted('Circular: "She knew no man at all. So the child is of the Spirit"'), 0, 'ground and conclusion');
      assert.equal(unfooted('Circular: "The child is of the Spirit"'), 1, 'the declared claim');
      assert.equal(unfooted('"She knew no man at all" is assumed.'), 1, 'the ground of the strike has no name');
    }));

  test(`DI-19 ${side}: a link that stands without a layer goes back with the layer named, and keeps its grade`, () =>
    on(() => {
      const found = stands(ALL.replace(`[L2] ${L2}\n`, ''));
      assert.equal(found.length, 1);
      assert.match(found[0], /gives \[L2\]: there is no Layer 4 without all three/);
      assert.equal(stands(ALL.replace(L2, 'not at issue here')).length, 1);
    }));

  test(`DI-20 ${side}: one Apocrypha verse does not free a canon verse from its [L2]`, () =>
    on(() => {
      const sirach = 'Sirach 23:22 "Thus shall it go also with the wife that leaveth her husband"';
      assert.equal(stands(`[L1] ${sirach}\n[L1] ${L1}\n[L3] ${L3}\n[L4] So.`).length, 1);
      assert.equal(stands(`[L1] ${L1}\n[L1] ${sirach}\n[L3] ${L3}\n[L4] So.`).length, 1);
    }));
}

test('DI-21: the built requests, every working build in: the Central Enforcer, the first request of a judge, Final Oversight, the check of the signed points', () => {
  const builds = [...fs.readFileSync(new URL('../../../../vercel-dashboard/lib/working_builds.ts', import.meta.url), 'utf8').matchAll(/'([A-Z0-9_]+_ENABLED)'/g)].map(m => m[1]);
  assert.ok(builds.includes(BUILD) && builds.includes(LAYERS));
  return on(async () => {
    const rounds = { CR1: '[L1] Matthew 1:20', DR1: '[L1] Luke 1:35' };
    const list = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] } as any;
    const flags = { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true, noticeEnabled: true };
    const requests: Record<string, any[]> = {
      WAVE_BJ_CENTRAL_ENFORCER: applyReadersLayersRuleToSystemMessage(buildCentralEnforcerMessages(rounds, list, null, flags), 'CENTRAL_ENFORCER', true),
      PANEL_JUDGING: buildPhase2JudgeCall1Messages({ topic: 'T', rounds }, list, flags),
      PANEL_JUDGE_AUDIT: [{ role: 'user', content: applyReadersLayersRule(PHASE2_P6_AUDIT_PROMPT, 'P6', true) }],
      OVERSIGHT_RULE: [{ role: 'user', content: `${INTEGRITY_GROUND_A} ${buildPhase2A1RuleText('final_oversight')}` }],
    };
    const sent: Record<string, string> = {};
    const t = withFourLayers({ db: {}, llm: { call: async (q: any) => ((sent[q.stage] = q.messages.map((m: any) => m.content).join('\n')), { text: '' }) } } as any);
    for (const [stage, messages] of Object.entries(requests)) await t.llm.call({ stage, seat: 's', messages } as any);
    const times = (stage: string, words: string) => sent[stage].split(words).length - 1;

    assert.doesNotMatch(sent.WAVE_BJ_CENTRAL_ENFORCER, /or NOT LAID|when at issue/);
    assert.equal(times('WAVE_BJ_CENTRAL_ENFORCER', '`[L2]` the Hebrew or Greek of that verse, as laid in the record or on the served sheet'), 1);

    assert.equal(times('PANEL_JUDGING', GIVEN_AND_SUPPORT), 1);
    assert.ok(sent.PANEL_JUDGING.includes(`${GIVEN_AND_SUPPORT} THE ACKNOWLEDGMENT (`));
    assert.equal(times('PANEL_JUDGING', 'UNFOOTED, a lower layer is not given for its [L4], or fewer than two of them support it;'), 1);
    assert.equal(times('PANEL_JUDGING', 'names the lower layers given for it and says which two or more support it;'), 1);
    assert.equal(times('PANEL_JUDGING', NO_L2_FOR_APOCRYPHA), 3);
    assert.doesNotMatch(sent.PANEL_JUDGING, /it shows fewer than two/);

    assert.equal(times('OVERSIGHT_RULE', GIVEN_AND_SUPPORT), 0, 'ground (a) says it there');
    assert.equal(times('OVERSIGHT_RULE', 'where a lower layer is not given for it, or fewer than two support it, `l4` reads UNFOOTED'), 1);
    assert.equal(times('PANEL_JUDGE_AUDIT', 'a lower layer not given, fewer than two that support it, a changed step'), 1);
    assert.equal(times('PANEL_JUDGE_AUDIT', NO_L2_FOR_APOCRYPHA), 1);
    for (const stage of Object.keys(sent)) assert.equal(integrityWords(sent[stage]), sent[stage], stage);
  }, Object.fromEntries(builds.map(b => [b, 'true'])));
});
