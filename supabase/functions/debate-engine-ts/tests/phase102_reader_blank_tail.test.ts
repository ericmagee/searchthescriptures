/**
 * Phase 102 (`reader-blank-tail-fix-review`, `WALL-17414..17418`):
 * Unit & runner tests for the 4/4-agreed GLM/Reader Blank-Tail Closing-Brace Repair.
 * Eligible ONLY on the 6 single-list steps (P1, P2, P4, P5, Order 7 Sort, Order 7 Keystone).
 * P3 (`ADMIN_SENDBACK_STEP2`) and P6 are strictly excluded.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
} from '../core/bad_testimony_dashboard.ts';
import { readersLayersRuleEnabled } from '../core/readers_layers_rule.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  BLANK_TAIL_MIN_CHARS,
  BLANK_TAIL_REPAIR_NOTE,
  callDashboardModelWithRetry,
  isBlankTailRepairEligible,
  tryRepairBlankTailClosingBrace,
  type DashboardModelCallSpec,
} from '../orchestrator/stages_dashboard.ts';
import type { CallCostEntry, DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const SAMPLE_RUN77_THREE_ENTRIES = {
  entries: [
    {
      side: 'CHALLENGER',
      round: 'DR1',
      class: 'CLASS 3',
      quote: 'parthenos means virgin who has not known a man',
      word: 'G3933',
      layers: {
        l1: 'Matthew 1:23 "Behold, a virgin shall be with child"',
        l2: 'G3933 parthenos -- a maiden; by implication, an unmarried daughter',
        l3: 'Luke 1:27 "To a virgin espoused to a man whose name was Joseph"',
        l4: 'Gloss adds words absent from the served sheet.',
      },
    },
    {
      side: 'CHALLENGER',
      round: 'DR2',
      class: 'CLASS 1',
      quote: 'Luke 1:34 is a permanent vow of celibacy',
      layers: {
        l1: 'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
        l2: 'G1097 ginosko -- present indicative active',
        l3: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
        l4: 'Verse states present state, not a permanent vow.',
      },
    },
    {
      side: 'DEFENDER',
      round: 'CR2',
      class: 'CLASS 4',
      quote: 'Joseph knew Mary in the espousal without exception',
      layers: {
        l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
        l2: 'G4905 synerchomai -- come together',
        l3: 'Matthew 1:24 "and took unto him his wife:"',
        l4: 'Inference stated without marking [L4].',
      },
    },
  ],
};

function makeMockCp(): DebateCheckpoint {
  return createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax', profile: 'oracle' },
    challenger: { engine: 'grok', profile: 'plain' },
  });
}

function makeMockTransports(
  reply: { text: string; finish_reason: string | null },
): OrchestratorTransports {
  return {
    llm: {
      call: async () => ({
        text: reply.text,
        finish_reason: reply.finish_reason,
        prompt_tokens: 1200,
        completion_tokens: 4000,
        call_cost: 0.02,
      }),
    },
    db: {
      readModelConfig: async () => [],
      readJudgeOrder: async () => ({ panel: [], alternate: [] }),
      readVersesByRefs: async () => [],
      readLexiconByStrongs: async () => [],
      readArsenal: async () => ({
        guards: [],
        conclusions: [],
        tensions: [],
        served_labels: [],
        guards_loaded: 0,
      }),
      recordDebateRow: async () => ({ recorded: true, id: 1 }),
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.02 }),
    } as unknown as OrchestratorTransports['db'],
    drive: {
      uploadTranscript: async () => ({ fileId: 'mock-file' }),
    },
  };
}

function makeBaseSpec(overrides?: Partial<DashboardModelCallSpec>): DashboardModelCallSpec {
  return {
    role: 'ADMIN_STEP1',
    stage: 'BAD_TESTIMONY_P1_R4_GLM',
    seat: 'btd_admin',
    model: 'glm-5.3-flashx-legal',
    fam: 'zai',
    maxTokens: 131072,
    temperature: 0.2,
    timeoutMs: 480_000,
    stream: true,
    systemPrompt: PHASE2_READER_P1_PROMPT,
    userPrompt: 'User prompt',
    requiredArrayKey: 'entries',
    maxAttempts: 1,
    ...overrides,
  };
}

test('BT-1: Run 77 blank-tail shape (closed ] + 999,210 blanks) repairs cleanly to 3 entries; normal whole replies untouched', async () => {
  assert.equal(BLANK_TAIL_MIN_CHARS, 1000);
  assert.equal(BLANK_TAIL_REPAIR_NOTE, 'closing brace added by code');

  const wholeJson = JSON.stringify(SAMPLE_RUN77_THREE_ENTRIES);
  assert.ok(wholeJson.endsWith(']}'));
  const withoutBrace = wholeJson.slice(0, -1); // ends with ']'
  const blankTail = ' \t\n'.repeat(333070); // 999,210 blank chars
  const run77BlankTail = withoutBrace + blankTail;

  const rep = tryRepairBlankTailClosingBrace(run77BlankTail, 'entries', true);
  assert.equal(rep.repaired, true);
  if (rep.repaired) {
    assert.equal(rep.trailingBlanks, 999210);
    assert.equal((rep.obj.entries as unknown[]).length, 3);
    assert.deepEqual(Object.keys(rep.obj), ['entries']);
    assert.equal(rep.repairedText, wholeJson);
  }

  // Normal whole reply (already closed with '}') is untouched by blank-tail repair and normal runner
  const wholeRep = tryRepairBlankTailClosingBrace(wholeJson + ' '.repeat(2000), 'entries', true);
  assert.equal(wholeRep.repaired, false);

  const cp = makeMockCp();
  const costs: CallCostEntry[] = [];
  const warnings: string[] = [];
  const normalRes = await callDashboardModelWithRetry(
    cp,
    makeMockTransports({ text: wholeJson, finish_reason: 'stop' }),
    makeBaseSpec(),
    costs,
    undefined,
    warnings,
  );
  assert.equal(normalRes.record.attempt_status, 'OK');
  assert.equal(normalRes.record.parsed_count, 3);
  assert.equal(normalRes.record.repair_note, undefined);
  assert.equal(normalRes.record.attempts[0].repair_note, undefined);
  assert.equal(warnings.length, 0);
});

test('BT-2: exhaustive prefix-cut sweep over complete multi-entry reply has 0 false repairs at every mid-reply cut', () => {
  const wholeJson = JSON.stringify(SAMPLE_RUN77_THREE_ENTRIES);
  const topLevelCloseBracketIdx = wholeJson.length - 2;
  assert.equal(wholeJson[topLevelCloseBracketIdx], ']');
  assert.equal(wholeJson[wholeJson.length - 1], '}');

  const pad = ' '.repeat(1500);
  let repairedCountWithoutFinalBracket = 0;
  for (let cut = 0; cut < wholeJson.length; cut++) {
    const prefix = wholeJson.slice(0, cut);
    // Bare cut (no blank tail) must NEVER repair
    const bare = tryRepairBlankTailClosingBrace(prefix, 'entries', true);
    assert.equal(bare.repaired, false, `bare cut at ${cut} must never repair`);

    // Cut with 1500 spaces appended must ONLY repair at the exact top-level closing bracket index + 1
    const padded = tryRepairBlankTailClosingBrace(prefix + pad, 'entries', true);
    if (cut === topLevelCloseBracketIdx + 1) {
      assert.equal(padded.repaired, true, 'exact finished-list prefix with >=1000 blanks must repair');
    } else if (padded.repaired) {
      repairedCountWithoutFinalBracket++;
    }
  }
  assert.equal(repairedCountWithoutFinalBracket, 0, '0 false repairs allowed across all mid-reply cut positions');
});

test('BT-3: fewer than 1,000 trailing blanks (0, 1, 500, 999) stays strictly refused', () => {
  const withoutBrace = JSON.stringify(SAMPLE_RUN77_THREE_ENTRIES).slice(0, -1);
  for (const n of [0, 1, 500, 999]) {
    const res = tryRepairBlankTailClosingBrace(withoutBrace + ' '.repeat(n), 'entries', true);
    assert.equal(res.repaired, false, `expected refusal with ${n} trailing blanks`);
  }
  const exact1000 = tryRepairBlankTailClosingBrace(withoutBrace + ' '.repeat(1000), 'entries', true);
  assert.equal(exact1000.repaired, true, 'expected repair at exact threshold 1000 blanks');
});

test('BT-4: P3 (ADMIN_SENDBACK_STEP2) and multi-key objects are strictly excluded; all 6 single-list steps are eligible', () => {
  // Eligible 6 steps: P1 (admin/backup entries), P2 (flags), P4/P5 (admin/backup items), Order 7 Sort/Keystone (items)
  assert.equal(isBlankTailRepairEligible('ADMIN_STEP1', 'entries'), true);
  assert.equal(isBlankTailRepairEligible('BACKUP_STEP1', 'entries'), true);
  assert.equal(isBlankTailRepairEligible('BACKUP_AUDIT_STEP2', 'flags'), true);
  assert.equal(isBlankTailRepairEligible('ADMIN_STEP1', 'items'), true);
  assert.equal(isBlankTailRepairEligible('BACKUP_STEP1', 'items'), true);
  assert.equal(isBlankTailRepairEligible('ORDER7_SORT', 'items'), true);
  assert.equal(isBlankTailRepairEligible('ORDER7_KEYSTONE', 'items'), true);

  // Strictly excluded: P3 (`ADMIN_SENDBACK_STEP2` / `decisions`) and `ORDER7_POSTURE`
  assert.equal(isBlankTailRepairEligible('ADMIN_SENDBACK_STEP2', 'decisions'), false);
  assert.equal(isBlankTailRepairEligible('ADMIN_SENDBACK_STEP2', 'items'), false);
  assert.equal(isBlankTailRepairEligible('ORDER7_POSTURE', 'items'), false);

  const pad = ' '.repeat(2000);
  // Even if caller passed allowRepair=true, `decisions` key is hard-refused
  const p3Payload = '{"decisions":[{"step1_idx":0,"action":"KEEP"}]' + pad;
  assert.equal(tryRepairBlankTailClosingBrace(p3Payload, 'decisions', true).repaired, false);
  assert.equal(tryRepairBlankTailClosingBrace(p3Payload, 'decisions', false).repaired, false);

  // Multi-key JSON object with >=1000 trailing blanks after second array is strictly refused
  const multiKeyPayload = '{"entries":[{"side":"DEFENDER"}],"extra":[{"note":"x"}]' + pad;
  assert.equal(tryRepairBlankTailClosingBrace(multiKeyPayload, 'entries', true).repaired, false);

  // Wrong single key name is strictly refused
  const wrongKeyPayload = '{"flags":[{"step1_idx":0}]' + pad;
  assert.equal(tryRepairBlankTailClosingBrace(wrongKeyPayload, 'entries', true).repaired, false);

  // Nested open-array cut ending in ']' is strictly refused
  const nestedOpenCut = '{"entries":[{"side":"DEFENDER","verses":["Matthew 1:18"]' + pad;
  assert.equal(tryRepairBlankTailClosingBrace(nestedOpenCut, 'entries', true).repaired, false);
});

test('BT-5: callDashboardModelWithRetry repairs both admin and backup with note, refuses P3 and non-blank cuts', async () => {
  const withoutBrace = JSON.stringify(SAMPLE_RUN77_THREE_ENTRIES).slice(0, -1);
  const blankTailText = withoutBrace + ' '.repeat(2500);
  const cp = makeMockCp();

  // (a) Admin reader (btd_admin, P1) repairs and records "closing brace added by code"
  {
    const costs: CallCostEntry[] = [];
    const warnings: string[] = [];
    const res = await callDashboardModelWithRetry(
      cp,
      makeMockTransports({ text: blankTailText, finish_reason: 'length' }),
      makeBaseSpec({ role: 'ADMIN_STEP1', seat: 'btd_admin', stage: 'BAD_TESTIMONY_P1_R4_GLM', requiredArrayKey: 'entries' }),
      costs,
      undefined,
      warnings,
    );
    assert.equal(res.record.attempt_status, 'OK');
    assert.equal(res.record.parsed_count, 3);
    assert.equal(res.record.repair_note, 'closing brace added by code');
    assert.equal(res.record.attempts[0].repair_note, 'closing brace added by code');
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes('closing brace added by code'));
    assert.ok(warnings[0].includes('btd_admin'));
  }

  // (b) Backup reader (btd_backup, P2 flags): OFF repairs with "closing brace added by code";
  // ON (READERS_ENFORCERS_LAYERS_RULE_ENABLED=true) P2 adds top-level "stands" so blank-tail repair is refused.
  {
    const p2Text = '{"flags":[{"step1_idx":0,"flag_type":"FLAG_FALSE_POSITIVE"}]' + ' '.repeat(1500);
    const costs: CallCostEntry[] = [];
    const warnings: string[] = [];
    const res = await callDashboardModelWithRetry(
      cp,
      makeMockTransports({ text: p2Text, finish_reason: 'max_tokens' }),
      makeBaseSpec({
        role: 'BACKUP_AUDIT_STEP2',
        seat: 'btd_backup',
        model: 'gpt-6-luna',
        fam: 'openai',
        stage: 'BAD_TESTIMONY_P2_R4_LUNA',
        systemPrompt: PHASE2_BACKUP_P2_PROMPT,
        requiredArrayKey: 'flags',
      }),
      costs,
      undefined,
      warnings,
    );
    if (readersLayersRuleEnabled()) {
      assert.equal(res.record.attempt_status, 'NO_RESULT');
      assert.equal(res.parsedObj, null);
      assert.equal(res.record.repair_note, undefined);
      assert.equal(warnings.length, 0);
    } else {
      assert.equal(res.record.attempt_status, 'OK');
      assert.equal(res.record.parsed_count, 1);
      assert.equal(res.record.repair_note, 'closing brace added by code');
      assert.equal(res.record.attempts[0].repair_note, 'closing brace added by code');
      assert.equal(warnings.length, 1);
      assert.ok(warnings[0].includes('closing brace added by code'));
      assert.ok(warnings[0].includes('btd_backup'));
    }
  }

  // (c) P3 (ADMIN_SENDBACK_STEP2) is strictly EXCLUDED and refused
  {
    const p3Text = '{"decisions":[{"step1_idx":0,"action":"KEEP"}]' + ' '.repeat(2500);
    const costs: CallCostEntry[] = [];
    const warnings: string[] = [];
    const res = await callDashboardModelWithRetry(
      cp,
      makeMockTransports({ text: p3Text, finish_reason: 'length' }),
      makeBaseSpec({
        role: 'ADMIN_SENDBACK_STEP2',
        seat: 'btd_admin',
        stage: 'BAD_TESTIMONY_P3_R4_GLM',
        systemPrompt: PHASE2_SENDBACK_P3_PROMPT,
        requiredArrayKey: 'decisions',
      }),
      costs,
      undefined,
      warnings,
    );
    assert.equal(res.record.attempt_status, 'NO_RESULT');
    assert.equal(res.parsedObj, null);
    assert.equal(res.record.repair_note, undefined);
    assert.equal(warnings.length, 0);
  }

  // (d) Non-blank mid-entry truncation stays refused
  {
    const midCut = withoutBrace.slice(0, 120);
    const costs: CallCostEntry[] = [];
    const warnings: string[] = [];
    const res = await callDashboardModelWithRetry(
      cp,
      makeMockTransports({ text: midCut, finish_reason: 'length' }),
      makeBaseSpec(),
      costs,
      undefined,
      warnings,
    );
    assert.equal(res.record.attempt_status, 'NO_RESULT');
    assert.equal(res.parsedObj, null);
    assert.equal(res.record.repair_note, undefined);
    assert.equal(warnings.length, 0);
  }

  // (e) Empty text with finish_reason='length' (older reasoning-loop runaway) stays refused
  {
    const costs: CallCostEntry[] = [];
    const warnings: string[] = [];
    const res = await callDashboardModelWithRetry(
      cp,
      makeMockTransports({ text: '', finish_reason: 'length' }),
      makeBaseSpec(),
      costs,
      undefined,
      warnings,
    );
    assert.equal(res.record.attempt_status, 'NO_RESULT');
    assert.equal(res.parsedObj, null);
    assert.equal(warnings.length, 0);
  }

  // (f) Non-truncated finish_reason='stop' missing '}' is NOT repaired by truncation branch
  {
    const costs: CallCostEntry[] = [];
    const warnings: string[] = [];
    const res = await callDashboardModelWithRetry(
      cp,
      makeMockTransports({ text: blankTailText, finish_reason: 'stop' }),
      makeBaseSpec(),
      costs,
      undefined,
      warnings,
    );
    assert.equal(res.record.attempt_status, 'NO_RESULT');
    assert.equal(res.parsedObj, null);
    assert.equal(warnings.length, 0);
  }
});
