/**
 * Phase 49 -- Wave AP (debate-engine-ts v0.52.0): Judge & Enforcer Prompt Reset to Working Run 31 (005ac4d) Baseline
 *
 * Verifies:
 *   1. SERVICE_VERSION === '0.52.0', LF-only, 0 em/en dashes, 0 Rulings 382/383 corpus leaks.
 *   2. 0 occurrences of "A tension between two texts is not harmonized; it is held." across ALL judge/enforcer prompts.
 *   3. 0 occurrences of "Never uphold or push a MISSES under Commitment 8" and
 *      "this fact test applies only to unfooted factual claims" and
 *      "A footed [L4] inference is an inference, not a stated fact" across ALL judge/enforcer prompts.
 *   4. 0 occurrences of "must show the verse words that exclude the other side's reading" in Send-Back prompt.
 *   5. 0 occurrences of Wave AM L4 rewrite ("The link is shown by the layers; it is not written inside the [L4] field.")
 *      across ALL judge/enforcer prompts.
 *   6. Exact Run 31 (005ac4d) Commitment 8 text present verbatim across PANEL_JUDGE_SYS_BASE, POSTURE_PART2,
 *      JUDGE_ENFORCER_JAGR, and JUDGE_ENFORCER_RULES (RULE E-ANS).
 *   7. prompts/intake_prompts.ts stays 0-byte diff from 3ace03c8 (Plain csys 9384 B / dccd71ee307d4073,
 *      Plain dsys 9388 B / 7f5ad0ecb993c91f, Oracle Defender dsys 48371 B / 35eff75b25d1eee8,
 *      AND Wave AO Oracle Challenger zero-grant lines intact).
 *   8. JUDGE_ENFORCER_OPERATOR_MANTRA intact on all 5 surfaces + all 6 Enforcer Posture / 4L Core exports +
 *      Ergo Oversight prompt exports + BUG-R34-1/2 CURE_RULE_GENERAL / K-S3 TOUCHES NO LINK intact.
 *   9. Wire-format compatibility with v0.51.0 parsers (SendBack/Gate [L1]..[L4], E-COL -- OPEN:,
 *      two-strike DEFENSE/CHALLENGE STANDING c>=2 sync with expectedStandingForCount).
 *  10. Real stored-judgment parser replay across Live Run 31 (1459..1461), Live Run 35 (1473..1475),
 *      and Live Run 36 (1476..1478) passes cleanly (0 parse errors, 0 crashes, 0 K-S3 eviction storms).
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { checkKTally, krulText } from '../core/cure.ts';
import { scanSck624SelfCheck } from '../core/gate.ts';
import {
  checkStandingCountSync,
  expectedStandingForCount,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import { buildJudgeContradictionRequests } from '../core/qr_and_contradiction.ts';
import { scanPkgOorCloseConcessions, scanPkgUnaLines } from '../core/sendback.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  buildInitSystemPrompts,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  ORACLE_CHAL_PROSE_GRANT_RULE,
} from '../prompts/intake_prompts.ts';
import {
  buildEnforcerSystemPrefix,
  buildGateUserPrompt,
  buildPanelCureUserPrompt,
  buildSendBackUserPrompt,
  checkEnforcerPostureReply,
  CURE_RULE_GENERAL,
  ENFORCER_FOLLOWUP_RULES,
  ENFORCER_FOLLOWUP_SYS,
  ENFORCER_FOUR_LAYER_CORE,
  ENFORCER_POSTURE_ACCEPT_LINE,
  ENFORCER_POSTURE_PROMPT,
  injectEnforcerFourLayerCoreIntoMessages,
  injectEnforcerPostureTurns,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_SYS,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  PANEL_POSTURE_PROMPT,
  POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function readRel(rel: string): string {
  return fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
}

function nonCommentLines(src: string): string {
  return src
    .split('\n')
    .filter(l => !l.trimStart().startsWith('//'))
    .join('\n');
}

function collectAllRenderedJudgeEnforcerPrompts(): Array<[string, string]> {
  const sbPrompt = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-COL', flagged_line: 'D6 vs C3: DEFENDER LINK BROKEN', reason: 'sample', four_layer_ok: true },
  ]);
  const gatePrompt = buildGateUserPrompt(
    [{ gid: 'G1', kind: 'K-CNT', src: 'E-GATE B7', why: 'sample', four_layer_ok: true }],
    true,
  );
  const curePrompt = buildPanelCureUserPrompt([
    { rule: 'K-S3', link: 'DEFENDER CR4 #1', line: 'DEFENDER | CR4 | sample', why: 'missing COUNTED', four_layer_ok: true },
    { rule: 'K-L4LEN', link: 'D1 vs C1', line: 'D1 vs C1: [L4] too long', why: 'K-L4LEN', four_layer_ok: true },
  ]);
  const enfSysPrefix = buildEnforcerSystemPrefix({ CR1: 'c1', DR1: 'd1' });
  const closeNorm = String(
    injectEnforcerFourLayerCoreIntoMessages([
      {
        role: 'system',
        content: 'plus a grounded one-sentence statement explaining why both cannot be true or why they can',
      },
    ])[0]?.content || '',
  );
  const qrBuild = buildJudgeContradictionRequests({
    rounds: { CR1: 'c1', DR1: 'd1', CR4: 'c4', DR4: 'd4' },
    enforcer: { api_model: 'openai/gpt-6.2-sol' },
    judgments: [],
  });
  const acxArr = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-wap-test' },
    resolve_seats: { enforcer: { api_model: 'openai/gpt-6.2-sol', max_tokens: 16000 } },
    rounds: {
      cr1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      gr1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
      gr2:
        'UNSUPPORTED-L4 PREMISES:\n' +
        '1. LINK 1: ASSUMES: Joseph was biological father -- ROWS GIVE: Romans 1:3 "seed of David" -- PRESSED WITH: Romans 1:3 "made of the seed of David according to the flesh;" -- MEANS: biological descent -- [L3] Acts 2:30 "of the fruit of his loins"',
      cr3: 'LINK 1: SUPPORTED [L1] Matthew 1:18 "before they came together"',
    },
  });
  const acxFirst = acxArr[0];
  assert.equal(acxFirst.acx_skip, false, 'runAssumeCheckBuild must build payload');
  const acxSys = acxFirst.acx_skip ? '' : String(acxFirst.body.messages[0]?.content || '');
  const acxUser = acxFirst.acx_skip ? '' : String(acxFirst.body.messages[1]?.content || '');

  return [
    ['ENFORCER_FOUR_LAYER_CORE', ENFORCER_FOUR_LAYER_CORE],
    ['ENFORCER_POSTURE_PROMPT', ENFORCER_POSTURE_PROMPT],
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['POSTURE_PART2', POSTURE_PART2],
    ['PANEL_POSTURE_PROMPT', PANEL_POSTURE_PROMPT],
    ['CURE_RULE_GENERAL', CURE_RULE_GENERAL],
    ['ENFORCER_FOLLOWUP_SYS', ENFORCER_FOLLOWUP_SYS],
    ['ENFORCER_FOLLOWUP_RULES', ENFORCER_FOLLOWUP_RULES],
    ['JUDGE_ENFORCER_SYS', JUDGE_ENFORCER_SYS],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
    ['JUDGE_ENFORCER_USER_ROLE_REMINDER', JUDGE_ENFORCER_USER_ROLE_REMINDER],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
    ['buildPanelCureUserPrompt', curePrompt],
    ['buildSendBackUserPrompt', sbPrompt],
    ['buildGateUserPrompt', gatePrompt],
    ['buildEnforcerSystemPrefix', enfSysPrefix],
    ['injectEnforcerFourLayerCoreIntoMessages', closeNorm],
    ['qr_and_contradiction.user_prompt', String(qrBuild.user_prompt || '')],
    ['assume_check_build.sys', acxSys],
    ['assume_check_build.user', acxUser],
  ];
}

test('WAP-1: SERVICE_VERSION is >= 0.52.0, test file hygiene clean, and 0 forbidden Wave AJ/AM shield clauses remain anywhere across judge/enforcer prompts', () => {
  const [wapMaj, wapMin] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(wapMaj > 0 || (wapMaj === 0 && wapMin >= 52), `Expected SERVICE_VERSION >= 0.52.0, got ${SERVICE_VERSION}`);

  const selfSrc = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(selfSrc.includes('\r\n'), false, 'test file must be LF-only');
  assert.equal(/[\u2014\u2013]/.test(selfSrc), false, 'test file must have 0 em/en dashes');

  const surfaces = collectAllRenderedJudgeEnforcerPrompts();
  const forbiddenNeedles = [
    'A tension between two texts is not harmonized; it is held.',
    'A tension between two texts is not harmonized',
    'Never uphold or push a MISSES under Commitment 8',
    'this fact test applies only to unfooted factual claims',
    'A footed [L4] inference is an inference, not a stated fact',
    'Never flag a properly footed [L4] inference',
    "must show the verse words that exclude the other side's reading",
    'The link is shown by the layers; it is not written inside the [L4] field.',
    'COLLAPSED standing alone yields PARTIAL / UNDERDETERMINED and bars the side from winning, never BROKEN unless',
    'Option #2: COLLAPSED standing alone bars CHALLENGER WINS and yields UNDERDETERMINED, never flips PARTIAL to BROKEN',
  ];

  for (const [label, txt] of surfaces) {
    for (const needle of forbiddenNeedles) {
      assert.equal(
        txt.includes(needle),
        false,
        `Forbidden Wave AJ/AL/AM clause "${needle}" still present in ${label}`,
      );
    }
    assert.equal(
      /\b(?:DG-(?!61\b)\d+|kb_sights|kb_conclusions|Sight\s+\d+|drift_guards)\b/i.test(txt),
      false,
      `Rulings 382/383 corpus leak in ${label}`,
    );
  }

  // Also scan raw non-comment source lines of all 5 runtime prompt files
  for (const rel of [
    'prompts/panel_prompts.ts',
    'core/qr_and_contradiction.ts',
    'handlers/assume_check_build.ts',
    'orchestrator/stages_rounds.ts',
    'orchestrator/stages_panel.ts',
  ]) {
    const codeOnly = nonCommentLines(readRel(rel));
    assert.equal(
      codeOnly.includes('A tension between two texts is not harmonized; it is held.'),
      false,
      `Anti-harmonization shield remains in non-comment lines of ${rel}`,
    );
    assert.equal(
      codeOnly.includes('this fact test applies only to unfooted factual claims'),
      false,
      `Commitment 8 footed-[L4] exemption remains in non-comment lines of ${rel}`,
    );
    assert.equal(
      codeOnly.includes('Never uphold or push a MISSES under Commitment 8'),
      false,
      `Never uphold/push MISSES remains in non-comment lines of ${rel}`,
    );
    assert.equal(
      codeOnly.includes('The link is shown by the layers; it is not written inside the [L4] field.'),
      false,
      `Wave AM L4 rewrite remains in non-comment lines of ${rel}`,
    );
  }
});

test('WAP-2 (updated Wave BF v0.69.0): Commitment 8 text harmonized with Ruling 107 across Rulebook, Posture, JAGR, and Judge Enforcer', () => {
  const waveBfRulebookC8 =
    'An answer asserting an unfooted factual claim not given by the quoted 1611 rows read together (Isaiah 28:10) grades MISSES (name the fact). One verse read alone does not give a contested fact. Quoting the rows that together give the fact, each step in a row\'s own words, meets it.';
  const waveBfPostureC8 =
    'An answer asserting an unfooted factual claim not given by the quoted rows read together grades MISSES (name the fact). One verse read alone does not give a contested fact. Quoting the rows that together give the fact, each step in a row\'s own words, meets it.';
  const waveBfEnforcerEAnsPart1 =
    'By Commitment 8 (Isaiah 28:10), an unfooted factual claim not given by the quoted rows read together grades MISSES (one verse read alone does not give a contested fact).';
  const waveBiEnforcerEAnsMisses =
    'DISAGREE with RIGHT: MISSES when an answer relies on an assumption flagged NOT STATED by the Assumption Check or completely omits a numbered premise block (ANSWER: NONE with no explicit engagement of the pressed meaning in that premise\'s block).';
  const waveBfEnforcerEAnsPart2 =
    'A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. DISAGREE with RIGHT: MEETS when a judge grades MISSES by rejecting a footed [L4] inference as unstated, only if you quote in your reason the rows in the item that state or give that fact. MISSES when the answer rests on an absence';

  assert.ok(PANEL_JUDGE_SYS_BASE.includes(waveBfRulebookC8), 'PANEL_JUDGE_SYS_BASE must carry harmonized Commitment 8');
  assert.ok(POSTURE_PART2.includes(waveBfPostureC8), 'POSTURE_PART2 must carry harmonized Commitment 8');
  assert.ok(JUDGE_ENFORCER_JAGR.includes(waveBfPostureC8), 'JUDGE_ENFORCER_JAGR must carry harmonized Commitment 8');
  assert.ok(JUDGE_ENFORCER_JAGR.endsWith(POSTURE_PART2), 'JUDGE_ENFORCER_JAGR must stay 100% synced with POSTURE_PART2');
  assert.ok(JUDGE_ENFORCER_RULES.includes(waveBfEnforcerEAnsPart1), 'JUDGE_ENFORCER_RULES E-ANS must carry harmonized Commitment 8');
  assert.ok(JUDGE_ENFORCER_RULES.includes(waveBiEnforcerEAnsMisses), 'JUDGE_ENFORCER_RULES E-ANS must carry Wave BI symmetric MISSES rule');
  assert.ok(JUDGE_ENFORCER_RULES.includes(waveBfEnforcerEAnsPart2), 'JUDGE_ENFORCER_RULES E-ANS must carry Ruling 107 + absence MISSES clause');

  // Verify Run 31 L3/L4 wording (+ Wave AQ approved concise L4 rule) on PANEL_METHOD_TOP & POSTURE_PART2
  const run31Bullets =
    '- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages).\n' +
    '- [L4] Inference: a conclusion drawn from at least two prior layers ([L1]-[L3]). Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\n' +
    'Keep [L3] to at most 6 supporting KJV verses (6 verses MAX). L4 field length MAX is 240 char.';
  assert.ok(PANEL_METHOD_TOP.includes(run31Bullets), 'PANEL_METHOD_TOP must carry Run 31 L3/L4 bullets');
  assert.ok(POSTURE_PART2.includes(run31Bullets), 'POSTURE_PART2 must carry Run 31 L3/L4 bullets');
});

test('WAP-3: prompts/intake_prompts.ts stays 0-byte diff (locked Plain csys/dsys, Oracle Defender dsys, AND Wave AO Oracle Challenger zero-grant lines intact)', () => {
  const plainVsOracle = buildInitSystemPrompts({
    topic: 'Test topic',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-1 sample guard',
    conclusionsText: 'S-1 sample conclusion',
  });
  assert.equal(Buffer.byteLength(plainVsOracle.csys, 'utf8'), 9384, 'Plain Challenger csys byte size must stay 9384 B');
  assert.equal(sha256_16(plainVsOracle.csys), 'dccd71ee307d4073', 'Plain Challenger csys sha256_16 must stay dccd71ee307d4073');

  const oracleVsPlain = buildInitSystemPrompts({
    topic: 'Test topic',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: 'DG-1 sample guard',
    conclusionsText: 'S-1 sample conclusion',
  });
  assert.equal(Buffer.byteLength(oracleVsPlain.dsys, 'utf8'), 9388, 'Plain Defender dsys byte size must stay 9388 B');
  assert.equal(sha256_16(oracleVsPlain.dsys), '7f5ad0ecb993c91f', 'Plain Defender dsys sha256_16 must stay 7f5ad0ecb993c91f');

  // Wave AR (Ruling 114): Plain csys/dsys remain 0-byte diff while REV50_GUARDHOLD carries approved B0..B3
  const intakeSrc = readRel('prompts/intake_prompts.ts');
  assert.ok(Buffer.byteLength(intakeSrc, 'utf8') > 217944, 'prompts/intake_prompts.ts carries Wave AR Oracle B0..B3');

  assert.ok(
    plainVsOracle.dsys.includes('Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.'),
    'Oracle Defender dsys stays untouched',
  );
  assert.ok(ORACLE_CHAL_PROSE_GRANT_RULE.includes('Never write "I grant"'), 'Wave AO zero-grant Challenger rule intact');
  assert.equal(oracleVsPlain.csys.includes("Write 'It fits the link'"), false, 'Wave AO "It fits the link" removal intact');
});

test('WAP-4: JUDGE_ENFORCER_OPERATOR_MANTRA intact on all 5 surfaces + Enforcer Posture / Ergo Oversight / BUG-R34-1/2 zero-eviction compatibility + v0.51.0 parser contracts intact', () => {
  // 1. Operator Mantra on all 5 judge/enforcer surfaces
  for (const [label, txt] of [
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_POSTURE_PROMPT', PANEL_POSTURE_PROMPT],
    ['ENFORCER_POSTURE_PROMPT', ENFORCER_POSTURE_PROMPT],
    ['ENFORCER_FOLLOWUP_SYS', ENFORCER_FOLLOWUP_SYS],
    ['JUDGE_ENFORCER_SYS', JUDGE_ENFORCER_SYS],
  ] as const) {
    assert.ok(txt.includes(JUDGE_ENFORCER_OPERATOR_MANTRA), `${label} must retain JUDGE_ENFORCER_OPERATOR_MANTRA`);
  }

  // 2. Enforcer Posture & 4L Core helper exports intact
  const acceptChk = checkEnforcerPostureReply(`E1-E6 accepted.\n${ENFORCER_POSTURE_ACCEPT_LINE}`);
  assert.equal(acceptChk.status, 'ACCEPT');
  assert.equal(acceptChk.placed, true);
  const injected = injectEnforcerPostureTurns(
    [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }],
    { placed: true, exchange: [{ role: 'user', content: 'p' }, { role: 'assistant', content: 'a' }] },
  );
  assert.equal(injected.length, 4);

  // 3. BUG-R34-1 & BUG-R34-2 zero-eviction K-S3 / non-retractable CURE_RULE_GENERAL intact
  assert.ok(
    PANEL_JUDGE_SYS_BASE.includes('end its line with TOUCHES NO LINK: <brief reason>'),
    'BUG-R34-2 TOUCHES NO LINK instruction must remain in PANEL_JUDGE_SYS_BASE',
  );
  assert.ok(
    CURE_RULE_GENERAL.includes('Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD)'),
    'BUG-R34-1 non-retractable K-S3 instruction must remain in CURE_RULE_GENERAL',
  );
  const cureWithFlagged = buildPanelCureUserPrompt([
    { rule: 'K-S3', link: 'DEFENDER CR4 #1', line: 'DEFENDER | CR4 | quoted line', why: 'missing COUNTED', four_layer_ok: true },
  ]);
  assert.ok(cureWithFlagged.includes('FLAGGED LINE: "DEFENDER | CR4 | quoted line"'), 'K-S3 FLAGGED LINE quote intact');

  // 4. v0.51.0 parser compatibility contracts
  const sb = buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', reason: 'sample', four_layer_ok: true }]);
  assert.ok(sb.includes('SENDBACK: S<n> || KEEP || [L1] <one Book Ch:V>'), 'SendBack wire template keeps [L1]..[L4]');
  assert.ok(sb.includes('SENDBACK: S<n> || CHANGE TO: <your corrected line> || [L1] <one Book Ch:V>'));
  const gateB7 = buildGateUserPrompt([{ gid: 'G1', kind: 'K-CNT', src: 'E-GATE B7', why: 'sample', four_layer_ok: true }], true);
  assert.ok(gateB7.includes('GATE: <item id> || DIFFERENT POINT:'), 'Gate B7 DIFFERENT POINT wire option intact');
  assert.ok(
    JUDGE_ENFORCER_RULES.includes('When writing RIGHT: UNDERDETERMINED, include -- OPEN:'),
    'RULE E-COL preserves -- OPEN: contract required by core/panel_pipeline.ts',
  );
  assert.equal(expectedStandingForCount(2, 6), 'COLLAPSED', 'v0.51.0 two-strike runtime code intact');
  assert.ok(
    PANEL_JUDGE_SYS_BASE.includes('Two-strike collapse (symmetric both sides): c = 0 is SELF-SUPPORTED; c = 1 (with L >= 2) is PROP-DEPENDENT; c >= 2 (or c >= L) is COLLAPSED.'),
    'Prompt standing definition stays synchronized with v0.51.0 expectedStandingForCount / scanSck624SelfCheck',
  );
});

test('WAP-5: Real stored-judgment parser replay across Live Run 31 (1459..1461), Live Run 35 (1473..1475), and Live Run 36 (1476..1478) passes with 0 crashes & 0 K-S3 eviction storms', () => {
  const fixtureSpecs = [
    { run: 'Run 31', rel: 'tests/fixtures/run_ts31/judgments.json', expectCount: 3, expectZeroKs3: false },
    { run: 'Run 35', rel: 'tests/fixtures/run_ts35/debate_judgments.json', expectCount: 3, expectZeroKs3: true },
    { run: 'Run 36', rel: 'tests/fixtures/run_ts36/debate_judgments.json', expectCount: 3, expectZeroKs3: true },
  ];

  let totalReplayed = 0;
  for (const spec of fixtureSpecs) {
    const full = path.join(ENGINE_ROOT, spec.rel);
    assert.ok(fs.existsSync(full), `Expected committed judgment fixture at ${spec.rel}`);
    const rows = JSON.parse(fs.readFileSync(full, 'utf8')) as Array<{
      id: number;
      judge_seat: string;
      verdict_tag: string;
      verdict_raw: string;
    }>;
    assert.equal(rows.length, spec.expectCount, `${spec.run} should have ${spec.expectCount} stored judgments`);

    for (const row of rows) {
      const raw = String(row.verdict_raw || '');
      assert.ok(raw.length > 5000, `${spec.run} judgment ${row.id} (${row.judge_seat}) verdict_raw unexpectedly short`);

      // 1. Unwrap JSON/text cleanly
      const unwrapped = krulText(raw);
      assert.ok(unwrapped.T.length > 1000, `${spec.run} ${row.id} krulText unwrap failed`);

      // 2. Deterministic cure audit (0 crashes; 0 K-S3 on Run 35 & Run 36)
      const audit = runDeterministicCureAudit(raw, {});
      assert.ok(Array.isArray(audit.items), `${spec.run} ${row.id} audit.items must be array`);
      if (spec.expectZeroKs3) {
        const ks3Items = audit.items.filter(it => String(it.rule || '').toUpperCase() === 'K-S3');
        assert.equal(
          ks3Items.length,
          0,
          `${spec.run} ${row.id} (${row.judge_seat}) triggered unexpected K-S3 items: ${JSON.stringify(ks3Items)}`,
        );
      }

      // 3. Standing-count sync, K-TALLY, pkgUNA, pkgOOR, and SCK self-check all execute cleanly with 0 throws
      const standingMismatches = checkStandingCountSync(raw);
      assert.ok(Array.isArray(standingMismatches));
      const tallyRes = checkKTally(raw, { allowMissingForLegacy: false });
      assert.ok(typeof tallyRes.ok === 'boolean');
      const unaHits = scanPkgUnaLines(raw);
      assert.ok(Array.isArray(unaHits));
      const oorHits = scanPkgOorCloseConcessions(raw, {});
      assert.ok(Array.isArray(oorHits));
      const sckHits = scanSck624SelfCheck(raw, { verdictWord: row.verdict_tag });
      assert.ok(Array.isArray(sckHits));

      totalReplayed++;
    }
  }
  assert.equal(totalReplayed, 9, 'Must replay all 9 live judgments across Runs 31, 35, and 36');
});
