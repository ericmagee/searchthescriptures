// An OVERRIDE of any concede, line by line, approved by the Dashboard admin and the Enforcer (Wall 19170 C, 19176, 19177 B).
import { centralEnforcerReadsEarlyEnabled } from '../core/side_by_side.ts';
import assert from 'node:assert/strict';
import test from 'node:test';

import { classRuleOf, classRulesOfCounts, computePhase2ConcedeCounts, validateConcedeAnswersVsAcknowledgment, type BadTestimonyDashboardState, type Phase2LedgerEntry } from '../core/bad_testimony_dashboard.ts';
import { circularDraft3Enabled } from '../core/circular_draft3.ts';
import { approvedActsOf, withDeclaredActs } from '../core/declared_act.ts';
import { APPROVER_STATEMENT_FORM, APPROVER_STATEMENT_RULE, OVERRIDE_COUNTS_FORM, overrideLinesRule } from '../core/override_approval.ts';
import { overrideRuleNow } from '../core/concede_repairs.ts';
import { firstFault } from '../core/sheet_mend.ts';
import { concedesThatStand, extractCanonicalChecklist, formatOverrideOutcome, parseConcedeAnswersArray, type FourLayers, type JudgeConcedeAnswer } from '../core/verdict_ledger.ts';
import { checkOverrides, overrideChecksWait, withFacts } from '../orchestrator/override_check.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageEnforcers, stagePanelJudgingCall2, stagePanelOverrideCheck } from '../orchestrator/stages_panel.ts';
import type { CallCostEntry, DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';
import { applyReadersLayersRule } from '../core/readers_layers_rule.ts';
import { buildPhase2B3RuleText, buildPhase2JudgeCall2UserPrompt, formatPhase2ConcedeDefectLine } from '../prompts/panel_prompts.ts';

const ON: Record<string, string> = {
  OVERRIDE_KEYSTONE_FACT_ENABLED: 'true', OVERRIDE_TWO_APPROVERS_ENABLED: 'true', CIRCULAR_STEP_DRAFT5_ENABLED: 'true',
  JUDGES_LAYERS_RULE_ENABLED: 'true', CLASS2_LINK_QUESTION_ENABLED: 'true',
};
const on = (name: string, fn: () => Promise<void> | void): void => {
  test(name, async () => {
    const before = Object.fromEntries(Object.keys(ON).map(k => [k, process.env[k]]));
    Object.assign(process.env, ON);
    try { await fn(); } finally {
      for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });
};

const ACTS = 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const ROMANS = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const LAYERS: FourLayers = {
  l1: `Acts 2:30 "${ACTS}"`, l2: 'osphys (G3751), the loin', l3: `Romans 1:3 "${ROMANS}"`,
  links: { l1: 'The oath is of the fruit of his loins.', l2: 'The word is of the body.', l3: 'The seed is according to the flesh.' },
  l4: 'The step is that side\'s answer, drawn from the rows.',
};
// A ground is a sentence of the rule in force: each of the two rules on a circular step has its own.
const DRAFT3 = process.env.CIRCULAR_RULE_DRAFT3_ENABLED === 'true';
const NOT_CIRCULAR = DRAFT3 ? "No row has to state it, and it is not circular because the other side reads a row in another way." : "The step is that side's answer, or an act by which that answer is true, and the rows are laid to reach it.";
const OTHER_GROUND = DRAFT3 ? 'It is tested by its footing.' : 'Otherwise it is not circular.';
const LINES = ['Joseph begat him of his own body.', 'The seed came by Joseph alone.', 'Joseph knew Mary before the taking.', 'The oath is kept in Joseph.'];
type Side = 'DEFENDER' | 'CHALLENGER';

/** Four counted lines of one side, one each; the third and the fourth concede the link. */
function byCount(side: Side, over: Partial<Phase2LedgerEntry>[] = []) {
  const R = side === 'DEFENDER' ? 'CR' : 'DR';
  const id = side === 'DEFENDER' ? 'D1' : 'C1';
  const block = (l: string): string => `[L1] Acts 2:30 "${ACTS}"\n[L3] Romans 1:3 "${ROMANS}"\n[L4] ${l}`;
  const cp = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3,
    bad_testimony_dashboard: { enabled: true, partAEnabled: true, partBEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true },
  } as DebateCheckpoint['request'], `p194-${side}`);
  cp.rounds = {
    CR1: 'D1: Seed of David.\nYes, he had a father.', DR1: 'C1: Holy Ghost.\nNo, he had none.',
    [`${R}2`]: `LINK ONE\n${LINES.map(block).join('\n\n')}`, [`${R}3`]: `LINK ONE\n${block(LINES[2])}`,
  } as DebateCheckpoint['rounds'];
  const ledger = LINES.map((quote, i) => ({
    num: i + 1, side, round: `${R}2`, entered_after_round: 2, line_pos_in_round: i * 5, link_id: id, quote, class: 'CLASS 1',
    card: { l1_verse: 'Acts 2:30', l2_lexicon: {}, l3_support: 'NONE', l4_footing: {}, establishment: `The step takes the answer as given (${i + 1}).` },
    status: 'OPEN', count: 1, laid_in_rounds: [`${R}2`], laid_quotes: [quote], ...(over[i] || {}),
  })) as unknown as Phase2LedgerEntry[];
  const { entered_conceded_links } = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
  const dash = {
    enabled: true, config: { concedeByCountEnabled: true, acknowledgmentEnabled: true, order7Model: 'gpt-6.1-terra' }, keystone_grants_entries: [], phase2_ledger: ledger,
    phase2_entered_conceded: entered_conceded_links,
  } as unknown as BadTestimonyDashboardState;
  cp.bad_testimony_dashboard = dash;
  cp.seats = { ...cp.seats, enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true }, judges: [], alternates: [] } as unknown as DebateCheckpoint['seats'];
  return { cp, dash, id, R, side };
}
type D = ReturnType<typeof byCount>;
const d1 = (side: Side): string => (side === 'DEFENDER' ? 'D1' : 'C1');
const item = (d: D, n: number, over: Record<string, unknown> = {}) => ({
  num: n, line: `[${d.R}2] ${LINES[n - 1]}`, ground: NOT_CIRCULAR, shown: [{ row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'The rows are laid to reach it.' }], layers: LAYERS, ...over,
});
const answer = (d: D, counts: unknown[], over: Record<string, unknown> = {}): JudgeConcedeAnswer =>
  parseConcedeAnswersArray([{ id: d.id, answer: 'OVERRIDE', counts, lines: counts.map(() => 'x'), layers: LAYERS, ...over }])![0];

const POSTURE = 'R1. I will use only the authorized sources.\nI ACCEPT THIS READER POSTURE';
const finding = (a: 'SHOWN' | 'NOT SHOWN', drop?: string): string => {
  const o: Record<string, unknown> = {
    fault: 'It takes the answer as given.', affirms: 'The keystone affirms a father; the line affirms the same.', answer: a, needs: 'NOTHING', part: 'NONE', other: 'NOT ASKED', names: 'NOT ASKED',
    layers: { ...LAYERS, l4: `${a}: by the rows.` }, statement: `The ground says so, and it is ${a}: Acts 2:30 leads there.`,
  };
  if (drop) delete o[drop];
  return JSON.stringify(o);
};
/** `say` gives the answer of a seat on a question; the posture is taken up. */
function transports(say: (req: LlmCallRequest, question: string) => string | Error, asked: LlmCallRequest[] = []): OrchestratorTransports {
  return {
    llm: { call: async (req: LlmCallRequest) => {
      asked.push(req);
      const r = /POSTURE/.test(req.stage) ? POSTURE : say(req, String(req.messages.find(m => /ENTERED LINE/.test(m.content))?.content || ''));
      if (r instanceof Error) throw r;
      return { text: r, prompt_tokens: 100, completion_tokens: 50, finish_reason: 'stop' };
    } },
    db: {
      readVersesByRefs: async () => [{ book: 'Acts', chapter: 2, verse: 30, text: ACTS }, { book: 'Romans', chapter: 1, verse: 3, text: ROMANS }],
      readOriginalWords: async () => [{ book: 'Acts', chapter: 2, verse: 30, word_position: 1, transliteration: 'osphuos', strongs_number: 'G3751', morph: 'N-GSF' }],
      readLexiconWords: async () => [{ strongs_number: 'G3751', anchor_gloss: 'the loin' }],
    },
  } as unknown as OrchestratorTransports;
}
const run = (d: D, answers: JudgeConcedeAnswer[], t: OrchestratorTransports, more: Record<string, unknown> = {}) =>
  checkOverrides({ cp: d.cp, dash: d.dash, answers, role: 'judge', model: 'gpt-6.1-sol', stage: 'PANEL_JUDGING_CALL2', transports: t, costs: [] as CallCostEntry[], ...more });
const stands = (d: D, answers: JudgeConcedeAnswer[]): boolean => concedesThatStand(withFacts(d.dash.phase2_entered_conceded!, d.dash), answers).has(d.id);
const asks = (asked: LlmCallRequest[]): string[] => asked.filter(r => /_ASK/.test(r.stage)).map(r => `${r.seat} ${r.model}`);

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  on(`TA-1 ${side}: both approve two of four lines, the count is two, the concede falls`, async () => {
    const d = byCount(side);
    const asked: LlmCallRequest[] = [];
    const { answers, defects } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(() => finding('SHOWN'), asked));
    assert.deepEqual(defects, []);
    assert.equal(answers[0].override_ground_status, 'GROUND SHOWN');
    assert.equal(stands(d, answers), false);
    assert.deepEqual(asks(asked).sort(), ['btd_admin glm-5.3-flashx-legal', 'btd_admin glm-5.3-flashx-legal', 'sol62 gpt-6.2-sol', 'sol62 gpt-6.2-sol']);
    const page = formatOverrideOutcome(answers[0]);
    assert.match(page, /Dashboard admin, GLM 5\.3 FlashX Legal: APPROVED, \[L1\]/);
    assert.match(page, /Enforcer, Sol 6\.2: APPROVED, \[L1\]/);
  });

  on(`TA-2 ${side}: one refusal of either approver keeps the concede and goes back with its layers`, async () => {
    for (const no of ['btd_admin', 'sol62']) {
      const d = byCount(side);
      const { answers, defects } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports((r, q) => finding(r.seat === no && q.includes(LINES[3] + '\n\nITS BLOCK') ? 'NOT SHOWN' : 'SHOWN')));
      assert.equal(stands(d, answers), true);
      assert.equal(defects.length, 1);
      assert.match(defects[0].send_line!, /line 4 .*the ground is not shown\. .*\[L1\].*\[L4\] NOT SHOWN/s);
      assert.doesNotMatch(defects[0].send_line!, /line 3 .*the ground is not shown/);
      // The second answer repairs line 4 alone: line 3 stays approved and is not asked again.
      const asked: LlmCallRequest[] = [];
      const again = await run(d, [answer(d, [item(d, 4, { ground: OTHER_GROUND })])], transports(() => finding('SHOWN'), asked), { before: answers });
      assert.equal(asks(asked).length, 2);
      assert.equal(stands(d, again.answers), false);
      // Refused again: the concede stands.
      const no2 = await run(d, [answer(d, [item(d, 4, { ground: OTHER_GROUND })])], transports(() => finding('NOT SHOWN')), { before: answers });
      assert.equal(stands(d, no2.answers), true);
    }
  });

  on(`TA-3 ${side}: items that leave the count above two are not put to anyone`, async () => {
    const d = byCount(side);
    for (const counts of [[item(d, 3)], []]) {
      const asked: LlmCallRequest[] = [];
      const { answers, defects } = await run(d, [answer(d, counts)], transports(() => finding('SHOWN'), asked));
      assert.equal(asked.length, 0);
      assert.equal(stands(d, answers), true);
      assert.match(defects[0].reason, counts.length ? /the count of \w+ is 3, which is more than two/ : /no item for a line that makes the count/);
    }
  });

  on(`TA-4 ${side}: a line laid twice counts twice, and an item that takes up one place lifts one`, async () => {
    const R = side === 'DEFENDER' ? 'CR' : 'DR';
    const twice = { count: 2, laid_in_rounds: [`${R}2`, `${R}3`], laid_quotes: [LINES[2], LINES[2]] } as Partial<Phase2LedgerEntry>;
    const d = byCount(side, [{}, {}, twice]);
    const one = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(() => finding('SHOWN')));
    assert.match(one.defects[0].reason, /is 3, which is more than two/);
    const both = await run(d, [answer(d, [item(d, 3, { line: `[${R}2] ${LINES[2]} [${R}3] ${LINES[2]}` }), item(d, 4)])], transports(() => finding('SHOWN')));
    assert.equal(stands(d, both.answers), false);
  });
}

on('TA-5: GLM without an answer in two tries gives its place to Luna 6, named; no answer of either keeps the concede', async () => {
  const d = byCount('DEFENDER');
  const asked: LlmCallRequest[] = [];
  const luna = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => (r.seat === 'btd_admin' ? new Error('timeout') : finding('SHOWN')), asked));
  assert.equal(asks(asked).filter(a => a.startsWith('btd_admin')).length, 4);
  assert.match(formatOverrideOutcome(luna.answers[0]), /Dashboard admin, Luna 6: APPROVED/);
  assert.equal(stands(d, luna.answers), false);
  const none = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => (r.seat === 'sol62' ? finding('SHOWN') : new Error('timeout'))));
  assert.equal(none.answers[0].override_ground_status, 'NOT CHECKED');
  assert.equal(stands(d, none.answers), true);
});

on('TA-6: an approval without its four layers or without its `fault` is asked once more, and is then no approval', async () => {
  for (const drop of ['layers', 'fault']) {
    const d = byCount('CHALLENGER');
    const asked: LlmCallRequest[] = [];
    const { answers } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => finding('SHOWN', r.seat === 'sol62' ? drop : undefined), asked));
    assert.equal(asks(asked).filter(a => a.startsWith('sol62')).length, 4);
    assert.equal(stands(d, answers), true);
  }
});

on('TA-7: each item is held to its form before anyone is asked', async () => {
  const d = byCount('DEFENDER');
  const bad: Array<[Record<string, unknown>, RegExp]> = [
    [{ layers: { ...LAYERS, links: undefined } }, /`layers` does not hold/],
    [{ ground: 'It is marked as an inference and I like it.' }, /not copied from the rule of its class/],
    [{ shown: [] }, /`shown` has no entry/],
    [{ shown: [{ row: 'Acts 2:30', words: 'of the house of Mary', link: 'x' }] }, /are not in that verse/],
    [{ shown: [{ row: '[CR2]', words: 'words no one ever laid', link: 'x' }] }, /are not in the rounds/],
  ];
  for (const [over, why] of bad) {
    const asked: LlmCallRequest[] = [];
    const { answers, defects } = await run(d, [answer(d, [item(d, 3, over), item(d, 4)])], transports(() => finding('SHOWN'), asked));
    assert.equal(asked.length, 0);
    assert.match(defects[0].reason, why);
    assert.equal(stands(d, answers), true);
  }
});

on('TA-8: two overrides of one judge share one count, and an override without a status lifts nothing', async () => {
  const d = byCount('DEFENDER', [{}, {}, {}, { link_id: 'D2' }]);
  const a = answer(d, [item(d, 3)]);
  const b = { ...answer(d, [item(d, 4)]), id: 'D2' };
  assert.deepEqual([...concedesThatStand(withFacts(d.dash.phase2_entered_conceded!, d.dash), [a, b])].sort(), ['D1', 'D2']);
  const { answers } = await run(d, [a, b], transports(() => finding('SHOWN')));
  assert.deepEqual([...concedesThatStand(withFacts(d.dash.phase2_entered_conceded!, d.dash), answers)], []);
  const refused = await run(d, [a, b], transports((_, q) => finding(q.includes(LINES[3] + '\n\nITS BLOCK') ? 'NOT SHOWN' : 'SHOWN')));
  assert.equal(concedesThatStand(withFacts(d.dash.phase2_entered_conceded!, d.dash), refused.answers).size, 2);
});

/** A keystone with a line of each kind; `counted` adds the concede by count on the same link. */
function keystone(side: Side, counted = false) {
  const d = byCount(side);
  const at = { side, keystone_id: d.id, terra_c_layers: LAYERS, terra_d_layers: LAYERS };
  d.dash.order7_keystone = { [side]: { ...at, status: 'COMPLETED', keystone_line: 'He had a father in the flesh.', disputed_lines: [],
    joined_lines: [{ ...at, line_num: 11, round: `${d.R}2`, line: LINES[0], row_ref: 'Romans 1:3', facts: ['that the seed is by his body'] }],
    own_words_lines: [{ ...at, line_num: 12, round: `${d.R}2`, line: LINES[1] }] } } as unknown as BadTestimonyDashboardState['order7_keystone'];
  d.dash.phase2_entered_conceded = [{ side, id: d.id, source: counted ? 'COUNT' : 'KEYSTONE_SELF_CONCEDE', page_line_nums: [11, 12], ...(counted ? { line_nums: [3, 4] } : {}) }];
  const fact = item(d, 1, { num: 11, fact: 'that the seed is by his body', ground: 'ROW' });
  const own = item(d, 2, { num: 12, ground: 'NOT AGAINST', shown: [{ row: `[${d.R}2]`, words: LINES[1], link: 'It affirms the same.' }] });
  return { d, fact, own };
}
for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  on(`TA-9 ${side}: a keystone falls only where every line is lifted, by Terra 6.1 and Sol 6.2; entered both ways, the count too`, async () => {
    const { d, fact, own } = keystone(side);
    const asked: LlmCallRequest[] = [];
    const all = await run(d, [answer(d, [fact, own])], transports(() => finding('SHOWN'), asked), { model: 'gpt-6.1-terra' });
    assert.deepEqual([...new Set(asks(asked))].sort(), ['sol62 gpt-6.2-sol', 'terra-A gpt-6.1-terra']);
    assert.equal(stands(d, all.answers), false);
    assert.match(formatOverrideOutcome(all.answers[0]), /Dashboard admin, Terra 6\.1 \(same model as this seat, separate instance\): APPROVED/);
    const part = await run(d, [answer(d, [fact])], transports(() => finding('SHOWN')));
    assert.match(part.defects[0].reason, /no item for line 12/);
    assert.equal(stands(d, part.answers), true);
    const both = keystone(side, true);
    const half = await run(both.d, [answer(both.d, [both.fact, both.own])], transports(() => finding('SHOWN')));
    assert.equal(stands(both.d, half.answers), true);
    const full = await run(both.d, [answer(both.d, [both.fact, both.own, item(both.d, 3), item(both.d, 4)])], transports(() => finding('SHOWN')));
    assert.equal(stands(both.d, full.answers), false);
  });
}

on('TA-10: without time the check waits for its own step, and is settled there', async () => {
  const d = byCount('CHALLENGER');
  const asked: LlmCallRequest[] = [];
  const late = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(() => finding('SHOWN'), asked), { stepDeadlineMs: Date.now() + 200_000 });
  assert.equal(asked.length, 0);
  assert.equal(late.answers[0].override_waits?.for, 'CHECK');
  assert.equal(stands(d, late.answers), true);
  const links = ['D1', 'C1'].map(id => ({ id, side: id === 'D1' ? 'DEFENDER' : 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: LAYERS }));
  d.cp.canonical_checklist = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] } as unknown as DebateCheckpoint['canonical_checklist'];
  d.cp.panel_judgments = [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', verdict_ledger: { links, answer_checks: [], collisions: [], concede_answers: late.answers } }] as unknown as DebateCheckpoint['panel_judgments'];
  assert.equal(overrideChecksWait(d.cp), true);
  const after = await stagePanelOverrideCheck(d.cp, transports(() => finding('SHOWN'), asked));
  assert.equal(asks(asked).length, 4);
  assert.equal(stands(d, after.panel_judgments[0].verdict_ledger!.concede_answers!), false);
});

on('TA-11: the words stand once for each seat, and every form and class rule is found', () => {
  for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
    const page = buildPhase2B3RuleText(role);
    assert.equal(page.split(overrideRuleNow(overrideLinesRule(role))).length, 2);
    // The Central Enforcer gives no acknowledgment, and only a judge has a vote (L7-1, Wall 19767 B).
    for (const [once, times] of [['An OVERRIDE answers each entered line apart', 1], ['an AGREE may be given although THE ACKNOWLEDGMENT', role === 'central_enforcer' ? 0 : 1], ['Your vote stays your own.', role === 'judge' ? 1 : 0]] as const)
      assert.equal(page.toLowerCase().split(once.toLowerCase()).length, times + 1, `${role}: ${once}`);
    assert.doesNotMatch(page, /three fields more|Two fields\./);
  }
  assert.match(formatPhase2ConcedeDefectLine({ link_id: 'D1', code: 'MISSING_CONCEDE_ANSWER', reason: '' }), /An OVERRIDE answers each entered line apart/);
  for (const n of [1, 2, 3, 4]) assert.match(classRuleOf(`CLASS ${n}`), new RegExp(`^CLASS ${n}, `));
  assert.match(classRuleOf('CLASS 1'), circularDraft3Enabled() ? /are the words of the reason a row, or are they that side's answer\?/ : /TEST, in two parts/);
  assert.equal(JSON.parse(`{${OVERRIDE_COUNTS_FORM.replaceAll('<n>', '1')}}`).counts.length, 1);
});

on('TA-12: a sheet with items is no fault for the check of closing marks', () => {
  const d = byCount('DEFENDER');
  const sheet = JSON.stringify({ concede_answers: [{ id: 'D1', answer: 'OVERRIDE', counts: [item(d, 3), { ...item(d, 4), fact: ['a', 'b'] }], lines: ['x'], layers: LAYERS }], links: [{ id: 'D1', status: 'STANDS' }] });
  assert.equal(firstFault(sheet), null);
  assert.equal(firstFault(sheet.replace('"counts":[{', '"counts":[{"grade":"x",'))?.kind, 'PLACE');
});

for (const side of ['DEFENDER', 'CHALLENGER'] as const)
  on(`TA-20 ${side}: each reply of an approver that was not taken is kept whole with what it lacked, also where another model then answers; no page prints it`, async () => {
    const d = byCount(side);
    const noStatement = finding('NOT SHOWN', 'statement');
    const { answers } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => (r.seat === 'btd_admin' ? (/ASK_AGAIN/.test(r.stage) ? new Error('socket hang up') : noStatement) : finding('SHOWN'))));
    const [admin, enforcer] = answers[0].counts![0].checks!;
    assert.deepEqual([admin.checker_seat, admin.answer], ['btd_backup', 'SHOWN']);
    assert.deepEqual(admin.replies_not_taken!.map(x => [x.checker_seat, x.text]), [['btd_admin', noStatement], ['btd_admin', '']]);
    assert.match(admin.replies_not_taken![0].why, /statement/);
    assert.equal(admin.replies_not_taken![1].why, 'socket hang up');
    assert.equal(enforcer.replies_not_taken, undefined);
    assert.doesNotMatch(formatOverrideOutcome(answers[0]), /not_taken|socket hang up/);
    // A model that mends its own reply keeps the first one too; with no reply lost nothing is written.
    const mended = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => (r.seat === 'btd_admin' && !/ASK_AGAIN/.test(r.stage) ? noStatement : finding('SHOWN'))));
    const c = mended.answers[0].counts![0].checks![0];
    assert.deepEqual([c.checker_seat, c.answer, c.replies_not_taken!.length], ['btd_admin', 'SHOWN', 1]);
    const clean = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(() => finding('SHOWN')));
    assert.ok(!JSON.stringify(clean.answers).includes('replies_not_taken'));
  });

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  on(`TA-21 ${side}: a vote whose form is not whole is asked for the missing part alone, and counts once its form is whole`, async () => {
    const lift = (d: D) => [answer(d, [item(d, 3), item(d, 4)])];
    const seat = (second: string | Error, first = finding('NOT SHOWN', 'statement'), asked: LlmCallRequest[] = []) =>
      transports(r => (r.seat === 'btd_admin' ? (/ASK_AGAIN/.test(r.stage) ? second : first) : finding('SHOWN')), asked);
    // The refusal stands when its statement comes; the next model is not asked.
    const d = byCount(side);
    const asked: LlmCallRequest[] = [];
    const { answers, defects } = await run(d, lift(d), seat('{"statement":"No row shows it."}', undefined, asked));
    const [admin] = answers[0].counts![0].checks!;
    assert.deepEqual([admin.checker_seat, admin.answer, admin.statement, admin.votes_not_taken], ['btd_admin', 'NOT SHOWN', 'No row shows it.', undefined]);
    assert.equal(admin.layers!.l4, JSON.parse(finding('NOT SHOWN')).layers.l4);
    assert.ok(!asked.some(r => r.seat === 'btd_backup'));
    assert.match(defects[0].send_line!, /STATEMENT: No row shows it\./);
    const again = asked.find(r => /ASK_AGAIN/.test(r.stage))!.messages.at(-1)!.content;
    assert.match(again, /^MISSING FROM YOUR ANSWER: statement\.\nYOUR VOTE, AS GIVEN: NOT SHOWN\.\nTHE PARTS YOU GAVE:\n\{.*"l4".*\}\nReturn strict JSON/);
    // A layer that was missing is laid beside those given.
    const short = JSON.parse(finding('SHOWN'));
    const l4 = short.layers.l4;
    delete short.layers.l4;
    const filled = await run(d, lift(d), seat(JSON.stringify({ layers: { l4 } }), JSON.stringify(short)));
    assert.deepEqual([filled.answers[0].counts![0].checks![0].checker_seat, filled.answers[0].counts![0].checks![0].layers!.l1], ['btd_admin', short.layers.l1]);
    assert.equal(stands(d, filled.answers), false);
    // Never whole, or lost: the next model is asked, and the page names the vote that did not count.
    for (const second of ['{"statement":""}', '{"answer":"SHOWN","statement":"Now it is."}', 'no form', new Error('socket hang up')]) {
      const { answers: b } = await run(d, lift(d), seat(second));
      const c = b[0].counts![0].checks![0];
      assert.deepEqual([c.checker_seat, c.answer, c.votes_not_taken!.length], ['btd_backup', 'SHOWN', 1]);
      assert.equal(stands(d, b), false);
      assert.match(formatOverrideOutcome(b[0]), /VOTE NOT TAKEN, its form was not whole: GLM 5\.3 FlashX Legal: (?:REFUSED|APPROVED)/);
    }
    // A changed vote counts where the second reply is whole by itself.
    const turned = await run(d, lift(d), seat(finding('SHOWN')));
    assert.deepEqual([turned.answers[0].counts![0].checks![0].checker_seat, turned.answers[0].counts![0].checks![0].answer], ['btd_admin', 'SHOWN']);
    // No vote in the first reply: the whole form is asked for, as before.
    const none: LlmCallRequest[] = [];
    await run(d, lift(d), seat(finding('SHOWN'), finding('SHOWN', 'answer'), none));
    assert.match(none.find(r => /ASK_AGAIN/.test(r.stage))!.messages.at(-1)!.content, /Answer again, whole, in the same form\.$/);
  });
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const)
  on(`TA-22 ${side}: a check that waits for its own step keeps the replies not taken in the first (ARK-1)`, async () => {
    const d = byCount(side);
    const short = finding('NOT SHOWN', 'statement');
    // In the first step the first model's form is never whole and the time runs out for the others.
    const late = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => (r.seat === 'btd_admin' ? short : new Error('step_deadline_exceeded'))), { stepDeadlineMs: Date.now() + 700_000 });
    assert.equal(late.answers[0].override_waits?.for, 'CHECK');
    const first = late.answers[0].counts![0].checks![0].replies_not_taken!.length;
    assert.ok(first >= 2);
    for (const [say, seat, votes] of [[() => finding('SHOWN'), 'btd_admin', undefined], [(r: LlmCallRequest) => (r.seat === 'btd_admin' ? new Error('socket hang up') : finding('SHOWN')), 'btd_backup', 1]] as const) {
      const { answers } = await run(d, late.answers, transports(say), { waited: true });
      const [admin, enforcer] = answers[0].counts![0].checks!;
      assert.deepEqual([admin.checker_seat, admin.answer, admin.votes_not_taken?.length], [seat, 'SHOWN', votes]);
      assert.equal(admin.replies_not_taken![0].text, short);
      assert.ok(admin.replies_not_taken!.length >= first && enforcer.replies_not_taken!.every(x => x.checker_seat !== 'btd_admin'));
      assert.equal(stands(d, answers), false);
    }
  });

for (const side of ['DEFENDER', 'CHALLENGER'] as const)
  on(`TA-23 ${side}: an enforcer does not approve its own override, the other enforcer does (Walls 19385 B 4, 19387 D 4)`, async () => {
    const FINAL = { seat: 'ember11', fam: 'meta', api_model: 'meta/muse-ember-1.1', active: true };
    const place2 = async (seats: Record<string, unknown>, more: Record<string, unknown>, say: 'SHOWN' | 'NOT SHOWN' = 'SHOWN') => {
      const d = byCount(side);
      d.cp.seats = { ...d.cp.seats, ...seats } as DebateCheckpoint['seats'];
      const asked: LlmCallRequest[] = [];
      const { answers } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => (r.seat === 'btd_admin' ? finding('SHOWN') : finding(say)), asked), more);
      return { seats: [...new Set(asks(asked).map(x => x.split(' ')[0]))].sort(), stands: stands(d, answers), names: answers[0].counts![0].checks!.map(c => c.checker_name) };
    };
    const central = { role: 'central_enforcer', model: 'gpt-6.2-sol', stage: 'ENFORCERS' };
    const final = { role: 'final_oversight', model: 'meta/muse-ember-1.1', stage: 'OVERSIGHT' };
    const a = await place2({ enforcer2: FINAL }, central);
    assert.deepEqual([a.seats, a.stands], [['btd_admin', 'ember11'], false]);
    assert.equal(a.names[1], 'Enforcer, Ember 1.1');
    assert.equal((await place2({ enforcer2: FINAL }, central, 'NOT SHOWN')).stands, true, 'its refusal holds');
    const b = await place2({ enforcer2: FINAL }, final);
    assert.deepEqual([b.seats, b.stands, b.names[1]], [['btd_admin', 'sol62'], false, 'Enforcer, Sol 6.2']);
    // A judge's override goes to the Central Enforcer, as before.
    assert.deepEqual((await place2({ enforcer2: FINAL }, {})).seats, ['btd_admin', 'sol62']);
    // With no other enforcer nobody takes the place, and the concede stands.
    const alone = await place2({ enforcer2: undefined }, central);
    assert.ok(!alone.seats.includes('sol62'));
    // Luna 6 as an enforcer does not sit at the Dashboard's place either, where the first reader there gives no answer (Wall 19449 ARK-2).
    const luna = async (model: string) => {
      const d = byCount(side);
      d.cp.seats = { ...d.cp.seats, enforcer2: FINAL } as DebateCheckpoint['seats'];
      const asked: LlmCallRequest[] = [];
      const { answers } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(r => (r.seat === 'btd_admin' ? 'no form' : finding('SHOWN')), asked), { ...central, model });
      return [asks(asked).some(x => x.startsWith('btd_backup')), stands(d, answers)];
    };
    assert.deepEqual(await luna('openai/gpt-6-luna'), [false, true]);
    assert.deepEqual(await luna('gpt-6.2-sol'), [true, false], 'for another enforcer it reads in the first reader\'s place, as before');
    // The same model under another name of the route is the same model.
    assert.ok(!(await place2({ enforcer2: { ...FINAL, api_model: 'openai/gpt-6.2-sol' } }, central)).seats.some(x => x === 'sol62' || x === 'ember11'));
  });

for (const side of ['DEFENDER', 'CHALLENGER'] as const)
  on(`TA-24 ${side}: one model never gives both approvals, whoever stands in at the Enforcer's place (Walls 19482 C 4, 19579 B 3)`, async () => {
    const GLM = 'glm-5.3-flashx-legal';
    const bare = (m: string): string => m.split('/').pop()!.replace(/\./g, '-');
    const seat = (name: string, api_model: string) => ({ seat: name, fam: 'x', api_model, active: true });
    const go = async (d: D, given: JudgeConcedeAnswer, seats: Record<string, unknown>, lost: string[] = []) => {
      d.cp.seats = { ...d.cp.seats, enforcer: undefined, enforcer2: undefined, ...seats } as unknown as DebateCheckpoint['seats'];
      const { answers } = await run(d, [given], transports(r => (lost.includes(r.seat) ? new Error('timeout') : finding('SHOWN'))));
      for (const i of answers[0].counts!) {
        const by = i.checks!.filter(c => c.answer === 'SHOWN').map(c => bare(c.checker_model));
        assert.equal(new Set(by).size, by.length, `one model approved twice: ${by}`);
      }
      return { by: answers[0].counts![0].checks!.map(c => (c.answer === 'SHOWN' ? c.checker_model : c.answer)), stands: stands(d, answers) };
    };
    const count = (seats: Record<string, unknown>, lost?: string[]) => { const d = byCount(side); return go(d, answer(d, [item(d, 3), item(d, 4)]), seats, lost); };
    const FINAL = seat('ember11', 'meta/muse-ember-1.1');
    // The stand-in is a model of the Dashboard admin's place: the next enforcer takes the Enforcer's place.
    for (const m of [GLM, `zai/${GLM}`, 'gpt-6-luna', 'openai/gpt-6-luna'])
      assert.deepEqual(await count({ enforcer: seat('spare', m), enforcer2: FINAL }), { by: [GLM, FINAL.api_model], stands: false }, m);
    // No other enforcer is left: the two models of the first place share the two places.
    assert.deepEqual(await count({ enforcer: seat('spare', 'gpt-6-luna') }), { by: [GLM, 'gpt-6-luna'], stands: false });
    assert.deepEqual(await count({ enforcer: seat('spare', GLM) }), { by: ['gpt-6-luna', GLM], stands: false });
    // One of the two gives no answer: there are not two approvals, and the concede stands.
    assert.deepEqual(await count({ enforcer: seat('spare', 'gpt-6-luna') }, ['btd_admin']), { by: ['NOT CHECKED', 'gpt-6-luna'], stands: true });
    // A line of a keystone's own words has one model at the first place, Terra 6.1: it is not seated at the second.
    const key = (seats: Record<string, unknown>) => { const { d, fact, own } = keystone(side); return go(d, answer(d, [fact, own]), seats); };
    assert.deepEqual(await key({ enforcer: seat('spare', 'gpt-6.1-terra'), enforcer2: FINAL }), { by: ['gpt-6.1-terra', FINAL.api_model], stands: false });
    assert.deepEqual(await key({ enforcer: seat('spare', 'openai/gpt-6.1-terra') }), { by: ['gpt-6.1-terra', 'NOT CHECKED'], stands: true });
  });

for (const side of ['DEFENDER', 'CHALLENGER'] as const)
  on(`TA-20 ${side}: a line whose block names no verse is asked with the verses of the item's own layers, else with the first [L1] of that link`, async () => {
    const go = async (layers: FourLayers, withList: boolean): Promise<string[]> => {
      const d = byCount(side);
      const bare = `LINK ONE\n${LINES.join('\n\n')}`;
      d.cp.rounds = { ...d.cp.rounds, [`${d.R}1`]: `DECLARED CHAIN:\n${d1(side)}: Seed of David (Romans 1:3).\n[L1] Romans 1:3 "${ROMANS}"\n[L3] Acts 2:30 "${ACTS}"\n[L4] He had his say.`, [`${d.R}2`]: bare, [`${d.R}3`]: bare.replace('LINK ONE', 'LINK 1: Seed of David (Romans 1:3).') };
      d.cp.canonical_checklist = withList ? extractCanonicalChecklist(d.cp.rounds) : null;
      if (withList) assert.ok((side === 'DEFENDER' ? d.cp.canonical_checklist!.defender_links : d.cp.canonical_checklist!.challenger_links).some(l => l.id === d1(side)), 'the list that the engine itself makes');
      const asked: LlmCallRequest[] = [];
      const over = { layers, shown: [{ row: `[${d.R}2]`, words: LINES[2], link: 'It says so.' }] };
      await run(d, [answer(d, [item(d, 3, over), item(d, 4, over)], { layers })], transports(() => finding('SHOWN'), asked));
      return asked.filter(r => /_ASK/.test(r.stage)).map(r => r.messages.map(m => m.content).join('\n'));
    };
    const own = await go(LAYERS, true);
    assert.ok(own.length > 0);
    for (const q of own) assert.ok(q.includes(`Acts 2:30: "${ACTS}"`) || q.includes(ACTS), q.slice(-1500));
    const none: FourLayers = { ...LAYERS, l1: 'the oath to David', l3: 'the seed of David' };
    for (const q of await go(none, true)) { assert.ok(q.includes(ROMANS), 'the first [L1] of the link'); assert.ok(!q.includes(ACTS), 'and no more than that one'); }
    assert.ok((await go(none, false)).every(q => !q.includes(ROMANS)), 'without a list of links nothing is laid, and nothing breaks');
  });

test('TA-13: with the switch off nothing of it is served', () => {
  delete process.env.OVERRIDE_TWO_APPROVERS_ENABLED;
  assert.doesNotMatch(buildPhase2B3RuleText('judge'), /answers each entered line apart/);
});

on('TA-14: Final Oversight and the Central Enforcer give the layers of the answer first, and the items stay whole', () => {
  const simple = '"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}';
  const concede = `"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE",${OVERRIDE_COUNTS_FORM},"lines":["[CR2] ..."],${simple}}]`;
  const warnings: string[] = [];
  const prompt = '\nRETURN STRICT JSON AND NOTHING ELSE:\n{' + concede + ',"decisions":[{"seat":"...","item_id":"...","verdict":"APPROVE|VETO|ENFORCE_CONCEDED",' + simple + ',"reason":"..."}]}';
  const out = applyReadersLayersRule(prompt, 'OVERSIGHT', true, warnings);
  assert.deepEqual(warnings, []);
  assert.match(out, /"concede_answers":\[\{"id":"D2","layers":\{.*?\},"answer":"AGREE\|OVERRIDE","counts":\[/);
  assert.ok(out.includes(`${OVERRIDE_COUNTS_FORM},"lines":["[CR2] ..."]}]`));
});

on('TA-15: an approver is served what the side answered to its entry; its earlier rounds whole for CLASS 2 and 4 only', async () => {
  for (const cls of ['CLASS 1', 'CLASS 4']) {
    const d = byCount('CHALLENGER', [{}, {}, { class: cls as 'CLASS 1' }, { class: cls as 'CLASS 1' }]);
    d.cp.rounds.DR3 = `## Entries\n**Entry on my [DR2] line:** "${LINES[2]}"\n\n**ANSWERED.** It stood on these layers.\n[L4] From the oath.\n**Entry on another line:** no`;
    const asked: LlmCallRequest[] = [];
    const ground = cls === 'CLASS 1' ? NOT_CIRCULAR : "A link that a later round's form does not call for is not dropped because that round does not repeat it.";
    const { defects } = await run(d, [answer(d, [item(d, 3, { ground }), item(d, 4, { ground })])], transports(() => finding('SHOWN'), asked));
    assert.deepEqual(defects, []);
    const page = asked.filter(r => /_ASK/.test(r.stage)).map(r => r.messages.at(-1)!.content).find(q => q.includes(`GROUND`) && q.includes('Entry on my [DR2] line'))!;
    assert.match(page, /LATER ANSWER TO THE ENTRY:\n\[DR3\] [\s\S]*From the oath\.\n\n(?:GROUND|THAT SIDE'S ROUNDS)/);
    assert.equal(page.includes("THAT SIDE'S ROUNDS BEFORE THE ENTRY"), cls === 'CLASS 4');
    assert.match(page, /ITS LAYERS:\n\[L1\] Acts 2:30/);
    assert.doesNotMatch(page, /sol|spark|chatgpt/i);
  }
});

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  on(`TA-16 ${side}: each vote is a statement, for SHOWN and NOT SHOWN; a blank one is asked again once, then it is no vote`, async () => {
    for (const a of ['SHOWN', 'NOT SHOWN'] as const) {
      const d = byCount(side);
      const asked: LlmCallRequest[] = [];
      const t = transports(r => finding(a, r.seat === 'sol62' ? 'statement' : undefined), asked);
      const { answers, defects } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], t);
      const enforcer = asked.filter(r => r.seat === 'sol62' && /_ASK/.test(r.stage));
      assert.equal(enforcer.length, 4);
      assert.match(enforcer.at(-1)!.messages.at(-1)!.content, /^MISSING FROM YOUR ANSWER: statement\.\nYOUR VOTE, AS GIVEN: (?:NOT )?SHOWN\.\nTHE PARTS YOU GAVE:\n/);
      assert.ok(enforcer[0].messages[0].content.includes(`${APPROVER_STATEMENT_RULE}\nReturn strict JSON and nothing else:`));
      assert.ok(enforcer[0].messages[0].content.endsWith(`,${APPROVER_STATEMENT_FORM}}`));
      assert.equal(answers[0].counts![0].checks![1].answer, 'NOT CHECKED');
      assert.equal(stands(d, answers), true);
      if (a === 'NOT SHOWN') assert.match(defects[0].send_line!, /\[L4\] NOT SHOWN: by the rows\. STATEMENT: The ground says so/);
    }
    const d = byCount(side);
    const { answers } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(() => finding('SHOWN')));
    assert.equal(formatOverrideOutcome(answers[0]).split('STATEMENT: The ground says so').length - 1, 4);
    // A layer and the statement, both missing, are named in the one return.
    const asked: LlmCallRequest[] = [];
    await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(() => '{"answer":"SHOWN","fault":"x"}', asked));
    assert.match(asked.at(-1)!.messages.at(-1)!.content, /MISSING FROM YOUR ANSWER: layers[^\n]*; statement\.\nYOUR VOTE, AS GIVEN: SHOWN\./);
  });

  on(`TA-17 ${side}: the judge reads the class rule of the lines that make the count, and no other`, async () => {
    const d = byCount(side, [{}, {}, {}, { class: 'CLASS 3' as Phase2LedgerEntry['class'] }]);
    d.dash.phase2_ledger!.push({ ...d.dash.phase2_ledger![0], num: 9, class: 'CLASS 2', status: 'ANSWERED' } as Phase2LedgerEntry);
    const rules = classRulesOfCounts(d.dash.phase2_entered_conceded, d.dash.phase2_ledger);
    assert.equal(rules, ['THE CLASS RULE (WHOLE):', classRuleOf('CLASS 1'), classRuleOf('CLASS 3')].join('\n'));
    assert.equal(classRulesOfCounts([], d.dash.phase2_ledger), '');
    const flags = { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true };
    assert.equal(buildPhase2JudgeCall2UserPrompt([], { ...flags, classRules: rules }).split(`${buildPhase2B3RuleText('judge')}\n${rules}\n`).length, 2);
    const { defects } = validateConcedeAnswersVsAcknowledgment([], [], d.dash.phase2_entered_conceded!, d.dash.phase2_ledger, d.dash);
    assert.ok(formatPhase2ConcedeDefectLine(defects[0]).endsWith(rules));
    const refused = await run(d, [answer(d, [item(d, 1), item(d, 3)])], transports(() => finding('NOT SHOWN')));
    assert.ok(refused.defects[0].send_line!.includes(`\nTHE CLASS RULE (WHOLE):\n${withDeclaredActs(classRuleOf('CLASS 1'), approvedActsOf(d.cp))}\nGive your answer again`));
  });

  on(`TA-18 ${side}: a place that an item leaves out is named`, async () => {
    const R = side === 'DEFENDER' ? 'CR' : 'DR';
    const d = byCount(side, [{}, {}, { count: 2, laid_in_rounds: [`${R}2`, `${R}3`] as Phase2LedgerEntry['laid_in_rounds'], laid_quotes: [LINES[2], LINES[2]] }]);
    const { defects } = await run(d, [answer(d, [item(d, 3), item(d, 4)])], transports(() => finding('SHOWN')));
    assert.match(defects[0].reason, new RegExp(`is 3, which is more than two\\. line 3 was laid in \\[${R}2\\] and \\[${R}3\\]; your item takes up \\[${R}2\\] only\\.`));
  });
}

// --- the Central Enforcer reads beside the judges' sheets (Walls 19248 A 4, 19262 A and D, 19263 B 3) ---
const READS_EARLY = 'CENTRAL_ENFORCER_READS_EARLY_ENABLED';
const NOTES_OFF = 'AUDIT_NOTES_OFF_PAGES_ENABLED';
/** From the judges' sheets (one judge, already given) to the end of the step of the Central Enforcer and of the check that waited. */
async function readBeside(d: D, early: string, o: { took?: number; fail?: boolean; firstIs?: { text: string; finish_reason: string }; lose?: (r: LlmCallRequest) => Error | null; change?: (c: DebateCheckpoint) => DebateCheckpoint } = {}) {
  process.env[READS_EARLY] = early;
  const notesOff = process.env[NOTES_OFF];
  process.env[NOTES_OFF] = 'true';
  const cp = JSON.parse(JSON.stringify(d.cp)) as DebateCheckpoint;
  cp.request.bad_testimony_dashboard = { ...cp.request.bad_testimony_dashboard, readingsEnabled: true, noticeEnabled: true, twoCallJudgesEnabled: true, violationStatementsEnabled: true } as never;
  cp.bad_testimony_dashboard!.config = { ...cp.bad_testimony_dashboard!.config, ...cp.request.bad_testimony_dashboard } as never;
  cp.panel_judgments = [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, raw_text: '{}', verdict_tag: 'HELD', verdict_ledger: { links: [], answer_checks: [], collisions: [] } }] as never;
  // The Central Enforcer does not approve its own override: the second enforcer is seated, as in every debate.
  cp.seats = { ...cp.seats, enforcer2: { seat: 'ember11', fam: 'meta', api_model: 'meta/muse-ember-1.1', active: true } } as never;
  cp.stage_cursor = 'PANEL_JUDGING_CALL2';
  const asked: LlmCallRequest[] = [];
  const real = Date.now;
  let now = real();
  Date.now = () => now;
  const start = now;
  const REPLY = JSON.stringify({ items: [{ id: d.id, kind: 'link', grade: 'STANDS', layers: LAYERS , reason: 'The rows laid carry the link.' }], concede_answers: [{ id: d.id, answer: 'OVERRIDE', counts: [item(d, 3), item(d, 4)], lines: ['x', 'x'], layers: LAYERS }] });
  let failed = false;
  const t = transports(r => {
    if (!/^WAVE_BJ_CENTRAL_ENFORCER$/.test(r.stage)) return o.lose?.(r) ?? finding('SHOWN');
    if (o.fail && !failed) { failed = true; return new Error('no reply'); }
    now += o.took ?? 0;
    return REPLY;
  }, asked);
  if (o.firstIs) {
    const call = t.llm.call.bind(t.llm);
    let given = false;
    t.llm.call = async req => {
      const res = await call(req);
      if (given || !/^WAVE_BJ_CENTRAL_ENFORCER$/.test(req.stage)) return res;
      given = true;
      return { ...res, ...o.firstIs };
    };
  }
  try {
    const first = await stagePanelJudgingCall2(cp, t);
    const atSheets = asked.map(r => r.stage);
    now += 1000;
    const second = await stageEnforcers({ ...(o.change ? o.change(first) : first), stage_cursor: 'ENFORCERS' }, t);
    const last = overrideChecksWait(second) ? await stagePanelOverrideCheck({ ...second, override_check_resume: second.stage_cursor }, t) : second;
    return { first, second, last, asked, atSheets, start };
  } finally {
    Date.now = real;
    delete process.env[READS_EARLY];
    notesOff === undefined ? delete process.env[NOTES_OFF] : (process.env[NOTES_OFF] = notesOff);
  }
}
const plainRecord = (c: DebateCheckpoint) => JSON.parse(JSON.stringify({ ...c, call_costs: null }, (k, v) => (/(^at|_at|_ms)$/.test(k) ? null : k === 'cure_reason' ? String(v).replace(/in \d+ms/, '') : v)));
const requests = (asked: LlmCallRequest[]) => asked.map(r => JSON.stringify([r.stage, r.seat, r.model, r.messages])).sort();
const isCentral = (s: string): boolean => /^WAVE_BJ_CENTRAL_ENFORCER$/.test(s);

on('TA-19: the reading beside the sheets, added in its own step: the same requests, its approvers too, and the same record', async () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    for (const took of [0, 650_000]) {
      const d = byCount(side);
      const off = await readBeside(d, 'false', { took });
      const early = await readBeside(d, 'true', { took });
      assert.equal(off.atSheets.length, 0);
      assert.ok(early.atSheets.some(isCentral));
      assert.ok(asks(early.asked).length === 4, 'both approvers were asked');
      // Out of time in the reading, the approvers are asked in the check after its own step, never after the sheets.
      assert.equal(overrideChecksWait(early.first), false);
      assert.equal(overrideChecksWait(early.second), took > 0);
      assert.equal(early.atSheets.some(s => /_ASK/.test(s)), took === 0);
      // Until its own step nothing of it stands where a judge or a count reads.
      assert.deepEqual(early.first.bad_testimony_dashboard, off.first.bad_testimony_dashboard);
      assert.equal(early.first.central_enforcer_ref ?? null, null);
      assert.deepEqual(requests(early.asked), requests(off.asked));
      assert.deepEqual(plainRecord(early.last), plainRecord(off.last));
      assert.equal(early.last.call_costs.length, early.asked.length);
      // It has the time of the step it runs in, and no more.
      for (const r of early.asked.filter(x => early.atSheets.includes(x.stage) && isCentral(x.stage))) assert.ok(r.stepDeadlineMs! <= early.start + 720_000);
    }
  }
});

on('TA-20: a reading that failed holds nothing and is made in its own step; its cost row stays', async () => {
  const d = byCount('DEFENDER');
  const off = await readBeside(d, 'false');
  const r = await readBeside(d, 'true', { fail: true });
  assert.equal(r.first.early_central_enforcer!.changes, null);
  assert.equal(r.asked.filter(x => isCentral(x.stage)).length, 2);
  assert.deepEqual(plainRecord(r.last), plainRecord(off.last));
  assert.equal(r.last.call_costs.length, r.asked.length);
});

on('TA-21: where the page or the seat has changed since, the reading held is not used and is made again', async () => {
  const note = (c: DebateCheckpoint): DebateCheckpoint => ({ ...c, bad_testimony_dashboard: { ...c.bad_testimony_dashboard!, keystone_grants_entries: [], phase2_reading_notes: ['x'] } as never });
  const round = (c: DebateCheckpoint): DebateCheckpoint => ({ ...note(c), rounds: { ...c.rounds, CR3: `${c.rounds.CR3}\nOne line more.` } });
  const seat = (c: DebateCheckpoint): DebateCheckpoint => ({ ...c, seats: { ...c.seats!, enforcer: { ...c.seats!.enforcer!, seat: 'other' } } });
  for (const [change, times] of [[(c: DebateCheckpoint) => c, 1], [round, 2], [seat, 2]] as const) {
    const d = byCount('DEFENDER');
    const r = await readBeside(d, 'true', { change });
    assert.equal(r.asked.filter(x => isCentral(x.stage)).length, times);
    assert.equal(r.last.early_central_enforcer, undefined);
    assert.equal(r.last.call_costs.length, r.asked.length);
  }
});

on('TA-22: a poor early reading (cut short, unreadable, without items) is thrown away and made in its own step', async () => {
  const items = JSON.stringify({ items: [{ id: 'D1', kind: 'link', grade: 'STANDS', layers: LAYERS , reason: 'The rows laid carry the link.' }], concede_answers: [] });
  for (const firstIs of [{ text: items, finish_reason: 'length' }, { text: 'I cannot read it.', finish_reason: 'stop' }, { text: '{"items":[],"concede_answers":[]}', finish_reason: 'stop' }]) {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      const d = byCount(side);
      const off = await readBeside(d, 'false');
      const r = await readBeside(d, 'true', { firstIs });
      assert.equal(r.first.early_central_enforcer!.changes, null, firstIs.text);
      assert.equal(r.asked.filter(x => isCentral(x.stage)).length, 2);
      assert.deepEqual(plainRecord(r.last), plainRecord(off.last));
      assert.equal(r.last.call_costs.length, r.asked.length);
    }
  }
});

on('TA-23: with the notes of the audits still on the page, the Central Enforcer does not read early', async () => {
  const notes = process.env[NOTES_OFF];
  process.env[READS_EARLY] = 'true';
  try {
    for (const v of ['false', 'true']) {
      process.env[NOTES_OFF] = v;
      assert.equal(centralEnforcerReadsEarlyEnabled(), v === 'true');
    }
  } finally {
    delete process.env[READS_EARLY];
    notes === undefined ? delete process.env[NOTES_OFF] : (process.env[NOTES_OFF] = notes);
  }
});

on('TA-24: where one of two readers of an override is lost and the other answers, or the clock takes the call, the early reading stays; where none answers it is made again', async () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    for (const [lost, why, kept] of [[['btd_admin'], 'HTTP 500', true], [['btd_admin', 'btd_backup'], 'step_deadline_exceeded', true], [['btd_admin', 'btd_backup'], 'HTTP 500', false]] as const) {
      const d = byCount(side);
      const r = await readBeside(d, 'true', { lose: q => ((lost as readonly string[]).includes(q.seat) ? new Error(why) : null) });
      const what = `${side} ${lost.join()} ${why}`;
      assert.equal(r.first.early_central_enforcer!.changes !== null, kept, what);
      assert.equal(r.asked.filter(x => isCentral(x.stage)).length, kept ? 1 : 2, what);
      assert.equal(overrideChecksWait(r.second), why === 'step_deadline_exceeded', what);
      assert.equal(r.last.call_costs.length, r.asked.length, what);
    }
  }
});
