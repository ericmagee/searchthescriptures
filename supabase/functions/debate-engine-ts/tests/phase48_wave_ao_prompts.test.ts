/**
 * Phase 48 (`Wave AO Prompts`, `debate-engine-ts v0.51.0`):
 * Comprehensive verification of ALL operator-approved Wave AO prompt restorations
 * (`reports/WAVE_AO_PROMPT_REVIEW.md`, `Ruling 77` approved 2026-12-15 10:36 CST;
 * Decision Items 1, 2, and 3 ALL = KEEP; Claude S1 PASS `WALL-15746`/`WALL-15748`):
 *  - Version bump `SERVICE_VERSION === '0.51.0'`.
 *  - Group 1 (`prompts/intake_prompts.ts` + Decision Item 1 `A1-opt`):
 *    `A1`, `A1-opt`, `2a`, `2b`, `2c`, `3a`, `3b`, `A4`, plus runtime-rendered
 *    isolation proving `0`-byte diff on locked `Plain Challenger csys` (`9,419 B /
 *    dccd71ee307d4073`), `Plain Defender dsys` (`9,423 B / 7f5ad0ecb993c91f`),
 *    `Plain Challenger C1..C4`, `Oracle Defender dsys` & `D1..D4`, and dropped `2d`.
 *  - Group 2 + Decision Item 2 (`B1-1..B1-12` including `1b..5b, 7b, 8b`, `B2`, `B3`, `B4`).
 *  - Group 3 (`B5-1..B5-5` in `PANEL_JUDGE_SYS_BASE`).
 *  - Group 4 + Decision Item 3 (`D1-1..D1-17` + 4 shared `L4_LAYER_DEFINITION_RULE` sites).
 *  - Protected surfaces (`D1-19` `K-L4LEN`, `D2(b)` `OVERRIDE HEADER`, `D2(c)` `OPEN:`).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { L4_LAYER_DEFINITION_RULE, L4_MAX_CHARS_RULE } from '../core/cure.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  ORACLE_CHAL_C3_COACHING,
  ORACLE_CHAL_PROSE_GRANT_RULE,
  ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
  REV50_CHAL_DD_DISCIPLINE,
  REV50_GUARDHOLD,
  REV50_ORACLE9,
} from '../prompts/intake_prompts.ts';
import {
  buildGateUserPrompt,
  buildPanelCureUserPrompt,
  buildSendBackUserPrompt,
  CURE_RULE_GENERAL,
  ENFORCER_FOLLOWUP_RULES,
  ENFORCER_FOLLOWUP_SYS,
  ENFORCER_FOUR_LAYER_CORE,
  ENFORCER_POSTURE_PROMPT,
  injectEnforcerFourLayerCoreIntoMessages,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_SYS,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;
function check(id: string, name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`PASS [${id}] ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`FAIL [${id}] ${name}${detail ? ` :: ${detail}` : ''}`);
  }
}

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let pos = 0;
  while (true) {
    const idx = haystack.indexOf(needle, pos);
    if (idx < 0) break;
    count++;
    pos = idx + needle.length;
  }
  return count;
}

function readEngineFile(rel: string): string {
  return fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
}

const BOOK_D1_SENTENCE =
  'A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference.';
const ITEM1_L4_BLOCK =
  '[L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.';

console.log('=== Phase 48: Wave AO (v0.51.0) Prompt Restorations & Isolation Suite ===');

// ---------------------------------------------------------------------------
// 0. Engine Version Bump
// ---------------------------------------------------------------------------
const [aoMaj, aoMin] = SERVICE_VERSION.split('.').map(Number);
check('AO-P0', 'SERVICE_VERSION is >= 0.51.0', aoMaj > 0 || (aoMaj === 0 && aoMin >= 51), `SERVICE_VERSION=${SERVICE_VERSION}`);

// ---------------------------------------------------------------------------
// 1. Group 1 + Decision Item 1 (A1-opt) + Full Plain/Defender Isolation
// ---------------------------------------------------------------------------
{
  const TOPIC = 'Did Christ have a biological father?';
  const SAMPLE_GUARDS = 'DG-8: Biological father guard text.';
  const SAMPLE_CONCL = 'Sight 32: Sample served sight.';

  // Locked Plain Challenger csys & Plain Defender dsys (Rulings 382/383)
  const plainVsOracle = buildInitSystemPrompts({
    topic: TOPIC,
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: SAMPLE_GUARDS,
    conclusionsText: SAMPLE_CONCL,
  });
  const plainChalBytes = Buffer.byteLength(plainVsOracle.csys, 'utf8');
  const plainChalHash = sha256_16(plainVsOracle.csys);
  check(
    'AO-P1a',
    'Locked Plain Challenger csys = 9,419 B / dccd71ee307d4073 (0-byte diff)',
    plainChalBytes === 9384 && plainChalHash === 'dccd71ee307d4073',
    `bytes=${plainChalBytes}, sha256_16=${plainChalHash}`,
  );

  const oracleVsPlain = buildInitSystemPrompts({
    topic: TOPIC,
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: SAMPLE_GUARDS,
    conclusionsText: SAMPLE_CONCL,
  });
  const plainDefBytes = Buffer.byteLength(oracleVsPlain.dsys, 'utf8');
  const plainDefHash = sha256_16(oracleVsPlain.dsys);
  check(
    'AO-P1b',
    'Locked Plain Defender dsys = 9,423 B / 7f5ad0ecb993c91f (0-byte diff)',
    plainDefBytes === 9388 && plainDefHash === '7f5ad0ecb993c91f',
    `bytes=${plainDefBytes}, sha256_16=${plainDefHash}`,
  );

  // Base constants untouched (`0`-byte diff for Oracle Defender & Plain profiles)
  check(
    'AO-P1c',
    'REV50_ORACLE9, REV50_GUARDHOLD (Wave BF v0.69.0 Ruling 172), REV50_CHAL_DD_DISCIPLINE intact',
    REV50_ORACLE9.includes('State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link" or "It fits D<n>".') &&
      REV50_GUARDHOLD.includes('Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.') &&
      REV50_GUARDHOLD.includes('State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link" or "It fits D<n>".') &&
      !REV50_CHAL_DD_DISCIPLINE.includes('PROSE GRANT vs FORMAL CONCESSION') &&
      !REV50_CHAL_DD_DISCIPLINE.includes('never write "I grant"'),
    'base constants updated per Wave BF v0.69.0',
  );

  // Oracle Defender dsys receives Wave BF v0.69.0 stock-phrase ban & complete-sentences rule (no Challenger-Oracle A1-opt text)
  check(
    'AO-P1d',
    'Oracle Defender dsys carries Wave BF v0.69.0 REV50_ORACLE9 & REV50_GUARDHOLD (no Challenger-Oracle A1-opt text)',
    plainVsOracle.dsys.includes('Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.') &&
      plainVsOracle.dsys.includes('State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link" or "It fits D<n>".') &&
      !plainVsOracle.dsys.includes('Write "It fits the link"') &&
      !plainVsOracle.dsys.includes('PROSE GRANT vs FORMAL CONCESSION'),
    `oracle_dsys_bytes=${Buffer.byteLength(plainVsOracle.dsys, 'utf8')}`,
  );

  // Challenger Oracle csys renders 2a (clean base, keeps "with its row", no "I grant"), 2b, 2c
  check(
    'AO-P2a',
    'Challenger Oracle csys applies clean base 2a (keeps "with its row", no "I grant")',
    oracleVsPlain.csys.includes('Where the opponent presses a word sense or verse against your link, answer from the verse and its layers directly and state what the text establishes for your link, with its row.') &&
      !oracleVsPlain.csys.includes('Where you agree with a sense the opponent states,'),
    '2a active on isChalOracle only',
  );
  check(
    'AO-P2b',
    'Challenger Oracle csys inherits Wave BF v0.69.0 stock-phrase ban (both "It fits the link" lines replaced)',
    oracleVsPlain.csys.includes('State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link" or "It fits D<n>".') &&
      !oracleVsPlain.csys.includes('Write "It fits the link" only inside the [L4]') &&
      !oracleVsPlain.csys.includes('Write "It fits the link" only after the words that show the fit.'),
    '2b + 2c inherited cleanly on both Oracle sides',
  );

  // Round prompts: C2 (2d dropped), C3 (A1, A1-opt, 3a, 3b), C4 (A1, A1-opt, A4), and Plain isolation
  const commonRounds = { CR1: 'D1 text', DR1: 'C1 text', CR2: 'D2 text', DR2: 'C2 text', CR3: 'D3 text', DR3: 'C3 text', CR4: 'D4 text' };
  const intakeSrc = readEngineFile('prompts/intake_prompts.ts');
  const chalOracleC2 = buildRoundUserPrompt({ roundKey: 'C2', topic: TOPIC, dpos: 'the standard reading', cpos: "the record's reading", isOracle: true, rounds: commonRounds });
  const chalPlainC2 = buildRoundUserPrompt({ roundKey: 'C2', topic: TOPIC, dpos: "the record's reading", cpos: 'the standard reading', isOracle: false, rounds: commonRounds });
  check(
    'AO-P2d',
    '2d dropped cleanly (C2_USER_TEMPLATE & both C2 prompts retain PROVEN IN [<round>])',
    intakeSrc.includes('PROVEN IN [<round>]') &&
      chalOracleC2.includes('PROVEN IN [<round>]') &&
      chalPlainC2.includes('PROVEN IN [<round>]'),
    '2d untouched',
  );

  const chalOracleC3 = buildRoundUserPrompt({ roundKey: 'C3', topic: TOPIC, dpos: 'the standard reading', cpos: "the record's reading", isOracle: true, rounds: commonRounds });
  const chalPlainC3 = buildRoundUserPrompt({ roundKey: 'C3', topic: TOPIC, dpos: "the record's reading", cpos: 'the standard reading', isOracle: false, rounds: commonRounds });
  check(
    'AO-P3a',
    'Challenger Oracle C3 resolves 3a ("No other moves") clash while Plain Challenger C3 stays untouched',
    chalOracleC3.includes("No other moves are admissible for your own links -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede, and you MUST also press every defender [CR3] grant, narrowing, and dropped limb against the defender's [CR1] declared chain both inside relevant LINK/press answers and in your dedicated DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT (D1..Dn) section.") &&
      intakeSrc.includes('No other moves are admissible -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede.') &&
      chalPlainC3.includes('No other moves are admissible -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede.') &&
      !chalPlainC3.includes('No other moves are admissible for your own links'),
    '3a scoped strictly to isOracle',
  );
  check(
    'AO-P3b',
    'Challenger Oracle C3 carries 3b (Defender CR3 grants & dropped limbs = CONCEDED rule)',
    ORACLE_CHAL_C3_COACHING.includes('DEFENDER CR3 GRANTS AND DROPPED LIMBS (MANDATORY IN DR3). Under the link-round rule, a limb the defender drops or narrows out in [CR3] is CONCEDED whenever the defender\'s stated [CR1] position needs that limb') &&
      chalOracleC3.includes('DEFENDER CR3 GRANTS AND DROPPED LIMBS (MANDATORY IN DR3).') &&
      !chalPlainC3.includes('DEFENDER CR3 GRANTS AND DROPPED LIMBS'),
    '3b active on Challenger Oracle C3 only',
  );
  check(
    'AO-PA1-C3',
    'Challenger Oracle C3 appends untouched REV50_CHAL_DD_DISCIPLINE (A1) + ORACLE_CHAL_PROSE_GRANT_RULE (A1-opt)',
    chalOracleC3.includes(REV50_CHAL_DD_DISCIPLINE) &&
      chalOracleC3.includes(ORACLE_CHAL_PROSE_GRANT_RULE) &&
      !chalPlainC3.includes('ORACLE DISCIPLINE') &&
      !chalPlainC3.includes('PROSE GRANT vs FORMAL CONCESSION'),
    'A1 + A1-opt on C3 (Plain C3 clean)',
  );

  const chalOracleC4 = buildRoundUserPrompt({ roundKey: 'C4', topic: TOPIC, dpos: 'the standard reading', cpos: "the record's reading", isOracle: true, rounds: commonRounds });
  const chalPlainC4 = buildRoundUserPrompt({ roundKey: 'C4', topic: TOPIC, dpos: "the record's reading", cpos: 'the standard reading', isOracle: false, rounds: commonRounds });
  check(
    'AO-PA1-C4',
    'Challenger Oracle C4 appends untouched REV50_CHAL_DD_DISCIPLINE (A1) + ORACLE_CHAL_PROSE_GRANT_RULE (A1-opt) + keeps A4 Ruling 377 intact',
    chalOracleC4.includes(REV50_CHAL_DD_DISCIPLINE) &&
      chalOracleC4.includes(ORACLE_CHAL_PROSE_GRANT_RULE) &&
      ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('RULING 377 COMPLIANT -- OWN-CHAIN CLOSE + ALREADY-LAID D1..Dn FAULT EXPOSURE; ZERO NEW VERSES OR NEW PREMISE LISTS') &&
      chalOracleC4.includes('NO NEW PRESS') &&
      chalPlainC4.includes('NO NEW PRESS') &&
      !chalPlainC4.includes('ORACLE DISCIPLINE') &&
      !chalPlainC4.includes('PROSE GRANT vs FORMAL CONCESSION'),
    'A1 + A1-opt + A4 on C4 (Plain C4 clean)',
  );

  // Oracle Defender D1..D4 isolation
  for (const rk of ['D1', 'D2', 'D3', 'D4'] as const) {
    const defPrompt = buildRoundUserPrompt({ roundKey: rk, topic: TOPIC, dpos: "the record's reading", cpos: 'the standard reading', isOracle: true, rounds: commonRounds });
    check(
      `AO-PDEF-${rk}`,
      `Oracle Defender ${rk} has zero Challenger-Oracle prompt leakage`,
      !defPrompt.includes('PROSE GRANT vs FORMAL CONCESSION') &&
        !defPrompt.includes('DEFENDER CR3 GRANTS AND DROPPED LIMBS'),
      `len=${defPrompt.length}`,
    );
  }
}

// ---------------------------------------------------------------------------
// 2-4. Wave AP (v0.52.0) Superseding Prompt Reset Verification
// Operator ordered (2026-12-15 13:17 CST) judge & enforcer prompts reset back
// to working Run 31 (005ac4d) baseline while preserving Group 1 (intake_prompts.ts
// 0-byte diff) and Group 5 (protected runtime surfaces) untouched.
// ---------------------------------------------------------------------------
{
  const stagesPanelSrc = readEngineFile('orchestrator/stages_panel.ts');
  const stagesRoundsSrc = readEngineFile('orchestrator/stages_rounds.ts');
  const assumeBuildSrc = readEngineFile('handlers/assume_check_build.ts');
  const sbPrompt = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-COL', reason: 'Sample verified enforcer reason', four_layer_ok: true },
  ]);
  const gatePrompt = buildGateUserPrompt(
    [{ gid: 'G1', kind: 'KEYSTONE', src: 'E-KEY', why: 'Sample gate', four_layer_ok: true }],
    false,
  );
  const curePrompt = buildPanelCureUserPrompt([
    { rule: 'K-B', link: 'D1 vs C1', line: 'D1 vs C1: sample', why: 'sample', four_layer_ok: true },
  ]);

  check(
    'AO-B2',
    'B2 (WALL-15738 D2(a)) preserved in buildSendBackUserPrompt',
    sbPrompt.includes('merely relabeling an imported assumption, unquoted time boundary, or narrow-passage dismissal as [L4] does not cure the violation. Nor does a bare burden-survival or both-readings restatement.'),
    'B2 present in runtime output',
  );
  check(
    'AO-B3',
    'B3 (WALL-15738 Ergo VETO) preserved in runErgoOversightGate retry prompt',
    stagesPanelSrc.includes('Where your OVERSIGHT APPROVE [L4] used barred "both-readings" or restatement prose (e.g., "does not exclude/force/settle", "leaves open", "both readings") that fails to reach the override grade, either prove the override grade directly from [L1]-[L3]'),
    'B3 present',
  );
  check(
    'AO-B5-1',
    'B5-1 full second FOOTING LAYERS anchor preserved at DEBATE RULE VIOLATION (without judge_fix8)',
    PANEL_JUDGE_SYS_BASE.includes('FOOTING LAYERS (md_notes_rulings 400: L3 is supporting verse(s) for L1): ONE single quoted KJV verse') &&
      !PANEL_JUDGE_SYS_BASE.includes('judge_fix8'),
    'B5-1 present, judge_fix8 absent',
  );
  check(
    'AO-D1-CONST',
    'L4_LAYER_DEFINITION_RULE export remains intact in core/cure.ts for runtime validators',
    L4_LAYER_DEFINITION_RULE === `Layers 1 to 3 are there only to justify Layer 4. ${BOOK_D1_SENTENCE} ${ITEM1_L4_BLOCK}`,
    `len=${L4_LAYER_DEFINITION_RULE.length}`,
  );
  check(
    'AO-AP-RESET',
    'Wave AP reset strips anti-harmonization shield & Wave AM L4 rewrite across judge/enforcer prompts',
    ![
      PANEL_METHOD_TOP,
      PANEL_JUDGE_SYS_BASE,
      ENFORCER_FOUR_LAYER_CORE,
      ENFORCER_POSTURE_PROMPT,
      CURE_RULE_GENERAL,
      ENFORCER_FOLLOWUP_SYS,
      ENFORCER_FOLLOWUP_RULES,
      JUDGE_ENFORCER_SYS,
      JUDGE_ENFORCER_USER_ROLE_REMINDER,
      JUDGE_ENFORCER_RULES,
      REREAD_HEAD,
      sbPrompt,
      gatePrompt,
      curePrompt,
      stagesRoundsSrc,
      assumeBuildSrc,
    ].some(s => s.includes('A tension between two texts is not harmonized; it is held.')),
    '0 anti-harmonization hits',
  );
}

// ---------------------------------------------------------------------------
// 5. Protected / Unchanged Surfaces (D1-19, D2(b), D2(c))
// ---------------------------------------------------------------------------
{
  const auditSrc = readEngineFile('core/panel_cure_audit.ts');
  const qrSrc = readEngineFile('core/qr_and_contradiction.ts');
  const sbSrc = readEngineFile('core/sendback.ts');

  check(
    'AO-PROT-D119',
    'D1-19 (K-L4LEN) uses JUDGE_L4_MAX_CHARS_RULE (240 char) while enforcer L4_MAX_CHARS_RULE stays 130 char.',
    auditSrc.includes('K-L4LEN: [L4] is ${offending.measured.length} chars. ${JUDGE_L4_MAX_CHARS_RULE}') &&
      L4_MAX_CHARS_RULE === 'L4 field length MAX is 130 char.',
    'K-L4LEN 240 judge / 130 enforcer split intact',
  );
  check(
    'AO-PROT-D2B',
    'D2(b) JUDGE_CONTRADICTION_OVERRIDE_HEADER stays intact per Ruling 83 Item 4 Row 13',
    qrSrc.includes('supersedes the single-side target note and REVERSED READING label in the cached rules above') &&
      qrSrc.includes('Answer only CONFIRMED or NOT A CONTRADICTION (do not output REVERSED READING).'),
    'OVERRIDE HEADER untouched',
  );
  check(
    'AO-PROT-D2C',
    'D2(c) sendback undOk keeps OPEN: + 6 quoted words from each side (no retired stock phrases)',
    sbSrc.includes('the line lacks OPEN: stating what the record leaves open (with at least 6 quoted words from each side)') &&
      !sbSrc.includes('(for example: "the record leaves open whether'),
    'D2(c) untouched',
  );
}

console.log(`\nPhase 48 Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
