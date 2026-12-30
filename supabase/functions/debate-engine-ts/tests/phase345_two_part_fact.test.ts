/**
 * A fact of two parts in the sort of Order 7 (Walls 21594, 21597, 21598; BUG-TS91-6): the page, the rows laid before the
 * sort, what the code takes of a split, and the stage whole, one setting per seat, both seats alike.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildUserPromptOrder7Sort,
  getEffectiveOrder7SortSystemPrompt,
  ORDER7_V2_SORT_SYSTEM_PROMPT,
  READER_POSTURE_ACCEPT_LINE,
  resolveBadTestimonyDashboardConfig,
  type BadTestimonySide,
} from '../core/bad_testimony_dashboard.ts';
import { QUOTED_ROWS_LABEL, refsQuotedBy, refsQuotedInRounds, rowsForFact, samePerson, splitRefusal, STATED_FIRST_PART, STATED_LINE_UPON_LINE, standsIn, TWO_PART_FACT_RULE, TWO_PART_FACT_SWITCH, versesWithoutMarks } from '../core/two_part_fact.ts';
import { runOrder7PostureAndSort } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

const TOPIC = 'Did Christ have a biological father?';
const SIDES: BadTestimonySide[] = ['DEFENDER', 'CHALLENGER'];
const BOTH = { [TWO_PART_FACT_SWITCH.DEFENDER]: 'true', [TWO_PART_FACT_SWITCH.CHALLENGER]: 'true' };
const NONE = { [TWO_PART_FACT_SWITCH.DEFENDER]: undefined, [TWO_PART_FACT_SWITCH.CHALLENGER]: undefined };
async function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const prev = Object.keys(vars).map(k => [k, process.env[k]] as const);
  const set = (k: string, v: string | undefined) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  for (const [k, v] of Object.entries(vars)) set(k, v);
  try { return await fn(); } finally { for (const [k, v] of prev) set(k, v); }
}

const KJV: Record<string, string> = {
  'Matthew 1:16': 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.',
  'Matthew 1:18': 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  'Luke 1:27': "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary.",
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  '1 Corinthians 7:3': 'Let the husband render unto the wife due benevolence: and likewise also the wife unto the husband.',
};
const ALL = Object.entries(KJV).map(([ref, text]) => ({ ref, text }));
const quotedBoth = { DEFENDER: ALL, CHALLENGER: ALL };

test('TP-1: with both settings off the page is as before; with one on it holds the words of 21598 B once, beside the layers form', async () => {
  await withEnv(NONE, () => assert.equal(getEffectiveOrder7SortSystemPrompt(false), ORDER7_V2_SORT_SYSTEM_PROMPT));
  for (const side of SIDES) {
    await withEnv({ ...NONE, [TWO_PART_FACT_SWITCH[side]]: 'true' }, () => {
      for (const enforced of [false, true]) {
        const p = getEffectiveOrder7SortSystemPrompt(enforced);
        assert.equal(p.split(TWO_PART_FACT_RULE).length, 2);
        assert.equal(p.split(STATED_FIRST_PART).length, 2);
        assert.ok(p.includes(`and ${STATED_LINE_UPON_LINE} ${STATED_FIRST_PART}`));
        assert.ok(!p.includes('a row laid under it says'));
        assert.ok(!p.includes('whoever it passes through'));
        assert.ok(p.includes('is OTHER where no person, named or told by a relation, carries it.'));
        assert.ok(p.includes('"person":"<the named person, or NONE>","split":"YES|NO",'));
        if (enforced) assert.ok(p.includes('"links":{'));
      }
    });
  }
});

test('TP-2: a verse is laid only from what that side quoted and the check found right, whole, once, for a person named or told by a relation', async () => {
  const items = [
    { ref: 'Luke 1:27', side: 'DEFENDER', status: 'MATCHES' },
    { ref: 'Luke 1:27', side: 'DEFENDER', status: 'MATCHES (MARGIN)' },
    { ref: 'Matthew 1:16', side: 'DEFENDER', status: 'WORDING NOT FOUND IN Matthew' },
    { ref: 'Romans 1:3', side: 'CHALLENGER', status: 'MATCHES' },
  ];
  assert.deepEqual(refsQuotedBy(items, 'DEFENDER'), ['Luke 1:27']);
  assert.deepEqual(refsQuotedBy(items, 'CHALLENGER'), ['Romans 1:3']);
  const rounds = { CR4: 'As Matthew 13:55 ("Is not his mother called Mary?") and **1 Corinthians 7:3**: "Let the husband", not Luke 2:4 alone', DR1: 'Luke 1:27 \u201cTo a virgin\u201d' };
  assert.deepEqual(refsQuotedInRounds(rounds, 'DEFENDER'), ['Matthew 13:55', '1 Corinthians 7:3']);
  assert.deepEqual(refsQuotedInRounds(rounds, 'CHALLENGER'), ['Luke 1:27']);
  const refs = (fact: string) => rowsForFact(TOPIC, fact, ALL).map(r => r.ref);
  assert.deepEqual(refs("that Mary's flesh carries David's seed"), ['Matthew 1:16', 'Matthew 1:18', 'Luke 1:27']);
  assert.deepEqual(refs('the child came of the body of Joseph'), ['Matthew 1:16', 'Matthew 1:18', 'Luke 1:27']);
  // The row that names Joseph's house speaks of no husband: it is laid because another row tells who the husband is.
  assert.ok(refs("her husband's house reaches the child").includes('Luke 1:27'));
  assert.deepEqual(refs('the words carry a covenant sense'), []);
  await withEnv(BOTH, () => {
    const facts = [{ side: 'DEFENDER' as const, fact: 'Joseph carries the line', reason: '[L1] Luke 1:27 "' + KJV['Luke 1:27'] + '" | [L4] why' }];
    const { userPrompt, orderedFacts } = buildUserPromptOrder7Sort(TOPIC, facts, quotedBoth);
    assert.ok(orderedFacts[0].rows_laid.startsWith(`[L1] Luke 1:27 "${KJV['Luke 1:27']}" | ${QUOTED_ROWS_LABEL} Matthew 1:16 "${KJV['Matthew 1:16']}"; Matthew 1:18 "`));
    assert.ok(!/DEFENDER|CHALLENGER/.test(userPrompt));
  });
  await withEnv(NONE, () => {
    const facts = [{ side: 'DEFENDER' as const, fact: 'Joseph carries the line', reason: null }];
    assert.deepEqual(buildUserPromptOrder7Sort(TOPIC, facts, quotedBoth), buildUserPromptOrder7Sort(TOPIC, facts));
  });
});

test('TP-3: the person of a split is one who carries: possessives count, and the owner of the house, the one passed by and the one of the topic are refused, both seats', async () => {
  const takes: Array<[string, string[]]> = [
    ["that Mary's flesh carries David's seed", ['Mary']],
    ['that Mary\u2019s flesh carries David\u2019s seed', ['Mary']],
    ["Mary's seed carries David's line", ['Mary']],
    ["the seed of David runs out of the loins of Mary", ['Mary']],
    ["David's seed comes out of Joseph's loins", ['Joseph']],
    ["Mary as carrier of David's seed", ['Mary']],
    ["a line from David's loins to Mary", ['Mary']],
    ["David's seed reaches Jesus through Joseph", ['Joseph']],
    ["David's flesh reaches the child through Mary", ['Mary']],
    ["his mother's flesh carries David's seed", ['Mary']],
    ["the husband's house reaches the child", ['Joseph']],
    ["a woman's seed carries David's line", []],
    ["David's flesh seed reaches the child by a second way beside Joseph", []],
    ["David's seed in the flesh reaching the child by a way beside the husband's house", []],
    ["the house of David reaches the child beside her husband Joseph", []],
  ];
  await withEnv(BOTH, () => {
    for (const side of SIDES) {
      for (const [fact, want] of takes) {
        const never = ['David', 'Jesus', 'Christ', 'Ruth'];
        for (const p of want) assert.equal(splitRefusal(TOPIC, { side, fact }, p, quotedBoth), null, `${side}: ${fact}: ${p}`);
        for (const p of want.length ? never : [...never, 'Mary', 'Joseph']) assert.ok(splitRefusal(TOPIC, { side, fact }, p, quotedBoth), `${side}: ${fact}: ${p}`);
      }
      assert.ok(splitRefusal(TOPIC, { side, fact: "his mother's flesh carries David's seed" }, 'Mary', { [side]: [{ ref: 'Romans 1:3', text: KJV['Romans 1:3'] }] }), 'no row laid names the mother');
      assert.ok(splitRefusal(TOPIC, { side, fact: "that Mary's flesh carries David's seed" }, 'Mary', { [side]: null }), 'the rows could not be read');
    }
  });
  assert.ok(samePerson({ person: 'Mary, the mother of Jesus' }, { person: 'MARY' }));
  assert.ok(samePerson({ person: "Jesus' mother Mary" }, { person: 'Mary' }));
  assert.ok(!samePerson({ person: 'Mary' }, { person: 'Joseph' }));
  assert.ok(!samePerson({ person: 'NONE' }, { person: 'NONE' }));
});

test('TP-8: a descent over several verses is laid whole where that side quoted it, by the verse before and after, never by a name', () => {
  const row = (ref: string, text: string) => ({ ref, text });
  const m2 = row('Matthew 1:2', 'Abraham begat Isaac; and Isaac begat Jacob; and Jacob begat Judas and his brethren;');
  const m12 = row('Matthew 1:12', 'And after they were brought to Babylon, Jechonias begat Salathiel; and Salathiel begat Zorobabel;');
  const m13 = row('Matthew 1:13', 'And Zorobabel begat Abiud; and Abiud begat Eliakim; and Eliakim begat Azor;');
  const m14 = row('Matthew 1:14', 'And Azor begat Sadoc; and Sadoc begat Achim; and Achim begat Eliud;');
  const m15 = row('Matthew 1:15', 'And Eliud begat Eleazar; and Eleazar begat Matthan; and Matthan begat Jacob;');
  const m16 = row('Matthew 1:16', KJV['Matthew 1:16']);
  const m18 = row('Matthew 1:18', KJV['Matthew 1:18']);
  const l24 = row('Luke 3:24', 'Which was [the son] of Matthat, which was [the son] of Levi, which was [the son] of Melchi, which was [the son] of Janna, which was [the son] of Joseph,');
  const l23 = row('Luke 3:23', 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was [the son] of Heli,');
  const l25 = row('Luke 3:25', 'Which was [the son] of Mattathias, which was [the son] of Amos,');
  const fact = 'Joseph is of the line of Jechonias';
  const refs = (rows: Array<{ ref: string; text: string }>) => rowsForFact(TOPIC, fact, rows).map(r => r.ref);
  assert.deepEqual(refs([m2, m12, m16]), ['Matthew 1:16']);
  assert.deepEqual(refs([m12, m13, m14, m15, m16, m18]), ['Matthew 1:16', 'Matthew 1:18', 'Matthew 1:15', 'Matthew 1:14', 'Matthew 1:13', 'Matthew 1:12']);
  assert.deepEqual(refs([m2, m12, m13, m14, m15, m16]).includes('Matthew 1:2'), false);
  assert.deepEqual(refs([l23, l25]), ['Luke 3:23']);
  assert.deepEqual(refs([l23, l24, l25]), ['Luke 3:23', 'Luke 3:24', 'Luke 3:25']);
});

test('TP-9: another man of the same name in a step of a descent is not laid, unless the descent itself reaches him', () => {
  const l30 = { ref: 'Luke 3:30', text: 'Which was [the son] of Simeon, which was [the son] of Juda, which was [the son] of Joseph, which was [the son] of Jonan, which was [the son] of Eliakim,' };
  const m12 = { ref: 'Matthew 1:12', text: 'And after they were brought to Babylon, Jechonias begat Salathiel; and Salathiel begat Zorobabel;' };
  const refs = (fact: string) => rowsForFact(TOPIC, fact, [...ALL, l30, m12]).map(r => r.ref);
  assert.ok(!refs('Joseph carries the seed of David').includes('Luke 3:30'));
  assert.ok(refs('Joseph carries the seed of David').includes('Luke 1:27'), 'a row that states no descent stays');
  assert.deepEqual(refs('Zorobabel carries the seed of David'), ['Matthew 1:12'], 'a person told only in the descent keeps his row');
});

type Item = { sort: string; person: string; split?: string };
/** The stage whole, on made replies; the facts are those of one side. */
async function runSort(side: BadTestimonySide, fact: string, c: Item, d: Item, over: { readFails?: boolean; quotes?: string[]; rounds?: Record<string, string> } = {}) {
  const warnings: string[] = [];
  const pages: string[] = [];
  const cp = {
    run_token: 'tp', request: { topic: TOPIC }, rounds: over.rounds ?? {},
    assume_check: { skipped: false, both_not_stated: [{ side, fact, premise_num: 1, reason: '[L1] Romans 1:3 "' + KJV['Romans 1:3'] + '" | [L4] not said' }] },
    grounding_full: { items: (over.quotes ?? Object.keys(KJV)).map(ref => ({ ref, side, status: 'MATCHES' })) },
  } as unknown as DebateCheckpoint;
  const layers = { l1: `Romans 1:3 "${KJV['Romans 1:3']}"`, l2: 'sperma G4690, seed', l3: `Luke 1:27 "${KJV['Luke 1:27']}"`, l4: 'The rows laid name the house and the person, and this is what they say.', links: { l1: 'The row names the seed of David.', l2: 'The word is seed.', l3: 'The row names the house of David.' } };
  const transports = {
    db: { readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) => {
      if (over.readFails) throw new Error('no answer');
      return refs.map(r => ({ ...r, text: KJV[`${r.book} ${r.chapter}:${r.verse}`] }));
    } },
    llm: { call: async (req: LlmCallRequest) => {
      const sort = req.stage.startsWith('ORDER7_SORT_');
      if (sort) pages.push(req.messages.map(m => m.content).join('\n'));
      const it = req.seat === 'terra-C' ? c : d;
      return { text: sort ? JSON.stringify({ items: [{ num: 1, ...it, layers, statement: 'The rows laid lead to this sort.' }] }) : READER_POSTURE_ACCEPT_LINE, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0, latency_ms: 1 };
    } },
  } as unknown as OrchestratorTransports;
  const cfg = { ...resolveBadTestimonyDashboardConfig(undefined, process.env as Record<string, string>), order7LayersEnforcementEnabled: true };
  const { order7Sort } = await runOrder7PostureAndSort({ cp, transports, cfg, addedCosts: [], warnings });
  return { sort: order7Sort, agreed: order7Sort.agreed_line_facts_by_side, warnings: warnings.join('\n'), pages };
}
const line = (person: string): Item => ({ sort: 'LINE', person, split: 'YES' });
const FACT = "that Mary's flesh carries David's seed";

for (const side of SIDES) {
  const other = SIDES.find(s => s !== side)!;
  test(`TP-4 ${side}: the fact of 12-30 is agreed as LINE in its own words, with the rows laid on the page of both readers`, () => withEnv(BOTH, async () => {
    const r = await runSort(side, FACT, line('Mary'), line('Mary'));
    assert.deepEqual(r.agreed, { [side]: [FACT], [other]: [] } as never);
    assert.equal(r.pages.length, 2);
    for (const p of r.pages) assert.ok(p.includes(KJV['Luke 1:27']) && p.includes(KJV['Matthew 1:16']) && p.includes(TWO_PART_FACT_RULE));
    assert.equal(r.sort.facts[0].terra_c?.split, true);
    assert.equal(r.warnings.includes('NO LAYERS'), false);
  }));

  test(`TP-10 ${side}: a verse laid with no quotation marks is found where its own words follow it, in the rounds of that side alone`, () => withEnv(BOTH, async () => {
    const mine = side === 'DEFENDER' ? 'CR1' : 'DR1';
    const theirs = side === 'DEFENDER' ? 'DR1' : 'CR1';
    const bare = `[L3] Luke 1:27 ${KJV['Luke 1:27']}`;
    assert.deepEqual(versesWithoutMarks({ [mine]: `footed on Luke 2:4 Luke 1:27 To a virgin espoused to a man whose` }, side).filter(v => standsIn(v.words, KJV['Luke 1:27'])).map(v => v.ref), ['Luke 1:27']);
    assert.ok(standsIn(['the', "virgin's", 'name', 'was', 'mary'], KJV['Luke 1:27']));
    const own = await runSort(side, FACT, line('Mary'), line('Mary'), { quotes: [], rounds: { [mine]: bare } });
    assert.ok(own.pages[0].includes(`${QUOTED_ROWS_LABEL} Luke 1:27 "${KJV['Luke 1:27']}"`));
    for (const rounds of [{ [theirs]: bare }, { [mine]: '[L3] Luke 1:27 names the house of David and the virgin by her name' }]) {
      const no = await runSort(side, FACT, line('Mary'), line('Mary'), { quotes: [], rounds });
      assert.ok(!no.pages[0].includes(QUOTED_ROWS_LABEL));
    }
  }));

  test(`TP-5 ${side}: nothing is agreed where the persons differ, the person is refused, the first part is STATED, or the rows cannot be read; a refusal is recorded`, () => withEnv(BOTH, async () => {
    const none = { DEFENDER: [], CHALLENGER: [] };
    const differ = await runSort(side, "David's seed reaches the child through Mary, beside no word of Joseph as carrier", line('Mary'), line('Joseph'));
    assert.deepEqual(differ.agreed, none);
    assert.match(differ.warnings, /do not name the same person/);
    const owner = await runSort(side, FACT, line('David'), line('David'));
    assert.deepEqual(owner.agreed, none);
    assert.equal(owner.sort.facts[0].terra_c?.sort, 'OTHER');
    assert.equal(owner.sort.facts[0].terra_c?.split_refused?.sort, 'LINE');
    assert.match(owner.warnings, /the split is not taken and reads OTHER/);
    const stated = await runSort(side, "David's seed reaches Jesus through Joseph", { sort: 'STATED', person: 'Joseph', split: 'YES' }, { sort: 'STATED', person: 'Joseph', split: 'YES' });
    assert.deepEqual(stated.agreed, none);
    assert.ok(stated.pages[0].includes(KJV['Luke 1:27']), 'the row that names the house of Joseph lies before the sort');
    const lost = await runSort(side, "David's seed reaches Jesus through Joseph", line('Joseph'), line('Joseph'), { readFails: true });
    assert.deepEqual(lost.agreed, none);
    assert.match(lost.warnings, /could not be laid/);
  }));

  test(`TP-6 ${side}: a fact through Joseph with no row quoted that names his house counts the same; a fact on the person's own line needs no split`, () => withEnv(BOTH, async () => {
    const joseph = "David's seed reaches Jesus through Joseph";
    const r = await runSort(side, joseph, line('Joseph'), line('Joseph'), { quotes: ['Romans 1:3', 'Matthew 1:16'] });
    assert.deepEqual(r.agreed[side], [joseph]);
    assert.ok(!r.pages[0].includes(KJV['Luke 1:27']));
    const own = await runSort(side, "Mary is of David's seed", { sort: 'LINE', person: 'Mary', split: 'NO' }, { sort: 'LINE', person: 'Mary' });
    assert.deepEqual(own.agreed[side], ["Mary is of David's seed"]);
  }));

  test(`TP-7 ${side}: with the setting of this side off a split reads OTHER for it, and with both off page and sort are as before`, async () => {
    await withEnv({ ...NONE, [TWO_PART_FACT_SWITCH[other]]: 'true' }, async () => {
      const r = await runSort(side, FACT, line('Mary'), line('Mary'));
      assert.deepEqual(r.agreed[side], []);
      assert.ok(!r.pages[0].includes(KJV['Matthew 1:16']));
    });
    await withEnv(NONE, async () => {
      const r = await runSort(side, "Mary is of David's seed", { sort: 'LINE', person: 'Mary', split: 'YES' }, { sort: 'LINE', person: 'his mother' });
      assert.deepEqual(r.agreed[side], ["Mary is of David's seed"]);
      assert.equal('split' in r.sort.facts[0].terra_c!, false);
      assert.ok(!r.pages[0].includes('A FACT OF TWO PARTS'));
    });
  });
}
