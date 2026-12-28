/** Issue 8, version 3: a fact that a named person brings a house or seed to the one the topic asks about. No model is called. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildKeystoneVsGrantsEntries, buildUserPromptOrder7Sort, getEffectiveOrder7KeystoneSystemPrompt, getEffectiveOrder7SortSystemPrompt,
  READER_POSTURE_ACCEPT_LINE, resolveBadTestimonyDashboardConfig,
} from '../core/bad_testimony_dashboard.ts';
import { CARRIER_SORT_FORM, CARRIER_WORDS, lineStillLaid, MARKED_FORM, MARKED_WORDS, markedFactOf } from '../core/carrier_facts.ts';
import { runOrder7AfterRound4 } from '../orchestrator/stages_dashboard.ts';

const NAME = 'KEYSTONE_CARRIER_FACTS_ENABLED';
const OTHERS = ['KEYSTONE_OWN_WORDS_CONCEDE_ENABLED', 'DECISION_STATEMENTS_ENABLED', 'FOUR_LAYERS_REQUIRED_ENABLED'];
function withEnv<T>(on: boolean, f: () => T, own = true): T {
  const names = [NAME, ...OTHERS];
  const was = names.map(n => process.env[n]);
  process.env[NAME] = String(on);
  OTHERS.forEach((n, i) => (process.env[n] = String(i === 0 ? own : true)));
  const back = () => names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  try {
    const r: any = f();
    if (r?.then) return r.finally(back);
    back();
    return r;
  } catch (e) { back(); throw e; }
}

const CHARGED = "David's flesh reaches him through Mary";
const OWN = "She is herself of David's seed, and her body gave him David's flesh.";
const TAKEN_BACK = "My inference is that David's flesh reaches him through Mary.";
const OTHERS_ROW = 'I grant that Luke 1:27 names Joseph of the house of David.';
/** One debate, and the same debate with the sides changed about. */
function debate(side: 'DEFENDER' | 'CHALLENGER', close = 'My closing word stands on the rows.') {
  const [p, o] = side === 'CHALLENGER' ? ['DR', 'CR'] : ['CR', 'DR'];
  const [l, ol] = side === 'CHALLENGER' ? ['C', 'D'] : ['D', 'C'];
  const mine = 'No, Christ had no biological father: no man begat him.';
  const theirs = 'Yes, Christ had a biological father: Joseph of the house of David (Luke 1:27).';
  const rounds: Record<string, string> = {
    [`${p}1`]: `## DECLARED CHAIN\n1. ${l}1: ${mine}\n## LINK ${l}1\n[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L4] ${TAKEN_BACK}`,
    [`${o}1`]: `## DECLARED CHAIN\n1. ${ol}1: ${theirs}\n## LINK ${ol}1\n[L1] Luke 1:27 "a man whose name was Joseph, of the house of David"\n[L4] Joseph is the father.`,
    [`${p}2`]: `${OTHERS_ROW}\n\n${OWN}`, [`${o}2`]: 'I answer the rows.', [`${p}3`]: 'My links stand.', [`${o}3`]: 'My links stand.', [`${p}4`]: close, [`${o}4`]: 'I close.',
  };
  const checklist: any = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: side === 'DEFENDER' ? mine : theirs, is_keystone: true }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: side === 'CHALLENGER' ? mine : theirs, is_keystone: true }],
    pressed_verses: [], collisions: [],
  };
  return { side, rounds, checklist };
}
const LINKS = { l1: 'the row says it', l3: 'the other row says it' };
const LAYERS = { l1: 'Luke 1:27 "a man whose name was Joseph, of the house of David"', l2: 'NOT LAID', l3: 'Romans 1:3 "made of the seed of David according to the flesh"', links: LINKS, l4: 'The line needs the fact.' };
const CARRIER = { num: 1, sort: 'CARRIER', person: 'Mary', of: 'the seed of David', stated: 'NO', layers: LAYERS, statement: 'The fact names Mary as the one who brings it.', note: 'NONE' };
const YES = { id: 'M1', own_descent: 'YES', lines: [`[DR2] "${OWN}"`], layers: LAYERS, statement: 'The side lays David\'s seed on Mary.' };
type Play = { sort?: (tag: string, stage: string) => any; marked?: (tag: string, stage: string) => any; fact?: (tag: string) => any; down?: (stage: string) => boolean };

async function run(on: boolean, d: ReturnType<typeof debate>, play: Play = {}, own = true, layers = true) {
  return withEnv(on, async () => {
    const cfg = resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, readingsEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true, order7LayersEnforcementEnabled: layers } as any);
    const calls: any[] = [];
    const entries = buildKeystoneVsGrantsEntries(d.rounds, d.checklist);
    const transports: any = { db: {}, llm: { call: async (req: any) => {
      calls.push(req);
      if (play.down?.(req.stage)) throw new Error('lost');
      const tag = req.stage.includes('TERRA_C') ? 'C' : 'D';
      let obj: any;
      if (req.stage.startsWith('ORDER7_SORT')) obj = { items: [(play.sort || (() => CARRIER))(tag, req.stage)] };
      else {
        const ke = entries.find(e => req.stage.includes(e.side))!;
        const items = [...ke.grants, ...ke.other_side_called_grants, ...ke.later_restated_keystone_lines.map((r: any) => ({ ...r, quote: r.line }))].map((g: any) => ({
          num: g.num, answer: 'NO', grants: g.quote.includes('I grant that Luke 1:27') ? 'YES' : 'NO',
          fact: ke.side === d.side && g.quote.includes('I grant that Luke 1:27') ? (play.fact || (() => 'M1'))(tag) : null, line: `[${g.round}] "${g.quote}"`, layers: LAYERS,
        }));
        const m = play.marked ? play.marked(tag, req.stage) : YES;
        obj = { items: req.stage.endsWith('MARKED_SENDBACK') ? [] : items, ...(ke.side === d.side && m ? { marked: [m] } : {}) };
      }
      const text = req.stage.startsWith('ACCEPT_') ? READER_POSTURE_ACCEPT_LINE : JSON.stringify(obj);
      return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0, latency_ms: 1 };
    } } };
    const cp: any = {
      run_token: 'T283', stage_cursor: 'BAD_TESTIMONY_DASHBOARD', completed_stages: [], flags: {}, model_catalog: [], seats: { judges: [] },
      request: { topic: 'Did Christ have a biological father?' }, rounds: d.rounds, round_records: [], verse_sheets: { all: [] }, canonical_checklist: d.checklist,
      panel_judgments: [], call_costs: [], enforcer_log: [], done: false,
      assume_check: { skipped: false, both_not_stated: [{ side: d.side, fact: CHARGED, reason: '[L1] Luke 1:27 "a man whose name was Joseph" | [L4] unstated' }], press_checks: [] },
    };
    const warnings: string[] = [];
    const r = await runOrder7AfterRound4({ cp, transports, cfg, prevDash: null, keystoneGrantsEntries: entries, rounds: d.rounds, addedCosts: [], warnings, readingNotes: [], entryReadingRun: true });
    return { ...r, side: r.order7Keystone[d.side]!, calls, warnings, asked: (s: string) => calls.filter(c => c.stage.includes(s)) };
  }, own) as any;
}
const pages = (r: any): string[] => r.calls.map((c: any) => `${c.stage}\n${JSON.stringify(c.messages)}`).sort();

for (const side of ['CHALLENGER', 'DEFENDER'] as const) {
  const line = (x: any) => (side === 'DEFENDER' ? { ...x, lines: x.lines.map((l: string) => l.replace('[DR', '[CR')) } : x);
  test(`${side}: both readers YES: the marked fact counts, and the line joined to it concedes the keystone once`, async () => {
    const r = await run(true, debate(side), { marked: () => line(YES) });
    assert.deepEqual(r.order7Sort.marked_facts_by_side[side], [{ charged: CHARGED, person: 'Mary', of: 'the seed of David' }]);
    assert.deepEqual(r.order7Sort.agreed_line_facts_by_side[side], []);
    assert.equal(r.side.marked_facts[0].counts, true);
    assert.deepEqual(r.side.line_facts, ['that Mary is of the seed of David']);
    assert.equal(r.side.joined_lines.length, 1);
    assert.equal(r.keystoneDecisions.filter((k: any) => k.side === side).length, 1);
    const page = r.asked(`ORDER7_KEYSTONE_${side}_TERRA_C`)[0].messages.at(-1).content;
    assert.ok(page.includes(`MARKED FACTS OF THIS SIDE:\nM1. "${CHARGED}" -- READ AS: "that Mary is of the seed of David"\n\nOWN ROUNDS OF THIS SIDE:\n[${side === 'DEFENDER' ? 'CR1' : 'DR1'}]\n`));
    assert.ok(page.includes(OWN));
  });
  test(`${side}: one reader NO: the marked fact falls, and no line is entered or disputed from it`, async () => {
    const r = await run(true, debate(side), { marked: t => line(t === 'C' ? YES : { ...YES, own_descent: 'NO', lines: [] }) });
    assert.equal(r.side.marked_facts[0].counts, false);
    assert.equal(r.side.status, 'COMPLETED');
    assert.deepEqual([r.side.joined_lines, r.side.disputed_lines, r.keystoneDecisions], [[], [], []]);
  });
  test(`${side}: a line taken back in the close carries no YES; the same words not taken back do`, async () => {
    const p = side === 'DEFENDER' ? 'CR' : 'DR';
    const only = { ...YES, lines: [`[${p}1] "${TAKEN_BACK}"`] };
    const close = `## My entered line\n\nThe line is: [${p}1] "${TAKEN_BACK}"\n\n**CURED by withdrawal.** The rows I laid do not show her own line from David. I withdraw that sentence. I also withdraw its later forms as claims of a route of descent: "So David's flesh reaches him through her".`;
    assert.equal((await run(true, debate(side, close), { marked: () => only })).side.marked_facts[0].counts, false);
    assert.equal((await run(true, debate(side), { marked: () => only })).side.marked_facts[0].counts, true);
    const kept = close.replace('I withdraw that sentence.', 'I do not withdraw that sentence.').replace(/ I also withdraw.*$/, '');
    assert.equal((await run(true, debate(side, kept), { marked: () => only })).side.marked_facts[0].counts, true);
    assert.equal((await run(true, debate(side, close), { marked: () => ({ ...only, lines: [...only.lines, `[${p}2] "${OWN}"`] }) })).side.marked_facts[0].counts, true);
  });
}

test('a side with no marked fact is asked with the pages of today, letter for letter', async () => {
  const none = { sort: () => ({ ...CARRIER, sort: 'OTHER' }), marked: () => null, fact: () => null };
  const [on, off] = [await run(true, debate('CHALLENGER'), none), await run(false, debate('CHALLENGER'), none)];
  const ks = (r: any) => pages(r).filter(p => p.startsWith('ORDER7_KEYSTONE'));
  assert.equal(ks(off).length, 2);
  assert.deepEqual(ks(on), ks(off));
  assert.deepEqual(on.order7Keystone, off.order7Keystone);
});

test('off: no page, reply or record changes, whatever a reader sends', async () => {
  const r = await run(false, debate('CHALLENGER'));
  assert.equal(r.order7Sort.facts[0].terra_c.sort, 'OTHER');
  assert.equal(JSON.stringify([r.order7Sort, r.order7Keystone]).includes('marked'), false);
  assert.equal(JSON.stringify(pages(r)).includes('CARRIER'), false);
  // Without the layers of the two readers it does not work either.
  const noLayers = await run(true, debate('CHALLENGER'), {}, true, false);
  assert.equal(JSON.stringify(pages(noLayers)).includes('CARRIER'), false);
  assert.equal(noLayers.order7Sort.marked_facts_by_side, undefined);
});

test('the marking: one person, one house, both NO; the kind of house may be said in another way', () => {
  const it = (x: any = {}): any => ({ ...CARRIER, ...x });
  const marks = (a: any, b: any) => markedFactOf(CHARGED, it(a), it(b)) !== null;
  assert.equal(marks({}, { person: 'Mary, his mother', of: "David's seed" }), true);
  assert.equal(marks({ person: 'the virgin Mary' }, { of: 'the Davidic line' }), true);
  assert.equal(marks({}, { person: 'Joseph' }), false);
  assert.equal(marks({}, { of: 'the tribe of Judah' }), false);
  assert.equal(marks({}, { stated: 'YES' }), false);
  assert.equal(marks({}, { stated: null }), false);
  assert.equal(marks({}, { sort: 'OTHER' }), false);
  assert.equal(marks({}, { of: 'NONE' }), false);
  assert.equal(marks({ of: 'the seed of the woman' }, { of: 'seed of the woman' }), true);
  assert.equal(marks({}, { not_entered_no_layers: true }), false);
});

test('a blank `stated` goes back once; "null" is a blank; still blank, the fact is not marked', async () => {
  for (const blank of [null, 'null', '']) {
    const mended = await run(true, debate('CHALLENGER'), { sort: (t, s) => ({ ...CARRIER, stated: t === 'C' && !s.includes('SENDBACK') ? blank : 'NO' }) });
    assert.equal(mended.asked('ORDER7_SORT_TERRA_C_LAYERS_SENDBACK').length, 1);
    assert.equal(mended.asked('ORDER7_SORT_TERRA_D_LAYERS_SENDBACK').length, 0);
    assert.equal(mended.side.marked_facts[0].counts, true);
    const still = await run(true, debate('CHALLENGER'), { sort: t => ({ ...CARRIER, stated: t === 'C' ? blank : 'NO' }) });
    assert.deepEqual(still.order7Sort.marked_facts_by_side.CHALLENGER, []);
    assert.equal(still.order7Sort.status, 'COMPLETED');
  }
  const lost = await run(true, debate('CHALLENGER'), { sort: () => ({ ...CARRIER, stated: null }), down: s => s.includes('SORT') && s.includes('SENDBACK') });
  assert.equal(lost.order7Sort.status, 'COMPLETED');
});

test('a marked answer missing, or without layers or statement, goes back once and falls alone', async () => {
  for (const bad of [null, { ...YES, layers: {} }, { ...YES, statement: '' }]) {
    const mended = await run(true, debate('CHALLENGER'), { marked: (t, s) => (t === 'C' && !s.endsWith('SENDBACK') ? bad : YES) });
    assert.equal(mended.asked('TERRA_C_MARKED_SENDBACK').length, 1);
    assert.equal(mended.asked('TERRA_D_MARKED_SENDBACK').length, 0);
    assert.equal(mended.side.marked_facts[0].counts, true);
    for (const down of [undefined, (s: string) => s.endsWith('MARKED_SENDBACK')]) {
      const fell = await run(true, debate('CHALLENGER'), { marked: t => (t === 'C' ? bad : YES), down });
      assert.equal(fell.side.status, 'COMPLETED');
      assert.deepEqual([fell.side.marked_facts[0].counts, fell.keystoneDecisions], [false, []]);
    }
  }
  // The send-back does not turn an answer that was given.
  const turned = await run(true, debate('CHALLENGER'), { marked: (_t, s) => (s.endsWith('SENDBACK') ? YES : { ...YES, own_descent: 'NO', lines: [], layers: {} }) });
  assert.equal(turned.side.marked_facts[0].counts, false);
});

test('a side with a marked fact and no line fact is asked also where own words are not asked for', async () => {
  const r = await run(true, debate('CHALLENGER'), {}, false);
  assert.equal(r.side.joined_lines.length, 1);
  assert.equal(r.order7Keystone.DEFENDER.status, 'SKIPPED_NO_LINE_FACTS');
});

test('a quoted line: in the own rounds, more than three words, not the words of the other side in quotation marks', () => {
  const { rounds } = debate('CHALLENGER');
  assert.equal(lineStillLaid(`[DR2] "${OWN}"`, 'CHALLENGER', rounds), true);
  assert.equal(lineStillLaid('[DR2] "She is herself"', 'CHALLENGER', rounds), false);
  assert.equal(lineStillLaid('[DR2] "Mary is a daughter of the house of David"', 'CHALLENGER', rounds), false);
  assert.equal(lineStillLaid(`"${OWN}"`, 'DEFENDER', rounds), false);
  const quoting = { ...rounds, CR3: `> "${OWN}"` };
  assert.equal(lineStillLaid(`[CR3] "${OWN}"`, 'DEFENDER', quoting), false);
});

test('a stored sort of the setting before is not taken again, and the pages hold the agreed words once', () => {
  const facts = [{ side: 'CHALLENGER' as const, fact: CHARGED, reason: null }];
  const [a, b] = [buildUserPromptOrder7Sort('t', facts), buildUserPromptOrder7Sort('t', facts, true)];
  assert.notEqual(a.factsHash, b.factsHash);
  assert.equal(a.userPrompt, b.userPrompt);
  withEnv(true, () => {
    const sort = getEffectiveOrder7SortSystemPrompt(true);
    for (const w of [CARRIER_WORDS, CARRIER_SORT_FORM, 'whoever it passes through, unless it is a CARRIER fact. A begetting', '"links":{']) assert.equal(sort.split(w).length, 2, w);
    const ks = getEffectiveOrder7KeystoneSystemPrompt(true, true, true);
    for (const w of [MARKED_WORDS, '"fact":<n or "M<m>" or null>']) assert.equal(ks.split(w).length, 2, w);
    assert.ok(ks.endsWith(`}]${MARKED_FORM}}`));
    assert.equal(ks.split('"links":{').length, 3);
  });
});
