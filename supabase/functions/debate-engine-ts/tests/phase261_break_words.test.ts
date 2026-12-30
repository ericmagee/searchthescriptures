/**
 * Phase 261: ROWS OF A BREAK and THE TEST SHOWN (Wall 20325 A to E, 20327 A, 20332 A 2). Off: no page and no check
 * changes. On: the words stand in every place named, and a link struck as circular without its statement is sent back.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { putBuildsToWork } from '../../../../vercel-dashboard/lib/working_builds.ts';
import { reasonIsCircular, struckAsCircular } from '../core/break_words.ts';
import { circularGroundStatementRule, gradeWordsWithGround } from '../core/circular_ground.ts';
import { judgeStatementRule, statementToo } from '../core/answer_check_condition.ts';
import {
  applyJudgeLayersSendBackReply,
  applyJudgeOversightAnswers,
  applyReconsiderationAndOversight,
  applyTempLayerStatementReply,
  findJudgeDecisionsMissingLayers,
  parseJudgeLayersSendBackReply,
  resolveValidatedReconAcceptGrade,
} from '../core/verdict_ledger.ts';
import type { CanonicalChecklist, VerdictLedger } from '../core/verdict_ledger.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildPhase2OversightFindingPrompt,
  buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages,
  buildVerdictLedgerRetryUserPrompt,
} from '../prompts/panel_prompts.ts';
import { stagePanelV2ViolationReply } from '../orchestrator/stages_panel.ts';

const SETTING = 'UNDECIDED_PRESSES_FINAL_ENABLED';
const DRAFT3 = 'CIRCULAR_RULE_DRAFT3_ENABLED';

/** The settings of a deployed version, with this one on or stopped. */
function asLive<T>(on: boolean, fn: () => T, more: Record<string, string> = {}): T {
  const saved = { ...process.env };
  try {
    putBuildsToWork(process.env);
    process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
    process.env[SETTING] = String(on);
    process.env.CIRCULAR_THREE_CHECKS_ENABLED = process.env.DECLARED_ACT_ENABLED = ''; // draft 3 and the three checks never run together
    Object.assign(process.env, more);
    return fn();
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
}

const ROUNDS: Record<string, string> = {
  CR1: '[CR1]\nDECLARED CHAIN:\nD1: Romans 1:3 "made of the seed of David according to the flesh"\nD2: Matthew 1:16 "Joseph the husband of Mary, of whom was born Jesus"',
  DR1: '[DR1]\nDECLARED CHAIN:\nC1: Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
  CR2: '[CR2]\nPRESSED WITH: Matthew 1:20',
  DR2: '[DR2]\nPRESSED WITH: Romans 1:3',
  CR3: '[CR3]\nANSWER TO Matthew 1:20: the row names the Holy Ghost and names no man.',
  DR3: '[DR3]\nANSWER TO Romans 1:3: the row names the seed of David.',
  CR4: '[CR4]\nThe close.',
  DR4: '[DR4]\nThe close.',
};
const CHECKLIST: CanonicalChecklist = {
  defender_links: [
    { id: 'D1', text: 'seed of David according to the flesh', is_keystone: false },
    { id: 'D2', text: 'Joseph the husband of Mary', is_keystone: true },
  ],
  challenger_links: [{ id: 'C1', text: 'conceived of the Holy Ghost', is_keystone: true }],
  pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', target_link: 'D1' }],
  collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20' }],
} as unknown as CanonicalChecklist;

const LAYERS = {
  l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
  l2: 'seed: G4690, something sown',
  l3: 'Matthew 1:16 "Joseph the husband of Mary, of whom was born Jesus"',
  links: { l1: 'the row names the seed', l2: 'the word names what is sown', l3: 'the row names the husband' },
  l4: 'the step rests on what it sets out to show',
};
const textOf = (m: Array<{ content: unknown }>): string => m.map(x => (typeof x.content === 'string' ? x.content : JSON.stringify(x.content))).join('\n');
const FINDING = [{ item_id: 'P1', kind: 'collision', current_grade: 'DEFENDER_LINK_BROKEN', verdict: 'VETO', reason: 'r', layers: LAYERS }] as never;
const pages = (): Record<string, string> => ({
  judge: textOf(buildVerdictLedgerJudgeMessages({ rounds: ROUNDS, judgesLayersRuleEnabled: true } as never, CHECKLIST) as never),
  sendBack: buildVerdictLedgerRetryUserPrompt([{ item_id: 'P1', code: 'MISSING_FOUR_PARTS', reason: 'P1: missing' }] as never),
  enforcer: textOf(buildCentralEnforcerMessages(ROUNDS, CHECKLIST) as never),
  recon: buildReconsiderationUserPrompt([], false, false),
  finding: buildPhase2OversightFindingPrompt(FINDING),
  oversight: textOf(buildFinalOversightMessages(ROUNDS, [], [], null) as never),
});
const count = (text: string, words: string): number => text.split(words).length - 1;
const DEFINITION =
  'An answer says how the verse agrees with the link, or why it does not speak against it; a verse only quoted is not yet answered.';

test('BW-1: ROWS OF A BREAK stands in every place named with the setting on, and nowhere with it off', () => {
  const off = asLive(false, pages);
  for (const [k, t] of Object.entries(off)) assert.ok(!/ROWS OF A BREAK|the TEST, shown|leaves unmet an answer/.test(t), k);
  const on = asLive(true, pages);
  assert.equal(count(on.judge, DEFINITION), 1);
  assert.ok(on.judge.includes('`why_not_fit` gives its reference') && on.judge.includes('the collision is graded again by Commitment 7.'));
  assert.equal(count(on.enforcer, DEFINITION), 1);
  assert.ok(on.enforcer.includes('`reason` gives its reference') && on.enforcer.includes('the item is graded again.'));
  assert.ok(on.sendBack.includes('`why_not_fit`, which meets ROWS OF A BREAK, and `layers`'));
  assert.ok(on.recon.includes('why quoted answer fails to fit pressed_verse, by ROWS OF A BREAK (required'));
  assert.ok(on.finding.includes('"why_not_fit":"<on a corrected break, by ROWS OF A BREAK, else null>"'));
  assert.equal(count(on.oversight, 'VETO a break whose `why_not_fit` leaves unmet an answer that side gave'), 1);
});

test('BW-2: THE TEST SHOWN stands on the pages, and draft 3 of the circular rule, which has no TEST, takes it out', () => {
  const read = () => ({ grade: gradeWordsWithGround('Quote the circular step in `reason`.'), first: circularGroundStatementRule(), rule: judgeStatementRule(), again: statementToo(), sheet: pages().judge });
  const on = asLive(true, read);
  assert.ok(on.grade.includes("On a judge's sheet the entry also carries `statement`, which shows the TEST"));
  assert.ok(on.grade.endsWith('The grade of one link is no ground against another.'));
  assert.ok(on.first.endsWith('and says why, read together, they do not support the step.'));
  assert.ok(on.rule.endsWith('so has a link that gives a `reason`; a link struck as circular gives both.'));
  assert.ok(on.again.includes('both on a link struck as circular'));
  assert.ok(on.sheet.includes('"statement":"<on a link struck as circular: the TEST, shown>","status":"UNFOOTED_L4"'));
  for (const [on1, more] of [[false, {}], [true, { [DRAFT3]: 'true' }]] as const) {
    const t = Object.values(asLive(on1, read, more)).join('\n');
    assert.ok(!/shows the TEST|the TEST, shown|struck as circular|read together, they do not support the step/.test(t));
  }
});

const ledgerWith = (id: string, reason: string, statement?: string, status = 'UNFOOTED_L4'): VerdictLedger =>
  ({
    links: [{ id, side: id.startsWith('C') ? 'CHALLENGER' : 'DEFENDER', status, reason, layers: { ...LAYERS, ...(statement ? { statement } : {}) } }],
    answer_checks: [],
    collisions: [],
  }) as unknown as VerdictLedger;
const CIRCULAR = 'CIRCULAR: [CR1] "the seed is his, because it is his" takes the matter in dispute as given.';
const TEST_SHOWN = 'With its own answer set aside, Romans 1:3 is left, and it does not name the father.';
const lacks = (l: VerdictLedger): string[] => findJudgeDecisionsMissingLayers(l, { consequenceEnabled: true }).filter(m => m.codes.includes('MISSING_STATEMENT')).map(m => m.id);

test('BW-3: a link struck as circular is not excused from its statement by its reason, both sides alike', () => {
  for (const id of ['D1', 'C1']) {
    assert.deepEqual(asLive(false, () => lacks(ledgerWith(id, CIRCULAR))), []);
    assert.deepEqual(asLive(true, () => lacks(ledgerWith(id, CIRCULAR)), { [DRAFT3]: 'true' }), []);
    assert.deepEqual(asLive(true, () => lacks(ledgerWith(id, CIRCULAR))), [id]);
    assert.deepEqual(asLive(true, () => lacks(ledgerWith(id, CIRCULAR, TEST_SHOWN))), []);
    // A strike on another ground keeps its reason as its statement, and so does a link that stands.
    assert.deepEqual(asLive(true, () => lacks(ledgerWith(id, 'The [L3] rows do not support the [L4]; the step is not circular.'))), []);
    assert.deepEqual(asLive(true, () => lacks(ledgerWith(id, CIRCULAR, undefined, 'STANDS'))), []);
  }
});

test('BW-4: the statement that comes back stands beside the reason; a reason sent again does not take its place', () => {
  asLive(true, () => {
    const back = (item: Record<string, unknown>) => {
      const ledger = ledgerWith('D1', CIRCULAR);
      return applyJudgeLayersSendBackReply({
        seat: 'judge', ledger, missingItems: findJudgeDecisionsMissingLayers(ledger, { consequenceEnabled: true }), rawReply: JSON.stringify({ items: [item] }), consequenceEnabled: true,
      });
    };
    const whole = back({ id: 'D1', statement: TEST_SHOWN });
    assert.deepEqual(whole.report.still_missing_ids, []);
    assert.equal(whole.ledger.links[0].reason, CIRCULAR);
    assert.equal(whole.ledger.links[0].layers?.statement, TEST_SHOWN);
    assert.equal(whole.ledger.links[0].status, 'UNFOOTED_L4');
    assert.deepEqual(back({ id: 'D1', reason: CIRCULAR, layers: LAYERS }).report.still_missing_ids, ['D1']);
    // On a press the reason is the statement, as before.
    assert.ok(parseJudgeLayersSendBackReply(JSON.stringify({ items: [{ id: 'P1', layers: LAYERS, reason: CIRCULAR }] })).get('P1')?.statement);
  });
});

test('BW-5: at Reconsideration a circular strike is taken only with its statement', () => {
  const ref = { item_id: 'D1', kind: 'link', grade: 'UNFOOTED_L4' } as never;
  const reply = (statement?: string) => ({ item_id: 'D1', action: 'ACCEPT', new_grade: 'UNFOOTED_L4', reason: CIRCULAR, layers: { ...LAYERS, ...(statement ? { statement } : {}) } }) as never;
  assert.equal(asLive(false, () => resolveValidatedReconAcceptGrade(reply(), ref)), 'UNFOOTED_L4');
  assert.equal(asLive(true, () => resolveValidatedReconAcceptGrade(reply(), ref)), null);
  assert.equal(asLive(true, () => resolveValidatedReconAcceptGrade(reply(TEST_SHOWN), ref)), 'UNFOOTED_L4');
});

test('BW-7: where sheets have no `statement`, the circular rule asks for none and no strike lacks one', () => {
  const off = { DECISION_STATEMENTS_ENABLED: 'false' };
  const all = asLive(true, () => [gradeWordsWithGround('Quote the circular step in `reason`.'), pages().judge, pages().sendBack].join('\n'), off);
  assert.ok(!all.includes('`statement`') && !all.includes('the TEST, shown'));
  assert.deepEqual(asLive(true, () => lacks(ledgerWith('D1', CIRCULAR)), off), []);
});

const SAID = { ...LAYERS, statement: 'The rows in these layers lead to this decision.' };
/** One link struck, its press answered with a miss, and the press left undecided without its ground. */
const openSheet = (link: string, v: string, side: string): VerdictLedger =>
  ({
    links: [{ id: link, side, status: 'UNFOOTED_L4', reason: 'The [L3] rows do not support the [L4].', layers: SAID }],
    answer_checks: [{ id: v, side, verse: 'Matthew 1:20', grade: 'MISSES', quoted_answer: 'the row names the Holy Ghost', layers: SAID }],
    collisions: [{ id: 'P1', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'DEFENDER' ? null : link, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED', reason: 'Both readings are open.', layers: LAYERS }],
  }) as unknown as VerdictLedger;
const SIDES = [['D1', 'DEFENDER', 'CR3'], ['C1', 'CHALLENGER', 'DR3']] as const;
const recordOf = (link: string, side: string, round: string) => ({
  rounds: { ...ROUNDS, [round]: `[${round}]\nANSWER TO Matthew 1:20: the row names the Holy Ghost and names no man.` },
  checklist: {
    ...CHECKLIST,
    pressed_verses: [{ id: 'V1', side, verse: 'Matthew 1:20', target_link: link }],
    collisions: [{ id: 'P1', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'DEFENDER' ? null : link, verse: 'Matthew 1:20' }],
  },
});
/** The same sheet with its answer met and its press standing. */
const standing = (link: string, side: string): VerdictLedger => {
  const l = openSheet(link, 'V1', side);
  l.collisions[0].grade = 'STANDS' as never;
  l.answer_checks[0].grade = 'MEETS' as never;
  return l;
};

test('BW-8: a press that stands undecided after its one return refuses no correction of another item, both sides alike', () => {
  for (const [link, side, round] of SIDES) {
    const ctx = recordOf(link, side, round) as never;
    const find = (item_id: string, kind: string, current_grade: string) => ({ seat: 's', item_id, kind, current_grade, verdict: 'VETO', reason: 'r', layers: LAYERS });
    const words = `[${round}] "the row names the Holy Ghost and names no man" meets the press.`;
    const oversight = () =>
      applyJudgeOversightAnswers(
        openSheet(link, 'V1', side),
        [find('V1', 'answer_check', 'MISSES'), find(link, 'link', 'UNFOOTED_L4')] as never,
        [{ item_id: 'V1', answer: 'CORRECTED', grade: 'MEETS', words }, { item_id: link, answer: 'CORRECTED', grade: 'STANDS', words, layers: LAYERS }] as never,
        ctx,
      ).corrected_ids;
    assert.deepEqual(asLive(false, oversight), ['V1', link]);
    assert.deepEqual(asLive(true, oversight), ['V1', link]);
    // Beside a correction that is refused for its own fault, the sound one still enters.
    const two = openSheet(link, 'V1', side);
    two.collisions.push({ ...two.collisions[0], id: 'P2', grade: 'STANDS' as never });
    const both = { ...recordOf(link, side, round) };
    both.checklist = { ...both.checklist, collisions: [both.checklist.collisions[0], { ...both.checklist.collisions[0], id: 'P2' }] };
    const mixed = asLive(true, () =>
      applyJudgeOversightAnswers(two, [find('V1', 'answer_check', 'MISSES'), find('P2', 'collision', 'STANDS')] as never, [{ item_id: 'V1', answer: 'CORRECTED', grade: 'MEETS', words }, { item_id: 'P2', answer: 'CORRECTED', grade: 'UNDERDETERMINED', words: 'Both readings are open.', layers: LAYERS }] as never, both as never),
    );
    assert.deepEqual([mixed.corrected_ids, mixed.form_invalid_items.map(x => x.item_id)], [['V1'], ['P2']]);
    const recon = (item_id: string, kind: string, grade: string, from: VerdictLedger) =>
      applyReconsiderationAndOversight(from, 's', { items: [{ id: item_id, kind, grade, layers: LAYERS, reason: 'r' }] } as never, [{ item_id, action: 'ACCEPT', new_grade: grade, reason: words, layers: LAYERS }] as never, [], undefined, ctx).applied;
    assert.equal(asLive(true, () => recon('V1', 'answer_check', 'MEETS', openSheet(link, 'V1', side))), 1);
    // A correction that itself leaves the press undecided without a ground is refused, as before.
    const stands = standing(link, side);
    assert.equal(asLive(true, () => recon('P1', 'collision', 'UNDERDETERMINED', stands)), 0);
    assert.equal(asLive(false, () => recon('P1', 'collision', 'UNDERDETERMINED', stands)), 1);
  }
});

test('BW-9: the same for the layer statements: an answer, a link beside it, and the press itself', () => {
  for (const [link, side, round] of SIDES) {
    const { rounds, checklist } = recordOf(link, side, round);
    const run = (ledger: VerdictLedger, target: Record<string, unknown>, reply: Record<string, unknown>) =>
      asLive(true, () => applyTempLayerStatementReply({ seat: 's', ledger, targets: [{ side, link_label: link, verse: 'Matthew 1:20', ...target }] as never, targetVerses: ['Matthew 1:20'], rawReply: JSON.stringify(reply), rounds, checklist: checklist as never })).ledger;
    const quoted_answer = 'the row names the Holy Ghost and names no man';
    const answer = run(openSheet(link, 'V1', side), { id: 'V1', kind: 'answer_check', first_grade: 'MISSES' }, {
      statements: [{ id: 'V1', quoted_answer, grade: 'MEETS', layers: LAYERS }],
      coupled_changes: { links: [{ id: link, status: 'STANDS', layers: LAYERS, reason: 'The rows lead to the step.' }] },
    });
    assert.deepEqual([answer.answer_checks[0].grade, answer.links[0].status, answer.collisions[0].grade], ['MEETS', 'STANDS', 'UNDERDETERMINED']);
    const press = { statements: [{ id: 'P1', quoted_answer, grade: 'UNDERDETERMINED', layers: LAYERS, reason: 'Both readings are open.' }] };
    assert.equal(run(standing(link, side), { id: 'P1', kind: 'collision', first_grade: 'STANDS' }, press).collisions[0].grade, 'STANDS');
    const coupled = run(standing(link, side), { id: 'V1', kind: 'answer_check', first_grade: 'MEETS' }, {
      statements: [{ id: 'V1', quoted_answer, grade: 'MEETS', layers: LAYERS }],
      coupled_changes: { collisions: [{ id: 'P1', grade: 'UNDERDETERMINED', layers: LAYERS, reason: 'Both readings are open.' }] },
    });
    assert.equal(coupled.collisions[0].grade, 'STANDS');
  }
});

test('BW-10: the same for the answer to a violation', async () => {
  const saved = { ...process.env };
  try {
    putBuildsToWork(process.env);
    process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
    for (const [link, side, round] of SIDES) {
      const { rounds, checklist } = recordOf(link, side, round);
      const play = async (ledger: VerdictLedger, item_id: string, reply: Record<string, unknown>): Promise<VerdictLedger> => {
        const violation = { num: 1, seat: 'sol', source: 'P6_READING', kind: 'outside', commitment: 2, commitment_sentence: 'Commitment 2.', own_words: 'q', what_it_did: `a grade on ${item_id}`, why_breaks_rule: 'It breaks Commitment 2.', layers: null, item_id, judge_action: 'DID NOT ANSWER' };
        const cp = {
          run_token: 't', topic: 'T', rounds, canonical_checklist: checklist, call_costs: [], enforcer_log: [], stage_cursor: 'PANEL_V2_VIOLATION_REPLY',
          request: { topic: 'T', bad_testimony_dashboard: { enabled: true, violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true } },
          bad_testimony_dashboard: { entries: [], phase2_judge_violations: { sol: [violation] } },
          panel_judgments: [{ seat: 'sol', removed: false, api_model: 'm', fam: 'openai', raw_text: '{}', verdict_ledger: ledger, conversation_messages: [{ role: 'system', content: 's' }] }],
        };
        const text = JSON.stringify({ violation_answers: [{ num: 1, answer: 'CORRECTED', words: 'The grade is corrected.' }], ...reply });
        const db = { readVersesByRefs: async () => [] };
        return (await stagePanelV2ViolationReply(cp as never, { db, llm: { call: async () => ({ text, ms: 1 }) } } as never)).panel_judgments[0].verdict_ledger!;
      };
      const met = { ...openSheet(link, 'V1', side).answer_checks[0], grade: 'MEETS', layers: undefined, statement: `[${round}] "the row names the Holy Ghost and names no man" meets the press.` };
      assert.equal((await play(openSheet(link, 'V1', side), 'V1', { answer_checks: [met] })).answer_checks[0].grade, 'MEETS');
      const open = { ...openSheet(link, 'V1', side).collisions[0] };
      assert.equal((await play(standing(link, side), 'P1', { collisions: [open] })).collisions[0].grade, 'STANDS');
    }
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test('BW-6: the word stands at the beginning of the reason, marks before it left out', () => {
  asLive(true, () => {
    for (const r of ['CIRCULAR. x', '**CIRCULAR**: x', '"Circular: x', '[CIRCULAR] x']) assert.ok(reasonIsCircular(r), r);
    for (const r of ['The step is CIRCULAR', 'NOT CIRCULAR', 'CIRCULARITY is not shown', '', undefined]) assert.ok(!reasonIsCircular(r), String(r));
    assert.ok(!struckAsCircular('CONCEDED', 'CIRCULAR: x') && struckAsCircular('UNFOOTED_L4 (circular)', 'CIRCULAR: x'));
  });
});
