/**
 * Phase 6d (Part A) -- Offline v0.10.0 TS Parity Suite (`NEW-TS1-2`, `NEW-TS1-6`, `NEW-TS1-7`,
 * `NEW-TS1-9` part 1, `REV50-6`) with Unit + Real Run TS1 (`ODV1-mxc7kxss-4598eb3a`) Artifact Replays.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildGrantsLists,
  buildPanelPreCheckBlock,
  buildPressedWitnessLedger,
  buildServedLabelsCitationHeader,
  splitPressedWithBody,
} from '../core/panel_artifacts.ts';
import { REV50_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  dedupeEnforcerLogRows,
  formatDebateMarkdown,
  resolveCallCostUsd,
} from '../orchestrator/stages_persist.ts';
import type { CallCostEntry, EnforcerLogEntry } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';
import { buildNeutralPanelJudgeMessages } from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const RUN1_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts1_mxc7kxss');

let passed = 0;
let failed = 0;

function check(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function readRun1File(name: string): string {
  return fs.readFileSync(path.join(RUN1_DIR, name), 'utf8');
}

console.log('=== Phase 6d (Part A): v0.10.0 Artifacts, Persist, Press-Split & REV50-6 ===');

// ---------------------------------------------------------------------------
// 1. NEW-TS1-9 part 1 + NEW-TS1-2: Multi-verse PRESSED WITH split & Ledger
// ---------------------------------------------------------------------------
check('A-1: splitPressedWithBody splits inline multi-verse PROVEN IN lines cleanly', () => {
  const line =
    'Matthew 1:18 "before they came together" -- MEANS: spirit source -- PROVEN IN [DR1]. Matthew 1:25 "knew her not till" -- MEANS: knowing denied -- PROVEN IN [DR1].';
  const parts = splitPressedWithBody(line);
  assert(parts.length === 2, `expected 2 parts, got ${parts.length}: ${JSON.stringify(parts)}`);
  assert(parts[0].startsWith('Matthew 1:18'), `part[0] unexpected: ${parts[0]}`);
  assert(parts[1].startsWith('Matthew 1:25'), `part[1] unexpected: ${parts[1]}`);
});

check('A-2: Run TS1 replay -- runAssumeCheckBuild extracts all 12 Defender presses from round_c2_spark.txt', () => {
  const dr1 = readRun1File('round_c1_spark.txt');
  const dr2 = readRun1File('round_c2_spark.txt');
  const dr3 = readRun1File('round_c3_spark.txt');
  const cr1 = readRun1File('round_d1_minimax4.txt');
  const cr2 = readRun1File('round_d2_minimax4.txt');
  const cr3 = readRun1File('round_d3_minimax4.txt');

  const out = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-mxc7kxss-4598eb3a' },
    resolve_seats: { enforcer: { api_model: 'gpt-6.2-sol', max_tokens: 8000 } },
    rounds: { gr1: dr1, gr2: dr2, dr3, cr1, cr2, cr3 },
  });
  assert(out.length === 1 && !out[0].acx_skip, 'expected non-skipped AssumeCheckBuildOutput');
  const defPresses = (out[0].presses || []).filter(p => p.side === 'DEFENDER');
  assert(defPresses.length === 12, `expected 12 DEFENDER presses, got ${defPresses.length}`);
  const refs = defPresses.map(p => p.ref);
  for (const recovered of [
    'Matthew 1:25',
    'Luke 1:32',
    'Matthew 1:16',
    'John 1:14',
    'Luke 1:34',
    'Matthew 1:23',
  ]) {
    assert(refs.includes(recovered), `missing recovered second-per-line press ${recovered} in ${JSON.stringify(refs)}`);
  }
});

check('A-3: Run TS1 replay -- buildPressedWitnessLedger builds full ledger + enforces 8-witness cap', () => {
  const rounds = {
    CR1: readRun1File('round_d1_minimax4.txt'),
    DR1: readRun1File('round_c1_spark.txt'),
    CR2: readRun1File('round_d2_minimax4.txt'),
    DR2: readRun1File('round_c2_spark.txt'),
    CR3: readRun1File('round_d3_minimax4.txt'),
    DR3: readRun1File('round_c3_spark.txt'),
    CR4: readRun1File('round_d4_minimax4.txt'),
    DR4: readRun1File('round_c4_spark.txt'),
  };
  const ledger = buildPressedWitnessLedger(rounds);
  assert(ledger.defenderCount === 12, `expected 12 DEFENDER ledger entries, got ${ledger.defenderCount}`);
  assert(ledger.challengerCount >= 6, `expected >= 6 CHALLENGER ledger entries, got ${ledger.challengerCount}`);
  assert(ledger.text.includes('PRESSED-WITNESS LEDGER'), 'missing PRESSED-WITNESS LEDGER header');
  assert(ledger.text.includes('PROVEN BY REFERENCE ([DR1])'), 'missing PROVEN BY REFERENCE ([DR1]) status');

  // Cap test (ruling 393): 9 witnesses on 1 premise -> 9th marked OVER CAP
  const ninePresses = Array.from({ length: 9 }, (_, idx) =>
    `Matthew 1:${idx + 1} "verse words ${idx + 1}" -- MEANS: point ${idx + 1} -- [L2] G1080`,
  ).join('\n');
  const capLedger = buildPressedWitnessLedger({
    DR2: `## UNSUPPORTED-L4 PREMISES\n1. LINK 1: test.\nPRESSED WITH:\n${ninePresses}`,
  });
  assert(capLedger.entries.length === 9, `expected 9 entries, got ${capLedger.entries.length}`);
  assert(capLedger.entries[7].status === 'PROVEN', '8th entry should be PROVEN');
  assert(capLedger.entries[8].status === 'OVER CAP' && capLedger.entries[8].over_cap, '9th entry must be OVER CAP');
  assert(capLedger.text.includes('OVER CAP -- not a witness (ruling 393)'), 'missing ruling 393 cap text');
});

check('A-4: buildGrantsLists, buildPanelPreCheckBlock, buildServedLabelsCitationHeader & Rulings 382/383 isolation', () => {
  const grants = buildGrantsLists({
    CR2: 'I grant that Galatians 4:4 uses born of a woman. The chain still stands.',
    DR3: 'I concede that Luke 1:27 names Joseph of the house of David.',
  });
  assert(grants.defenderGrants.length === 1 && grants.defenderGrants[0].id === 'G1', 'expected Defender G1');
  assert(grants.challengerGrants.length === 1 && grants.challengerGrants[0].id === 'G1', 'expected Challenger G1');
  assert(grants.text.includes('G1 [CR2]:'), 'missing Defender G1 [CR2]');
  assert(grants.text.includes('G1 [DR3]:'), 'missing Challenger G1 [DR3]');

  const preCheck = buildPanelPreCheckBlock({
    closeEnforcer: {
      confirmed: [{ side: 'DEFENDER', id: 'C1', reason: 'John 1:13 count overclaim' }],
    },
    assumeCheck: {
      both_not_stated: [{ side: 'CHALLENGER', premise_num: 1, fact: 'Mary is of David' }],
    },
    defenderNewVersesAudit: '[AUDIT: DEFENDER NEW VERSES -- R4: 1 new (Acts 10:37)]',
    rounds: {
      DR2: '## UNSUPPORTED-L4 PREMISES\n1. LINK 1: Never states male begetting. "Joseph is named."',
    },
  });
  assert(preCheck.includes('John 1:13 count overclaim'), 'missing E-CLOSECON confirmed item');
  assert(preCheck.includes('Acts 10:37'), 'missing P6b NEW IN CLOSE');
  assert(preCheck.includes('CHALLENGER Premise 1: NOT STATED'), 'missing E-ASSUME item');
  assert(preCheck.includes('PRE-CHECK (UNIVERSAL TEST)') && preCheck.includes('never'), 'missing UNIVERSAL TEST hit');

  const meta = JSON.parse(readRun1File('debate_result_meta.json')) as { defender_served: string[] };
  // Inject a rogue DG-8 label to verify defensive Rulings 382/383 stripping
  const header = buildServedLabelsCitationHeader([...meta.defender_served, 'DG-8', 'FORBIDDEN TEXT'], []);
  assert(header.includes('S-1578') && header.includes('#76'), 'missing served S-N/#N label IDs');
  assert(!header.includes('DG-8') && !header.includes('FORBIDDEN TEXT'), 'Rulings 382/383 leak: DG label not stripped');

  const msgs = buildNeutralPanelJudgeMessages({
    topic: 'Was Joseph the biological father of Jesus?',
    rounds: { CR1: 'R1D', DR1: 'R1C', CR2: 'R2D', DR2: 'R2C', CR3: 'R3D', DR3: 'R3C', CR4: 'R4D', DR4: 'R4C' },
    servedLabelsHeader: header,
    citationCheckBlock: 'CITATION CHECK REPORT: 100/100 KJV matches.',
    synthesisText: 'DeepSeek neutral synthesis summary.',
    pressedWitnessLedger: 'PRESSED-WITNESS LEDGER\n- Premise 1: Matthew 1:18 -- PROVEN',
    grantsListsBlock: grants.text,
    preCheckBlock: preCheck,
  });
  const sys = msgs[0].content;
  const usr = msgs[msgs.length - 1].content;
  assert(sys.includes('S-1578') && sys.includes('CITATION CHECK REPORT: 100/100'), 'sys missing served labels / citation report');
  assert(!sys.includes('held-record labels served to the DEFENDER this run: (none)'), 'hardcoded (none) not replaced');
  assert(
    !usr.includes('POST-DEBATE ANALYSIS (CONTEXT ONLY') &&
      !sys.includes('POST-DEBATE ANALYSIS (CONTEXT ONLY') &&
      !usr.includes('DeepSeek neutral synthesis summary.'),
    'n8n Rev 49 parity: post-debate synthesis must be excluded from judge prompts',
  );
  assert(sys.includes('PRESSED-WITNESS LEDGER'), 'sys missing ledger');
  assert(sys.includes('THE GRANTS LISTS'), 'sys missing grants');
  assert(sys.includes('PRE-CHECKS (AIDS ONLY'), 'sys missing pre-checks');
  assert(!sys.includes('DG-8') && !usr.includes('DG-8'), 'Rulings 382/383 violation: DG-8 leaked into judge prompt');
});

// ---------------------------------------------------------------------------
// 2. NEW-TS1-6: dedupeEnforcerLogRows E-APPLY NOT APPLIED -> RECORD-ONLY when E-GATE CURED
// ---------------------------------------------------------------------------
check('A-5: NEW-TS1-6 -- E-APPLY NOT APPLIED maps to RECORD-ONLY when E-GATE cured the seat, UNCURED otherwise', () => {
  const rows: EnforcerLogEntry[] = [
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'qwen4max',
      rule: 'E-APPLY',
      item: 'SENDBACK',
      kind: 'send_back',
      seat_role: 'panel',
      cure_status: 'NOT APPLIED',
      cure_reason: '1 item needed gate',
    },
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'qwen4max',
      rule: 'E-GATE',
      item: 'G1',
      kind: 'send_back',
      seat_role: 'panel',
      cure_status: 'CURED',
      cure_reason: 'judge accepted gate',
    },
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'argon',
      rule: 'E-APPLY',
      item: 'SENDBACK',
      kind: 'send_back',
      seat_role: 'alternate',
      cure_status: 'NOT APPLIED',
      cure_reason: 'judge refused gate',
    },
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'argon',
      rule: 'E-GATE',
      item: 'G1',
      kind: 'send_back',
      seat_role: 'alternate',
      cure_status: 'UNCURED',
      cure_reason: 'still refused',
    },
  ];
  const deduped = dedupeEnforcerLogRows(rows);
  assert(deduped[0].cure_status === 'RECORD-ONLY', `expected qwen4max E-APPLY RECORD-ONLY, got ${deduped[0].cure_status}`);
  assert(deduped[0].cure_reason.startsWith('NOT APPLIED'), 'expected NOT APPLIED preserved in cure_reason');
  assert(deduped[1].cure_status === 'CURED', 'expected qwen4max E-GATE CURED');
  assert(deduped[2].cure_status === 'UNCURED', `expected argon E-APPLY UNCURED, got ${deduped[2].cure_status}`);
});

check('A-5b: NEW-TS1-6 (Blocking #4) -- E-REREAD pkgDLU UNCURED downgrades to RECORD-ONLY when E-GATE cures seat, stays UNCURED when Gate fails', () => {
  const rows: EnforcerLogEntry[] = [
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'qwen4max',
      rule: 'E-REREAD',
      item: 'R1.1',
      kind: 'send_back',
      seat_role: 'panel',
      cure_status: 'UNCURED',
      cure_reason: 'DISAGREE on E-RES (pkgDLU routed to Gate)',
    },
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'qwen4max',
      rule: 'E-GATE',
      item: 'G1',
      kind: 'send_back',
      seat_role: 'panel',
      cure_status: 'CURED',
      cure_reason: 'judge accepted gate',
    },
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'sol',
      rule: 'E-REREAD',
      item: 'R2.1',
      kind: 'send_back',
      seat_role: 'panel',
      cure_status: 'UNCURED',
      cure_reason: 'DISAGREE on E-KEY (pkgDLU routed to Gate)',
    },
    {
      run_token: 'ODV1-mxc7kxss-4598eb3a',
      seat: 'sol',
      rule: 'E-GATE',
      item: 'G1',
      kind: 'send_back',
      seat_role: 'panel',
      cure_status: 'UNCURED',
      cure_reason: 'judge refused gate',
    },
  ];
  const deduped = dedupeEnforcerLogRows(rows);
  assert(deduped[0].cure_status === 'RECORD-ONLY', `expected qwen4max E-REREAD RECORD-ONLY, got ${deduped[0].cure_status}`);
  assert(deduped[0].cure_reason.includes('ROUTED TO GATE (CURED)'), 'expected gate-cured reason prefix');
  assert(deduped[1].cure_status === 'CURED', 'expected qwen4max E-GATE CURED');
  assert(deduped[2].cure_status === 'UNCURED', `expected sol E-REREAD UNCURED when Gate fails, got ${deduped[2].cure_status}`);
});

// ---------------------------------------------------------------------------
// 3. NEW-TS1-7: Drive Section 14 true total cost across all calls (not just c.b)
// ---------------------------------------------------------------------------
check('A-6: NEW-TS1-7 -- Run TS1 replay Drive Section 14 sums full $4.064130 (not just c.b $0.968548)', () => {
  const meta = JSON.parse(readRun1File('debate_result_meta.json')) as {
    run_cost_usd: number;
    call_costs: CallCostEntry[];
  };
  const cp = createInitialCheckpoint({
    topic: 'Was Joseph the biological father of Jesus?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    run_token: 'ODV1-mxc7kxss-4598eb3a',
  });
  cp.call_costs = meta.call_costs;
  const md = formatDebateMarkdown(cp, false);
  assert(md.includes('Total recorded USD: $4.064130 across 30 call(s)'), `unexpected Section 14 total in:\n${md.slice(-600)}`);
  assert(md.includes('billed $0.968548'), 'missing billed breakdown');
  assert(md.includes('price list $3.095582'), 'missing price list breakdown');

  // Verify modelPrices pricing when `usd` is absent (pre-RPC in-memory call_costs)
  const priceRows = [
    {
      model: 'gpt-6.2-sol',
      input_per_m: 2.0,
      cache_read_per_m: 0.1,
      output_per_m: 10.0,
    },
  ];
  const rawAssumeCall: CallCostEntry = {
    stage: 'ASSUME_CHECK',
    seat: 'enforcer',
    model: 'gpt-6.2-sol',
    m: 'gpt-6.2-sol',
    prompt_tokens: 21937,
    completion_tokens: 6320,
    i: 21937,
    o: 6320,
    cr: 0,
    w5: 0,
    cost_usd: 0,
  };
  const est1 = resolveCallCostUsd(rawAssumeCall, priceRows);
  assert(est1.src === 'price list' && Math.abs((est1.usd ?? 0) - 0.107074) < 1e-6, `expected $0.107074, got ${JSON.stringify(est1)}`);

  const rawRereadCall: CallCostEntry = {
    stage: 'PANEL_REREAD',
    seat: 'enforcer',
    model: 'gpt-6.2-sol',
    m: 'gpt-6.2-sol',
    prompt_tokens: 83255,
    completion_tokens: 1682,
    i: 83255,
    cr: 4687,
    o: 1682,
    w5: 0,
    cost_usd: 0,
  };
  const est2 = resolveCallCostUsd(rawRereadCall, priceRows);
  assert(est2.src === 'price list' && Math.abs((est2.usd ?? 0) - 0.183799) < 1e-5, `expected $0.183799, got ${JSON.stringify(est2)}`);
});

// ---------------------------------------------------------------------------
// 4. REV50-6: Defender-only dsys tightening; Challenger csys 100% byte-identical
// ---------------------------------------------------------------------------
check('A-7: REV50-6 -- dsys carries all 4 tightenings; Challenger csys remains byte-identical (8,725c, c98924b18a260f02)', () => {
  const built = buildInitSystemPrompts({
    topic: 'Was Joseph the biological father of Jesus?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 HIGH] test guard',
    conclusionsText: 'HELD CONCLUSIONS: S-1 test',
  });
  const csysHash = crypto.createHash('sha256').update(built.csys, 'utf8').digest('hex').slice(0, 16);
  assert(
    built.csys.length === EXPECTED_PLAIN_CSYS_LENGTH,
    `csys length drifted: got ${built.csys.length}, expected ${EXPECTED_PLAIN_CSYS_LENGTH}`,
  );
  assert(
    csysHash === EXPECTED_PLAIN_CSYS_SHA256_16,
    `csys sha256_16 drifted: got ${csysHash}, expected ${EXPECTED_PLAIN_CSYS_SHA256_16}`,
  );
  assert(built.dsys.includes('H3045') && built.dsys.includes('G1097'), 'dsys missing OT H3045 vs NT G1097 rule');
  assert(built.dsys.includes('John 1:13') && built.dsys.includes('pneuma G4151'), 'dsys missing John 1:13 / pneuma count rule');
  assert(built.dsys.includes('Acts 10:37') && built.dsys.includes('CR3 LINK 6'), 'dsys missing zero-new-CR4 / self-contained LINK 6 rule');
  assert(built.dsys.includes('NOT A REQUIREMENT'), 'dsys missing inline NOT A REQUIREMENT rule');
  assert(!built.csys.includes('H3045') && !built.csys.includes('REV50-6'), 'REV50-6 leaked into Challenger csys');
  assert(REV50_ORACLE_HARDENING_DIRECTIVE.includes('H3045') && REV50_ORACLE_HARDENING_DIRECTIVE.includes('Acts 10:37'), 'REV50_ORACLE_HARDENING_DIRECTIVE incomplete');
});

// ---------------------------------------------------------------------------
// 5. Hygiene check on all builder-2 owned runtime files
// ---------------------------------------------------------------------------
check('A-8: Hygiene -- zero CRLF, zero raw em/en dashes, zero node:* imports across builder-2 runtime files', () => {
  const runtimeFiles = [
    'core/panel_artifacts.ts',
    'prompts/panel_prompts.ts',
    'orchestrator/stages_persist.ts',
    'handlers/assume_check_build.ts',
    'prompts/intake_prompts.ts',
    'core/prompt_rules.ts',
  ];
  for (const rel of runtimeFiles) {
    const raw = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
    assert(!raw.includes('\r\n'), `${rel} contains CRLF`);
    assert(!/[\u2014\u2013]/.test(raw), `${rel} contains raw em/en dash`);
    assert(!/from\s+['"]node:/.test(raw), `${rel} contains node:* import`);
  }
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
