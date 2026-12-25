import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  formatDashboardPartABlock,
  READER_POSTURE_ACCEPT_LINE,
  resolveEffectiveCanonicalChecklist,
  buildKeystoneVsGrantsEntries,
  type BadTestimonySide,
} from '../core/bad_testimony_dashboard.ts';
import {
  isDeclaredLink,
  KEPT_LINES_RULE,
  keptLinesTogetherEnabled,
  missingFromKeptLines,
  parseKeptLinesReply,
  readKeptLines,
  holdsAKeystoneSentence, saysTheKeystone,
} from '../core/kept_lines.ts';
import { stageBadTestimonyDashboard } from '../orchestrator/stages_dashboard.ts';
import { WORKING_BUILDS } from '../../../../vercel-dashboard/lib/working_builds.ts';

const SWITCHES = ['KEYSTONE_OWN_WORDS_CONCEDE_ENABLED', 'KEPT_LINES_TOGETHER_ENABLED'];
async function withSwitches<T>(kept: boolean, fn: () => T | Promise<T>): Promise<T> {
  const before = SWITCHES.map(s => process.env[s]);
  process.env[SWITCHES[0]] = 'true';
  if (kept) process.env[SWITCHES[1]] = 'true';
  else delete process.env[SWITCHES[1]];
  try {
    return await fn();
  } finally {
    SWITCHES.forEach((s, i) => (before[i] === undefined ? delete process.env[s] : (process.env[s] = before[i])));
  }
}

const KJV: Record<string, string> = {
  'Luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
};
const KEPT = {
  DEFENDER: { round: 'CR4', words: "His flesh is of David's seed, and he is made of a woman." },
  CHALLENGER: { round: 'DR4', words: 'Mary said that she knew not a man, and I keep her word whole.' },
} as const;
const KEYSTONE = {
  DEFENDER: { round: 'CR4', words: 'No man begat him' },
  CHALLENGER: { round: 'DR4', words: 'Christ had a biological father' },
} as const;
const AFFIRMED = { round: 'CR4', words: 'Mary is a daughter of the house of David.' };
const ROUNDS: Record<string, string> = {
  CR1: '## DECLARED CHAIN\n1. D1: Mary is the mother of the child. [L1] Luke 1:34\n2. D6: Christ had no biological father: no man begat him. [L1] Luke 1:34',
  DR1: '## DECLARED CHAIN\n1. C1: Joseph is of the house of David. [L1] Romans 1:3\n2. C6: Yes, Christ had a biological father, Joseph of the house of David. [L1] Romans 1:3',
  CR2: 'Defender answers.',
  DR2: 'Challenger answers.',
  CR3: 'I withdraw that Mary is of David.',
  DR3: 'I withdraw that Joseph knew her.',
  CR4: `The close.\n\n${KEPT.DEFENDER.words} That stands.\n\n${AFFIRMED.words}\n\nNo man begat him, and that is my answer.`,
  DR4: `The close.\n\n${KEPT.CHALLENGER.words}\n\nYes, Christ had a biological father.`,
};
const CHECKLIST = resolveEffectiveCanonicalChecklist(ROUNDS, null);
const entry = (side: BadTestimonySide) => buildKeystoneVsGrantsEntries(ROUNDS, CHECKLIST).find(e => e.side === side)!;
const claims = (side: BadTestimonySide) => (side === 'DEFENDER' ? CHECKLIST.defender_links : CHECKLIST.challenger_links).map(l => l.claim);

const LAYERS = {
  l1: 'Luke 1:34 "seeing I know not a man?"',
  l2: 'NOT LAID',
  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
  links: { l1: 'the row the one line rests on', l3: 'the row the other line rests on' },
  l4: 'The two are held together only by the fact.',
};
const FACT = { DEFENDER: 'Mary is of the seed of David.', CHALLENGER: 'Joseph is of the seed of David.' };
const PERSON = { DEFENDER: 'Mary', CHALLENGER: 'Joseph' };
type Raw = Record<string, unknown>;
const yes = (side: BadTestimonySide, more: Raw = {}): Raw => ({
  needs: 'YES', fact: FACT[side], person: PERSON[side], of: 'David',
  statements: [KEPT[side], KEYSTONE[side]], rows: ['Romans 1:3'], affirmed: { round: 'NONE', words: 'NONE' }, layers: LAYERS, ...more,
});
const no = (more: Raw = {}): Raw => ({ needs: 'NO', fact: 'NONE', person: 'NONE', of: 'NONE', statements: [], rows: [], affirmed: { round: 'NONE', words: 'NONE' }, layers: LAYERS, ...more });
const read = (side: BadTestimonySide, c: Raw, d: Raw) =>
  readKeptLines({ side, keystone: entry(side), linkClaims: claims(side), rounds: ROUNDS, replies: [parseKeptLinesReply(c), parseKeptLinesReply(d)], isRow: () => false });

type Answers = { kept: (side: BadTestimonySide, letter: string, stage: string) => Raw | null; grants?: (letter: string) => string; sort?: string };
async function run(a: Answers) {
  const calls: any[] = [];
  const llm = {
    call: async (req: any) => {
      calls.push(req);
      const side: BadTestimonySide = req.stage.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER';
      const letter = req.stage.match(/TERRA_([CD])/)?.[1] || '';
      const last = req.messages.at(-1).content as string;
      let text = '';
      if (req.stage.startsWith('ACCEPT_')) text = READER_POSTURE_ACCEPT_LINE;
      else if (req.stage.startsWith('KEPT_LINES_')) {
        const r = a.kept(side, letter, req.stage);
        if (!r) throw new Error('lost');
        text = JSON.stringify(r);
      } else if (req.stage.startsWith('ORDER7_SORT')) {
        text = JSON.stringify({ items: [...last.matchAll(/^FACT (\d+)\. "([^"]*)"/gm)].map(m => ({ num: Number(m[1]), sort: a.sort || 'LINE', person: m[2].split(' ')[0], layers: LAYERS })) });
      } else {
        text = JSON.stringify({
          items: [...last.matchAll(/^(\d+)\. \[((?:CR|DR)[1-4])\] "(.*)"$/gm)].map(m => ({
            num: Number(m[1]), answer: 'NO', grants: m[3].includes(KEPT[side].words) ? (a.grants || (() => 'YES'))(letter) : 'NO', fact: null, line: `[${m[2]}] "${m[3]}"`, layers: LAYERS,
          })),
        });
      }
      return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0.001, latency_ms: 1 };
    },
  };
  const cp: any = {
    schema_version: 'x', run_token: 'ODV1-p168', stage_cursor: 'BAD_TESTIMONY_DASHBOARD', completed_stages: [],
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'sol', profile: 'plain' }, challenger: { engine: 'oracle', profile: 'oracle' },
      bad_testimony_dashboard: {
        enabled: true, partAEnabled: true, partBEnabled: false, readingsEnabled: false, acknowledgmentEnabled: true,
        concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true, order7LayersEnforcementEnabled: true,
      },
    },
    flags: {}, model_catalog: [], seats: { defender: {}, challenger: {}, judges: [] }, rounds: ROUNDS, round_records: [], verse_sheets: { all: [] },
    assume_check: { skipped: false, advisory_only: true, both_not_stated: [], press_checks: [] },
    canonical_checklist: CHECKLIST, panel_judgments: [], call_costs: [], enforcer_log: [], done: false,
  };
  const db = {
    readVersesByRefs: async (refs: any[]) =>
      refs.filter(r => KJV[`${r.book} ${r.chapter}:${r.verse}`]).map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse, text: KJV[`${r.book} ${r.chapter}:${r.verse}`] })),
  };
  const out = await stageBadTestimonyDashboard(cp, { llm, db } as any);
  return { dash: out.bad_testimony_dashboard!, calls };
}

test('P168-1 OFF: nothing is asked, nothing is stored; the build is among the working ones', () =>
  withSwitches(false, async () => {
    assert.equal(keptLinesTogetherEnabled(), false);
    assert.equal((WORKING_BUILDS as readonly string[]).includes('KEPT_LINES_TOGETHER_ENABLED'), true);
    const { dash, calls } = await run({ kept: side => yes(side) });
    assert.ok(calls.every(c => !/KEPT_LINES/.test(c.stage)));
    assert.equal(dash.phase2_entered_conceded!.length, 0);
    for (const s of Object.values(dash.order7_keystone!)) assert.equal('kept_lines' in s! || 'added_lines' in s!, false);
  }));

test('P168-2 the words are Draft 3 with the two agreed sentences', () => {
  const b1 = ' Write the fact about the person named in `person`: what that person is, or is of.';
  const affirmed = ' Where the answer is NO because the side affirms the fact in its last round: `affirmed`, that sentence of the side, copied with its round tag; otherwise NONE.';
  assert.ok(KEPT_LINES_RULE.includes(`\`fact\`, that fact in one sentence.${b1}`) && KEPT_LINES_RULE.endsWith(affirmed));
  assert.equal(crypto.createHash('md5').update(KEPT_LINES_RULE.replace(b1, '').replace(affirmed, '')).digest('hex'), 'c12d963307ed11b0ffeac7367c86e015');
});

test('P168-3 both sides alike, whole stage: the keystone is entered conceded by the kept line, with the fact and both readings', () =>
  withSwitches(true, async () => {
    const { dash, calls } = await run({ kept: side => yes(side) });
    assert.equal(calls.filter(c => c.stage.startsWith('KEPT_LINES_')).length, 4);
    assert.equal(calls.filter(c => c.stage.startsWith('ORDER7_SORT_KEPT_LINES_')).length, 2);
    const req = calls.find(c => c.stage === 'KEPT_LINES_DEFENDER_TERRA_C').messages;
    assert.deepEqual(req.map((m: any) => m.role), ['system', 'user', 'assistant', 'user', 'user']);
    assert.ok(req.at(-2).content.includes(`Romans 1:3 "${KJV['Romans 1:3']}"`) && req.at(-1).content.startsWith('ITS KEYSTONE:\n[CR1] '));
    assert.ok(calls.find(c => c.stage === 'ORDER7_SORT_KEPT_LINES_TERRA_C').messages.at(-1).content.includes(`ROWS LAID: Romans 1:3 "${KJV['Romans 1:3']}"`));
    assert.deepEqual(dash.phase2_entered_conceded!.map(e => [e.side, e.id, e.source]).sort(), [
      ['CHALLENGER', entry('CHALLENGER').keystone_id, 'KEYSTONE_SELF_CONCEDE'],
      ['DEFENDER', entry('DEFENDER').keystone_id, 'KEYSTONE_SELF_CONCEDE'],
    ]);
    const page = formatDashboardPartABlock(dash, 'judge');
    const nums = new Set<number>();
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      const s = dash.order7_keystone![side]!;
      assert.deepEqual(s.joined_lines.map(j => j.facts), [[FACT[side]]]);
      assert.ok(s.joined_lines[0].line.includes(KEPT[side].words));
      assert.ok(page.includes(`takes for granted: "${FACT[side]}"`));
      for (const l of s.added_lines || []) nums.add(l.num);
    }
    const max = Math.max(...dash.keystone_grants_entries!.flatMap(k => [k.keystone_num, ...k.grants.map(g => g.num), ...k.later_restated_keystone_lines.map(r => r.num)]));
    assert.ok(nums.size === 2 && [...nums].every(n => n > max), 'the added lines have numbers of their own');
  }));

test('P168-4 one reader only on the live question, another sort, a lost reader: nothing is entered, and the live question still stands', () =>
  withSwitches(true, async () => {
    for (const a of [
      { kept: (s: BadTestimonySide) => yes(s), grants: (l: string) => (l === 'C' ? 'YES' : 'NO') },
      { kept: (s: BadTestimonySide) => yes(s), sort: 'STATED' },
      { kept: (s: BadTestimonySide, l: string) => (l === 'C' ? yes(s) : no()) },
      { kept: (s: BadTestimonySide, l: string) => (l === 'C' ? yes(s) : null) },
    ]) {
      const { dash, calls } = await run(a);
      assert.equal(dash.phase2_entered_conceded!.length, 0);
      assert.equal(calls.filter(c => /^ORDER7_KEYSTONE_(?:DEFENDER|CHALLENGER)_TERRA_[CD]$/.test(c.stage)).length, 4);
    }
  }));

test('P168-5 a reply that lacks a part is asked once more in the same conversation', () =>
  withSwitches(true, async () => {
    const { dash, calls } = await run({ kept: (s, l, stage) => (l === 'C' && !stage.endsWith('_MISSING') ? yes(s, { fact: '' }) : yes(s)) });
    const again = calls.filter(c => c.stage.endsWith('_MISSING'));
    assert.equal(again.length, 2);
    assert.deepEqual(again[0].messages.slice(-2).map((m: any) => m.role), ['assistant', 'user']);
    assert.ok(again[0].messages.at(-1).content.startsWith('MISSING FROM YOUR ANSWER: fact. '));
    assert.equal(dash.phase2_entered_conceded!.length, 2);
  }));

test('P168-6 what code refuses, both sides alike', () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    assert.equal(read(side, yes(side), yes(side, { fact: `${PERSON[side]} came of David.` })).status, 'NEED', 'two facts, one person');
    assert.equal(read(side, yes(side), yes(side, { person: 'Heli' })).status, 'NOT_AGREED');
    assert.equal(read(side, yes(side), yes(side, { of: 'Aaron' })).status, 'NOT_AGREED');
    for (const f of [`${PERSON[side]} is not of David.`, `${PERSON[side]} is without a father of David.`]) assert.equal(read(side, yes(side), yes(side, { fact: f })).status, 'NOT_AGREED');
    const elsewhere = { statements: [{ ...KEPT[side], round: side === 'DEFENDER' ? 'CR3' : 'DR3' }, KEYSTONE[side]] };
    assert.equal(read(side, yes(side, elsewhere), yes(side, elsewhere)).status, 'NOT_AGREED', 'not in the round named');
    const twice = { statements: [KEPT[side], KEPT[side]] };
    assert.equal(read(side, yes(side, twice), yes(side, twice)).status, 'NOT_AGREED', 'the keystone is not touched');
    assert.equal(read(side, yes(side), no()).status, 'NOT_AGREED');
    assert.equal(read(side, no(), no()).status, 'NO_NEED');
  }
  assert.deepEqual(missingFromKeptLines(parseKeptLinesReply(no({ statements: [{ round: 'NONE', words: 'NONE' }] }))), []);
});

test('P168-7 a sentence affirmed in the last round goes onto the live question; the keystone and a declared link do not', () =>
  withSwitches(true, async () => {
    const { dash, calls } = await run({ kept: s => (s === 'DEFENDER' ? no({ affirmed: AFFIRMED }) : no()) });
    const added = dash.order7_keystone!.DEFENDER!.added_lines!;
    assert.deepEqual(added.map(l => [l.round, l.quote]), [['CR4', AFFIRMED.words]]);
    assert.ok(calls.find(c => c.stage === 'ORDER7_KEYSTONE_DEFENDER_TERRA_C').messages.at(-1).content.includes(`${added[0].num}. [CR4] "${AFFIRMED.words}"`));
    assert.equal(dash.order7_keystone!.CHALLENGER!.added_lines, undefined);
    const affirm = (side: BadTestimonySide, q: { round: string; words: string }) => read(side, no({ affirmed: q }), no()).affirmed;
    assert.deepEqual(affirm('DEFENDER', KEYSTONE.DEFENDER), []);
    assert.deepEqual(affirm('CHALLENGER', KEYSTONE.CHALLENGER), []);
    assert.deepEqual(affirm('DEFENDER', { round: 'CR3', words: 'I withdraw that Mary is of David.' }), [], 'not its last round');
    assert.equal(isDeclaredLink('Mary is the mother of the child.', claims('DEFENDER')), true);
    assert.equal(isDeclaredLink('Joseph is of the house of David.', ['C1: Joseph is of the house of David. [L1] Romans 1:3']), true);
    assert.equal(isDeclaredLink(AFFIRMED.words, claims('DEFENDER')), false);
  }));

test('P168-8 the contrary of the keystone or of a declared link is neither, on either side', () => {
  const keystone = (line: string) => ({ keystone_line: line, later_restated_keystone_lines: [] });
  const denies = keystone('Christ had no biological father: Joseph did not beget him, and no man begat him.');
  const affirms = keystone('Yes, Christ had a biological father, Joseph, who begat him.');
  for (const [ke, own, contrary] of [
    [denies, 'No man begat him.', ['Joseph is the father of Christ.', 'Joseph begat Christ.']],
    [affirms, 'Christ had a biological father.', ['Christ had no biological father.', 'Joseph never begat Christ.']],
  ] as const) {
    assert.equal(saysTheKeystone(own, ke), true, own);
    for (const c of contrary) assert.equal(saysTheKeystone(c, ke), false, c);
  }
  for (const [claim, contrary] of [
    ['Joseph did not beget the child.', 'Joseph did beget the child.'],
    ['Joseph knew Mary within the espousal.', 'Joseph never knew Mary within the espousal.'],
  ]) {
    assert.equal(isDeclaredLink(claim, [claim]), true);
    assert.equal(isDeclaredLink(contrary, [claim]), false, contrary);
  }
});

test('P168-9 a sentence that only shares the words of a declared link is asked; a link said again is not', () => {
  const asked: Array<[string, string]> = [
    ["Mary, the mother of Christ, is of David's seed.", 'Mary is the mother of Christ.'],
    ["Mary is of David's seed.", "Christ was made of a woman, Mary, and is of David's seed according to the flesh."],
    ["Mary is of David's seed.", "Christ, born of Mary, is of David's seed."],
    ["Joseph, the husband of Mary, is of David's seed.", 'Joseph is the husband of Mary.'],
    ["Joseph is of David's seed.", "Christ was reckoned the son of Joseph, and is of David's seed according to the flesh."],
    ['Joseph begat Christ, though Mary knew no man.', 'Mary knew no man.'],
  ];
  for (const [sentence, claim] of asked) assert.equal(isDeclaredLink(sentence, [claim]), false, `${sentence} | ${claim}`);
  for (const [sentence, claim] of [
    ["Mary is of David's seed.", "Mary is of David's seed. [L1] Romans 1:3"],
    ['**D1** stands: Joseph did not beget the child.', 'Joseph did not beget the child.'],
    ['Joseph is the husband of Mary.', 'LINK 1: Joseph is the husband of Mary, and the rows name him so.'],
  ]) assert.equal(isDeclaredLink(sentence, [claim]), true, `${sentence} | ${claim}`);
  for (const [side, sentence, claim] of [
    ['DEFENDER', 'Mary is a daughter of the house of David.', 'Christ is a son of Mary, a daughter of Adam, and is of the house of David.'],
    ['CHALLENGER', 'Mary said that she knew not a man, and I keep her word whole.', 'Mary said that she knew not a man.'],
  ] as const) {
    const q = { round: side === 'DEFENDER' ? 'CR4' : 'DR4', words: sentence };
    const affirmed = (linkClaims: string[]) =>
      readKeptLines({ side, keystone: entry(side), linkClaims, rounds: ROUNDS, replies: [parseKeptLinesReply(no({ affirmed: q })), parseKeptLinesReply(no())], isRow: () => false }).affirmed.length;
    assert.equal(affirmed([]), 1);
    assert.equal(affirmed([claim]), side === 'DEFENDER' ? 1 : 0);
  }
});

test('P168-KS the keystone said again with a lead-in is not added; a contrary or a sentence with a new name is asked, on either side', () => {
  const ke = (line: string) => ({ keystone_line: line, later_restated_keystone_lines: [] });
  const yes_ = ke('6. D6: Yes. Christ had a biological father, Joseph (Acts 2:30; D1 through D5).');
  const no_ = ke('6. C6: No. Christ had no biological father, for no man begat him (Luke 1:35).');
  for (const [k, again, asked] of [
    [yes_, 'My conclusion, drawn from these rows, is that Christ had a biological father, Joseph.', [
      'My conclusion is not that Christ had a biological father, Joseph.',
      'Christ had a biological father, Joseph, and Mary is of David\'s seed.',
      'Her descent from David is my marked inference from these rows.',
    ]],
    [no_, 'My conclusion, drawn from these rows, is that Christ had no biological father, for no man begat him.', [
      'My conclusion, drawn from these rows, is that Christ had a biological father.',
      'Christ had no biological father, for no man begat him, and Mary is of David\'s seed.',
      'Her descent from David is my marked inference from these rows.',
    ]],
  ] as const) {
    assert.equal(holdsAKeystoneSentence(again, k), true, again);
    for (const a of asked) assert.equal(holdsAKeystoneSentence(a, k), false, a);
  }
});
