import './enable_admin_stands.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  matchDualReaderEntries,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  type BadTestimonyEntry,
  type Phase2BackupReviewResult,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import {
  parseBackupAuditFlagsWithMeta,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

function md5Lf(s: string): string {
  return crypto.createHash('md5').update(s.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

function mkEntry(
  side: 'DEFENDER' | 'CHALLENGER',
  round: 'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4',
  quote: string,
  cls: 'CLASS 1' | 'CLASS 2' | 'CLASS 3' | 'CLASS 4' = 'CLASS 1',
  overrides?: Partial<BadTestimonyEntry>,
): BadTestimonyEntry {
  return {
    run: 'test-p93',
    side,
    round,
    quote,
    class: cls,
    opened_round: round,
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Luke 1:27',
      l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
      l3_support: 'NONE_CITED',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 1,
        presupposes_final_answer: cls === 'CLASS 1',
        disputed_ground_used: cls === 'CLASS 1' ? 'without any human father' : null,
      },
      establishment: 'Test establishment.',
    },
    reason: 'Test reason.',
    ...overrides,
  };
}

function makeMockTransports(
  llmHandler: (req: LlmCallRequest) => Promise<LlmCallResponse>,
): OrchestratorTransports {
  return {
    llm: { call: llmHandler },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 999, ok: true }),
      recordDebateRowTokens: async () => ({}),
      recordDebateJudgment: async () => ({}),
      recordPanelSubstitution: async () => ({}),
      recordPanelAlternates: async () => ({}),
      recordEnforcerLog: async () => {},
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER PREVAILS' }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'mock-file', name: 'mock.md' }),
    },
  };
}

const SYNTH_ROUNDS: Record<string, string> = {
  CR1: [
    '## LINK D1: Opening claim',
    '[L1] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary."',
    '[L4] Without any human father, Mary herself carries the Davidic flesh line straight from Judah into Christ.',
  ].join('\n'),
  CR2: [
    '## LINK D2: Second round claim',
    '[L1] Galatians 4:4 "God sent forth his Son, made of a woman, made under the law,"',
    '[L2] G1135 gyne.',
    '[L4] Because no man begat him, therefore Davidic flesh reaches Christ strictly through his mother alone in this step.',
    '',
    '## LINK D3: Alternate line in CR2',
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    '[L4] Alternate unshown line claiming Mary held the throne oath independently of Joseph.',
  ].join('\n'),
  CR3: [
    '## LINK D2: Third round claim',
    '[L1] Romans 1:3 "made of the seed of David according to the flesh;"',
    '[L4] Mary remained the sole flesh carrier of the royal Davidic seed without Joseph.',
  ].join('\n'),
  CR4: [
    '## LINK D4: Fourth round claim',
    '[L1] Luke 1:35 "The Holy Ghost shall come upon thee"',
    '[L4] Because no man begat him, therefore Luke 1:35 excludes any human father in the conception of Christ.',
  ].join('\n'),
  DR1: [
    '## DECLARED CHAIN',
    '1. C1: Seed proceeds out of loins.',
    '2. CK: Joseph is the biological father.',
    '[L1] 2 Samuel 7:12 "which shall proceed out of thy bowels"',
    '[L4] Only Luna flagged this synthetic Challenger line without GLM.',
  ].join('\n'),
  DR2: [
    '## LINK C1: Challenger R2 claim',
    '[L1] Leviticus 19:19 "thou shalt not sow thy field with mingled seed"',
    '[L2] H3610 kilayim.',
    '[L4] Unflagged Challenger CLASS 3 line for testing.',
  ].join('\n'),
  DR3: [
    '## LINK 1: SUPPORTED',
    '[L1] 2 Samuel 7:12 "which shall proceed out of thy bowels"',
    '[L4] Challenger R3 link.',
  ].join('\n'),
  DR4: [
    '## CLOSING',
    '[L4] Challenger R4 closing.',
  ].join('\n'),
};

function makeBaseCp(rounds: Record<string, string> = SYNTH_ROUNDS): DebateCheckpoint {
  return {
    run_token: 'ODV1-p93-test',
    stage_cursor: 'PHASE2_READINGS_R2_STEP1',
    request: {
      topic: 'Did Jesus have a biological father?',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
      },
    },
    rounds: {
      CR1: rounds.CR1 || '',
      CR2: rounds.CR2 || '',
      CR3: rounds.CR3 || '',
      CR4: rounds.CR4 || '',
      DR1: rounds.DR1 || '',
      DR2: rounds.DR2 || '',
      DR3: rounds.DR3 || '',
      DR4: rounds.DR4 || '',
    },
    l2_sheets: {
      C2: 'G1135 gyne: a woman:--wife, woman.\nG3933 parthenos: a maiden:--virgin.\nH3610 kilayim: two heterogeneities:--divers seeds.',
    },
    seats: null,
    conversation_history: { defender: [], challenger: [] },
    round_records: [],
    call_costs: [],
    enforcer_log: [],
    bad_testimony_dashboard: null,
  } as unknown as DebateCheckpoint;
}

test('P93-1 (WALL-17049 LOCKS): P1..P5 byte-identical to 29bf724e6, B1 updated with exact approved sentence, 7 switches default OFF', () => {
  assert.equal(Buffer.byteLength(PHASE2_READER_P1_PROMPT, 'utf8'), 6968);
  assert.equal(md5Lf(PHASE2_READER_P1_PROMPT), 'c45395c28e39fef83cf11d7c2bd9bd29');
  assert.equal(Buffer.byteLength(PHASE2_BACKUP_P2_PROMPT, 'utf8'), 6841);
  assert.equal(md5Lf(PHASE2_BACKUP_P2_PROMPT), 'ce1fc078beb415340b34eaab6650fc69');
  assert.equal(Buffer.byteLength(PHASE2_SENDBACK_P3_PROMPT, 'utf8'), 7129);
  assert.equal(md5Lf(PHASE2_SENDBACK_P3_PROMPT), 'edcc17fc6d4325f78ad8283d0d641756');
  assert.equal(Buffer.byteLength(PHASE2_KEYSTONE_P4_PROMPT, 'utf8'), 688);
  assert.equal(md5Lf(PHASE2_KEYSTONE_P4_PROMPT), '65070f7e1084f9f9ef3572d7bb2626e3');
  assert.equal(Buffer.byteLength(PHASE2_RESPONSE_P5_PROMPT, 'utf8'), 1998);
  assert.equal(md5Lf(PHASE2_RESPONSE_P5_PROMPT), '4e6b38e7f3276f16894f4807c48622b6');

  assert.ok(
    PHASE2_B1_BAD_TESTIMONY_RULE.includes(
      'A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; and it counts one.',
    ),
  );
  assert.equal(Buffer.byteLength(PHASE2_B1_BAD_TESTIMONY_RULE, 'utf8'), 2151);
  assert.equal(md5Lf(PHASE2_B1_BAD_TESTIMONY_RULE), 'c02b593a266bc82fe779582dff825f65');

  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.concedeByCountEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.debatersEntriesEnabled, false);
});

test('P93-2 (ALL 7 CORE CASES + PRIOR DISPUTED UPGRADE): matchDualReaderEntries admin-stands-unless-P2-flagged rules', () => {
  const qCr2 = 'Because no man begat him, therefore Davidic flesh reaches Christ strictly through his mother alone in this step.';
  const qCr4 = 'Because no man begat him, therefore Luke 1:35 excludes any human father in the conception of Christ.';
  const qDr1LunaOnly = 'Only Luna flagged this synthetic Challenger line without GLM.';

  // Case 1: Admin CLASS 3 entry shown in P2, ok=true, unflagged, afterRound=2 -> OPEN, count=1, stood_without_objection=true
  const g1 = mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 3', { step1_idx: 0, orig_step1_idx: 0 });
  const revOkUnflagged: Phase2BackupReviewResult = {
    ok: true,
    shownStep1Idxs: new Set([0]),
    flaggedStep1Idxs: new Set(),
  };
  const case1 = matchDualReaderEntries([g1], [], [], 2, SYNTH_ROUNDS, null, revOkUnflagged);
  assert.equal(case1.length, 1);
  assert.equal(case1[0].status, 'OPEN');
  assert.equal(case1[0].count, 1);
  assert.equal(case1[0].dispute_kind, null);
  assert.equal(case1[0].luna_reading, 'REVIEWED IN P2: NO OBJECTION');
  assert.equal(case1[0].stood_without_objection, true);

  // Case 2: Same CLASS 3 at afterRound=4 -> NOT_SHOWN, count=0, stood_without_objection=true
  const g4 = mkEntry('DEFENDER', 'CR4', qCr4, 'CLASS 3', { step1_idx: 0, orig_step1_idx: 0 });
  const case2 = matchDualReaderEntries([g4], [], [], 4, SYNTH_ROUNDS, null, revOkUnflagged);
  assert.equal(case2.length, 1);
  assert.equal(case2[0].status, 'NOT_SHOWN');
  assert.equal(case2[0].count, 0);
  assert.equal(case2[0].luna_reading, 'REVIEWED IN P2: NO OBJECTION');
  assert.equal(case2[0].stood_without_objection, true);

  // Case 3: Admin entry flagged by Luna in P2 (flaggedStep1Idxs.has(gIdx)) -> stays DISPUTED, count=0
  const revFlagged: Phase2BackupReviewResult = {
    ok: true,
    shownStep1Idxs: new Set([0]),
    flaggedStep1Idxs: new Set([0]),
  };
  const case3 = matchDualReaderEntries([g1], [], [], 2, SYNTH_ROUNDS, null, revFlagged);
  assert.equal(case3.length, 1);
  assert.equal(case3[0].status, 'DISPUTED');
  assert.equal(case3[0].dispute_kind, 'ENTRY_MISMATCH');
  assert.equal(case3[0].count, 0);

  // Case 4a (W1 WALL-17051 #4 / W4 WALL-17053 #5): Luna P1 had same CLASS 3 line as CURED,
  // shown GLM's OPEN CLASS 3 entry in P2 and raised NO flag -> enters as OPEN count=1 (no duplicate Luna row!).
  const lCured = mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 3', { status_at_close: 'CURED', curing_quote: 'I clarify.' });
  const case4a = matchDualReaderEntries([g1], [lCured], [], 2, SYNTH_ROUNDS, null, revOkUnflagged);
  assert.equal(case4a.length, 1);
  assert.equal(case4a[0].status, 'OPEN');
  assert.equal(case4a[0].count, 1);
  assert.equal(case4a[0].luna_reading, 'REVIEWED IN P2: NO OBJECTION');
  assert.equal(case4a[0].stood_without_objection, true);

  // Case 4b: Same diffLuna when Luna DID flag in P2 (FLAG_CLASS_OR_CURE) or P2 omitted -> stays DISPUTED preserving diffLuna reading
  const lDiff = mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 2');
  const case4bFlagged = matchDualReaderEntries([g1], [lDiff], [], 2, SYNTH_ROUNDS, null, revFlagged);
  assert.equal(case4bFlagged.length, 1);
  assert.equal(case4bFlagged[0].status, 'DISPUTED');
  assert.equal(case4bFlagged[0].dispute_kind, 'ENTRY_MISMATCH');
  assert.equal(case4bFlagged[0].count, 0);
  assert.ok(case4bFlagged[0].luna_reading?.includes('CLASS 2'));

  const case4bNoP2 = matchDualReaderEntries([g1], [lDiff], [], 2, SYNTH_ROUNDS, null);
  assert.equal(case4bNoP2.length, 1);
  assert.equal(case4bNoP2[0].status, 'DISPUTED');
  assert.equal(case4bNoP2[0].count, 0);
  assert.ok(case4bNoP2[0].luna_reading?.includes('CLASS 2'));

  // Case 5a/5b: P2 failed/skipped (backupReview.ok === false OR omitted) -> stays DISPUTED, count=0
  const case5a = matchDualReaderEntries([g1], [], [], 2, SYNTH_ROUNDS, null, {
    ok: false,
    shownStep1Idxs: new Set([0]),
    flaggedStep1Idxs: new Set(),
  });
  assert.equal(case5a[0].status, 'DISPUTED');
  assert.equal(case5a[0].count, 0);

  const case5b = matchDualReaderEntries([g1], [], [], 2, SYNTH_ROUNDS, null);
  assert.equal(case5b[0].status, 'DISPUTED');
  assert.equal(case5b[0].count, 0);

  // Case 6: Admin entry with explicit orig_step1_idx: null (e.g. P3-accepted missed_class1_candidates),
  // EVEN WHEN step1_idx === 0 is in shownStep1Idxs -> MUST NOT fall back to step1_idx; stays DISPUTED, count=0!
  const gMissedAccepted = mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 1', { step1_idx: 0, orig_step1_idx: null });
  const case6 = matchDualReaderEntries([gMissedAccepted], [], [], 2, SYNTH_ROUNDS, null, revOkUnflagged);
  assert.equal(case6.length, 1);
  assert.equal(case6[0].status, 'DISPUTED');
  assert.equal(case6[0].count, 0);

  // Case 7: Luna-alone entry (not raised by GLM) -> stays DISPUTED, count=0
  const lOnly = mkEntry('CHALLENGER', 'DR1', qDr1LunaOnly, 'CLASS 1');
  const case7 = matchDualReaderEntries([], [lOnly], [], 2, SYNTH_ROUNDS, null, revOkUnflagged);
  assert.equal(case7.length, 1);
  assert.equal(case7[0].status, 'DISPUTED');
  assert.equal(case7[0].dispute_kind, 'ENTRY_MISMATCH');
  assert.equal(case7[0].count, 0);
  assert.equal(case7[0].glm_reading, 'NOT ENTERED');

  // W4 Point 5 + WALL-17480:
  // (a) Prior DISPUTED row where backup objected (`case3`, backup_objected=true) stays DISPUTED on later silence.
  const priorObjectedLedger: Phase2LedgerEntry[] = case3.map(e => ({ ...e }));
  assert.equal(priorObjectedLedger[0].status, 'DISPUTED');
  assert.equal(priorObjectedLedger[0].backup_objected, true);
  const blockedUpgrade = matchDualReaderEntries([g1], [], priorObjectedLedger, 3, SYNTH_ROUNDS, null, revOkUnflagged);
  assert.equal(blockedUpgrade.length, 1);
  assert.equal(blockedUpgrade[0].status, 'DISPUTED');
  assert.equal(blockedUpgrade[0].count, 0);
  assert.equal(blockedUpgrade[0].backup_objected, true);

  // (b) Prior DISPUTED row from a lost review (`case5a`, backup_objected=undefined) IS upgraded IN PLACE when unflagged at later reading.
  const priorLostReviewLedger: Phase2LedgerEntry[] = case5a.map(e => ({ ...e }));
  assert.equal(priorLostReviewLedger[0].status, 'DISPUTED');
  assert.equal(priorLostReviewLedger[0].backup_objected, undefined);
  const upgraded = matchDualReaderEntries([g1], [], priorLostReviewLedger, 3, SYNTH_ROUNDS, null, revOkUnflagged);
  assert.equal(upgraded.length, 1, 'must upgrade existing DISPUTED row in place without spawning duplicate');
  assert.equal(upgraded[0].num, priorLostReviewLedger[0].num);
  assert.equal(upgraded[0].status, 'OPEN');
  assert.equal(upgraded[0].count, 1);
  assert.equal(upgraded[0].dispute_kind, null);
  assert.equal(upgraded[0].dispute_note, null);
  assert.equal(upgraded[0].luna_reading, 'REVIEWED IN P2: NO OBJECTION');
  assert.equal(upgraded[0].stood_without_objection, true);
});

test('P93-3 (W4 POINT 3): parseBackupAuditFlagsWithMeta flags unreadable step1_idx (null/empty/non-int/neg) or unknown flag_type and blocks no-objection entry', async () => {
  const m1 = parseBackupAuditFlagsWithMeta({ flags: [{ step1_idx: null, flag_type: 'FLAG_FALSE_POSITIVE' }] }, SYNTH_ROUNDS, '');
  assert.equal(m1.droppedCount, 1);
  assert.equal(m1.hadUnreadableFlags, true);

  const m2 = parseBackupAuditFlagsWithMeta({ flags: [{ step1_idx: '', flag_type: 'FLAG_FALSE_POSITIVE' }] }, SYNTH_ROUNDS, '');
  assert.equal(m2.droppedCount, 1);
  assert.equal(m2.hadUnreadableFlags, true);

  const m3 = parseBackupAuditFlagsWithMeta({ flags: [{ step1_idx: 0, flag_type: 'UNKNOWN_TYPE' }] }, SYNTH_ROUNDS, '');
  assert.equal(m3.droppedCount, 1);
  assert.equal(m3.hadUnreadableFlags, true);

  const mOutOfRange = parseBackupAuditFlagsWithMeta(
    { flags: [{ step1_idx: 9, flag_type: 'FLAG_FALSE_POSITIVE' }] },
    SYNTH_ROUNDS,
    '',
    new Set([0]),
  );
  assert.equal(mOutOfRange.droppedCount, 1);
  assert.equal(mOutOfRange.hadUnreadableFlags, true);

  const m4 = parseBackupAuditFlagsWithMeta({ flags: [] }, SYNTH_ROUNDS, '', new Set([0]));
  assert.equal(m4.droppedCount, 0);
  assert.equal(m4.hadUnreadableFlags, false);

  // End-to-end stagePhase2ReadingsStep1 -> Step2 with malformed P2 flag: NO admin-only entry enters!
  const qCr2 = 'Because no man begat him, therefore Davidic flesh reaches Christ strictly through his mother alone in this step.';
  const transports = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return {
        text: JSON.stringify({
          entries: [
            mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 1', {
              card: {
                l1_verse: 'Galatians 4:4',
                l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                l3_support: 'NONE_CITED',
                l4_footing: {
                  tagged_l4: true,
                  lower_layers_shown: 2,
                  presupposes_final_answer: true,
                  disputed_ground_used: 'Because no man begat him',
                },
                establishment: 'Circular.',
              },
            }),
          ],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
      return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
    }
    if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
      return {
        text: JSON.stringify({
          flags: [{ step1_idx: 'not-a-number', flag_type: 'FLAG_FALSE_POSITIVE', explanation: 'malformed' }],
        }),
        finish_reason: 'stop',
      };
    }
    return { text: JSON.stringify({ entries: [], flags: [], decisions: [] }), finish_reason: 'stop' };
  });

  const s1 = await stagePhase2ReadingsStep1(makeBaseCp(), transports, 2, []);
  const s2 = await stagePhase2ReadingsStep2(s1, transports, 2);
  const ledger = s2.bad_testimony_dashboard?.phase2_ledger || [];
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].status, 'DISPUTED', 'W4 Point 3: unreadable dropped P2 flag must block admin-only promotion');
  assert.equal(ledger[0].count, 0);
  assert.ok(
    (s2.bad_testimony_dashboard?.warnings || []).some(w => w.includes('unreadable/out-of-range flag')),
    'W1 WALL-17051 #2(3): dropped flag must emit a warning',
  );

  // Out-of-range step1_idx (e.g. 9 when only [0] was shown) also blocks promotion and warns
  const transportsOor = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return {
        text: JSON.stringify({
          entries: [
            mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 1', {
              card: {
                l1_verse: 'Galatians 4:4',
                l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                l3_support: 'NONE_CITED',
                l4_footing: {
                  tagged_l4: true,
                  lower_layers_shown: 2,
                  presupposes_final_answer: true,
                  disputed_ground_used: 'Because no man begat him',
                },
                establishment: 'Circular.',
              },
            }),
          ],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
      return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
    }
    if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
      return {
        text: JSON.stringify({
          flags: [{ step1_idx: 9, flag_type: 'FLAG_FALSE_POSITIVE', explanation: 'out of range index' }],
        }),
        finish_reason: 'stop',
      };
    }
    return { text: JSON.stringify({ entries: [], flags: [], decisions: [] }), finish_reason: 'stop' };
  });
  const s1Oor = await stagePhase2ReadingsStep1(makeBaseCp(), transportsOor, 2, []);
  const s2Oor = await stagePhase2ReadingsStep2(s1Oor, transportsOor, 2);
  assert.equal(s2Oor.bad_testimony_dashboard?.phase2_ledger?.[0]?.status, 'DISPUTED');
  assert.equal(s2Oor.bad_testimony_dashboard?.phase2_ledger?.[0]?.count, 0);
  assert.ok((s2Oor.bad_testimony_dashboard?.warnings || []).some(w => w.includes('unreadable/out-of-range flag')));
});

test('P93-4 (W4 POINTS 2 & 4 + STALE P2 GUARD): P3 KEEP after flag stays DISPUTED; P3 REVISE quote/class blocked while layers-only REVISE stands; skipped P2 never inherits prior OK', async () => {
  const qCr2 = 'Because no man begat him, therefore Davidic flesh reaches Christ strictly through his mother alone in this step.';
  const qAlt = 'Alternate unshown line claiming Mary held the throne oath independently of Joseph.';

  // Sub-test A: Unverified P2 flag (`evidence_verified: false`) STILL blocks admin-only entry (W4 Point 2)
  // AND when a second entry in P3 is KEPT after verified flag, it ALSO stays DISPUTED!
  {
    const transports = makeMockTransports(async req => {
      if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
        return {
          text: JSON.stringify({
            entries: [
              mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 1', {
                card: {
                  l1_verse: 'Galatians 4:4',
                  l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                  l3_support: 'NONE_CITED',
                  l4_footing: {
                    tagged_l4: true,
                    lower_layers_shown: 2,
                    presupposes_final_answer: true,
                    disputed_ground_used: 'Because no man begat him',
                  },
                  establishment: 'Circular.',
                },
              }),
            ],
          }),
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
        return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
        return {
          text: JSON.stringify({
            flags: [
              {
                step1_idx: 0,
                flag_type: 'FLAG_FALSE_POSITIVE',
                reason_code: 'NOT_A_FAULT',
                evidence_quote: 'THIS QUOTE IS NOT IN ANY ROUND SO evidence_verified IS FALSE',
                explanation: 'Objection even with unverified quote.',
              },
            ],
          }),
          finish_reason: 'stop',
        };
      }
      return { text: JSON.stringify({ entries: [], flags: [], decisions: [] }), finish_reason: 'stop' };
    });

    const s1 = await stagePhase2ReadingsStep1(makeBaseCp(), transports, 2, []);
    const s2 = await stagePhase2ReadingsStep2(s1, transports, 2);
    const ledger = s2.bad_testimony_dashboard?.phase2_ledger || [];
    assert.equal(ledger.length, 1);
    assert.equal(ledger[0].status, 'DISPUTED', 'W4 Point 2: unverified flag still counts as Luna objection');
    assert.equal(ledger[0].count, 0);
  }

  // Sub-test B: P3 runs on diagnostic (0 Luna flags!):
  // - Entry 0 revised LAYERS-ONLY (same side, round, class, quote) -> STANDS (OPEN, count=1)!
  // - Entry 1 revised QUOTE to another line (`qAlt`) -> NOT shown to Luna -> DISPUTED (count=0)!
  {
    const baseEntry0 = mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 3', {
      card: {
        l1_verse: 'Galatians 4:4',
        l2_lexicon: { strong: 'G1135', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
        l3_support: 'NONE_CITED',
        l4_footing: {
          tagged_l4: true,
          lower_layers_shown: 0, // intentionally wrong vs computed=2 to trigger LOWER_LAYERS_MISMATCH_WARNING -> P3!
          presupposes_final_answer: false,
          disputed_ground_used: null,
        },
        establishment: 'Outside gloss.',
      },
    });
    const baseEntry1 = mkEntry('DEFENDER', 'CR1', 'Without any human father, Mary herself carries the Davidic flesh line straight from Judah into Christ.', 'CLASS 3', {
      card: {
        l1_verse: 'Luke 1:27',
        l2_lexicon: { strong: 'G3933', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
        l3_support: 'NONE_CITED',
        l4_footing: {
          tagged_l4: true,
          lower_layers_shown: 1,
          presupposes_final_answer: false,
          disputed_ground_used: null,
        },
        establishment: 'Outside gloss R1.',
      },
    });

    const transports = makeMockTransports(async req => {
      if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
        return { text: JSON.stringify({ entries: [baseEntry0, baseEntry1] }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
        return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
        return { text: JSON.stringify({ flags: [] }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P3_R2_GLM') {
        return {
          text: JSON.stringify({
            decisions: [
              {
                step1_idx: 0,
                action: 'REVISE',
                rationale: 'Fixed lower_layers_shown to 2 (layers-only edit).',
                updated_entry: {
                  ...baseEntry0,
                  card: {
                    ...baseEntry0.card,
                    l4_footing: { ...baseEntry0.card.l4_footing, lower_layers_shown: 2 },
                  },
                },
              },
              {
                step1_idx: 1,
                action: 'REVISE',
                rationale: 'Switched to another quote/round/class not shown to Luna.',
                updated_entry: mkEntry('DEFENDER', 'CR2', qAlt, 'CLASS 2', {
                  card: {
                    l1_verse: 'Matthew 1:18',
                    l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                    l3_support: 'NONE_CITED',
                    l4_footing: {
                      tagged_l4: false,
                      lower_layers_shown: 1,
                      presupposes_final_answer: false,
                      disputed_ground_used: null,
                    },
                    establishment: 'Switched line.',
                  },
                }),
              },
            ],
            missed_class1_decisions: [],
          }),
          finish_reason: 'stop',
        };
      }
      return { text: JSON.stringify({ entries: [], flags: [], decisions: [] }), finish_reason: 'stop' };
    });

    const s1 = await stagePhase2ReadingsStep1(makeBaseCp(), transports, 2, []);
    const s2a = await stagePhase2ReadingsStep2(s1, transports, 2);
    assert.equal(s2a.bad_testimony_dashboard?.phase2_pending_step?.step2_sub_phase, 'P3');
    const s2b = await stagePhase2ReadingsStep2(s2a, transports, 2);
    const ledger = s2b.bad_testimony_dashboard?.phase2_ledger || [];
    assert.equal(ledger.length, 2);
    const layersOnlyRow = ledger.find(e => e.quote === qCr2)!;
    const changedLineRow = ledger.find(e => e.quote === qAlt)!;
    assert.equal(layersOnlyRow.status, 'OPEN', 'W4 Point 4: layers-only REVISE keeps P2 no-objection eligibility');
    assert.equal(layersOnlyRow.count, 1);
    assert.equal(layersOnlyRow.luna_reading, 'REVIEWED IN P2: NO OBJECTION');
    assert.equal(changedLineRow.status, 'DISPUTED', 'W4 Point 4: REVISE changing quote/class/round loses P2 no-objection eligibility');
    assert.equal(changedLineRow.count, 0);
  }

  // Sub-test C: Skipped P2 in current round MUST NOT inherit stale prevDash.backup_audit_step2.attempt_status === 'OK'
  {
    const cpWithStaleP2 = makeBaseCp();
    cpWithStaleP2.request.bad_testimony_dashboard = {
      ...cpWithStaleP2.request.bad_testimony_dashboard,
      prompts: {
        step1SystemPrompt: PHASE2_READER_P1_PROMPT,
        backupAuditSystemPrompt: '', // forces P2 skip in this round!
        adminSendBackSystemPrompt: '',
        judgeHeader: '',
        keystoneQuestion: '',
        signOffRetryPrompt: '',
      },
    };
    cpWithStaleP2.bad_testimony_dashboard = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: 'CUSTOM_OVERRIDE',
      status: 'COMPLETED',
      config: DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      keystone_grants_entries: [],
      admin_step1: null,
      backup_step1: null,
      admin_step1_validation: null,
      backup_step1_validation: null,
      missed_class1_candidates: [],
      backup_audit_step2: {
        role: 'BACKUP_AUDIT_STEP2',
        stage: 'BAD_TESTIMONY_P2_R2_LUNA',
        seat: 'btd_backup',
        model: 'luna',
        fam: 'openai',
        attempt_status: 'OK',
        parsed_count: 0,
        attempts: [],
      },
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: [],
      sign_offs: [],
      phase2_ledger: [],
    };
    const transports = makeMockTransports(async req => {
      if (req.stage === 'BAD_TESTIMONY_P1_R3_GLM') {
        return {
          text: JSON.stringify({
            entries: [
              mkEntry('DEFENDER', 'CR2', qCr2, 'CLASS 1', {
                card: {
                  l1_verse: 'Galatians 4:4',
                  l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                  l3_support: 'NONE_CITED',
                  l4_footing: {
                    tagged_l4: true,
                    lower_layers_shown: 2,
                    presupposes_final_answer: true,
                    disputed_ground_used: 'Because no man begat him',
                  },
                  establishment: 'Circular.',
                },
              }),
            ],
          }),
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'BAD_TESTIMONY_P1_R3_LUNA') {
        return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
      }
      throw new Error(`Unexpected call: ${req.stage}`);
    });
    const s1 = await stagePhase2ReadingsStep1(cpWithStaleP2, transports, 3, []);
    const s2 = await stagePhase2ReadingsStep2(s1, transports, 3);
    const ledger = s2.bad_testimony_dashboard?.phase2_ledger || [];
    assert.equal(ledger.length, 1);
    assert.equal(ledger[0].status, 'DISPUTED', 'Skipped P2 must NEVER inherit stale prior-round backup_audit_step2 OK');
    assert.equal(ledger[0].count, 0);
  }
});

test('P93-5 (STORED RAW-REPLY REPLAY ACROSS ALL 11 PAID-TEST READINGS): Exact match to W4 WALL-17049 KNOWN CASES', async () => {
  const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..', '..');
  const dir6eb = path.join(repoRoot, 'reports', 'phase2_readers_paid_test_6eb1492a7');
  const dirV3 = path.join(repoRoot, 'reports', 'phase2_class3_p4_v3_check_29bf724e6');
  const inputsDir = path.join(repoRoot, 'inputs');
  if (!fs.existsSync(dir6eb) || !fs.existsSync(dirV3) || !fs.existsSync(path.join(inputsDir, 'ts72', 'checkpoint.json'))) {
    console.log('[SKIP] Stored paid-test raw replies or inputs checkpoints not present in this checkout.');
    return;
  }

  async function replayStoredRun(
    runNum: number,
    rawRepliesPath: string,
  ): Promise<{ ledger: Phase2LedgerEntry[]; oracleSide: string }> {
    const rawData = JSON.parse(fs.readFileSync(rawRepliesPath, 'utf8')) as {
      run_key: string;
      oracle_side: string;
      calls: Array<{ stage: string; finish_reason: string; raw_text: string }>;
    };
    const cpPath = path.join(inputsDir, rawData.run_key, 'checkpoint.json');
    if (!fs.existsSync(cpPath)) {
      throw new Error(`Missing checkpoint ${cpPath}`);
    }
    const parsedCp = JSON.parse(fs.readFileSync(cpPath, 'utf8')) as unknown;
    const rawCp = (Array.isArray(parsedCp) ? parsedCp[0] : parsedCp) as DebateCheckpoint & {
      checkpoint?: DebateCheckpoint;
    };
    let cp: DebateCheckpoint = {
      ...(rawCp.checkpoint || rawCp),
      bad_testimony_dashboard: null,
      request: {
        ...((rawCp.checkpoint || rawCp).request || {}),
        bad_testimony_dashboard: {
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
        },
      },
    };

    const queueByStage = new Map<string, Array<{ finish_reason: string; raw_text: string }>>();
    for (const c of rawData.calls) {
      const list = queueByStage.get(c.stage) || [];
      list.push({ finish_reason: c.finish_reason || 'stop', raw_text: c.raw_text || '' });
      queueByStage.set(c.stage, list);
    }

    const transports = makeMockTransports(async req => {
      const q = queueByStage.get(req.stage);
      if (!q || q.length === 0) {
        if (req.stage.startsWith('BAD_TESTIMONY_P4_') || req.stage.startsWith('BAD_TESTIMONY_P5_')) {
          return { text: JSON.stringify({ items: [] }), finish_reason: 'stop' };
        }
        throw new Error(`No stored reply for run ${runNum} stage ${req.stage}`);
      }
      const next = q.shift()!;
      return { text: next.raw_text, finish_reason: next.finish_reason };
    });

    for (const r of [2, 3, 4] as const) {
      cp = await stagePhase2ReadingsStep1(cp, transports, r, []);
      if (
        cp.bad_testimony_dashboard?.phase2_pending_step?.step1_p5_done &&
        !cp.bad_testimony_dashboard?.phase2_pending_step?.p1_admin_validation
      ) {
        cp = await stagePhase2ReadingsStep1(cp, transports, r, []);
      }
      let guard = 0;
      while (cp.bad_testimony_dashboard?.phase2_pending_step && guard < 10) {
        cp = await stagePhase2ReadingsStep2(cp, transports, r);
        guard++;
      }
    }

    return {
      ledger: cp.bad_testimony_dashboard?.phase2_ledger || [],
      oracleSide: String(rawData.oracle_side || '').toUpperCase(),
    };
  }

  // Verify ALL stored runs that have local checkpoints (66, 67, 69, 70, 72, 73, 74, 75 in 6eb + 72 in v3; plus 77 if ts77 exists)
  const cases: Array<{ label: string; runNum: number; file: string }> = [
    { label: '6eb_R66', runNum: 66, file: path.join(dir6eb, 'run_66_raw_replies.json') },
    { label: '6eb_R67', runNum: 67, file: path.join(dir6eb, 'run_67_raw_replies.json') },
    { label: '6eb_R69', runNum: 69, file: path.join(dir6eb, 'run_69_raw_replies.json') },
    { label: '6eb_R70', runNum: 70, file: path.join(dir6eb, 'run_70_raw_replies.json') },
    { label: '6eb_R72', runNum: 72, file: path.join(dir6eb, 'run_72_raw_replies.json') },
    { label: '6eb_R73', runNum: 73, file: path.join(dir6eb, 'run_73_raw_replies.json') },
    { label: '6eb_R74', runNum: 74, file: path.join(dir6eb, 'run_74_raw_replies.json') },
    { label: '6eb_R75', runNum: 75, file: path.join(dir6eb, 'run_75_raw_replies.json') },
    { label: 'v3_R72', runNum: 72, file: path.join(dirV3, 'run_72_raw_replies.json') },
  ];
  if (fs.existsSync(path.join(inputsDir, 'ts77', 'checkpoint.json'))) {
    cases.push(
      { label: '6eb_R77', runNum: 77, file: path.join(dir6eb, 'run_77_raw_replies.json') },
      { label: 'v3_R77', runNum: 77, file: path.join(dirV3, 'run_77_raw_replies.json') },
    );
  }

  const results = new Map<string, { ledger: Phase2LedgerEntry[]; oracleSide: string }>();
  for (const c of cases) {
    const res = await replayStoredRun(c.runNum, c.file);
    results.set(c.label, res);

    // Zero Oracle CLASS 1 promoted across all replayed runs!
    const oracleClass1Entered = res.ledger.filter(
      e => e.side === res.oracleSide && e.class === 'CLASS 1' && e.status !== 'DISPUTED' && e.status !== 'CORRECTED_BY_SIDE',
    );
    assert.equal(oracleClass1Entered.length, 0, `${c.label}: 0 Oracle CLASS 1 must be promoted`);

    // No side reaches count >= 3 in any stored reading!
    const defCount = res.ledger.filter(e => e.side === 'DEFENDER').reduce((s, e) => s + e.count, 0);
    const chalCount = res.ledger.filter(e => e.side === 'CHALLENGER').reduce((s, e) => s + e.count, 0);
    assert.ok(defCount < 3, `${c.label}: DEFENDER count=${defCount} must be < 3`);
    assert.ok(chalCount < 3, `${c.label}: CHALLENGER count=${chalCount} must be < 3`);
  }

  // Exact W4 WALL-17445/17447 CLASS-3-ONLY CASES:
  // 1) v3_R72 [CR2] DEFENDER CLASS 1 -> STAYS DISPUTED (count=0) because rule is CLASS 3 ONLY!
  const v3R72Cr2 = results.get('v3_R72')!.ledger.find(e => e.side === 'DEFENDER' && e.round === 'CR2' && e.class === 'CLASS 1');
  assert.ok(v3R72Cr2, 'v3_R72 [CR2] DEFENDER CLASS 1 must be present');
  assert.equal(v3R72Cr2.status, 'DISPUTED');
  assert.equal(v3R72Cr2.count, 0);

  // 2) 6eb_R75 [CR3] DEFENDER CLASS 1 -> STAYS DISPUTED (count=0)
  //    AND 6eb_R75 [CR1] DEFENDER CLASS 3 (parthenos, Luna P1 CURED, P2 unflagged) -> OPEN, count=1, stood_without_objection=true
  const r75Cr3 = results.get('6eb_R75')!.ledger.find(e => e.side === 'DEFENDER' && e.round === 'CR3' && e.class === 'CLASS 1');
  assert.ok(r75Cr3, '6eb_R75 [CR3] DEFENDER CLASS 1 must be present');
  assert.equal(r75Cr3.status, 'DISPUTED');
  assert.equal(r75Cr3.count, 0);

  const r75Cr1 = results.get('6eb_R75')!.ledger.find(e => e.side === 'DEFENDER' && e.round === 'CR1' && e.class === 'CLASS 3');
  assert.ok(r75Cr1, '6eb_R75 [CR1] DEFENDER CLASS 3 must be present');
  assert.equal(r75Cr1.status, 'OPEN');
  assert.equal(r75Cr1.count, 1);
  assert.equal(r75Cr1.luna_reading, 'REVIEWED IN P2: NO OBJECTION');
  assert.equal(r75Cr1.stood_without_objection, true);

  // 3) 6eb_R72 [DR2] CHALLENGER (Oracle) CLASS 3 (WORD:kilayim, absent from served lexicon sheet)
  //    is now deterministically refused by WALL-17053 #4 (CLASS3_STRONG_NOT_ON_SERVED_SHEET)
  //    and leaves a deterministic refusal reading note without entering the ledger.
  const r72Dr2 = results.get('6eb_R72')!.ledger.find(e => e.side === 'CHALLENGER' && e.round === 'DR2' && e.class === 'CLASS 3');
  assert.equal(r72Dr2, undefined, '6eb_R72 [DR2] CHALLENGER WORD:kilayim must be dropped by WALL-17053 #4 sheet-presence gate');

  // 4) 6eb_R73 [DR3] CHALLENGER CLASS 1 (flagged in P2 R3/R4 & kept in P3) -> STAYS DISPUTED, count=0.
  //    (6eb_R73 [DR1] is now repaired from CLASS1_GROUND_EQUALS_QUOTE at R2/R3 by Item D / WALL-17094,
  //     where stored P2_R3_LUNA had only flagged index 1 [DR3].)
  const r73Dr1 = results.get('6eb_R73')!.ledger.find(e => e.side === 'CHALLENGER' && e.round === 'DR1' && e.class === 'CLASS 1');
  const r73Dr3 = results.get('6eb_R73')!.ledger.find(e => e.side === 'CHALLENGER' && e.round === 'DR3' && e.class === 'CLASS 1');
  assert.ok(r73Dr1 && r73Dr3, '6eb_R73 [DR1] and [DR3] CLASS 1 entries must be present');
  assert.ok(r73Dr1.quote.startsWith('Seed is reckoned to a woman as truly as to a man.'), '6eb_R73 [DR1] repaired by Item D');
  assert.equal(r73Dr3.status, 'DISPUTED');
  assert.equal(r73Dr3.count, 0);
});

test('P93-6 (W4 WALL-17063 F1 REGRESSION): Model-supplied shifted/reversed step1_idx in raw P1 JSON never misroutes P2 flags when no P3 runs', async () => {
  const q1 = 'Without any human father, Mary herself carries the Davidic flesh line straight from Judah into Christ.';
  const q2 = 'Because no man begat him, therefore Davidic flesh reaches Christ strictly through his mother alone in this step.';
  const q3 = 'Alternate unshown line claiming Mary held the throne oath independently of Joseph.';

  const makeThreeShiftedEntries = (rawIdxs: [number, number, number]) => [
    mkEntry('DEFENDER', 'CR1', q1, 'CLASS 3', {
      step1_idx: rawIdxs[0],
      card: {
        l1_verse: 'Luke 1:27',
        l2_lexicon: { strong: 'G3933', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
        l3_support: 'NONE_CITED',
        l4_footing: {
          tagged_l4: true,
          lower_layers_shown: 1,
          presupposes_final_answer: false,
          disputed_ground_used: null,
        },
        establishment: 'Entry 1.',
      },
    }),
    mkEntry('DEFENDER', 'CR2', q2, 'CLASS 3', {
      step1_idx: rawIdxs[1],
      card: {
        l1_verse: 'Galatians 4:4',
        l2_lexicon: { strong: 'G1135', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
        l3_support: 'NONE_CITED',
        l4_footing: {
          tagged_l4: true,
          lower_layers_shown: 2,
          presupposes_final_answer: false,
          disputed_ground_used: null,
        },
        establishment: 'Entry 2 (Mary step).',
      },
    }),
    mkEntry('DEFENDER', 'CR2', q3, 'CLASS 3', {
      step1_idx: rawIdxs[2],
      card: {
        l1_verse: 'Matthew 1:18',
        l2_lexicon: { strong: 'G1135', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
        l3_support: 'NONE_CITED',
        l4_footing: {
          tagged_l4: false,
          lower_layers_shown: 1,
          presupposes_final_answer: false,
          disputed_ground_used: null,
        },
        establishment: 'Entry 3 (flagged by backup).',
      },
    }),
  ];

  // Case A: Raw P1 JSON carries 1-based step1_idx [1, 2, 3]; backup flags canonical step1_idx=2 (3rd entry, unverified so no P3 runs).
  // Entry 0 (q1) and Entry 1 (q2, Mary step) MUST stay OPEN count=1; Entry 2 (q3) MUST be DISPUTED count=0!
  {
    const transports = makeMockTransports(async req => {
      if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
        return { text: JSON.stringify({ entries: makeThreeShiftedEntries([1, 2, 3]) }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
        return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
        return {
          text: JSON.stringify({
            flags: [
              {
                step1_idx: 2,
                flag_type: 'FLAG_FALSE_POSITIVE',
                reason_code: 'NOT_A_FAULT',
                evidence_quote: 'UNVERIFIED QUOTE SO NO P3 RUNS',
                explanation: 'Objecting to 3rd entry only.',
              },
            ],
          }),
          finish_reason: 'stop',
        };
      }
      throw new Error(`Unexpected stage: ${req.stage}`);
    });

    const s1 = await stagePhase2ReadingsStep1(makeBaseCp(), transports, 2, []);
    const s2 = await stagePhase2ReadingsStep2(s1, transports, 2);
    const ledger = s2.bad_testimony_dashboard?.phase2_ledger || [];
    assert.equal(ledger.length, 3);
    assert.equal(ledger.find(e => e.quote === q1)!.status, 'OPEN');
    assert.equal(ledger.find(e => e.quote === q1)!.count, 1);
    assert.equal(ledger.find(e => e.quote === q2)!.status, 'OPEN', 'F1: Mary step (canonical idx 1) must NOT be falsely DISPUTED by flag on idx 2');
    assert.equal(ledger.find(e => e.quote === q2)!.count, 1);
    assert.equal(ledger.find(e => e.quote === q3)!.status, 'DISPUTED', 'F1: flagged 3rd entry (canonical idx 2) must stay DISPUTED');
    assert.equal(ledger.find(e => e.quote === q3)!.count, 0);
  }

  // Case B: Raw P1 JSON carries reversed step1_idx [2, 1, 0]; backup flags canonical step1_idx=0 (1st entry).
  // Objection on 1st entry (q1) MUST NOT be hidden; q1 MUST stay DISPUTED while q2 and q3 stand OPEN!
  {
    const transports = makeMockTransports(async req => {
      if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
        return { text: JSON.stringify({ entries: makeThreeShiftedEntries([2, 1, 0]) }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
        return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
      }
      if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
        return {
          text: JSON.stringify({
            flags: [
              {
                step1_idx: 0,
                flag_type: 'FLAG_FALSE_POSITIVE',
                reason_code: 'NOT_A_FAULT',
                evidence_quote: 'UNVERIFIED QUOTE SO NO P3 RUNS',
                explanation: 'Objecting to 1st entry only.',
              },
            ],
          }),
          finish_reason: 'stop',
        };
      }
      throw new Error(`Unexpected stage: ${req.stage}`);
    });

    const s1 = await stagePhase2ReadingsStep1(makeBaseCp(), transports, 2, []);
    const s2 = await stagePhase2ReadingsStep2(s1, transports, 2);
    const ledger = s2.bad_testimony_dashboard?.phase2_ledger || [];
    assert.equal(ledger.length, 3);
    assert.equal(ledger.find(e => e.quote === q1)!.status, 'DISPUTED', 'F1: reversed raw step1_idx must NEVER hide objection on canonical idx 0');
    assert.equal(ledger.find(e => e.quote === q1)!.count, 0);
    assert.equal(ledger.find(e => e.quote === q2)!.status, 'OPEN');
    assert.equal(ledger.find(e => e.quote === q2)!.count, 1);
    assert.equal(ledger.find(e => e.quote === q3)!.status, 'OPEN');
    assert.equal(ledger.find(e => e.quote === q3)!.count, 1);
  }
});
