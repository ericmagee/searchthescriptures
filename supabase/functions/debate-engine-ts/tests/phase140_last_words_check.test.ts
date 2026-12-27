import assert from 'node:assert/strict';
import test from 'node:test';

import {
  LAST_WORDS_REPLY_FORM,
  LAST_WORDS_RULE,
  LAST_WORDS_SENTENCE,
  buildLastWordsSendBackPrompt,
  checkLastWords,
  formatLastWordsLine,
  mergeLastWordsReply,
} from '../core/last_words.ts';
import { findLastRoundOfOwnLinks, type CanonicalChecklist } from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageEnforcers } from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildReconsiderationUserPrompt,
} from '../prompts/panel_prompts.ts';

const SWITCH = 'LAST_WORDS_CHECK_ENABLED';
async function withSwitch<T>(value: string | undefined, fn: () => T | Promise<T>): Promise<T> {
  const old = process.env[SWITCH];
  if (value === undefined) delete process.env[SWITCH];
  else process.env[SWITCH] = value;
  try {
    return await fn();
  } finally {
    if (old === undefined) delete process.env[SWITCH];
    else process.env[SWITCH] = old;
  }
}

// Defender link 2 as in Run 78; the Challenger's link 2 has the same shape and goes by its premise number.
const ROUNDS: Record<string, string> = {
  CR1: 'DECLARED CHAIN:\nD1: The descent from David is bodily.\nD2: The bodily line from David reaches Christ through Joseph.',
  DR1: 'DECLARED CHAIN:\nC1: She knew no man.\nC2: The conception came before any union with Joseph.\nCK: No, Christ had no biological father.',
  CR2: '## LINK 1: descent\nIt is bodily.\n## LINK 2: the line\nThe line runs by the father.',
  DR2: 'Reply.',
  CR3: '## D1: descent\nThe descent from David is bodily.\n## D2: the line\nThe bodily line from David reaches Christ through *Joseph*.\nI grant that no row states the begetting.',
  DR3: '### LINK 1 [premise 1]: state\nShe knew no man.\n### LINK 4 [premise 2]: time\nThe conception came before any union with Joseph.\nI grant that no row states the hour.',
  CR4: 'CLOSING SYNTHESIS\n- **D1 kept.** The descent from David is bodily.\n- **D2 kept.** Joseph is of David\u2019s house.\n[DR3] "The conception came before any union with Joseph."',
  DR4: 'CLOSING SYNTHESIS\n- **C1 kept.** She knew no man.\n- **C2 kept.** The Holy Ghost is the source.\n[CR3] "The bodily line from David reaches Christ through Joseph."',
};
const link = (id: string, side: 'DEFENDER' | 'CHALLENGER', num: number, claim: string) => ({ id, side, num, claim, is_keystone: id === 'CK' });
const CHECKLIST = {
  defender_links: [link('D1', 'DEFENDER', 1, 'x'), link('D2', 'DEFENDER', 2, 'x')],
  challenger_links: [link('C1', 'CHALLENGER', 1, 'x'), link('C2', 'CHALLENGER', 2, 'x'), link('CK', 'CHALLENGER', 0, 'x')],
  pressed_verses: [],
  collisions: [],
} as unknown as CanonicalChecklist;

type Raw = Record<string, string>;
const entry = (id: string, round1: string, last: string, over: Raw = {}): Raw => ({
  id, round1, last, less: 'NOTHING', elsewhere: 'NONE', given_up: 'NONE', carried: 'YES', ...over,
});
const GOOD = (): Raw[] => [
  entry('D1', 'The descent from David is bodily.', '[CR4] The descent from David is bodily.'),
  entry('D2', '"The bodily line from David reaches Christ through Joseph."', "[CR4] D2 kept. Joseph is of David's house.", {
    less: 'the bodily line',
    elsewhere: '[CR4] "The descent from David is bodily."',
    carried: 'NOT RESTATED',
  }),
  entry('C1', 'She knew no man.', '[DR4] C1 kept. She knew no man.'),
  entry('C2', '[DR1] The conception came before any union with Joseph.', '[DR4] The Holy Ghost is the source.', {
    less: 'the time',
    carried: 'NOT RESTATED',
  }),
  entry('CK', 'No, Christ had no biological father.', 'NOT SPOKEN OF AGAIN', { carried: 'NOT ASKED' }),
];
const with_ = (id: string, over: Raw): Raw[] => GOOD().map(e => (e.id === id ? { ...e, ...over } : e));
const stands = () => 'STANDS';
const faultsOf = (raw: unknown, grade: (id: string) => string | null = stands) => checkLastWords(raw, CHECKLIST, ROUNDS, grade).faults;

test('P140-1: with the switch OFF nothing of the check is in the enforcer request; ON the rule stands after 5c and the form before items', async () => {
  const build = (p2: boolean) =>
    buildCentralEnforcerMessages(ROUNDS, CHECKLIST, null, p2 ? { noticeEnabled: true, concedeByCountEnabled: true } : undefined);
  for (const p2 of [false, true]) {
    for (const layersRule of ['false', 'true']) {
      process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = layersRule;
      const warnings: string[] = [];
      const off = await withSwitch(undefined, () => build(p2));
      const on = await withSwitch('true', () =>
        buildCentralEnforcerMessages(
          ROUNDS, CHECKLIST, null, p2 ? { noticeEnabled: true, concedeByCountEnabled: true } : undefined, warnings,
        ),
      );
      assert.deepEqual(warnings, []);
      assert.ok(!off[0].content.includes('last_words'));
      assert.equal(on[0].content.replace(`\n${LAST_WORDS_RULE}`, '').replace(`${LAST_WORDS_REPLY_FORM},`, ''), off[0].content);
      assert.equal(on[1].content, off[1].content);
      assert.ok(on[0].content.indexOf('\n5c-2. ') > on[0].content.indexOf('\n5c. '));
      assert.ok(on[0].content.includes(`${LAST_WORDS_REPLY_FORM},"items":[`));
    }
  }
  delete process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
});

test('P140-2: true entries on both sides pass', () => {
  assert.deepEqual(faultsOf(GOOD()), []);
});

test('P140-3: the last round is found alike on both sides (A5 Case A link number when DR1 declares a chain; Case B premise number when DR1 has no chain)', () => {
  assert.deepEqual([...findLastRoundOfOwnLinks(ROUNDS, 'DEFENDER')], [['D1', 4], ['D2', 4]]);
  // A5 Case A: DR1 declares a chain, so DR3 "LINK 4 [premise 2]" reads as C4 (round 3) while DR4 closes C1 & C2 (round 4).
  assert.deepEqual([...findLastRoundOfOwnLinks(ROUNDS, 'CHALLENGER')], [['C1', 4], ['C4', 3], ['C2', 4]]);
  // A5 Case B: without a DR1 declared chain, DR3 "LINK 4 [premise 2]" falls back to its premise number C2.
  const noDr1Chain = { ...ROUNDS, DR1: 'No, Christ had no biological father.' };
  assert.deepEqual([...findLastRoundOfOwnLinks(noDr1Chain, 'CHALLENGER')], [['C1', 4], ['C2', 4]]);
  const noClose = { ...noDr1Chain, CR4: 'Reply.', DR4: 'Reply.' };
  assert.equal(findLastRoundOfOwnLinks(noClose, 'DEFENDER').get('D2'), 3);
  assert.equal(findLastRoundOfOwnLinks(noClose, 'CHALLENGER').get('C2'), 3);
  assert.equal(findLastRoundOfOwnLinks(noClose, 'CHALLENGER').has('C4'), false);
});

const SIDES = [
  { id: 'D2', own: 'CR', strong: '[CR3] The bodily line from David reaches Christ through Joseph.', grant: '[CR3] I grant that no row states the begetting.' },
  { id: 'C2', own: 'DR', strong: '[DR3] The conception came before any union with Joseph.', grant: '[DR3] I grant that no row states the hour.' },
];
for (const s of SIDES) {
  const one = (over: Raw, grade?: (id: string) => string | null) => faultsOf(with_(s.id, over), grade);

  test(`P140-4 ${s.id}: a strong earlier line goes back with the later round's name`, () => {
    const f = one({ last: s.strong, less: 'NOTHING', elsewhere: 'NONE', carried: 'YES' });
    assert.deepEqual(f.map(x => x.id), [s.id]);
    assert.ok(f[0].lines.some(l => l.includes(`[${s.own}4]`)));
  });
  test(`P140-5 ${s.id}: NOT SPOKEN OF AGAIN goes back where the side speaks again`, () => {
    const f = one({ last: 'NOT SPOKEN OF AGAIN', elsewhere: 'NONE', carried: 'NOT ASKED' });
    assert.ok(f[0].lines[0].includes(`[${s.own}4]`));
  });
  test(`P140-6 ${s.id}: words that do not stand in the named round go back, in every field`, () => {
    for (const over of [
      { round1: 'Words never said.' },
      { last: `[${s.own}4] Words never said.` },
      { last: `[${s.own}4]` },
      { last: s.own === 'CR' ? '[DR4] The Holy Ghost is the source.' : "[CR4] Joseph is of David's house." },
      { elsewhere: `[${s.own}4] Words never said.` },
      { given_up: `[${s.own}2] Words never said.` },
      { given_up: `[${s.own}1] ${GOOD().find(e => e.id === s.id)!.round1.replace(/^\[DR1\] /, '')}` },
    ]) {
      assert.deepEqual(one(over).map(x => x.id), [s.id], JSON.stringify(over));
    }
  });
  test(`P140-7 ${s.id}: NO needs the side's own words, and beside a sparing grade goes back with the grade`, () => {
    assert.ok(one({ carried: 'NO' }, () => 'CONCEDED')[0].lines.includes('`carried` is "NO" and `given_up` is "NONE". "NO" needs that side\'s own words in `given_up`.'));
    for (const g of ['STANDS', 'NARROWED_SPARED']) {
      const f = one({ carried: 'NO', given_up: s.grant }, () => g);
      assert.deepEqual(f[0].lines, [
        `Your entry says that what is kept does not carry the Round 1 line, and your grade is ${g}. Give both again; either may change.`,
      ]);
    }
    assert.deepEqual(one({ carried: 'NO', given_up: s.grant }, () => 'CONCEDED'), []);
    assert.deepEqual(one({ carried: 'YES' }, () => 'NARROWED_SPARED'), []);
  });
  test(`P140-8 ${s.id}: the conflict is sent once and what comes back is entered; a grade not asked for is not taken`, () => {
    const items = CHECKLIST.defender_links.concat(CHECKLIST.challenger_links).map(l => ({ id: l.id, kind: 'link', grade: 'STANDS' }));
    const first = { last_words: with_(s.id, { carried: 'NO', given_up: s.grant }), items };
    const faults = faultsOf(first.last_words);
    const again = first.last_words.filter(e => e.id === s.id);
    const changed = mergeLastWordsReply(first, {
      last_words: again,
      items: [{ id: s.id, kind: 'link', grade: 'CONCEDED' }, { id: 'D1', kind: 'link', grade: 'CONCEDED' }],
    }, faults, CHECKLIST, ROUNDS);
    assert.deepEqual(changed.grade_changes, [`${s.id} STANDS->CONCEDED`]);
    assert.deepEqual((changed.items as Array<{ grade: string }>).filter(i => i.grade === 'CONCEDED').length, 1);
    assert.deepEqual(changed.table.not_checked, []);
    const kept = mergeLastWordsReply(first, { last_words: again, items: [{ id: s.id, kind: 'link', grade: 'STANDS' }] }, faults, CHECKLIST, ROUNDS);
    assert.deepEqual(kept.grade_changes, []);
    assert.equal(kept.table.entries[s.id].carried, 'NO');
    const lost = mergeLastWordsReply(first, null, faults, CHECKLIST, ROUNDS);
    assert.deepEqual(lost.table.not_checked, [s.id]);
    assert.deepEqual(lost.items, items);
  });
}

test('P140-9: one side left out, a blank list and a wrong shape all fall on the links left out, equally', () => {
  assert.deepEqual(faultsOf(GOOD().filter(e => e.id[0] === 'D')).map(f => f.id), ['C1', 'C2', 'CK']);
  assert.deepEqual(faultsOf(GOOD().filter(e => e.id[0] === 'C')).map(f => f.id), ['D1', 'D2']);
  for (const raw of [undefined, null, [], 'x', {}, [null, 1, {}]]) assert.equal(faultsOf(raw).length, 5);
});

test('P140-10: empty fields, an unknown carried, and NOT ASKED apart from NOT SPOKEN OF AGAIN go back', () => {
  for (const over of [{ less: '' }, { carried: 'MAYBE' }, { carried: 'NOT ASKED' }, { given_up: '' }] as Raw[]) {
    assert.deepEqual(faultsOf(with_('D2', over)).map(f => f.id), ['D2'], JSON.stringify(over));
  }
  assert.deepEqual(faultsOf(with_('CK', { carried: 'YES' })).map(f => f.id), ['CK']);
});

test('P140-11: the entry is printed under the link with one sentence above, for a judge and for Final Oversight', () => {
  const table = { entries: checkLastWords(GOOD(), CHECKLIST, ROUNDS, stands).entries, not_checked: ['C1'] };
  const diff = (id: string, kind: 'link' | 'collision') => ({
    item_id: id, kind, judge_grade: 'STANDS', enforcer_grade: 'CONCEDED',
    ref: { id, kind, grade: 'CONCEDED', layers: { l1: '', l2: '', l3: '', l4: '' }, reason: 'r' },
  });
  const diffs = [diff('D2', 'link'), diff('C1', 'link'), diff('P1', 'collision')];
  const recon = buildReconsiderationUserPrompt(diffs, false, false, undefined, null, table);
  assert.equal(recon.split(LAST_WORDS_SENTENCE).length, 2);
  assert.ok(recon.includes(formatLastWordsLine(table, 'D2')!));
  assert.ok(recon.includes('LAST WORDS NOT CHECKED: C1'));
  assert.equal(
    buildReconsiderationUserPrompt(diffs, false, false, undefined, null, undefined),
    buildReconsiderationUserPrompt(diffs, false),
  );
  const items = [{ seat: 'sol', item_id: 'D2', kind: 'link', final_grade: 'CONCEDED', blind_majority_disagreed: false }];
  const ov = buildFinalOversightMessages(ROUNDS, items, [], null, undefined, undefined, table)[1].content;
  assert.ok(ov.includes(LAST_WORDS_SENTENCE) && ov.includes(formatLastWordsLine(table, 'D2')!));
  assert.ok(!buildFinalOversightMessages(ROUNDS, items, [], null)[1].content.includes('LAST WORDS'));
});

function checkpoint(): DebateCheckpoint {
  const cp = createInitialCheckpoint(
    { topic: 'T', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3 } as DebateCheckpoint['request'],
    'run-p140',
  );
  const seat = (s: string, fam: string, m: string) => ({ seat: s, api_model: m, fam, max_tokens: 16384 });
  cp.rounds = ROUNDS;
  cp.canonical_checklist = CHECKLIST;
  cp.seats = {
    defender: seat('defender', 'anthropic', 'm'), challenger: seat('challenger', 'anthropic', 'm'),
    synthesis: seat('synthesis', 'anthropic', 'm'), enforcer: seat('enforcer', 'openai', 'm'),
    enforcer2: seat('enforcer2', 'bedrock', 'm'), panel: [], alternates: [],
  } as unknown as DebateCheckpoint['seats'];
  cp.panel_judgments = [
    { seat: 'spark', api_model: 'm', fam: 'meta', role: 'panel', removed: false,
      verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] } },
  ] as unknown as DebateCheckpoint['panel_judgments'];
  return cp;
}
const ITEMS = ['D1', 'D2', 'C1', 'C2', 'CK'].map(id => ({
  id, kind: 'link', grade: 'STANDS', layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' }, reason: 'r',
}));
async function run(replies: Array<Record<string, unknown> | Error | string>) {
  const calls: LlmCallRequest[] = [];
  const transports = {
    llm: { call: async (req: LlmCallRequest) => {
      calls.push(req);
      const r = replies[calls.length - 1];
      if (r instanceof Error) throw r;
      return { text: typeof r === 'string' ? r : JSON.stringify(r ?? {}), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 };
    } },
    db: {}, drive: {},
  } as unknown as OrchestratorTransports;
  const cp = await stageEnforcers(checkpoint(), transports);
  return { calls, cp, stages: calls.map(c => c.stage) };
}
const LW = 'WAVE_BJ_CENTRAL_ENFORCER_LAST_WORDS_SENDBACK';

test('P140-12: OFF, one call and no table; ON with true entries, one call and the entries stored', async () => {
  const off = await withSwitch(undefined, () => run([{ items: ITEMS }]));
  assert.deepEqual(off.stages, ['WAVE_BJ_CENTRAL_ENFORCER']);
  assert.deepEqual(Object.keys(off.cp.central_enforcer_ref!), ['items']);
  const on = await withSwitch('true', () => run([{ last_words: GOOD(), items: ITEMS }]));
  assert.deepEqual(on.stages, ['WAVE_BJ_CENTRAL_ENFORCER']);
  assert.equal(Object.keys(on.cp.central_enforcer_ref!.last_words!.entries).length, 5);
  assert.deepEqual(on.cp.central_enforcer_ref!.items, off.cp.central_enforcer_ref!.items);
});

test('P140-13: ON, one send-back mends the entries and asks for nothing twice', async () => {
  const r = await withSwitch('true', () =>
    run([{ last_words: GOOD().filter(e => e.id[0] === 'D'), items: ITEMS }, { last_words: GOOD().filter(e => e.id[0] === 'C') }]),
  );
  assert.deepEqual(r.stages, ['WAVE_BJ_CENTRAL_ENFORCER', LW]);
  assert.equal(r.calls[1].messages.at(-1)!.content, buildLastWordsSendBackPrompt(faultsOf(GOOD().filter(e => e.id[0] === 'D'))));
  assert.deepEqual(r.cp.central_enforcer_ref!.last_words!.not_checked, []);
  assert.ok(r.cp.call_costs.some(c => c.stage === LW));
});

test('P140-14: ON, a send-back that fails, or a blank first reply, leaves every grade as given and prints NOT CHECKED', async () => {
  for (const bad of [new Error('down'), 'not json', { last_words: [] }]) {
    const r = await withSwitch('true', () => run([{ items: ITEMS }, bad]));
    assert.deepEqual(r.stages, ['WAVE_BJ_CENTRAL_ENFORCER', LW]);
    assert.equal(r.cp.central_enforcer_ref!.last_words!.not_checked.length, 5);
    assert.deepEqual(r.cp.central_enforcer_ref!.items.map(i => i.grade), ITEMS.map(() => 'STANDS'));
  }
  for (const blank of ['', new Error('down')]) {
    const r = await withSwitch('true', () => run([blank]));
    assert.equal(r.cp.central_enforcer_ref!.last_words!.not_checked.length, 5);
  }
});

test('P140-15: ON, a grade given again on a conflict is entered, by side alike', async () => {
  for (const s of SIDES) {
    const raw = with_(s.id, { carried: 'NO', given_up: s.grant });
    const again = { ...ITEMS.find(i => i.id === s.id)!, grade: 'CONCEDED' };
    const r = await withSwitch('true', () =>
      run([{ last_words: raw, items: ITEMS }, { last_words: raw.filter(e => e.id === s.id), items: [again] }]),
    );
    const grades = Object.fromEntries(r.cp.central_enforcer_ref!.items.map(i => [i.id, i.grade]));
    assert.equal(grades[s.id], 'CONCEDED');
    assert.equal(Object.values(grades).filter(g => g === 'STANDS').length, 4);
  }
});
