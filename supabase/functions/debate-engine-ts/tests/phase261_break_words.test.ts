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

const SETTING = 'UNDECIDED_PRESSES_FINAL_ENABLED';
const DRAFT3 = 'CIRCULAR_RULE_DRAFT3_ENABLED';

/** The settings of a deployed version, with this one on or stopped. */
function asLive<T>(on: boolean, fn: () => T, more: Record<string, string> = {}): T {
  const saved = { ...process.env };
  try {
    putBuildsToWork(process.env);
    process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
    process.env[SETTING] = String(on);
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

test('BW-6: the word stands at the beginning of the reason, marks before it left out', () => {
  asLive(true, () => {
    for (const r of ['CIRCULAR. x', '**CIRCULAR**: x', '"Circular: x', '[CIRCULAR] x']) assert.ok(reasonIsCircular(r), r);
    for (const r of ['The step is CIRCULAR', 'NOT CIRCULAR', 'CIRCULARITY is not shown', '', undefined]) assert.ok(!reasonIsCircular(r), String(r));
    assert.ok(!struckAsCircular('CONCEDED', 'CIRCULAR: x') && struckAsCircular('UNFOOTED_L4 (circular)', 'CIRCULAR: x'));
  });
});
