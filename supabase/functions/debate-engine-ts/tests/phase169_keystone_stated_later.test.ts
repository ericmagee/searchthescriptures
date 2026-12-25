/**
 * "ITS KEYSTONE STATED LATER" (Wall 18789, limit): a line stands there only if it says the side's own keystone again or
 * keeps it by name. The false lines below are from stored debates; each is tried on both sides. A line that leaves the
 * heading is still asked by the live question (Wall 18802 C), except the other side's step.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKeystoneVsGrantsEntries, formatDashboardPartABlock, READER_POSTURE_ACCEPT_LINE, type BadTestimonyKeystoneGrantsEntry } from '../core/bad_testimony_dashboard.ts';
import { stageBadTestimonyDashboard } from '../orchestrator/stages_dashboard.ts';

const YES = 'Yes, Christ had a biological father, Joseph, of whose seed he was made according to the flesh as the seed of David';
const NO = 'No, Christ had no biological father: no man begat him';
const chain = (p: string, claim: string) => `## DECLARED CHAIN\n1. ${p}1: Joseph is of the house of David. [L1] Luke 1:27\n6. ${p}6: ${claim}. [L1] Romans 1:3`;

function later(side: 'DEFENDER' | 'CHALLENGER', claim: string, line: string): BadTestimonyKeystoneGrantsEntry {
  const [own, other] = side === 'DEFENDER' ? ['CR', 'DR'] : ['DR', 'CR'];
  const [p, o] = side === 'DEFENDER' ? ['D', 'C'] : ['C', 'D'];
  const rounds = { [`${own}1`]: chain(p, claim), [`${other}1`]: chain(o, claim === YES ? NO : YES), [`${own}4`]: line.replaceAll('OWN', p).replaceAll('OTHER', o) };
  const e = buildKeystoneVsGrantsEntries(rounds).find(x => x.side === side)!;
  assert.match(e.keystone_line, new RegExp(`${p}6: `));
  return e;
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P169-1 ${side}: a line that does not say the keystone is not listed as the keystone`, () => {
    for (const [claim, line] of [
      [YES, 'STEP: David\'s seed reaches the child\'s flesh through Mary -- ASSUMES: Mary is of David\'s seed -- ROWS GIVE: Luke 1:27 "a man whose name was Joseph, of the house of David"; Romans 1:3 "made of the seed of David according to the flesh"'],
      [YES, 'The rows are laid whole: Luke 1:27 "a man whose name was Joseph, of the house of David"; Romans 1:3 "made of the seed of David according to the flesh".'],
      [NO, '[L4] The oath is kept: the child is of David\'s seed and is given David\'s throne. The oath concerns David\'s body, and OWN6 leaves it whole.'],
      [YES, 'None of them supplies a stated carrier for the exclusion OTHER6 declares. The keystone\'s kept sentence still reads "Christ had no biological father".'],
      [YES, '[L4] The stated family of David beside Mary is Joseph\'s. The kept keystone cannot agree with these two rows.'],
    ]) {
      const e = later(side, claim, line);
      assert.deepEqual(e.later_restated_keystone_lines, [], line);
      assert.equal((e.asked_off_page || []).length, line.startsWith('STEP: ') ? 0 : 1, line);
    }
  });

  test(`P169-2 ${side}: a line that says the keystone again, or keeps it by name, is listed`, () => {
    for (const [claim, line] of [
      [YES, `**[L4]** ${YES}. The seed rows require seed out of a man's body.`],
      [NO, 'The rows give one source. **OWN6: No man begat him. Christ had no biological father.**'],
      [NO, '- **OWN2, OWN3, OWN6: KEPT.**'],
      [NO, '**OWN6.** Kept as declared, with its rows.'],
      [NO, '**Status of the chain.** OWN1, OWN2 and OWN6 are defended as stated. OWN4 stands as narrowed.'],
      [NO, 'OWN1 to OWN6 are kept as declared. I narrow none.'],
      [YES, 'My keystone stands on the rows laid.'],
    ]) {
      const e = later(side, claim, line);
      assert.equal(e.later_restated_keystone_lines.length, 1, line);
      assert.equal('asked_off_page' in e, false);
    }
  });
}

const KJV: Record<string, string> = {
  'Luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
};
const LAYERS = {
  l1: 'Luke 1:34 "seeing I know not a man?"', l2: 'NOT LAID', l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
  links: { l1: 'the row the one line rests on', l3: 'the row the other line rests on' }, l4: 'The two are held together only by the fact.',
};
const OATH = (id: string) => `[L4] The oath is kept: the child is of David's seed and is given David's throne. The oath concerns David's body, and ${id} leaves it whole.`;
const STEP = 'STEP: the seed reaches the child -- ASSUMES: a thing not shown -- ROWS GIVE: Romans 1:3 "made of the seed of David according to the flesh"';

async function live(grants: 'YES' | 'NO', own: 'YES' | 'NO' = 'NO', lineOf: (id: string) => string = OATH) {
  const rounds: Record<string, string> = {
    CR1: '## DECLARED CHAIN\n1. D1: Mary is the mother of the child. [L1] Luke 1:34\n6. D6: Christ had no biological father: no man begat him. [L1] Luke 1:34',
    DR1: '## DECLARED CHAIN\n1. C1: Joseph is of the house of David. [L1] Romans 1:3\n6. C6: Yes, Christ had a biological father, Joseph of the house of David. [L1] Romans 1:3',
    CR2: 'I answer.', DR2: 'I answer.', CR3: 'I answer.', DR3: 'I answer.',
    CR4: `${lineOf('D6')}\n\n${STEP}\n\nNo man begat him, and that is my answer.`,
    DR4: `${lineOf('C6')}\n\n${STEP}\n\nYes, Christ had a biological father.`,
  };
  const asked: Record<string, string> = {};
  const isLine = (q: string) => q === lineOf('D6') || q === lineOf('C6');
  const llm = {
    call: async (req: any) => {
      const last = req.messages.at(-1).content as string;
      let text = '';
      if (req.stage.startsWith('ACCEPT_')) text = READER_POSTURE_ACCEPT_LINE;
      else if (req.stage.startsWith('ORDER7_SORT')) text = JSON.stringify({ items: [...last.matchAll(/^FACT (\d+)\./gm)].map(m => ({ num: Number(m[1]), sort: 'LINE', person: 'Mary', layers: LAYERS })) });
      else {
        asked[req.stage] = last;
        text = JSON.stringify({ items: [...last.matchAll(/^(\d+)\. \[((?:CR|DR)[1-4])\] "(.*)"$/gm)].map(m => ({ num: Number(m[1]), answer: isLine(m[3]) ? own : 'NO', grants: isLine(m[3]) ? grants : 'NO', fact: isLine(m[3]) && grants === 'YES' ? 1 : null, line: `[${m[2]}] "${m[3]}"`, layers: LAYERS })) });
      }
      return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0.001, latency_ms: 1 };
    },
  };
  const cp: any = {
    schema_version: 'x', run_token: 'ODV1-p169', stage_cursor: 'BAD_TESTIMONY_DASHBOARD', completed_stages: [],
    request: {
      topic: 'Did Christ have a biological father?', defender: { engine: 'sol', profile: 'plain' }, challenger: { engine: 'oracle', profile: 'oracle' },
      bad_testimony_dashboard: { enabled: true, partAEnabled: true, partBEnabled: false, readingsEnabled: false, acknowledgmentEnabled: true, concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true, order7LayersEnforcementEnabled: true },
    },
    flags: {}, model_catalog: [], seats: { defender: {}, challenger: {}, judges: [] }, rounds, round_records: [], verse_sheets: { all: [] },
    assume_check: { skipped: false, advisory_only: true, press_checks: [], both_not_stated: ['DEFENDER', 'CHALLENGER'].map(side => ({ side, premise_num: 1, fact: 'Mary is of the seed of David', reason: '[L1] Romans 1:3' })) },
    canonical_checklist: null, panel_judgments: [], call_costs: [], enforcer_log: [], done: false,
  };
  const db = { readVersesByRefs: async (refs: any[]) => refs.filter(r => KJV[`${r.book} ${r.chapter}:${r.verse}`]).map(r => ({ ...r, text: KJV[`${r.book} ${r.chapter}:${r.verse}`] })) };
  const dash = (await stageBadTestimonyDashboard(cp, { llm, db } as any)).bad_testimony_dashboard!;
  return { dash, asked, page: formatDashboardPartABlock(dash, 'judge') };
}

test('P169-3 whole stage, each side: the oath line is off the page and on the live question; the step is on neither', async () => {
  const { dash, asked, page } = await live('NO');
  for (const [side, id] of [['DEFENDER', 'D6'], ['CHALLENGER', 'C6']]) {
    const ke = dash.keystone_grants_entries!.find(k => k.side === side)!;
    for (const letter of ['C', 'D']) {
      const q = asked[`ORDER7_KEYSTONE_${side}_TERRA_${letter}`];
      assert.ok(q.includes(`${ke.asked_off_page![0].num}. [${side === 'DEFENDER' ? 'CR4' : 'DR4'}] "${OATH(id)}"`), side);
      assert.ok(!/^\d+\. \[[CD]R4\] "STEP: /m.test(q));
    }
    assert.ok(!page.includes(OATH(id)));
  }
  assert.ok(!page.includes('STEP: '));
  const nums = dash.keystone_grants_entries!.flatMap(k => k.asked_off_page!.map(l => l.num));
  const last = Math.max(...dash.keystone_grants_entries!.flatMap(k => [k.keystone_num, ...k.later_restated_keystone_lines.map(l => l.num)]));
  assert.deepEqual(nums, [last + 1, last + 2]);
});

test('P169-4 whole stage, each side: where both readers say that the oath line grants, the keystone is entered conceded and the line is printed', async () => {
  const { dash, page } = await live('YES');
  assert.deepEqual(dash.phase2_entered_conceded!.map(e => [e.side, e.source]).sort(), [['CHALLENGER', 'KEYSTONE_SELF_CONCEDE'], ['DEFENDER', 'KEYSTONE_SELF_CONCEDE']]);
  for (const [side, id] of [['DEFENDER', 'D6'], ['CHALLENGER', 'C6']] as const) {
    assert.deepEqual(dash.order7_keystone![side]!.joined_lines.map(j => j.line), [OATH(id)]);
    assert.ok(page.includes(OATH(id)));
  }
});

// Wall 18804 C and 18806 A: a YES to the first question, "speaks against its own keystone in its own words".
const READS = (id: string) => `None of them supplies a stated carrier for the link declared. The keystone's kept sentence still reads "${id === 'C6' ? 'Christ had no biological father' : 'Christ had a biological father'}".`;
const GIVES_UP = (id: string) => `${OATH(id)} I withdraw ${id}.`;
async function withOwnWords<T>(fn: () => Promise<T>): Promise<T> {
  const was = process.env.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED;
  process.env.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED = '1';
  try { return await fn(); } finally {
    if (was === undefined) delete process.env.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED;
    else process.env.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED = was;
  }
}

test('P169-5 whole stage, each side: a YES to the first question on a line off the page enters nothing where the line gives nothing up', async () => {
  for (const lineOf of [READS, OATH]) {
    const { dash, asked } = await withOwnWords(() => live('NO', 'YES', lineOf));
    assert.deepEqual(dash.phase2_entered_conceded || [], []);
    for (const [side, id] of [['DEFENDER', 'D6'], ['CHALLENGER', 'C6']] as const) {
      const ke = dash.keystone_grants_entries!.find(k => k.side === side)!;
      assert.deepEqual(ke.asked_off_page!.map(l => l.quote), [lineOf(id)]);
      assert.ok(asked[`ORDER7_KEYSTONE_${side}_TERRA_C`].includes(lineOf(id)));
      assert.deepEqual(dash.order7_keystone![side]!.joined_lines, []);
    }
  }
});

test('P169-6 whole stage, each side: the same line still enters by the other road, a grant with its fact', async () => {
  const { dash } = await withOwnWords(() => live('YES', 'YES', READS));
  assert.deepEqual(dash.phase2_entered_conceded!.map(e => e.side).sort(), ['CHALLENGER', 'DEFENDER']);
  // And by the first question, where the line gives the keystone up in the side's own first person.
  const up = (await withOwnWords(() => live('NO', 'YES', GIVES_UP))).dash;
  assert.deepEqual(up.phase2_entered_conceded!.map(e => e.side).sort(), ['CHALLENGER', 'DEFENDER']);
});
