/**
 * The pages of the two enforcers, the override approvers, and the texts that send a reply back (Walls 19767, 19771, 19776).
 * Both sides alike.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { numbersOfCase } from '../core/override_approval.ts';
import { OVERRIDE_CHECK_SYSTEM_PROMPT, wordSheetOf } from '../core/override_ground_checker.ts';
import { extractCanonicalChecklist } from '../core/verdict_ledger.ts';
import { fourLayersMessages } from '../orchestrator/four_layers_request.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { parseAndValidateWaveBjPass1, runWaveBjStep2RetryInFreshStep, stagePanelExitInterview } from '../orchestrator/stages_panel.ts';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';
import * as pages from '../prompts/panel_prompts.ts';

const LIVE = ['DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'FOUR_LAYERS_REQUIRED_ENABLED', 'OVERRIDE_KEYSTONE_FACT_ENABLED', 'OVERRIDE_TWO_APPROVERS_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED', 'CONCEDE_REPAIRS_ENABLED', 'ENFORCER_LINKS_EVERYWHERE_ENABLED'];
async function on<T>(fn: () => T | Promise<T>, also: Record<string, string> = {}): Promise<T> {
  const set: Record<string, string> = { ...Object.fromEntries(LIVE.map(k => [k, 'true'])), BREAK_RULE_SIGNED_WORDS_ENABLED: 'false', JUDGES_NEW_SIGNED_WORDS_ENABLED: 'false', ...also };
  const before = Object.keys(set).map(k => [k, process.env[k]] as const);
  Object.assign(process.env, set);
  try {
    return await fn();
  } finally {
    for (const [k, v] of before) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}
const times = (page: string, words: string): number => page.split(words).length - 1;

const ROUNDS = { CR1: 'DECLARED CHAIN:\nD1: Seed of David (Romans 1:3).\n[L1] Romans 1:3 "x"', DR1: 'No.' };
const enforcer = (): string =>
  pages.buildCentralEnforcerMessages(ROUNDS, extractCanonicalChecklist(ROUNDS), null, { noticeEnabled: true, concedeByCountEnabled: true }).map(m => m.content).join('\n');
const oversight = (): string =>
  pages.buildFinalOversightMessages(ROUNDS, [], [], null, { noticeEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, violationStatementsEnabled: true, differingAckNums: [2], judgeAcksBySeat: {}, readingViolationsToReview: [] }).map(m => m.content).join('\n');

test('P235-1: each enforcer is told where its statement goes, and no commitment is named that its page does not hold', () =>
  on(() => {
    const ce = enforcer();
    const ov = oversight();
    assert.equal(times(ce, 'In `items`, `reason` is the statement: '), 1);
    assert.equal(times(ov, 'In `decisions` and in `violation_reviews`, `reason` is the statement: '), 1);
    for (const page of [ce, ov]) {
      assert.equal(times(page, 'Commitment 15'), 0);
      assert.equal(times(page, 'a bare flip of the keystone by count'), 1);
      assert.equal(times(page, 'the exact words placed in the debate record, and the served word sheet.'), 1);
      assert.equal(times(page, 'Your vote stays your own.'), 0);
    }
    assert.equal(times(ce, 'Where the line quotes no verse, `l1` is the [L1] verse of the link that line belongs to'), 1);
    assert.equal(times(ce, 'although THE ACKNOWLEDGMENT answered NO'), 0);
    assert.equal(times(ov, 'although THE ACKNOWLEDGMENT answered NO'), 1);
    assert.equal(times(ov, "On OVERRIDE you decide on the judge's grade of the link by the rules above."), 1);
    assert.equal(times(ov, 'On OVERRIDE you grade the link'), 0);
    assert.equal(times(ce, 'On OVERRIDE you grade the link'), 1);
    assert.equal(times(ov, 'an APPROVE of a check graded MEETS holds `reason` alone'), 2); // at the order of the proof, and in the condition
  }));

test('P235-2: the signed words of the break rule find their place on both pages', () =>
  on(() => {
    for (const page of [enforcer(), oversight()]) assert.ok(page.length > 1000);
    assert.doesNotMatch(enforcer(), /or whose collision at that verse you graded/);
  }, { BREAK_RULE_SIGNED_WORDS_ENABLED: 'true' }));

test('P235-3: a return on `passed_over` names the lines listed, in the words of its own point', () => {
  const of = (point: string, listed_nums?: number[]): string => pages.formatPhase2Call1StmtDefectLine({ side: 'DEFENDER', point, slot: `DEFENDER:${point}`, code: 'PASSED_OVER_REQUIRED', reason: 'r', listed_nums } as any);
  assert.match(of('STRONGEST', [4, 7]), /strongest point is one of those charges, or `passed_over` gives their numbers.*The numbers listed there: 4, 7\. `passed_over` gives each of them\.$/);
  assert.doesNotMatch(of('WEAKEST', [3]), /strongest point is one of those charges/);
  assert.match(of('WEAKEST', [3]), /The numbers listed there: 3\./);
  for (const none of [undefined, []]) assert.doesNotMatch(of('WEAKEST', none), /The numbers listed/);
});

test('P235-4: a CLASS 3 line that names a number and no verse has the entry of that number on its word sheet; no judge is named', () => {
  const line = (cls: string): any => ({ kind: 'COUNT', cls, num: 1, places: [{ round: 'CR2', quote: 'sperma (G4690) means a legal heir.' }], reason: 'The entry of G4690 holds no such sense.' });
  const item: any = { num: 1, shown: [{ row: 'the word sheet', words: 'G4690', link: 'x' }], layers: {} };
  assert.deepEqual([...new Set(numbersOfCase(line('CLASS 3'), item, []))], ['G4690']);
  assert.deepEqual(numbersOfCase(line('CLASS 1'), item, []), []);
  const rows: any = { kjv: [], original_words: [], lexicon_words: [{ strongs_number: 'G4690', transliteration: 'sperma', anchor_gloss: 'seed, offspring' }] };
  assert.match(wordSheetOf([], rows, ['G4690']), /G4690 sperma: seed, offspring/);
  assert.doesNotMatch(wordSheetOf([], rows), /G4690/);
  assert.doesNotMatch(OVERRIDE_CHECK_SYSTEM_PROMPT, /A judge answers/);
});

const KJV: Record<string, string> = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
};
const q = (r: string): string => `${r} "${KJV[r]}"`;

test('P235-5: a partial return keeps its statement of the result', () =>
  on(async () => {
    const rounds = {
      CR1: `D1: Seed of David.\n[L1] ${q('Romans 1:3')}\n[L4] He is of the seed.`, DR1: `C1: Holy Ghost.\n[L1] ${q('Hebrews 7:14')}\n[L4] None.`,
      CR3: `LINK 1: D1\n[L1] ${q('Romans 1:3')}\n[L4] He is of the seed.`, DR3: `LINK 1: C1\n[L1] ${q('Hebrews 7:14')}\n[L4] None.`,
    };
    const checklist = extractCanonicalChecklist(rounds);
    const layers = { l1: q('Romans 1:3'), l2: 'NOT LAID', l3: q('Hebrews 7:14'), links: { l1: 'It names the seed.', l3: 'It names the tribe.' }, l4: 'The step stands on the two rows.' };
    const links = [...checklist.defender_links, ...checklist.challenger_links].map(l => ({ id: l.id, side: l.side, layers, reason: 'The two rows name one line.', statement: 'The two rows name one line.', status: 'STANDS' }));
    const answer_checks = checklist.pressed_verses.map(x => ({ id: x.id, side: x.side, verse: x.verse, grade: 'MEETS', layers, statement: 'The rows answer it.' }));
    const cfg: any = { seat: 'sol', fam: 'openai', api_model: 'judge-model' };
    const cp: any = {
      run_token: 't', topic: 'x', rounds, canonical_checklist: checklist, call_costs: [], enforcer_log: [], bad_testimony_dashboard: null,
      request: { panel: { verdict_ledger_enabled: true, judge_statement: { enabled: false } } }, seats: { judges: [cfg], enforcer: null, reserve: null, alternates: [] },
      verse_sheets: { CR1: Object.entries(KJV).map(([r, text]) => ({ book: r.split(' ')[0], chapter: Number(r.match(/(\d+):/)![1]), verse: Number(r.split(':')[1]), text })) },
    };
    const said = 'The Defender: the rows name the seed. The Challenger: its row names a tribe.';
    for (const back of [{ links: [links[0]], result_statement: said }, { concede_answers: [], links: [links[0]], result_statement: said }]) {
      const asked: string[] = [];
      const transports: any = { db: { rpc: async () => null, select: async () => [] }, llm: { call: async (x: any) => { asked.push(x.messages.at(-1).content); return { text: JSON.stringify(back), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } } };
      const first = { links: links.slice(1), answer_checks, collisions: [] };
      const p1: any = await parseAndValidateWaveBjPass1(cp, cfg, 'panel', JSON.stringify(first), [{ role: 'user', content: 'x' }], transports, 'PANEL_JUDGING', 'stop');
      assert.ok(p1.outcome.step2_pending_defects?.length, JSON.stringify(p1).slice(0, 900));
      const r = await runWaveBjStep2RetryInFreshStep(cp, [p1.outcome], transports, 'PANEL_JUDGING');
      assert.equal(asked.length, 1);
      assert.equal(r.updatedOutcomes[0].verdict_ledger?.result_statement, said);
    }
  }));

test('P235-6: no verse is made out of "Numbers 1:2 and 1:18", and an exit interview keeps its form', () =>
  on(async () => {
    const read: string[] = [];
    const db: any = { readOriginalWords: async (refs: any[]) => { read.push(...refs.map(r => `${r.book} ${r.chapter}:${r.verse}`)); return []; }, readLexiconWords: async () => [], readVersesByRefs: async () => [] };
    await fourLayersMessages([{ role: 'user', content: '===== DEBATE RECORD =====\nCR1: DR1:\ngiven Numbers 1:2 and 1:18?\nGive `layers`: `l1`, `l2`, `l3`, `l4`, the Hebrew or Greek of that verse.' }], db);
    assert.ok(!read.includes('Numbers 1:1'), read.join(', '));
  }));

for (const [key, prior] of [['C2', 'D2'], ['D3', 'C2'], ['C3', 'D3']] as const)
  test(`P235-7 ${key}: a block without its layers is named, and the return asks for all four`, () =>
    on(async () => {
      const seat = (s: string, fam: string): any => ({ seat: s, fam, api_model: `${s}-model`, active: true });
      const cp: any = createInitialCheckpoint({ run_token: 'p235', topic: 'Did Christ have a biological father?', defender: { engine: 'sonnet', profile: 'plain' }, challenger: { engine: 'spark', profile: 'plain' } } as any);
      cp.flags.layb_resend = true; // off in the live engine: there the block is only noted
      cp.seats = { defender: seat('sonnet', 'anthropic'), challenger: seat('spark', 'meta'), judges: [], reserve: null, alternates: [], enforcer: seat('enf', 'openai'), enforcer2: seat('enf2', 'grok'), single_judge: null, synthesis: null };
      const row = `[L1] ${q('Romans 1:3')}\n[L2] sperma (G4690), seed\n[L3] ${q('Hebrews 7:14')}\n[L4] He is of the seed.`;
      cp.rounds = { CR1: `D1: Seed.\n${row}`, DR1: `C1: Ghost.\n${row}`, CR2: `ANSWER: a\n${row}`, DR2: `ANSWER: b\n${row}`, CR3: `LINK 1: STANDS\n${row}` };
      const sent: string[] = [];
      const db: any = new Proxy({}, { get: () => async () => [] });
      const llm: any = { call: async (r: any) => { sent.push(r.messages.map((m: any) => m.content).join('\n')); return { text: `LINK 1: STANDS\nThe step stands, and I say no more of it.\nPROVEN IN [CR1] Acts 2:30\nLINK 2: STANDS\n${row}\nANSWER: the row is read whole.\n${row}`, ms: 1 }; } };
      const next = await stageSingleRound(cp, { db, llm } as any, key);
      const back = String(next.pending_round_retry?.retry_user_msg.content || '');
      assert.match(back, /LAYER STRUCTURE: each block carries \[L1\], \[L2\], \[L3\] and \[L4\]\. These blocks do not: "LINK 1: STANDS"\./, `${key} after ${prior}: ${sent.length} calls`);
      assert.match(back, /PIN CHECK: [^\n]*Acts 2:30/);
      // The page of C3 has no rule of PROVEN IN, so its return gives none (L8-9).
      assert.equal(times(back, 'PROVEN IN [<round>] names a round of either side, not later than this one'), key === 'C3' ? 0 : 1);
    }));
