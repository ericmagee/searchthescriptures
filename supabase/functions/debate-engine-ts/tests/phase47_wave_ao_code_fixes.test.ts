/**
 * Phase 47 (`Wave AO Code-Only`, `BUG-R35-1..5`, ZERO prompt edits per `Ruling 77`):
 * Comprehensive offline verification & REAL Run 35 stored-artifact replay suite:
 *  - `BUG-R35-1`: `core/panel_pipeline.ts` (`runCureEvaluate`) preserves grounded `K-SU` `CHANGE TO`
 *    rewrites whose prose mentions `RETRACTED` (real Run 35 `qwen4max 88236`) without overwriting
 *    with a bare synthetic retraction stub, while genuine bare `RETRACTED` replies still apply
 *    `buildSyntheticRetractionLine` cleanly.
 *  - `BUG-R35-2`: `core/sendback.ts` (`isSameGradeEnforcerDisagree`) suppresses redundant same-grade
 *    `E-PREM DISAGREE -- RIGHT: SPARED` overrides on real Run 35 `sol62` rows `88275`, `88276`, `88446`
 *    (`CONCEDED LINKS: 0`) while letting genuine grade-changing `E-PREM` overrides (`0 -> CONCEDED` /
 *    `UNEXHIBITED` / `VOID`, or `N>0 -> SPARED`) pass through cleanly.
 *  - `BUG-R35-3`: `orchestrator/stages_panel.ts` (`isDeterministicTallyRule`) returns `true` for
 *    direct `K-TALLY` (real Run 35 `qwen4max 88213..88215`), closing the `BUG-R34-6` residual, while
 *    keeping substantive rules (`K-SU`, `E-COL`, substantive `E-RECHK`) routed to `E-ERGO-OVERSIGHT`.
 *  - `BUG-R35-4`: `core/panel_cure_audit.ts` (`runDeterministicCureAudit`) clears negative Septuagint
 *    declarations on real Run 35 `chatgpt 1475` (`88271` `"No cited served-label error or Septuagint
 *    footing is reported."`) while still firing TRIAL `K-LXX` on affirmative Septuagint/LXX reliance.
 *  - `BUG-R35-5`: `orchestrator/stages_rounds.ts` (`sanitizeSynthesisDashes` + `auditSynthesisChecksSK`
 *    `S-J` leading-ellipsis strip + `stageSynthesis`) eliminates all `26` em dashes and `7` en dashes
 *    from real Run 35 `dr.synthesis` AND eliminates the Run 35 `S-J` false flag (`"... The line to
 *    David runs by"`) while still catching fabricated quotes and reverse/fake internal-ellipsis splices.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import { runCureEvaluate, runEnforcerAudit } from '../core/panel_pipeline.ts';
import { isSameGradeEnforcerDisagree } from '../core/sendback.ts';
import { isDeterministicTallyRule } from '../orchestrator/stages_panel.ts';
import {
  auditSynthesisChecksSK,
  sanitizeSynthesisDashes,
  stageSynthesis,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../../../..');
const RUN35_DIR = path.join(ROOT, 'inputs', 'run_ts35');

const enfs = JSON.parse(
  fs.readFileSync(path.join(RUN35_DIR, 'enforcer_log.json'), 'utf8'),
) as Array<Record<string, unknown>>;
const enfById = new Map<number, Record<string, unknown>>(
  enfs.map(r => [Number(r.id), r]),
);
const judgments = JSON.parse(
  fs.readFileSync(path.join(RUN35_DIR, 'debate_judgments.json'), 'utf8'),
) as Array<Record<string, unknown>>;
const rawDr = JSON.parse(
  fs.readFileSync(path.join(RUN35_DIR, 'debate_result.json'), 'utf8'),
) as Record<string, unknown> | Array<Record<string, unknown>>;
const dr35 = Array.isArray(rawDr) ? rawDr[0] : rawDr;

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` :: ${detail}` : ''}`);
  }
}

async function main() {
  console.log('=== Phase 47: Wave AO Code-Only Fixes (BUG-R35-1..5) + Run 35 Stored Replay ===');

  // ---------------------------------------------------------------------------
  // 1. BUG-R35-1: Grounded K-SU CHANGE TO rewrite vs bare RETRACTED (Run 35 88236)
  // ---------------------------------------------------------------------------
  console.log('\n--- AO-1: BUG-R35-1 (Grounded K-SU CHANGE TO preserved vs bare RETRACTED) ---');
  const row88236 = enfById.get(88236);
  check('Run 35 enforcer_log 88236 loaded from inputs/run_ts35', Boolean(row88236));
  const flagged88236 = String(row88236?.flagged_line || '');
  const resp88236 = String(row88236?.response_line || '');

  const baseRawFor88236 = [
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS:',
    flagged88236,
    'KEYSTONE: D6 -- STANDS',
    'WHICH HOLDS: DEFENDER',
    'RESULT: DEFENDER WINS',
  ].join('\n');

  const outcome88236: JudgeSeatOutcome = {
    seat: 'qwen4max',
    model: 'qwen/qwen4-max',
    raw_text: baseRawFor88236,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenge_standing: 'SELF-SUPPORTED',
    challenger_conceded_links: 0,
    drv_items: [
      {
        rule: 'K-SU',
        link: 'SENTENCE D1 vs C1',
        pair: 'D1 vs C1',
        line: flagged88236,
        why: 'K-SU: Matthew 1:25 quoted without joined Matthew 1:24',
        live: true,
        status: 'UNCURED',
      },
    ],
    drv_uncured: 1,
  };

  const rounds35 = {
    CR1: String(dr35.claude_r1 || ''),
    CR2: String(dr35.claude_r2 || ''),
    CR3: String(dr35.engine_r3 || ''),
    CR4: String(dr35.defender_r4 || ''),
    DR1: String(dr35.engine_r1 || ''),
    DR2: String(dr35.engine_r2 || ''),
    DR3: String(dr35.challenger_r3 || ''),
    DR4: String(dr35.challenger_r4 || ''),
  };
  const kjvMap88236 = new Map<string, string>([
    [
      'Matthew 1:18',
      'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
    ],
    [
      'Matthew 1:20',
      'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
    ],
    [
      'Matthew 1:24',
      'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
    ],
    [
      'Matthew 1:25',
      'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
    ],
    [
      'Luke 1:35',
      'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
    ],
    [
      'Genesis 21:2',
      'For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him.',
    ],
    [
      'Romans 1:3',
      'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    ],
  ]);

  const evalGrounded = runCureEvaluate(
    outcome88236,
    resp88236,
    { cure_trial_resend: false },
    rounds35,
    { kjvMap: kjvMap88236 },
  );

  const d1c1GroundedLine =
    evalGrounded.outcome.raw_text.split('\n').find(l => /^D1\s+vs\s+C1\b/i.test(l.trim())) || '';
  check(
    'AO-1a (Run 35 88236): grounded K-SU CHANGE TO rewrite cured with drv_uncured === 0',
    evalGrounded.outcome.drv_uncured === 0,
    `drv_uncured=${evalGrounded.outcome.drv_uncured} why=${String(evalGrounded.outcome.drv_items[0]?.why || '')}`,
  );
  check(
    'AO-1b (Run 35 88236): D1 vs C1 updated to UNDERDETERMINED with full [L1]/[L2]/[L3]/[L4]/OPEN: preserved (NOT bare stub)',
    /^D1\s+vs\s+C1\s*\(Matthew 1:18\):\s*UNDERDETERMINED\b/i.test(d1c1GroundedLine) &&
      /GROUND:\s*\[L1\]/i.test(d1c1GroundedLine) &&
      /\[L4\]/i.test(d1c1GroundedLine) &&
      /--\s*OPEN:/i.test(d1c1GroundedLine) &&
      !/retracted in the cure|retracted during cure/i.test(d1c1GroundedLine),
    `line=${d1c1GroundedLine.slice(0, 220)}`,
  );

  // Historical Run 31 edge cases (`#3597`/`#3599`):
  // (1) `CHANGE -- K-SU, D1 vs C1 ... GROUND: [L1]`
  // (2) `K-SU (SENTENCE D1 vs C1): CURED -- REGRADE: D1 vs C1 ... GROUND: [L1] ... RETRACTED`
  const r31ChangeReply = resp88236.replace(/^K-SU \(SENTENCE D1 vs C1\): CHANGE TO -- /i, 'CHANGE -- K-SU, ');
  const evalR31Change = runCureEvaluate(
    outcome88236,
    r31ChangeReply,
    { cure_trial_resend: false },
    rounds35,
    { kjvMap: kjvMap88236 },
  );
  const d1c1R31Line =
    evalR31Change.outcome.raw_text.split('\n').find(l => /^D1\s+vs\s+C1\b/i.test(l.trim())) || '';
  check(
    'AO-1d (Run 31 CHANGE -- K-SU control, #3597/#3599): grounded rewrite without literal "CHANGE TO" is preserved (NOT bare stub)',
    evalR31Change.outcome.drv_uncured === 0 &&
      /^D1\s+vs\s+C1\b.*:\s*UNDERDETERMINED\b/i.test(d1c1R31Line) &&
      /GROUND:\s*\[L1\]/i.test(d1c1R31Line) &&
      !/retracted in the cure|retracted during cure/i.test(d1c1R31Line),
    `line=${d1c1R31Line.slice(0, 200)}`,
  );

  const r31RegradeReply = resp88236.replace(/^K-SU \(SENTENCE D1 vs C1\): CHANGE TO -- /i, 'K-SU (SENTENCE D1 vs C1): CURED -- REGRADE: ');
  const evalR31Regrade = runCureEvaluate(
    outcome88236,
    r31RegradeReply,
    { cure_trial_resend: false },
    rounds35,
    { kjvMap: kjvMap88236 },
  );
  const d1c1RegradeLine =
    evalR31Regrade.outcome.raw_text.split('\n').find(l => /^D1\s+vs\s+C1\b/i.test(l.trim())) || '';
  check(
    'AO-1e (Run 31 CURED -- REGRADE: control, #3597/#3599): grounded REGRADE rewrite mentioning RETRACTED is preserved (NOT bare stub)',
    evalR31Regrade.outcome.drv_uncured === 0 &&
      /^D1\s+vs\s+C1\b.*:\s*UNDERDETERMINED\b/i.test(d1c1RegradeLine) &&
      /GROUND:\s*\[L1\]/i.test(d1c1RegradeLine) &&
      !/retracted in the cure|retracted during cure/i.test(d1c1RegradeLine),
    `line=${d1c1RegradeLine.slice(0, 200)}`,
  );

  // Positive control: genuine bare retraction (`K-SU (SENTENCE D1 vs C1): RETRACTED`) MUST still apply stub
  const evalBareRetract = runCureEvaluate(
    outcome88236,
    'K-SU (SENTENCE D1 vs C1): RETRACTED',
    { cure_trial_resend: false },
    rounds35,
    { kjvMap: kjvMap88236 },
  );
  const d1c1BareLine =
    evalBareRetract.outcome.raw_text.split('\n').find(l => /^D1\s+vs\s+C1\b/i.test(l.trim())) || '';
  check(
    'AO-1c (bare RETRACTED control): genuine bare retraction still flips broken D1 vs C1 to synthetic UNDERDETERMINED stub',
    evalBareRetract.outcome.drv_uncured === 0 &&
      /^D1\s+vs\s+C1\b.*:\s*UNDERDETERMINED\b/i.test(d1c1BareLine) &&
      /retracted during cure/i.test(d1c1BareLine) &&
      /POINT:\s*P1\b/i.test(d1c1BareLine),
    `line=${d1c1BareLine}`,
  );

  // ---------------------------------------------------------------------------
  // 2. BUG-R35-2: Same-grade E-PREM suppression (Run 35 88275, 88276, 88446)
  // ---------------------------------------------------------------------------
  console.log('\n--- AO-2: BUG-R35-2 (Same-grade E-PREM suppression on Run 35 88275, 88276, 88446) ---');
  for (const id of [88275, 88276, 88446]) {
    const row = enfById.get(id);
    check(`Run 35 enforcer_log ${id} loaded`, Boolean(row));
    const sg = isSameGradeEnforcerDisagree('E-PREM', undefined, row?.flagged_line, 'SPARED');
    check(
      `AO-2a (Run 35 ${id} ${String(row?.seat)} ${String(row?.item)}): same-grade E-PREM RIGHT: SPARED on CONCEDED LINKS: 0 is suppressed`,
      sg.suppress === true &&
        sg.norm_judge === 'SPARED' &&
        sg.norm_right === 'SPARED' &&
        String(sg.reason || '').includes('same-grade E-PREM'),
      JSON.stringify(sg),
    );
  }

  // End-to-end check through `runEnforcerAudit` on real Run 35 88275/88276/88446 replies
  const r88275 = enfById.get(88275)!;
  const r88276 = enfById.get(88276)!;
  const r88446 = enfById.get(88446)!;
  const enfEval = runEnforcerAudit(
    [],
    [
      { id: 'P4.1', seat: 'qwen4max', rule: 'E-PREM', line: String(r88275.flagged_line) },
      { id: 'P5.1', seat: 'qwen4max', rule: 'E-PREM', line: String(r88276.flagged_line) },
      { id: 'P175.1', seat: 'chatgpt', rule: 'E-PREM', line: String(r88446.flagged_line) },
    ],
    [
      `ENFORCER: ${String(r88275.response_line)}`,
      `ENFORCER: ${String(r88276.response_line)}`,
      `ENFORCER: ${String(r88446.response_line)}`,
    ].join('\n'),
    'ODV1-mxorgz5u-yd0c4qdo',
    'panel',
    undefined,
    { skipDeterministicScans: true, skipKs3Followup: true },
  );
  check(
    'AO-2b (end-to-end runEnforcerAudit): all 3 Run 35 same-grade E-PREM rows produce 0 disagreements queued for oversight/send-back',
    enfEval.disagreements.length === 0 &&
      enfEval.logs.length === 3 &&
      enfEval.logs.every(l => String(l.cure_reason || '').includes('same-grade E-PREM')),
    `disagreements=${enfEval.disagreements.length}, reasons=${enfEval.logs.map(l => l.cure_reason).join(' | ')}`,
  );

  // Negative controls: genuine grade-changing E-PREM overrides MUST NOT be suppressed!
  const genZeroToConceded = isSameGradeEnforcerDisagree('E-PREM', undefined, r88275.flagged_line, 'CONCEDED');
  const genZeroToUnex = isSameGradeEnforcerDisagree('E-PREM', undefined, r88275.flagged_line, 'UNEXHIBITED');
  const genZeroToVoid = isSameGradeEnforcerDisagree('E-PREM', undefined, r88275.flagged_line, 'VOID');
  const genOneToSpared = isSameGradeEnforcerDisagree(
    'E-PREM',
    undefined,
    'CONCEDED LINKS: 1 -- Premise 3 CONCEDED; Premises 1, 2, 4, 5, 6 SPARED.',
    'SPARED',
  );
  const genOneToConceded = isSameGradeEnforcerDisagree(
    'E-PREM',
    undefined,
    'CONCEDED LINKS: 1 -- Premise 3 CONCEDED; Premises 1, 2, 4, 5, 6 SPARED.',
    'CONCEDED',
  );
  const genMixedRight = isSameGradeEnforcerDisagree(
    'E-PREM',
    undefined,
    r88275.flagged_line,
    'PREMISE 1 CONCEDED, PREMISE 2 SPARED',
  );
  const genMixedOnConcededLine = isSameGradeEnforcerDisagree(
    'E-PREM',
    undefined,
    'PREMISE 1 -- CONCEDED -- dropped limb',
    'PREMISE 1 SPARED, PREMISE 2 CONCEDED',
  );
  const genExplicitZeroToConceded = isSameGradeEnforcerDisagree(
    'E-PREM',
    'CONCEDED LINKS: 0',
    'CONCEDED LINKS: 0 -- all SPARED',
    'CONCEDED',
  );
  const sameZeroPhraseRight = isSameGradeEnforcerDisagree(
    'E-PREM',
    'CONCEDED LINKS: 0',
    'CONCEDED LINKS: 0 -- all SPARED',
    'SPARED (0 conceded)',
  );
  check(
    'AO-2c (negative controls + #3598 AO-CODE-2): genuine grade-changing & mixed multi-premise E-PREM overrides pass through unsuppressed; explicit CONCEDED LINKS: 0 + SPARED (0 conceded) maps to SPARED',
    !genZeroToConceded.suppress &&
      !genZeroToUnex.suppress &&
      !genZeroToVoid.suppress &&
      !genOneToSpared.suppress &&
      !genOneToConceded.suppress &&
      !genMixedRight.suppress &&
      !genMixedOnConcededLine.suppress &&
      !genExplicitZeroToConceded.suppress &&
      genExplicitZeroToConceded.norm_judge === 'SPARED' &&
      sameZeroPhraseRight.suppress === true &&
      sameZeroPhraseRight.norm_judge === 'SPARED' &&
      sameZeroPhraseRight.norm_right === 'SPARED',
    JSON.stringify({
      genZeroToConceded,
      genZeroToUnex,
      genZeroToVoid,
      genOneToSpared,
      genOneToConceded,
      genMixedRight,
      genMixedOnConcededLine,
      genExplicitZeroToConceded,
      sameZeroPhraseRight,
    }),
  );

  // ---------------------------------------------------------------------------
  // 3. BUG-R35-3: Direct K-TALLY in isDeterministicTallyRule (Run 35 88213..88215)
  // ---------------------------------------------------------------------------
  console.log('\n--- AO-3: BUG-R35-3 (Direct K-TALLY bypasses E-ERGO-OVERSIGHT) ---');
  for (const id of [88213, 88214, 88215]) {
    const row = enfById.get(id);
    check(
      `AO-3a (Run 35 ${id}): isDeterministicTallyRule returns true for direct ${String(row?.rule)}`,
      Boolean(row) && isDeterministicTallyRule(row?.rule, row?.flagged_line) === true,
    );
  }
  check(
    'AO-3b (negative controls): substantive rules (K-SU, E-COL, E-PREM, substantive E-RECHK) still return false',
    isDeterministicTallyRule('K-SU') === false &&
      isDeterministicTallyRule('E-COL') === false &&
      isDeterministicTallyRule('E-PREM') === false &&
      isDeterministicTallyRule('E-RECHK', 'K-RECHK (K-N) narrowed load-bearing limb') === false,
  );

  // ---------------------------------------------------------------------------
  // 4. BUG-R35-4: K-LXX negative declaration FP fix (Run 35 chatgpt 1475 / 88271)
  // ---------------------------------------------------------------------------
  console.log('\n--- AO-4: BUG-R35-4 (K-LXX clears Run 35 chatgpt 1475 negative declaration, catches real LXX) ---');
  for (const jid of [1473, 1474, 1475]) {
    const jRow = judgments.find(j => Number(j.id) === jid);
    check(`Run 35 debate_judgments ${jid} loaded`, Boolean(jRow));
    const auditClean = runDeterministicCureAudit(String(jRow?.verdict_raw || ''), {
      rounds: rounds35,
    });
    check(
      `AO-4a (unmodified Run 35 judgment ${jid} replay, #3599): 0 K-LXX items fired`,
      auditClean.items.filter(it => it.rule === 'K-LXX').length === 0,
      `k_lxx=${JSON.stringify(auditClean.items.filter(it => it.rule === 'K-LXX'))}`,
    );
  }

  const auditRealLxx = runDeterministicCureAudit(
    [
      'CITATION CHECK: No cited served-label error or Septuagint footing is reported.',
      'D4 vs C6 (Isaiah 7:14): DEFENDER LINK BROKEN -- The Septuagint renders almah as parthenos, which settles Matthew 1:23.',
    ].join('\n'),
  );
  check(
    'AO-4b (positive control): affirmative Septuagint/LXX reliance STILL fires K-LXX even alongside a clean CITATION CHECK line',
    auditRealLxx.items.some(it => it.rule === 'K-LXX'),
  );

  // `#3598` AO-CODE-1: append affirmative Septuagint violation to ALL 3 real Run 35 seated judgments (1473, 1474, 1475)
  for (const jid of [1473, 1474, 1475]) {
    const jRow = judgments.find(j => Number(j.id) === jid);
    const auditInjected = runDeterministicCureAudit(
      `${String(jRow?.verdict_raw || '')}\nD4 vs C6 (Isaiah 7:14): DEFENDER LINK BROKEN -- The Septuagint renders almah as parthenos, which settles Matthew 1:23.`,
      { rounds: rounds35 },
    );
    check(
      `AO-4d (full Run 35 judgment ${jid} + injected LXX, #3597/#3598): unrelated "exclude"/"refuse" elsewhere NEVER blinds K-LXX`,
      Boolean(jRow) && auditInjected.items.some(it => it.rule === 'K-LXX'),
    );
  }
  const auditSameLineExcludes = runDeterministicCureAudit(
    'D4 vs C6 (Isaiah 7:14): DEFENDER LINK BROKEN -- The Septuagint rendering parthenos excludes a married woman.',
  );
  check(
    'AO-4e (same-line theological "excludes" control, #3598 AO-CODE-1): "The Septuagint rendering parthenos excludes a married woman." STILL fires K-LXX',
    auditSameLineExcludes.items.some(it => it.rule === 'K-LXX'),
  );

  const auditRefusedLxx = runDeterministicCureAudit(
    'D4 vs C6 (Isaiah 7:14): UNDERDETERMINED -- The Septuagint bridge is barred and not evidence under Commitment 12.',
  );
  check(
    'AO-4c (refusal control): explicit LXX refusal continues to pass with 0 K-LXX',
    auditRefusedLxx.items.filter(it => it.rule === 'K-LXX').length === 0,
  );

  // ---------------------------------------------------------------------------
  // 5. BUG-R35-5: Member Synthesis em/en dash sanitizer + S-J leading ellipsis strip
  // ---------------------------------------------------------------------------
  console.log('\n--- AO-5: BUG-R35-5 (Run 35 synthesis dash sanitizer + S-J leading-ellipsis strip) ---');
  const rawSyn35 = String(dr35.synthesis || '');
  const rawEm = (rawSyn35.match(/\u2014/g) || []).length;
  const rawEn = (rawSyn35.match(/\u2013/g) || []).length;
  check(
    'Run 35 stored synthesis baseline confirms 26 em dashes and 7 en dashes pre-fix',
    rawEm === 26 && rawEn === 7,
    `em=${rawEm}, en=${rawEn}`,
  );

  const cleanSyn35 = sanitizeSynthesisDashes(rawSyn35);
  check(
    'AO-5a (Run 35 synthesis sanitizeSynthesisDashes): 0 em dashes, 0 en dashes, clean ASCII range & clause punctuation',
    !cleanSyn35.includes('\u2014') &&
      !cleanSyn35.includes('\u2013') &&
      cleanSyn35.includes('**[CR1]-[CR4]**') &&
      cleanSyn35.includes('- **[L1]** -- the one primary verse'),
    `em=${(cleanSyn35.match(/\u2014/g) || []).length}, en=${(cleanSyn35.match(/\u2013/g) || []).length}`,
  );

  const sk35 = auditSynthesisChecksSK(cleanSyn35, rounds35, null, null, undefined);
  const sj35 = sk35.checks.filter(c => c.includes('(S-J)'));
  check(
    'AO-5b (Run 35 synthesis S-J replay): 0 S-J false flags ("... The line to David runs by" cleared cleanly)',
    sj35.length === 0,
    `sj=${JSON.stringify(sj35)}`,
  );

  // Positive control: fabricated leading-ellipsis quote MUST still fire S-J!
  const fakeLeadEllipsisSyn = [
    '## 1. The Debate',
    '- Challenger [DR3]: "... The line to Mars runs through Jupiter by adoption alone."',
  ].join('\n');
  const skFake = auditSynthesisChecksSK(fakeLeadEllipsisSyn, rounds35, null, null, undefined);
  check(
    'AO-5c (positive control): fabricated leading-ellipsis quote STILL fires S-J',
    skFake.checks.some(c => c.includes('(S-J)')),
    `checks=${JSON.stringify(skFake.checks)}`,
  );

  // End-to-end stageSynthesis check: sanitizes em/en dashes BEFORE saving `cp.synthesis`
  const mockCp: DebateCheckpoint = {
    run_token: 'ODV1-test-ao5',
    status: 'running',
    stage_cursor: 'SYNTHESIS',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { profile: 'plain', model: 'claude' },
      challenger: { profile: 'oracle', model: 'claude' },
      defender_position: 'no',
      challenger_position: 'yes',
    },
    arsenal_raw: {
      guards_text: '',
      conclusions_text: '',
      tensions_text: '',
    },
    rounds: rounds35,
    seats: {
      defender: { seat: 'claude', fam: 'anthropic', api_model: 'claude-sonnet-5.5', max_tokens: 16000 },
      challenger: { seat: 'claude', fam: 'anthropic', api_model: 'claude-sonnet-5.5', max_tokens: 16000 },
      synthesis: { seat: 'deepseek', fam: 'deepseek', api_model: 'deepseek-flash', max_tokens: 20000 },
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 16000 },
      judges: [],
      alternates: [],
    },
    flags: {
      assume_enforce: false,
      cure_trial_resend: false,
    },
    call_costs: [],
  } as unknown as DebateCheckpoint;

  const mockTransports = {
    llm: {
      call: async () => ({
        text: rawSyn35,
        in_tok: 1000,
        out_tok: 500,
        cache_read: 0,
        cache_write_1h: 0,
        cache_write_5m: 0,
        reasoning_tok: 0,
        cost_usd: 0.01,
        priced: true,
        finish_reason: 'stop',
      }),
    },
  } as unknown as OrchestratorTransports;

  const synOut = await stageSynthesis(mockCp, mockTransports);
  check(
    'AO-5d (stageSynthesis end-to-end): persisted cp.synthesis has 0 em dashes, 0 en dashes, and 0 S-J notes',
    !String(synOut.synthesis || '').includes('\u2014') &&
      !String(synOut.synthesis || '').includes('\u2013') &&
      !(synOut.enforcer_state?.review_notes || []).some(n => n.includes('(S-J)')),
    `notes=${JSON.stringify(synOut.enforcer_state?.review_notes)}`,
  );

  console.log(`\n=== Phase 47 Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
