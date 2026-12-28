/**
 * Phase 106 (`glm-comprehension-line-review`, `WALL-17470`/`17471`/`17475 A`):
 * Verifies `applyBackupReaderSystemAdditions` (training-ban + comprehension line)
 * is applied identically to BOTH Dashboard readers (`btd_admin`/GLM and `btd_backup`/Luna)
 * across P1, P3, P4, P5, P6, and send-back calls without mutating shared prompt constants.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyBackupReaderSystemAdditions,
  getEffectiveReaderPosturePrompt,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_P6_AUDIT_PROMPT,
  phase2P6AuditPrompt,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  READER_COMPREHENSION_LINE,
  READER_POSTURE_ACCEPT_LINE,
  READER_POSTURE_D6_PROMPT,
  READER_TRAINING_BAN_LINE,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReadersLayersRule,
  placeForReaderKey,
} from '../core/readers_layers_rule.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  callDashboardModelWithRetry,
  type DashboardModelCallSpec,
} from '../orchestrator/stages_dashboard.ts';
import { stagePanelP6Audit } from '../orchestrator/stages_panel.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

function countOccurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function makeSignedExchange(seat: 'btd_admin' | 'btd_backup') {
  return {
    seat,
    status: 'ACCEPT' as const,
    placed: true,
    first_reply: `R1-R9 confirmed.\n${READER_POSTURE_ACCEPT_LINE}`,
    return_reply: null,
    faults: [],
    lines: {},
    exchange: [
      { role: 'user', content: READER_POSTURE_D6_PROMPT },
      { role: 'assistant', content: `R1-R9 confirmed.\n${READER_POSTURE_ACCEPT_LINE}` },
    ],
  };
}

function makeMockCp(withSignedPosture: boolean): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax', profile: 'oracle' },
    challenger: { engine: 'grok', profile: 'plain' },
  });
  cp.rounds = {
    CR1: 'DEFENDER R1 Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."',
    DR1: 'CHALLENGER R1 Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
  };
  if (withSignedPosture) {
    cp.reader_posture_exchanges = {
      btd_admin: makeSignedExchange('btd_admin'),
      btd_backup: makeSignedExchange('btd_backup'),
    };
  }
  return cp;
}

function makeCapturingTransports(
  captured: Array<{ stage: string; seat: string; messages: Array<{ role: string; content: string }> }>,
  replyText = '{"entries":[],"flags":[],"decisions":[],"items":[],"unequal":[],"violations":[]}',
): OrchestratorTransports {
  return {
    llm: {
      call: async req => {
        captured.push({
          stage: req.stage,
          seat: req.seat,
          messages: req.messages.map(m => ({ role: m.role, content: m.content })),
        });
        return {
          text: replyText,
          finish_reason: 'stop',
          prompt_tokens: 1000,
          completion_tokens: 200,
          call_cost: 0.005,
        };
      },
    },
    db: {
      readModelConfig: async () => [],
      readJudgeOrder: async () => ({ panel: [], alternate: [] }),
      readVersesByRefs: async () => [],
      readLexiconByStrongs: async () => [],
      readArsenal: async () => ({ guards: [], sights: [], conclusions: [], tensions: [] }),
      writeDebateRow: async () => {},
      writeDebateJudgment: async () => {},
      writeEnforcerLog: async () => {},
    },
  } as unknown as OrchestratorTransports;
}

test('GLC-1: shared prompt constants stay untouched and applyBackupReaderSystemAdditions is idempotent across P1-P6', () => {
  const prompts = [
    ['P1', PHASE2_READER_P1_PROMPT],
    ['P2', PHASE2_BACKUP_P2_PROMPT],
    ['P3', PHASE2_SENDBACK_P3_PROMPT],
    ['P4', PHASE2_KEYSTONE_P4_PROMPT],
    ['P5', PHASE2_RESPONSE_P5_PROMPT],
    ['P6', PHASE2_P6_AUDIT_PROMPT],
  ] as const;

  for (const [label, raw] of prompts) {
    assert.equal(countOccurrences(raw, READER_COMPREHENSION_LINE), 0, `${label} raw constant must stay untouched`);
    assert.equal(countOccurrences(raw, READER_TRAINING_BAN_LINE), 0, `${label} raw constant must stay untouched`);
    const out = applyBackupReaderSystemAdditions(raw);
    assert.equal(out, `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${raw}`, `${label} exact head lines`);
    assert.equal(applyBackupReaderSystemAdditions(out), out, `${label} idempotent`);
  }
});

test('GLC-2: callDashboardModelWithRetry sends exact training-ban + comprehension head lines on all GLM (btd_admin) and Luna (btd_backup) calls', async () => {
  const specs: Array<Pick<DashboardModelCallSpec, 'role' | 'stage' | 'seat' | 'model' | 'fam' | 'systemPrompt' | 'requiredArrayKey'>> = [
    { role: 'ADMIN_STEP1', stage: 'BAD_TESTIMONY_P1_R1_GLM', seat: 'btd_admin', model: 'glm-5.3-flashx-legal', fam: 'zai', systemPrompt: PHASE2_READER_P1_PROMPT, requiredArrayKey: 'entries' },
    { role: 'ADMIN_SENDBACK_STEP2', stage: 'BAD_TESTIMONY_P3_R1_GLM', seat: 'btd_admin', model: 'glm-5.3-flashx-legal', fam: 'zai', systemPrompt: PHASE2_SENDBACK_P3_PROMPT, requiredArrayKey: 'decisions' },
    { role: 'ADMIN_STEP1', stage: 'BAD_TESTIMONY_P4_DEFENDER_GLM', seat: 'btd_admin', model: 'glm-5.3-flashx-legal', fam: 'zai', systemPrompt: PHASE2_KEYSTONE_P4_PROMPT, requiredArrayKey: 'items' },
    { role: 'ADMIN_STEP1', stage: 'BAD_TESTIMONY_P5_R1_GLM', seat: 'btd_admin', model: 'glm-5.3-flashx-legal', fam: 'zai', systemPrompt: PHASE2_RESPONSE_P5_PROMPT, requiredArrayKey: 'items' },
    { role: 'BACKUP_STEP1', stage: 'BAD_TESTIMONY_P1_R1_LUNA', seat: 'btd_backup', model: 'gpt-6-luna', fam: 'openai', systemPrompt: PHASE2_READER_P1_PROMPT, requiredArrayKey: 'entries' },
  ];

  for (const withSignedPosture of [true, false]) {
    const captured: Array<{ stage: string; seat: string; messages: Array<{ role: string; content: string }> }> = [];
    const cp = makeMockCp(withSignedPosture);
    const transports = makeCapturingTransports(captured);

    for (const s of specs) {
      const addedCosts: CallCostEntry[] = [];
      const res = await callDashboardModelWithRetry(
        cp,
        transports,
        { ...s, maxTokens: 4096, temperature: null, timeoutMs: 30_000, stream: false, userPrompt: 'test user prompt' },
        addedCosts,
        Date.now() + 30_000,
      );
      assert.equal(res.record.attempt_status, 'OK');
    }

    assert.equal(captured.length, specs.length);
    const effectivePosture = getEffectiveReaderPosturePrompt();
    for (let i = 0; i < specs.length; i++) {
      const place = placeForReaderKey(specs[i].requiredArrayKey, specs[i].systemPrompt);
      const effectiveBase = place ? applyReadersLayersRule(specs[i].systemPrompt, place) : specs[i].systemPrompt;
      const expectedBody = applyBackupReaderSystemAdditions(effectiveBase);
      const expectedSys = withSignedPosture ? expectedBody : `${effectivePosture}\n\n${expectedBody}`;
      assert.equal(captured[i].messages[0].content, expectedSys, `${specs[i].stage} (signed=${withSignedPosture})`);
    }
  }
});

test('GLC-3: stagePanelP6Audit sends exact training-ban + comprehension head lines to BOTH GLM and Luna (WALL-17475 A)', async () => {
  const captured: Array<{ stage: string; seat: string; messages: Array<{ role: string; content: string }> }> = [];
  const cp = makeMockCp(true);
  cp.request = {
    ...cp.request,
    bad_testimony_dashboard: {
      enabled: true,
      violationStatementsEnabled: true,
      statementHeldAgainstGradesEnabled: true,
    },
  };
  cp.panel_judgments = [
    {
      seat: 'judge_1',
      role: 'panel',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      raw_text: '{}',
      verdict_tag: 'HELD',
      removed: false,
      judge_statement: [{ num: 1, text: 'I will check every link against the quoted verse.' }],
      verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] },
    } as DebateCheckpoint['panel_judgments'][number],
  ];
  cp.bad_testimony_dashboard = {
    enabled: true,
    status: 'COMPLETE',
    phase2_sealed_statements: { judge_1: [{ num: 1, text: 'I will check every link against the quoted verse.' }] },
    warnings: [],
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];

  await stagePanelP6Audit(
    cp,
    makeCapturingTransports(
      captured,
      JSON.stringify({ items: [], unequal: [], nearer_line: null, outside: null, outside_quote: null, taken_as_given: null, taken_quote: null, violations: [] }),
    ),
  );
  const glmCall = captured.find(c => c.stage === 'PANEL_P6_AUDIT_GLM');
  const lunaCall = captured.find(c => c.stage === 'PANEL_P6_AUDIT_LUNA');
  assert.ok(glmCall && lunaCall);
  const expectedP6 = applyBackupReaderSystemAdditions(applyReadersLayersRule(phase2P6AuditPrompt(), 'P6'));
  assert.equal(glmCall.messages[0].content, expectedP6);
  assert.equal(lunaCall.messages[0].content, expectedP6);
});
