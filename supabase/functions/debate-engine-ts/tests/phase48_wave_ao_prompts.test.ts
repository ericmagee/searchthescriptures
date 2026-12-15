/**
 * Phase 48 (`Wave AO Prompts`, `debate-engine-ts v0.51.0`):
 * Comprehensive verification of ALL operator-approved Wave AO prompt restorations
 * (`reports/WAVE_AO_PROMPT_REVIEW.md`, `Ruling 77` approved 2026-12-15 10:36 CST;
 * Decision Items 1, 2, and 3 ALL = KEEP; Claude S1 PASS `WALL-15746`/`WALL-15748`):
 *  - Version bump `SERVICE_VERSION === '0.51.0'`.
 *  - Group 1 (`prompts/intake_prompts.ts` + Decision Item 1 `A1-opt`):
 *    `A1`, `A1-opt`, `2a`, `2b`, `2c`, `3a`, `3b`, `A4`, plus runtime-rendered
 *    isolation proving `0`-byte diff on locked `Plain Challenger csys` (`9,419 B /
 *    4ca698a297489964`), `Plain Defender dsys` (`9,423 B / f096a873c504f612`),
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
check('AO-P0', 'SERVICE_VERSION bumped cleanly to 0.51.0', SERVICE_VERSION === '0.51.0', `SERVICE_VERSION=${SERVICE_VERSION}`);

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
    'Locked Plain Challenger csys = 9,419 B / 4ca698a297489964 (0-byte diff)',
    plainChalBytes === 9419 && plainChalHash === '4ca698a297489964',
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
    'Locked Plain Defender dsys = 9,423 B / f096a873c504f612 (0-byte diff)',
    plainDefBytes === 9423 && plainDefHash === 'f096a873c504f612',
    `bytes=${plainDefBytes}, sha256_16=${plainDefHash}`,
  );

  // Base constants untouched (`0`-byte diff for Oracle Defender & Plain profiles)
  check(
    'AO-P1c',
    'REV50_ORACLE9, REV50_GUARDHOLD, REV50_CHAL_DD_DISCIPLINE untouched',
    REV50_ORACLE9.includes('Write "It fits the link" only inside the [L4], after the layers.') &&
      REV50_GUARDHOLD.includes('Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.') &&
      REV50_GUARDHOLD.includes('Write "It fits the link" only after the words that show the fit.') &&
      !REV50_CHAL_DD_DISCIPLINE.includes('PROSE GRANT vs FORMAL CONCESSION') &&
      !REV50_CHAL_DD_DISCIPLINE.includes('never write "I grant"'),
    'base constants 100% intact',
  );

  // Oracle Defender dsys receives untouched REV50_ORACLE9 & REV50_GUARDHOLD
  check(
    'AO-P1d',
    'Oracle Defender dsys has 0-byte diff (no Challenger-Oracle 2a/2b/2c or A1-opt text)',
    plainVsOracle.dsys.includes('Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.') &&
      plainVsOracle.dsys.includes('Write "It fits the link" only inside the [L4], after the layers.') &&
      plainVsOracle.dsys.includes('Write "It fits the link" only after the words that show the fit.') &&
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
    'Challenger Oracle csys applies 2b and 2c (replaces both "It fits the link" stock lines)',
    oracleVsPlain.csys.includes('State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link".') &&
      oracleVsPlain.csys.includes('State the fit in your own words from the layers; never use the stock phrase "It fits the link".') &&
      !oracleVsPlain.csys.includes('Write "It fits the link" only inside the [L4]') &&
      !oracleVsPlain.csys.includes('Write "It fits the link" only after the words that show the fit.'),
    '2b + 2c active on isChalOracle only',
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
    chalOracleC3.includes("No other moves are admissible for your own links -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede, and inside each relevant LINK block and press answer you also press the defender's [CR3] grants, narrowings, and dropped limbs against the defender's [CR1] declared chain.") &&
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
      ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('RULING 377 COMPLIANT -- ZERO NEW PRESSES OR CHARGES AGAINST D1..Dn') &&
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
// 2. Group 2 + Decision Item 2 (B1-1..B1-12 incl. 1b..5b, 7b, 8b; B2, B3, B4)
// ---------------------------------------------------------------------------
{
  const stagesPanelSrc = readEngineFile('orchestrator/stages_panel.ts');
  const stagesRoundsSrc = readEngineFile('orchestrator/stages_rounds.ts');
  const assumeBuildSrc = readEngineFile('handlers/assume_check_build.ts');

  check(
    'AO-B1-1',
    'B1-1 + B1-1b restored in ENFORCER_FOLLOWUP_RULES (panel_prompts.ts)',
    ENFORCER_FOLLOWUP_RULES.includes(
      'Verify every verse-bound quote stands verbatim in the verse named, and state what those layers establish and why the grade follows (never bare bar-restating prose, never dropping 1-2 bare words and jumping straight to a verdict).',
    ),
    'B1-1 + B1-1b present',
  );
  check(
    'AO-B1-2',
    'B1-2 + B1-2b restored in JUDGE_ENFORCER_USER_ROLE_REMINDER (panel_prompts.ts)',
    JUDGE_ENFORCER_USER_ROLE_REMINDER.includes(
      'to both sides alike; state what those layers establish and why the grade follows -- never bare bar-restating prose or bare-word verdict jumps, and every verse-bound quote must stand verbatim in the verse named.',
    ),
    'B1-2 + B1-2b present',
  );
  check(
    'AO-B1-3',
    'B1-3 + B1-3b restored in JUDGE_ENFORCER_RULES (panel_prompts.ts)',
    JUDGE_ENFORCER_RULES.includes(
      'Verify every verse-bound quote stands verbatim in the verse named, and state what those layers establish and why the right grade follows -- NEVER drop 1-2 bare words and jump straight to a verdict, and NEVER restate the evidentiary bar.',
    ),
    'B1-3 + B1-3b present',
  );
  check(
    'AO-B1-4',
    'B1-4 + B1-4b restored in REREAD_HEAD (panel_prompts.ts)',
    REREAD_HEAD.includes(
      'Verify every verse-bound quote stands verbatim in the verse named, and state what those layers establish and why the grade follows -- never bare bar-restating prose or bare-word verdict jumps.',
    ),
    'B1-4 + B1-4b present',
  );
  check(
    'AO-B1-5',
    'B1-5 + B1-5b restored in runErgoOversightGate APPROVE template (stages_panel.ts)',
    stagesPanelSrc.includes(
      '| [L4] <${L4_MAX_CHARS_RULE} Never boilerplate like "limits hold"; state what [L1]-[L3] establish from the record.>',
    ),
    'B1-5 + B1-5b present',
  );
  check(
    'AO-B1-6',
    'B1-6 restored in runErgoOversightGate VETO template (stages_panel.ts)',
    stagesPanelSrc.includes('| [L4] <${L4_MAX_CHARS_RULE} State why the primary override fails.>'),
    'B1-6 present',
  );
  check(
    'AO-B1-7',
    'B1-7 + B1-7b + D1-16 restored in E_SYN_RULES (stages_rounds.ts)',
    stagesRoundsSrc.includes(
      `${BOOK_D1_SENTENCE} ${ITEM1_L4_BLOCK} Verify every verse-bound quote stands verbatim in the verse named, explaining why the grade follows (never bare bar-restating prose or bare-word verdict jumps).`,
    ),
    'B1-7 + B1-7b + D1-16 present',
  );
  check(
    'AO-B1-8',
    'B1-8 + B1-8b + D1-17 restored in CLOSE_ENFORCER_FOUR_LAYER_APPENDIX (stages_rounds.ts)',
    stagesRoundsSrc.includes(
      `${BOOK_D1_SENTENCE} ${ITEM1_L4_BLOCK} Verify every verse-bound quote stands verbatim in the verse named, explaining why the contradiction holds or fails (never bare bar-restating prose or bare-word verdict jumps).`,
    ),
    'B1-8 + B1-8b + D1-17 present',
  );
  check(
    'AO-B1-9',
    'B1-9 restored in ASSUME_CHECK_PROMPT (assume_check_build.ts)',
    assumeBuildSrc.includes("BARRED_L4_PHRASES_TEXT +\n  ' ([L4]: never merely restating the evidentiary bar.) A tension between two texts is not harmonized; it is held."),
    'B1-9 present',
  );
  check(
    'AO-B1-10',
    'B1-10 restored in TASK 2 PRESS-CHECK / PFT (assume_check_build.ts)',
    assumeBuildSrc.includes("BARRED_L4_PHRASES_TEXT +\n        ' ([L4]: never restating the evidentiary bar.) A tension between two texts is not harmonized; it is held."),
    'B1-10 present',
  );
  check(
    'AO-B1-11',
    'B1-11 restored in groundSendBackCandidatesWithEnforcer (stages_panel.ts)',
    stagesPanelSrc.includes('`${BARRED_L4_PHRASES_TEXT} ([L4]: never restating the evidentiary bar.)\\n`'),
    'B1-11 present',
  );
  check(
    'AO-B1-12',
    'B1-12 restored in JCC_FOUR_LAYER_APPENDIX (stages_panel.ts)',
    stagesPanelSrc.includes('`${BARRED_L4_PHRASES_TEXT} ([L4]: never restating the evidentiary bar.) A tension between two texts is not harmonized; it is held.`'),
    'B1-12 present',
  );

  // B2 (runtime buildSendBackUserPrompt)
  const sbPrompt = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-COL', reason: 'Sample verified enforcer reason', four_layer_ok: true },
  ]);
  check(
    'AO-B2',
    'B2 (WALL-15738 D2(a)) restored in buildSendBackUserPrompt',
    sbPrompt.includes('merely relabeling an imported assumption, unquoted time boundary, or narrow-passage dismissal as [L4] does not cure the violation. Nor does a bare burden-survival or both-readings restatement.'),
    'B2 present in runtime output',
  );

  // B3 (Ergo VETO clause)
  check(
    'AO-B3',
    'B3 (WALL-15738 Ergo VETO) restored in runErgoOversightGate retry prompt',
    stagesPanelSrc.includes('Where your OVERSIGHT APPROVE [L4] used barred "both-readings" or restatement prose (e.g., "does not exclude/force/settle", "leaves open", "both readings") that fails to reach the override grade, either prove the override grade directly from [L1]-[L3]'),
    'B3 present',
  );

  // B4 (Oversight Check 1)
  check(
    'AO-B4',
    'B4 (WALL-15738 D1 Check 1) restored in runErgoOversightGate Check 1',
    stagesPanelSrc.includes('1. Does the Primary Enforcer [L4] step stand on at least two lower layers shown on the line, each linked to the inference, strictly from the DEBATE ROUNDS record without importing any unstated scope or reading?'),
    'B4 present',
  );
}

// ---------------------------------------------------------------------------
// 3. Group 3 (B5-1..B5-5 in PANEL_JUDGE_SYS_BASE)
// ---------------------------------------------------------------------------
{
  check(
    'AO-B5-1',
    'B5-1 restores full second FOOTING LAYERS anchor at DEBATE RULE VIOLATION (without judge_fix8)',
    PANEL_JUDGE_SYS_BASE.includes(
      'On every COLLISION POINTS line you grade DEFENDER LINK BROKEN or CHALLENGER LINK BROKEN, exhibit on that line itself at least two lower layers of DIFFERENT kinds, read by FOOTING LAYERS (md_notes_rulings 400). FOOTING LAYERS (md_notes_rulings 400: L3 is supporting verse(s) for L1): ONE single quoted KJV verse given with its book, chapter and verse is [L1] (never multiple verses stacked under [L1]); a named Hebrew or Greek word standing in that [L1] verse given with its meaning is [L2]; every further supporting KJV verse quoted with its book, chapter and verse after that [L1] verse (same chapter or other passages) is [L3], whether or not it is tagged. A reference with no quotation adds no layer. A tag alone makes no layer, and relabelling a verse in a judgment does not change what the block shows. A BROKEN line without them is a DEBATE RULE VIOLATION.',
    ) &&
      !PANEL_JUDGE_SYS_BASE.includes('read by FOOTING LAYERS above (md_notes_rulings 400)') &&
      !PANEL_JUDGE_SYS_BASE.includes('judge_fix8'),
    'B5-1 present, judge_fix8 absent',
  );

  const burdenCount = countOccurrences(
    PANEL_JUDGE_SYS_BASE,
    '(the burden rule, the same in every round: a load-bearing [L4] counts only when it exhibits at least two prior layers shown on the line, each linked to the inference; fewer floats and carries zero weight)',
  );
  check(
    'AO-B5-23',
    'B5-2 & B5-3 restore ", each linked to the inference" in both burden-rule parentheticals',
    burdenCount === 2,
    `count=${burdenCount}`,
  );

  const supportedCount = countOccurrences(
    PANEL_JUDGE_SYS_BASE,
    "A link whose block exhibits at least two prior layers of footing, each linked to the inference, with no borrowed step, is SUPPORTED and is not counted, even when no cited verse states the link's conclusion in words: an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test, which is never applied.",
  );
  check(
    'AO-B5-45',
    'B5-4 & B5-5 restore ", each linked to the inference" in both SUPPORTED-link sentences',
    supportedCount === 2,
    `count=${supportedCount}`,
  );
}

// ---------------------------------------------------------------------------
// 4. Group 4 + Decision Item 3 (D1-1..D1-17 + 4 shared sites)
// ---------------------------------------------------------------------------
{
  check(
    'AO-D1-CONST',
    'L4_LAYER_DEFINITION_RULE places book D1 sentence directly ahead of untouched Item 1 block',
    L4_LAYER_DEFINITION_RULE === `Layers 1 to 3 are there only to justify Layer 4. ${BOOK_D1_SENTENCE} ${ITEM1_L4_BLOCK}`,
    `len=${L4_LAYER_DEFINITION_RULE.length}`,
  );

  // Verify runtime propagation across panel_prompts interpolated sites (D1-8..D1-15 + 4 shared sites)
  const gatePrompt = buildGateUserPrompt(
    [{ gid: 'G1', kind: 'KEYSTONE', src: 'E-KEY', why: 'Sample gate', four_layer_ok: true }],
    false,
  );
  const sbPrompt = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-COL', reason: 'Sample verified enforcer reason', four_layer_ok: true },
  ]);
  const curePrompt = buildPanelCureUserPrompt([
    { rule: 'K-B', link: 'D1 vs C1', line: 'D1 vs C1: sample', why: 'sample', four_layer_ok: true },
  ]);
  const closeNorm = String(
    injectEnforcerFourLayerCoreIntoMessages([
      {
        role: 'system',
        content: 'plus a grounded one-sentence statement explaining why both cannot be true or why they can',
      },
    ])[0]?.content || '',
  );
  const renderedD1Surfaces: Array<[string, string]> = [
    ['ENFORCER_FOUR_LAYER_CORE (D1-8)', ENFORCER_FOUR_LAYER_CORE],
    ['normalizeCloseEnforcerFourLayerPrompt (D1-9)', closeNorm],
    ['ENFORCER_POSTURE_PROMPT (D1-10)', ENFORCER_POSTURE_PROMPT],
    ['CURE_RULE_GENERAL (D1-11)', CURE_RULE_GENERAL],
    ['ENFORCER_FOLLOWUP_SYS (D1-12)', ENFORCER_FOLLOWUP_SYS],
    ['JUDGE_ENFORCER_SYS (D1-13)', JUDGE_ENFORCER_SYS],
    ['buildSendBackUserPrompt (D1-14)', sbPrompt],
    ['buildGateUserPrompt (D1-15)', gatePrompt],
    ['PANEL_METHOD_TOP (Decision 3 site 1)', PANEL_METHOD_TOP],
    ['JUDGE_ENFORCER_USER_ROLE_REMINDER (Decision 3 site 2)', JUDGE_ENFORCER_USER_ROLE_REMINDER],
    ['REREAD_HEAD (Decision 3 site 3)', REREAD_HEAD],
    ['buildPanelCureUserPrompt (Decision 3 site 4)', curePrompt],
  ];
  for (const [label, text] of renderedD1Surfaces) {
    check(
      `AO-D1-${label.split(' ')[0]}`,
      `${label} carries D1 book sentence + Item 1 block`,
      text.includes(BOOK_D1_SENTENCE) && text.includes(ITEM1_L4_BLOCK),
      'D1 + Item 1 present',
    );
  }

  // Verify D1-1..D1-7 sites interpolate L4_LAYER_DEFINITION_RULE
  const qrSrc = readEngineFile('core/qr_and_contradiction.ts');
  const acSrc = readEngineFile('handlers/assume_check_build.ts');
  const spSrc = readEngineFile('orchestrator/stages_panel.ts');
  check(
    'AO-D1-1to7',
    'D1-1..D1-7 runtime sites interpolate shared L4_LAYER_DEFINITION_RULE',
    qrSrc.includes('L4_LAYER_DEFINITION_RULE') &&
      countOccurrences(acSrc, 'L4_LAYER_DEFINITION_RULE') >= 3 &&
      countOccurrences(spSrc, '${L4_LAYER_DEFINITION_RULE}') >= 4,
    `qr=ok, ac=${countOccurrences(acSrc, 'L4_LAYER_DEFINITION_RULE')}, sp=${countOccurrences(spSrc, '${L4_LAYER_DEFINITION_RULE}')}`,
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
    'D1-19 (K-L4LEN) stays strictly L4 field length MAX is 130 char. (Ruling 75)',
    auditSrc.includes('K-L4LEN: [L4] is ${offending.measured.length} chars. ${L4_MAX_CHARS_RULE}') &&
      L4_MAX_CHARS_RULE === 'L4 field length MAX is 130 char.',
    'K-L4LEN untouched',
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
