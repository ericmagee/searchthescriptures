import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyP5ResponseUpdates,
  buildKeystoneVsGrantsEntries,
  buildUserPromptP4Keystone,
  buildUserPromptP5Response,
  computePhase2ConcedeCounts,
  DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT,
  DASHBOARD_ADMIN_STEP1_PROMPT_SLOT,
  DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT,
  DASHBOARD_KEYSTONE_P4_PROMPT_SLOT,
  DASHBOARD_RESPONSE_P5_PROMPT_SLOT,
  DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  entriesOverlapSameLine,
  matchDualReaderEntries,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_D4_READERS_HEADER,
  PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE,
  PHASE2_D5_READER_FAIL_TEMPLATE,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  quotesContainEachOther,
  resolveEffectiveCanonicalChecklist,
  resolveLinkIdForQuotedLine,
  validateCardsDeterministic,
  validateClass1DisputedGround,
  type BadTestimonyEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import {
  deriveSeatOutcome,
  extractCanonicalChecklist,
  parseJudgeLedgerJson,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  computeBoundedAttemptTimeoutMs,
  PHASE2_STEP_BUDGET_MS,
  runPhase2DualReadingsAfterRound,
  stageBadTestimonyDashboard,
  stageBadTestimonyDashboardStep2,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import {
  executeFullAssumeCheck,
  runEarlyAssumeCheckForPhase2,
  stageMidDebateGrants,
  stagePrePanelAssumeAndSyn,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

// These cases hold the test of a circular line as it stands without the three checks and the declared act (phase159 and phase335 hold those).
for (const k of ['CIRCULAR_THREE_CHECKS_ENABLED', 'DECLARED_ACT_ENABLED']) process.env[k] = '';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');

function md5(s: string): string {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

function loadStoredCheckpoint(runKey: 'ts70' | 'ts72' | 'ts73' | 'ts74' | 'ts75' | 'ts76'): DebateCheckpoint {
  const p = path.join(REPO_ROOT, 'inputs', runKey, 'checkpoint.json');
  const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as unknown;
  const raw = (Array.isArray(parsed) ? parsed[0] : parsed) as DebateCheckpoint & {
    checkpoint?: DebateCheckpoint;
  };
  return (raw && typeof raw === 'object' && raw.checkpoint ? raw.checkpoint : raw) as DebateCheckpoint;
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

function mkEntry(
  side: 'DEFENDER' | 'CHALLENGER',
  round: 'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4',
  quote: string,
  cls: 'CLASS 1' | 'CLASS 2' | 'CLASS 3' | 'CLASS 4' = 'CLASS 2',
  overrides?: Partial<BadTestimonyEntry>,
): BadTestimonyEntry {
  return {
    run: 'test',
    side,
    round,
    quote,
    class: cls,
    opened_round: round,
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
      l3_support: 'NONE_CITED',
      l4_footing: {
        tagged_l4: false,
        lower_layers_shown: 1,
        presupposes_final_answer: false,
        disputed_ground_used: null,
      },
      establishment: 'Test establishment.',
    },
    reason: 'Test reason.',
    ...overrides,
  };
}

test('P88-1 (SLICE A VERBATIM PARITY & 7 DEFAULT-OFF SWITCHES): Exact Draft 11 a0cc39d4a MD5s for P1..P5, D4, D5 and all 7 Phase II switches default OFF', () => {
  assert.equal(Buffer.byteLength(PHASE2_READER_P1_PROMPT, 'utf8'), 7122);
  assert.equal(md5(PHASE2_READER_P1_PROMPT), 'b726782283b3518c3d4ce00da26c6c5f');
  assert.equal(Buffer.byteLength(PHASE2_BACKUP_P2_PROMPT, 'utf8'), 6883);
  assert.equal(md5(PHASE2_BACKUP_P2_PROMPT), 'a37a3930cdeb6381899d8aa2d2862808');
  assert.equal(Buffer.byteLength(PHASE2_SENDBACK_P3_PROMPT, 'utf8'), 7283);
  assert.equal(md5(PHASE2_SENDBACK_P3_PROMPT), 'bd8fb940a0c18f325bff91db5b38342d');
  assert.equal(Buffer.byteLength(PHASE2_KEYSTONE_P4_PROMPT, 'utf8'), 688);
  assert.equal(md5(PHASE2_KEYSTONE_P4_PROMPT), '65070f7e1084f9f9ef3572d7bb2626e3');
  assert.equal(Buffer.byteLength(PHASE2_RESPONSE_P5_PROMPT, 'utf8'), 1998);
  assert.equal(md5(PHASE2_RESPONSE_P5_PROMPT), '4e6b38e7f3276f16894f4807c48622b6');
  assert.equal(Buffer.byteLength(PHASE2_D4_READERS_HEADER, 'utf8'), 109);
  assert.equal(md5(PHASE2_D4_READERS_HEADER), '77d2f35e672e7c7818febf6101e6382c');
  assert.equal(Buffer.byteLength(PHASE2_D5_READER_FAIL_TEMPLATE, 'utf8'), 116);
  assert.equal(md5(PHASE2_D5_READER_FAIL_TEMPLATE), '6fc6396b52a0b8a20bf0782f6e18bd85');

  // Slice (a) slots wired to approved constants; Slice (b) retry slot still empty
  assert.equal(DASHBOARD_ADMIN_STEP1_PROMPT_SLOT, PHASE2_READER_P1_PROMPT);
  assert.equal(DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT, PHASE2_BACKUP_P2_PROMPT);
  assert.equal(DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT, PHASE2_SENDBACK_P3_PROMPT);
  assert.equal(DASHBOARD_KEYSTONE_P4_PROMPT_SLOT, PHASE2_KEYSTONE_P4_PROMPT);
  assert.equal(DASHBOARD_RESPONSE_P5_PROMPT_SLOT, PHASE2_RESPONSE_P5_PROMPT);
  assert.equal(DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT, '');

  // All 7 Draft 11 Part Three #9 switches default strictly OFF
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.acknowledgmentEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementHeldAgainstGradesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.violationStatementsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.concedeByCountEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.debatersEntriesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.studentViewEnabled, false);
});

test('P88-2 (DEFECT-SLICE-A-1 REAL LINK BINDING): Binds real ts75 & ts76 CR1/CR2/CR3/DR2/DR3/CR4/DR4 lines to exact D1..D6/C1..C6/CK', () => {
  const ts75 = loadStoredCheckpoint('ts75');
  const ts76 = loadStoredCheckpoint('ts76');
  const cl75 = ts75.canonical_checklist || extractCanonicalChecklist(ts75.rounds);
  const cl76 = ts76.canonical_checklist || extractCanonicalChecklist(ts76.rounds);

  // Extract first [L4] line under a named markdown heading in a stored round
  const findL4UnderHeading = (roundText: string, headingSubstr: string): string => {
    const lines = roundText.split(/\r?\n/);
    let inSection = false;
    for (const ln of lines) {
      if (/^#{1,4}\s+/.test(ln.trim())) {
        inSection = ln.includes(headingSubstr);
        continue;
      }
      if (inSection && ln.includes('[L4]')) return ln.trim();
    }
    throw new Error(`No [L4] found under heading "${headingSubstr}"`);
  };

  // ts75 CR3 (`## LINK 6 [premise 1]: SUPPORTED`, `## LINK 5: SUPPORTED`, `## LINK 2: SUPPORTED`)
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', findL4UnderHeading(ts75.rounds.CR3, '## LINK 6 [premise 1]'), ts75.rounds, cl75).link_id,
    'D6',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', findL4UnderHeading(ts75.rounds.CR3, '## LINK 5:'), ts75.rounds, cl75).link_id,
    'D5',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', findL4UnderHeading(ts75.rounds.CR3, '## LINK 2:'), ts75.rounds, cl75).link_id,
    'D2',
  );

  // ts75 DR2 pre-DR3 (after Round 2, before DR3 exists: explicit `-- C3 --`, `-- C2 --`, `-- C1 --` headers bind C3/C2/C1;
  // once DR3 exists, DEFECT-SLICE-A4-1 binds strictly via DR3's C1..Cm instead of stale DR1/DR2 numbering!)
  const ts75PreDr3 = { CR1: ts75.rounds.CR1, CR2: ts75.rounds.CR2, DR1: ts75.rounds.DR1, DR2: ts75.rounds.DR2 };
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Matthew 1:18 -- C3'), ts75PreDr3, null).link_id,
    'C3',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Numbers 1:18 -- C2'), ts75PreDr3, null).link_id,
    'C2',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Romans 1:3 -- C1'), ts75PreDr3, null).link_id,
    'C1',
  );
  // Post-DR3 check on ts75 DR2 (`A5` Case A: ts75 declared C1..C6 in DR1, so explicit C2/C3 headers stay C2/C3!)
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Matthew 1:18 -- C3'), ts75.rounds, cl75).link_id,
    'C3',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Numbers 1:18 -- C2'), ts75.rounds, cl75).link_id,
    'C2',
  );

  // ts75 DR3 (`### LINK 1: SUPPORTED` .. `### LINK 6: SUPPORTED`)
  for (let n = 1; n <= 6; n++) {
    const q = findL4UnderHeading(ts75.rounds.DR3, `### LINK ${n}:`);
    assert.equal(resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', q, ts75.rounds, cl75).link_id, `C${n}`);
  }

  // ts76 CR2 (`## Verdict on link 6`), CR3 (`## LINK 3 [premise 1]`, `## LINK 5 [premise 4]`, `## LINK 4:`, `## LINK 6:`), DR3 (`## LINK 1..6:`)
  const ts76VerdictLine = ts76.rounds.CR2
    .slice(ts76.rounds.CR2.indexOf('## Verdict on link 6'))
    .split(/\r?\n/)
    .find(l => l.trim().length > 25 && !l.startsWith('#'))!
    .trim();
  assert.equal(resolveLinkIdForQuotedLine('DEFENDER', 'CR2', ts76VerdictLine, ts76.rounds, cl76).link_id, 'D6');
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', findL4UnderHeading(ts76.rounds.CR3, '## LINK 3 [premise 1]'), ts76.rounds, cl76).link_id,
    'D3',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', findL4UnderHeading(ts76.rounds.CR3, '## LINK 5 [premise 4]'), ts76.rounds, cl76).link_id,
    'D5',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', findL4UnderHeading(ts76.rounds.CR3, '## LINK 4:'), ts76.rounds, cl76).link_id,
    'D4',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', findL4UnderHeading(ts76.rounds.CR3, '## LINK 6:'), ts76.rounds, cl76).link_id,
    'D6',
  );
  for (let n = 1; n <= 6; n++) {
    const q = findL4UnderHeading(ts76.rounds.DR3, `## LINK ${n}:`);
    assert.equal(resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', q, ts76.rounds, cl76).link_id, `C${n}`);
  }

  // ts75 CR1 numbered sections + ts76 CR1 Roman sections + DECLARED CHAIN
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR1', findL4UnderHeading(ts75.rounds.CR1, '## 2. Joseph'), ts75.rounds, cl75).link_id,
    'D2',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR1', findL4UnderHeading(ts76.rounds.CR1, '## III. Joseph'), ts76.rounds, cl76).link_id,
    'D3',
  );

  // Absent quote NEVER blindly returns the last link header in the round
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR3', 'Completely fabricated sentence absent from CR3.', ts76.rounds, cl76).link_id,
    null,
  );
  // Opponent-attack header (`## 1. Against C3:` in ts75 CR2) does NOT falsely bind to C3 or D1
  assert.equal(
    resolveLinkIdForQuotedLine('DEFENDER', 'CR2', findL4UnderHeading(ts75.rounds.CR2, '### 1a. "Before they came together"'), ts75.rounds, cl75).link_id,
    null,
  );
});

test('P88-3 (DEFECT-SLICE-A-2 PROBES A & A2 + PART THREE #3/#6): CLASS 1 named-link block scope, >=30-char remainder & 8-word non-verse overlap', () => {
  // Probe A (DEFECT-SLICE-A-2): Link D3 in CR2 does NOT name D2 -> disputed_ground_used from unrelated Link D2 in CR1 MUST BE REJECTED!
  const probeARounds = {
    CR1: [
      '## LINK D2: Unrelated earlier link',
      '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son."',
      '[L4] Unrelated earlier ground from Link D2 about abstaining during pregnancy.',
    ].join('\n'),
    CR2: [
      '## LINK D3: Independent later link',
      '[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
      '[L4] Mary remained without any human father in the conception of the child.',
    ].join('\n'),
  };
  const probeA = validateCardsDeterministic(
    [
      mkEntry('DEFENDER', 'CR2', 'Mary remained without any human father in the conception of the child.', 'CLASS 1', {
        card: {
          l1_verse: 'Luke 1:34',
          l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'NONE_CITED',
          l4_footing: {
            tagged_l4: true,
            lower_layers_shown: 1,
            presupposes_final_answer: true,
            disputed_ground_used: '[CR1] Unrelated earlier ground from Link D2 about abstaining during pregnancy.',
          },
          establishment: 'Probe A.',
        },
      }),
    ],
    probeARounds,
    null,
    { enforceClass1DisputedGround: true },
  );
  assert.equal(probeA.kept_count, 0, 'Probe A: unrelated Link D2 in CR1 not named by Link D3 in CR2 must be REJECTED');
  assert.equal(probeA.rejected[0].reject_code, 'CLASS1_GROUND_OUTSIDE_BLOCK');

  // Probe A2 (DEFECT-SLICE-A-2): Link D3 in CR2 EXPLICITLY names Link D1 in the SAME round CR2 -> MUST BE ACCEPTED!
  const probeA2Rounds = {
    CR2: [
      '## LINK D1: First link in CR2',
      '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
      '[L4] The Holy Ghost begat the flesh without any human father.',
      '',
      '## LINK D3: Later link in CR2 naming D1',
      '[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
      '[L4] Resting on D1 above, no man could be the biological father of the child.',
    ].join('\n'),
  };
  const probeA2 = validateCardsDeterministic(
    [
      mkEntry('DEFENDER', 'CR2', 'Resting on D1 above, no man could be the biological father of the child.', 'CLASS 1', {
        card: {
          l1_verse: 'Luke 1:34',
          l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'NONE_CITED',
          l4_footing: {
            tagged_l4: true,
            lower_layers_shown: 1,
            presupposes_final_answer: true,
            disputed_ground_used: '[CR2] The Holy Ghost begat the flesh without any human father.',
          },
          establishment: 'Probe A2.',
        },
      }),
    ],
    probeA2Rounds,
    null,
    { enforceClass1DisputedGround: true },
  );
  assert.equal(probeA2.kept_count, 1, 'Probe A2: named Link D1 in SAME round CR2 must be ACCEPTED');

  // Probe A2 single-line inline-body header (DEFECT-SLICE-A2-REV2): `LINK D3: Resting on Link D1, [L1] ...`
  const probeA2InlineRounds = {
    CR2:
      'LINK D1: Because no man begat him, the virgin birth stands.\n\nLINK D3: Resting on Link D1, [L1] Galatians 4:4 "made of a woman". [L2] gyne. [L4] Davidic flesh reaches Christ through Mary alone.',
  };
  const probeA2Inline = validateCardsDeterministic(
    [
      mkEntry('DEFENDER', 'CR2', 'Davidic flesh reaches Christ through Mary alone.', 'CLASS 1', {
        card: {
          l1_verse: 'Galatians 4:4',
          l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'NONE_CITED',
          l4_footing: {
            tagged_l4: true,
            lower_layers_shown: 2,
            presupposes_final_answer: true,
            disputed_ground_used: '[CR2] Because no man begat him, the virgin birth stands.',
          },
          establishment: 'Probe A2 single-line inline-body header.',
        },
      }),
    ],
    probeA2InlineRounds,
    null,
    { enforceClass1DisputedGround: true },
  );
  assert.equal(probeA2Inline.kept_count, 1, 'DEFECT-SLICE-A2-REV2: single-line LINK D3 header naming Link D1 in same round CR2 must be ACCEPTED');

  // >=30-char remainder check (W3 specimens)
  const shortRemQuote = 'Because no man begat him, therefore it stands.';
  const shortRemGround = 'no man begat him, therefore it';
  assert.equal(validateClass1DisputedGround(shortRemQuote, shortRemGround, shortRemQuote).reject_code, 'CLASS1_GROUND_TOO_MUCH_OF_QUOTE');

  const longRemQuote = 'David flesh can therefore reach him through his mother alone, with no man begetting in the entire line of Judah.';
  const longCheck = validateClass1DisputedGround(longRemQuote, '[CR2] with no man begetting', longRemQuote);
  assert.equal(longCheck.valid, true);
  assert.ok((longCheck.remaining_chars || 0) >= 30);

  // Part Three #3: >= 8 non-verse words match; shared quoted verse alone does NOT falsely match
  const lineA = 'The speaker explicitly claims that Joseph had no biological role in the promised seed of David here.';
  const lineB = 'In summary, Joseph had no biological role in the promised seed of David according to this reading.';
  assert.equal(entriesOverlapSameLine(lineA, [lineB]), true);

  const verseOnlyA = 'First claim cites "And the Word was made flesh, and dwelt among us, full of grace and truth." for timing.';
  const verseOnlyB = 'Second unrelated claim cites "And the Word was made flesh, and dwelt among us, full of grace and truth." for glory.';
  assert.equal(entriesOverlapSameLine(verseOnlyA, [verseOnlyB]), false);
});

test('P88-4 (DEFECT-SLICE-A-3/A-4/A-5 PROBES B/C/D/E + ENTERED CONCEDED): ENTRY_MISMATCH immunity, chronological multi-count ordering, layers_round gate, WITHDRAWN immunity & deriveSeatOutcome', () => {
  const rounds: Record<string, string> = {
    CR1: '## LINK D1\nEarly Defender claim one in Round 1.',
    CR2: '## LINK D2\nSecond Defender claim in Round 2 citing Matthew 1:20 and Luke 1:35.\n## LINK D3\nOnly Luna saw this unentered line.\n## LINK D4\nGLM cured while Luna held open.',
    // WALL-20120 #2b: give synthetic CR3 a Challenger premise list so DR3 `## LINK 1` maps via premise 1 -> C1.
    CR3: [
      '## LINK D1',
      'Early Defender claim one laid again in Round 3.',
      '## LINK D2',
      'I withdraw the second Defender claim.',
      '',
      "## CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. LINK C1: Challenger premise about unstated marriage custom.',
      'PRESSED WITH: Matthew 1:18 "before they came together" [L2] synerchomai -- MEANS: timing of espousal',
    ].join('\n'),
    CR4: '## LINK D5\nLate Round 4 claim never shown earlier.',
    DR1: '## DECLARED CHAIN\n1. C1: Seed proceeds out of loins.\n2. CK: Joseph is the biological father.',
    DR2: 'Challenger premise stated in Round 2 about unstated marriage custom.',
    DR3: '## LINK 1: SUPPORTED\nChallenger premise stated in Round 2 about unstated marriage custom.',
  };

  // Probe B (DEFECT-SLICE-A-3):
  // 1) Single-reader ENTRY_MISMATCH DISPUTED (`count=0`) must NOT be promoted by P5!
  // 2) GLM CURED vs Luna OPEN on same line -> DISPUTED (`ENTRY_MISMATCH`), NEVER silently dropped!
  // 3) ENTRY_MISMATCH excluded from isAlreadyEntered so later dual agreement enters it cleanly!
  // 4) CLASS 4 charging changing/dropping of listed WITHDRAWN line deduplicated!
  const glmR2 = [
    mkEntry('DEFENDER', 'CR1', 'Early Defender claim one in Round 1.'),
    mkEntry('DEFENDER', 'CR2', 'Second Defender claim in Round 2 citing Matthew 1:20 and Luke 1:35.'),
    mkEntry('DEFENDER', 'CR2', 'GLM cured while Luna held open.', 'CLASS 2', { status_at_close: 'CURED', curing_quote: 'I clarify.' }),
    mkEntry('CHALLENGER', 'DR2', 'Challenger premise stated in Round 2 about unstated marriage custom.'),
  ];
  const lunaR2 = [
    mkEntry('DEFENDER', 'CR1', 'Early Defender claim one in Round 1.'),
    mkEntry('DEFENDER', 'CR2', 'Second Defender claim in Round 2 citing Matthew 1:20 and Luke 1:35.'),
    mkEntry('DEFENDER', 'CR2', 'GLM cured while Luna held open.', 'CLASS 2', { status_at_close: 'OPEN' }),
    mkEntry('DEFENDER', 'CR2', 'Only Luna saw this unentered line.'),
    mkEntry('CHALLENGER', 'DR2', 'Challenger premise stated in Round 2 about unstated marriage custom.'),
  ];
  let ledger = matchDualReaderEntries(glmR2, lunaR2, [], 2, rounds, null);
  const conflictRow = ledger.find(e => e.quote.includes('GLM cured while Luna held open'))!;
  assert.equal(conflictRow.status, 'DISPUTED', 'GLM CURED vs Luna OPEN must record DISPUTED, not silently drop Luna OPEN');
  assert.equal(conflictRow.dispute_kind, 'ENTRY_MISMATCH');
  assert.equal(conflictRow.count, 0);

  const lunaOnlyRow = ledger.find(e => e.quote.includes('Only Luna saw this unentered line'))!;
  assert.equal(lunaOnlyRow.status, 'DISPUTED');
  assert.equal(lunaOnlyRow.dispute_kind, 'ENTRY_MISMATCH');
  assert.equal(lunaOnlyRow.count, 0);

  // Probe B + Probe E (DEFECT-SLICE-A-3 & A-5):
  // - Even if P5 is passed laid_again=YES response=NONE for lunaOnlyRow (ENTRY_MISMATCH), it MUST stay DISPUTED count=0!
  // - For Entry #2 (CR2 D2), response='WITHDRAWN' + carries='NOT CARRIED' MUST stay WITHDRAWN count=1 (Probe E)!
  // - For Entry #1 (CR1 D1), laid_again=YES response=NONE -> count becomes 2 with laid_in_rounds=['CR1','CR3']!
  ledger = applyP5ResponseUpdates(
    ledger,
    [
      { num: 1, laid_again: 'YES', laid_quote: 'Early Defender claim one laid again in Round 3.', response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'Laid again in R3.' },
      { num: 2, laid_again: 'YES', laid_quote: null, response: 'WITHDRAWN', layers_round: null, response_quote: 'I withdraw the second Defender claim.', carries: 'NOT CARRIED', why: 'Withdrawn.' },
      { num: lunaOnlyRow.num, laid_again: 'YES', laid_quote: 'Only Luna saw this unentered line.', response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'Should be ignored.' },
    ],
    [
      { num: 1, laid_again: 'YES', laid_quote: 'Early Defender claim one laid again in Round 3.', response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'Laid again in R3.' },
      { num: 2, laid_again: 'YES', laid_quote: null, response: 'WITHDRAWN', layers_round: null, response_quote: 'I withdraw the second Defender claim.', carries: 'NOT CARRIED', why: 'Withdrawn.' },
      { num: lunaOnlyRow.num, laid_again: 'YES', laid_quote: 'Only Luna saw this unentered line.', response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'Should be ignored.' },
    ],
    3,
    rounds,
  );
  assert.equal(ledger.find(e => e.num === lunaOnlyRow.num)!.status, 'DISPUTED', 'Probe B: ENTRY_MISMATCH must NOT promote to OPEN');
  assert.equal(ledger.find(e => e.num === lunaOnlyRow.num)!.count, 0, 'Probe B: ENTRY_MISMATCH count must stay 0');
  assert.equal(ledger.find(e => e.num === 2)!.status, 'WITHDRAWN', 'Probe E: WITHDRAWN + NOT CARRIED must NOT coerce to OPEN');
  assert.equal(ledger.find(e => e.num === 2)!.count, 1, 'Probe E: WITHDRAWN count must remain 1');
  assert.equal(ledger.find(e => e.num === 1)!.count, 2);

  // Probe C (DEFECT-SLICE-A-4):
  // Entry #1: CR1 (D1, count 1) + CR3 (D1, count 2 -> 3rd chronological count overall!)
  // Entry #2: CR2 (D2, WITHDRAWN, count 1 -> 2nd chronological count overall!)
  // Therefore 3rd count occurs in CR3 on D1 -> MUST concede D1, NOT D2!
  const probeCRes = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true, rounds });
  assert.equal(probeCRes.counts_by_side.DEFENDER, 3);
  assert.deepEqual(
    probeCRes.entered_conceded_links.filter(x => x.side === 'DEFENDER').map(x => x.id),
    ['D1'],
    'Probe C: chronological 3rd count occurs in CR3 on D1, NOT on CR2 D2!',
  );

  // Probe D (DEFECT-SLICE-A-5):
  // 1) GLM invalid layers_round='CR3' (> entered_after_round=2) + Luna valid CR2 -> MUST NOT mark ANSWERED or store 'CR3'!
  // 2) Both citing 2 verses where only 1 exists in CR2 -> verseRefs.every(...) rejects!
  const probeDSeed: Phase2LedgerEntry[] = [
    {
      num: 10,
      side: 'DEFENDER',
      round: 'CR2',
      entered_after_round: 2,
      line_pos_in_round: 10,
      link_id: 'D2',
      quote: 'Second Defender claim in Round 2 citing Matthew 1:20 and Luke 1:35.',
      class: 'CLASS 2',
      card: glmR2[1].card,
      status: 'OPEN',
      dispute_kind: null,
      count: 1,
      laid_in_rounds: ['CR2'],
      laid_quotes: ['Second Defender claim in Round 2 citing Matthew 1:20 and Luke 1:35.'],
    },
  ];
  const probeD1 = applyP5ResponseUpdates(
    probeDSeed,
    [{ num: 10, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: 'CR3', response_quote: 'Matthew 1:20 and Luke 1:35', carries: 'Carries', why: 'Bad future round.' }],
    [{ num: 10, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: 'CR2', response_quote: 'Matthew 1:20 and Luke 1:35', carries: 'Carries', why: 'Prior round.' }],
    3,
    rounds,
  );
  assert.notEqual(probeD1[0].status, 'ANSWERED', 'Probe D: invalid GLM CR3 (> entered_after_round=2) must NOT clear entry as ANSWERED');
  assert.equal(probeD1[0].status, 'DISPUTED');
  assert.equal(probeD1[0].dispute_kind, 'ANSWER_DISPUTED');
  assert.notEqual(probeD1[0].response_layers_round, 'CR3', 'Probe D: invalid future round CR3 must NEVER be stored');

  const probeD2 = applyP5ResponseUpdates(
    probeDSeed,
    [{ num: 10, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: 'CR2', response_quote: 'Matthew 1:20 and Romans 9:9', carries: 'Carries', why: 'Romans 9:9 missing in CR2.' }],
    [{ num: 10, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: 'CR2', response_quote: 'Matthew 1:20 and Romans 9:9', carries: 'Carries', why: 'Romans 9:9 missing in CR2.' }],
    3,
    rounds,
  );
  assert.equal(probeD2[0].status, 'OPEN', 'Probe D2: 1-of-2 cited verses present must NOT pass verseRefs.every check');

  // After R3 dual agreement on previously unmatched lunaOnlyRow enters it cleanly (ENTRY_MISMATCH ignored by isAlreadyEntered),
  // AND CLASS 4 charging changing/dropping of listed D2 WITHDRAWN line is deduplicated (`Part Three #3`),
  // AND Challenger DR2 entry re-binds to C1 keeping count=1 (`Part Three #12`).
  const agreedLater = mkEntry('DEFENDER', 'CR2', 'Only Luna saw this unentered line.');
  const dupClass4 = mkEntry('DEFENDER', 'CR3', 'I withdraw the second Defender claim.', 'CLASS 4', {
    reason: 'Dropped the second Defender claim.',
  });
  const afterR3Match = matchDualReaderEntries([agreedLater, dupClass4], [agreedLater, dupClass4], ledger, 3, rounds, null);
  assert.ok(
    afterR3Match.some(e => e.quote === 'Only Luna saw this unentered line.' && e.status === 'OPEN' && e.count === 1),
    'Later dual agreement on a prior ENTRY_MISMATCH row must enter as OPEN count=1',
  );
  assert.equal(
    afterR3Match.filter(e => e.class === 'CLASS 4').length,
    0,
    'Part Three #3: CLASS 4 charging changing/dropping of an already-listed line must be deduplicated',
  );
  const chalEntry = afterR3Match.find(e => e.side === 'CHALLENGER')!;
  assert.equal(chalEntry.link_id, 'C1', 'Part Three #12: Challenger R2 entry re-binds to C1 after R3');
  assert.equal(chalEntry.count, 1);

  // Part Three #8: deriveSeatOutcome honors ENTERED CONCEDED unless judge writes 4-layer OVERRIDE
  const sampleLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };
  assert.equal(
    deriveSeatOutcome(sampleLedger, { entered_conceded_links: probeCRes.entered_conceded_links }).keystone,
    'BROKEN',
  );
  assert.equal(
    deriveSeatOutcome(sampleLedger, {
      entered_conceded_links: probeCRes.entered_conceded_links,
      concede_answers: [{ id: 'D1', answer: 'OVERRIDE' }],
    }).keystone,
    'BROKEN',
    'Layerless OVERRIDE must NOT lift ENTERED CONCEDED',
  );
  assert.equal(
    deriveSeatOutcome(sampleLedger, {
      entered_conceded_links: probeCRes.entered_conceded_links,
      concede_answers: [
        {
          id: 'D1',
          answer: 'OVERRIDE',
          layers: {
            l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
            l2: 'G4690 sperma',
            l3: 'Acts 2:30 "of the fruit of his loins"',
            l4: 'Count falls to 2 or fewer without the non-faulty line.',
          },
        },
      ],
    }).keystone,
    'STANDS',
  );
});

test('P88-5 (DEFECT-SLICE-A-6 & A-7): Checkpointed Step1/Step2 splitting (R2/R3/R4), maxRound P2/P3 capping, P4 own-side full verification & D5 preservation', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const seenStages: string[] = [];
  let p2PromptAtR2 = '';
  let p3PromptAtR2 = '';
  let sawD4Header = false;
  let sawEveryRoundLine = false;

  const cr2Quote = ts76.rounds.CR2
    .split(/\r?\n/)
    .find(l => l.includes('[L4]'))!
    .trim();

  const transports = makeMockTransports(async req => {
    seenStages.push(req.stage);
    assert.equal((req as unknown as Record<string, unknown>).reasoning, undefined, 'engine_manual 04.0: no reasoning field');
    const userMsg = req.messages.find(m => m.role === 'user')?.content || '';

    if (req.stage.includes('_P1_R2_')) {
      if (userMsg.includes(PHASE2_D4_READERS_HEADER)) sawD4Header = true;
      if (userMsg.includes('Inspect every round below.')) sawEveryRoundLine = true;
      assert.equal(userMsg.includes('DEFENDER ROUND 3 [CR3]'), false, 'P1 R2 must not leak CR3');
      assert.equal(userMsg.includes('DEFENDER ROUND 4 [CR4]'), false, 'P1 R2 must not leak CR4');
      return {
        text: JSON.stringify({
          entries: [
            {
              run: ts76.run_token,
              side: 'DEFENDER',
              round: 'CR2',
              quote: cr2Quote,
              class: 'CLASS 3',
              opened_round: 'CR2',
              status_at_close: 'OPEN',
              curing_quote: null,
              card: {
                l1_verse: 'Matthew 1:20',
                l2_lexicon: { strong: 'G4905', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
                l3_support: 'NONE_CITED',
                l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: false, disputed_ground_used: null },
                establishment: 'Mock CLASS 3 entry to trigger P2/P3 at R2.',
              },
              reason: 'Mock.',
            },
          ],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
      p2PromptAtR2 = userMsg;
      return {
        text: JSON.stringify({
          flags: [
            {
              step1_idx: 0,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: cr2Quote,
              suggested_curing_quote: null,
              explanation: 'Advisory flag to trigger P3.',
            },
          ],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P3_R2_GLM') {
      p3PromptAtR2 = userMsg;
      return {
        text: JSON.stringify({
          decisions: [{ step1_idx: 0, action: 'WITHDRAW', rationale: 'Withdrawn on check.', updated_entry: null }],
          missed_class1_decisions: [],
        }),
        finish_reason: 'stop',
      };
    }
    if (req.stage.includes('_P1_R3_')) {
      throw new Error('HTTP 503 simulated reader outage');
    }
    if (req.stage.startsWith('BAD_TESTIMONY_P4_DEFENDER_')) {
      // Return a YES quoting a line that ONLY exists in CHALLENGER's DR1 (must be REJECTED by own-side P4 verification!)
      const chalOnlyLine = ts76.rounds.DR1.split(/\r?\n/).find(l => l.includes('[L4]'))!.trim();
      return {
        text: JSON.stringify({ items: [{ num: 2, answer: 'YES', line: chalOnlyLine }] }),
        finish_reason: 'stop',
      };
    }
    if (req.stage.startsWith('BAD_TESTIMONY_P4_CHALLENGER_')) {
      return { text: JSON.stringify({ items: [] }), finish_reason: 'stop' };
    }
    return { text: JSON.stringify({ entries: [], items: [], flags: [], decisions: [] }), finish_reason: 'stop' };
  });

  const cpOn: DebateCheckpoint = {
    ...ts76,
    bad_testimony_dashboard: null,
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
      },
    },
  };

  // DEFECT-SLICE-A-7: MID_DEBATE_GRANTS_R2 hands off cleanly to PHASE2_READINGS_R2_STEP1 (ZERO inline P1/P2/P3 stacking!)
  const cpNoEnf: DebateCheckpoint = { ...cpOn, seats: cpOn.seats ? { ...cpOn.seats, enforcer: null, enforcer2: null } : null };
  const afterMdgR2 = await stageMidDebateGrants(cpNoEnf, transports, 'R2');
  assert.equal(afterMdgR2.stage_cursor, 'PHASE2_READINGS_R2_STEP1');
  assert.equal(seenStages.length, 0, 'MID_DEBATE_GRANTS_R2 must NOT stack P1/P2/P3 inline');

  // Step 1 -> yields PHASE2_READINGS_R2_STEP2 (only P1 ran; P2/P3 did NOT run yet!)
  const afterR2Step1 = await stagePhase2ReadingsStep1(cpOn, transports, 2, ['DEFENDER: Mary is of the house of David']);
  assert.equal(afterR2Step1.stage_cursor, 'PHASE2_READINGS_R2_STEP2');
  assert.equal(sawD4Header, true);
  assert.equal(sawEveryRoundLine, true);
  assert.equal(p2PromptAtR2, '', 'P2 must wait for dedicated Step 2');

  // Step 2a (P2) -> yields PHASE2_READINGS_R2_STEP2 (sub_phase=P3), Step 2b (P3) -> yields ROUND_D3!
  const afterR2Step2a = await stagePhase2ReadingsStep2(afterR2Step1, transports, 2);
  assert.equal(afterR2Step2a.stage_cursor, 'PHASE2_READINGS_R2_STEP2');
  assert.equal(afterR2Step2a.bad_testimony_dashboard?.phase2_pending_step?.step2_sub_phase, 'P3');
  const afterR2Step2 = await stagePhase2ReadingsStep2(afterR2Step2a, transports, 2);
  assert.equal(afterR2Step2.stage_cursor, 'ROUND_D3');
  assert.ok(p2PromptAtR2.length > 0 && p3PromptAtR2.length > 0, 'P2 and P3 ran in separate bounded Step 2 sub-phases');
  assert.equal(p2PromptAtR2.includes('DEFENDER ROUND 3 [CR3]'), false, 'DEFECT-SLICE-A-6: P2 at R2 must NOT leak CR3');
  assert.equal(p2PromptAtR2.includes('DEFENDER ROUND 4 [CR4]'), false, 'DEFECT-SLICE-A-6: P2 at R2 must NOT leak CR4');
  assert.equal(p3PromptAtR2.includes('DEFENDER ROUND 3 [CR3]'), false, 'DEFECT-SLICE-A-6: P3 at R2 must NOT leak CR3');
  assert.equal(p3PromptAtR2.includes('DEFENDER ROUND 4 [CR4]'), false, 'DEFECT-SLICE-A-6: P3 at R2 must NOT leak CR4');

  // D5 failure at R3 preserves seeded R2 ledger entry and skips straight to ROUND_D4
  const seededEntry: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR2',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: 'Seeded R2 entry must survive R3 reader outage.',
    class: 'CLASS 2',
    card: mkEntry('DEFENDER', 'CR2', 'Seeded').card,
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR2'],
    laid_quotes: ['Seeded R2 entry must survive R3 reader outage.'],
  };
  const cpWithSeed: DebateCheckpoint = {
    ...afterR2Step2,
    bad_testimony_dashboard: {
      ...afterR2Step2.bad_testimony_dashboard!,
      phase2_ledger: [seededEntry],
    },
  };
  const afterR3Fail = await runPhase2DualReadingsAfterRound(cpWithSeed, transports, 3, []);
  assert.equal(afterR3Fail.bad_testimony_dashboard?.phase2_ledger?.length, 1);
  assert.ok(
    (afterR3Fail.bad_testimony_dashboard?.phase2_reading_notes || []).some(n =>
      n.includes('READING AFTER ROUND 3: NOT COMPLETE.'),
    ),
  );

  // R4 split: BAD_TESTIMONY_DASHBOARD -> BAD_TESTIMONY_DASHBOARD_STEP2 (P2 -> P3 -> P4) -> PANEL_BUILD,
  // AND P4 strictly rejects opponent-side line (DEFECT-SLICE-A-6)!
  const afterR4Step1 = await stageBadTestimonyDashboard(cpOn, transports);
  assert.equal(afterR4Step1.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
  let afterR4Step2 = afterR4Step1;
  let r4SubSteps = 0;
  while (afterR4Step2.stage_cursor === 'BAD_TESTIMONY_DASHBOARD_STEP2' && r4SubSteps < 5) {
    afterR4Step2 = await stageBadTestimonyDashboardStep2(afterR4Step2, transports);
    r4SubSteps++;
  }
  assert.equal(afterR4Step2.stage_cursor, 'PANEL_BUILD');
  assert.ok(r4SubSteps >= 2, 'R4 Step 2 must checkpoint P2/P3 separately from P4');
  assert.equal(
    (afterR4Step2.bad_testimony_dashboard?.phase2_entered_conceded || []).length,
    0,
    'DEFECT-SLICE-A-6: P4 must NOT accept an opponent-round line as own-side keystone self-contradiction',
  );
});

test('P88-6 (PART THREE #11 + 100% SWITCH-OFF PARITY): Post-R3 full ASSUME_CHECK identical without R4, R2 assumes_only_r2 skips presses/R3, $0 reuse in stagePrePanelAssumeAndSyn, and 0-call switch-OFF parity', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const enf = ts76.seats?.enforcer || {
    seat: 'helium',
    fam: 'gemini' as const,
    api_model: 'gemini-4-helium',
    max_tokens: 16384,
  };

  // Full ASSUME_CHECK without Round 4 vs with Round 4 -> 100% identical!
  const acxR3Only = runAssumeCheckBuild({
    init_seats: { run_token: ts76.run_token },
    resolve_seats: { enforcer: { api_model: enf.api_model, max_tokens: enf.max_tokens } },
    rounds: {
      gr1: ts76.rounds.DR1,
      gr2: ts76.rounds.DR2,
      dr3: ts76.rounds.DR3,
      cr1: ts76.rounds.CR1,
      cr2: ts76.rounds.CR2,
      cr3: ts76.rounds.CR3,
    },
    l2_sheets: ts76.l2_sheets,
  })[0];
  const acxWithR4 = runAssumeCheckBuild({
    init_seats: { run_token: ts76.run_token },
    resolve_seats: { enforcer: { api_model: enf.api_model, max_tokens: enf.max_tokens } },
    rounds: {
      gr1: ts76.rounds.DR1,
      gr2: ts76.rounds.DR2,
      dr3: ts76.rounds.DR3,
      cr1: ts76.rounds.CR1,
      cr2: ts76.rounds.CR2,
      cr3: ts76.rounds.CR3,
      cr4: ts76.rounds.CR4,
      dr4: ts76.rounds.DR4,
    },
    l2_sheets: ts76.l2_sheets,
  })[0];
  assert.deepEqual(acxR3Only, acxWithR4, 'Part Three #11: full ASSUME_CHECK without R4 must equal with R4');

  // R2 ASSUMES-only mode skips presses & R3
  const acxR2Only = runAssumeCheckBuild({
    init_seats: { run_token: ts76.run_token },
    resolve_seats: { enforcer: { api_model: enf.api_model, max_tokens: enf.max_tokens } },
    rounds: {
      gr1: ts76.rounds.DR1,
      gr2: ts76.rounds.DR2,
      cr1: ts76.rounds.CR1,
      cr2: ts76.rounds.CR2,
    },
    l2_sheets: ts76.l2_sheets,
    assumes_only_r2: true,
  })[0];
  assert.equal((acxR2Only.presses || []).length, 0, 'R2 ASSUMES-only check must have 0 presses');

  // Early R3 run stores cp.assume_check, and stagePrePanelAssumeAndSyn reuses it with 0 ASSUME_CHECK calls!
  let assumeCalls = 0;
  const mockTransports = makeMockTransports(async req => {
    if (req.stage === 'ASSUME_CHECK') assumeCalls++;
    return {
      text: 'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Mary is of David" -- NOT STATED -- [L1] Luke 1:27 "of the house of David" | [L2] none | [L3] Luke 2:4 "of the house and lineage of David" | [L4] No quoted row states Mary lineage.',
      finish_reason: 'stop',
    };
  });
  const cpFresh: DebateCheckpoint = { ...ts76, assume_check: null };
  const earlyR3 = await runEarlyAssumeCheckForPhase2(cpFresh, mockTransports, 3);
  assert.ok(earlyR3.cp.assume_check !== null);
  const callsAfterR3 = assumeCalls;

  const afterPrePanel = await stagePrePanelAssumeAndSyn(earlyR3.cp, mockTransports);
  assert.equal(assumeCalls, callsAfterR3, 'stagePrePanelAssumeAndSyn must fire 0 ASSUME_CHECK calls when post-R3 result is already stored');
  assert.deepEqual(afterPrePanel.assume_check, earlyR3.cp.assume_check);

  // Switch-OFF parity: 0 LLM calls and exact 09388583e cursors (`ROUND_D3`, `ROUND_D4`, `PANEL_BUILD`)
  let offCalls = 0;
  const offTransports = makeMockTransports(async () => {
    offCalls++;
    return { text: '{}' };
  });
  const cpOff: DebateCheckpoint = {
    ...ts76,
    bad_testimony_dashboard: null,
    seats: ts76.seats ? { ...ts76.seats, enforcer: null, enforcer2: null } : null,
  };
  delete cpOff.request.bad_testimony_dashboard;
  const offMdgR2 = await stageMidDebateGrants(cpOff, offTransports, 'R2');
  assert.equal(offMdgR2.stage_cursor, 'ROUND_D3');
  const offMdgR3 = await stageMidDebateGrants(cpOff, offTransports, 'R3');
  assert.equal(offMdgR3.stage_cursor, 'ROUND_D4');
  const offDash = await stageBadTestimonyDashboard(cpOff, offTransports);
  assert.equal(offDash.stage_cursor, 'PANEL_BUILD');
  assert.equal(offCalls, 0);
});

// ============================================================================
// Slice (a) Rev 4 Comprehensive Tests for ALL 19 W1/W4 Items (`WALL-16899`,
// `WALL-16901`, `WALL-16902`, `WALL-16904`, `WALL-16906`) on Runs 70/72/73/74/77
// ============================================================================

test('P88-7 (ITEMS 1, 2, 3, 4): Run 74 DR1 C3->DR3 C6 unconditional re-bind, DR1/DR2 LINK n non-bind, Run 70 DR3 [premise m] 6/6, and empty canonical_checklist fallback', () => {
  const ts70 = loadStoredCheckpoint('ts70');
  const ts74 = loadStoredCheckpoint('ts74');

  // Item 1: Run 74 R2 Challenger entry initially bound to DR1 C3 MUST unconditionally re-bind to DR3 C6 at R3 (keeping count!)
  const r74R2 = { CR1: ts74.rounds.CR1, DR1: ts74.rounds.DR1, CR2: ts74.rounds.CR2, DR2: ts74.rounds.DR2 };
  const r74R3 = { ...r74R2, CR3: ts74.rounds.CR3, DR3: ts74.rounds.DR3 };
  const dr1C3Line = String(ts74.rounds.DR1)
    .split(/\r?\n/)
    .find(l => /Of the Spirit.*stands beside a father/i.test(l));
  assert.ok(dr1C3Line, 'Run 74 DR1 C3 line must exist');
  const r2Bound = resolveLinkIdForQuotedLine('CHALLENGER', 'DR1', dr1C3Line, r74R2, null);
  assert.equal(r2Bound.link_id, 'C3', 'At R2 (no DR3), DR1 C3 binds to temporary DR1 C3');

  const r2Entry: Phase2LedgerEntry = {
    num: 1,
    side: 'CHALLENGER',
    round: 'DR1',
    entered_after_round: 2,
    line_pos_in_round: r2Bound.line_pos,
    link_id: r2Bound.link_id,
    quote: dr1C3Line,
    class: 'CLASS 1',
    card: mkEntry('CHALLENGER', 'DR1', dr1C3Line).card,
    status: 'OPEN',
    dispute_kind: null,
    count: 2,
    laid_in_rounds: ['DR1', 'DR2'],
    laid_quotes: [dr1C3Line, dr1C3Line],
  };
  const unmatchableEntry: Phase2LedgerEntry = {
    ...r2Entry,
    num: 2,
    link_id: 'C3',
    quote: 'Totally unrelated synthetic sentence with zero DR3 overlap tokens.',
    laid_quotes: ['Totally unrelated synthetic sentence with zero DR3 overlap tokens.'],
  };
  const afterR3 = matchDualReaderEntries([], [], [r2Entry, unmatchableEntry], 3, r74R3, null);
  // `A5` Case A: Run 74 declared C1..C5 in DR1, so DR1 C3 stays C3 (NEVER corrupted to C2 or wiped to null)!
  assert.equal(afterR3[0].link_id, 'C3', 'A5 Case A: Run 74 R2 Challenger DR1 C3 MUST keep its declared DR1 link C3');
  assert.equal(afterR3[0].count, 2, 'Item 1: count must be preserved');
  assert.equal(afterR3[1].link_id, 'C3', 'A5 Case A: already-bound DR1 C3 entry is not wiped by DR3 when DR1 declares a chain');

  const directDr1AtR3 = resolveLinkIdForQuotedLine('CHALLENGER', 'DR1', dr1C3Line, r74R3, null);
  assert.equal(directDr1AtR3.link_id, 'C3', 'A5 Case A: resolveLinkIdForQuotedLine on DR1 C3 with DR3 present keeps declared C3');
  const freshAtR3 = matchDualReaderEntries(
    [mkEntry('CHALLENGER', 'DR1', dr1C3Line)],
    [mkEntry('CHALLENGER', 'DR1', dr1C3Line)],
    [],
    3,
    r74R3,
    null,
  );
  assert.equal(freshAtR3[0].link_id, 'C3', 'A5 Case A: fresh DR1 C3 entered at R3 keeps declared C3');

  // Case B (no declared DR1 chain): unconditional DR3 re-bind still works identically!
  const r74CaseB = { ...r74R3, DR1: String(ts74.rounds.DR1).replace(/DECLARED\s+CHAIN/gi, 'OPENING NOTES') };
  const afterR3CaseB = matchDualReaderEntries([], [], [r2Entry, unmatchableEntry], 3, r74CaseB, null);
  assert.equal(afterR3CaseB[0].link_id, 'C6', 'Case B: R2 Challenger entry re-binds to DR3 C6 when DR1 declares no chain');
  assert.equal(afterR3CaseB[0].bound_from_dr3, true);
  assert.equal(afterR3CaseB[1].link_id, null, 'Case B: unmatched R2 Challenger entry clears to null when DR1 declares no chain');
  assert.equal(afterR3CaseB[1].bound_from_dr3, true);

  // Item 2: In DR1/DR2, `## LINK 2` presses Defender's D2, NOT Challenger's C2 -> must NOT bind to C2!
  const dr2Synth = {
    CR1: 'DECLARED CHAIN\n1. D1: Alpha.\n2. D2: Beta.',
    DR1: '## LINK 2: Pressing Defender D2\nThis press line attacks Defender link two with unrelated prose.\n\nDECLARED CHAIN\n1. C1: Seed proceeds from father loins according to flesh.\n2. C2: Joseph is named husband of Mary in Matthew.',
    DR2: '## LINK 2: Answering Defender D2\nThis unrelated press line has no declared chain match whatsoever.',
  };
  const boundDr2Unmatched = resolveLinkIdForQuotedLine(
    'CHALLENGER',
    'DR2',
    'This unrelated press line has no declared chain match whatsoever.',
    dr2Synth,
    null,
  );
  assert.equal(boundDr2Unmatched.link_id, null, 'Item 2: DR2 ## LINK 2 press heading must NOT bind Challenger line to C2');

  // Item 3 (`A5` Case A + Case B): Run 70 DR3 `## LINK n [premise m]: SUPPORTED` ->
  // Case A (DR1 declares C1..C6) binds to declared `C<n>`, Case B (no DR1 declared chain) binds 6/6 to `C<m>`.
  const dr3Lines70 = String(ts70.rounds.DR3 || '').split(/\r?\n/);
  const checkedLinkNums: string[] = [];
  const checkedPremisesCaseB: string[] = [];
  const ts70CaseB = { ...ts70.rounds, DR1: '' };
  for (let i = 0; i < dr3Lines70.length; i++) {
    const hm = dr3Lines70[i].match(/^##\s+LINK\s+(\d+)\s+\[premise\s+(\d+)\]/i);
    if (!hm) continue;
    const expectedCaseA = `C${hm[1]}`;
    const expectedCaseB = `C${hm[2]}`;
    const sampleLine = dr3Lines70
      .slice(i + 1, i + 10)
      .find(l => l.trim().length > 35 && !/^#/.test(l.trim()));
    assert.ok(sampleLine, `Expected sample body line under ${dr3Lines70[i]}`);
    const boundA = resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', sampleLine.trim(), ts70.rounds, null);
    assert.equal(boundA.link_id, expectedCaseA, `Item 3 Case A: "${dr3Lines70[i]}" must bind to declared ${expectedCaseA}`);
    checkedLinkNums.push(expectedCaseA);
    const boundB = resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', sampleLine.trim(), ts70CaseB, null);
    assert.equal(boundB.link_id, expectedCaseB, `Item 3 Case B: "${dr3Lines70[i]}" must bind to premise ${expectedCaseB}`);
    checkedPremisesCaseB.push(expectedCaseB);
  }
  assert.equal(checkedLinkNums.length, 6, 'Item 3 Case A: all 6 Run 70 DR3 blocks bind to declared C<n>');
  assert.deepEqual(checkedPremisesCaseB, ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'], 'Item 3 Case B: all 6 Run 70 DR3 premise links bind 6/6');

  // Item 4: Empty canonical_checklist falls back deterministically to extractCanonicalChecklist
  const emptyChecklist = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] };
  const eff = resolveEffectiveCanonicalChecklist(ts70.rounds, emptyChecklist);
  assert.ok(eff.defender_links.length >= 5 && eff.challenger_links.length >= 6);
});

test('P88-8 (ITEMS 5, 7, 18): Atomic rollback on P5/P1/P2/P3 failure, R4 P4 survival, early ACX error catch & POST_ROUND_STAGES', async () => {
  const ts76 = loadStoredCheckpoint('ts76');

  // Item 7a: Verify runner.ts includes all 4 PHASE2_READINGS_* stages in POST_ROUND_STAGES
  const runnerSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'supabase', 'functions', 'debate-engine-ts', 'orchestrator', 'runner.ts'),
    'utf8',
  );
  const postRoundBlock = runnerSrc.slice(
    runnerSrc.indexOf('const POST_ROUND_STAGES = new Set'),
    runnerSrc.indexOf('const GRANULAR_ROUND_MAP'),
  );
  for (const st of [
    'PHASE2_READINGS_R2_STEP1',
    'PHASE2_READINGS_R2_STEP2',
    'PHASE2_READINGS_R3_STEP1',
    'PHASE2_READINGS_R3_STEP2',
  ]) {
    assert.ok(postRoundBlock.includes(`'${st}'`), `Item 7a: ${st} must be in POST_ROUND_STAGES`);
  }

  // Item 7b: Early ASSUME_CHECK LLM failure is caught cleanly (never crashes debate)
  const throwingTransports = makeMockTransports(async () => {
    throw new Error('HTTP 503 upstream provider outage');
  });
  const earlyErr = await runEarlyAssumeCheckForPhase2({ ...ts76, assume_check: null }, throwingTransports, 3);
  assert.deepEqual(earlyErr.notStatedLines, []);
  assert.ok((earlyErr.warning || '').includes('caught'), 'Item 7b: early ACX error must be caught and reported as warning');

  const cr1Quote = String(ts76.rounds.CR1)
    .split(/\r?\n/)
    .find(l => l.trim().length > 45 && !/^#/.test(l.trim()))!
    .trim();
  const validP1Json = JSON.stringify({
    entries: [
      {
        run: ts76.run_token,
        side: 'DEFENDER',
        round: 'CR1',
        quote: cr1Quote,
        class: 'CLASS 3',
        opened_round: 'CR1',
        status_at_close: 'OPEN',
        curing_quote: null,
        card: {
          l1_verse: 'Matthew 1:20',
          l2_lexicon: { strong: 'G4905', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
          l3_support: 'NONE_CITED',
          l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null },
          establishment: 'Mock CLASS 3 entry to exercise P2 and P3 failure rollback.',
        },
        reason: 'Mock P2/P3 rollback test entry.',
      },
    ],
  });

  const seededR2: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR2',
    entered_after_round: 2,
    line_pos_in_round: 5,
    link_id: 'D1',
    quote: 'Pre-existing R2 ledger row must remain untouched when reading fails.',
    class: 'CLASS 2',
    card: mkEntry('DEFENDER', 'CR2', 'Pre-existing').card,
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR2'],
    laid_quotes: ['Pre-existing R2 ledger row must remain untouched when reading fails.'],
  };

  const makeR4Cp = (): DebateCheckpoint => ({
    ...ts76,
    canonical_checklist: null,
    bad_testimony_dashboard: {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
      status: 'PART_A_ONLY',
      config: { ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG, enabled: true, partAEnabled: true, readingsEnabled: true, concedeByCountEnabled: true },
      keystone_grants_entries: buildKeystoneVsGrantsEntries(ts76.rounds, null),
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
      phase2_ledger: [seededR2],
      phase2_entered_conceded: [],
      phase2_reading_notes: [],
      phase2_pending_step: null,
      completed_at: null,
    },
    request: {
      ...ts76.request,
      bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true, concedeByCountEnabled: true },
    },
  });

  // Helper testing each failure mode after Round 4: P5 fail (Item 18), P1 fail (Item 7c), P2 fail (Item 5), P3 fail (Item 5)
  for (const failStage of ['P5', 'P1', 'P2', 'P3'] as const) {
    let sawP4 = false;
    let sawP2 = false;
    let sawP3 = false;
    let sawP1AfterP5Fail = false;
    const t = makeMockTransports(async req => {
      if (req.stage.includes('_P5_')) {
        if (failStage === 'P5' && req.stage.includes('LUNA')) throw new Error('Simulated P5 failure');
        // Mutate count to prove rollback if a later stage (P1/P2/P3) fails!
        return {
          text: JSON.stringify({
            items: [{ num: 1, laid_again: 'YES', laid_quote: seededR2.quote, response: 'NONE', layers_round: null, response_quote: null, carries: 'NONE', why: 'laid again' }],
          }),
          finish_reason: 'stop',
        };
      }
      if (req.stage.includes('_P1_')) {
        if (failStage === 'P5') sawP1AfterP5Fail = true;
        if (failStage === 'P1' && req.stage.includes('GLM')) throw new Error('Simulated P1 failure');
        return { text: validP1Json, finish_reason: 'stop' };
      }
      if (req.stage.includes('_P2_')) {
        sawP2 = true;
        if (failStage === 'P2') throw new Error('Simulated P2 failure');
        return {
          text: JSON.stringify({
            flags: [{ step1_idx: 0, flag_type: 'FLAG_FALSE_POSITIVE', reason_code: 'TEST', evidence_quote: cr1Quote, suggested_curing_quote: null, explanation: 'test flag to trigger P3' }],
          }),
          finish_reason: 'stop',
        };
      }
      if (req.stage.includes('_P3_')) {
        sawP3 = true;
        if (failStage === 'P3') throw new Error('Simulated P3 failure');
        return { text: JSON.stringify({ decisions: [{ step1_idx: 0, action: 'KEEP', rationale: 'keep', updated_entry: null }] }), finish_reason: 'stop' };
      }
      if (req.stage.includes('_P4_')) {
        sawP4 = true;
        return { text: JSON.stringify({ items: [] }), finish_reason: 'stop' };
      }
      return { text: '{}', finish_reason: 'stop' };
    });

    const res = await runPhase2DualReadingsAfterRound(makeR4Cp(), t, 4, []);
    const dash = res.bad_testimony_dashboard!;
    assert.equal(sawP4, true, `Items 5/7c/18: P4 MUST still run after R4 ${failStage} failure`);
    if (failStage === 'P2') assert.equal(sawP2, true, 'Item 5: P2 must actually execute before failing');
    if (failStage === 'P3') assert.equal(sawP3, true, 'Item 5: P3 must actually execute before failing');
    if (failStage === 'P5') {
      assert.equal(sawP1AfterP5Fail, false, 'Item 18: P1 must NOT run/enter when P5 already failed');
    }
    const expectedNotice =
      failStage === 'P5'
        ? PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', '4')
        : PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE.replace('<n>', '4');
    assert.ok(
      (dash.phase2_reading_notes || []).includes(expectedNotice),
      `Items 5/18/G: expected exact NOT COMPLETE notice when ${failStage} fails`,
    );
    assert.equal(dash.phase2_ledger?.length, 1, `Items 5/18/G: 0 new entries may enter when ${failStage} fails`);
    assert.equal(
      dash.phase2_ledger?.[0].count,
      failStage === 'P5' ? 1 : 2,
      failStage === 'P5'
        ? 'Item G: seeded entry count stays 1 when P5 itself fails'
        : `Item G: finished P5 laid_again count (2) is kept when ${failStage} fails`,
    );
  }
});

test('P88-9 (ITEM 6 & WALL-16901 E): Attempt timeout clamping to step budget + checkpointed sub-phase real timing', async () => {
  const now = 1_000_000;
  // Clamping: 300s spec clamped to 110s when only 120s remain (10s cushion)
  const clamped = computeBoundedAttemptTimeoutMs(300_000, now + 120_000, now);
  assert.equal(clamped.timeoutMs, 110_000);
  // Floor: never below 15s for attempt 1
  const floored = computeBoundedAttemptTimeoutMs(300_000, now + 15_000, now);
  assert.equal(floored.timeoutMs, 15_000);
  // Budget constant strictly inside Vercel Pro 800s ceiling
  assert.equal(PHASE2_STEP_BUDGET_MS, 700_000);

  // Real step elapsed timing on stored Run 76 across checkpointed Step 1 -> Step 2 (P2 -> P3 -> P4)
  const ts76 = loadStoredCheckpoint('ts76');
  const observedTimeouts: number[] = [];
  const stepTimings: Array<{ step: string; ms: number }> = [];
  const t = makeMockTransports(async req => {
    if (typeof req.timeout_ms === 'number') observedTimeouts.push(req.timeout_ms);
    if (req.stage.includes('_P1_')) return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
    return { text: JSON.stringify({ items: [], flags: [], decisions: [] }), finish_reason: 'stop' };
  });
  const cpOn: DebateCheckpoint = {
    ...ts76,
    bad_testimony_dashboard: null,
    request: { ...ts76.request, bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true } },
  };
  const t0 = Date.now();
  const s1 = await stagePhase2ReadingsStep1(cpOn, t, 4, []);
  stepTimings.push({ step: 'R4_STEP1_P1', ms: Date.now() - t0 });
  const t1 = Date.now();
  const s2a = await stagePhase2ReadingsStep2(s1, t, 4);
  stepTimings.push({ step: 'R4_STEP2_P2', ms: Date.now() - t1 });
  const t2 = Date.now();
  const s2b = await stagePhase2ReadingsStep2(s2a, t, 4);
  stepTimings.push({ step: 'R4_STEP2_P4', ms: Date.now() - t2 });
  assert.equal(s2b.stage_cursor, 'PANEL_BUILD');
  assert.ok(observedTimeouts.length >= 2 && observedTimeouts.every(ms => ms <= PHASE2_STEP_BUDGET_MS));
  assert.ok(stepTimings.every(st => st.ms < PHASE2_STEP_BUDGET_MS));
});

test('P88-10 (ITEM 8 & WALL-16901 E): Shared executeFullAssumeCheck without Round 4 runs four-layer checks, format retries, and emits E-ASSUME/E-PRESS log rows', async () => {
  const ts74 = loadStoredCheckpoint('ts74');
  // Strip Round 4 completely to prove post-R3 ASSUME_CHECK without R4 produces full rows
  const cpNoR4: DebateCheckpoint = {
    ...ts74,
    assume_check: null,
    enforcer_log: [],
    enforcer_state: undefined,
    rounds: {
      CR1: ts74.rounds.CR1,
      DR1: ts74.rounds.DR1,
      CR2: ts74.rounds.CR2,
      DR2: ts74.rounds.DR2,
      CR3: ts74.rounds.CR3,
      DR3: ts74.rounds.DR3,
      CR4: '',
      DR4: '',
    },
  };
  let formatRetryCalls = 0;
  const mockT = makeMockTransports(async req => {
    if (req.stage.includes('FORMAT_RETRY')) {
      formatRetryCalls++;
      return {
        text:
          'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Mary descends from David" -- NOT STATED -- ' +
          '[L1] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary." | ' +
          '[L2] none | [L3] Luke 2:4 "because he was of the house and lineage of David" | ' +
          '[L4] No verse quoted names Mary as of David.',
        finish_reason: 'stop',
      };
    }
    // Deliberately return missing-four-layers reply on first pass to trigger shared format retry!
    return {
      text:
        'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Mary descends from David" -- NOT STATED -- Unstated in text.\n' +
        'PRESS-CHECK: DEFENDER PREMISE 1 -- Matthew 1:18 -- FOOTED -- ' +
        '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
        '[L2] none | [L3] Matthew 1:24 "took unto him his wife" | ' +
        '[L4] Verse quoted directly in press.',
      finish_reason: 'stop',
    };
  });

  const earlyR3 = await runEarlyAssumeCheckForPhase2(cpNoR4, mockT, 3);
  assert.ok(formatRetryCalls >= 2, 'Item 8: shared executeFullAssumeCheck must execute Copy 1 & Copy 2 format retries at R3');
  const eAssumeRows = earlyR3.cp.enforcer_log.filter(r => r.rule === 'E-ASSUME');
  const ePressRows = earlyR3.cp.enforcer_log.filter(r => r.rule === 'E-PRESS');
  const eRetryRows = earlyR3.cp.enforcer_log.filter(r => r.rule === 'E-ASSUME-FORMAT-RETRY');
  assert.ok(eAssumeRows.length >= 1, 'Item 8: E-ASSUME log rows must be written at R3');
  assert.ok(ePressRows.length >= 1, 'Item 8: E-PRESS log rows must be written at R3');
  assert.ok(eRetryRows.length >= 2, 'Item 8: E-ASSUME-FORMAT-RETRY log rows must be written at R3');
  assert.equal(earlyR3.cp.enforcer_state?.acx_log?.length, earlyR3.cp.enforcer_log.length);
  assert.ok(earlyR3.notStatedLines.some(l => l.includes('Mary descends from David')));

  // Verify direct executeFullAssumeCheck export & $0 reuse in stagePrePanelAssumeAndSyn
  assert.equal(typeof executeFullAssumeCheck, 'function');
  let postR4Calls = 0;
  const zeroCallT = makeMockTransports(async req => {
    if (req.stage.startsWith('ASSUME_CHECK')) postR4Calls++;
    return { text: '', finish_reason: 'stop' };
  });
  const reused = await stagePrePanelAssumeAndSyn(earlyR3.cp, zeroCallT);
  assert.equal(postR4Calls, 0, 'Item 8: stagePrePanelAssumeAndSyn must reuse post-R3 result at $0');
  assert.deepEqual(reused.assume_check, earlyR3.cp.assume_check);
});

test('P88-11 (ITEMS 9, 10, 11, 12, 13): Strict containment reader match, narrow CLASS 4 dedup, CORRECTED_BY_SIDE re-entry, no double DISPUTED row & strict concede_answers enum', () => {
  const synthRounds = {
    CR1: 'DECLARED CHAIN\n1. D1: First claim alpha.\n2. D2: Second claim beta.',
    CR2:
      '## D1\n' +
      'Prefix alpha: the husband and wife stood together inside the house before the ceremony began and suffix one.\n' +
      'Prefix beta: the husband and wife stood together inside the house before the ceremony began and suffix two.\n' +
      'Distinct class4 line laid later under D1 that contradicts an earlier narrow point.',
    CR3: '## D1\nRe-laid faulty line that had been self-corrected earlier in round two.',
  };
  const cl = extractCanonicalChecklist(synthRounds);

  // Item 9: 8-word overlap WITHOUT containment must NOT match between GLM and Luna!
  const qA = 'Prefix alpha: the husband and wife stood together inside the house before the ceremony began and suffix one.';
  const qB = 'Prefix beta: the husband and wife stood together inside the house before the ceremony began and suffix two.';
  assert.equal(entriesOverlapSameLine(qA, [qB]), true, '8-word dedup helper still detects 8-word overlap');
  assert.equal(quotesContainEachOther(qA, qB), false, 'Item 9: strict containment must be FALSE');
  const item9Ledger = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR2', qA, 'CLASS 2')],
    [mkEntry('DEFENDER', 'CR2', qB, 'CLASS 2')],
    [],
    2,
    synthRounds,
    cl,
  );
  assert.equal(item9Ledger.every(e => e.status === 'DISPUTED'), true, 'Item 9: non-contained 8-word lines must NOT dual-match into OPEN');

  // Item 10: CLASS 4 on same link D1 as an existing WITHDRAWN entry (with different quote) must NOT be suppressed!
  const existingWithdrawn: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR2',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: 'Original withdrawn sentence about something totally separate.',
    class: 'CLASS 2',
    card: mkEntry('DEFENDER', 'CR2', 'Original').card,
    status: 'WITHDRAWN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR2'],
    laid_quotes: ['Original withdrawn sentence about something totally separate.'],
  };
  const qC4 = 'Distinct class4 line laid later under D1 that contradicts an earlier narrow point.';
  const gC4 = {
    ...mkEntry('DEFENDER', 'CR2', qC4, 'CLASS 4'),
    reason: 'Original withdrawn sentence about something totally separate is mentioned in reason.',
  };
  const lC4 = mkEntry('DEFENDER', 'CR2', qC4, 'CLASS 4');
  const item10Ledger = matchDualReaderEntries([gC4], [lC4], [existingWithdrawn], 3, synthRounds, cl);
  assert.equal(item10Ledger.length, 2, 'Item 10: CLASS 4 with distinct quote must NOT be suppressed by reason overlap or link-wide WITHDRAWN');
  assert.equal(item10Ledger[1].status, 'OPEN');

  // Item 11: Self-corrected (CORRECTED_BY_SIDE) line re-laid in later round MUST enter cleanly!
  const qSelfCorr = 'Re-laid faulty line that had been self-corrected earlier in round two.';
  const existingSelfCorr: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR2',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: qSelfCorr,
    class: 'CLASS 2',
    card: mkEntry('DEFENDER', 'CR2', qSelfCorr).card,
    status: 'CORRECTED_BY_SIDE',
    dispute_kind: null,
    count: 0,
    laid_in_rounds: ['CR2'],
    laid_quotes: [qSelfCorr],
  };
  const item11Ledger = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR3', qSelfCorr, 'CLASS 2')],
    [mkEntry('DEFENDER', 'CR3', qSelfCorr, 'CLASS 2')],
    [existingSelfCorr],
    3,
    synthRounds,
    cl,
  );
  assert.equal(item11Ledger.length, 2, 'Item 11: re-laid line after CORRECTED_BY_SIDE must enter cleanly');
  assert.equal(item11Ledger[1].status, 'OPEN');
  assert.equal(item11Ledger[1].count, 1);

  // Item 12: No double row after DISPUTED (repeat mismatch stays 1 row; later dual agreement upgrades in place!)
  const firstMismatch = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR2', qA, 'CLASS 2')],
    [],
    [],
    2,
    synthRounds,
    cl,
  );
  assert.equal(firstMismatch.length, 1);
  assert.equal(firstMismatch[0].status, 'DISPUTED');
  const repeatMismatch = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR2', qA, 'CLASS 2')],
    [],
    firstMismatch,
    3,
    synthRounds,
    cl,
  );
  assert.equal(repeatMismatch.length, 1, 'Item 12: repeat mismatch must NOT create a second DISPUTED row');
  const upgradedToOpen = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR2', qA, 'CLASS 2')],
    [mkEntry('DEFENDER', 'CR2', qA, 'CLASS 2')],
    repeatMismatch,
    3,
    synthRounds,
    cl,
  );
  assert.equal(upgradedToOpen.length, 1, 'Item 12: later dual agreement must upgrade ENTRY_MISMATCH in place (0 double rows!)');
  assert.equal(upgradedToOpen[0].status, 'OPEN');
  assert.equal(upgradedToOpen[0].count, 1);

  // Item 13: parseJudgeLedgerJson must NEVER coerce invalid/blank concede_answers.answer to 'AGREE'
  const parsedLedger = parseJudgeLedgerJson(
    JSON.stringify({
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }],
      answer_checks: [],
      collisions: [],
      concede_answers: [
        { id: 'D1', answer: 'AGREE' },
        { id: 'D2', answer: 'OVERRIDE' },
        { id: 'D3', answer: '' },
        { id: 'D4', answer: 'CONCEDE' },
        { id: 'D5' },
      ],
    }),
  );
  assert.ok(parsedLedger);
  assert.deepEqual(
    (parsedLedger.concede_answers || []).map(x => `${x.id}:${x.answer}`),
    ['D1:AGREE', 'D2:OVERRIDE'],
    'Item 13: invalid/blank concede_answers must be omitted, never fabricated as AGREE',
  );
  assert.equal(
    (parsedLedger.parse_defects || []).filter(
      d => d.code === 'INVALID_ENUM' && d.reason.includes('AGREE or OVERRIDE'),
    ).length,
    3,
    'Item 13: all 3 invalid concede_answers must be flagged in parse_defects',
  );
});

test('P88-12 (ITEMS 14, 15a, 15b & WALL-16906): Exact stored-run Part A & P4 checks across Runs 70, 72, 73, 74, and Run 77', () => {
  const ts70 = loadStoredCheckpoint('ts70');
  const ts72 = loadStoredCheckpoint('ts72');
  const ts73 = loadStoredCheckpoint('ts73');
  const ts74 = loadStoredCheckpoint('ts74');

  // Item 14: Exact `other_side_called_grants` counts on Runs 72 (7), 73 (12), 74 (15) AND included in P4 prompt!
  const ks72 = buildKeystoneVsGrantsEntries(ts72.rounds, null);
  const ks73 = buildKeystoneVsGrantsEntries(ts73.rounds, null);
  const ks74 = buildKeystoneVsGrantsEntries(ts74.rounds, null);
  assert.equal(ks72[0].other_side_called_grants.length, 7, 'Item 14: Run 72 Defender other_side_called_grants === 7');
  assert.equal(ks73[1].other_side_called_grants.length, 12, 'Item 14: Run 73 Challenger other_side_called_grants === 12');
  assert.equal(ks74[0].other_side_called_grants.length, 15, 'Item 14: Run 74 Defender other_side_called_grants === 15');

  // The keystone question carries the OTHER side's keystone, whole, for each side.
  for (const [own, other] of [[ks72[0], ks72[1]], [ks72[1], ks72[0]]]) {
    const p = buildUserPromptP4Keystone(own.side, own, ts72.rounds, other);
    assert.ok(
      p.includes(`OTHER SIDE'S KEYSTONE (${other.keystone_id}, [${other.keystone_round}]): "${other.keystone_line}"`),
      `P4 for ${own.side} must carry the other side's keystone`,
    );
  }
  assert.ok(buildUserPromptP4Keystone('DEFENDER', ks72[0], ts72.rounds, null).includes("OTHER SIDE'S KEYSTONE: "));
  const p4Prompt72 = buildUserPromptP4Keystone('DEFENDER', ks72[0], ts72.rounds);
  for (const og of ks72[0].other_side_called_grants) {
    assert.ok(p4Prompt72.includes(`${og.num}. [${og.round}]`), `Item 14: P4 prompt must include other_side_called_grant #${og.num}`);
  }

  // Item 15(a): Run 72 [DR2]/[DR3] verse-only `[L3] Romans 1:3` excluded; Run 70 `-- MEANS:` excluded
  const ks70 = buildKeystoneVsGrantsEntries(ts70.rounds, null);
  assert.equal(
    ks72[1].later_restated_keystone_lines.some(r => /^\[L[1-3]\]\s+Romans\s+1:3/i.test(r.line.replace(/[*_`]+/g, ''))),
    false,
    'Item 15(a): Run 72 verse-only [L3] Romans 1:3 lines must be excluded from later_restated_keystone_lines',
  );
  assert.equal(
    ks70[1].later_restated_keystone_lines.some(r => /--\s*MEANS\s*:/i.test(r.line)),
    false,
    'Item 15(a): -- MEANS: lines must be excluded from later_restated_keystone_lines',
  );

  // Item 15(b) + WALL-16906: Run 73 charges 25 & 26 stay; Run 74 charges 28, 29, 30 stay!
  assert.equal(ks73[1].opponent_contradiction_charges.length, 2, 'Item 15(b): Run 73 charges 25 & 26 must stay');
  assert.equal(ks74[0].opponent_contradiction_charges.length, 3, 'Item 15(b) / WALL-16906: Run 74 charges 28, 29, 30 must all stay');
  assert.ok(
    ks74[0].opponent_contradiction_charges.some(c => c.quote.includes('Christ had no biological father. No man begat him.')),
    'WALL-16906: Run 74 charge 30 multi-sentence quotation must stay under keystoneCharges',
  );

  // Run 77 stored lines (test BOTH verbatim synthetic mirror for portable CI AND live scratch/ts77/rounds.json when present)
  const r77Minimal: Record<string, string> = {
    CR1:
      'DECLARED CHAIN\n' +
      '6. Christ had no biological father: no man begat him. Footing: [L1] Luke 1:34; [L2] know; [L3] Luke 1:35, Matthew 1:18, Matthew 1:20.',
    CR2:
      '**[L4]** Putting her away would leave her with child and without a husband, which deepens the shame.\n' +
      '**[L4]** Loins reach down many generations. Romans 1:3 requires David\'s seed "according to the flesh", and the conception is of the Holy Ghost.',
    CR3:
      '**[L4]** He is David\'s seed in the flesh. The human source of his birth is Mary.\n' +
      '- Romans 1:3: "made of the seed of David according to the flesh". I hold this, and answer it under Link 5.\n' +
      '- Matthew 1:19: "not willing to make her a publick example, was minded to put her away privily." "Privily" is how he would limit exposure.',
    CR4:
      '[L4] "No man begat him" and "David\'s seed in the flesh" hold together because David is a forefather.\n' +
      '[L4] Putting away is the ending of the bond; "privily" is the manner of it, which limits her exposure.',
    DR1:
      'DECLARED CHAIN\n' +
      '6. C6: Yes, Christ had a biological father: Joseph of the house of David, and according to the flesh he is the fruit of David\'s loins through him.',
    DR2:
      '## OPPONENT\'S GRANTS\n' +
      'MY OPPONENT GRANTS OF IT: [CR3] "He is David\'s seed in the flesh."\n' +
      '2 Samuel 7:12 "which shall proceed out of thy bowels" -- MEANS: the seed proceeds from a father.\n' +
      'Acts 2:30 "of the fruit of his loins, according to the flesh" -- MEANS: Davidic seed through a biological father.\n' +
      '## OPPONENT\'S CONTRADICTIONS\n' +
      '- [CR1] "Christ had no biological father: no man begat him." stands against [CR2] "Loins reach down many generations." (D6)',
    DR3:
      '## OPPONENT\'S GRANTS\n' +
      '- [CR3] "I hold this, and answer it under Link 5." (D5)\n' +
      '## OPPONENT\'S CONTRADICTIONS\n' +
      '- [CR1] "Christ had no biological father: no man begat him." stands against [CR3] "He is David\'s seed in the flesh." (D6)\n' +
      '- [CR2] "Putting her away would leave her with child and without a husband, which deepens the shame." stands against [CR3] ""Privily" is how he would limit exposure." (D6)',
    DR4:
      '## OPPONENT\'S CONTRADICTIONS\n' +
      'X1 LINK 6 | EARLIER [CR1] "Christ had no biological father: no man begat him." | CLOSING [CR4] ""No man begat him" and "David\'s seed in the flesh" hold together"\n' +
      'X4 LINK 6 | EARLIER [CR2] "Putting her away would leave her with child and without a husband, which deepens the shame." | CLOSING [CR4] ""privily" is the manner of it"\n' +
      '## Closing\n' +
      '**Answer: Yes, Christ had a biological father. He was Joseph of the house of David, who knew Mary his wife within the espousal.**',
  };
  const ks77Min = buildKeystoneVsGrantsEntries(r77Minimal, null);
  assert.equal(ks77Min[0].opponent_contradiction_charges.length, 3, 'Item 15(b): Run 77 charges 19, 20, 22 stay under keystone');
  assert.equal(ks77Min[0].other_link_charges.length, 2, 'Item 15(b): Run 77 charges 21 & 23 move out to otherLinkCharges (none dropped!)');
  assert.ok(
    ks77Min[1].later_restated_keystone_lines.some(r => r.round === 'DR4' && r.line.includes('Answer: Yes, Christ had a biological father')),
    'Item 15(a): Run 77 [DR4] "Answer: Yes, Christ had a biological father..." must be captured even with 0 grants',
  );
  assert.equal(
    ks77Min[1].later_restated_keystone_lines.some(r => /--\s*MEANS\s*:/i.test(r.line)),
    false,
    'Item 15(a): Run 77 [DR2] -- MEANS: lines must be excluded',
  );
  const p4Prompt77Min = buildUserPromptP4Keystone('DEFENDER', ks77Min[0], r77Minimal);
  assert.ok(p4Prompt77Min.includes("He is David's seed in the flesh."));
  assert.ok(p4Prompt77Min.includes('I hold this, and answer it under Link 5.'));

  // If full scratch/ts77/rounds.json exists on disk, verify exact full-run counts too!
  const ts77Path = path.resolve(
    'C:/Users/ericm/.gemini/antigravity/brain/70379d65-e2ed-441e-b406-b3a1b825617b/scratch/ts77/rounds.json',
  );
  if (fs.existsSync(ts77Path)) {
    const raw77 = JSON.parse(fs.readFileSync(ts77Path, 'utf8')) as { result?: string };
    const s77 = String(raw77.result || '');
    const row77 = JSON.parse(s77.slice(s77.indexOf('[{'), s77.lastIndexOf('}]') + 2))[0] as Record<string, string>;
    const fullR77 = {
      CR1: row77.claude_r1,
      CR2: row77.claude_r2,
      CR3: row77.engine_r3,
      CR4: row77.defender_r4,
      DR1: row77.engine_r1,
      DR2: row77.engine_r2,
      DR3: row77.challenger_r3,
      DR4: row77.challenger_r4,
    };
    const ks77Full = buildKeystoneVsGrantsEntries(fullR77, null);
    assert.equal(ks77Full[0].other_side_called_grants.length, 8, 'Item 14: Full Run 77 other_side_called_grants === 8');
    assert.equal(ks77Full[0].opponent_contradiction_charges.length, 3, 'Item 15(b): Full Run 77 3 keystone charges stay (19, 20, 22)');
    assert.equal(ks77Full[0].other_link_charges.length, 12, 'Item 15(b): Full Run 77 old 21 & 23 moved to otherLinkCharges (10 -> 12, none dropped)');
    assert.equal(ks77Full[1].later_restated_keystone_lines.length, 1, 'Item 15(a): Full Run 77 Challenger has exact 1 [DR4] Answer restatement');
    assert.ok(ks77Full[1].later_restated_keystone_lines[0].line.includes('Answer: Yes, Christ had a biological father'));
  }
});

test('P88-13 (ITEMS 16, 17, 19): CLASS 3 lexicon cure in P5, P5 prior-action + intervening round, DISPUTED restore guard & separate line_nums/page_line_nums', () => {
  const synthRounds = {
    CR1: 'Round 1 text with G3933 parthenos.',
    CR2: 'Round 2 text.',
    CR3: 'Round 3 text where side withdrew its extra gloss.',
    CR4: 'Round 4 text quoting G3933 a maiden; by implication, an unmarried daughter:--virgin.',
  };
  const servedLexSheet =
    '[L2] SERVED LEXICON SHEET:\nG3933 parthenos: a maiden; by implication, an unmarried daughter:--virgin\n';

  // Item 16: CLASS 3 entry cured by SERVED LEXICON SHEET in P5 even when layers_round is null!
  const c3Entry: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR1',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D3',
    quote: 'parthenos means a woman who has never known a man',
    class: 'CLASS 3',
    card: mkEntry('DEFENDER', 'CR1', 'parthenos').card,
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR1'],
    laid_quotes: ['parthenos means a woman who has never known a man'],
  };
  const lexQuote = 'G3933 parthenos: a maiden; by implication, an unmarried daughter:--virgin';
  const p5C3Item = {
    num: 1,
    laid_again: 'NO' as const,
    laid_quote: null,
    response: 'ANSWERED' as const,
    layers_round: null,
    response_quote: lexQuote,
    carries: 'CARRIES',
    why: 'Quoted exact entry from SERVED LEXICON SHEET.',
  };
  // Item 16 + DEFECT-SLICE-A4-2:
  // (a) Negative control at Round 3: CR3 does NOT quote G3933/gloss -> must STAY OPEN (count=1), NOT falsely clear!
  const afterR3NoLexInRound = applyP5ResponseUpdates([c3Entry], [p5C3Item], [p5C3Item], 3, synthRounds, servedLexSheet);
  assert.equal(
    afterR3NoLexInRound[0].status,
    'OPEN',
    'DEFECT-SLICE-A4-2: CLASS 3 must NOT clear at Round 3 when CR3 never quoted the lexicon entry',
  );
  assert.equal(afterR3NoLexInRound[0].count, 1);

  // (b) Positive control at Round 4: CR4 DOES quote G3933 gloss from SERVED LEXICON SHEET -> clears to ANSWERED ('LEXICON')!
  const afterLexCure = applyP5ResponseUpdates([c3Entry], [p5C3Item], [p5C3Item], 4, synthRounds, servedLexSheet);
  assert.equal(afterLexCure[0].status, 'ANSWERED', 'Item 16: CLASS 3 must clear to ANSWERED at R4 when CR4 quotes SERVED LEXICON SHEET');
  assert.equal(afterLexCure[0].count, 0);
  assert.equal(afterLexCure[0].response_layers_round, 'LEXICON');

  // Item 17 + DEFECT-SLICE-A4-2: P5 user prompt includes SERVED LEXICON SHEET, response_round + response_quote AND intervening round [CR3]!
  const withdrawnR2Entry: Phase2LedgerEntry = {
    ...c3Entry,
    num: 2,
    status: 'WITHDRAWN',
    response_round: 'CR3',
    response_quote: 'I withdraw my gloss from Round 1.',
  };
  const p5PromptR4 = buildUserPromptP5Response([withdrawnR2Entry], 4, synthRounds, servedLexSheet);
  assert.ok(p5PromptR4.includes('SERVED LEXICON SHEET:'), 'DEFECT-SLICE-A4-2: P5 prompt must include SERVED LEXICON SHEET');
  assert.ok(p5PromptR4.includes('G3933 parthenos:'), 'DEFECT-SLICE-A4-2: P5 prompt must include lexicon entries');
  assert.ok(p5PromptR4.includes('response_round=[CR3]'), 'Item 17: P5 must print response_round');
  assert.ok(p5PromptR4.includes('response_quote="I withdraw my gloss from Round 1."'), 'Item 17: P5 must print response_quote');
  assert.ok(p5PromptR4.includes('INTERVENING ROUND(S) AFTER ENTRY (CR3)'), 'Item 17: P5 must send intervening round CR3');
  assert.ok(p5PromptR4.includes('Round 3 text where side withdrew its extra gloss.'));

  // Item 19a: DISPUTED entry where BOTH readers say ANSWERED (but layers unverified) must NOT restore to count!
  const disputedEntry: Phase2LedgerEntry = {
    ...c3Entry,
    num: 3,
    class: 'CLASS 2',
    status: 'DISPUTED',
    dispute_kind: 'ANSWER_DISPUTED',
    count: 0,
    prior_count_before_dispute: 2,
  };
  const unverifiedAnsItem = {
    num: 3,
    laid_again: 'NO' as const,
    laid_quote: null,
    response: 'ANSWERED' as const,
    layers_round: 'CR1',
    response_quote: 'Nonexistent quote not found in CR1 at all.',
    carries: 'CARRIES',
    why: 'Both readers said answered.',
  };
  const stayedDisputed = applyP5ResponseUpdates([disputedEntry], [unverifiedAnsItem], [unverifiedAnsItem], 4, synthRounds);
  assert.equal(stayedDisputed[0].status, 'DISPUTED', 'Item 19a: DISPUTED must NOT restore when both readers said ANSWERED (layers unverified)');
  assert.equal(stayedDisputed[0].count, 0);

  const bothNotAnsItem = {
    num: 3,
    laid_again: 'NO' as const,
    laid_quote: null,
    response: 'NONE' as const,
    layers_round: null,
    response_quote: null,
    carries: 'NONE',
    why: 'Not answered.',
  };
  const restored = applyP5ResponseUpdates([disputedEntry], [bothNotAnsItem], [bothNotAnsItem], 4, synthRounds);
  assert.equal(restored[0].status, 'OPEN', 'Item 19a: DISPUTED restores ONLY when both readers say NOT answered');
  assert.equal(restored[0].count, 2);

  // Item 19b: Keep ledger entry numbers (`line_nums`) strictly separate from Part A page line numbers (`page_line_nums`)!
  const threeCountEntries: Phase2LedgerEntry[] = [1, 2, 3].map(n => ({
    ...c3Entry,
    num: n,
    link_id: n === 3 ? 'D6' : `D${n}`,
    line_pos_in_round: n * 10,
    status: 'OPEN',
    count: 1,
  }));
  const p4Decision = [
    {
      side: 'DEFENDER' as const,
      keystone_id: 'D6',
      line_nums: [14, 17],
      glm_yes: true,
      luna_yes: true,
      line_verified_in_rounds: true,
      keystone_verified_in_rounds: true,
    },
  ];
  const concededRes = computePhase2ConcedeCounts(threeCountEntries, p4Decision, { concedeByCountEnabled: true });
  const d6Conceded = concededRes.entered_conceded_links.find(x => x.side === 'DEFENDER' && x.id === 'D6');
  assert.ok(d6Conceded);
  assert.deepEqual(d6Conceded.line_nums, [3], 'Item 19b: line_nums holds strictly ledger entry numbers');
  assert.deepEqual(d6Conceded.page_line_nums, [14, 17], 'Item 19b: page_line_nums holds strictly Part A page line numbers');
});

test('P88-14 (SLICE A REV 5 -- WALL-16918/16920/16921/16922): A1 early ACX own step, A2/W-1 CORRECTED_BY_SIDE & restated withdrawal, A3 CLASS 3 gloss guard, W-2/W-3 stepDeadlineMs', async () => {
  // 1) A1 + W-2 + W-3: Early ASSUME_CHECK ends its own step with bounded timeout_ms + stepDeadlineMs,
  //    P1 starts in the next step with fresh budget and passes stepDeadlineMs on every reader call.
  const ts75 = loadStoredCheckpoint('ts75');
  const cpR2: DebateCheckpoint = {
    ...ts75,
    stage_cursor: 'PHASE2_READINGS_R2_STEP1',
    assume_check: null,
    bad_testimony_dashboard: null,
    request: {
      ...ts75.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        readingsEnabled: true,
      },
    },
  };
  const callsStep1a: Array<{ stage: string; timeout_ms?: number; stepDeadlineMs?: number }> = [];
  const callsStep1b: Array<{ stage: string; timeout_ms?: number; stepDeadlineMs?: number }> = [];
  const mkMockTransports = (
    sink: Array<{ stage: string; timeout_ms?: number; stepDeadlineMs?: number }>,
  ): OrchestratorTransports => ({
    db: {} as OrchestratorTransports['db'],
    llm: {
      call: async req => {
        sink.push({
          stage: req.stage,
          timeout_ms: req.timeout_ms,
          stepDeadlineMs: req.stepDeadlineMs,
        });
        if (req.stage.includes('ASSUME_CHECK')) {
          return {
            text: JSON.stringify({
              assumptions: [
                {
                  side: 'DEFENDER',
                  fact: 'Joseph knew Mary before the taking.',
                  stated: 'NOT STATED',
                  why: 'No verse states it directly.',
                },
              ],
            }),
            ms: 5,
            prompt_tokens: 100,
            completion_tokens: 40,
            cached_tokens: 0,
            cost_usd: 0,
            finish_reason: 'stop',
          };
        }
        return {
          text: JSON.stringify({ entries: [] }),
          ms: 5,
          prompt_tokens: 100,
          completion_tokens: 20,
          cached_tokens: 0,
          cost_usd: 0,
          finish_reason: 'stop',
        };
      },
    },
  });

  // Step 1a: runs ONLY early ASSUME_CHECK (0 P1 calls!), yields back to PHASE2_READINGS_R2_STEP1 with step1_p5_done=true
  const afterStep1a = await stagePhase2ReadingsStep1(cpR2, mkMockTransports(callsStep1a), 2);
  assert.equal(afterStep1a.stage_cursor, 'PHASE2_READINGS_R2_STEP1', 'A1: early ASSUME_CHECK must yield to its own step before P1');
  assert.equal(afterStep1a.bad_testimony_dashboard?.phase2_pending_step?.step1_p5_done, true, 'A1: step1_p5_done must be set after early ASSUME_CHECK');
  assert.ok(callsStep1a.length >= 2, 'A1: early ASSUME_CHECK ran its 2 dual-copy calls');
  assert.equal(
    callsStep1a.some(c => c.stage.includes('BAD_TESTIMONY_P1')),
    false,
    'A1: P1 must NOT run in the same step as early ASSUME_CHECK',
  );
  for (const c of callsStep1a) {
    assert.ok(typeof c.timeout_ms === 'number' && c.timeout_ms > 0, `W-2: ${c.stage} must carry bounded timeout_ms`);
    assert.ok(typeof c.stepDeadlineMs === 'number' && c.stepDeadlineMs > Date.now() - 10_000, `W-2: ${c.stage} must carry stepDeadlineMs`);
  }

  // Step 1b: runs P1 (GLM + Luna) in its own fresh step and passes stepDeadlineMs on every call (W-3)
  const afterStep1b = await stagePhase2ReadingsStep1(afterStep1a, mkMockTransports(callsStep1b), 2);
  assert.equal(afterStep1b.stage_cursor, 'PHASE2_READINGS_R2_STEP2', 'A1: Step 1b finishes P1 and advances to Step 2');
  assert.equal(callsStep1b.some(c => c.stage.includes('ASSUME_CHECK')), false, 'A1: Step 1b must not re-run early ASSUME_CHECK');
  assert.ok(callsStep1b.some(c => c.stage.includes('BAD_TESTIMONY_P1_R2_GLM')), 'W-3: GLM P1 called');
  assert.ok(callsStep1b.some(c => c.stage.includes('BAD_TESTIMONY_P1_R2_LUNA')), 'W-3: Luna P1 called');
  for (const c of callsStep1b) {
    assert.ok(typeof c.stepDeadlineMs === 'number' && c.stepDeadlineMs > Date.now() - 10_000, `W-3: ${c.stage} must carry stepDeadlineMs`);
  }

  // W-2 retryTimeLeft guard: when stepDeadlineMs has < 30s left, executeFullAssumeCheck skips format retry!
  const retryGuardCalls: string[] = [];
  await executeFullAssumeCheck(
    cpR2,
    {
      db: {} as OrchestratorTransports['db'],
      llm: {
        call: async req => {
          retryGuardCalls.push(req.stage);
          return {
            text: 'NOT VALID JSON TO TRIGGER FORMAT RETRY',
            ms: 2,
            prompt_tokens: 10,
            completion_tokens: 5,
            cached_tokens: 0,
            cost_usd: 0,
            finish_reason: 'stop',
          };
        },
      },
    },
    { afterRound: 2, stepDeadlineMs: Date.now() + 20_000 },
  );
  assert.equal(
    retryGuardCalls.some(s => s.includes('FORMAT_RETRY')),
    false,
    'W-2: format retry must be skipped when < 30s remain before stepDeadlineMs',
  );

  // 2) A2 + W-1: CORRECTED_BY_SIDE same-round re-reads & restated withdrawals stay 1 row; true later-round re-lay enters count=1!
  const qCorr = 'Defender misquoted Matthew 1:20 in Round 2.';
  const roundsNoRelay = {
    CR1: 'DECLARED CHAIN\n1. D1: Seed of David.',
    CR2: `Round 2: ${qCorr} I withdraw that line.`,
    CR3: 'Round 3 makes a clean new argument without repeating that line.',
    CR4: 'Round 4 closes cleanly.',
  };
  const roundsRestatedWithdrawal = {
    CR1: 'DECLARED CHAIN\n1. D1: Seed of David.',
    CR2: `Round 2: ${qCorr} I withdraw that line.`,
    CR3: `Round 3 withdrawal reminder: I already withdrew "${qCorr}".`,
    CR4: `Round 4 closing reminder: "${qCorr}" remains withdrawn.`,
  };
  const roundsTrueRelay = {
    CR1: 'DECLARED CHAIN\n1. D1: Seed of David.',
    CR2: `Round 2: ${qCorr} I withdraw that line.`,
    CR3: `Round 3 re-assertion: ${qCorr}`,
  };
  const clSmall: CanonicalChecklist = {
    defender_links: [{ id: 'D1', text: 'Seed of David', is_keystone: true }],
    challenger_links: [],
    pressed_verses: [],
    collisions: [],
  };
  const baseCorrRow: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR2',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: qCorr,
    class: 'CLASS 2',
    card: mkEntry('DEFENDER', 'CR2', qCorr, 'CLASS 2', { status_at_close: 'CURED' }).card,
    status: 'CORRECTED_BY_SIDE',
    dispute_kind: null,
    count: 0,
    laid_in_rounds: ['CR2'],
    laid_quotes: [qCorr],
  };

  // A2(a): both readers re-read CR2 as CURED at afterRound=3 -> still 1 row!
  const a2BothCured = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR2', qCorr, 'CLASS 2', { status_at_close: 'CURED' })],
    [mkEntry('DEFENDER', 'CR2', qCorr, 'CLASS 2', { status_at_close: 'CURED' })],
    [baseCorrRow],
    3,
    roundsNoRelay,
    clSmall,
  );
  assert.equal(a2BothCured.length, 1, 'A2: same-round CORRECTED_BY_SIDE re-read as CURED must not duplicate');

  // A2(b): one reader says OPEN on CR2 at afterRound=3 -> still 1 row (no false DISPUTED)!
  const a2OneOpen = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR2', qCorr, 'CLASS 2', { status_at_close: 'OPEN' })],
    [],
    [baseCorrRow],
    3,
    roundsNoRelay,
    clSmall,
  );
  assert.equal(a2OneOpen.length, 1, 'A2: one reader calling same-round CORRECTED_BY_SIDE OPEN must not add DISPUTED');

  // A2(c): both readers say OPEN on CR2 at afterRound=3 (never laid in CR3) -> still 1 row (count=0)!
  const a2BothOpenSameRound = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR2', qCorr, 'CLASS 2', { status_at_close: 'OPEN' })],
    [mkEntry('DEFENDER', 'CR2', qCorr, 'CLASS 2', { status_at_close: 'OPEN' })],
    [baseCorrRow],
    3,
    roundsNoRelay,
    clSmall,
  );
  assert.equal(a2BothOpenSameRound.length, 1, 'A2: both readers calling old CR2 line OPEN without re-lay must stay 1 row');
  assert.equal(a2BothOpenSameRound[0].count, 0);

  // W-1: restated withdrawal quoted in CR3 and CR4, read as CURED -> stays 1 row across R3 AND R4!
  const w1AfterR3 = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR3', qCorr, 'CLASS 2', { status_at_close: 'CURED' })],
    [mkEntry('DEFENDER', 'CR3', qCorr, 'CLASS 2', { status_at_close: 'CURED' })],
    [baseCorrRow],
    3,
    roundsRestatedWithdrawal,
    clSmall,
  );
  assert.equal(w1AfterR3.length, 1, 'W-1: restated withdrawal in CR3 read as CURED must stay 1 row');
  const w1AfterR4 = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR4', qCorr, 'CLASS 2', { status_at_close: 'CURED' })],
    [mkEntry('DEFENDER', 'CR4', qCorr, 'CLASS 2', { status_at_close: 'CURED' })],
    w1AfterR3,
    4,
    roundsRestatedWithdrawal,
    clSmall,
  );
  assert.equal(w1AfterR4.length, 1, 'W-1: restated withdrawal in CR4 read as CURED must stay 1 row');

  // True re-lay: laid again in CR3 and BOTH readers call it OPEN -> enters 2nd row with count=1!
  const trueRelay = matchDualReaderEntries(
    [mkEntry('DEFENDER', 'CR3', qCorr, 'CLASS 2', { status_at_close: 'OPEN' })],
    [mkEntry('DEFENDER', 'CR3', qCorr, 'CLASS 2', { status_at_close: 'OPEN' })],
    [baseCorrRow],
    3,
    roundsTrueRelay,
    clSmall,
  );
  assert.equal(trueRelay.length, 2, 'A2/W-1 true case: line re-laid in CR3 and called OPEN by both readers enters');
  assert.equal(trueRelay[1].status, 'OPEN');
  assert.equal(trueRelay[1].count, 1);

  // 3) A3: CLASS 3 lexicon clearing requires Strong's number in round OR >= 3 gloss words quoted (not bare "seed")!
  const lexSheetA3 =
    '[L2] SERVED LEXICON SHEET:\nG4690 sperma: something sown, i.e. seed (including the male sperm); by implication, offspring\n';
  const c3Sperma: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR1',
    entered_after_round: 2,
    line_pos_in_round: 5,
    link_id: 'D1',
    quote: 'sperma means biological DNA only',
    class: 'CLASS 3',
    card: mkEntry('DEFENDER', 'CR1', 'sperma means biological DNA only', 'CLASS 3').card,
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR1'],
    laid_quotes: ['sperma means biological DNA only'],
  };
  const p5ShortSeed = {
    num: 1,
    laid_again: 'NO' as const,
    laid_quote: null,
    response: 'ANSWERED' as const,
    layers_round: null,
    response_quote: 'G4690 "seed"',
    carries: 'CARRIES',
    why: 'Short single-word gloss.',
  };
  // Negative control: CR3 only says "The seed of David is spoken of here" (no G4690, only 1 word "seed") -> stays OPEN!
  const a3Blocked = applyP5ResponseUpdates(
    [c3Sperma],
    [p5ShortSeed],
    [p5ShortSeed],
    3,
    { CR1: 'sperma', CR2: 'r2', CR3: 'The seed of David is spoken of here.' },
    lexSheetA3,
  );
  assert.equal(a3Blocked[0].status, 'OPEN', 'A3: bare single-word "seed" without G4690 must NOT clear CLASS 3');
  assert.equal(a3Blocked[0].count, 1);

  // Positive control 1: CR3 names G4690 alongside "seed" -> clears to ANSWERED!
  const a3ClearedWithCode = applyP5ResponseUpdates(
    [c3Sperma],
    [p5ShortSeed],
    [p5ShortSeed],
    3,
    { CR1: 'sperma', CR2: 'r2', CR3: 'G4690 is glossed "seed" in the served lexicon.' },
    lexSheetA3,
  );
  assert.equal(a3ClearedWithCode[0].status, 'ANSWERED', 'A3: G4690 named in round with "seed" must clear CLASS 3');
  assert.equal(a3ClearedWithCode[0].count, 0);

  // Positive control 2: CR3 quotes >= 3 words of the served gloss without Strong's code -> clears to ANSWERED!
  const p5ThreeWords = {
    ...p5ShortSeed,
    response_quote: 'G4690 "including the male sperm"',
  };
  const a3ClearedThreeWords = applyP5ResponseUpdates(
    [c3Sperma],
    [p5ThreeWords],
    [p5ThreeWords],
    3,
    { CR1: 'sperma', CR2: 'r2', CR3: 'The lexicon says including the male sperm for this word.' },
    lexSheetA3,
  );
  assert.equal(a3ClearedThreeWords[0].status, 'ANSWERED', 'A3: >= 3 quoted words of served gloss must clear CLASS 3');
  assert.equal(a3ClearedThreeWords[0].count, 0);
});
