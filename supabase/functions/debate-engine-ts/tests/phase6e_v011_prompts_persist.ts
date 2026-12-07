/**
 * Phase 6e (`v0.11.0`) Offline Verification Suite -- Enforcer Prompt Caching (`NEW-TS2-5`),
 * Top-Level `debate_results.citation_block` Persistence (`NEW-TS1-10`), and Defender CR4
 * No-New-Verses Guard (`REV50-6`) on REAL Run TS2 (`ODV1-mxcfzigv-32uyyl4x`) artifacts.
 *
 * Strictly offline (zero live HTTP, zero DB writes, zero Vercel deploys).
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import {
  buildEnforcerSystemPrefix,
  buildJudgeEnforcerMessages,
  buildRereadMessages,
} from '../prompts/panel_prompts.ts';
import {
  buildCloseEnforcerMessages,
  buildCloseEnforcerSystemPrefix,
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  formatArsenalBlocks,
} from '../prompts/intake_prompts.ts';
import {
  buildDriveFileName,
  buildRecordDebateRowBody,
  sanitizeDriveFileNameSegment,
} from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint } from '../orchestrator/types.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}${detail ? ' -- ' + detail : ''}`);
  }
}

function sha16(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

// Load real Run TS2 artifacts (`inputs/run_ts2/`)
const ts2Dir = resolve(process.cwd(), 'inputs', 'run_ts2');
const ts2Rounds = {
  CR1: readFileSync(resolve(ts2Dir, 'cr1_defender.txt'), 'utf8'),
  DR1: readFileSync(resolve(ts2Dir, 'dr1_challenger.txt'), 'utf8'),
  CR2: readFileSync(resolve(ts2Dir, 'cr2_defender.txt'), 'utf8'),
  DR2: readFileSync(resolve(ts2Dir, 'dr2_challenger.txt'), 'utf8'),
  CR3: readFileSync(resolve(ts2Dir, 'cr3_defender.txt'), 'utf8'),
  DR3: readFileSync(resolve(ts2Dir, 'dr3_challenger.txt'), 'utf8'),
  CR4: readFileSync(resolve(ts2Dir, 'cr4_defender.txt'), 'utf8'),
  DR4: readFileSync(resolve(ts2Dir, 'dr4_challenger.txt'), 'utf8'),
};
const ts2CitationCheck = JSON.parse(
  readFileSync(resolve(ts2Dir, 'citation_check.json'), 'utf8'),
) as Record<string, unknown>;

console.log('=== Phase 6e v0.11.0 Prompts & Persistence Verification ===');

// ---------------------------------------------------------------------------
// 1. NEW-TS2-5: Judge Enforcer & Reread 2-message [system, user] cache layout
// ---------------------------------------------------------------------------
const je1 = buildJudgeEnforcerMessages(ts2Rounds, 'ITEM S1.1 (E-ANS): check 1', 'P1: D1 vs C1');
const je2 = buildJudgeEnforcerMessages(ts2Rounds, 'ITEM B2.1 (E-COL): check 2', 'P2: D2 vs C2');
const rr1 = buildRereadMessages(ts2Rounds, 'ITEM S1 (E-HOLD):\nREPLY LINE DUE: S1\nTHE REPLACED LINE: WHICH HOLDS: DEFENDER');
const rr2 = buildRereadMessages(ts2Rounds, 'ITEM S2 (E-RES):\nREPLY LINE DUE: S2\nTHE REPLACED LINE: RESULT: DEFENDER WINS');
const enfSys = buildEnforcerSystemPrefix(ts2Rounds);

assert(
  je1.length === 2 && je2.length === 2 && rr1.length === 2 && rr2.length === 2,
  'V11-1a: Judge Enforcer and Reread emit clean 2-message [system, user] arrays (0 synthetic assistant turns)',
  `lengths=${je1.length},${je2.length},${rr1.length},${rr2.length}`,
);
assert(
  je1[0].role === 'system' &&
    je1[1].role === 'user' &&
    rr1[0].role === 'system' &&
    rr1[1].role === 'user',
  'V11-1b: Roles are strictly [system, user] on Judge Enforcer and Reread',
);
assert(
  je1[0].content === enfSys &&
    je2[0].content === enfSys &&
    rr1[0].content === enfSys &&
    rr2[0].content === enfSys &&
    enfSys.length > 245000,
  `V11-1c: Judge Enforcer and consecutive Reread calls share 100% byte-identical >245k-char messages[0] system prefix (len=${enfSys.length}, sha16=${sha16(enfSys)})`,
  `len=${enfSys.length}`,
);
assert(
  je1[1].content !== je2[1].content &&
    rr1[1].content !== rr2[1].content &&
    je1[1].content.includes('POINTS AT ISSUE:') &&
    rr1[1].content.includes('SECOND READING'),
  'V11-1d: User turns carry per-batch items / POINTS AT ISSUE / REREAD_HEAD cleanly',
);

// ---------------------------------------------------------------------------
// 2. NEW-TS2-5: Close Enforcer 2-message [system, user] shared rounds prefix
// ---------------------------------------------------------------------------
const ceDef = buildCloseEnforcerMessages({
  side: 'DEFENDER',
  rounds: ts2Rounds,
  candidates: [
    {
      id: 'C1',
      side: 'DEFENDER',
      kind: 'VERSE',
      n: 'D1',
      earlier_round: 'CR1',
      earlier_q: 'earlier claim',
      closing_round: 'CR4',
      closing_q: 'closing claim',
    },
  ],
  linksList: 'D1, D2, D3, D4, D5, D6',
});
const ceChal = buildCloseEnforcerMessages({
  side: 'CHALLENGER',
  rounds: ts2Rounds,
  candidates: [],
  linksList: 'C1, C2, C3, C4, C5, C6',
});
const ceSys = buildCloseEnforcerSystemPrefix(ts2Rounds);

assert(
  ceDef.length === 2 && ceChal.length === 2 && ceDef[0].role === 'system' && ceChal[0].role === 'system',
  'V11-2a: Close Enforcer emits clean 2-message [system, user] arrays for both DEFENDER and CHALLENGER',
);
assert(
  ceDef[0].content === ceSys &&
    ceChal[0].content === ceSys &&
    ceSys.length > 225000 &&
    ceSys.includes('=== [CR1] ===') &&
    ceSys.includes('=== [DR4 -- THE CHALLENGER\'S CLOSING ROUND] ==='),
  `V11-2b: Close Enforcer DEFENDER and CHALLENGER share 100% byte-identical >225k-char messages[0] system prefix (len=${ceSys.length}, sha16=${sha16(ceSys)})`,
  `len=${ceSys.length}`,
);
assert(
  ceDef[1].content.includes('TARGET SIDE TO CHECK: DEFENDER') &&
    ceDef[1].content.includes('Closing round is [CR4].') &&
    ceDef[1].content.includes('C1 -- DEFENDER -- VERSE D1') &&
    ceChal[1].content.includes('TARGET SIDE TO CHECK: CHALLENGER') &&
    ceChal[1].content.includes('Closing round is [DR4].') &&
    ceDef[1].content !== ceChal[1].content,
  'V11-2c: Close Enforcer user turns isolate target side, closing round, links, and candidates',
);

// Rulings 382/383 + 04.0 NO REASONING FIELD guard on Enforcer & plain Challenger prompts
const doctrinalDgLeakRx = /\bDG-(?:1|2|3|5|6|8|12|14|15|16|17|18|19|20|21|22|51|56|57|60|67|68|70|71|72|73|74|77)\b|ACTIVE DRIFT GUARDS|HELD CONCLUSIONS \(LIVE RECORD/i;
assert(
  !doctrinalDgLeakRx.test(enfSys) && !doctrinalDgLeakRx.test(ceSys),
  'V11-2d: Zero Rulings 382/383 DG/corpus leakage in Judge Enforcer, Reread, or Close Enforcer system prefixes',
);

// ---------------------------------------------------------------------------
// 3. NEW-TS1-10: Top-level debate_results.citation_block persistence
// ---------------------------------------------------------------------------
const baseCp = {
  schema_version: '0.11.0',
  run_token: 'ODV1-test-v011',
  created_at: '2026-12-06T18:55:00.000Z',
  stage_cursor: 'PERSIST_AND_DRIVE',
  completed_stages: [],
  request: {
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  },
  flags: {
    trim_a_skip_clean_cure: true,
    trim_c_concise_rounds: true,
    trim_d_d1_followup: true,
    k_su_live: true,
    k_su_ac_trial: true,
  },
  topic_gate_ok: true,
  model_catalog: [],
  judge_order: [],
  posture_accepted: {},
  seats: null,
  arsenal: null,
  rounds: ts2Rounds,
  round_records: [],
  verse_sheets: {},
  synthesis: 'test synthesis',
  grounding_summary: {
    citations_found: 156,
    defender_new_verses_audit: 'R4: 1 new (Ruth 4:10)',
    l2_words_checked: 1138,
  },
  grounding_full: {
    checked: 156,
    matches: 156,
    not_checked: 0,
    items: [],
    citation_check: ts2CitationCheck,
  },
  close_enforcer: null,
  assume_check: null,
  panel_prompts: [],
  panel_judgments: [],
  alt1_judgments: [],
  alt2_judgments: [],
  enforcer_log: [],
  enforcer_state: {
    cec_log: [],
    jcc_log: [],
    acx_log: [],
    press_checks: [],
    m524_vq: [],
    sb_items: [],
    alt_tried: [],
    drv_removed: [],
    review_notes: [],
  },
  panel_meta: null,
  score_result: null,
  call_costs: [],
  error: null,
} as unknown as DebateCheckpoint;

const bodyWithBlock = buildRecordDebateRowBody(baseCp, false);
const expectedBlock = String(ts2CitationCheck.citation_block || '');
const savedCitationCheck = bodyWithBlock.citation_check as Record<string, unknown> | null;
assert(
  bodyWithBlock.citation_block === null &&
    typeof savedCitationCheck?.citation_block === 'string' &&
    savedCitationCheck.citation_block === expectedBlock &&
    expectedBlock.includes('156') &&
    expectedBlock.includes('CITATION CHECK'),
  `V11-3a: Wave B v2 WALL-14689(c) keeps KJV report in citation_check.citation_block (len=${expectedBlock.length}) while leaving top-level debate_results.citation_block null for derive_debate_outcome`,
  `topLevel=${String(bodyWithBlock.citation_block)} nested=${typeof savedCitationCheck?.citation_block}`,
);

// Known-bad / null control (`operational_doc §27`): missing citation_block must store null cleanly
const cpNoBlock = {
  ...baseCp,
  grounding_full: {
    checked: 0,
    matches: 0,
    not_checked: 0,
    items: [],
    citation_check: { checked: 0, matches: 0, citation_block: '   ' },
  },
} as unknown as DebateCheckpoint;
const bodyNoBlock = buildRecordDebateRowBody(cpNoBlock, false);
assert(
  bodyNoBlock.citation_block === null,
  'V11-3b: Known-bad control -- top-level debate_results.citation_block remains null cleanly',
  `got=${String(bodyNoBlock.citation_block)}`,
);

// ---------------------------------------------------------------------------
// 4. REV50-6: Defender-only CR4 no-new-verses guard + Challenger byte-identity
// ---------------------------------------------------------------------------
const oracleD4 = buildRoundUserPrompt({
  roundKey: 'D4',
  topic: 'Did Jesus have a biological father?',
  dpos: 'YES',
  cpos: 'NO',
  isOracle: true,
  rounds: ts2Rounds,
});
const plainD4 = buildRoundUserPrompt({
  roundKey: 'D4',
  topic: 'Did Jesus have a biological father?',
  dpos: 'YES',
  cpos: 'NO',
  isOracle: false,
  rounds: ts2Rounds,
});
const plainC4 = buildRoundUserPrompt({
  roundKey: 'C4',
  topic: 'Did Jesus have a biological father?',
  dpos: 'YES',
  cpos: 'NO',
  isOracle: false,
  rounds: ts2Rounds,
});
const initPrompts = buildInitSystemPrompts({
  topic: 'Did Jesus have a biological father?',
  defenderProfile: 'oracle',
  challengerProfile: 'plain',
  guardsText: '',
  conclusionsText: '',
  tensionsText: '',
});

assert(
  oracleD4.includes('Before finalizing your close, verify every verse reference you cite') &&
    oracleD4.includes('remove any unintroduced verse before replying.'),
  'V11-4a: Oracle Defender CR4 prompt includes REV50-6 no-new-verses verification guard',
);
assert(
  !plainD4.includes('Before finalizing your close, verify every verse reference you cite') &&
    !plainC4.includes('Before finalizing your close, verify every verse reference you cite'),
  'V11-4b: Plain Defender D4 and Plain Challenger C4 do NOT receive Oracle-only CR4 guard',
);
const csysHash = sha16(initPrompts.csys);
assert(
  initPrompts.csys.length === EXPECTED_PLAIN_CSYS_LENGTH &&
    csysHash === EXPECTED_PLAIN_CSYS_SHA256_16 &&
    !doctrinalDgLeakRx.test(initPrompts.csys),
  `V11-4c: Plain Challenger csys remains 100% byte-identical (len=${initPrompts.csys.length}, sha16=${csysHash}; Rulings 382/383 intact)`,
  `len=${initPrompts.csys.length}, sha16=${csysHash}`,
);

// ---------------------------------------------------------------------------
// 5. Micro-patch: Windows-safe Drive filename sanitization & Oracle corpus-label legend
// ---------------------------------------------------------------------------
const driveFn = buildDriveFileName(
  {
    ...baseCp,
    request: {
      ...baseCp.request,
      topic: 'Did Christ have a biological father?',
    },
  } as DebateCheckpoint,
  false,
);
const illegalCharsRx = /[?:/\\*"<>|]/;
assert(
  !illegalCharsRx.test(driveFn) &&
    driveFn.includes('Did Christ have a biological father - 2026-12-06.md') &&
    sanitizeDriveFileNameSegment('A?B:C/D\\E*F"G<H>I|J  K') === 'A B C D E F G H I J K',
  `V11-5a: buildDriveFileName sanitizes all Windows-illegal filename chars cleanly (${driveFn})`,
  `got=${driveFn}`,
);

const oracleArsenal = formatArsenalBlocks({
  oracle_side: 'defender',
  guards: [],
  tensions: [],
  conclusions: [
    { id: 10, kind: 'CONCLUSION', status: 'HELD', layer: 'L1-L4', link_note: 'LINKED from #2', conclusion_text: 'Linked row' },
    { id: 32, kind: 'SIGHT', status: 'SIGHT/CONFIRMED', layer: 'L1-L4', link_note: 'SIGHT LINK (DG-8)', conclusion_text: 'Sight link row' },
    { id: 266, kind: 'SIGHT', status: 'SIGHT/CONFIRMED', layer: 'L1-L4', link_note: 'GUARD SET (DG-8)', conclusion_text: 'Guard set row' },
  ] as unknown as NonNullable<DebateCheckpoint['arsenal']>['conclusions'],
});
const plainArsenal = formatArsenalBlocks({
  oracle_side: null,
  guards: [],
  tensions: [],
  conclusions: [
    { id: 10, kind: 'CONCLUSION', status: 'HELD', layer: 'L1-L4', link_note: 'LINKED from #2', conclusion_text: 'Linked row' },
  ] as unknown as NonNullable<DebateCheckpoint['arsenal']>['conclusions'],
});
assert(
  oracleArsenal.conclusionsText.includes('A row marked LINKED was not found by the topic search;') &&
    oracleArsenal.conclusionsText.includes('A row marked SIGHT LINK is served whole because an approved sight link group') &&
    oracleArsenal.conclusionsText.includes('A row marked GUARD SET is served whole because the record ties it to the named drift guard') &&
    plainArsenal.conclusionsText === '',
  'V11-5b: Oracle Defender conclusionsText restores all 3 verbatim n8n corpus-label legend sentences (LINKED, SIGHT LINK, GUARD SET); plain side receives empty string',
);

console.log(`\n=== SUMMARY: ${passed}/${passed + failed} PASSED (${failed} FAILED) ===`);
if (failed > 0) process.exit(1);
