import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyP5ResponseUpdates,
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
  PHASE2_D5_READER_FAIL_TEMPLATE,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  resolveLinkIdForQuotedLine,
  validateCardsDeterministic,
  validateClass1DisputedGround,
  type BadTestimonyEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import {
  deriveSeatOutcome,
  extractCanonicalChecklist,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  runPhase2DualReadingsAfterRound,
  stageBadTestimonyDashboard,
  stageBadTestimonyDashboardStep2,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import {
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

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');

function md5(s: string): string {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

function loadStoredCheckpoint(runKey: 'ts75' | 'ts76'): DebateCheckpoint {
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
  assert.equal(Buffer.byteLength(PHASE2_READER_P1_PROMPT, 'utf8'), 6844);
  assert.equal(md5(PHASE2_READER_P1_PROMPT), '258df02bc371d363c89980624ed1fe65');
  assert.equal(Buffer.byteLength(PHASE2_BACKUP_P2_PROMPT, 'utf8'), 6495);
  assert.equal(md5(PHASE2_BACKUP_P2_PROMPT), '7d444b4e8889fbdcf3a065642bd3576e');
  assert.equal(Buffer.byteLength(PHASE2_SENDBACK_P3_PROMPT, 'utf8'), 7005);
  assert.equal(md5(PHASE2_SENDBACK_P3_PROMPT), '2e728672af846d695980d3c99988cad5');
  assert.equal(Buffer.byteLength(PHASE2_KEYSTONE_P4_PROMPT, 'utf8'), 654);
  assert.equal(md5(PHASE2_KEYSTONE_P4_PROMPT), '45355e45247ed69e41fa237f93c4f716');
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

  // ts75 DR2 (`### ANSWER: Matthew 1:18 -- C3 --`, `### ANSWER: Numbers 1:18 -- C2 --`, `### ANSWER: Romans 1:3 -- C1 --`)
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Matthew 1:18 -- C3'), ts75.rounds, cl75).link_id,
    'C3',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Numbers 1:18 -- C2'), ts75.rounds, cl75).link_id,
    'C2',
  );
  assert.equal(
    resolveLinkIdForQuotedLine('CHALLENGER', 'DR2', findL4UnderHeading(ts75.rounds.DR2, 'Romans 1:3 -- C1'), ts75.rounds, cl75).link_id,
    'C1',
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
    CR3: '## LINK D1\nEarly Defender claim one laid again in Round 3.\n## LINK D2\nI withdraw the second Defender claim.',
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

  // Step 2 -> runs P2 + P3 strictly capped to <= R2 (DEFECT-SLICE-A-6) and yields ROUND_D3!
  const afterR2Step2 = await stagePhase2ReadingsStep2(afterR2Step1, transports, 2);
  assert.equal(afterR2Step2.stage_cursor, 'ROUND_D3');
  assert.ok(p2PromptAtR2.length > 0 && p3PromptAtR2.length > 0, 'P2 and P3 ran in Step 2');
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

  // R4 split: BAD_TESTIMONY_DASHBOARD -> BAD_TESTIMONY_DASHBOARD_STEP2 -> PANEL_BUILD,
  // AND P4 strictly rejects opponent-side line (DEFECT-SLICE-A-6)!
  const afterR4Step1 = await stageBadTestimonyDashboard(cpOn, transports);
  assert.equal(afterR4Step1.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
  const afterR4Step2 = await stageBadTestimonyDashboardStep2(afterR4Step1, transports);
  assert.equal(afterR4Step2.stage_cursor, 'PANEL_BUILD');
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
