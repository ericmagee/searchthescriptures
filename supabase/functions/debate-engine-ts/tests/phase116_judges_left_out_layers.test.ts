import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  aggregatePanelOutcomes,
  applyJudgeLayersSendBackReply,
  applyJudgeOversightAnswers,
  applyJudgesLeftOutLayersConsequence,
  applyReconsiderationAndOversight,
  completeExactKjvExcerptsInLedger,
  countNotEnteredNoLayers,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  findJudgeDecisionsMissingLayers,
  hasFourValidLayers,
  hasValidLayerLinks,
  judgesLeftOutLayersConsequenceEnabled,
  parseJudgeLayersSendBackReply,
  parseLayersRecord,
  parseLedgerDetailLine,
  renderLedgerMarkdown,
  type CanonicalChecklist,
  type FourLayers,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  applyReadersLayersRule,
  coerceLinksToObject,
  listDecisionsWithoutLayers,
} from '../core/readers_layers_rule.ts';
import {
  hasDualSelfSupportedStanding,
  pairPrimaryRemovedWithAlternates,
  runAlternateMerge,
} from '../core/panel_pipeline.ts';
import { buildStudentBadTestimonyReportJson } from '../core/bad_testimony_dashboard.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import {
  formatDebateMarkdown,
  stagePersistAndDrive,
  unwrapJudgeTextForDisplay,
} from '../orchestrator/stages_persist.ts';
import { PASSED_OVER_FORM,
  buildFinalOversightMessages,
  buildJudgeLayersSendBackPrompt,
  buildPhase2JudgeCall1Messages,
  buildPhase2JudgeCall2UserPrompt,
  buildPhase2OversightFindingPrompt,
  buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages,
  formatPhase2ConcedeDefectLine,
  getEffectiveJudgesLayersRule240,
  JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE,
  JUDGES_LAYERS_PLACE2_FIRST_JUDGING_LINE,
  JUDGES_LAYERS_PLACE2_SECOND_JUDGING_LINE,
  JUDGES_LAYERS_RULE_240,
  VERBATIM_LINKS_RULE_LINE,
} from '../prompts/panel_prompts.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import {
  buildWaveBjKjvCheckFn,
  runWaveBjLayersSendBackForOutcomes,
  runWaveBjReconPhaseForOutcomes,
  stageAltAccept,
  stagePanelLayersSecondJudging,
  stagePanelLayersSendBack,
  stagePanelOversightAnswers,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const ROM_1_3 =
  'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"';
const ACTS_2_30 =
  'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
const MATT_1_18 =
  'Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."';
const MATT_1_20 =
  'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."';
const LUKE_1_34 =
  'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"';

const FULL_KJV_MAP = new Map<string, string>([
  [
    'Romans|1|3',
    'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  ],
  [
    'Acts|2|30',
    'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  ],
  [
    'Matthew|1|18',
    'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  ],
  [
    'Matthew|1|20',
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  ],
  [
    'Luke|1|34',
    'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  ],
]);

function makeKjvCheckFn() {
  const norm = (s: string) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  return (ref: string, quotedText: string, wholeVerse = false): 'OK' | 'MISMATCH' | 'ENGINE_FAULT' => {
    const m = String(ref || '').match(/\b(Romans|Acts|Matthew|Luke)\s+(\d+):(\d+)\b/i);
    if (!m) return 'MISMATCH';
    const book = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    const actual = FULL_KJV_MAP.get(`${book}|${m[2]}|${m[3]}`);
    if (!actual) return 'MISMATCH';
    const q = norm(quotedText);
    const a = norm(actual);
    if (!q) return 'MISMATCH';
    if (wholeVerse) return q === a ? 'OK' : 'MISMATCH';
    return a.includes(q) && q.length >= 12 ? 'OK' : 'MISMATCH';
  };
}

function makeGoodLayers(l1 = ROM_1_3, l3 = ACTS_2_30, l4 = 'The link stands on the quoted KJV flesh seed rows.'): FourLayers {
  return {
    l1,
    l2: 'NOT LAID',
    l3,
    links: {
      l1: 'States the Davidic seed according to the flesh.',
      l3: 'Confirms fruit of his loins according to the flesh.',
    },
    l4,
  };
}

const SAMPLE_ROUNDS: Record<string, string> = {
  cr1:
    'DECLARED CHAIN:\n' +
    'D1: Seed of David according to the flesh.\n' +
    'D2: Joseph is the named Davidic father.\n' +
    `[L1] ${ROM_1_3}\n[L3] ${ACTS_2_30}\n[L3] ${MATT_1_20}`,
  dr1:
    'CHALLENGER POSITION:\n' +
    `[L1] ${MATT_1_18}\n[L3] ${LUKE_1_34}`,
  cr2: `Defender answers ${MATT_1_18} with ${MATT_1_20}.`,
  dr2:
    'UNSUPPORTED-L4 PREMISES:\n' +
    '1. LINK 1: "Seed of David according to the flesh" PRESSED WITH: Matthew 1:18\n' +
    '2. LINK 2: "Joseph is the named Davidic father" PRESSED WITH: Luke 1:34',
  cr3:
    'LINK 1: SUPPORTED.\n' +
    'LINK 2: SUPPORTED.\n' +
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES:\n" +
    '1. "Mary alone carries Davidic flesh" PRESSED WITH: Romans 1:3',
  dr3: `LINK 1: SUPPORTED. ${ROM_1_3} and ${MATT_1_18}`,
  cr4: `Defender closing: ${ROM_1_3}`,
  dr4: `Challenger closing: ${MATT_1_18}`,
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [
    { id: 'D1', claim: 'Seed of David according to the flesh.', is_keystone: false },
    { id: 'D2', claim: 'Joseph is the named Davidic father.', is_keystone: true },
  ],
  challenger_links: [
    { id: 'C1', claim: 'Mary alone carries Davidic flesh.', is_keystone: false },
    { id: 'CK', claim: 'No human biological father.', is_keystone: true },
  ],
  answer_checks: [
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', link_id: 'D1' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', link_id: 'C1' },
  ],
  collisions: [
    { id: 'P1', def_link: 'D1', chal_link: 'C1', verse: 'Matthew 1:18', target_side: 'DEFENDER' },
    { id: 'P2', def_link: 'D2', chal_link: 'C1', verse: 'Romans 1:3', target_side: 'CHALLENGER' },
  ],
};

function makeCleanLedger(): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: makeGoodLayers() },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', layers: makeGoodLayers(MATT_1_20, ROM_1_3) },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MEETS', layers: makeGoodLayers(MATT_1_18, MATT_1_20) },
      { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', grade: 'MEETS', layers: makeGoodLayers(ROM_1_3, ACTS_2_30) },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: 'C1', verse: 'Matthew 1:18', grade: 'UNDERDETERMINED', reason: 'Both readings open.', layers: makeGoodLayers(MATT_1_18, ROM_1_3) },
      { id: 'P2', def_link: 'D2', chal_link: 'C1', verse: 'Romans 1:3', grade: 'UNDERDETERMINED', reason: 'Both readings open.', layers: makeGoodLayers(ROM_1_3, MATT_1_18) },
    ],
  };
}

function makeMockTransports(
  onLlmCall: (req: {
    stage: string;
    seat: string;
    cache_key?: string;
    conv_id?: string;
    messages: Array<{ role: string; content: string }>;
  }) => Promise<{ text: string; finish_reason?: string }>,
): OrchestratorTransports {
  return {
    llm: {
      call: async req => {
        const res = await onLlmCall(req);
        return {
          text: res.text,
          finish_reason: res.finish_reason || 'stop',
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          elapsed_ms: 10,
        } as any;
      },
    },
    db: {
      readVersesByRefs: async refs =>
        (refs || [])
          .map(r => {
            const key = `${r.book}|${r.chapter}|${r.verse}`;
            const text = FULL_KJV_MAP.get(key);
            return text ? { book: r.book, chapter: r.chapter, verse: r.verse, text } : null;
          })
          .filter(Boolean) as any,
    },
  } as unknown as OrchestratorTransports;
}

function makeBaseCheckpoint(
  outcomes: JudgeSeatOutcome[],
  consequenceEnabled = true,
  twoCall = false,
): DebateCheckpoint {
  return {
    run_token: 'ODV1-test-jll',
    request: {
      topic: 'Did Christ have a biological father?',
      judges_layers_rule: { enabled: true, consequence_enabled: consequenceEnabled },
      bad_testimony_dashboard: twoCall
        ? {
            enabled: true,
            acknowledgmentEnabled: true,
            statementHeldAgainstGradesEnabled: true,
            concedeByCountEnabled: true,
          }
        : { enabled: false },
    },
    flags: { lazy_accept: false },
    seats: {
      defender: { seat: 'oracle', fam: 'openai', api_model: 'test-def', active: true },
      challenger: { seat: 'plain', fam: 'openai', api_model: 'test-chal', active: true },
      judges: outcomes.map(o => ({ seat: o.seat, fam: o.fam, api_model: o.api_model, active: true })),
      reserve: null,
      alternates: [],
      enforcer: null,
      enforcer2: null,
      single_judge: null,
    },
    rounds: SAMPLE_ROUNDS,
    canonical_checklist: SAMPLE_CHECKLIST,
    panel_judgments: outcomes,
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    call_costs: [],
    enforcer_log: [],
    posture_exchanges: {},
    posture_accepted: {},
    stage_cursor: 'PANEL_LAYERS_SENDBACK',
  } as unknown as DebateCheckpoint;
}

function makeSeatOutcome(seat: string, ledger: VerdictLedger): JudgeSeatOutcome {
  const derived = deriveSeatOutcome(ledger);
  return {
    seat,
    fam: 'openai',
    api_model: `model-${seat}`,
    role: 'panel',
    raw_text: renderLedgerMarkdown(seat, ledger, derived),
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: derived.conceded_links,
    challenger_conceded_links: derived.challenger_conceded_links,
    engine_result_word: derived.result_word,
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    verdict_ledger: ledger,
    derived_outcome: derived,
    conversation_messages: [
      { role: 'system', content: 'FIRST_JUDGING_SYSTEM_MARKER' },
      { role: 'user', content: 'FIRST_JUDGING_USER_MARKER' },
      { role: 'assistant', content: 'FIRST_JUDGING_ASSISTANT_MARKER_SECRET' },
    ],
  };
}

function withEnv(vars: Record<string, string | undefined>, fn: () => void | Promise<void>) {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  const restore = () => {
    for (const k of Object.keys(vars)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  };
  try {
    const res = fn();
    if (res && typeof (res as Promise<void>).then === 'function') {
      return (res as Promise<void>).finally(restore);
    }
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

test('JLL-1: default-OFF 0-byte diff + exact verbatim Place 1/Place 2 Draft 2 + all 6 forms + B3 + Final Oversight', () => {
  // Default OFF checks
  withEnv(
    { JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: undefined, READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false', OVERRIDE_KEYSTONE_FACT_ENABLED: 'false' },
    () => {
      assert.equal(judgesLeftOutLayersConsequenceEnabled(), false);
      const md5 = createHash('md5').update(JUDGES_LAYERS_RULE_240, 'utf8').digest('hex');
      assert.equal(md5, '74c40a37d0c7bb1599bc130aaec136c2');
      assert.equal(getEffectiveJudgesLayersRule240(), JUDGES_LAYERS_RULE_240);

      const sbOff = buildJudgeLayersSendBackPrompt(
        [{ id: 'D1', kind: 'link', grade: 'STANDS', codes: ['MISSING_LAYERS'], reason: 'missing' }],
        false,
      );
      assert.ok(!sbOff.includes(JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE));
      assert.ok(!sbOff.includes(JUDGES_LAYERS_PLACE2_FIRST_JUDGING_LINE));

      const reconOff = buildReconsiderationUserPrompt([], false, false);
      assert.ok(!reconOff.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));
      assert.ok(!reconOff.includes(VERBATIM_LINKS_RULE_LINE));

      const ovFindOff = buildPhase2OversightFindingPrompt([
        { item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'VETO', reason: 'r' },
      ]);
      assert.ok(!ovFindOff.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));

      const b3Off = formatPhase2ConcedeDefectLine({ link_id: 'D2', code: 'MISSING_CONCEDE_LAYERS', reason: 'x' });
      assert.ok(!b3Off.includes(VERBATIM_LINKS_RULE_LINE));

      const ovMsgsOff = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [], null, {
        noticeEnabled: false,
        acknowledgmentEnabled: false,
        concedeByCountEnabled: true,
        violationStatementsEnabled: false,
        differingAckNums: [],
        judgeAcksBySeat: {},
        readingViolationsToReview: [],
      });
      assert.ok(ovMsgsOff[0].content.includes('"concede_answers":[...],'));
    },
  );

  // Switch ON checks: Place 1, Place 2 (1st & 2nd), and ALL 6 judge forms + B3 + Final Oversight concede_answers
  withEnv(
    { JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true', READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false', OVERRIDE_KEYSTONE_FACT_ENABLED: 'false' },
    () => {
      assert.equal(judgesLeftOutLayersConsequenceEnabled(), true);
      assert.equal(
        JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE,
        'A decision without layers is sent back once. After that, a decision without layers is not entered.',
      );
      assert.equal(
        JUDGES_LAYERS_PLACE2_FIRST_JUDGING_LINE,
        'A decision still without layers after this reply is not entered, and it counts for neither side. An OVERRIDE that is not entered overrides nothing, and the concede stands. You then judge the whole debate once more. If a decision is without layers after that, your result is not counted.',
      );
      assert.equal(
        JUDGES_LAYERS_PLACE2_SECOND_JUDGING_LINE,
        'A decision still without layers after this reply is not entered, and it counts for neither side. An OVERRIDE that is not entered overrides nothing, and the concede stands. This is your second judging of this debate. If a decision is without layers after this reply, your result is not counted.',
      );

      assert.ok(getEffectiveJudgesLayersRule240(true).endsWith(JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE));

      const sb1 = buildJudgeLayersSendBackPrompt(
        [{ id: 'D1', kind: 'link', grade: 'STANDS', codes: ['MISSING_LAYERS'], reason: 'missing' }],
        false,
        undefined,
        { consequenceEnabled: true, isSecondJudging: false },
      );
      assert.ok(sb1.includes(JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE));
      assert.ok(sb1.includes(JUDGES_LAYERS_PLACE2_FIRST_JUDGING_LINE));

      const sb2 = buildJudgeLayersSendBackPrompt(
        [{ id: 'D1', kind: 'link', grade: 'STANDS', codes: ['MISSING_LAYERS'], reason: 'missing' }],
        false,
        undefined,
        { consequenceEnabled: true, isSecondJudging: true },
      );
      assert.ok(sb2.includes(JUDGES_LAYERS_PLACE2_SECOND_JUDGING_LINE));
      assert.ok(!sb2.includes('You then judge the whole debate once more.'));

      // Forms 1 & 2: Call 2 concede_answers + statement_answers
      const c2Prompt = buildPhase2JudgeCall2UserPrompt([], {
        acknowledgmentEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        concedeByCountEnabled: true,
        judgesLayersRuleEnabled: true,
      });
      assert.ok(
        c2Prompt.includes('"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE","lines":["[CR2] ..."],"layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]'),
      );
      assert.ok(
        c2Prompt.includes('"statement_answers":[{"side":"DEFENDER","point":"WEAKEST","id":"D2","grade":"UNFOOTED_L4","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]'),
      );
      assert.ok(c2Prompt.includes(JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE));

      // Forms 3 & 4: Call 1 dashboard_acknowledgment + statement + one-call statement
      const c1Msgs = buildPhase2JudgeCall1Messages(
        { topic: 'Topic', rounds: SAMPLE_ROUNDS } as any,
        SAMPLE_CHECKLIST,
        {
          acknowledgmentEnabled: true,
          statementHeldAgainstGradesEnabled: true,
          concedeByCountEnabled: true,
        },
      );
      assert.ok(c1Msgs[0].content.includes(VERBATIM_LINKS_RULE_LINE));
      assert.ok(
        c1Msgs[0].content.includes('"dashboard_acknowledgment":[{"num":1,"against":"YES|NO","line":"[CR1] ...","ground":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}'),
      );
      assert.ok(
        c1Msgs[0].content.includes('"statement":[{"side":"DEFENDER","point":"STRONGEST","id":"D1","against":"C1","round":"CR1","line":"...","passed_over":"' + PASSED_OVER_FORM.strongest + '","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}'),
      );
      const oneCallMsgs = buildVerdictLedgerJudgeMessages(
        { topic: 'Topic', rounds: SAMPLE_ROUNDS, statementEnabled: true, judgesLayersRuleEnabled: true } as any,
        SAMPLE_CHECKLIST,
      );
      assert.ok(
        oneCallMsgs[0].content.includes('"statement":[{"side":"DEFENDER","point":"STRONGEST","round":"CR1","line":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]'),
      );

      // Form 5: E-RECON prompt
      const reconOn = buildReconsiderationUserPrompt([], false, false);
      assert.ok(reconOn.includes(VERBATIM_LINKS_RULE_LINE));
      assert.ok(reconOn.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));

      // Form 6: Final Oversight finding prompt
      const ovFindOn = buildPhase2OversightFindingPrompt([
        { item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'VETO', reason: 'r' },
      ]);
      assert.ok(ovFindOn.includes(VERBATIM_LINKS_RULE_LINE));
      assert.ok(ovFindOn.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));

      // Form 7: B3_LAYERS_PART
      const b3On = formatPhase2ConcedeDefectLine({ link_id: 'D2', code: 'MISSING_CONCEDE_LAYERS', reason: 'x' });
      assert.ok(b3On.includes(VERBATIM_LINKS_RULE_LINE));

      // Form 8: Final Oversight concede_answers (readers switch OFF and ON)
      const ovMsgsOn = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [], null, {
        noticeEnabled: false,
        acknowledgmentEnabled: false,
        concedeByCountEnabled: true,
        violationStatementsEnabled: false,
        differingAckNums: [],
        judgeAcksBySeat: {},
        readingViolationsToReview: [],
      });
      assert.ok(
        ovMsgsOn[0].content.includes('"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE","lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]'),
      );
    },
  );

  // Final Oversight concede_answers ALSO rewrites cleanly when READERS_ENFORCERS_LAYERS_RULE_ENABLED=true
  withEnv(
    { JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true', READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true' },
    () => {
      const warnings: string[] = [];
      const ovMsgsBoth = buildFinalOversightMessages(
        SAMPLE_ROUNDS,
        [],
        [],
        null,
        {
          noticeEnabled: false,
          acknowledgmentEnabled: false,
          concedeByCountEnabled: true,
          violationStatementsEnabled: false,
          differingAckNums: [],
          judgeAcksBySeat: {},
          readingViolationsToReview: [],
        },
        warnings,
      );
      assert.equal(warnings.length, 0);
      assert.ok(ovMsgsBoth[0].content.includes('"concede_answers":[{"id":"D2","layers":{"l1":'));
      assert.ok(ovMsgsBoth[0].content.includes('"links":'));
    },
  );
});

test('JLL-2: Bug 1 hasValidLayerLinks + Bug 2 inspectSingleDecisionLayers + partial KJV excerpt completion + UNANSWERED', () => {
  // Bug 1: empty lower layers, placeholder link values, bare string links rejected in strict mode
  assert.equal(hasValidLayerLinks({ l1: '', l2: 'NOT LAID', l3: '', links: { l1: 'x' }, l4: 'Valid.' }, true), false);
  assert.equal(
    hasValidLayerLinks(
      { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, links: { l1: 'N/A', l3: 'Good.' }, l4: 'Valid.' },
      true,
    ),
    false,
  );
  assert.equal(
    hasValidLayerLinks(
      { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, links: 'Bare string link', l4: 'Valid.' },
      true,
    ),
    false,
  );
  assert.equal(
    hasValidLayerLinks(
      {
        l1: ROM_1_3,
        l2: 'NOT LAID',
        l3: ACTS_2_30,
        links: { l1: 'None of these words contradict the claim.', l3: 'No verse here removes Joseph.' },
        l4: 'No verse contradicts the Davidic flesh seed.',
      },
      true,
    ),
    true,
  );
  assert.equal(hasFourValidLayers(makeGoodLayers(), { requireLinks: true }), true);

  const kjvCheckFn = makeKjvCheckFn();

  // Bug 2a: l4 placeholder "NOT LAID" rejected
  const badL4Ledger: VerdictLedger = {
    links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: { ...makeGoodLayers(), l4: 'NOT LAID' } }],
    answer_checks: [],
    collisions: [],
  };
  const badL4 = findJudgeDecisionsMissingLayers(badL4Ledger, {
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvCheckFn,
    consequenceEnabled: true,
  });
  assert.equal(badL4.length, 1);
  assert.ok(badL4[0].codes.includes('MISSING_L4'));

  // Bug 2b: multi-ref l1 & l3 reject if ANY ref is unlaid, and check ALL refs in l1 for KJV
  const unlaidSecondRefLedger: VerdictLedger = {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: makeGoodLayers(ROM_1_3, `${ACTS_2_30}; John 3:16 "For God so loved the world"`),
      },
    ],
    answer_checks: [
      // NO exemption for UNANSWERED!
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'UNANSWERED' },
    ],
    collisions: [],
    concede_answers: [
      { id: 'D2', answer: 'OVERRIDE', lines: ['[CR2] x'], layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'Missing links.' } },
    ],
  };
  const foundMulti = findJudgeDecisionsMissingLayers(unlaidSecondRefLedger, {
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvCheckFn,
    consequenceEnabled: true,
    includeConcedeAnswers: true,
  });
  const byId = new Map(foundMulti.map(x => [x.id, x]));
  assert.ok(byId.get('D1')?.codes.includes('VERSE_NOT_IN_ROUNDS'));
  assert.ok(byId.get('V1')?.codes.includes('MISSING_LAYERS'), 'UNANSWERED must have no exemption');
  assert.ok(byId.get('CONCEDE D2')?.codes.includes('MISSING_LINKS'), 'concede_answers named CONCEDE D2');

  // Bug 2c: multi-ref l1 KJV checks ALL refs (not just ref[0])
  const badSecondKjvLedger: VerdictLedger = {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: makeGoodLayers(`${ROM_1_3}; Acts 2:30 "totally fabricated words not in KJV"`),
      },
    ],
    answer_checks: [],
    collisions: [],
  };
  const badSecondKjv = findJudgeDecisionsMissingLayers(badSecondKjvLedger, {
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvCheckFn,
    consequenceEnabled: true,
  });
  assert.equal(badSecondKjv.length, 1);
  assert.ok(badSecondKjv[0].codes.includes('KJV_MISMATCH'));

  // Bug 2d: exact partial KJV excerpt is non-blocking when consequenceEnabled=true and completed by code
  const partialLedger: VerdictLedger = {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: makeGoodLayers('Romans 1:3 "made of the seed of David according to the flesh"', ACTS_2_30),
      },
    ],
    answer_checks: [],
    collisions: [],
  };
  const partialMissing = findJudgeDecisionsMissingLayers(partialLedger, {
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvCheckFn,
    consequenceEnabled: true,
  });
  assert.equal(partialMissing.length, 0, 'exact partial excerpt is non-blocking when consequence switch ON');
  const completedLedger = completeExactKjvExcerptsInLedger(partialLedger, FULL_KJV_MAP, kjvCheckFn);
  assert.notEqual(completedLedger, partialLedger);
  assert.ok(completedLedger.links[0].layers!.l1.includes('Concerning his Son Jesus Christ our Lord'));
});

test('JLL-3: applyJudgesLeftOutLayersConsequence + deriveSeatOutcome (unentered rulings count for neither side; unentered OVERRIDE keeps concede)', () => {
  const kjvCheckFn = makeKjvCheckFn();
  // Defender D1 CONCEDED without layers -> NOT ENTERED -> does not count against Defender.
  // Challenger C1 UNFOOTED_L4 without layers -> NOT ENTERED -> does not count against Challenger.
  // Collision P1 DEFENDER_LINK_BROKEN without layers -> NOT ENTERED -> does not break D1.
  // Concede answer OVERRIDE on D2 without layers -> NOT ENTERED -> overrides nothing, so enteredConcededLinks D2 STANDS!
  const ledger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'no layers' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', layers: makeGoodLayers(MATT_1_20, ROM_1_3) },
      { id: 'C1', side: 'CHALLENGER', status: 'UNFOOTED_L4', reason: 'no layers' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MISSES' },
      { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', grade: 'MEETS', layers: makeGoodLayers(ROM_1_3, ACTS_2_30) },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: 'C1', verse: 'Matthew 1:18', grade: 'DEFENDER_LINK_BROKEN' },
      { id: 'P2', def_link: 'D2', chal_link: 'C1', verse: 'Romans 1:3', grade: 'UNDERDETERMINED', layers: makeGoodLayers(ROM_1_3, MATT_1_18) },
    ],
    concede_answers: [
      { id: 'D2', answer: 'OVERRIDE', lines: ['[CR2] x'], layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'No links.' } },
    ],
  };

  const conseq = applyJudgesLeftOutLayersConsequence({
    ledger,
    deriveOpts: {
      entered_conceded_links: [{ id: 'D2', side: 'DEFENDER' }],
    },
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvMap: FULL_KJV_MAP,
    kjvCheckFn,
  });

  assert.equal(conseq.notEnteredItems.length, 5); // D1, C1, V1, P1, CONCEDE D2
  assert.equal(conseq.ledger.links.find(l => l.id === 'D1')?.not_entered_no_layers, true);
  assert.equal(conseq.ledger.links.find(l => l.id === 'C1')?.not_entered_no_layers, true);
  assert.equal(conseq.ledger.answer_checks.find(a => a.id === 'V1')?.not_entered_no_layers, true);
  assert.equal(conseq.ledger.collisions.find(c => c.id === 'P1')?.not_entered_no_layers, true);
  assert.equal(conseq.ledger.concede_answers?.[0]?.not_entered_no_layers, true);

  // Unentered D1 CONCEDED & P1 BROKEN do NOT count; unentered OVERRIDE on D2 overrides NOTHING -> enteredConceded D2 STANDS!
  assert.equal(conseq.derived.def_breakdown.breaks, 0);
  assert.equal(conseq.derived.challenger_conceded_links, 0);
  assert.equal(conseq.derived.conceded_links, 1, 'D2 entered concede stands because OVERRIDE was not entered');
  assert.equal(conseq.derived.keystone, 'BROKEN');
  assert.equal(conseq.derived.result_word, 'CHALLENGER WINS');

  assert.ok(conseq.notCountedLine?.startsWith('NOT COUNTED: 5 RULINGS WITHOUT LAYERS:'));
  assert.ok(conseq.notCountedLine?.includes('DEFENDER:'));
  assert.ok(conseq.notCountedLine?.includes('CHALLENGER:'));

  const md = renderLedgerMarkdown('sol', conseq.ledger, conseq.derived, {
    notCountedMissingLayersLine: conseq.notCountedLine,
  });
  assert.ok(md.includes('[NOT ENTERED: NO LAYERS]'));
  assert.ok(md.includes(conseq.notCountedLine!));

  // Symmetric check on CHALLENGER side: unentered OVERRIDE on CK -> CK concede stands!
  const chalOverrideLedger: VerdictLedger = {
    ...makeCleanLedger(),
    concede_answers: [{ id: 'CK', answer: 'OVERRIDE', lines: ['[DR2] x'] }],
  };
  const chalConseq = applyJudgesLeftOutLayersConsequence({
    ledger: chalOverrideLedger,
    deriveOpts: {
      entered_conceded_links: [{ id: 'CK', side: 'CHALLENGER' }],
    },
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvMap: FULL_KJV_MAP,
    kjvCheckFn,
  });
  assert.equal(chalConseq.ledger.concede_answers?.[0]?.not_entered_no_layers, true);
  assert.equal(chalConseq.derived.challenger_conceded_links, 1);
  assert.equal(chalConseq.derived.challenge_standing, 'COLLAPSED');
  assert.equal(chalConseq.derived.result_word, 'DEFENDER WINS');

  // Also test CONCEDE send-back reply parsing & merging
  const parsedSb = parseJudgeLayersSendBackReply(
    JSON.stringify({ items: [{ id: 'CONCEDE CK', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) }] }),
  );
  assert.ok(parsedSb.has('CONCEDE CK'));
  const appliedSb = applyJudgeLayersSendBackReply({
    seat: 'sol',
    ledger: chalOverrideLedger,
    missingItems: findJudgeDecisionsMissingLayers(chalOverrideLedger, {
      rounds: SAMPLE_ROUNDS,
      checklist: SAMPLE_CHECKLIST,
      kjvCheckFn,
      consequenceEnabled: true,
      includeConcedeAnswers: true,
    }),
    rawReply: JSON.stringify({ items: [{ id: 'CONCEDE CK', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) }] }),
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvCheckFn,
    consequenceEnabled: true,
    includeConcedeAnswers: true,
  });
  assert.equal(appliedSb.report.filled_ids.includes('CONCEDE CK'), true);
  assert.equal(appliedSb.report.still_missing_ids.length, 0);
});

test('JLL-4: Run 78 stored sheets replay (nothing left out -> exact stored result; hand-removed layers on each kind & both sides)', () => {
  // Portable embedded Run 78 check PLUS full local inputs/ts78/checkpoint.json when present on disk.
  const run78Path = path.resolve(process.cwd(), 'inputs/ts78/checkpoint.json');
  const envRun78Path = process.env.TS78_CHECKPOINT_PATH ? path.resolve(process.env.TS78_CHECKPOINT_PATH) : '';
  const resolvedPath =
    envRun78Path && fs.existsSync(envRun78Path)
      ? envRun78Path
      : fs.existsSync(run78Path)
        ? run78Path
        : null;

  if (resolvedPath) {
    const outer = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
    const cp = outer.checkpoint || outer;
    const chatgpt = cp.panel_judgments.find((j: any) => j.seat === 'chatgpt');
    assert.ok(chatgpt && chatgpt.verdict_ledger);
    const deriveOpts = {
      entered_conceded_links: cp.bad_testimony_dashboard?.phase2_entered_conceded || [],
    };
    const storedDerived = deriveSeatOutcome(chatgpt.verdict_ledger, deriveOpts);
    assert.equal(storedDerived.verdict_tag, 'HELD');
    assert.equal(storedDerived.conceded_links, 0);
    assert.equal(storedDerived.challenger_conceded_links, 1);

    // Restore the single #5955-stripped links field on C6 -> 0 missing items -> EXACT stored result!
    const cleanChatgpt: VerdictLedger = JSON.parse(JSON.stringify(chatgpt.verdict_ledger));
    const c6 = cleanChatgpt.links.find(l => l.id === 'C6')!;
    c6.layers = {
      ...c6.layers!,
      links: {
        l1: 'Matthew 1:19 records Josephs purpose without asserting knowledge.',
        l2: 'dikaios and apoluo define Josephs action.',
        l3: 'Luke 5:8 gives an alternative example of drawing back.',
      },
    };
    const cleanConseq = applyJudgesLeftOutLayersConsequence({
      ledger: cleanChatgpt,
      deriveOpts,
      rounds: cp.rounds,
      checklist: cp.canonical_checklist,
    });
    assert.equal(cleanConseq.notEnteredItems.length, 0, 'Run 78 chatgpt with C6 links restored has 0 unlayered items');
    assert.equal(cleanConseq.derived.verdict_tag, storedDerived.verdict_tag);
    assert.equal(cleanConseq.derived.conceded_links, storedDerived.conceded_links);
    assert.equal(cleanConseq.derived.challenger_conceded_links, storedDerived.challenger_conceded_links);
    assert.equal(cleanConseq.derived.result_word, storedDerived.result_word);

    // Remove layers by hand from C6 (CONCEDED) -> C6 NOT ENTERED -> challenger_conceded_links drops 1 -> 0
    const noC6: VerdictLedger = JSON.parse(JSON.stringify(cleanChatgpt));
    delete noC6.links.find(l => l.id === 'C6')!.layers;
    const noC6Res = applyJudgesLeftOutLayersConsequence({
      ledger: noC6,
      deriveOpts,
      rounds: cp.rounds,
      checklist: cp.canonical_checklist,
    });
    assert.equal(noC6Res.notEnteredItems.map(x => x.id).join(','), 'C6');
    assert.equal(noC6Res.derived.challenger_conceded_links, 0);

    // Remove layers by hand from CONCEDE CK (OVERRIDE) -> OVERRIDE not entered -> CK concede stands!
    const noCkConcede: VerdictLedger = JSON.parse(JSON.stringify(cleanChatgpt));
    delete noCkConcede.concede_answers![0].layers;
    const noCkRes = applyJudgesLeftOutLayersConsequence({
      ledger: noCkConcede,
      deriveOpts,
      rounds: cp.rounds,
      checklist: cp.canonical_checklist,
    });
    assert.equal(noCkRes.notEnteredItems.map(x => x.id).join(','), 'CONCEDE CK');
    assert.equal(noCkRes.derived.challenge_standing, 'COLLAPSED');
    assert.equal(noCkRes.derived.challenger_conceded_links, 2);
  }

  // Always run symmetric embedded check covering NARROWED_SPARED + DEFENDER/CHALLENGER links/checks/collisions
  const symLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'NARROWED_SPARED', reason: 'narrowed' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', layers: makeGoodLayers(MATT_1_20, ROM_1_3) },
      { id: 'C1', side: 'CHALLENGER', status: 'NARROWED_SPARED', reason: 'narrowed' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', grade: 'MISSES' },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: 'C1', verse: 'Matthew 1:18', grade: 'CHALLENGER_LINK_BROKEN' },
      { id: 'P2', def_link: 'D2', chal_link: 'C1', verse: 'Romans 1:3', grade: 'DEFENDER_LINK_BROKEN' },
    ],
  };
  const symRes = applyJudgesLeftOutLayersConsequence({
    ledger: symLedger,
    deriveOpts: { checklist: SAMPLE_CHECKLIST },
    rounds: SAMPLE_ROUNDS,
    checklist: SAMPLE_CHECKLIST,
    kjvMap: FULL_KJV_MAP,
    kjvCheckFn: makeKjvCheckFn(),
  });
  assert.equal(symRes.notEnteredItems.length, 6);
  assert.equal(symRes.derived.def_breakdown.breaks, 0);
  assert.equal(symRes.derived.chal_breakdown.breaks, 0);
  assert.equal(symRes.derived.conceded_links, 0);
  assert.equal(symRes.derived.challenger_conceded_links, 0);
});

test('JLL-5: stagePanelLayersSendBack whole-debate clean-conversation 2nd judging (pass & fail -> NOT COUNTED) + retry-once HELD', async () => {
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const cleanLedger = makeCleanLedger();
    const missingD1Ledger: VerdictLedger = {
      ...makeCleanLedger(),
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        ...cleanLedger.links.slice(1),
      ],
    };

    // Case A: 1st send-back still leaves D1 unlayered -> clean-conversation 2nd judging succeeds with all layers!
    let sawCleanSecondConversation = false;
    let secondCacheKey = '';
    const cpA = makeBaseCheckpoint([makeSeatOutcome('sol', missingD1Ledger)], true, false);
    const transportsA = makeMockTransports(async req => {
      if (req.stage === 'PANEL_LAYERS_SENDBACK') {
        assert.ok(req.messages[req.messages.length - 1].content.includes(JUDGES_LAYERS_PLACE2_FIRST_JUDGING_LINE));
        return { text: JSON.stringify({ items: [{ id: 'D1', layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: '', l4: 'Still missing l3.' } }] }) };
      }
      if (req.stage === 'PANEL_LAYERS_SECOND_JUDGING') {
        secondCacheKey = String(req.cache_key || '');
        const joined = req.messages.map(m => m.content).join('\n');
        sawCleanSecondConversation = !joined.includes('FIRST_JUDGING_ASSISTANT_MARKER_SECRET');
        return { text: JSON.stringify(cleanLedger) };
      }
      throw new Error(`Unexpected stage ${req.stage}`);
    });
    const outA1 = await stagePanelLayersSendBack(cpA, transportsA);
    assert.equal(outA1.stage_cursor, 'PANEL_LAYERS_SECOND_JUDGING', 'S2: routes to dedicated 2nd judging step');
    assert.equal(sawCleanSecondConversation, false, 'S2: 2nd judging must NOT run inside PANEL_LAYERS_SENDBACK');
    const outA = await stagePanelLayersSecondJudging(outA1, transportsA);
    assert.equal(sawCleanSecondConversation, true, '2nd judging MUST start a clean conversation with zero 1st-sheet content');
    assert.ok(secondCacheKey.includes(':judge2:sol'));
    const seatA = outA.panel_judgments[0];
    assert.equal(seatA.removed, false);
    assert.equal(seatA.second_judging_used, true);
    assert.equal(seatA.not_counted_missing_layers, false);
    assert.equal(countNotEnteredNoLayers(seatA.verdict_ledger), 0);
    // F4: first judging sheet is stored in dedicated field ONLY, NEVER inside raw_text!
    assert.ok(!seatA.raw_text.includes('FIRST JUDGING SHEET'), 'F4: first sheet must NOT be inside raw_text');
    assert.ok(Boolean(seatA.first_judging_sheet && seatA.first_judging_sheet.includes('DERIVED SUMMARY')));

    // Case B: 2nd judging STILL leaves D1 unlayered after its own 2nd-judging send-back -> NOT COUNTED!
    let sawSecondJudgingSendBackWording = false;
    const cpB = makeBaseCheckpoint([makeSeatOutcome('spark', missingD1Ledger)], true, false);
    const transportsB = makeMockTransports(async req => {
      if (req.stage === 'PANEL_LAYERS_SENDBACK') {
        return { text: JSON.stringify({ items: [] }) };
      }
      if (req.stage === 'PANEL_LAYERS_SECOND_JUDGING') {
        return { text: JSON.stringify(missingD1Ledger) };
      }
      if (req.stage === 'PANEL_LAYERS_SECOND_LAYERS_SENDBACK') {
        const txt = req.messages[req.messages.length - 1].content;
        sawSecondJudgingSendBackWording = txt.includes(JUDGES_LAYERS_PLACE2_SECOND_JUDGING_LINE);
        return { text: JSON.stringify({ items: [] }) };
      }
      throw new Error(`Unexpected stage ${req.stage}`);
    });
    const outB1 = await stagePanelLayersSendBack(cpB, transportsB);
    assert.equal(outB1.stage_cursor, 'PANEL_LAYERS_SECOND_JUDGING');
    const outB = await stagePanelLayersSecondJudging(outB1, transportsB);
    assert.equal(sawSecondJudgingSendBackWording, true);
    const seatB = outB.panel_judgments[0];
    assert.equal(seatB.removed, true);
    assert.equal(seatB.not_counted_missing_layers, true);
    assert.equal(seatB.second_judging_used, true);
    assert.ok(
      seatB.not_counted_missing_layers_line?.includes('NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1'),
      `got: ${seatB.not_counted_missing_layers_line}`,
    );
    assert.ok(seatB.raw_text.includes('NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1'));
    assert.ok(!seatB.raw_text.includes('FIRST JUDGING SHEET'), 'F4: first sheet must NOT be inside raw_text');
    assert.ok(Boolean(seatB.first_judging_sheet));

    // Case C: Failed send-back retries ONCE -> succeeds on retry (NOT held); fails TWICE -> NOT COMPLETE (no HELD)!
    let cAttempts = 0;
    const cpC1 = makeBaseCheckpoint([makeSeatOutcome('sol', missingD1Ledger)], true, false);
    const resC1 = await runWaveBjLayersSendBackForOutcomes(
      cpC1,
      cpC1.panel_judgments,
      makeMockTransports(async () => {
        cAttempts++;
        if (cAttempts === 1) throw new Error('network timeout 1');
        return { text: JSON.stringify({ items: [{ id: 'D1', layers: makeGoodLayers() }] }) };
      }),
      'PANEL_LAYERS_SENDBACK',
      Date.now() + 60_000,
    );
    assert.equal(cAttempts, 2);
    assert.equal(resC1.updatedOutcomes[0].removed, false);
    assert.equal(resC1.updatedOutcomes[0].layers_sendback_held, undefined);

    let c2Attempts = 0;
    const cpC2 = makeBaseCheckpoint([makeSeatOutcome('sol', missingD1Ledger)], true, false);
    const outC2 = await stagePanelLayersSendBack(
      cpC2,
      makeMockTransports(async () => {
        c2Attempts++;
        throw new Error(`provider error ${c2Attempts}`);
      }),
    );
    assert.equal(c2Attempts, 2, 'must retry failed send-back once before marking NOT COMPLETE');
    assert.equal(outC2.panel_judgments[0].removed, true);
    assert.equal(outC2.panel_judgments[0].layers_sendback_held, true);
    assert.equal(outC2.panel_judgments[0].not_counted_missing_layers, false);
    assert.ok(outC2.panel_judgments[0].removed_reason?.startsWith('NOT COMPLETE:'));
    assert.ok(!/\b(?:HELD|BROKEN)\b/.test(outC2.panel_judgments[0].removed_reason || ''), 'WALL-17751 #1: no result word in NOT COMPLETE');
    assert.equal(outC2.panel_judgments[0].verdict_tag, 'UNKNOWN');
    assert.equal(outC2.panel_judgments[0].framework_verdict, 'UNKNOWN');
    assert.equal(outC2.panel_judgments[0].engine_result_word, null);
  });
});

test('JLL-6: E-RECON #5955 links preservation + 1-shot links send-back + PANEL_OVERSIGHT_ANSWERS_FORM_RETRY links gate', async () => {
  const baseLedger = makeCleanLedger();
  const seatOut = makeSeatOutcome('sol', baseLedger);
  const cp = makeBaseCheckpoint([seatOut], true, false);
  cp.central_enforcer_ref = {
    items: [
      {
        id: 'D1',
        kind: 'link',
        grade: 'CONCEDED',
        layers: makeGoodLayers(ROM_1_3, ACTS_2_30, 'Enforcer finds D1 conceded.'),
        reason: 'Enforcer reason.',
      },
    ],
  } as any;

  // 1) Even with switch OFF, E-RECON MUST preserve layers.links (#5955 fix!)
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false' }, async () => {
    const cpOff = makeBaseCheckpoint([makeSeatOutcome('sol', baseLedger)], false, false);
    cpOff.central_enforcer_ref = cp.central_enforcer_ref;
    const reconOff = await runWaveBjReconPhaseForOutcomes(
      cpOff,
      cpOff.panel_judgments,
      makeMockTransports(async () => ({
        text: JSON.stringify({
          replies: [
            {
              item_id: 'D1',
              action: 'ACCEPT',
              new_grade: 'CONCEDED',
              layers: makeGoodLayers(ROM_1_3, ACTS_2_30, 'Accepting conceded with links.'),
              reason: 'Accepted.',
            },
          ],
        }),
      })),
    );
    const replyOff = reconOff.repliesBySeat.sol?.[0];
    assert.ok(replyOff?.layers?.links && typeof replyOff.layers.links === 'object', '#5955: links must be preserved');
    const appliedOff = applyReconsiderationAndOversight(
      baseLedger,
      'sol',
      cpOff.central_enforcer_ref!,
      reconOff.repliesBySeat.sol || [],
      [],
      undefined,
      { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST },
    );
    const d1After = appliedOff.ledger.links.find(l => l.id === 'D1');
    assert.equal(d1After?.status, 'CONCEDED');
    assert.ok(d1After?.layers?.links && typeof d1After.layers.links === 'object', '#5955: links preserved on applied ledger');
  });

  // 2) With switch ON, E-RECON reply lacking ONLY links triggers 1-shot WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK and succeeds!
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const stagesCalled: string[] = [];
    const reconOn = await runWaveBjReconPhaseForOutcomes(
      cp,
      cp.panel_judgments,
      makeMockTransports(async req => {
        stagesCalled.push(req.stage);
        if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
          return {
            text: JSON.stringify({
              replies: [
                {
                  item_id: 'D1',
                  action: 'ACCEPT',
                  new_grade: 'CONCEDED',
                  layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'Accepting conceded without links yet.' },
                  reason: 'Accepted.',
                },
              ],
            }),
          };
        }
        if (req.stage === 'WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK') {
          assert.ok(req.messages[req.messages.length - 1].content.includes(VERBATIM_LINKS_RULE_LINE));
          return {
            text: JSON.stringify({
              replies: [
                {
                  item_id: 'D1',
                  links: {
                    l1: 'Romans 1:3 carries the Davidic flesh line.',
                    l3: 'Acts 2:30 confirms fruit of David loins.',
                  },
                },
              ],
            }),
          };
        }
        throw new Error(`Unexpected stage ${req.stage}`);
      }),
    );
    assert.deepEqual(stagesCalled, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK']);
    const appliedOn = applyReconsiderationAndOversight(
      baseLedger,
      'sol',
      cp.central_enforcer_ref!,
      reconOn.repliesBySeat.sol || [],
      [],
      undefined,
      { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST },
    );
    const d1On = appliedOn.ledger.links.find(l => l.id === 'D1');
    assert.equal(d1On?.status, 'CONCEDED');
    assert.equal(hasValidLayerLinks(d1On?.layers, true), true);

    // 3) Oversight answers lacking links -> form_invalid_items -> PANEL_OVERSIGHT_ANSWERS_FORM_RETRY with links form!
    const ovAppliedNoLinks = applyJudgeOversightAnswers(
      baseLedger,
      [{ item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'VETO', reason: 'Oversight veto.' }],
      [
        {
          item_id: 'D1',
          answer: 'KEPT',
          grade: 'STANDS',
          words: 'Keeping STANDS.',
          layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'Valid L4 without links.' },
        },
      ],
    );
    assert.equal(ovAppliedNoLinks.form_invalid_items.length, 1);
    assert.ok(ovAppliedNoLinks.form_invalid_items[0].reason.includes('`links`'));

    const cpOv = makeBaseCheckpoint([makeSeatOutcome('sol', baseLedger)], true, true);
    cpOv.request.bad_testimony_dashboard = {
      ...(cpOv.request.bad_testimony_dashboard || {}),
      violationStatementsEnabled: true,
    };
    (cpOv as any).bad_testimony_dashboard = {
      enabled: true,
      phase2_oversight_pending_findings: {
        sol: [{ item_id: 'D1', kind: 'link', current_grade: 'STANDS', verdict: 'VETO', reason: 'Oversight veto.' }],
      },
    };
    let retryPromptSeen = '';
    const outOv = await stagePanelOversightAnswers(
      cpOv,
      makeMockTransports(async req => {
        if (req.stage === 'PANEL_OVERSIGHT_ANSWERS') {
          return {
            text: JSON.stringify({
              oversight_answers: [
                {
                  item_id: 'D1',
                  answer: 'KEPT',
                  grade: 'STANDS',
                  words: 'Keeping STANDS.',
                  layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'No links on pass 1.' },
                },
              ],
            }),
          };
        }
        if (req.stage === 'PANEL_OVERSIGHT_ANSWERS_FORM_RETRY') {
          retryPromptSeen = req.messages[req.messages.length - 1].content;
          return {
            text: JSON.stringify({
              oversight_answers: [
                {
                  item_id: 'D1',
                  answer: 'KEPT',
                  grade: 'STANDS',
                  words: 'Keeping STANDS.',
                  layers: makeGoodLayers(ROM_1_3, ACTS_2_30, 'Keeping STANDS with full links.'),
                },
              ],
            }),
          };
        }
        throw new Error(`Unexpected stage ${req.stage}`);
      }),
    );
    assert.ok(retryPromptSeen.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));
    assert.ok(retryPromptSeen.includes(VERBATIM_LINKS_RULE_LINE));
    assert.equal(outOv.panel_judgments[0].removed, false);
  });
});

test('JLL-7: handlers/score_panel.ts NO VERDICT rules when seat(s) not counted for left-out layers', () => {
  const defWinSeat = (seat: string) => ({
    seat,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 0,
    challenger_conceded_links: 2,
    engine_result_word: 'DEFENDER WINS',
    raw_text:
      '[LEDGER DETAIL -- v0.73.17 | DEF SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=STANDS) | CHAL COLLAPSED (breaks=0, unfooted=0, conceded=2, narrow_cap=0)]',
  });
  const chalWinSeat = (seat: string) => ({
    seat,
    framework_verdict: 'BROKEN',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 2,
    challenger_conceded_links: 0,
    engine_result_word: 'CHALLENGER WINS',
    raw_text:
      '[LEDGER DETAIL -- v0.73.17 | DEF COLLAPSED (breaks=0, unfooted=0, conceded=2, narrow_cap=0, KS=BROKEN) | CHAL SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0)]',
  });
  const removedMissing = (seat: string) => ({
    ...defWinSeat(seat),
    removed: true,
    not_counted_missing_layers: true,
  });

  // 1) 1 seat not counted for missing layers, remaining 2 agree 2-0 -> decides normally!
  const twoZero = runScorePanel({
    expected_panel_size: 3,
    judgments: [defWinSeat('sol'), defWinSeat('chatgpt'), removedMissing('spark')],
  });
  assert.equal(twoZero.outcome, 'DEFENDER PREVAILS');
  assert.equal(twoZero.panel_verdict, 'HELD');
  assert.equal(twoZero.panel_split, '2-0 (1 not counted: debate rule)');

  // 2) 1 seat not counted for missing layers, remaining 2 split 1-1 -> NO VERDICT!
  const oneOne = runScorePanel({
    expected_panel_size: 3,
    judgments: [defWinSeat('sol'), chalWinSeat('chatgpt'), removedMissing('spark')],
  });
  assert.equal(oneOne.panel_verdict, 'NO VERDICT');
  assert.equal(oneOne.outcome, 'NO VERDICT');
  assert.equal(oneOne.panel_split, '1-1 (1 not counted: debate rule)');

  // 3) 2 seats not counted for missing layers (only 1 seated) -> NO VERDICT!
  const oneSeated = runScorePanel({
    expected_panel_size: 3,
    judgments: [defWinSeat('sol'), removedMissing('chatgpt'), removedMissing('spark')],
  });
  assert.equal(oneSeated.panel_verdict, 'NO VERDICT');
  assert.equal(oneSeated.outcome, 'NO VERDICT');

  // 4) Legacy regression check: 0 missing-layers seats, 2-seat 1-1 split -> CONTESTED / UNGRADED preserved!
  const legacySplit = runScorePanel({
    expected_panel_size: 3,
    judgments: [
      defWinSeat('sol'),
      chalWinSeat('chatgpt'),
      { ...defWinSeat('spark'), removed: true },
    ],
  });
  assert.equal(legacySplit.panel_verdict, 'CONTESTED');
  assert.equal(legacySplit.outcome, 'UNGRADED \u2014 REVIEW');
});

test('JLL-8: verse ranges (Romans 1:3-4) and multi-ref abbreviated books (Matt 1:20; Rom 1:3) in l1 pass KJV check without false KJV_MISMATCH', () => {
  const ROM_1_4_TEXT =
    'And declared [to be] the Son of God with power, according to the spirit of holiness, by the resurrection from the dead:';
  const rom3Text = FULL_KJV_MAP.get('Romans|1|3')!;
  const matt20Text = FULL_KJV_MAP.get('Matthew|1|20')!;
  const acts230Text = FULL_KJV_MAP.get('Acts|2|30')!;
  const matt18Text = FULL_KJV_MAP.get('Matthew|1|18')!;
  const luke34Text = FULL_KJV_MAP.get('Luke|1|34')!;
  const rangeKjvMap = new Map<string, string>([
    ['romans 1:3', rom3Text],
    ['romans 1:4', ROM_1_4_TEXT],
    ['matthew 1:20', matt20Text],
    ['matthew 1:18', matt18Text],
    ['acts 2:30', acts230Text],
    ['luke 1:34', luke34Text],
  ]);
  const rangeRounds = {
    ...SAMPLE_ROUNDS,
    CR1: `${SAMPLE_ROUNDS.CR1}\nRomans 1:4 "${ROM_1_4_TEXT}"`,
  };
  const cpForRange = makeBaseCheckpoint([], true, false);
  cpForRange.rounds = rangeRounds;
  const realKjvCheck = buildWaveBjKjvCheckFn(cpForRange, {
    kjvMap: rangeKjvMap,
    hydrateAttempted: true,
    hydrateFailed: false,
  })!;
  assert.ok(realKjvCheck);

  const ledger: VerdictLedger = {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: makeGoodLayers(
          `Romans 1:3-4 "${rom3Text} ${ROM_1_4_TEXT}"`,
          ACTS_2_30,
          'Range Romans 1:3-4 quoted verbatim whole.',
        ),
      },
      {
        id: 'D2',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: makeGoodLayers(
          `Matt 1:20 "${matt20Text}"; Rom 1:3 "${rom3Text}"`,
          ACTS_2_30,
          'Abbreviated multi-ref Matt 1:20 and Rom 1:3 quoted verbatim whole.',
        ),
      },
      {
        id: 'C1',
        side: 'CHALLENGER',
        status: 'STANDS',
        layers: makeGoodLayers(
          `"${matt20Text}" (Matt 1:20); "${rom3Text}" (Rom 1:3)`,
          ACTS_2_30,
          'Parenthetical abbreviated multi-ref quoted verbatim whole.',
        ),
      },
    ],
    answer_checks: [],
    collisions: [],
  };

  const missing = findJudgeDecisionsMissingLayers(ledger, {
    rounds: rangeRounds,
    checklist: SAMPLE_CHECKLIST,
    kjvCheckFn: realKjvCheck,
    consequenceEnabled: true,
  });
  assert.equal(missing.length, 0, `Expected 0 defects on verbatim range/abbrev refs, got: ${JSON.stringify(missing)}`);

  // Control: fabricated quote on a verse range MUST still fail with KJV_MISMATCH.
  const badRangeLedger: VerdictLedger = {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: makeGoodLayers('Romans 1:3-4 "fabricated words not in the KJV at all"', ACTS_2_30),
      },
    ],
    answer_checks: [],
    collisions: [],
  };
  const badRangeMissing = findJudgeDecisionsMissingLayers(badRangeLedger, {
    rounds: rangeRounds,
    checklist: SAMPLE_CHECKLIST,
    kjvCheckFn: realKjvCheck,
    consequenceEnabled: true,
  });
  assert.equal(badRangeMissing.length, 1);
  assert.ok(badRangeMissing[0].codes.includes('KJV_MISMATCH'));
});

test('JLL-9: twoCall=true second judging retries truncated Call 1, updates statement/ack & dashboard (no stale 1st judging), and uses :judge2: in E-RECON links send-back', async () => {
  await withEnv({ JUDGES_LAYERS_RULE_ENABLED: 'false', JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false' }, async () => {
    const staleStmt = [
      {
        side: 'DEFENDER' as const,
        point: 'STRONGEST' as const,
        id: 'D1',
        against: 'C1',
        round: 'CR1',
        line: 'STALE FIRST JUDGING STATEMENT',
        layers: makeGoodLayers(ROM_1_3, ACTS_2_30),
      },
    ];
    const staleAck = [
      {
        num: 1,
        against: 'NO' as const,
        reason: 'STALE FIRST JUDGING ACK',
      },
    ];
    const freshStmt = [
      {
        side: 'DEFENDER' as const,
        point: 'STRONGEST' as const,
        id: 'D1',
        against: 'C1',
        round: 'CR1',
        line: 'FRESH SECOND JUDGING STATEMENT',
        layers: makeGoodLayers(ROM_1_3, ACTS_2_30),
      },
      {
        side: 'DEFENDER' as const,
        point: 'WEAKEST' as const,
        id: 'D2',
        fault: 'NONE' as const,
        round: 'CR1',
        line: 'FRESH DEF WEAKEST',
        passed_over: 'None passed over.',
        same_test: { line: '[DR1] test', weakens: 'NO' as const, why: 'No fault.' },
        layers: makeGoodLayers(MATT_1_20, ROM_1_3),
      },
      {
        side: 'CHALLENGER' as const,
        point: 'STRONGEST' as const,
        id: 'C1',
        against: 'D1',
        round: 'DR1',
        line: 'FRESH CHAL STRONGEST',
        layers: makeGoodLayers(MATT_1_18, LUKE_1_34),
      },
      {
        side: 'CHALLENGER' as const,
        point: 'WEAKEST' as const,
        id: 'CK',
        fault: 'NONE' as const,
        round: 'DR1',
        line: 'FRESH CHAL WEAKEST',
        passed_over: 'None passed over.',
        same_test: { line: '[CR1] test', weakens: 'NO' as const, why: 'No fault.' },
        layers: makeGoodLayers(MATT_1_18, LUKE_1_34),
      },
    ];
    const freshAck = [
      {
        num: 1,
        against: 'YES' as const,
        line: '[CR1] Fresh second judging acknowledgment line',
        ground: 'Fresh second judging ground.',
        layers: makeGoodLayers(ROM_1_3, ACTS_2_30),
      },
    ];

    const firstLedger = makeCleanLedger();
    delete firstLedger.links[0].layers; // D1 missing layers
    const firstOutcome: JudgeSeatOutcome = {
      ...makeSeatOutcome('chatgpt', firstLedger),
      raw_text: 'FIRST SHEET WITH MISSING D1 LAYERS',
      verdict_ledger: {
        ...firstLedger,
        statement: staleStmt,
        dashboard_acknowledgment: staleAck,
      },
      judge_statement: staleStmt,
      conversation_messages: [{ role: 'user', content: 'first prompt' }],
    };

    const cp = makeBaseCheckpoint([firstOutcome], true, true);
    cp.request.bad_testimony_dashboard = {
      enabled: true,
      partAEnabled: false,
      statementEnabled: true,
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      concedeByCountEnabled: false,
      violationStatementsEnabled: true,
    } as any;
    cp.bad_testimony_dashboard = {
      enabled: true,
      config: cp.request.bad_testimony_dashboard as any,
      entries: [],
      phase2_sealed_statements: { chatgpt: staleStmt },
      phase2_judge_acknowledgments: { chatgpt: staleAck },
    } as any;

    const stagesSeen: string[] = [];
    const call1PromptsSeen: string[] = [];
    const call2PromptsSeen: string[] = [];
    let call1Attempts = 0;

    const twoCallTransports = makeMockTransports(async req => {
      stagesSeen.push(req.stage);
      if (req.stage === 'PANEL_LAYERS_SENDBACK') {
        // 1st send-back still omits D1 layers -> triggers 2nd judging!
        return { text: JSON.stringify({ items: [] }) };
      }
      if (req.stage === 'PANEL_LAYERS_SECOND_CALL1' || req.stage === 'PANEL_LAYERS_SECOND_CALL1_RETRY') {
        call1Attempts++;
        call1PromptsSeen.push(req.messages.map(m => m.content).join('\n'));
        if (call1Attempts === 1) {
          return { text: '{"statement":[{"side":"DEFENDER"', finish_reason: 'length' };
        }
        return {
          text: JSON.stringify({
            dashboard_acknowledgment: freshAck,
            statement: freshStmt,
          }),
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'PANEL_LAYERS_SECOND_CALL2') {
        call2PromptsSeen.push(req.messages[req.messages.length - 1].content);
        return {
          text: JSON.stringify({
            ...makeCleanLedger(),
            statement_answers: [
              { side: 'DEFENDER', point: 'STRONGEST', id: 'D1', grade: 'STANDS', layers: makeGoodLayers(ROM_1_3, ACTS_2_30) },
              { side: 'DEFENDER', point: 'WEAKEST', id: 'D2', grade: 'STANDS', layers: makeGoodLayers(MATT_1_20, ROM_1_3) },
              { side: 'CHALLENGER', point: 'STRONGEST', id: 'C1', grade: 'STANDS', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
              { side: 'CHALLENGER', point: 'WEAKEST', id: 'CK', grade: 'STANDS', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
            ],
          }),
          finish_reason: 'stop',
        };
      }
      throw new Error(`Unexpected stage ${req.stage}`);
    });
    const outCp1 = await stagePanelLayersSendBack(cp, twoCallTransports);
    assert.equal(outCp1.stage_cursor, 'PANEL_LAYERS_SECOND_JUDGING', 'S2: routes to dedicated 2nd judging step');
    const outCp = await stagePanelLayersSecondJudging(outCp1, twoCallTransports);

    // 1) Truncated Call 1 was retried once and succeeded on attempt 2!
    assert.ok(stagesSeen.includes('PANEL_LAYERS_SECOND_CALL1'));
    assert.ok(stagesSeen.includes('PANEL_LAYERS_SECOND_CALL1_RETRY'));
    assert.ok(stagesSeen.includes('PANEL_LAYERS_SECOND_CALL2'));
    assert.ok(
      !stagesSeen.some(s => s.includes('STEP2_RETRY')),
      `Should NOT burn spurious Step 2 retry when Call 1 statement is fresh; saw: ${stagesSeen.join(', ')}`,
    );

    // 2) request.judges_layers_rule.consequence_enabled=true threaded into Call 1 & Call 2 prompts even with env OFF!
    assert.ok(call1PromptsSeen[0].includes(VERBATIM_LINKS_RULE_LINE), 'Call 1 prompt carries VERBATIM_LINKS_RULE_LINE');
    assert.ok(call2PromptsSeen[0].includes(VERBATIM_LINKS_RULE_LINE), 'Call 2 prompt carries VERBATIM_LINKS_RULE_LINE');

    // 3) Fresh Call 1 statement & ack carried onto secondOutcome AND bad_testimony_dashboard (ZERO stale first-judging leak)!
    const j2 = outCp.panel_judgments[0];
    assert.equal(j2.removed, false);
    assert.equal(j2.second_judging_used, true);
    assert.equal(j2.judge_statement?.[0]?.line, 'FRESH SECOND JUDGING STATEMENT');
    assert.equal(j2.verdict_ledger?.statement?.[0]?.line, 'FRESH SECOND JUDGING STATEMENT');
    assert.equal(j2.verdict_ledger?.dashboard_acknowledgment?.[0]?.against, 'YES');
    assert.equal(
      outCp.bad_testimony_dashboard?.phase2_sealed_statements?.chatgpt?.[0]?.line,
      'FRESH SECOND JUDGING STATEMENT',
    );
    assert.equal(
      outCp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.chatgpt?.[0]?.against,
      'YES',
    );

    // 4) Reconsideration + links send-back on a second_judging_used seat uses `:judge2:` cache/conv key!
    outCp.central_enforcer_ref = {
      items: [
        {
          id: 'D1',
          kind: 'link',
          expected_grade: 'CONCEDED',
          reason: 'Central enforcer flags D1 conceded.',
          layers: makeGoodLayers(ROM_1_3, ACTS_2_30),
        },
      ],
    } as any;
    const reconKeysSeen: Array<{ stage: string; cacheKey?: string; convId?: string }> = [];
    await runWaveBjReconPhaseForOutcomes(
      outCp,
      [j2],
      makeMockTransports(async req => {
        reconKeysSeen.push({ stage: req.stage, cacheKey: req.cache_key, convId: req.conv_id });
        if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
          return {
            text: JSON.stringify({
              replies: [
                {
                  item_id: 'D1',
                  action: 'ACCEPT',
                  new_grade: 'CONCEDED',
                  layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'Accepting D1 without links first.' },
                  reason: 'Accepting without links first.',
                },
              ],
            }),
          };
        }
        if (req.stage === 'WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK') {
          return {
            text: JSON.stringify({
              replies: [
                {
                  item_id: 'D1',
                  links: { l1: 'Rom 1:3 holds the seed.', l3: 'Acts 2:30 confirms.' },
                },
              ],
            }),
          };
        }
        throw new Error(`Unexpected recon stage ${req.stage}`);
      }),
    );
    assert.equal(reconKeysSeen.length, 2);
    for (const rk of reconKeysSeen) {
      assert.equal(rk.cacheKey, `${outCp.run_token}:judge2:chatgpt`, `${rk.stage} must use :judge2: cache_key`);
      assert.equal(rk.convId, `${outCp.run_token}:judge2:chatgpt`, `${rk.stage} must use :judge2: conv_id`);
    }
  });
});

test('JLL-10: WALL-17748 F1/F2 + WALL-17749 #5 + WALL-17753 #1a/#1b printed forms and shared coerceLinksToObject', async () => {
  await withEnv(
    {
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
    },
    async () => {
      // 1) F1: Final Oversight printed form carries object links on decisions, concede_answers, and violation_reviews
      const ovMsgs = buildFinalOversightMessages(
        SAMPLE_ROUNDS,
        [],
        [],
        null,
        {
          noticeEnabled: true,
          acknowledgmentEnabled: true,
          concedeByCountEnabled: true,
          violationStatementsEnabled: true,
          readingViolationsToReview: [{ seat: 'sol', num: 1, statement: 'stmt', answer: 'ans' }],
        } as any,
      );
      // buildFinalOversightMessages already applies applyReadersLayersRule when READERS_ENFORCERS_LAYERS_RULE_ENABLED=true!
      const ovSys = ovMsgs[0].content;
      assert.ok(
        ovSys.includes('"decisions":[{"seat":"...","item_id":"...","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"verdict"'),
        'F1: Final Oversight decisions printed form must use object links',
      );
      assert.ok(
        ovSys.includes('"concede_answers":[{"id":"D2","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"answer":"AGREE|OVERRIDE"'),
        'F1: Final Oversight concede_answers printed form must use object links',
      );
      assert.ok(
        ovSys.includes('"violation_reviews":[{"seat":"...","num":1,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"verdict"'),
        'F1: Final Oversight violation_reviews printed form must use object links',
      );
      // Reply built directly from Final Oversight printed form passes both listDecisionsWithoutLayers and parseLayersRecord!
      const ovReply = {
        decisions: [
          {
            seat: 'sol',
            item_id: 'D1',
            layers: {
              l1: ROM_1_3,
              l2: 'NOT LAID',
              l3: ACTS_2_30,
              links: { l1: 'Romans 1:3 states seed of David.', l3: 'Acts 2:30 confirms fruit of loins.' },
              l4: 'D1 stands on both lower layers.',
            },
            verdict: 'APPROVE',
            reason: 'Confirmed.',
          },
        ],
        concede_answers: [
          {
            id: 'D2',
            layers: {
              l1: MATT_1_20,
              l2: 'NOT LAID',
              l3: ROM_1_3,
              links: { l1: 'Matthew 1:20 names Joseph.', l3: 'Romans 1:3 states Davidic seed.' },
              l4: 'Concede stands on both rows.',
            },
            answer: 'AGREE',
            lines: ['[CR2] Joseph is named.'],
          },
        ],
        violation_reviews: [
          {
            seat: 'sol',
            num: 1,
            layers: {
              l1: MATT_1_18,
              l2: 'NOT LAID',
              l3: LUKE_1_34,
              links: { l1: 'Matthew 1:18 states the espousal.', l3: 'Luke 1:34 gives present state.' },
              l4: 'Violation not upheld.',
            },
            verdict: 'NOT UPHELD',
            reason: 'Supported.',
          },
        ],
      };
      assert.deepEqual(listDecisionsWithoutLayers(ovReply), [], 'F1: Final Oversight printed-form reply has 0 missing layers');
      for (const rec of [...ovReply.decisions, ...ovReply.concede_answers, ...ovReply.violation_reviews]) {
        const parsed = parseLayersRecord(rec.layers);
        assert.ok(parsed && hasValidLayerLinks(parsed, true), 'F1: parseLayersRecord + hasValidLayerLinks accept Final Oversight printed form');
      }

      // 2) F2: Judges printed forms (One-Call, Call 1, Call 2, Send-Back, Reconsideration) carry object links
      const judgePromptOne = buildVerdictLedgerJudgeMessages(
        {
          topic: 'Test Topic',
          rounds: SAMPLE_ROUNDS,
          synthesis: 'Synthesis',
          seat: 'sol',
          judgesLayersRuleEnabled: true,
          judgesLeftOutLayersConsequenceEnabled: true,
        },
        SAMPLE_CHECKLIST,
      )
        .map(m => m.content)
        .join('\n');
      assert.ok(judgePromptOne.includes('"links":{"l1":"...","l2":"...","l3":"..."}'), 'F2: Judge One-Call form prints object links');
      const judgeCall2Prompt = buildPhase2JudgeCall2UserPrompt([], {
        enabled: true,
        partAEnabled: false,
        statementEnabled: true,
        acknowledgmentEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        concedeByCountEnabled: false,
        violationStatementsEnabled: true,
        judgesLayersRuleEnabled: true,
        judgesLeftOutLayersConsequenceEnabled: true,
      } as any);
      assert.ok(judgeCall2Prompt.includes('"links":{"l1":"...","l2":"...","l3":"..."}'), 'F2: Judge Call 2 form prints object links');
      const reconPrompt = buildReconsiderationUserPrompt([], false, false, false);
      assert.ok(reconPrompt.includes('"links":{"l1":"...","l2":"...","l3":"..."}'), 'F2: Reconsideration form prints object links');
      const sbPrompt = buildJudgeLayersSendBackPrompt(
        [{ id: 'D1', kind: 'link', side: 'DEFENDER', grade: 'STANDS', codes: ['MISSING_LINKS'], reason: 'missing links' }],
        false,
        undefined,
        { consequenceEnabled: true, isSecondJudging: false },
      );
      assert.ok(sbPrompt.includes('"links":{"l1":"...","l2":"...","l3":"..."}'), 'F2: Send-Back form prints object links');

      // 3) WALL-17749 #5 + WALL-17753 #1a/#1b: shared coerceLinksToObject + parseLayersRecord rules
      // (a) Object form (Terra / Sol)
      const objLy = parseLayersRecord({
        l1: ROM_1_3,
        l2: 'NOT LAID',
        l3: ACTS_2_30,
        links: { l1: 'Romans 1:3 states Davidic seed.', l3: 'Acts 2:30 states fruit of loins.' },
        l4: 'Supported.',
      });
      assert.ok(objLy && hasValidLayerLinks(objLy, true));

      // (b) Spark sentence-head string without colons (WALL-17749 #2/#5: 91/91 pass)
      const sparkLy = parseLayersRecord({
        l1: MATT_1_20,
        l2: 'gennao (G1080) begotten',
        l3: 'NOT LAID',
        links: 'l1 carries the angel addressing Joseph. l2 carries gennao begotten.',
        l4: 'Supported on L1 and L2.',
      });
      assert.deepEqual(coerceLinksToObject(sparkLy?.links), {
        l1: 'carries the angel addressing Joseph.',
        l2: 'carries gennao begotten.',
      });
      assert.ok(sparkLy && hasValidLayerLinks(sparkLy, true), 'Spark sentence-head string without colons must pass');

      // (c) GLM string list (with and without bullets / colons)
      const glmListLy = parseLayersRecord({
        l1: ROM_1_3,
        l2: 'NOT LAID',
        l3: ACTS_2_30,
        links: ['- L1 states seed of David according to the flesh.', '- L3 confirms fruit of his loins.'],
        l4: 'Supported.',
      });
      assert.ok(glmListLy && hasValidLayerLinks(glmListLy, true), 'GLM list items with head layer names must pass');

      // (d) Colon anywhere mid-sentence opens a link
      const colonMid = coerceLinksToObject('L1: verse names Joseph, and L3: Romans 1:3 confirms seed.');
      assert.ok(colonMid && colonMid.l1 && colonMid.l3, 'Colon anywhere opens link');

      // (e) Mid-sentence mention without colon is REFUSED (WALL-17749 #4/#5 exact specimen!)
      const midMention1 = parseLayersRecord({
        l1: MATT_1_20,
        l2: 'NOT LAID',
        l3: ROM_1_3,
        links: 'L1: The verse names Joseph, as [L3] shows here plainly too.',
        l4: 'Supported.',
      });
      assert.deepEqual(coerceLinksToObject(midMention1?.links), {
        l1: 'The verse names Joseph, as [L3] shows here plainly too.',
      });
      assert.equal(hasValidLayerLinks(midMention1, true), false, 'WALL-17749 #4/#5: mid-sentence [L3] mention must NOT open l3');

      const midMention2 = parseLayersRecord({
        l1: MATT_1_20,
        l2: 'NOT LAID',
        l3: ROM_1_3,
        links: 'L1: The verse names Joseph, and L3 agrees with it.',
        l4: 'Supported.',
      });
      assert.equal(hasValidLayerLinks(midMention2, true), false, 'Mid-sentence bare L3 mention must NOT open l3');

      // (f) NONE, unlabelled prose, and single-letter placeholders are REFUSED
      assert.equal(coerceLinksToObject('NONE'), null);
      assert.equal(coerceLinksToObject('These verses support the decision without labels.'), null);
      const singleLetterLy = parseLayersRecord({
        l1: ROM_1_3,
        l2: 'NOT LAID',
        l3: ACTS_2_30,
        links: { l1: 'a', l3: 'x' },
        l4: 'Supported.',
      });
      assert.equal(hasValidLayerLinks(singleLetterLy, true), false, 'Single-letter link placeholders must fail');

      // (g) Documented limit (WALL-17753 #1a): a layer name opening a sentence ("L3 agrees.") still counts as a link
      const sentStartMention = coerceLinksToObject('L1: The verse names Joseph. L3 agrees.');
      assert.deepEqual(
        sentStartMention,
        { l1: 'The verse names Joseph.', l3: 'agrees.' },
        'WALL-17753 #1a documented limit: sentence-opening layer name ("L3 agrees.") counts as a link',
      );
    },
  );
});

test('JLL-11: WALL-17748 F3 + WALL-17751 #1 + WALL-17755 #5 unreadable 2nd judging retries once then NOT COMPLETE with NO result word', async () => {
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const cleanLedger = makeCleanLedger();
    const missingD1Ledger: VerdictLedger = {
      ...makeCleanLedger(),
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }, ...cleanLedger.links.slice(1)],
    };

    // Case 1: 1st reply of 2nd judging is unreadable, retry ONCE returns clean ledger -> 2nd judging stands!
    let retryStages: string[] = [];
    const cpRetryOk = makeBaseCheckpoint([makeSeatOutcome('sol', missingD1Ledger)], true, false);
    const tRetryOk = makeMockTransports(async req => {
      retryStages.push(req.stage);
      if (req.stage === 'PANEL_LAYERS_SENDBACK') return { text: JSON.stringify({ items: [] }) };
      if (req.stage === 'PANEL_LAYERS_SECOND_JUDGING') return { text: 'UNREADABLE NOT JSON GARBAGE' };
      if (req.stage === 'PANEL_LAYERS_SECOND_PARSE_RETRY') return { text: JSON.stringify(cleanLedger) };
      throw new Error(`Unexpected stage ${req.stage}`);
    });
    const step1Ok = await stagePanelLayersSendBack(cpRetryOk, tRetryOk);
    assert.equal(step1Ok.stage_cursor, 'PANEL_LAYERS_SECOND_JUDGING');
    const step2Ok = await stagePanelLayersSecondJudging(step1Ok, tRetryOk);
    assert.ok(retryStages.includes('PANEL_LAYERS_SECOND_PARSE_RETRY'), 'F3: unreadable 2nd judging must retry once');
    assert.equal(step2Ok.panel_judgments[0].removed, false);
    assert.equal(step2Ok.panel_judgments[0].second_judging_used, true);
    assert.equal(step2Ok.panel_judgments[0].not_counted_missing_layers, false);

    // Case 2: BOTH 2nd judging reply AND its 1 retry are unreadable -> NOT COMPLETE, NO result word, NOT left-out layers!
    const failStages: string[] = [];
    const cpRetryFail = makeBaseCheckpoint([makeSeatOutcome('spark', missingD1Ledger)], true, false);
    const tRetryFail = makeMockTransports(async req => {
      failStages.push(req.stage);
      if (req.stage === 'PANEL_LAYERS_SENDBACK') return { text: JSON.stringify({ items: [] }) };
      if (req.stage === 'PANEL_LAYERS_SECOND_JUDGING') return { text: 'NOT JSON FIRST TRY' };
      if (req.stage === 'PANEL_LAYERS_SECOND_PARSE_RETRY') return { text: 'STILL NOT JSON RETRY' };
      throw new Error(`Unexpected stage ${req.stage}`);
    });
    const fStep1 = await stagePanelLayersSendBack(cpRetryFail, tRetryFail);
    const fStep2 = await stagePanelLayersSecondJudging(fStep1, tRetryFail);
    assert.ok(failStages.includes('PANEL_LAYERS_SECOND_PARSE_RETRY'));
    const failedSeat = fStep2.panel_judgments[0];
    assert.equal(failedSeat.removed, true, 'F3: failed judge is removed');
    assert.equal(failedSeat.parse_failed, true);
    assert.equal(failedSeat.layers_sendback_held, true);
    assert.equal(failedSeat.not_counted_missing_layers, false, 'F3: unreadable 2nd judging is NOT marked as left-out layers');
    assert.equal(failedSeat.not_counted_missing_layers_line, null);
    assert.ok(failedSeat.removed_reason?.startsWith('NOT COMPLETE:'), `got: ${failedSeat.removed_reason}`);
    assert.ok(
      !/\b(?:HELD|BROKEN)\b/.test(failedSeat.removed_reason || ''),
      `WALL-17751 #1: NOT COMPLETE reason must carry NO result word; got: ${failedSeat.removed_reason}`,
    );
    assert.equal(failedSeat.verdict_tag, 'UNKNOWN');
    assert.equal(failedSeat.framework_verdict, 'UNKNOWN');
    assert.equal(failedSeat.engine_result_word, null);
    assert.equal(failedSeat.derived_outcome, null);
  });
});

test('JLL-12: WALL-17748 F4 + #6015 first judging sheet stays OUT of raw_text/verdict_raw across EVERY reader (TS + SQL regexes)', async () => {
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    // 1st judging sheet has UNDERDETERMINED + 0v0 SELF-SUPPORTED/SELF-SUPPORTED + TRUNCAT risk text
    const badFirstRaw = [
      'DERIVED SUMMARY',
      'VERDICT: BROKEN',
      'RESULT: UNDERDETERMINED',
      'KEYSTONE: BROKEN',
      'DEFENSE STANDING: SELF-SUPPORTED (total=0: breaks=0, unfooted=0, conceded=0, narrow_cap=0)',
      'CHALLENGE STANDING: SELF-SUPPORTED (total=0: breaks=0, unfooted=0, conceded=0, narrow_cap=0)',
      'ALARM: RULING 176 -- 0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE SELF-SUPPORTED)',
      'NOTE: TRUNCAT test word that must NEVER leak into verdict_raw',
      '[LEDGER DETAIL -- v0.73.0 | DEF SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=BROKEN) | CHAL SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0)]',
      '[AUDIT v61: ENGINE RESULT -- SEAT: sol; WORD: UNDERDETERMINED; VERDICT: BROKEN; KEYSTONE: BROKEN; DEF: SELF-SUPPORTED; CHAL: SELF-SUPPORTED; CONCEDED: 0v0; BROKEN LINES DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN]',
    ].join('\n');

    // 2nd judging succeeds with DEFENDER WINS (HELD, 0v2 CHALLENGE COLLAPSED)!
    const secondCleanLedger: VerdictLedger = {
      ...makeCleanLedger(),
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: makeGoodLayers(ROM_1_3, ACTS_2_30) },
        { id: 'D2', side: 'DEFENDER', status: 'STANDS', layers: makeGoodLayers(MATT_1_20, ROM_1_3) },
        { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED', reason: 'Conceded.', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
        { id: 'CK', side: 'CHALLENGER', status: 'CONCEDED', reason: 'Conceded.', layers: makeGoodLayers(MATT_1_18, LUKE_1_34) },
      ],
    };

    const firstLedgerMissing: VerdictLedger = {
      ...makeCleanLedger(),
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }, ...makeCleanLedger().links.slice(1)],
    };
    const seat1Missing = { ...makeSeatOutcome('sol', firstLedgerMissing), raw_text: badFirstRaw };
    const cp = makeBaseCheckpoint([seat1Missing], true, false);
    const t = makeMockTransports(async req => {
      if (req.stage === 'PANEL_LAYERS_SENDBACK') return { text: JSON.stringify({ items: [] }) };
      if (req.stage === 'PANEL_LAYERS_SECOND_JUDGING') return { text: JSON.stringify(secondCleanLedger) };
      throw new Error(`Unexpected stage ${req.stage}`);
    });
    const cp1 = await stagePanelLayersSendBack(cp, t);
    // Simulate a 1st judging sheet carrying UNDERDETERMINED + 0v0 SELF-SUPPORTED + TRUNCAT before 2nd judging
    const cp1WithBadFirst: DebateCheckpoint = {
      ...cp1,
      panel_judgments: cp1.panel_judgments.map((j, idx) => (idx === 0 ? { ...j, raw_text: badFirstRaw } : j)),
    };
    const cp2 = await stagePanelLayersSecondJudging(cp1WithBadFirst, t);
    const seat2 = cp2.panel_judgments[0];

    // 1) Dedicated field holds 1st sheet; raw_text and unwrapped verdict_raw NEVER contain it!
    assert.equal(seat2.first_judging_sheet, badFirstRaw);
    assert.ok(!seat2.raw_text.includes('FIRST JUDGING SHEET'), 'F4: no FIRST JUDGING SHEET in raw_text');
    assert.ok(!seat2.raw_text.includes('TRUNCAT'), 'F4: no TRUNCAT from 1st sheet in raw_text');
    const verdictRaw = unwrapJudgeTextForDisplay(seat2.raw_text, { preserveAuditTail: true });
    assert.ok(!verdictRaw.includes('FIRST JUDGING SHEET'));
    assert.ok(!verdictRaw.includes('RESULT: UNDERDETERMINED'));
    assert.ok(!verdictRaw.includes('WORD: UNDERDETERMINED'));

    // 2) handlers/parse_judgment.ts reads ONLY 2nd judging (DEFENDER WINS, NEVER UNDERDETERMINED/BROKEN)
    const pj = runParseJudgment({ seat: 'sol', raw_payload: verdictRaw });
    assert.equal(pj.summary.verdict_tag, 'DEFENDER WINS');
    assert.equal(pj.summary.engine_result_word, 'DEFENDER WINS');

    // 3) core/verdict_ledger.ts parseLedgerDetailLine reads ONLY 2nd judging (DEF=UNPROVEN on open collisions under live d22cc7e2e, CHAL=COLLAPSED, c=2 -- NOT 1st sheet's SELF-SUPPORTED/SELF-SUPPORTED!)
    const ld = parseLedgerDetailLine(verdictRaw);
    assert.ok(ld);
    assert.equal(ld!.def_standing, 'UNPROVEN');
    assert.equal(ld!.chal_standing, 'COLLAPSED');
    assert.equal(ld!.chal_conceded, 2);

    // 4) core/panel_pipeline.ts hasDualSelfSupportedStanding is FALSE (no false 0v0 alarm!)
    assert.equal(
      hasDualSelfSupportedStanding(verdictRaw, seat2.defense_standing, seat2.challenge_standing),
      false,
      'F4: no false 0 vs 0 alarm from 1st judging sheet',
    );

    // 5) handlers/score_panel.ts scores 2nd judging cleanly as DEFENDER PREVAILS 2-0!
    const seatClean3 = makeSeatOutcome('chatgpt', secondCleanLedger);
    const seatLeftOut: JudgeSeatOutcome = {
      ...makeSeatOutcome('spark', firstLedgerMissing),
      removed: true,
      not_counted_missing_layers: true,
    };
    const scored = runScorePanel({
      run_token: 'test-f4',
      judgments: [
        {
          seat: seatLeftOut.seat,
          framework_verdict: seatLeftOut.framework_verdict,
          defense_standing: seatLeftOut.defense_standing,
          challenge_standing: seatLeftOut.challenge_standing,
          conceded_links: seatLeftOut.conceded_links,
          challenger_conceded_links: seatLeftOut.challenger_conceded_links,
          engine_result_word: seatLeftOut.engine_result_word,
          raw_text: seatLeftOut.raw_text,
          removed: true,
          not_counted_missing_layers: true,
        },
        {
          seat: seat2.seat,
          framework_verdict: seat2.framework_verdict,
          defense_standing: seat2.defense_standing,
          challenge_standing: seat2.challenge_standing,
          conceded_links: seat2.conceded_links,
          challenger_conceded_links: seat2.challenger_conceded_links,
          engine_result_word: seat2.engine_result_word,
          raw_text: verdictRaw,
          removed: false,
        },
        {
          seat: seatClean3.seat,
          framework_verdict: seatClean3.framework_verdict,
          defense_standing: seatClean3.defense_standing,
          challenge_standing: seatClean3.challenge_standing,
          conceded_links: seatClean3.conceded_links,
          challenger_conceded_links: seatClean3.challenger_conceded_links,
          engine_result_word: seatClean3.engine_result_word,
          raw_text: seatClean3.raw_text,
          removed: false,
        },
      ],
    });
    assert.equal(scored.outcome, 'DEFENDER PREVAILS');
    assert.equal(scored.panel_verdict, 'HELD');
    assert.equal(scored.panel_split, '2-0 (1 not counted: debate rule)');

    // 6) Exact live SQL regexes (`judgment_result_word` / `derive_debate_outcome`) on verdict_raw
    const auditMatches = [...verdictRaw.matchAll(/\[AUDIT v61: ENGINE RESULT -- SEAT: ([^;\]]*); ([^\]]*)\]/g)];
    assert.equal(auditMatches.length, 1, 'F4: exactly ONE [AUDIT v61] tail in verdict_raw');
    assert.ok(auditMatches[0][2].includes('WORD: DEFENDER WINS'));
    assert.ok(!auditMatches[0][2].includes('UNDERDETERMINED'));
    const verdictMatches = [...verdictRaw.matchAll(/^\s*VERDICT:\s*(.+)$/gim)];
    assert.equal(verdictMatches.length, 1, 'F4: exactly ONE VERDICT: line in verdict_raw');
    assert.equal(verdictMatches[0][1].trim(), 'HELD');
    const resultMatches = [...verdictRaw.matchAll(/^\s*RESULT:\s*(.+)$/gim)];
    assert.equal(resultMatches.length, 1, 'F4: exactly ONE RESULT: line in verdict_raw');
    assert.equal(resultMatches[0][1].trim(), 'DEFENDER WINS');

    // 7) Human-readable Drive transcript & student_report STILL preserve 1st sheet for display!
    const txMd = formatDebateMarkdown({
      ...cp2,
      request: {
        ...cp2.request,
        defender: { engine: 'minimax', profile: 'oracle', api_model: 'minimax/m4' },
        challenger: { engine: 'anthropic', profile: 'plain', api_model: 'anthropic/sonnet-5.5' },
      },
      panel_judgments: [seat2, seatClean3],
      final_score: scored,
    });
    assert.ok(txMd.includes('### FIRST JUDGING SHEET, NOT COUNTED'));
    assert.ok(!/re-judged/i.test(txMd), 'R4: transcript must not say re-judged');
    const sr = buildStudentBadTestimonyReportJson(
      {
        enabled: true,
        config: { enabled: true, studentViewEnabled: true } as any,
        entries: [],
      } as any,
      [seat2],
      SAMPLE_ROUNDS,
    );
    assert.ok(sr.first_judging_sheets?.sol?.includes('FIRST JUDGING SHEET, NOT COUNTED'));
    assert.ok(!/re-judged/i.test(sr.first_judging_sheets?.sol || ''), 'R4: student report must not say re-judged');
  });
});

test('JLL-13: WALL-17748 S1 (1 left out + 2 differ incl. Defender vs Underdetermined -> NO VERDICT) and S3 (l4 > 240 alone never NOT ENTERED)', async () => {
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    // S1: 1 seat left out for layers + remaining 2 differ -> NO VERDICT across BOTH runScorePanel AND aggregatePanelOutcomes!
    const defWin = {
      seat: 'sol',
      framework_verdict: 'HELD' as const,
      defense_standing: 'SELF-SUPPORTED' as const,
      challenge_standing: 'COLLAPSED' as const,
      conceded_links: 0,
      challenger_conceded_links: 2,
      engine_result_word: 'DEFENDER WINS' as const,
      raw_text:
        '[LEDGER DETAIL -- v0.73.0 | DEF SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=STANDS) | CHAL COLLAPSED (breaks=2, unfooted=0, conceded=0, narrow_cap=0)]',
      removed: false,
    };
    const chalWin = {
      seat: 'chatgpt',
      framework_verdict: 'BROKEN' as const,
      defense_standing: 'COLLAPSED' as const,
      challenge_standing: 'SELF-SUPPORTED' as const,
      conceded_links: 2,
      challenger_conceded_links: 0,
      engine_result_word: 'CHALLENGER WINS' as const,
      raw_text:
        '[LEDGER DETAIL -- v0.73.0 | DEF COLLAPSED (breaks=2, unfooted=0, conceded=0, narrow_cap=0, KS=BROKEN) | CHAL SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0)]',
      removed: false,
    };
    const undetBroken = {
      seat: 'chatgpt',
      framework_verdict: 'BROKEN' as const,
      defense_standing: 'COLLAPSED' as const,
      challenge_standing: 'COLLAPSED' as const,
      conceded_links: 2,
      challenger_conceded_links: 2,
      engine_result_word: 'UNDERDETERMINED' as const,
      raw_text:
        '[LEDGER DETAIL -- v0.73.0 | DEF COLLAPSED (breaks=2, unfooted=0, conceded=0, narrow_cap=0, KS=BROKEN) | CHAL COLLAPSED (breaks=2, unfooted=0, conceded=0, narrow_cap=0)]',
      removed: false,
    };
    const leftOut = {
      seat: 'spark',
      framework_verdict: 'HELD' as const,
      defense_standing: 'SELF-SUPPORTED' as const,
      challenge_standing: 'UNPROVEN' as const,
      conceded_links: 0,
      challenger_conceded_links: 0,
      engine_result_word: 'DEFENDER WINS' as const,
      raw_text: '',
      removed: true,
      not_counted_missing_layers: true,
    };

    // Defender vs Underdetermined (WALL-17748 S1 exact case!)
    const s1DefVsUndet = runScorePanel({ judgments: [leftOut, defWin, undetBroken] });
    assert.equal(s1DefVsUndet.outcome, 'NO VERDICT');
    assert.equal(s1DefVsUndet.panel_verdict, 'NO VERDICT');

    // Challenger vs Underdetermined (both BROKEN tags, different Step 1 words!)
    const s1ChalVsUndet = runScorePanel({ judgments: [leftOut, { ...chalWin, seat: 'sol' }, undetBroken] });
    assert.equal(s1ChalVsUndet.outcome, 'NO VERDICT');
    assert.equal(s1ChalVsUndet.panel_verdict, 'NO VERDICT');

    // PARTIAL Defender vs PARTIAL Underdetermined
    const s1PartialDiff = runScorePanel({
      judgments: [
        leftOut,
        { ...defWin, framework_verdict: 'PARTIAL' },
        { ...undetBroken, framework_verdict: 'PARTIAL' },
      ],
    });
    assert.equal(s1PartialDiff.outcome, 'NO VERDICT');
    assert.equal(s1PartialDiff.panel_verdict, 'NO VERDICT');

    // aggregatePanelOutcomes parity for Defender vs Underdetermined
    const aggDefVsUndet = aggregatePanelOutcomes([
      { seat: 'spark', removed: true, not_counted_missing_layers: true, derived: deriveSeatOutcome(makeCleanLedger()) },
      { seat: 'sol', removed: false, derived: deriveSeatOutcome(makeCleanLedger()) },
      {
        seat: 'chatgpt',
        removed: false,
        derived: {
          ...deriveSeatOutcome(makeCleanLedger()),
          verdict_tag: 'BROKEN',
          result_word: 'UNDERDETERMINED',
          defense_standing: 'COLLAPSED',
          challenge_standing: 'COLLAPSED',
        },
      },
    ]);
    assert.equal(aggDefVsUndet.outcome, 'NO VERDICT');
    assert.equal(aggDefVsUndet.panel_verdict, 'NO VERDICT');

    // S3: l4 > 240 alone is sent back ONCE and NEVER triggers NOT ENTERED or 2nd judging!
    const longL4 = 'A'.repeat(265);
    const longL4Ledger: VerdictLedger = {
      ...makeCleanLedger(),
      links: [
        {
          id: 'D1',
          side: 'DEFENDER',
          status: 'STANDS',
          layers: makeGoodLayers(ROM_1_3, ACTS_2_30, longL4),
        },
        ...makeCleanLedger().links.slice(1),
      ],
    };
    const missingPre = findJudgeDecisionsMissingLayers(longL4Ledger, {
      rounds: SAMPLE_ROUNDS,
      checklist: SAMPLE_CHECKLIST,
      consequenceEnabled: true,
    });
    assert.equal(missingPre.length, 1);
    assert.deepEqual(missingPre[0].codes, ['L4_TOO_LONG']);

    let s3Calls = 0;
    const cpS3 = makeBaseCheckpoint([makeSeatOutcome('sol', longL4Ledger)], true, false);
    const outS3 = await stagePanelLayersSendBack(
      cpS3,
      makeMockTransports(async req => {
        s3Calls++;
        assert.equal(req.stage, 'PANEL_LAYERS_SENDBACK');
        // Judge returns still-long >240 char l4 with valid l1, l3, links
        return {
          text: JSON.stringify({
            items: [{ id: 'D1', layers: makeGoodLayers(ROM_1_3, ACTS_2_30, 'B'.repeat(255)) }],
          }),
        };
      }),
    );
    assert.equal(s3Calls, 1, 'S3: l4 > 240 alone is sent back ONCE');
    assert.equal(countNotEnteredNoLayers(outS3.panel_judgments[0].verdict_ledger), 0, 'S3: l4 > 240 alone is NEVER NOT ENTERED');
    assert.notEqual(outS3.stage_cursor, 'PANEL_LAYERS_SECOND_JUDGING', 'S3: l4 > 240 alone NEVER triggers 2nd judging');
    assert.equal(outS3.panel_judgments[0].removed, false);
    assert.equal(outS3.panel_judgments[0].not_counted_missing_layers, undefined);
  });
});

test('JLL-14: WALL-17748 Question (no alternate/reserve substitution for seat left out for layers)', async () => {
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const clean = makeCleanLedger();
    const seat1LeftOut: JudgeSeatOutcome = {
      ...makeSeatOutcome('spark', clean),
      removed: true,
      not_counted_missing_layers: true,
      not_counted_missing_layers_line: 'NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1',
      removed_reason: 'NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1',
    };
    const seat2 = makeSeatOutcome('sol', clean);
    const seat3 = makeSeatOutcome('chatgpt', clean);
    const cp = makeBaseCheckpoint([seat1LeftOut, seat2, seat3], true, false);
    cp.seats = {
      defender: { seat: 'oracle', fam: 'minimax', api_model: 'minimax/m4' },
      challenger: { seat: 'challenger', fam: 'anthropic', api_model: 'anthropic/sonnet-5.5' },
      panel: [
        { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3' },
        { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol' },
        { seat: 'chatgpt', fam: 'openai', api_model: 'openai/gpt-6.1-terra' },
      ],
      reserve: { seat: 'qwen', fam: 'qwen', api_model: 'qwen/qwen-4-max' },
      alternates: [{ seat: 'grok', fam: 'xai', api_model: 'xai/grok-4.7' }],
      enforcers: [],
    } as any;

    let altLlmCalls = 0;
    const altTransports = makeMockTransports(async () => {
      altLlmCalls++;
      return { text: '{}' };
    });

    // 1) stagePanelOversightAnswers with 1 left-out-layers seat + 2 standing seats skips ALTERNATE_PASS_1!
    const afterOvAns = await stagePanelOversightAnswers(cp, altTransports);
    assert.notEqual(afterOvAns.stage_cursor, 'ALTERNATE_PASS_1', 'Left-out-layers seat must NOT route to ALTERNATE_PASS_1');

    // 2) stageSendbackRereadGate (legacy/no-sb path) with 1 left-out-layers seat skips ALTERNATE_PASS_1!
    const cpLegacy = { ...cp, panel_judgments: cp.panel_judgments.map(j => ({ ...j, verdict_ledger: null })) };
    const afterSb = await stageSendbackRereadGate(cpLegacy as any, altTransports);
    assert.notEqual(afterSb.stage_cursor, 'ALTERNATE_PASS_1', 'Left-out-layers seat must NOT trigger ALTERNATE_PASS_1');
    assert.equal(afterSb.panel_meta?.alt_needed, false);

    // 3) stageAltAccept directly invoked with 1 left-out-layers seat + 2 standing seats computes needed=0 (0 alternates called)!
    const afterAltAccept = await stageAltAccept(cp, altTransports, 1);
    assert.equal(altLlmCalls, 0, 'Zero alternate LLM calls when 1 seat left out for layers and 2 seats stand');
    assert.notEqual(afterAltAccept.stage_cursor, 'ALT_JUDGE');
  });
});

test('JLL-15 (#6023 grader defects): NOT COMPLETE raw_text scrubbed + 1st sheet printed once, removed-seat first_judging_sheets in student report, and E-RECON-LINKS-SENDBACK string/array links', async () => {
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const clean = makeCleanLedger();
    const missingD1Ledger: VerdictLedger = {
      ...clean,
      links: [
        {
          id: 'D1',
          side: 'DEFENDER',
          status: 'STANDS',
          layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'Missing links.' },
        },
        ...clean.links.slice(1),
      ],
    };
    const assertCleanNotComplete = (seat: JudgeSeatOutcome, label: string, cpForMd: DebateCheckpoint): void => {
      assert.equal(seat.removed, true, `${label}: removed`);
      assert.equal(seat.layers_sendback_held, true, `${label}: layers_sendback_held`);
      assert.equal(seat.not_counted_missing_layers, false, `${label}: not_counted_missing_layers=false`);
      assert.ok(seat.raw_text.startsWith('NOT COMPLETE:'), `${label}: raw_text must start with NOT COMPLETE:, got: ${seat.raw_text.slice(0, 120)}`);
      assert.ok(!/\b(?:HELD|BROKEN|PARTIAL)\b/.test(seat.raw_text), `${label}: raw_text must have zero result word`);
      assert.ok(!seat.raw_text.includes('[AUDIT v61'), `${label}: raw_text must have zero [AUDIT v61]`);
      assert.ok(Boolean(seat.first_judging_sheet && seat.first_judging_sheet.includes('VERDICT: HELD')), `${label}: 1st sheet preserved in first_judging_sheet`);
      const md = formatDebateMarkdown(
        {
          ...cpForMd,
          request: {
            ...cpForMd.request,
            defender: { engine: 'minimax', profile: 'oracle', api_model: 'minimax/m4' },
            challenger: { engine: 'anthropic', profile: 'plain', api_model: 'anthropic/sonnet-5.5' },
          },
          panel_judgments: [seat],
        } as any,
        false,
      );
      const heldMatches = md.match(/VERDICT:\s*HELD/g) || [];
      assert.equal(heldMatches.length, 1, `${label}: 1st judging sheet VERDICT: HELD must print AT MOST ONCE (not twice!), got ${heldMatches.length}`);
    };

    // 1a) Send-back double-fail -> NOT COMPLETE raw_text scrubbed + 1st sheet preserved once
    const cpSb = makeBaseCheckpoint([makeSeatOutcome('sol', missingD1Ledger)], true, false);
    const outSb = await stagePanelLayersSendBack(
      cpSb,
      makeMockTransports(async () => {
        throw new Error('502 Bad Gateway');
      }),
    );
    assertCleanNotComplete(outSb.panel_judgments[0], 'sendback_double_fail', outSb);

    // 1b) Second judging unreadable twice (parse retry fail) -> NOT COMPLETE raw_text scrubbed + 1st sheet printed once
    const cpSj = makeBaseCheckpoint([makeSeatOutcome('spark', missingD1Ledger)], true, false);
    const outSj1 = await stagePanelLayersSendBack(
      cpSj,
      makeMockTransports(async () => ({ text: JSON.stringify({ items: [] }) })),
    );
    assert.equal(outSj1.stage_cursor, 'PANEL_LAYERS_SECOND_JUDGING');
    const outSj2 = await stagePanelLayersSecondJudging(
      outSj1,
      makeMockTransports(async () => ({ text: 'I cannot comply with JSON output.' })),
    );
    assertCleanNotComplete(outSj2.panel_judgments[0], 'second_judging_unreadable', outSj2);

    // 1c) Second judging one-call provider error twice -> NOT COMPLETE raw_text scrubbed + 1st sheet printed once
    const cpSjErr = makeBaseCheckpoint([makeSeatOutcome('chatgpt', missingD1Ledger)], true, false);
    const outSjErr1 = await stagePanelLayersSendBack(
      cpSjErr,
      makeMockTransports(async () => ({ text: JSON.stringify({ items: [] }) })),
    );
    const outSjErr2 = await stagePanelLayersSecondJudging(
      outSjErr1,
      makeMockTransports(async () => {
        throw new Error('upstream 503');
      }),
    );
    assertCleanNotComplete(outSjErr2.panel_judgments[0], 'second_judging_onecall_fail', outSjErr2);

    // 2) buildStudentBadTestimonyReportJson includes first_judging_sheets for BOTH seated AND removed NOT COUNTED / NOT COMPLETE seats!
    const seatedSol: JudgeSeatOutcome = {
      ...makeSeatOutcome('sol', clean),
      first_judging_sheet: 'FIRST SHEET FOR SEATED SOL',
    };
    const removedSpark: JudgeSeatOutcome = {
      ...makeSeatOutcome('spark', missingD1Ledger),
      removed: true,
      not_counted_missing_layers: true,
      not_counted_missing_layers_line: 'NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1',
      first_judging_sheet: 'FIRST SHEET FOR REMOVED NOT COUNTED SPARK',
    };
    const removedTerra: JudgeSeatOutcome = {
      ...outSjErr2.panel_judgments[0],
      seat: 'chatgpt',
    };
    const studentRep = buildStudentBadTestimonyReportJson(
      {
        enabled: true,
        config: { enabled: true, studentViewEnabled: true } as any,
        final_entries: [],
        phase2_reading_notes: [],
      } as any,
      [seatedSol, removedSpark, removedTerra],
      SAMPLE_ROUNDS,
    );
    assert.ok(studentRep, 'student report must be built when studentViewEnabled=true');
    assert.ok(studentRep.first_judging_sheets?.sol?.includes('FIRST SHEET FOR SEATED SOL'), 'seated seat first_judging_sheet present');
    assert.ok(studentRep.first_judging_sheets?.spark?.includes('FIRST SHEET FOR REMOVED NOT COUNTED SPARK'), 'removed NOT COUNTED seat first_judging_sheet present');
    assert.ok(studentRep.first_judging_sheets?.chatgpt?.includes('VERDICT: HELD'), 'removed NOT COMPLETE seat first_judging_sheet present');

    // 3) E-RECON-LINKS-SENDBACK accepts Spark-style labelled string links AND GLM-style array links via shared coerceLinksToObject!
    for (const [label, linksReply] of [
      ['spark_string', 'L1 Romans 1:3 carries Davidic flesh seed. L3 Acts 2:30 confirms fruit of David loins.'],
      ['glm_array', ['- L1: Romans 1:3 carries Davidic flesh seed.', '- L3: Acts 2:30 confirms fruit of David loins.']],
    ] as const) {
      const cpRecon = makeBaseCheckpoint([makeSeatOutcome('sol', clean)], true, false);
      cpRecon.central_enforcer_ref = {
        items: [
          {
            id: 'D1',
            kind: 'link',
            grade: 'CONCEDED',
            layers: makeGoodLayers(ROM_1_3, ACTS_2_30, 'Enforcer finds D1 conceded.'),
            reason: 'Enforcer reason.',
          },
        ],
      } as any;
      const reconRes = await runWaveBjReconPhaseForOutcomes(
        cpRecon,
        cpRecon.panel_judgments,
        makeMockTransports(async req => {
          if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
            return {
              text: JSON.stringify({
                replies: [
                  {
                    item_id: 'D1',
                    action: 'ACCEPT',
                    new_grade: 'CONCEDED',
                    layers: { l1: ROM_1_3, l2: 'NOT LAID', l3: ACTS_2_30, l4: 'Accepting conceded without links yet.' },
                    reason: 'Accepted.',
                  },
                ],
              }),
            };
          }
          if (req.stage === 'WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK') {
            return {
              text: JSON.stringify({
                replies: [{ item_id: 'D1', links: linksReply }],
              }),
            };
          }
          throw new Error(`Unexpected stage ${req.stage}`);
        }),
      );
      const replyD1 = (reconRes.repliesBySeat.sol || []).find(r => r.item_id === 'D1');
      assert.ok(replyD1?.layers && hasValidLayerLinks(replyD1.layers, true), `E-RECON-LINKS-SENDBACK (${label}) must accept coerced links`);
      const applied = applyReconsiderationAndOversight(
        clean,
        'sol',
        cpRecon.central_enforcer_ref!,
        reconRes.repliesBySeat.sol || [],
        [],
        undefined,
        { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST },
      );
      const d1Link = applied.ledger.links.find(l => l.id === 'D1');
      assert.equal(d1Link?.status, 'CONCEDED', `${label}: D1 updated cleanly`);
      assert.ok(hasValidLayerLinks(d1Link?.layers, true), `${label}: coerced links preserved on ledger`);
    }
  });
});

test('JLL-16 (WALL-17791 R1-R4 + WALL-17790 #2 + WALL-17795 #2 + WALL-17796 W3): R1 SQL & DB mark, R2 alternate pairing both orders, R3 Layer 1/2/3 + mid-sentence refusal, L3s both ways, R4 header', async () => {
  // === R1: Companion SQL apply + revert verification (Entry 36 + operational_doc s21 + W1 cases (a), (b), (c)) ===
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
  const applySqlPath = path.join(repoRoot, 'sql/judges_left_out_layers_r1/apply_r1_derive_debate_outcome.sql');
  const revertSqlPath = path.join(repoRoot, 'sql/judges_left_out_layers_r1/revert_r1_derive_debate_outcome.sql');
  assert.ok(fs.existsSync(applySqlPath), `Missing R1 apply SQL at ${applySqlPath}`);
  assert.ok(fs.existsSync(revertSqlPath), `Missing R1 revert SQL at ${revertSqlPath}`);
  const applySql = fs.readFileSync(applySqlPath, 'utf8');
  const revertSql = fs.readFileSync(revertSqlPath, 'utf8');

  // Entry 36 checks: zero DROP statements, CRLF-safe norm_md5 guard, ASK 494 A2 grants preserved, LF-only
  assert.ok(!/\bDROP\s+(?:FUNCTION|TRIGGER|TABLE|POLICY)\b/i.test(applySql), 'R1 apply SQL must have 0 DROP statements');
  assert.ok(!/\bDROP\s+(?:FUNCTION|TRIGGER|TABLE|POLICY)\b/i.test(revertSql), 'R1 revert SQL must have 0 DROP statements');
  assert.ok(!applySql.includes('\r'), 'R1 apply SQL must be LF-only');
  assert.ok(!revertSql.includes('\r'), 'R1 revert SQL must be LF-only');
  assert.ok(applySql.includes('md5(replace(prosrc, chr(13) || chr(10), chr(10)))'));
  assert.ok(applySql.includes('REVOKE ALL ON FUNCTION public.derive_debate_outcome(uuid) FROM PUBLIC, anon, authenticated;'));
  assert.ok(applySql.includes('GRANT EXECUTE ON FUNCTION public.derive_debate_outcome(uuid) TO postgres, service_role, lab_seat;'));

  const extractProsrc = (sql: string): string => {
    const m = sql.match(/AS \$function\$([\s\S]*?)\$function\$/);
    assert.ok(m, 'SQL must contain $function$ body');
    return m[1];
  };
  const applyProsrc = extractProsrc(applySql);
  const revertProsrc = extractProsrc(revertSql);
  const applyMd5 = createHash('md5').update(applyProsrc, 'utf8').digest('hex');
  const revertMd5 = createHash('md5').update(revertProsrc, 'utf8').digest('hex');
  assert.equal(revertMd5, 'f7854ff372ee15c3180c006d9fb9a819', 'R1 revert must match exact live norm_md5');
  assert.ok(applySql.includes(`'${revertMd5}'`), 'R1 apply pre-check must guard prior norm_md5');
  assert.ok(applySql.includes(`'${applyMd5}'`), 'R1 apply post-check must assert new norm_md5');
  assert.ok(revertSql.includes(`'${applyMd5}'`), 'R1 revert pre-check must guard applied norm_md5');
  assert.ok(revertSql.includes(`'${revertMd5}'`), 'R1 revert post-check must assert restored norm_md5');

  // operational_doc s21: balanced parentheses inside $function$...$function$
  const checkParenBalance = (body: string) => {
    let d = 0;
    for (const ch of body) {
      if (ch === '(') d++;
      else if (ch === ')') d--;
      assert.ok(d >= 0, 'Negative paren depth in PL/pgSQL body');
    }
    assert.equal(d, 0, 'Unbalanced parentheses in PL/pgSQL body');
  };
  checkParenBalance(applyProsrc);
  checkParenBalance(revertProsrc);

  // Extract the exact R1 regex literal from SQL and simulate the exact SQL branch for W1's 3 cases (a), (b), (c)
  const regexMatch = applyProsrc.match(/verdict_raw ~\* '([^']*NOT COUNTED[^']*)'/);
  assert.ok(regexMatch, 'R1 SQL must match verdict_raw left-out-layers mark');
  const sqlMarkRe = new RegExp(regexMatch[1], 'i');
  const simulateDeriveOutcomeR1 = (rows: Array<{
    seat: string;
    verdict_tag: 'HELD' | 'PARTIAL' | 'BROKEN';
    result_word: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED';
    drv_uncured: number;
    verdict_raw: string;
  }>) => {
    const counted = rows.filter(r => r.drv_uncured === 0);
    const nc = counted.length;
    const tagCounts = new Map<string, number>();
    for (const r of counted) tagCounts.set(r.verdict_tag, (tagCounts.get(r.verdict_tag) || 0) + 1);
    let fv = 'CONTESTED';
    for (const [t, c] of tagCounts.entries()) {
      if (c * 2 > nc) fv = t;
    }
    const suffix = rows.length - nc > 0 ? ` (${rows.length - nc} not counted: debate rule)` : '';
    const v_review = 'UNGRADED \u2014 REVIEW';
    if (nc < 2 || (nc === 2 && fv === 'CONTESTED')) {
      return { outcome: v_review, split: nc === 2 ? `1-1${suffix}` : `0-0${suffix}` };
    }
    const dw = counted.filter(r => r.result_word === 'DEFENDER WINS').length;
    const cw = counted.filter(r => r.result_word === 'CHALLENGER WINS').length;
    const uw = Math.max(0, nc - dw - cw);
    const hasLeftOut = rows.some(r => r.drv_uncured > 0 && sqlMarkRe.test(r.verdict_raw));
    if (nc === 2 && dw < 2 && cw < 2 && uw < 2 && hasLeftOut) {
      return {
        outcome: v_review,
        split: uw > 0 ? `${dw}-${cw}-${uw}${suffix}` : `1-1${suffix}`,
      };
    }
    if (dw * 2 > nc) return { outcome: 'DEFENDER PREVAILS', split: `${dw}-${nc - dw}${suffix}` };
    if (cw * 2 > nc) return { outcome: 'CHALLENGER PREVAILS', split: `${cw}-${nc - cw}${suffix}` };
    const split = uw === nc ? `${dw}-${cw}-${uw}${suffix}` : uw === 0 ? `${Math.max(dw, cw)}-${Math.min(dw, cw)}${suffix}` : `${dw}-${cw}-${uw}${suffix}`;
    return { outcome: 'UNDERDETERMINED', split };
  };

  const leftOutRow = {
    seat: 'spark',
    verdict_tag: 'HELD' as const,
    result_word: 'DEFENDER WINS' as const,
    drv_uncured: 1,
    verdict_raw: 'NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1\n\nDERIVED SUMMARY\nVERDICT: HELD',
  };
  // W1 case (a): 1 seat left out for layers + 2 counted seats with SAME tag (PARTIAL) & DIFFERENT result words -> v_review!
  const r1CaseA1 = simulateDeriveOutcomeR1([
    leftOutRow,
    { seat: 'sol', verdict_tag: 'PARTIAL', result_word: 'CHALLENGER WINS', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
    { seat: 'chatgpt', verdict_tag: 'PARTIAL', result_word: 'UNDERDETERMINED', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
  ]);
  assert.equal(r1CaseA1.outcome, 'UNGRADED \u2014 REVIEW', 'R1 W1(a): PARTIAL CHALLENGER WINS vs PARTIAL UNDERDETERMINED -> v_review');
  assert.equal(r1CaseA1.split, '0-1-1 (1 not counted: debate rule)');
  const r1CaseA2 = simulateDeriveOutcomeR1([
    leftOutRow,
    { seat: 'sol', verdict_tag: 'PARTIAL', result_word: 'DEFENDER WINS', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
    { seat: 'chatgpt', verdict_tag: 'PARTIAL', result_word: 'UNDERDETERMINED', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
  ]);
  assert.equal(r1CaseA2.outcome, 'UNGRADED \u2014 REVIEW', 'R1 W1(a): PARTIAL DEFENDER WINS vs PARTIAL UNDERDETERMINED -> v_review');
  const r1CaseA3 = simulateDeriveOutcomeR1([
    leftOutRow,
    { seat: 'sol', verdict_tag: 'PARTIAL', result_word: 'DEFENDER WINS', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
    { seat: 'chatgpt', verdict_tag: 'PARTIAL', result_word: 'CHALLENGER WINS', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
  ]);
  assert.equal(r1CaseA3.outcome, 'UNGRADED \u2014 REVIEW', 'R1 W1(a): PARTIAL DEFENDER WINS vs PARTIAL CHALLENGER WINS -> v_review');

  // W1 case (b): 1 seat left out for layers + 2 counted seats with EQUAL result words -> that result!
  const r1CaseB1 = simulateDeriveOutcomeR1([
    leftOutRow,
    { seat: 'sol', verdict_tag: 'PARTIAL', result_word: 'CHALLENGER WINS', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
    { seat: 'chatgpt', verdict_tag: 'PARTIAL', result_word: 'CHALLENGER WINS', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
  ]);
  assert.equal(r1CaseB1.outcome, 'CHALLENGER PREVAILS', 'R1 W1(b): equal CHALLENGER WINS -> CHALLENGER PREVAILS');
  assert.equal(r1CaseB1.split, '2-0 (1 not counted: debate rule)');
  const r1CaseB2 = simulateDeriveOutcomeR1([
    leftOutRow,
    { seat: 'sol', verdict_tag: 'PARTIAL', result_word: 'UNDERDETERMINED', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
    { seat: 'chatgpt', verdict_tag: 'PARTIAL', result_word: 'UNDERDETERMINED', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
  ]);
  assert.equal(r1CaseB2.outcome, 'UNDERDETERMINED', 'R1 W1(b): equal UNDERDETERMINED -> UNDERDETERMINED');

  // W1 case (c): NO seat left out for layers (ordinary DRV-removed seat) -> existing stored behavior unchanged!
  const r1CaseC = simulateDeriveOutcomeR1([
    { seat: 'spark', verdict_tag: 'UNKNOWN' as any, result_word: 'UNDERDETERMINED', drv_uncured: 1, verdict_raw: 'NOT COMPLETE: provider error' },
    { seat: 'sol', verdict_tag: 'PARTIAL', result_word: 'CHALLENGER WINS', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
    { seat: 'chatgpt', verdict_tag: 'PARTIAL', result_word: 'UNDERDETERMINED', drv_uncured: 0, verdict_raw: 'VERDICT: PARTIAL' },
  ]);
  assert.equal(r1CaseC.outcome, 'UNDERDETERMINED', 'R1 W1(c): no left-out-layers seat -> stored behavior unchanged');

  // === R2: Alternate pairing excludes not_counted_missing_layers in BOTH orders across BOTH runAlternateMerge AND stagePersistAndDrive ===
  const clean = makeCleanLedger();
  const seatLeftOut: JudgeSeatOutcome = {
    ...makeSeatOutcome('spark', clean),
    removed: true,
    not_counted_missing_layers: true,
    not_counted_missing_layers_line: 'NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1',
    removed_reason: 'NOT COUNTED: 1 RULINGS WITHOUT LAYERS: DEFENDER: D1',
    raw_text: 'DERIVED SUMMARY\nVERDICT: HELD',
  };
  const seatFailed: JudgeSeatOutcome = {
    ...makeSeatOutcome('sol', clean),
    removed: true,
    not_counted_missing_layers: false,
    removed_reason: 'NOT COMPLETE: unreadable reply',
    raw_text: 'NOT COMPLETE: unreadable reply',
  };
  const seatClean = makeSeatOutcome('chatgpt', clean);
  const altSeated = { ...makeSeatOutcome('grok', clean), role: 'alt1' as const };

  for (const [label, primaryOrder] of [
    ['leftOut_first', [seatLeftOut, seatFailed, seatClean]],
    ['failed_first', [seatFailed, seatLeftOut, seatClean]],
  ] as const) {
    // Shared helper
    const paired = pairPrimaryRemovedWithAlternates([...primaryOrder], [altSeated]);
    assert.deepEqual(paired.replacedPrimary.map(j => j.seat), ['sol'], `R2 helper (${label}): alternate replaces failed seat sol, NEVER spark`);
    assert.deepEqual(paired.unreplacedPrimary.map(j => j.seat), ['spark'], `R2 helper (${label}): left-out seat spark stays unreplaced`);
    assert.deepEqual(paired.seated.map(j => j.seat), ['chatgpt', 'grok'], `R2 helper (${label}): seated = chatgpt + grok`);

    // runAlternateMerge
    const merged = runAlternateMerge([...primaryOrder], [altSeated], [], []);
    assert.equal(merged.alternates_payload.length, 1);
    assert.equal(merged.alternates_payload[0].removed_seat, 'sol', `R2 runAlternateMerge (${label}): removed_seat must be sol`);
    assert.equal(merged.alternates_payload[0].alternate_seat, 'grok', `R2 runAlternateMerge (${label}): alternate_seat must be grok`);
    assert.equal(merged.drv_removed_payload[0].seat, 'sol', `R2 runAlternateMerge (${label}): drv_removed must name sol`);

    // stagePersistAndDrive end-to-end (also checks R1 verdict_raw mark guarantee!)
    let recordedAlternates: any = null;
    const recordedJudgments: Array<Record<string, unknown>> = [];
    const cpPersist = makeBaseCheckpoint([...primaryOrder], true, false);
    cpPersist.request = {
      ...cpPersist.request,
      defender: { engine: 'minimax', profile: 'oracle', api_model: 'minimax/m4' },
      challenger: { engine: 'anthropic', profile: 'plain', api_model: 'anthropic/sonnet-5.5' },
    } as any;
    cpPersist.alt1_judgments = [altSeated];
    const persistTransports = {
      llm: { call: async () => ({ text: '{}' }) },
      db: {
        recordDebateRow: async () => ({ debate_id: 'deb-r2-1', recorded: true, ok: true }),
        recordPanelAlternates: async (args: any) => {
          recordedAlternates = args;
          return { ok: true, written: true };
        },
        recordDebateJudgment: async ({ payload }: any) => {
          recordedJudgments.push(payload);
          return { recorded: true, truncated: false, operation: 'inserted' };
        },
        deriveDebateOutcome: async () => ({
          written: true,
          panel_verdict: 'HELD',
          outcome: 'DEFENDER PREVAILS',
          panel_split: '2-0 (1 not counted: debate rule)',
          judged_by: ['chatgpt', 'grok', 'spark'],
        }),
        recordDebateRowTokens: async () => ({ run_cost_usd: 0.01 }),
      },
      drive: {
        createTextFile: async () => ({ fileId: 'drv-r2-1', name: 'Debate.md' }),
      },
    } as unknown as OrchestratorTransports;
    await stagePersistAndDrive(cpPersist, persistTransports);
    assert.equal(recordedAlternates.p_alternates.length, 1, `R2 persist (${label}): 1 alternate recorded`);
    assert.equal(recordedAlternates.p_alternates[0].removed_seat, 'sol', `R2 persist (${label}): p_alternates names failed seat sol, NOT spark`);
    assert.equal(recordedAlternates.p_drv_removed[0].seat, 'sol', `R2 persist (${label}): p_drv_removed names failed seat sol`);
    const sparkRow = recordedJudgments.find(r => r.judge_seat === 'spark');
    assert.ok(sparkRow, `R2/R1 persist (${label}): unreplaced left-out seat spark written to debate_judgments`);
    assert.ok(Number(sparkRow!.drv_uncured) >= 1, `R1 persist (${label}): left-out seat has drv_uncured >= 1`);
    assert.ok(
      sqlMarkRe.test(String(sparkRow!.verdict_raw || '')),
      `R1 persist (${label}): left-out seat verdict_raw carries exact SQL-readable mark; got: ${String(sparkRow!.verdict_raw || '').slice(0, 120)}`,
    );
  }

  // === R3 + WALL-17790 #2 + WALL-17796 W3: "Layer 1: ...; Layer 2: ..." + mid-sentence refusal + "L3's" both ways ===
  // R3 pass: one-string "Layer 1: ...; Layer 2: ..." and "Layer 1: ...; Layer 3: ..."
  const layerStr = coerceLinksToObject(
    'Layer 1: Matthew 1:20 names Joseph as husband; Layer 2: gennao carries begetting sense; Layer 3: Romans 1:3 confirms seed of David.',
  );
  assert.deepEqual(layerStr, {
    l1: 'Matthew 1:20 names Joseph as husband',
    l2: 'gennao carries begetting sense',
    l3: 'Romans 1:3 confirms seed of David.',
  });
  const layerObj = coerceLinksToObject({
    'Layer 1': 'Matthew 1:20 states Joseph.',
    'Layer 3': 'Romans 1:3 states Davidic seed.',
  });
  assert.deepEqual(layerObj, {
    l1: 'Matthew 1:20 states Joseph.',
    l3: 'Romans 1:3 states Davidic seed.',
  });
  const layerLy = parseLayersRecord({
    l1: MATT_1_20,
    l2: 'NOT LAID',
    l3: ROM_1_3,
    links: 'Layer 1: Matthew 1:20 names Joseph; Layer 3: Romans 1:3 confirms seed of David.',
    l4: 'Supported.',
  });
  assert.ok(layerLy && hasValidLayerLinks(layerLy, true), 'R3: "Layer 1: ...; Layer 3: ..." must pass strict layer links');

  // WALL-17796 W3 added test case: "Layer 1" named mid-sentence without colon must open NO link!
  const midLayer1 = coerceLinksToObject('L3: Romans 1:3 confirms the claim that Layer 1 already introduced here.');
  assert.deepEqual(
    midLayer1,
    { l3: 'Romans 1:3 confirms the claim that Layer 1 already introduced here.' },
    'W3 R3 negative: mid-sentence "Layer 1" without colon must open NO link',
  );
  const midLayer1Ly = parseLayersRecord({
    l1: MATT_1_20,
    l2: 'NOT LAID',
    l3: ROM_1_3,
    links: 'L3: Romans 1:3 confirms the claim that Layer 1 already introduced here.',
    l4: 'Supported.',
  });
  assert.equal(hasValidLayerLinks(midLayer1Ly, true), false, 'W3 R3 negative: missing l1 link when Layer 1 is only a mid-sentence mention');

  // WALL-17790 #2 (1 test case each way): "L3's" at a head opens a link; mid-sentence "L3's" without colon opens NO link!
  const l3PossHead = coerceLinksToObject([
    "L1's text names Joseph as husband.",
    "L3's laid rows confirm Davidic flesh seed.",
  ]);
  assert.deepEqual(
    l3PossHead,
    {
      l1: 'text names Joseph as husband.',
      l3: 'laid rows confirm Davidic flesh seed.',
    },
    'WALL-17790 #2 positive: head possessive "L1\'s" / "L3\'s" opens link',
  );
  const l3PossBullet = coerceLinksToObject("- L1: Matthew 1:20 names Joseph.\n- L3's laid rows confirm the seed.");
  assert.deepEqual(l3PossBullet, {
    l1: 'Matthew 1:20 names Joseph.',
    l3: 'laid rows confirm the seed.',
  });
  const l3PossMidRefused = coerceLinksToObject("L1: Matthew 1:20 names Joseph, as L3's laid rows also show here.");
  assert.deepEqual(
    l3PossMidRefused,
    { l1: "Matthew 1:20 names Joseph, as L3's laid rows also show here." },
    'WALL-17790 #2 negative: mid-sentence "L3\'s" without colon must open NO link',
  );
  const l3PossMidLy = parseLayersRecord({
    l1: MATT_1_20,
    l2: 'NOT LAID',
    l3: ROM_1_3,
    links: "L1: Matthew 1:20 names Joseph, as L3's laid rows also show here.",
    l4: 'Supported.',
  });
  assert.equal(hasValidLayerLinks(l3PossMidLy, true), false, 'WALL-17790 #2 negative: mid-sentence L3\'s fails strict links check');

  // === R4: Twice-failed first send-back prints "FIRST JUDGING SHEET, NOT COUNTED" with ZERO "re-judged" ===
  await withEnv({ JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const missingD1: VerdictLedger = {
      ...clean,
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }, ...clean.links.slice(1)],
    };
    const cpTwiceFail = makeBaseCheckpoint([makeSeatOutcome('sol', missingD1)], true, false);
    const outTwiceFail = await stagePanelLayersSendBack(
      cpTwiceFail,
      makeMockTransports(async () => {
        throw new Error('502 Bad Gateway');
      }),
    );
    const removedSol = outTwiceFail.panel_judgments[0];
    assert.equal(removedSol.removed, true);
    const txRemoved = formatDebateMarkdown(
      {
        ...outTwiceFail,
        request: {
          ...outTwiceFail.request,
          defender: { engine: 'minimax', profile: 'oracle', api_model: 'minimax/m4' },
          challenger: { engine: 'anthropic', profile: 'plain', api_model: 'anthropic/sonnet-5.5' },
        },
      } as any,
      false,
    );
    assert.ok(txRemoved.includes('#### FIRST JUDGING SHEET, NOT COUNTED'), 'R4: removed seat header is FIRST JUDGING SHEET, NOT COUNTED');
    assert.ok(!/re-judged/i.test(txRemoved), 'R4: twice-failed send-back transcript must NOT say re-judged');
    const srRemoved = buildStudentBadTestimonyReportJson(
      { enabled: true, config: { enabled: true, studentViewEnabled: true } as any, entries: [] } as any,
      [removedSol],
      SAMPLE_ROUNDS,
    );
    assert.ok(srRemoved.first_judging_sheets?.sol?.startsWith('FIRST JUDGING SHEET, NOT COUNTED\n\n'));
    assert.ok(!/re-judged/i.test(srRemoved.first_judging_sheets?.sol || ''), 'R4: student report must NOT say re-judged');
  });
});
