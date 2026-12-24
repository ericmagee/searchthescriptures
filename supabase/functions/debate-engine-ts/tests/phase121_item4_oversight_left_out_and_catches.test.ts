import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyJudgeOversightAnswers,
  deriveSeatOutcome,
  findTempLayerStatementTargets,
  type CanonicalChecklist,
  type FourLayers,
  type OversightPendingFinding,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { stagePanelOversightAnswers } from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildPhase2OversightFindingPrompt,
  buildReconsiderationUserPrompt,
} from '../prompts/panel_prompts.ts';

function withConseqSwitch<T>(val: string | undefined, fn: () => T): T {
  const prev = process.env.JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED;
  if (val === undefined) delete process.env.JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED;
  else process.env.JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED = val;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED;
    else process.env.JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED = prev;
  }
}

const GOOD_LAYERS: FourLayers = {
  l1: 'Matthew 1:19 "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."',
  l2: 'NOT LAID',
  l3: 'Hebrews 6:6 "seeing they crucify to themselves the Son of God afresh, and put him to an open shame."',
  links: {
    l1: 'Matthew 1:19 names Joseph her husband and states his purpose.',
    l3: 'Hebrews 6:6 uses the same public-shame word.',
  },
  l4: 'The quoted rows keep the stated link open.',
};

const MATT_1_19 =
  'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.';
const HEB_6_6 =
  'If they shall fall away, to renew them again unto repentance; seeing they crucify to themselves the Son of God afresh, and put him to an open shame.';
const LUKE_1_34 = 'Then said Mary unto the angel, How shall this be, seeing I know not a man?';
const ROM_1_3 = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: `D1: Joseph was Mary's husband. Matthew 1:19 "${MATT_1_19}" Hebrews 6:6 "${HEB_6_6}" Romans 1:3 "${ROM_1_3}"`,
  DR1: `C1: Mary asked how this shall be. Luke 1:34 "${LUKE_1_34}"`,
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'D1 claim', is_keystone: true }],
  challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'C1 claim', is_keystone: true }],
  pressed_verses: [
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:19' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Luke 1:34' },
  ],
  collisions: [
    { id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, premise: 1, verse: 'Matthew 1:19', verses: ['Matthew 1:19'] },
    { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'C1', premise: 1, verse: 'Luke 1:34', verses: ['Luke 1:34'] },
  ],
};

function makeStageFixture(findings: OversightPendingFinding[]): DebateCheckpoint {
  const ledger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: GOOD_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: GOOD_LAYERS },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:19', grade: 'MEETS', layers: GOOD_LAYERS },
      { id: 'V2', side: 'CHALLENGER', verse: 'Luke 1:34', grade: 'MEETS', layers: GOOD_LAYERS },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:19', grade: 'UNDERDETERMINED', layers: GOOD_LAYERS },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Luke 1:34', grade: 'UNDERDETERMINED', layers: GOOD_LAYERS },
    ],
  };
  const derived = deriveSeatOutcome(ledger);
  const outcome: JudgeSeatOutcome = {
    seat: 'sol',
    role: 'panel',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    raw_text: 'HELD',
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: derived.conceded_links,
    challenger_conceded_links: derived.challenger_conceded_links,
    engine_result_word: derived.result_word,
    verdict_ledger: ledger,
    derived_outcome: derived,
    conversation_messages: [{ role: 'system', content: 'sys' }],
  };
  return {
    run_token: 'ODV1-item4',
    stage_cursor: 'PANEL_OVERSIGHT_ANSWERS',
    request: {
      topic: 'Test topic',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        violationStatementsEnabled: true,
        oversightFindingsToJudgeOnly: true,
      },
    },
    flags: { lazy_accept: false },
    rounds: SAMPLE_ROUNDS,
    canonical_checklist: SAMPLE_CHECKLIST,
    panel_judgments: [outcome],
    call_costs: [],
    enforcer_log: [],
    stage_times: {},
    bad_testimony_dashboard: {
      enabled: true,
      config: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        acknowledgmentEnabled: false,
        phase2Enabled: true,
        violationStatementsEnabled: true,
        oversightFindingsToJudgeOnly: true,
      },
      phase2_oversight_pending_findings: { sol: findings },
    },
    seats: {
      judges: [{ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', active: true }],
      alternates: [],
      enforcer: { seat: 'enforcer', fam: 'openai', api_model: 'gpt-6.2-sol', active: true },
      enforcer2: { seat: 'enforcer2', fam: 'openai', api_model: 'gpt-6.1-sol', active: true },
    },
  } as unknown as DebateCheckpoint;
}

const KJV_DB_MOCK = {
  async readVersesByRefs() {
    return [
      { book: 'Matthew', chapter: 1, verse: 19, text: MATT_1_19 },
      { book: 'Hebrews', chapter: 6, verse: 6, text: HEB_6_6 },
      { book: 'Luke', chapter: 1, verse: 34, text: LUKE_1_34 },
      { book: 'Romans', chapter: 1, verse: 3, text: ROM_1_3 },
    ];
  },
};

test('ITEM4-1 (WALL-17806 #4): KEPT with no layers / NOT LAID after served send-back is charged with NO LAYERS while vote stands (both sides)', async () => {
  const findings: OversightPendingFinding[] = [
    { seat: 'sol', item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check D1', layers: GOOD_LAYERS },
    { seat: 'sol', item_id: 'C1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check C1', layers: GOOD_LAYERS },
  ];
  const cp = makeStageFixture(findings);
  const stagesCalled: string[] = [];
  const transports = {
    db: KJV_DB_MOCK,
    llm: {
      async call(req: { stage: string }) {
        stagesCalled.push(req.stage);
        return {
          text: JSON.stringify({
            oversight_answers: [
              { item_id: 'D1', answer: 'KEPT', words: 'D1 holds.', layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NONE' } },
              { item_id: 'C1', answer: 'KEPT', words: 'C1 holds.', layers: null },
            ],
          }),
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const out = await stagePanelOversightAnswers(cp, transports);
  assert.deepEqual(stagesCalled, ['PANEL_OVERSIGHT_ANSWERS', 'PANEL_OVERSIGHT_ANSWERS_FORM_RETRY']);
  const viols = out.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
  assert.equal(viols.length, 2, 'Both Defender D1 and Challenger C1 NO LAYERS answers must be charged after served send-back');
  assert.deepEqual(viols.map(v => v.item_id), ['D1', 'C1']);
  for (const v of viols) {
    assert.equal(v.kind, 'unanswered_oversight_finding');
    assert.ok(v.what_it_did.includes('NO LAYERS'), `expected NO LAYERS in what_it_did: ${v.what_it_did}`);
    assert.ok(v.why_breaks_rule.includes('NO LAYERS'), `expected NO LAYERS in why_breaks_rule: ${v.why_breaks_rule}`);
  }
  // Vote stands unchanged on both sides
  const jOut = out.panel_judgments[0];
  assert.equal(jOut.verdict_ledger!.links.find(l => l.id === 'D1')!.status, 'STANDS');
  assert.equal(jOut.verdict_ledger!.links.find(l => l.id === 'C1')!.status, 'STANDS');
});

test('ITEM4-2 (WALL-17807 #1): unserved send-back (<15s remaining OR failed call) charges ZERO violation on both sides', async () => {
  const findings: OversightPendingFinding[] = [
    { seat: 'sol', item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check D1', layers: GOOD_LAYERS },
    { seat: 'sol', item_id: 'C1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check C1', layers: GOOD_LAYERS },
  ];

  // (a) Skipped with <15s remaining in step
  const origNow = Date.now;
  let fakeOffset = 0;
  Date.now = () => origNow() + fakeOffset;
  try {
    const cp = makeStageFixture(findings);
    const stagesCalled: string[] = [];
    const transports = {
      db: KJV_DB_MOCK,
      llm: {
        async call(req: { stage: string }) {
          stagesCalled.push(req.stage);
          // Advance clock past (stepDeadlineMs - 15_000) so <15s remain (budget is 720s -> 710s leaves 10s)
          fakeOffset = 710_000;
          return {
            text: JSON.stringify({
              oversight_answers: [
                { item_id: 'D1', answer: 'KEPT', words: 'D1 holds.', layers: null },
                { item_id: 'C1', answer: 'KEPT', words: 'C1 holds.', layers: null },
              ],
            }),
            prompt_tokens: 100,
            completion_tokens: 50,
            cost_usd: 0.001,
            finish_reason: 'stop',
          };
        },
      },
    } as unknown as OrchestratorTransports;

    const out = await stagePanelOversightAnswers(cp, transports);
    assert.deepEqual(stagesCalled, ['PANEL_OVERSIGHT_ANSWERS'], 'Retry must be skipped when <15s remain');
    const viols = out.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
    assert.equal(viols.length, 0, 'Unserved <15s send-back MUST charge 0 violations');
  } finally {
    Date.now = origNow;
  }

  // (b) Failed retry call
  const cpFail = makeStageFixture(findings);
  let callNum = 0;
  const transportsFail = {
    db: KJV_DB_MOCK,
    llm: {
      async call() {
        callNum++;
        if (callNum === 1) {
          return {
            text: JSON.stringify({
              oversight_answers: [
                { item_id: 'D1', answer: 'KEPT', words: 'D1 holds.', layers: null },
                { item_id: 'C1', answer: 'KEPT', words: 'C1 holds.', layers: null },
              ],
            }),
            prompt_tokens: 100,
            completion_tokens: 50,
            cost_usd: 0.001,
            finish_reason: 'stop',
          };
        }
        throw new Error('simulated retry transport failure');
      },
    },
  } as unknown as OrchestratorTransports;
  const outFail = await stagePanelOversightAnswers(cpFail, transportsFail);
  assert.equal((outFail.bad_testimony_dashboard?.phase2_judge_violations?.sol || []).length, 0, 'Failed send-back MUST charge 0 violations');
});

test('ITEM4-3 (WALL-17809 #5 + 17816 #1): KEPT with no words (even with valid layers) is LEFT_OUT and charged after served send-back (both sides)', async () => {
  const findings: OversightPendingFinding[] = [
    { seat: 'sol', item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check D1', layers: GOOD_LAYERS },
    { seat: 'sol', item_id: 'C1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check C1', layers: GOOD_LAYERS },
  ];
  const cp = makeStageFixture(findings);
  const transports = {
    db: KJV_DB_MOCK,
    llm: {
      async call() {
        return {
          text: JSON.stringify({
            oversight_answers: [
              { item_id: 'D1', answer: 'KEPT', words: '   ', layers: GOOD_LAYERS },
              { item_id: 'C1', answer: 'KEPT', words: '', layers: GOOD_LAYERS },
            ],
          }),
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const out = await stagePanelOversightAnswers(cp, transports);
  const viols = out.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
  assert.equal(viols.length, 2, 'KEPT with no words on both sides must be charged after served send-back');
  for (const v of viols) {
    assert.equal(v.kind, 'unanswered_oversight_finding');
    assert.ok(v.what_it_did.includes('NO WORDS'));
  }
});

test('ITEM4-4 (WALL-17811 #2 + 17813 + 17816 #1): two form-valid corrections refused by SHEET_CHECK charge ZERO violations and print NOT APPLIED with reason (both sides)', async () => {
  const findings: OversightPendingFinding[] = [
    { seat: 'sol', item_id: 'P1', kind: 'collision', current_grade: 'UNDERDETERMINED', verdict: 'VETO', reason: 'Check P1', layers: GOOD_LAYERS },
    { seat: 'sol', item_id: 'P2', kind: 'collision', current_grade: 'UNDERDETERMINED', verdict: 'VETO', reason: 'Check P2', layers: GOOD_LAYERS },
  ];
  const cp = makeStageFixture(findings);
  // Both corrections are form-valid (valid layers, valid closed grades, all 3 break fields),
  // but fail whole-sheet validateJudgeLedger (e.g. quoted_answer not verbatim in round / KJV mismatch) -> SHEET_CHECK!
  const makeSheetInvalidAnswers = () => [
    {
      item_id: 'P1',
      answer: 'CORRECTED' as const,
      grade: 'DEFENDER_LINK_BROKEN',
      pressed_verse: 'Matthew 1:19',
      quoted_answer: 'Fabricated quote not in CR1 round text.',
      why_not_fit: 'Does not fit Matthew 1:19.',
      words: 'Correcting P1.',
      layers: GOOD_LAYERS,
    },
    {
      item_id: 'P2',
      answer: 'CORRECTED' as const,
      grade: 'CHALLENGER_LINK_BROKEN',
      pressed_verse: 'Luke 1:34',
      quoted_answer: 'Fabricated quote not in DR1 round text.',
      why_not_fit: 'Does not fit Luke 1:34.',
      words: 'Correcting P2.',
      layers: GOOD_LAYERS,
    },
  ];

  // Unit check: applyJudgeOversightAnswers tags both as kind === 'SHEET_CHECK'
  const directRes = applyJudgeOversightAnswers(
    cp.panel_judgments[0].verdict_ledger!,
    findings,
    makeSheetInvalidAnswers(),
    { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST },
  );
  assert.equal(directRes.form_invalid_items.length, 2);
  for (const fi of directRes.form_invalid_items) {
    assert.equal(fi.kind, 'SHEET_CHECK', `${fi.item_id} whole-sheet refusal must be tagged SHEET_CHECK`);
  }

  // Stage check: even after served send-back, NEITHER is charged and BOTH print [NOT APPLIED: ...] beside vote
  const transports = {
    db: KJV_DB_MOCK,
    llm: {
      async call() {
        return {
          text: JSON.stringify({ oversight_answers: makeSheetInvalidAnswers() }),
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const out = await stagePanelOversightAnswers(cp, transports);
  const viols = out.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
  assert.equal(viols.length, 0, 'SHEET_CHECK refusals must NEVER be charged as judge violations');
  const savedAnswers = out.bad_testimony_dashboard?.phase2_oversight_answers?.sol || [];
  assert.equal(savedAnswers.length, 2);
  for (const a of savedAnswers) {
    assert.equal(a.not_applied, true, `${a.item_id} must be marked not_applied`);
    assert.ok(a.not_applied_reason && a.not_applied_reason.length > 0);
  }
  const rendered = out.panel_judgments[0].raw_text;
  assert.ok(rendered.includes('P1: CORRECTED -> DEFENDER_LINK_BROKEN [NOT APPLIED:'), 'P1 must print NOT APPLIED with reason beside vote');
  assert.ok(rendered.includes('P2: CORRECTED -> CHALLENGER_LINK_BROKEN [NOT APPLIED:'), 'P2 must print NOT APPLIED with reason beside vote');

  // Also test W1's exact cross-item two-corrections case (`WALL-17811 #2` / `17816 #1`):
  // Base ledger has valid V1=MISSES + P1=DEFENDER_LINK_BROKEN (no base defect).
  // Judge submits 2 sound corrections (V1 -> MEETS, C1 -> CONCEDED): V1 triggers cross-item
  // P1:INTERNAL_CONTRADICTION (outside validCorrections), so the whole-sheet check refuses BOTH V1 and C1.
  // BOTH must be tagged SHEET_CHECK -> ZERO violations charged and BOTH print [NOT APPLIED: ...].
  const crossCp = makeStageFixture([
    { seat: 'sol', item_id: 'V1', kind: 'answer_check', current_grade: 'MISSES', verdict: 'VETO', reason: 'Check V1', layers: GOOD_LAYERS },
    { seat: 'sol', item_id: 'C1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check C1', layers: GOOD_LAYERS },
  ]);
  const crossLedger = crossCp.panel_judgments[0].verdict_ledger!;
  crossLedger.answer_checks[0].grade = 'MISSES';
  crossLedger.collisions[0] = {
    id: 'P1',
    def_link: 'D1',
    chal_link: null,
    verse: 'Matthew 1:19',
    grade: 'DEFENDER_LINK_BROKEN',
    pressed_verse: 'Matthew 1:19',
    quoted_answer: `D1: Joseph was Mary's husband.`,
    why_not_fit: 'Does not answer Matthew 1:19.',
    layers: GOOD_LAYERS,
  };
  const crossTransports = {
    db: KJV_DB_MOCK,
    llm: {
      async call() {
        return {
          text: JSON.stringify({
            oversight_answers: [
              { item_id: 'V1', answer: 'CORRECTED', grade: 'MEETS', words: 'Correcting V1 to MEETS.', layers: GOOD_LAYERS },
              { item_id: 'C1', answer: 'CORRECTED', grade: 'CONCEDED', words: 'Correcting C1 to CONCEDED.', layers: GOOD_LAYERS },
            ],
          }),
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports;
  const crossOut = await stagePanelOversightAnswers(crossCp, crossTransports);
  assert.equal(
    (crossOut.bad_testimony_dashboard?.phase2_judge_violations?.sol || []).length,
    0,
    'W1 cross-item two-corrections SHEET_CHECK MUST charge 0 violations on BOTH V1 and C1',
  );
  const crossRendered = crossOut.panel_judgments[0].raw_text;
  assert.ok(crossRendered.includes('V1: CORRECTED -> MEETS [NOT APPLIED:'), 'V1 prints NOT APPLIED with reason');
  assert.ok(crossRendered.includes('C1: CORRECTED -> CONCEDED [NOT APPLIED:'), 'Sound C1 prints NOT APPLIED with reason and is NOT charged');
});

test('CATCH-A (WALL-17816 #2, verdict_ledger.ts:4795): findTempLayerStatementTargets rejects l4:"NONE" with switch OFF and checks links with switch ON', () => {
  const placeholderLedger: VerdictLedger = {
    links: [],
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Hebrews 7:14',
        grade: 'MEETS',
        layers: { l1: 'Hebrews 7:14 "For it is evident..."', l2: 'NOT LAID', l3: 'Numbers 1:2 "by the house of their fathers"', l4: 'NONE' },
      },
      {
        id: 'V2',
        side: 'CHALLENGER',
        verse: 'Numbers 1:2',
        grade: 'MEETS',
        layers: { l1: 'Numbers 1:2 "by the house of their fathers"', l2: 'NOT LAID', l3: 'Hebrews 7:14 "For it is evident..."', l4: 'Valid conclusion without links.' },
      },
    ],
    collisions: [],
  };

  const offTargets = withConseqSwitch(undefined, () => findTempLayerStatementTargets(placeholderLedger));
  assert.deepEqual(
    offTargets.map(t => t.id),
    ['V1'],
    'Switch OFF: l4:"NONE" (V1) is caught as target, while valid l4 without links (V2) passes',
  );

  const onTargets = withConseqSwitch('true', () => findTempLayerStatementTargets(placeholderLedger));
  assert.deepEqual(
    onTargets.map(t => t.id),
    ['V1', 'V2'],
    'Switch ON: both V1 (l4:"NONE") and V2 (missing links) are caught as targets',
  );
});

test('CATCH-B (WALL-17816 #3, panel_prompts.ts:1864 & 2029): links print in Oversight finding and Reconsideration ONLY when judges switch is ON (0-byte identical when OFF)', () => {
  const findingWithLinks: OversightPendingFinding = {
    seat: 'sol',
    item_id: 'P1',
    kind: 'collision',
    current_grade: 'UNDERDETERMINED',
    verdict: 'VETO',
    reason: 'Oversight reason',
    layers: GOOD_LAYERS,
  };
  const findingWithoutLinks: OversightPendingFinding = {
    ...findingWithLinks,
    layers: { l1: GOOD_LAYERS.l1, l2: GOOD_LAYERS.l2, l3: GOOD_LAYERS.l3, l4: GOOD_LAYERS.l4 },
  };

  const ovOffWith = withConseqSwitch(undefined, () => buildPhase2OversightFindingPrompt([findingWithLinks], true));
  const ovOffWithout = withConseqSwitch(undefined, () => buildPhase2OversightFindingPrompt([findingWithoutLinks], true));
  assert.equal(ovOffWith, ovOffWithout, 'Switch OFF: buildPhase2OversightFindingPrompt must be 0-byte identical even when links exist');
  assert.ok(!ovOffWith.includes('[LINKS]'));

  const ovOnWith = withConseqSwitch('true', () => buildPhase2OversightFindingPrompt([findingWithLinks], true));
  assert.ok(ovOnWith.includes('[LINKS] l1: Matthew 1:19 names Joseph her husband'), 'Switch ON: Oversight finding prints links');

  const diffWithLinks = [
    {
      item_id: 'P1',
      kind: 'collision' as const,
      judge_grade: 'STANDS',
      enforcer_grade: 'UNDERDETERMINED',
      ref: {
        id: 'P1',
        kind: 'collision' as const,
        grade: 'UNDERDETERMINED',
        reason: 'Enforcer reason',
        layers: GOOD_LAYERS,
      },
    },
  ];
  const diffWithoutLinks = [
    {
      ...diffWithLinks[0],
      ref: {
        ...diffWithLinks[0].ref,
        layers: { l1: GOOD_LAYERS.l1, l2: GOOD_LAYERS.l2, l3: GOOD_LAYERS.l3, l4: GOOD_LAYERS.l4 },
      },
    },
  ];

  const reconOffWith = withConseqSwitch(undefined, () => buildReconsiderationUserPrompt(diffWithLinks, false));
  const reconOffWithout = withConseqSwitch(undefined, () => buildReconsiderationUserPrompt(diffWithoutLinks, false));
  assert.equal(reconOffWith, reconOffWithout, 'Switch OFF: buildReconsiderationUserPrompt must be 0-byte identical even when links exist');
  assert.ok(!reconOffWith.includes('[LINKS]'));

  const reconOnWith = withConseqSwitch('true', () => buildReconsiderationUserPrompt(diffWithLinks, false));
  assert.ok(reconOnWith.includes('[LINKS] l1: Matthew 1:19 names Joseph her husband'), 'Switch ON: Reconsideration prints Enforcer links');
});

test('W4-R1 (WALL-17823 #1): formatLayerLinksInline coerces list links and uppercase L1/L2/L3 keys on both sides (Oversight + Reconsideration)', () => {
  const listLinks = [
    'L1: Matthew 1:19 names Joseph her husband.',
    'L3: Matthew 1:20 names Mary his wife.',
  ] as unknown as FourLayers['links'];
  const upperLinks = {
    L1: 'Romans 1:3 states seed of David according to the flesh.',
    L2: 'NOT LAID',
    L3: 'Acts 2:30 states fruit of his loins.',
  } as unknown as FourLayers['links'];

  const findings: OversightPendingFinding[] = [
    {
      seat: 'sol',
      item_id: 'D1',
      kind: 'link',
      current_grade: 'STANDS',
      verdict: 'ENFORCE_CONCEDED',
      reason: 'Defender check',
      layers: { ...GOOD_LAYERS, links: listLinks },
    },
    {
      seat: 'sol',
      item_id: 'C1',
      kind: 'link',
      current_grade: 'STANDS',
      verdict: 'ENFORCE_CONCEDED',
      reason: 'Challenger check',
      layers: { ...GOOD_LAYERS, links: upperLinks },
    },
  ];
  const ovOn = withConseqSwitch('true', () => buildPhase2OversightFindingPrompt(findings, true));
  assert.ok(ovOn.includes('[LINKS] l1: Matthew 1:19 names Joseph her husband.'), 'Oversight finding must print list-form links (Defender)');
  assert.ok(ovOn.includes('l3: Matthew 1:20 names Mary his wife.'), 'Oversight finding must print list-form l3 link');
  assert.ok(ovOn.includes('[LINKS] l1: Romans 1:3 states seed of David according to the flesh.'), 'Oversight finding must print uppercase L1/L3 keys (Challenger)');
  assert.ok(ovOn.includes('l3: Acts 2:30 states fruit of his loins.'), 'Oversight finding must print uppercase L3 key');

  const ovOff = withConseqSwitch(undefined, () => buildPhase2OversightFindingPrompt(findings, true));
  assert.ok(!ovOff.includes('[LINKS]'), 'Switch OFF must still omit [LINKS] for list/uppercase links');
});

test('W4-R2 (WALL-17823 #1): refused CORRECTED LEFT_OUT answer prints [NOT APPLIED: ...] whether send-back was served or skipped (both sides)', async () => {
  const findings: OversightPendingFinding[] = [
    { seat: 'sol', item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check D1', layers: GOOD_LAYERS },
    { seat: 'sol', item_id: 'C1', kind: 'link', current_grade: 'STANDS', verdict: 'ENFORCE_CONCEDED', reason: 'Check C1', layers: GOOD_LAYERS },
  ];

  // (a) Send-back SERVED, both CORRECTED answers still missing layers -> charged AND marked [NOT APPLIED: ...]
  const cpServed = makeStageFixture(findings);
  const outServed = await stagePanelOversightAnswers(cpServed, {
    db: KJV_DB_MOCK,
    llm: {
      async call() {
        return {
          text: JSON.stringify({
            oversight_answers: [
              { item_id: 'D1', answer: 'CORRECTED', grade: 'CONCEDED', words: 'D1 changed.', layers: null },
              { item_id: 'C1', answer: 'CORRECTED', grade: 'CONCEDED', words: 'C1 changed.', layers: null },
            ],
          }),
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports);
  const txtServed = outServed.panel_judgments[0].raw_text || '';
  assert.ok(txtServed.includes('- D1: CORRECTED -> CONCEDED [NOT APPLIED:'), `Served Defender refused CORRECTED must print [NOT APPLIED:]: ${txtServed}`);
  assert.ok(txtServed.includes('- C1: CORRECTED -> CONCEDED [NOT APPLIED:'), `Served Challenger refused CORRECTED must print [NOT APPLIED:]: ${txtServed}`);
  assert.equal(outServed.panel_judgments[0].verdict_ledger!.links.find(l => l.id === 'D1')!.status, 'STANDS');
  assert.equal(outServed.panel_judgments[0].verdict_ledger!.links.find(l => l.id === 'C1')!.status, 'STANDS');
  assert.equal((outServed.bad_testimony_dashboard?.phase2_judge_violations?.sol || []).length, 2, 'Served LEFT_OUT still charges 2 violations');

  // (b) Send-back SKIPPED (<15s remaining) -> 0 violations charged, STILL prints [NOT APPLIED: ...]
  const origNow = Date.now;
  let fakeOffset = 0;
  Date.now = () => origNow() + fakeOffset;
  try {
    const cpSkipped = makeStageFixture(findings);
    const outSkipped = await stagePanelOversightAnswers(cpSkipped, {
      db: KJV_DB_MOCK,
      llm: {
        async call() {
          fakeOffset = 710_000;
          return {
            text: JSON.stringify({
              oversight_answers: [
                { item_id: 'D1', answer: 'CORRECTED', grade: 'CONCEDED', words: 'D1 changed.', layers: null },
                { item_id: 'C1', answer: 'CORRECTED', grade: 'CONCEDED', words: 'C1 changed.', layers: null },
              ],
            }),
            prompt_tokens: 100,
            completion_tokens: 50,
            cost_usd: 0.001,
            finish_reason: 'stop',
          };
        },
      },
    } as unknown as OrchestratorTransports);
    const txtSkipped = outSkipped.panel_judgments[0].raw_text || '';
    assert.ok(txtSkipped.includes('- D1: CORRECTED -> CONCEDED [NOT APPLIED:'), 'Unserved Defender refused CORRECTED must print [NOT APPLIED:]');
    assert.ok(txtSkipped.includes('- C1: CORRECTED -> CONCEDED [NOT APPLIED:'), 'Unserved Challenger refused CORRECTED must print [NOT APPLIED:]');
    assert.equal((outSkipped.bad_testimony_dashboard?.phase2_judge_violations?.sol || []).length, 0, 'Unserved <15s still charges 0 violations');
  } finally {
    Date.now = origNow;
  }
});
