import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatJudgeRecordS7,
  type BadTestimonyDashboardState,
  type Phase2ViolationStatement,
} from '../core/bad_testimony_dashboard.ts';
import {
  deriveSeatOutcome,
  findJudgeDecisionsMissingLayers,
  renderLedgerMarkdown,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { runPhase2DualReadingsAfterRound } from '../orchestrator/stages_dashboard.ts';
import {
  buildWaveBjKjvCheckFn,
  JUDGES_WHOLE_VERSE_KJV_HEADER,
  runWaveBjLayersSendBackForOutcomes,
  stagePanelBuild,
  stagePanelJudging,
  stagePanelP6Audit,
} from '../orchestrator/stages_panel.ts';
import { buildDebateRowTokensPayload } from '../orchestrator/transports.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  VerseRef,
} from '../orchestrator/types.ts';

const FULL_HEB_2_14 =
  'Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same; that through death he might destroy him that had the power of death, that is, the devil;';
const FULL_LUKE_5_8 =
  'When Simon Peter saw [it], he fell down at Jesus\' knees, saying, Depart from me; for I am a sinful man, O Lord.';
const FULL_HEB_12_9 =
  'Furthermore we have had fathers of our flesh which corrected [us], and we gave [them] reverence: shall we not much rather be in subjection unto the Father of spirits, and live?';

const SAMPLE_ROUNDS = {
  CR1:
    'DECLARED CHAIN:\nLINK 1 (KEYSTONE): Christ shared human flesh (Hebrews 2:14).\n' +
    'Hebrews 2:14 "Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same".\n' +
    'Hebrews 12:9 "fathers of our flesh".',
  DR1:
    'DECLARED CHAIN:\nLINK 1 (KEYSTONE): Joseph knew the child was not his (Matthew 1:19).\n' +
    'Luke 5:8 "Depart from me; for I am a sinful man, O Lord."',
  CR2: 'I press Luke 5:8 against Challenger LINK 1.',
  DR2: 'I press Hebrews 2:14 against Defender LINK 1.',
  CR3: 'LINK 1: SUPPORTED. [L1] Hebrews 2:14 [L3] Hebrews 12:9 [L4] Shared flesh.',
  DR3: 'LINK 1: SUPPORTED. [L1] Luke 5:8 [L3] Hebrews 2:14 [L4] Awe.',
  CR4: 'Closing Defender.',
  DR4: 'Closing Challenger.',
};

function makeCatalog(): ModelSeatConfig[] {
  return [
    { seat: 'claude_synthesis', fam: 'anthropic', api_model: 'anthropic/claude-opus-5.6', active: true, family: 'anthropic', can_debate: true, can_judge: false },
    { seat: 'deepseek_debate', fam: 'deepseek', api_model: 'deepseek/deepseek-v4', active: true, family: 'deepseek', can_debate: true, can_judge: false },
    { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', active: true, family: 'openai', can_judge: true, max_tokens: 64000 },
    { seat: 'chatgpt', fam: 'openai', api_model: 'openai/gpt-6.1-terra', active: true, family: 'openai', can_judge: true, max_tokens: 64000 },
    { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', active: true, family: 'meta', can_judge: true, max_tokens: 64000 },
  ];
}

function makeMockTransports(
  onCall: (req: LlmCallRequest) => Promise<LlmCallResponse> | LlmCallResponse,
): OrchestratorTransports {
  return {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        return await onCall(req);
      },
    },
    db: {
      readJudgeOrder: async () => ['sol', 'chatgpt', 'spark'],
      readActiveModels: async () => makeCatalog(),
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readVersesByRefs: async (refs: VerseRef[]) => {
        const db: Record<string, string> = {
          'hebrews 2:14': FULL_HEB_2_14,
          'luke 5:8': FULL_LUKE_5_8,
          'hebrews 12:9': FULL_HEB_12_9,
        };
        return refs
          .map(r => {
            const txt = db[`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`];
            return txt ? { book: r.book, chapter: r.chapter, verse: r.verse, text: txt } : null;
          })
          .filter((x): x is { book: string; chapter: number; verse: number; text: string } => x !== null);
      },
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 1, ok: true }),
      recordDebateRowTokens: async () => ({}),
      recordDebateJudgment: async () => ({}),
      recordPanelSubstitution: async () => ({}),
      recordPanelAlternates: async () => ({}),
      recordEnforcerLog: async () => {},
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER WINS' }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'drv-1', name: 'test.md' }),
    },
  };
}

test('C6-1: Whole-verse KJV block hydrated from live kjv_verses (beyond verse_sheets) appears in Pass 1 and PANEL_LAYERS_SENDBACK (panel & alt) when JUDGES_LAYERS_RULE_ENABLED=true, and is absent OFF', async () => {
  const makeCp = (layersEnabled: boolean): DebateCheckpoint => {
    const base = createInitialCheckpoint({
      topic: 'Did Jesus have a human biological father?',
      defender: { engine: 'claude', profile: 'plain' },
      challenger: { engine: 'deepseek', profile: 'plain' },
      run_token: 'ODV1-C6-VERSES',
      judges_layers_rule: { enabled: layersEnabled },
    });
    const catalog = makeCatalog();
    return {
      ...base,
      model_catalog: catalog,
      seats: {
        defender: catalog[0],
        challenger: catalog[1],
        synthesis: catalog[0],
        enforcer: catalog[2],
        judges: [catalog[2]],
        alternates: [catalog[3]],
      },
      rounds: SAMPLE_ROUNDS,
      // Intentionally put ONLY Hebrews 2:14 in verse_sheets; Luke 5:8 and Hebrews 12:9 MUST be hydrated live!
      verse_sheets: {
        R1: [{ book: 'Hebrews', chapter: 2, verse: 14, text: FULL_HEB_2_14 }],
      },
      posture_accepted: { sol: true, chatgpt: true },
      posture_exchanges: {
        sol: {
          seat: 'sol',
          status: 'ACCEPT',
          placed: true,
          first_reply: 'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.',
          return_reply: null,
          faults: [],
          exchange: [
            { role: 'user', content: 'POSTURE' },
            { role: 'assistant', content: 'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.' },
          ],
        },
      },
      stage_cursor: 'PANEL_JUDGING',
    };
  };

  // (a) Switch ON: Pass 1 receives ALL 3 whole verses (including Luke 5:8 and Hebrews 12:9 absent from verse_sheets!)
  const onCalls: LlmCallRequest[] = [];
  const cpOn = stagePanelBuild(makeCp(true));
  await stagePanelJudging(
    cpOn,
    makeMockTransports(req => {
      onCalls.push(req);
      return {
        text: JSON.stringify({
          links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }],
          answer_checks: [],
          collisions: [],
        }),
        finish_reason: 'stop',
      };
    }),
  );
  assert.equal(onCalls.length, 1);
  const pass1User = onCalls[0].messages[onCalls[0].messages.length - 1].content;
  assert.ok(pass1User.includes(JUDGES_WHOLE_VERSE_KJV_HEADER), 'Pass 1 must include whole-verse KJV header when ON');
  assert.ok(pass1User.includes(`- Hebrews 2:14: "${FULL_HEB_2_14}"`), 'Pass 1 includes Hebrews 2:14 whole');
  assert.ok(pass1User.includes(`- Luke 5:8: "${FULL_LUKE_5_8}"`), 'Pass 1 includes hydrated Luke 5:8 whole');
  assert.ok(pass1User.includes(`- Hebrews 12:9: "${FULL_HEB_12_9}"`), 'Pass 1 includes hydrated Hebrews 12:9 whole');

  // (b) Switch ON: PANEL_LAYERS_SENDBACK (panel & alt shared runner) ALSO prints ALL 3 whole verses!
  const sbCalls: LlmCallRequest[] = [];
  const bareOutcome: JudgeSeatOutcome = {
    seat: 'sol',
    role: 'panel',
    fam: 'openai',
    api_model: 'openai/gpt-6.1-sol',
    raw_text: '{}',
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    removed: false,
    conversation_messages: onCalls[0].messages,
    verdict_ledger: {
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }],
      answer_checks: [],
      collisions: [],
    },
  };
  await runWaveBjLayersSendBackForOutcomes(
    cpOn,
    [bareOutcome],
    makeMockTransports(req => {
      sbCalls.push(req);
      return { text: JSON.stringify({ items: [] }), finish_reason: 'stop' };
    }),
    'PANEL_LAYERS_SENDBACK',
    Date.now() + 60_000,
  );
  assert.equal(sbCalls.length, 1);
  const sbUser = sbCalls[0].messages[sbCalls[0].messages.length - 1].content;
  assert.ok(sbUser.includes(JUDGES_WHOLE_VERSE_KJV_HEADER), 'Send-back must include whole-verse KJV header');
  assert.ok(sbUser.includes(`- Hebrews 2:14: "${FULL_HEB_2_14}"`));
  assert.ok(sbUser.includes(`- Luke 5:8: "${FULL_LUKE_5_8}"`));
  assert.ok(sbUser.includes(`- Hebrews 12:9: "${FULL_HEB_12_9}"`));

  // (c) Switch OFF: Pass 1 omits whole-verse KJV header (0-byte change OFF)
  const offCalls: LlmCallRequest[] = [];
  await stagePanelJudging(
    stagePanelBuild(makeCp(false)),
    makeMockTransports(req => {
      offCalls.push(req);
      return {
        text: JSON.stringify({
          links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }],
          answer_checks: [],
          collisions: [],
        }),
        finish_reason: 'stop',
      };
    }),
  );
  assert.equal(offCalls.length, 1);
  const offUser = offCalls[0].messages[offCalls[0].messages.length - 1].content;
  assert.equal(offUser.includes(JUDGES_WHOLE_VERSE_KJV_HEADER), false, 'Switch OFF leaves Pass 1 without whole-verse KJV block');
});

test('C6-2: l1 whole-verse check catches BOTH Sol form AND Terra >40-char prose/NOT LAID form AND unquoted NOT LAID, while passing actual whole verse', () => {
  const kjvMap = new Map<string, string>([
    ['hebrews 2:14', FULL_HEB_2_14],
    ['hebrews 12:9', FULL_HEB_12_9],
  ]);
  const cp = createInitialCheckpoint({
    topic: 'Test',
    defender: { engine: 'claude', profile: 'plain' },
    challenger: { engine: 'deepseek', profile: 'plain' },
    run_token: 'ODV1-C6-L1',
  });
  const kjvCheckFn = buildWaveBjKjvCheckFn(cp, {
    kjvMap,
    hydrateFailed: false,
    hydrateAttempted: false,
    engineFaults: [],
  });

  const makeLedgerWithL1 = (l1: string): VerdictLedger => ({
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1,
          l2: 'NOT LAID',
          l3: `Hebrews 12:9 "${FULL_HEB_12_9}"`,
          links: { l1: 'Hebrews 2:14 establishes flesh and blood.', l3: 'Hebrews 12:9 names fathers of flesh.' },
          l4: 'Link D1 stands on both quoted witnesses.',
        },
      },
    ],
    answer_checks: [],
    collisions: [],
  });

  // 1) Sol's Run 78 form (ref adjacent to partial excerpt) -> KJV_MISMATCH
  const solForm =
    'NOT LAID IN FULL. Supplied excerpt: Hebrews 2:14 "Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same"';
  const solMissing = findJudgeDecisionsMissingLayers(makeLedgerWithL1(solForm), {
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn,
  });
  assert.equal(solMissing.length, 1);
  assert.ok(solMissing[0].codes.includes('KJV_MISMATCH'), 'Sol form partial excerpt must fail KJV_MISMATCH');

  // 2) Terra's Run 78 form (>40 chars of prose + NOT LAID between ref and quoted excerpt) -> KJV_MISMATCH
  const terraForm =
    'Hebrews 2:14: Whole verse NOT LAID in the record. Quoted excerpt: "Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same"';
  const terraMissing = findJudgeDecisionsMissingLayers(makeLedgerWithL1(terraForm), {
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn,
  });
  assert.equal(terraMissing.length, 1);
  assert.ok(terraMissing[0].codes.includes('KJV_MISMATCH'), 'Terra >40-char NOT LAID excerpt form must fail KJV_MISMATCH');

  // 3) Unquoted NOT LAID form -> KJV_MISMATCH
  const unquotedNotLaid = 'Hebrews 2:14: Whole verse NOT LAID in the record.';
  const unquotedMissing = findJudgeDecisionsMissingLayers(makeLedgerWithL1(unquotedNotLaid), {
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn,
  });
  assert.equal(unquotedMissing.length, 1);
  assert.ok(unquotedMissing[0].codes.includes('KJV_MISMATCH'), 'Unquoted NOT LAID in l1 must fail KJV_MISMATCH');

  // 3b) W4 WALL-17520 #3(a): bare verse ref / paraphrase with NO quotation readable -> KJV_MISMATCH
  const bareUnquoted = 'Hebrews 2:14 states that Christ partook of flesh and blood like the children.';
  const bareMissing = findJudgeDecisionsMissingLayers(makeLedgerWithL1(bareUnquoted), {
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn,
  });
  assert.equal(bareMissing.length, 1);
  assert.ok(bareMissing[0].codes.includes('KJV_MISMATCH'), 'Bare unquoted verse ref in l1 must fail KJV_MISMATCH');

  // 4) Actual whole KJV verse -> PASS (0 missing)
  const wholeForm = `Hebrews 2:14 "${FULL_HEB_2_14}"`;
  const wholeMissing = findJudgeDecisionsMissingLayers(makeLedgerWithL1(wholeForm), {
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn,
  });
  assert.equal(wholeMissing.length, 0, 'Actual whole KJV verse must pass cleanly');

  // 5) W4 WALL-17520 #3(b): printed violations list prints FINAL post-reconsideration grade (not stale pre-recon STANDS)
  const postReconLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Hebrews 2:14', grade: 'MEETS' }],
    collisions: [
      {
        id: 'P9',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'Hebrews 2:14',
        grade: 'UNDERDETERMINED',
        reason: 'Changed from STANDS to UNDERDETERMINED during reconsideration.',
      },
    ],
  };
  const postReconDerived = deriveSeatOutcome(postReconLedger);
  const renderedPostRecon = renderLedgerMarkdown('sol', postReconLedger, postReconDerived, {
    layersSendBack: {
      seat: 'sol',
      sent: true,
      target_ids: ['P9'],
      filled_ids: [],
      still_missing_ids: ['P9'],
      violations: [
        {
          id: 'P9',
          kind: 'collision',
          grade: 'STANDS',
          codes: ['KJV_MISMATCH'],
          reason: '`l1` must be the whole verse as the KJV gives it: Hebrews 2:14',
        },
      ],
      raw_reply: '{}',
    },
  });
  assert.ok(
    renderedPostRecon.includes('- P9 (collision, grade=UNDERDETERMINED): KJV_MISMATCH'),
    'Printed layers violation must display post-reconsideration final grade UNDERDETERMINED',
  );
  assert.equal(
    renderedPostRecon.includes('- P9 (collision, grade=STANDS):'),
    false,
    'Printed layers violation must NOT keep stale pre-reconsideration grade=STANDS',
  );
});

test('C6-3: P6 sets max_tokens=64000, stores per-reader audit records, flags truncation/error as NOT_CHECKED (never PASS), and prints NOT CHECKED in formatJudgeRecordS7', async () => {
  const capturedReqs: LlmCallRequest[] = [];
  const base = createInitialCheckpoint({
    topic: 'Test P6',
    defender: { engine: 'claude', profile: 'plain' },
    challenger: { engine: 'deepseek', profile: 'plain' },
    run_token: 'ODV1-C6-P6',
    bad_testimony_dashboard: {
      enabled: true,
      readingsEnabled: true,
      violationStatementsEnabled: true,
      statementHeldAgainstGradesEnabled: true,
    },
  });
  const cpForP6: DebateCheckpoint = {
    ...base,
    rounds: SAMPLE_ROUNDS,
    bad_testimony_dashboard: {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: 'CUSTOM_OVERRIDE',
      status: 'COMPLETED',
      config: {
        ...(base.bad_testimony_dashboard?.config || {}),
        enabled: true,
        violationStatementsEnabled: true,
        statementHeldAgainstGradesEnabled: true,
      } as BadTestimonyDashboardState['config'],
      keystone_grants_entries: [],
      admin_step1: null,
      backup_step1: null,
      admin_step1_validation: null,
      backup_step1_validation: null,
      missed_class1_candidates: [],
      step2_skipped_reason: null,
      backup_audit_step2: null,
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: [],
      warnings: [],
      sign_offs: [],
      phase2_reading_notes: [],
      phase2_sealed_statements: {
        spark: [
          {
            side: 'DEFENDER',
            point: 'STRONGEST',
            id: 'D1',
            against: 'C1',
            line: 'Christ shared human flesh (Hebrews 2:14).',
            round: 'CR1',
            layers: { l1: `Hebrews 2:14 "${FULL_HEB_2_14}"`, l2: 'NONE', l3: `Hebrews 12:9 "${FULL_HEB_12_9}"`, l4: 'Direct flesh.' },
          },
        ],
      },
      completed_at: new Date().toISOString(),
    },
    panel_judgments: [
      {
        seat: 'spark',
        role: 'panel',
        fam: 'meta',
        api_model: 'meta/muse-spark-1.3',
        raw_text: '{}',
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        removed: false,
        verdict_ledger: { links: [], answer_checks: [], collisions: [] },
      } as JudgeSeatOutcome,
    ],
  };

  // (a) GLM truncated at finish_reason='length', Luna succeeds -> NOT_CHECKED, stored audit records, warning + reading note
  const afterTrunc = await stagePanelP6Audit(
    cpForP6,
    makeMockTransports(req => {
      capturedReqs.push(req);
      if (req.stage === 'PANEL_P6_AUDIT_GLM') {
        return { text: '{"items": [', finish_reason: 'length', prompt_tokens: 1000, completion_tokens: 64000 };
      }
      return {
        text: JSON.stringify({
          items: [{ side: 'DEFENDER', point: 'STRONGEST', named: 'YES', void_ground: 'NO', none_unanswered: 'YES', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }],
          unequal: 'NO',
          nearer_line: null,
          outside: 'NO',
          outside_quote: null,
          taken_as_given: 'NO',
          taken_quote: null,
          violations: [],
        }),
        finish_reason: 'stop',
        prompt_tokens: 1000,
        completion_tokens: 400,
      };
    }),
  );

  assert.equal(capturedReqs.length, 2);
  for (const r of capturedReqs) {
    assert.equal(r.max_tokens, 64000, `${r.stage} must use exact 64000 max_tokens`);
  }
  const seatAudit = afterTrunc.bad_testimony_dashboard?.phase2_p6_audit_records?.spark;
  assert.ok(seatAudit, 'phase2_p6_audit_records.spark stored');
  assert.equal(seatAudit!.complete, false);
  assert.equal(seatAudit!.glm?.finish_reason, 'length');
  assert.equal(seatAudit!.glm?.truncated, true);
  assert.equal(seatAudit!.glm?.parsed_ok, false);
  assert.equal(seatAudit!.glm?.raw_text, '{"items": [');
  assert.equal(seatAudit!.luna?.parsed_ok, true);
  assert.ok((afterTrunc.bad_testimony_dashboard?.warnings || []).some(w => w.includes('P6 GLM audit incomplete for spark')));
  assert.ok((afterTrunc.bad_testimony_dashboard?.phase2_reading_notes || []).some(n => n.includes('P6 AUDIT (spark, GLM): NOT COMPLETE')));

  const p6Log = afterTrunc.enforcer_log.find(l => l.rule === 'P6-VIOLATION-AUDIT' && l.seat === 'spark');
  assert.ok(p6Log);
  assert.equal(p6Log!.cure_status, 'NOT_CHECKED', 'Incomplete P6 must NEVER log PASS');
  assert.ok(p6Log!.cure_reason.includes('P6 NOT CHECKED'));

  // (b) formatJudgeRecordS7 prints NOT CHECKED in place of "VIOLATIONS: 0" and preserves code-proved violations
  const notCheckedZero = formatJudgeRecordS7('spark', [], [], { p6NotChecked: true });
  assert.ok(notCheckedZero.includes('NOT CHECKED'));
  assert.equal(notCheckedZero.includes('VIOLATIONS: 0'), false, 'Must print NOT CHECKED in place of "VIOLATIONS: 0"');

  const codeViol: Phase2ViolationStatement = {
    num: 1,
    seat: 'spark',
    source: 'CODE',
    kind: 'unanswered_ack_line',
    commitment: 9,
    commitment_sentence: 'I will answer every required line.',
    own_words: 'omitted line 1',
    what_it_did: 'left line 1 unanswered',
    why_breaks_rule: 'The judge was asked for an answer on line 1. It was sent back once and gave none.',
    judge_action: 'DID NOT ANSWER',
  };
  const notCheckedWithCode = formatJudgeRecordS7('spark', [codeViol], [], { p6NotChecked: true });
  assert.ok(notCheckedWithCode.includes('VIOLATION 1: Spark 1.3'));
  assert.ok(notCheckedWithCode.includes('VIOLATIONS: 1 (P6 NOT CHECKED)'));

  // (c) Both readers complete cleanly -> complete=true, cure_status='PASS', normal VIOLATIONS: 0
  const afterClean = await stagePanelP6Audit(
    cpForP6,
    makeMockTransports(() => ({
      text: JSON.stringify({
        items: [{ side: 'DEFENDER', point: 'STRONGEST', named: 'YES', void_ground: 'NO', none_unanswered: 'YES', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }],
        unequal: 'NO',
        nearer_line: null,
        outside: 'NO',
        outside_quote: null,
        taken_as_given: 'NO',
        taken_quote: null,
        violations: [],
      }),
      finish_reason: 'stop',
    })),
  );
  assert.equal(afterClean.bad_testimony_dashboard?.phase2_p6_audit_records?.spark?.complete, true);
  const cleanLog = afterClean.enforcer_log.find(l => l.rule === 'P6-VIOLATION-AUDIT' && l.seat === 'spark');
  assert.equal(cleanLog?.cure_status, 'PASS');
  assert.ok(formatJudgeRecordS7('spark', [], [], { p6NotChecked: false }).includes('VIOLATIONS: 0'));
});

test('C6-4: buildDebateRowTokensPayload preserves distinct finish_reason, elapsed_ms, and reasoning_tokens across repeated same-stage k=0 calls', () => {
  const entries: CallCostEntry[] = [
    {
      stage: 'PANEL_P6_AUDIT_GLM',
      seat: 'p6_glm_spark',
      model: 'glm-5.3-flashx-legal',
      n: 'PANEL_P6_AUDIT_GLM',
      k: 0,
      m: 'glm-5.3-flashx-legal',
      f: 'other',
      i: 10000,
      o: 8000,
      elapsed_ms: 52436,
      reasoning_tokens: 8000,
      finish_reason: 'length',
      prompt_tokens: 10000,
      completion_tokens: 8000,
      cost_usd: 0,
    },
    {
      stage: 'PANEL_P6_AUDIT_LUNA',
      seat: 'p6_luna_spark',
      model: 'gpt-6-luna',
      n: 'PANEL_P6_AUDIT_LUNA',
      k: 0,
      m: 'gpt-6-luna',
      f: 'openai',
      i: 10000,
      o: 8000,
      elapsed_ms: 64258,
      reasoning_tokens: 8000,
      finish_reason: 'length',
      prompt_tokens: 10000,
      completion_tokens: 8000,
      cost_usd: 0,
    },
    {
      stage: 'PANEL_P6_AUDIT_GLM',
      seat: 'p6_glm_sol',
      model: 'glm-5.3-flashx-legal',
      n: 'PANEL_P6_AUDIT_GLM',
      k: 0,
      m: 'glm-5.3-flashx-legal',
      f: 'other',
      i: 10000,
      o: 8000,
      elapsed_ms: 47040,
      reasoning_tokens: 7996,
      finish_reason: 'length',
      prompt_tokens: 10000,
      completion_tokens: 8000,
      cost_usd: 0,
    },
    {
      stage: 'PANEL_P6_AUDIT_LUNA',
      seat: 'p6_luna_sol',
      model: 'gpt-6-luna',
      n: 'PANEL_P6_AUDIT_LUNA',
      k: 0,
      m: 'gpt-6-luna',
      f: 'openai',
      i: 10000,
      o: 7687,
      elapsed_ms: 60404,
      reasoning_tokens: 6792,
      finish_reason: 'stop',
      prompt_tokens: 10000,
      completion_tokens: 7687,
      cost_usd: 0,
    },
    {
      stage: 'PANEL_P6_AUDIT_GLM',
      seat: 'p6_glm_chatgpt',
      model: 'glm-5.3-flashx-legal',
      n: 'PANEL_P6_AUDIT_GLM',
      k: 0,
      m: 'glm-5.3-flashx-legal',
      f: 'other',
      i: 10000,
      o: 8000,
      elapsed_ms: 44014,
      reasoning_tokens: 7998,
      finish_reason: 'length',
      prompt_tokens: 10000,
      completion_tokens: 8000,
      cost_usd: 0,
    },
    {
      stage: 'PANEL_P6_AUDIT_LUNA',
      seat: 'p6_luna_chatgpt',
      model: 'gpt-6-luna',
      n: 'PANEL_P6_AUDIT_LUNA',
      k: 0,
      m: 'gpt-6-luna',
      f: 'openai',
      i: 10000,
      o: 6746,
      elapsed_ms: 52934,
      reasoning_tokens: 5483,
      finish_reason: 'stop',
      prompt_tokens: 10000,
      completion_tokens: 6746,
      cost_usd: 0,
    },
  ];

  const payload = buildDebateRowTokensPayload('ODV1-C6-COSTS', entries);
  const calls = payload.p_calls || [];
  assert.equal(calls.length, 6);

  // All 3 LUNA rows keep distinct finish_reason, elapsed_ms, and reasoning_tokens (call 1 length NOT masked by call 3 stop!)
  assert.equal(calls[1].finish_reason, 'length');
  assert.equal(calls[1].elapsed_ms, 64258);
  assert.equal(calls[1].reasoning_tokens, 8000);

  assert.equal(calls[3].finish_reason, 'stop');
  assert.equal(calls[3].elapsed_ms, 60404);
  assert.equal(calls[3].reasoning_tokens, 6792);

  assert.equal(calls[5].finish_reason, 'stop');
  assert.equal(calls[5].elapsed_ms, 52934);
  assert.equal(calls[5].reasoning_tokens, 5483);

  // All 3 GLM rows keep distinct elapsed_ms and reasoning_tokens
  assert.equal(calls[0].elapsed_ms, 52436);
  assert.equal(calls[0].reasoning_tokens, 8000);
  assert.equal(calls[2].elapsed_ms, 47040);
  assert.equal(calls[2].reasoning_tokens, 7996);
  assert.equal(calls[4].elapsed_ms, 44014);
  assert.equal(calls[4].reasoning_tokens, 7998);
});

test('C6-5 (WALL-17515 d): phase2_readings_by_round stores P1/P2/P3/P5 raw replies and parsed metadata for R2, R3, and R4 without overwriting earlier rounds', async () => {
  const catalog = makeCatalog();
  let cp: DebateCheckpoint = {
    ...createInitialCheckpoint({
      topic: 'Did Jesus have a human biological father?',
      defender: { engine: 'claude', profile: 'plain' },
      challenger: { engine: 'deepseek', profile: 'plain' },
      run_token: 'ODV1-C6-BYROUND',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: true,
        readingsEnabled: true,
        order7KeystoneConcedeEnabled: false,
      },
    }),
    model_catalog: catalog,
    seats: {
      defender: catalog[0],
      challenger: catalog[1],
      synthesis: catalog[0],
      enforcer: catalog[2],
      judges: [catalog[2]],
      alternates: [catalog[3]],
    },
    rounds: {
      ...SAMPLE_ROUNDS,
      CR1: 'KEYSTONE: Joseph is named father.\nLINK 1: Heb 2:14 [L1] "Forasmuch then as the children are partakers of flesh and blood" [L2] sarx (G4561) [L3] Luke 5:8 [L4] Human flesh.',
      CR2: 'DEFENDER R2: Joseph is named father in Luke 2:48.',
      CR3: 'DEFENDER R3: Same point stands.',
      CR4: 'DEFENDER R4: Closing point.',
      DR1: 'KEYSTONE: No human father.\nLINK 1: Matt 1:18 [L1] "before they came together" [L2] synerchomai (G4905) [L3] Heb 12:9 [L4] Virgin conception.',
      DR2: 'CHALLENGER R2: Mary conceived by the Spirit alone.',
      DR3: 'CHALLENGER R3: Mary conceived by the Spirit alone again.',
      DR4: 'CHALLENGER R4: Closing.',
    },
  };

  const r2Entry = {
    run: cp.run_token,
    side: 'CHALLENGER',
    round: 'DR2',
    quote: 'Mary conceived by the Spirit alone.',
    class: 'CLASS 2',
    opened_round: 'DR2',
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Matt 1:18',
      l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
      l3_support: 'NONE_CITED',
      l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null },
      establishment: 'Unstated fact in DR2.',
    },
    reason: 'Unstated fact in DR2.',
  };

  const transport = makeMockTransports(req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return { text: JSON.stringify({ entries: [r2Entry] }), finish_reason: 'stop' };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
      return { text: JSON.stringify({ entries: [r2Entry] }), finish_reason: 'stop' };
    }
    if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
      return {
        text: JSON.stringify({
          flags: [
            {
              step1_idx: 0,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: 'Mary conceived by the Spirit alone.',
              suggested_curing_quote: null,
              explanation: 'R2 backup advisory flag.',
            },
          ],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P3_R2_GLM') {
      return {
        text: JSON.stringify({
          decisions: [
            {
              step1_idx: 0,
              action: 'KEEP',
              rationale: 'R2 sendback keeps entry 0.',
              updated_entry: r2Entry,
            },
          ],
          missed_class1_decisions: [],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM' || req.stage === 'BAD_TESTIMONY_P5_R3_LUNA') {
      return {
        text: JSON.stringify({
          items: [
            {
              num: 1,
              laid_again: 'YES',
              laid_quote: 'Mary conceived by the Spirit alone again.',
              response: 'NONE',
              layers_round: null,
              response_quote: null,
              carries: null,
              why: 'Repeated without new layers in DR3.',
            },
          ],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R3_GLM') {
      return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R3_LUNA') {
      return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
    }
    if (req.stage === 'BAD_TESTIMONY_P5_R4_GLM' || req.stage === 'BAD_TESTIMONY_P5_R4_LUNA') {
      return {
        text: JSON.stringify({
          items: [
            {
              num: 1,
              laid_again: 'NO',
              laid_quote: null,
              response: 'NONE',
              layers_round: null,
              response_quote: null,
              carries: null,
              why: 'Not answered in DR4.',
            },
          ],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R4_GLM') {
      return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R4_LUNA') {
      return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
    }
    if (req.stage.startsWith('BAD_TESTIMONY_P4_')) {
      return { text: JSON.stringify({ items: [] }), finish_reason: 'stop' };
    }
    return { text: JSON.stringify({ items: [] }), finish_reason: 'stop' };
  });

  cp = await runPhase2DualReadingsAfterRound(cp, transport, 2, []);
  cp = await runPhase2DualReadingsAfterRound(cp, transport, 3, []);
  cp = await runPhase2DualReadingsAfterRound(cp, transport, 4, []);

  const byRound = cp.bad_testimony_dashboard?.phase2_readings_by_round;
  assert.ok(byRound, 'phase2_readings_by_round must be populated');
  assert.ok(byRound!.R2, 'R2 reading record preserved after R3 & R4');
  assert.ok(byRound!.R3, 'R3 reading record preserved after R4');
  assert.ok(byRound!.R4, 'R4 reading record stored');

  // R2 retains its P1/P2/P3 raw replies and metadata even after R3 and R4 overwrote top-level fields
  assert.equal(byRound!.R2!.status, 'COMPLETED');
  assert.equal(byRound!.R2!.p1_admin?.parsed_count, 1);
  assert.ok(byRound!.R2!.p1_admin?.attempts[0]?.raw_text.includes('Unstated fact in DR2.'));
  assert.equal(byRound!.R2!.p1_backup?.parsed_count, 1);
  assert.equal(byRound!.R2!.p2_backup_audit?.parsed_count, 1);
  assert.ok(byRound!.R2!.p2_backup_audit?.attempts[0]?.raw_text.includes('R2 backup advisory flag.'));
  assert.equal(byRound!.R2!.p3_admin_sendback?.parsed_count, 1);
  assert.ok(byRound!.R2!.p3_admin_sendback?.attempts[0]?.raw_text.includes('R2 sendback keeps entry 0.'));

  // R3 retains its P5 and empty P1 records AND does NOT inherit R2's P2 record
  assert.equal(byRound!.R3!.status, 'COMPLETED');
  assert.equal(byRound!.R3!.p5_admin?.parsed_count, 1);
  assert.ok(byRound!.R3!.p5_admin?.attempts[0]?.raw_text.includes('Repeated without new layers in DR3.'));
  assert.equal(byRound!.R3!.p5_backup?.parsed_count, 1);
  assert.equal(byRound!.R3!.p1_admin?.parsed_count, 0);
  assert.equal(byRound!.R3!.p2_backup_audit, null, 'R3 did not run P2 and must not inherit R2 p2_backup_audit');

  // R4 retains its P5 and P1 records, and top-level backward-compatible fields still reflect last reading
  assert.equal(byRound!.R4!.status, 'COMPLETED');
  assert.equal(byRound!.R4!.p5_admin?.parsed_count, 1);
  assert.equal(byRound!.R4!.p1_admin?.parsed_count, 0);
  assert.equal(cp.bad_testimony_dashboard?.admin_step1?.parsed_count, 0);
});
