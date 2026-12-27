/**
 * Phase 52 -- Wave AS (`debate-engine-ts v0.55.0`, Rulings 116, 118, 120; strictly offline)
 * Comprehensive Self-Contained Verification Suite:
 *
 * Covers ALL 6 Wave AS Deliverables + Wrong-If Known-Good / Known-Bad / NULL-Column Guards:
 *  - WAS-0: `SERVICE_VERSION === '0.55.0'`, `/health 200 OK`, `44/44` Vercel mirror SHA-256 byte
 *           parity, hygiene (`0` CRLF, `0` raw em/en dashes, `0` `node:*` in runtime, `0` `04.0`
 *           reasoning keys), and `applyDraftRulebookPatches()` zero-throw verification.
 *  - WAS-1 (Item 1 -- `WALL-15804`, `WALL-15813/15814`, `Ruling 118`):
 *           Retired count-only Commitment-15 auto-flips; `rd386`/`ert386`/`runScorePanel`
 *           (`PARTIAL` non-collapsed + `KEYSTONE: STANDS` + `0` `DEFENDER LINK BROKEN` ->
 *           `DEFENDER WINS`, `PARTIAL` `COLLAPSED` -> `UNDERDETERMINED`, fail-safe on NULL
 *           `challenge_standing`/`challenger_conceded_links`); deterministic `K-SC` ungrounded
 *           `KEYSTONE: D<n> -- BROKEN|WITHDRAWN` detector (Run 39 `deepseek 90752` shape) & cure
 *           restoration to `STANDS`; `syncPostSendBackJudgmentLines` `WHICH HOLDS` & `FINAL`
 *           supersession when `RESULT` moves to `DEFENDER WINS`/`CHALLENGER WINS` (untouched on
 *           `UNDERDETERMINED`/missing); `syncKeystoneRulingCard` `APPLIED:` prose sync; verbatim
 *           Part 3 prompts (`Spots 3A, 3B, 3C`).
 *  - WAS-2 (Item 2 -- `WALL-15805`, `WALL-15812` Point 3):
 *           `isRuleOrCountOnlyL4` + `checkSubstantiveL4Inference` + `checkEnforcerFourLayerSubstance`
 *           reject rule-only, count-only, and commitment-only `[L4]`s AND fail closed on
 *           `null`/`undefined`/empty inputs across ALL caller families (primary Enforcer, cure,
 *           send-back, reread, Gate, `E-ERGO-OVERSIGHT` BOTH `APPROVE` and `VETO`, Pre-JCC/Factual
 *           Appeal), while passing genuine textual `[L1]-[L3]` `[L4]`s (zero FP even when a
 *           premise or Commitment is mentioned beside textual footing); verbatim Part 4 prompts
 *           (`Spots 4A, 4B, 4C`).
 *  - WAS-3 (Item 3 -- `WALL-15805`, `WALL-15812` Point 2, `Rulings 382/383`):
 *           Plain-only `PLAIN_DEF_BURDEN`, `PLAIN_CH_BURDEN`, `PLAIN_PROVE` remove ONLY the 3
 *           `DG-61` substrings from Plain prompts (`Plain csys = 9,407 B / e351ff95d1994608`,
 *           `Plain dsys = 9,411 B / 7fcbf7d1e80532be`, `0` `DG-` leaks), while Oracle `dsys`/`csys`
 *           retain `DG-61` 100% byte-identical.
 *  - WAS-4 (Items 4 & 5 -- `WALL-15806`, `WALL-15807`, `Ruling 116`):
 *           Verbatim Part 2 (`Spots 2A..2D`) full phase restatement across Oracle `C1..C4` &
 *           `D1..D4` (`0` bleed to Plain `C1..C4`/`D1..D4`, `C4_USER_TEMPLATE` untouched);
 *           zero-LLM deterministic `extractCr3DefenderAuditBlock` extracts Run 39 `[CR3]` `LINK 3`,
 *           `LINK 4`, and `LINK 6` narrowings/grants into Oracle `C3` `extras.cr3_audit` (`0` bleed
 *           to Plain `C3`).
 *  - WAS-5 (Item 6 -- Run 39 Code Bugs & `WALL-15805` Items 4 & 5):
 *           - `BUG-R39-1`: `parseFourLayerWhy` on verbatim Run 39 `qwen4max msg[8]` (`1` clean
 *             `l4Blocks[0]` = `100` chars -> `E-4L PASS`, trailing `-- WHY IT FAILS:` never creates
 *             a false `[L4]` block, Rule 3b continuers intact, `null`/empty safe).
 *           - `BUG-R39-2`: `K-G7 OOR COUNTED` emits real `line` + `extra_lines`; `gateEvaluateReply`
 *             applies 1-to-N `COUNTED -> TOUCHES NO LINK` across all 5 Run 39 `deepseek` OOR lines
 *             even after Enforcer `why` replacement and deduplicates `G1`/`G3` `CONCEDED LINKS:` ->
 *             `G3 cured=true`, `0` remaining OOR `COUNTED` lines, `0` residual `K-G7 OOR`.
 *           - `BUG-R39-3` + `WALL-15805` #5: `applyCureReplyEdits` preserves `-- POINT: P<n>` and
 *             colon/verse; `extractPairGradesFromText` recognizes bare `D<i> vs C<j> UNDERDETERMINED`;
 *             `runCureEvaluate` post-cure `syncPostSendBackJudgmentLines`; `isMechanicalNonSubstantiveCheck`
 *             `vp1Oor2024` bypass + `NOT APPLIED` Gate veto downgrade; Spot 5A boilerplate removed.
 *           - Symmetric same-batch `E-PREM SPARED` + `E-KEY BROKEN|WITHDRAWN` suppression in
 *             `suppressStage1ConflictingEKeyStands`.
 *           - `WALL-15805` #4: `K-N` `NARROWING (1)` check catches Run 39 `chatgpt 1486` Premises 3 & 6
 *             even when `CONCEDED LINKS:` has no inline quotes, while passing a judge who quotes
 *             `[CR1]` and tests the kept limb.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase52_wave_as.test.ts
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION, type DebateCheckpoint, type EnforcerLogEntry, type JudgeSeatOutcome } from '../core/contracts.ts';
import { evaluateCureReplySubstance } from '../core/cure.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import { gateEvaluateReply } from '../core/gate.ts';
import {
  applyCureReplyEdits,
  checkSubstantiveL4Inference,
  isRuleOrCountOnlyL4,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  ert386,
  rd386,
  runCureEvaluate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { syncKeystoneRulingCard } from '../core/sendback.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { handleRequest } from '../index.ts';
import {
  isDeterministicTallyRule,
  isMechanicalValidatorRejection,
  runErgoOversightGate,
  suppressStage1ConflictingEKeyStands,
} from '../orchestrator/stages_panel.ts';
import {
  computeRoundPromptExtras,
  extractCr3DefenderAuditBlock,
} from '../orchestrator/stages_rounds.ts';
import type { LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  ORACLE_CHAL_PHASE_OBJECTIVE_CORE,
  ORACLE_CHAL_PHASE_TAIL_C1,
  ORACLE_CHAL_PHASE_TAIL_C2,
  ORACLE_CHAL_PHASE_TAIL_C3,
  ORACLE_CHAL_PHASE_TAIL_C4,
  ORACLE_DEF_PHASE_TAIL_D1,
  ORACLE_DEF_PHASE_TAIL_D2,
  ORACLE_DEF_PHASE_TAIL_D3,
  ORACLE_DEF_PHASE_TAIL_D4,
  ORACLE_DEF_PHASE_WEAKNESS_CORE,
  PLAIN_CH_BURDEN,
  PLAIN_DEF_BURDEN,
  PLAIN_PROVE,
  REV50_CH_BURDEN,
  REV50_DEF_BURDEN,
  REV50_PROVE,
} from '../prompts/intake_prompts.ts';
import {
  applyDraftRulebookPatches,
  buildGateUserPrompt,
  buildSendBackUserPrompt,
  CURE_RULE_GENERAL,
  ENFORCER_FOUR_LAYER_CORE,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_HEADS,
  POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';
import { POSTURE_PART2 as INTAKE_POSTURE_PART2 } from '../prompts/intake_prompts.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function sha256File(p: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function walkRuntimeTs(rootDir: string, rel = ''): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(path.join(rootDir, rel), { withFileTypes: true })) {
    const child = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      if (ent.name === 'tests' || ent.name === 'node_modules') continue;
      out.push(...walkRuntimeTs(rootDir, child));
    } else if (ent.isFile() && ent.name.endsWith('.ts')) {
      out.push(child);
    }
  }
  return out.sort();
}

const SAMPLE_KJV = new Map<string, string>([
  ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
  ['hebrews 7:5', 'And verily they that are of the sons of Levi, who receive the office of the priesthood, have a commandment to take tithes of the people according to the law, that is, of their brethren, though they come out of the loins of Abraham:'],
  ['hebrews 7:10', 'For he was yet in the loins of his father, when Melchisedec met him.'],
  ['luke 1:32', 'He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:'],
  ['luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.'],
  ['luke 1:42', 'And she spake out with a loud voice, and said, Blessed art thou among women, and blessed is the fruit of thy womb.'],
  ['luke 2:4', 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)'],
  ['luke 2:5', 'To be taxed with Mary his espoused wife, being great with child.'],
  ['matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
  ['matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.'],
  ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
]);

const SAMPLE_ROUNDS_TEXT = [
  'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" osphys (G3751)',
  'Hebrews 7:5 "though they come out of the loins of Abraham:" Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."',
  'Luke 1:32 "the Lord God shall give unto him the throne of his father David:" Luke 1:42 "blessed [is] the fruit of thy womb"',
  'Luke 2:4 "(because he was of the house and lineage of David:)" Luke 2:5 "To be taxed with Mary his espoused wife, being great with child."',
  'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
  'Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
  'Romans 1:3 "which was made of the seed of David according to the flesh;"',
].join('\n');

// ============================================================================
// WAS-0: Version Bump, Health 200 OK, 44/44 Mirror Parity, Hygiene, Draft Patch
// ============================================================================

test('WAS-0: SERVICE_VERSION >= 0.55.0, /health 200 OK, 44/44 Vercel mirror byte parity, clean hygiene, draft rulebook patches OK', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:5[5-9]|[6-9]\d)\.\d+$/);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; service_version: string };
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `Expected 44 runtime files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles);
  const nameRe = new RegExp(['er', 'ic', '\\s+ma', 'gee'].join(''), 'i');
  const reasoningRe = /\b(?:reasoning_effort|thinking_budget|thinking_config)\b/i;

  for (const rel of srcFiles) {
    const sPath = path.join(ENGINE_ROOT, rel);
    const dPath = path.join(VERCEL_ENGINE_ROOT, rel);
    assert.equal(sha256File(sPath), sha256File(dPath), `Vercel mirror SHA-256 drift on ${rel}`);
    const txt = fs.readFileSync(sPath, 'utf8');
    assert.equal(txt.includes('\r\n'), false, `CRLF in ${rel}`);
    assert.equal(/[\u2013\u2014]/.test(txt), false, `raw em/en dash in ${rel}`);
    assert.equal(/from\s+['"]node:/.test(txt), false, `node:* import in runtime ${rel}`);
    assert.equal(nameRe.test(txt), false, `s0(7) personal name in ${rel}`);
    if (rel !== 'schemas/provider_adapter.ts') {
      assert.equal(reasoningRe.test(txt), false, `04.0 reasoning key in ${rel}`);
    }
  }

  // Self-check on this test file
  const selfTxt = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(selfTxt.includes('\r\n'), false);
  assert.equal(/[\u2013\u2014]/.test(selfTxt), false);
  assert.equal(nameRe.test(selfTxt), false);

  // Fail-closed draft rulebook patches MUST succeed cleanly after Wave AS Spot 3C edits
  const draftSys = applyDraftRulebookPatches(`${PANEL_METHOD_TOP}\n\n${PANEL_JUDGE_SYS_BASE}`);
  assert.ok(draftSys.includes('BAR, applied first:'));
});

// ============================================================================
// WAS-1: Item 1 (WALL-15804 + WALL-15813/15814 + Ruling 118)
// ============================================================================

test('WAS-1: Ruling 118 PARTIAL non-collapsed -> DEFENDER WINS, NULL-column fail-safe, K-SC ungrounded BROKEN/WITHDRAWN (deepseek 90752), WHICH HOLDS/FINAL sync, RULING APPLIED sync, Part 3 prompts', () => {
  // 1a. rd386 Ruling 118 matrix + NULL-column Wrong-If guards
  assert.equal(
    rd386({
      verdict: 'PARTIAL',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [{ link: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
    }).word,
    'DEFENDER WINS',
    'Ruling 118: PARTIAL non-collapsed (c=1) + KEYSTONE STANDS + 0 DEFENDER LINK BROKEN -> DEFENDER WINS',
  );
  assert.equal(
    rd386({
      verdict: 'PARTIAL',
      dst: 'COLLAPSED',
      cst: 'SELF-SUPPORTED',
      cd: 2,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'CHALLENGER WINS',
    'Wave AT Ruling 122: PARTIAL COLLAPSED (c=2) vs surviving Challenger -> CHALLENGER WINS',
  );
  assert.equal(
    rd386({
      verdict: 'PARTIAL',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [{ link: 'D2 vs C1', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'UNDERDETERMINED',
    'Ruling 118: PARTIAL with textual DEFENDER LINK BROKEN stays UNDERDETERMINED',
  );

  // Wrong-If NULL-column fail-safe in runScorePanel (seatStep1ResultWord)
  const nullChalScore = runScorePanel({
    judgments: [
      {
        seat: 'sol',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: null,
        conceded_links: 2,
        challenger_conceded_links: null,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN\nD6 vs C1: DEFENDER LINK BROKEN',
      },
      {
        seat: 'chatgpt',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: null,
        conceded_links: 2,
        challenger_conceded_links: null,
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN\nD6 vs C1: DEFENDER LINK BROKEN',
      },
    ],
  });
  assert.equal(
    nullChalScore.outcome,
    'UNDERDETERMINED',
    'Wrong-If NULL-column guard: BROKEN with NULL challenge_standing & NULL challenger_conceded_links must fail safe to UNDERDETERMINED',
  );

  // Run 39 reconstructed pre-Commitment-15 panel -> DEFENDER PREVAILS 2-1
  const r39Panel = runScorePanel({
    judgments: [
      {
        seat: 'sol',
        framework_verdict: 'PARTIAL',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 1,
        challenger_conceded_links: 0,
        raw_text: 'PARTIAL\nKEYSTONE: D6 -- STANDS\nD6 vs C1: UNDERDETERMINED',
      },
      {
        seat: 'chatgpt',
        framework_verdict: 'PARTIAL',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 2,
        challenger_conceded_links: 1,
        raw_text: 'PARTIAL\nKEYSTONE: D6 -- STANDS\nD6 vs C1: UNDERDETERMINED',
      },
      {
        seat: 'spark',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        raw_text: 'HELD\nKEYSTONE: D6 -- STANDS\nD6 vs C1: UNDERDETERMINED',
      },
    ],
  });
  assert.equal(r39Panel.outcome, 'DEFENDER PREVAILS');
  assert.equal(r39Panel.panel_split, '2-1');

  // 1b. Deterministic K-SC ungrounded KEYSTONE: D6 -- WITHDRAWN / BROKEN (Run 39 deepseek 90752 shape)
  const ds90752Raw = [
    'BROKEN -- Keystone withdrawn by count.',
    'RESULT: CHALLENGER WINS -- Keystone withdrawn.',
    'CLAUSE: BROKEN-2 -- n=6 w=1 k=0',
    'KEYSTONE: D6 -- WITHDRAWN -- counted LINK 6 premises 5 and 6 are unexhibited or conceded, so Commitment 15 forbids D6 STANDS.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 5, Premise 6.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D6 vs C1 (Acts 2:30): UNDERDETERMINED -- POINT: P6 -- open.',
  ].join('\n');
  const dsRounds = {
    CR3: 'LINK 6 [premise 5]: SUPPORTED -- Romans 1:3.\nLINK 6 [premise 6]: NARROWED TO: Hebrews 7:14.',
    CR4: 'LINK 6 stands on Romans 1:3 and Hebrews 7:14.',
  };
  const dsAudit = runDeterministicCureAudit(ds90752Raw, { rounds: dsRounds });
  const kscHit = dsAudit.items.find(i => i.rule === 'K-SC');
  assert.ok(kscHit, 'K-SC must catch Run 39 deepseek 90752 ungrounded KEYSTONE: D6 -- WITHDRAWN');
  assert.match(String(kscHit.why || ''), /WITHDRAWN without an explicit Defender withdrawal/i);

  // Positive cure: restoring KEYSTONE: D6 -- STANDS cures K-SC
  const kscCurePass = evaluateCureReplySubstance(
    [kscHit],
    'K-SC (D6): CHANGE TO: KEYSTONE: D6 -- STANDS -- 0 DEFENDER LINK BROKEN collisions on D6 and D6 is not explicitly withdrawn.',
    { rounds: dsRounds },
  );
  assert.equal(kscCurePass.items[0].status, 'CURED');

  // Negative control: bare RETRACT / RETRACTED echoing old line stays UNCURED in BOTH evaluateCureReplySubstance AND runCureEvaluate (DEF-WAS-1)
  const kscCureFail = evaluateCureReplySubstance(
    [kscHit],
    'K-SC (D6): RETRACTED: KEYSTONE: D6 -- WITHDRAWN.',
    { rounds: dsRounds },
  );
  assert.equal(kscCureFail.items[0].status, 'UNCURED');

  const kscStandsBase = 'KEYSTONE: D6 -- STANDS -- stands\nD6 vs C1: DEFENDER LINK BROKEN -- broken\nCONCEDED LINKS: 0';
  const kscStandsItem = {
    rule: 'K-SC',
    side: 'DEFENDER',
    link: 'D6',
    line: 'KEYSTONE: D6 -- STANDS -- stands',
    why: 'KEYSTONE: D6 -- STANDS contradicts D6 vs C1: DEFENDER LINK BROKEN',
    live: true,
  };
  for (const bareReply of [
    'K-SC (D6): RETRACT KEYSTONE: D6 -- STANDS',
    'K-SC (D6): RETRACTED: KEYSTONE: D6 -- STANDS',
  ]) {
    const evalSub = evaluateCureReplySubstance([kscStandsItem], bareReply, { rounds: dsRounds });
    assert.equal(evalSub.items[0].status, 'UNCURED', `DEF-WAS-1 cure.ts must reject bare echo: ${bareReply}`);
    const evalPipe = runCureEvaluate(
      {
        seat: 'sol',
        api_model: 'sol-test',
        raw_text: kscStandsBase,
        framework_verdict: 'BROKEN',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [kscStandsItem],
        drv_uncured: 1,
        removed: false,
      } as unknown as JudgeSeatOutcome,
      bareReply,
      { cure_trial_resend: false },
      dsRounds,
    );
    assert.equal(evalPipe.outcome.drv_items[0].status, 'UNCURED', `DEF-WAS-1 runCureEvaluate must reject bare echo: ${bareReply}`);
    assert.equal(evalPipe.outcome.drv_uncured, 1);
  }
  const evalPipeWithdrawnEcho = runCureEvaluate(
    {
      seat: 'deepseek',
      api_model: 'deepseek-test',
      raw_text: ds90752Raw,
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 2,
      challenger_conceded_links: 0,
      drv_items: [kscHit],
      drv_uncured: 1,
      removed: false,
    } as unknown as JudgeSeatOutcome,
    'K-SC (D6): RETRACT KEYSTONE: D6 -- WITHDRAWN',
    { cure_trial_resend: false },
    dsRounds,
  );
  assert.equal(evalPipeWithdrawnEcho.outcome.drv_items[0].status, 'UNCURED', 'DEF-WAS-1 ungrounded WITHDRAWN bare RETRACT echo must stay UNCURED');

  // Negative control: when Defender genuinely withdrew LINK 6 in CR3, K-SC does NOT false-flag
  const legitWithdrawAudit = runDeterministicCureAudit(ds90752Raw, {
    rounds: { CR3: 'LINK 6: WITHDRAWN -- I explicitly withdraw LINK 6.', CR4: 'D6 remains withdrawn.' },
  });
  assert.equal(legitWithdrawAudit.items.filter(i => i.rule === 'K-SC').length, 0);

  // Negative control: count-only KEYSTONE: D6 -- STANDS with CONCEDED LINKS: 2 (Premise 6) triggers 0 K-SC (retired!)
  const countOnlyStands = [
    'PARTIAL -- Defender standing collapsed.',
    'RESULT: UNDERDETERMINED -- Standing collapsed.',
    'CLAUSE: PARTIAL-2 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- D6 has 0 broken collisions.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 5: UNEXHIBITED; Premise 6: CONCEDED (stated).',
  ].join('\n');
  assert.equal(runDeterministicCureAudit(countOnlyStands, { rounds: dsRounds }).items.filter(i => i.rule === 'K-SC').length, 0);

  // [N1]: Bare `RULING --` prose without naming keystone/D<n> + valid grade MUST NOT cure K-SC retraction
  const bareRulingReply = 'K-SC (D6): RETRACTED: KEYSTONE: D6 -- STANDS. RULING -- Premise 1 noted without changing keystone.';
  assert.equal(evaluateCureReplySubstance([kscStandsItem], bareRulingReply, { rounds: dsRounds }).items[0].status, 'UNCURED');
  const bareRulingPipe = runCureEvaluate(
    {
      seat: 'sol',
      api_model: 'sol-test',
      raw_text: kscStandsBase,
      framework_verdict: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [kscStandsItem],
      drv_uncured: 1,
      removed: false,
    } as unknown as JudgeSeatOutcome,
    bareRulingReply,
    { cure_trial_resend: false },
    dsRounds,
  );
  assert.equal(bareRulingPipe.outcome.drv_items[0].status, 'UNCURED', 'N1: bare RULING -- without keystone/D<n>+grade must stay UNCURED');

  // [F2]: Committed replay fixture check -- Run 38 row 1482 (`P5: D6 vs C1 (Acts 2:30): DEFENDER LINK BROKEN`)
  // MUST produce 0 false K-SC hits, while Run 38 1483/1484 & Run 33 1469 count-only keystones produce 1 K-SC each!
  const replayFixture = JSON.parse(
    fs.readFileSync(path.join(HERE, 'fixtures', 'wave_as_ts32_ts39_replay.json'), 'utf8'),
  ) as {
    runs: Record<string, Array<{ id: number; judge_seat: string; verdict_raw: string }>>;
    r39_enforcer_rows: Array<{ id: number; seat: string; rule: string; response_line: string }>;
  };
  const r38Row1482 = replayFixture.runs.TS38.find(r => r.id === 1482)!;
  const r38Row1483 = replayFixture.runs.TS38.find(r => r.id === 1483)!;
  const r38Row1484 = replayFixture.runs.TS38.find(r => r.id === 1484)!;
  assert.equal(
    runDeterministicCureAudit(r38Row1482.verdict_raw, {}).items.filter(i => i.rule === 'K-SC').length,
    0,
    'F2: Run 38 row 1482 (P5: D6 vs C1 DEFENDER LINK BROKEN) must NEVER trigger false K-SC',
  );
  assert.equal(runDeterministicCureAudit(r38Row1483.verdict_raw, {}).items.filter(i => i.rule === 'K-SC').length, 1);
  assert.equal(runDeterministicCureAudit(r38Row1484.verdict_raw, {}).items.filter(i => i.rule === 'K-SC').length, 1);
  assert.equal(
    runDeterministicCureAudit(replayFixture.runs.TS33.find(r => r.id === 1469)!.verdict_raw, {}).items.filter(i => i.rule === 'K-SC').length,
    1,
  );

  // 1c. syncPostSendBackJudgmentLines WHICH HOLDS & FINAL supersession on DEFENDER WINS / CHALLENGER WINS;
  //     untouched on UNDERDETERMINED or missing
  const contradictWhRaw = [
    'HELD -- Defender chain survives.',
    'RESULT: CHALLENGER WINS -- stale result.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- D6 stands.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'LINK TALLY',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
    'FINAL: CHALLENGER',
    'WHICH HOLDS: CHALLENGER -- stale which holds.',
  ].join('\n');
  const syncedDef = syncPostSendBackJudgmentLines(contradictWhRaw, {
    syncStandingAndResult: true,
    origVerdict: 'BROKEN',
    movedConcededSides: ['DEFENDER'],
  });
  assert.match(syncedDef.text, /^RESULT: DEFENDER WINS \[superseded original CHALLENGER WINS/m);
  assert.match(syncedDef.text, /^WHICH HOLDS: DEFENDER -- \[superseded original CHALLENGER/m);
  assert.match(syncedDef.text, /^FINAL: DEFENDER -- \[superseded original CHALLENGER/m);
  // Idempotent on second call
  assert.equal(
    syncPostSendBackJudgmentLines(syncedDef.text, {
      syncStandingAndResult: true,
      origVerdict: 'BROKEN',
      movedConcededSides: ['DEFENDER'],
    }).text,
    syncedDef.text,
  );

  // UNDERDETERMINED (2v2 COLLAPSED) must leave WHICH HOLDS & FINAL untouched
  const undRaw = [
    'PARTIAL -- Both sides collapsed.',
    'RESULT: DEFENDER WINS -- stale.',
    'CLAUSE: PARTIAL-2 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2',
    'CHALLENGE STANDING: COLLAPSED -- L=6 c=2',
    'CHALLENGER CONCEDED LINKS: 2',
    'FINAL: DEFENDER',
    'WHICH HOLDS: DEFENDER -- kept untouched on UNDERDETERMINED.',
  ].join('\n');
  const syncedUnd = syncPostSendBackJudgmentLines(undRaw, {
    syncStandingAndResult: true,
    origVerdict: 'HELD',
    movedConcededSides: ['DEFENDER'],
  });
  assert.match(syncedUnd.text, /^RESULT: UNDERDETERMINED \[superseded/m);
  assert.match(syncedUnd.text, /^WHICH HOLDS: DEFENDER -- kept untouched on UNDERDETERMINED\.$/m);
  assert.match(syncedUnd.text, /^FINAL: UNDERDETERMINED -- \[superseded original DEFENDER/m);

  // 1d. syncKeystoneRulingCard APPLIED: prose sync
  const cardRaw = [
    'KEYSTONE: D6 -- STANDS',
    'RULING -- D6 keystone -- BROKEN',
    'APPLIED: D6 fell under Commitment 15.',
  ].join('\n');
  const syncedCard = syncKeystoneRulingCard(cardRaw, 'D6', 'STANDS');
  assert.notEqual(syncedCard, cardRaw);
  assert.match(syncedCard, /RULING -- D6 keystone -- STANDS/);
  assert.match(syncedCard, /APPLIED.*superseded/i);
  assert.equal(syncKeystoneRulingCard(syncedCard, 'D6', 'STANDS'), syncedCard, 'syncKeystoneRulingCard must be idempotent');

  // 1e. Verbatim Part 3 prompts (Spots 3A, 3B, 3C -- updated to approved 80548f2c9 Commitment 15 wording)
  const spot3aSentence =
    "KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise.";
  assert.ok(POSTURE_PART2.includes(spot3aSentence));
  assert.ok(INTAKE_POSTURE_PART2.includes(spot3aSentence));
  assert.ok(POSTURE_HEADS[14].includes('textual collisions, explicit withdrawals and a keystone left without footing'));
  assert.ok(JUDGE_ENFORCER_JAGR.includes(spot3aSentence));
  assert.ok(CURE_RULE_GENERAL.includes('K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4] or when D<n> itself is left without footing (UNFOOTED_L4 / UNEXHIBITED)]'));
  assert.ok(PANEL_JUDGE_SYS_BASE.includes("When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], and 0 DEFENDER LINK BROKEN collisions)"));
});

// ============================================================================
// WAS-2: Item 2 (WALL-15805 + WALL-15812 Point 3) -- Rule/Count-Only [L4] Ban
// ============================================================================

test('WAS-2: isRuleOrCountOnlyL4 & checkSubstantiveL4Inference reject rule-only/count-only/commitment-only [L4] & NULL/empty across ALL callers including Ergo APPROVE & VETO, with 0 FP on textual [L4]', async () => {
  // 2a. Direct unit + Wrong-If NULL/empty tests
  for (const bad of [
    null as unknown as string,
    undefined as unknown as string,
    '',
    '   ',
    'Under Commitment 15, counted Premise 6 forbids KEYSTONE: D6 -- STANDS.',
    'Premises 5 and 6 are counted unexhibited, so RULE K-SC requires BROKEN.',
    'Commitment 10 and Commitment 15 require DEFENSE STANDING COLLAPSED because c=2.',
    'Under the witness rule and Rule E-KEY, the grade must be BROKEN.',
    // DEF-WAS-2: all 4 grader adversarial rule/count-only bypass shapes + multi-trigger global stripping
    'DEFENSE STANDING COLLAPSED bars DEFENDER WINS on this seat.',
    'Under the two-strike rule, two conceded premises collapse the defense and bar STANDS.',
    "The defender's premise count alone breaks D6.",
    'Conceding Premise 6 flips D6 to BROKEN under the keystone rule.',
  ]) {
    const sub = checkSubstantiveL4Inference(bad, 2);
    assert.equal(sub.ok, false, `Expected rule/count/empty [L4] to be REJECTED: ${JSON.stringify(bad)}`);
    if (bad && bad.trim()) {
      assert.equal(isRuleOrCountOnlyL4(bad).matched, true, `Expected isRuleOrCountOnlyL4=true for: ${bad}`);
    }
  }

  // Known-good textual [L4]s (including ones that also mention a Commitment or premise!) MUST PASS
  const goodL4s = [
    'Hebrews uses loins at a remove; Acts names David\'s fruit, Luke names Mary\'s womb and Joseph\'s house.',
    'Because Matthew 1:20 names the Holy Ghost as source of what is conceived, Commitment 15 leaves D6 standing on the text.',
    'Romans 1:3 names seed of David according to the flesh and Luke 1:42 names the fruit of Mary\'s womb, grounding Premise 5.',
  ];
  for (const good of goodL4s) {
    assert.equal(isRuleOrCountOnlyL4(good).matched, false, `Zero FP: textual [L4] must NOT be flagged rule-only: ${good}`);
    assert.equal(checkSubstantiveL4Inference(good, 2).ok, true, `Zero FP: textual [L4] must PASS: ${good}`);
  }

  // [F1] Verbatim stored Run 39 enforcer rows (90586, 90650, 90725, 90730) from committed fixture:
  // ALL FOUR MUST FAIL parseFourLayerWhy + isRuleOrCountOnlyL4 (with AND without layers) + checkSubstantiveL4Inference!
  const f1Fixture = JSON.parse(
    fs.readFileSync(path.join(HERE, 'fixtures', 'wave_as_ts32_ts39_replay.json'), 'utf8'),
  ) as {
    r39_enforcer_rows: Array<{ id: number; seat: string; rule: string; response_line: string }>;
  };
  assert.deepEqual(
    f1Fixture.r39_enforcer_rows.map(r => r.id),
    [90586, 90650, 90725, 90730],
    'F1 fixture must contain exact stored Run 39 rows 90586, 90650, 90725, 90730',
  );
  for (const r of f1Fixture.r39_enforcer_rows) {
    const parsed = parseFourLayerWhy(r.response_line);
    assert.equal(isRuleOrCountOnlyL4(parsed.l4).matched, true, `F1 row ${r.id} must match isRuleOrCountOnlyL4 (no layers)`);
    assert.equal(isRuleOrCountOnlyL4(parsed.l4, parsed).matched, true, `F1 row ${r.id} must match isRuleOrCountOnlyL4 (with layers)`);
    assert.equal(checkSubstantiveL4Inference(parsed.l4, 2).ok, false, `F1 row ${r.id} must fail checkSubstantiveL4Inference (no layers)`);
    assert.equal(checkSubstantiveL4Inference(parsed.l4, 2, parsed).ok, false, `F1 row ${r.id} must fail checkSubstantiveL4Inference (with layers)`);
  }

  // 2b. checkEnforcerFourLayerSubstance (used by primary Enforcer, cure, send-back, reread, Gate, Pre-JCC/Factual Appeal)
  const ruleOnlyWhy =
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost." | ' +
    '[L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
    '[L4] Under Commitment 15, counted Premise 6 forbids KEYSTONE: D6 -- STANDS.';
  const e4lReject = checkEnforcerFourLayerSubstance(ruleOnlyWhy, 'E-KEY', SAMPLE_ROUNDS_TEXT, SAMPLE_KJV, {
    verdict: 'DISAGREE',
    flaggedLine: 'KEYSTONE: D6 -- STANDS',
  });
  assert.equal(e4lReject.ok, false, 'checkEnforcerFourLayerSubstance must reject rule-only [L4]');
  assert.match(e4lReject.reason, /rule|commitment|count/i);

  const textualWhy =
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost." | ' +
    '[L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
    '[L4] Matthew 1:20 names the Holy Ghost as source while Romans 1:3 states Davidic flesh without naming Joseph as begetter.';
  const e4lPass = checkEnforcerFourLayerSubstance(textualWhy, 'E-KEY', SAMPLE_ROUNDS_TEXT, SAMPLE_KJV, {
    verdict: 'DISAGREE',
    flaggedLine: 'KEYSTONE: D6 -- STANDS',
  });
  assert.equal(e4lPass.ok, true, `Textual [L4] must PASS E-4L, got: ${e4lPass.reason}`);

  // 2c. E-ERGO-OVERSIGHT rejects rule-only [L4] on BOTH APPROVE and VETO!
  const mockCp = {
    run_token: 'ODV1-was2-ergo',
    rounds: { CR1: SAMPLE_ROUNDS_TEXT, DR1: SAMPLE_ROUNDS_TEXT },
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2', max_tokens: 4000 },
      enforcer2: { seat: 'ergo', fam: 'bedrock', api_model: 'amazon.ergo-1.0', max_tokens: 4000 },
    },
    call_costs: [],
    enforcer_log: [],
    enforcer_posture_exchanges: {},
  } as unknown as DebateCheckpoint;

  const mockDb = {
    readVersesByRefs: async () =>
      [...SAMPLE_KJV.entries()].map(([k, text]) => {
        const m = k.match(/^(.+)\s+(\d+):(\d+)$/)!;
        return { book: m[1].replace(/\b[a-z]/g, c => c.toUpperCase()), chapter: Number(m[2]), verse: Number(m[3]), text };
      }),
  };

  for (const decision of ['APPROVE', 'VETO'] as const) {
    let ovCalls = 0;
    const tx = {
      db: mockDb,
      llm: {
        call: async (req: LlmCallRequest) => {
          ovCalls++;
          const id = req.messages.map(m => m.content).join('\n').match(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/)?.[1] || 'O1.1';
          return {
            text: `OVERSIGHT: ${id} -- ${decision} -- ${ruleOnlyWhy}`,
            finish_reason: 'stop',
            prompt_tokens: 100,
            completion_tokens: 60,
          };
        },
      },
    } as unknown as OrchestratorTransports;
    const ovRes = await runErgoOversightGate(
      mockCp,
      [
        {
          id: 'O1.1',
          seat: 'sol',
          rule: 'E-KEY',
          item: 'KEYSTONE: D6',
          judge_line: 'KEYSTONE: D6 -- STANDS',
          enforcer_right: 'BROKEN',
          enforcer_why: textualWhy,
        },
      ],
      tx,
      'panel',
      'PANEL_OVERSIGHT_TEST',
      { kjvMap: SAMPLE_KJV },
    );
    assert.equal(ovCalls, 2, `Ergo ${decision} with rule-only [L4] must trigger retry (2 calls)`);
    assert.equal(
      ovRes.approvedIds.has('O1.1'),
      false,
      `Ergo ${decision} with rule-only [L4] on both attempts must NOT approve O1.1`,
    );
    if (decision === 'VETO') {
      assert.match(
        String(ovRes.vetoedById.get('O1.1') || ''),
        /OVERSIGHT_FAIL_CLOSED|E-4L|rule|commitment|count/i,
        'Ergo VETO with rule-only [L4] on both attempts must FAIL closed via E-4L (not silently accept rule-only VETO)',
      );
    }
  }

  // 2d. Verbatim Part 4 prompts (Spots 4A, 4B, 4C)
  const spot4Phrase = 'rule-only, count-only, or commitment-only [L4]';
  const stagesPanelSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator', 'stages_panel.ts'), 'utf8');
  assert.ok(JUDGE_ENFORCER_RULES.includes(spot4Phrase));
  assert.ok(REREAD_HEAD.includes(spot4Phrase));
  assert.ok(buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', reason: 'test', four_layer_ok: true }]).includes(spot4Phrase));
  assert.ok(buildGateUserPrompt([{ gid: 'G1', kind: 'KEYSTONE', src: 'E-KEY', why: 'test', four_layer_ok: true }], false).includes(spot4Phrase));
  assert.ok(stagesPanelSrc.includes(spot4Phrase));
});

// ============================================================================
// WAS-3: Item 3 (WALL-15805 + WALL-15812 Point 2, Rulings 382/383)
// ============================================================================

test('WAS-3: Plain prompts strip ONLY the 3 DG-61 substrings (Plain csys 9407 B / e351ff95d1994608, Plain dsys 9411 B / 7fcbf7d1e80532be, 0 DG- leaks) while Oracle keeps DG-61 verbatim', () => {
  assert.equal(EXPECTED_PLAIN_CSYS_LENGTH, 9407);
  assert.equal(EXPECTED_PLAIN_CSYS_SHA256_16, 'e351ff95d1994608');

  // Exact byte deltas between REV50_* and PLAIN_* constants (-27, -27, -8)
  assert.equal(REV50_DEF_BURDEN.length - PLAIN_DEF_BURDEN.length, 27);
  assert.equal(REV50_CH_BURDEN.length - PLAIN_CH_BURDEN.length, 27);
  assert.equal(REV50_PROVE.length - PLAIN_PROVE.length, 8);
  assert.equal(/\bDG-\d+\b/i.test(PLAIN_DEF_BURDEN + PLAIN_CH_BURDEN + PLAIN_PROVE), false);
  assert.equal(REV50_DEF_BURDEN.includes('DG-61'), true);
  assert.equal(REV50_CH_BURDEN.includes('DG-61'), true);
  assert.equal(REV50_PROVE.includes('DG-61'), true);

  // Rendered Plain csys & Plain dsys have 0 DG-* leaks; Oracle dsys & Oracle csys retain DG-61
  const std = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8: guard text',
    conclusionsText: 'Sight 32: sight text',
  });
  assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9407);
  assert.equal(sha256_16(std.csys), 'e351ff95d1994608');
  assert.equal(/\bDG-\d+\b/i.test(std.csys), false, 'Plain csys must have 0 DG-* leaks');
  assert.equal(std.dsys.includes('DG-61'), true, 'Oracle dsys must retain DG-61');

  const rev = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: 'DG-8: guard text',
    conclusionsText: 'Sight 32: sight text',
  });
  assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9411);
  assert.equal(sha256_16(rev.dsys), '7fcbf7d1e80532be');
  assert.equal(/\bDG-\d+\b/i.test(rev.dsys), false, 'Plain dsys must have 0 DG-* leaks');
  assert.equal(rev.csys.includes('DG-61'), true, 'Oracle csys must retain DG-61');
});

// ============================================================================
// WAS-4: Items 4 & 5 (WALL-15806, WALL-15807, Ruling 116)
// ============================================================================

test('WAS-4: Full phase restatement in Oracle C1..C4 & D1..D4 (0 bleed to Plain, C4_USER_TEMPLATE untouched) + deterministic extractCr3DefenderAuditBlock for Oracle C3 ONLY', () => {
  const rounds = {
    CR1: [
      '## DECLARED CHAIN -- the links your case stands on',
      '1. Matthew 1:16 stops begetting at Joseph.',
      '2. Conception is of the Holy Ghost.',
      '3. Mary asks how and Luke 1:35 answers.',
      '4. Joseph was minded to put her away privily.',
      '5. A virgin shall conceive.',
      '6. Therefore Christ had no biological father.',
    ].join('\n'),
    DR1: 'Challenger opening.',
    CR2: 'Defender R2.',
    DR2: 'Challenger R2.',
    CR3: [
      '## LINK 3 [premise 2]: NARROWED TO: the answer states the Holy Ghost as actor upon Mary.',
      'Dropped: that eperchomai or episkiazo is lexically a word of begetting.',
      '## LINK 4: NARROWED TO: the angel grounds the command to take Mary in "of the Holy Ghost".',
      'Dropped: the inference that the putting away shows Joseph reasoning as one who was not the cause. I grant that the fear stated there is infamy.',
      '## LINK 6 [premise 6]: NARROWED TO: Hebrews 7:14 states our Lord sprang out of Juda.',
      'Dropped (CONCEDED): that the name-giver house reckons the child tribe.',
    ].join('\n'),
    DR3: 'Challenger R3.',
    CR4: 'Defender R4.',
  };

  // Phase restatement constants present on Oracle C1..C4 and D1..D4 ONLY
  const chalTails = { C1: ORACLE_CHAL_PHASE_TAIL_C1, C2: ORACLE_CHAL_PHASE_TAIL_C2, C3: ORACLE_CHAL_PHASE_TAIL_C3, C4: ORACLE_CHAL_PHASE_TAIL_C4 };
  const defTails = { D1: ORACLE_DEF_PHASE_TAIL_D1, D2: ORACLE_DEF_PHASE_TAIL_D2, D3: ORACLE_DEF_PHASE_TAIL_D3, D4: ORACLE_DEF_PHASE_TAIL_D4 };

  for (const ck of ['C1', 'C2', 'C3', 'C4'] as const) {
    const o = buildRoundUserPrompt({ roundKey: ck, topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds });
    const p = buildRoundUserPrompt({ roundKey: ck, topic: 'T', dpos: 'D', cpos: 'C', isOracle: false, rounds });
    assert.ok(o.includes(ORACLE_CHAL_PHASE_OBJECTIVE_CORE.trim()), `Oracle ${ck} missing phase objective core`);
    assert.ok(o.includes(chalTails[ck].trim()), `Oracle ${ck} missing phase tail`);
    assert.equal(p.includes(ORACLE_CHAL_PHASE_OBJECTIVE_CORE.trim()), false, `Plain ${ck} must NOT receive Oracle phase core`);
    assert.equal(p.includes(chalTails[ck].trim()), false, `Plain ${ck} must NOT receive Oracle phase tail`);
  }
  // Wave BG Q6 / Ruling 175: ORACLE_DEF_PHASE_TAIL_D4 carries defensive-first + round-4 already-laid fault rule
  assert.ok(ORACLE_DEF_PHASE_TAIL_D4.includes('DEFENSIVE FIRST:'));
  assert.ok(ORACLE_DEF_PHASE_TAIL_D4.includes('In round 4, press only faults already laid.'));
  for (const dk of ['D1', 'D2', 'D3', 'D4'] as const) {
    const o = buildRoundUserPrompt({ roundKey: dk, topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds });
    const p = buildRoundUserPrompt({ roundKey: dk, topic: 'T', dpos: 'D', cpos: 'C', isOracle: false, rounds });
    assert.ok(o.includes(ORACLE_DEF_PHASE_WEAKNESS_CORE.trim()), `Oracle ${dk} missing phase weakness core`);
    if (defTails[dk].trim()) {
      assert.ok(o.includes(defTails[dk].trim()), `Oracle ${dk} missing phase tail`);
      assert.equal(p.includes(defTails[dk].trim()), false, `Plain ${dk} must NOT receive Oracle phase tail`);
    }
    assert.equal(p.includes(ORACLE_DEF_PHASE_WEAKNESS_CORE.trim()), false, `Plain ${dk} must NOT receive Oracle phase core`);
  }

  // Locked C4_USER_TEMPLATE untouched (Plain C4 keeps NO NEW PRESS rule, zero Oracle strings)
  const plainC4Check = buildRoundUserPrompt({ roundKey: 'C4', topic: 'T', dpos: 'D', cpos: 'C', isOracle: false, rounds });
  assert.ok(plainC4Check.includes('NO NEW PRESS'));
  assert.equal(plainC4Check.includes('ORACLE CHALLENGER'), false);

  // Zero-LLM extractCr3DefenderAuditBlock extracts LINK 3, LINK 4 (unpressed!), and LINK 6 narrowings
  const auditBlock = extractCr3DefenderAuditBlock(rounds.CR3, rounds.CR1);
  assert.ok(auditBlock.includes('LINK 3 (NARROWED)'));
  assert.ok(auditBlock.includes('LINK 4 (NARROWED)'));
  assert.ok(auditBlock.includes('LINK 6 (NARROWED)'));
  assert.ok(auditBlock.includes('Dropped: the inference that the putting away'));

  // computeRoundPromptExtras wires cr3_audit ONLY on Oracle C3 (0 bleed on Plain C3)
  const exOracleC3 = computeRoundPromptExtras('C3', rounds, '', true);
  const exPlainC3 = computeRoundPromptExtras('C3', rounds, '', false);
  assert.ok(String(exOracleC3.extras.cr3_audit || '').includes('LINK 4 (NARROWED)'));
  assert.equal(exPlainC3.extras.cr3_audit, undefined, 'Plain C3 must NOT receive cr3_audit');

  const promptOracleC3 = buildRoundUserPrompt({ roundKey: 'C3', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds, extras: exOracleC3.extras });
  const promptPlainC3 = buildRoundUserPrompt({ roundKey: 'C3', topic: 'T', dpos: 'D', cpos: 'C', isOracle: false, rounds, extras: exPlainC3.extras });
  assert.ok(promptOracleC3.includes('DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT (D1..Dn)'));
  assert.ok(promptOracleC3.includes('LINK 4 (NARROWED)'));
  assert.equal(promptPlainC3.includes('DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT'), false);
});

// ============================================================================
// WAS-5: Item 6 (BUG-R39-1, BUG-R39-2, BUG-R39-3, Symmetric E-KEY, WALL-15805 #4 & #5)
// ============================================================================

test('WAS-5a (BUG-R39-1): parseFourLayerWhy parses verbatim Run 39 qwen4max msg[8] as 1 clean [L4] block (100c -> E-4L PASS), preserves Rule 3b continuers, safe on null/empty', () => {
  // Verbatim Run 39 qwen4max msg[8] (had inline `premise 5 is graded as the [L4] its rows exhibit` inside `-- WHY IT FAILS:`)
  const qwenMsg8 =
    'K-SU (SENTENCE D6 vs C1): CHANGE TO -- D6 vs C1 (Acts 2:30): UNDERDETERMINED -- loins are used of ancestry at a remove, so these rows leave the last parent open -- POINT: P6 -- ' +
    'GROUND: [L1] Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" | ' +
    '[L2] osphys (G3751): "of uncertain affinity; the loin (externally), i.e. the hip; internally (by extension) procreative power:--loin." | ' +
    '[L3] Hebrews 7:5 "though they come out of the loins of Abraham:"; Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."; Luke 1:32 "the Lord God shall give unto him the throne of his father David:"; Luke 1:42 "blessed [is] the fruit of thy womb"; Luke 2:4 "(because he was of the house and lineage of David:)"; Luke 2:5 "To be taxed with Mary his espoused wife, being great with child." -- ' +
    'OPEN: the final link in the descent; defender [CR4] "The two rows are consistent with Mary\'s own place in David\'s line", challenger [DR4] "the man the rows name beside Mary, of the house of David, is Joseph" -- ' +
    'DECIDES [L4]: "Hebrews uses loins at a remove; Acts names David\'s fruit, Luke names Mary\'s womb and Joseph\'s house." -- ' +
    'FROM: [L1] Acts 2:30 | [L2] osphys (G3751) | [L3] Hebrews 7:5, Hebrews 7:10, Luke 1:42, Luke 2:4 -- ' +
    'MEETS: [CR4] "The seed rows are met by descent through the flesh Mary bore." -- ' +
    'WHY IT FAILS: no lower layer excludes it, so the point stays open; on these same layers the Romans 1:3, Acts 2:30 and Hebrews 7:14 presses are met, premise 5 is graded as the [L4] its rows exhibit and premise 6\'s kept limb carries the R1 position, so CONCEDED LINKS: 0, DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0, KEYSTONE: D6 -- STANDS, P6 tallies SPLIT, and the FORCED line under D6 vs C1 is RETRACTED.';

  const parsed = parseFourLayerWhy(qwenMsg8);
  assert.equal(parsed.l4Blocks.length, 1, `Expected 1 [L4] block, got ${parsed.l4Blocks.length}: ${JSON.stringify(parsed.l4Blocks)}`);
  assert.equal(parsed.l4.length, 100);
  assert.equal(parsed.l4, "Hebrews uses loins at a remove; Acts names David's fruit, Luke names Mary's womb and Joseph's house.");
  assert.equal(checkSubstantiveL4Inference(parsed.l4, 2, parsed).ok, true);

  // Rule 3b continuers (`its`, `which`, `that`, `of`, `stated`) inline mention safety + null/empty safety
  const inlinePos = parseFourLayerWhy('[L1] Romans 1:3 "seed of David" | [L3] Luke 1:42 "fruit of thy womb" | [L4] Seed and womb rows stand together, while the [L4] its rows exhibit stays bounded.');
  assert.equal(inlinePos.l4Blocks.length, 1);
  assert.equal((parseFourLayerWhy('').l4Blocks || []).length, 0);
  assert.equal((parseFourLayerWhy(null as unknown as string).l4Blocks || []).length, 0);
});

test('WAS-5b (BUG-R39-2): K-G7 OOR COUNTED emits real line + extra_lines; gateEvaluateReply applies 1-to-N COUNTED -> TOUCHES NO LINK across all 5 Run 39 deepseek lines & dedups G1/G3 CONCEDED LINKS:', () => {
  const dsRaw = [
    'DEFENSE STANDING: COLLAPSED -- L=6 c=3 -- stale collapsed standing.',
    'CONCEDED LINKS: 0 -- The three challenged premises are each spared on the kept limbs.',
    'OUT-OF-ROUND CONCESSIONS:',
    'DEFENDER | CR4 | "I grant the fear stated is infamy." -- COUNTED: concedes listed Premise 3.',
    'DEFENDER | CR4 | "I grant no row states Mary house in words." -- COUNTED: concedes listed Premise 5.',
    'DEFENDER | CR4 | "I concede the limit: the support is inference." -- COUNTED: admits inference.',
    'DEFENDER | CR4 | "I grant it states Elisabeth line and not Mary tribe." -- COUNTED: concedes Luke 1:5.',
    'DEFENDER | CR4 | "I grant that pedigree is shown by the father house." -- COUNTED: concedes reckoning.',
  ].join('\n');

  const audit = runDeterministicCureAudit(dsRaw, {});
  const oorItem = audit.items.find(i => i.rule === 'K-G7' && /OOR\s+COUNTED/i.test(String(i.link || '')));
  assert.ok(oorItem, 'K-G7 OOR COUNTED must fire on 5 COUNTED lines vs CONCEDED LINKS: 0');
  assert.equal(String(oorItem.line).includes('||'), false, 'K-G7 OOR line must be a single real judgment line (no synthetic ||)');
  assert.equal((oorItem.extra_lines || []).length, 5, 'K-G7 OOR extra_lines must hold all 5 OOR COUNTED lines');

  // Simulate Gate after groundSendBackCandidatesWithEnforcer replaced `why` with Enforcer's 4-layer reason
  const g1 = {
    gid: 'G1',
    key: 'E-RECHK|K-G7|R1',
    src: 'E-RECHK',
    kind: 'RECHK',
    why: '(right: DOES NOT FOLLOW) [L1] Matthew 1:20 "..." | [L3] Romans 1:3 "..." | [L4] Standing must match count 0.',
    lines: [
      'DEFENSE STANDING: COLLAPSED -- L=6 c=3 -- stale collapsed standing.',
      'CONCEDED LINKS: 0 -- The three challenged premises are each spared on the kept limbs.',
    ],
  };
  const g3 = {
    gid: 'G3',
    key: 'E-RECHK|K-G7|R3',
    src: 'E-RECHK',
    kind: 'RECHK',
    why: '(right: DOES NOT FOLLOW) [L1] Matthew 1:20 "..." | [L3] Romans 1:3 "..." | [L4] Retract the COUNTED tags.',
    lines: [String(oorItem.line), ...(oorItem.extra_lines || [])],
  };
  const reply = [
    'GATE: G1 || CHANGE TO: DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- kept limbs carry chain; CONCEDED LINKS: 0. || [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost." | [L2] gennao (G1080) | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Matthew 1:20 names the Holy Ghost and Romans 1:3 states Davidic flesh so the kept limbs carry the chain.',
    'GATE: G3 || CHANGE TO: CONCEDED LINKS: 0 -- the COUNTED tags under OUT-OF-ROUND CONCESSIONS are RETRACTED and read TOUCHES NO LINK: dropped limbs are not load-bearing on the kept chain. || [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost." | [L2] gennao (G1080) | [L3] Romans 1:3 "which was made of the seed of David according to the flesh;" | [L4] Retracted OOR tags do not touch any declared link on Matthew 1:20 and Romans 1:3.',
  ].join('\n');

  const evalRes = gateEvaluateReply(
    dsRaw,
    [g1, g3],
    reply,
    { CR1: `${SAMPLE_ROUNDS_TEXT} gennao (G1080)` },
    { kjvMap: SAMPLE_KJV },
  );
  assert.equal(evalRes.res.find(r => r.gid === 'G1')?.cured, true, 'G1 must be CURED');
  assert.equal(evalRes.res.find(r => r.gid === 'G3')?.cured, true, 'G3 must be CURED');
  const remCounted = String(evalRes.T1 || '').split('\n').filter(l => /DEFENDER\s*\|\s*CR4\b.*COUNTED/i.test(l));
  assert.equal(remCounted.length, 0, 'ALL 5 OOR COUNTED lines must be retagged TOUCHES NO LINK');
  const postOor = runDeterministicCureAudit(String(evalRes.T1 || ''), {}).items.filter(
    i => i.rule === 'K-G7' && /OOR/i.test(String(i.link || '')),
  );
  assert.equal(postOor.length, 0, '0 residual K-G7 OOR hits after G3 apply');
});

test('WAS-5c (BUG-R39-3 + WALL-15805 #5 + Symmetric E-KEY + WALL-15805 #4 K-N): spark 1487 edit/sync/OOR bypass, Spot 5A boilerplate gone, symmetric E-PREM/E-KEY guard, chatgpt 1486 K-N', () => {
  // 1. Spot 5A boilerplate removed from PANEL_JUDGE_SYS_BASE
  assert.equal(PANEL_JUDGE_SYS_BASE.includes('One sentence of justification.'), false);
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('<one sentence explaining the standing from the record>'));

  // 2. applyCureReplyEdits preserves `-- POINT: P<n>` & colon/verse on collision edits
  const sparkBefore = [
    'HELD -- Chain holds.',
    'RESULT: DEFENDER WINS -- Chain holds.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D2 vs C5 (Luke 1:35): DEFENDER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 1:35 "The Holy Ghost shall come upon thee"',
    'LINK TALLY',
    'P1: CHALLENGER -- BASIS: D2 vs C5 Luke 1:35 broken.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 0',
    'FINAL: CHALLENGER',
    'WHICH HOLDS: DEFENDER -- Chain holds.',
  ].join('\n');
  const editRes = applyCureReplyEdits(
    sparkBefore,
    'K-B (D2 vs C5): RESTATED: D2 vs C5 UNDERDETERMINED -- both readings remain open on Luke 1:35.',
    [{ rule: 'K-B', link: 'D2 vs C5', line: 'D2 vs C5 (Luke 1:35): DEFENDER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 1:35 "The Holy Ghost shall come upon thee"' }],
  );
  assert.equal(editRes.applied_count, 1);
  assert.match(editRes.text, /D2 vs C5 \(Luke 1:35\): UNDERDETERMINED -- both readings remain open on Luke 1:35\. -- POINT: P1/);

  // Bare `D2 vs C5 UNDERDETERMINED` (legacy spark 1487 shape without colon) is recognized by syncPostSendBackJudgmentLines
  const bareSparkRaw = sparkBefore.replace(
    'D2 vs C5 (Luke 1:35): DEFENDER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 1:35 "The Holy Ghost shall come upon thee"',
    'D2 vs C5 UNDERDETERMINED -- open on Luke 1:35 -- POINT: P1',
  );
  const syncedBare = syncPostSendBackJudgmentLines(bareSparkRaw, {
    syncStandingAndResult: true,
    movedPairs: [{ pair: 'D2 vs C5', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' }],
  });
  assert.match(syncedBare.text, /TALLY TOTAL:\s*DEFENDER 0 \| CHALLENGER 0 \| SPLIT 1/);

  // CRLF hardening: Windows CRLF input also syncs TALLY TOTAL cleanly
  const syncedBareCrlf = syncPostSendBackJudgmentLines(bareSparkRaw.replace(/\n/g, '\r\n'), {
    syncStandingAndResult: true,
    movedPairs: [{ pair: 'D2 vs C5', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' }],
  });
  assert.match(syncedBareCrlf.text, /TALLY TOTAL:\s*DEFENDER 0 \| CHALLENGER 0 \| SPLIT 1/);

  // runCureEvaluate syncs LINK TALLY / TALLY TOTAL after cure moves D2 vs C5 off DEFENDER LINK BROKEN
  const cureOut = runCureEvaluate(
    {
      seat: 'spark',
      api_model: 'spark-test',
      raw_text: sparkBefore,
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [
        {
          rule: 'K-B',
          link: 'D2 vs C5',
          line: 'D2 vs C5 (Luke 1:35): DEFENDER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 1:35 "The Holy Ghost shall come upon thee"',
          why: 'bare absence',
          live: true,
        },
      ],
      drv_uncured: 1,
      removed: false,
    } as unknown as JudgeSeatOutcome,
    'K-B (D2 vs C5): RESTATED: D2 vs C5 (Luke 1:35): UNDERDETERMINED -- GROUND: [L1] Luke 1:35 "The Holy Ghost shall come upon thee" | [L3] Matthew 1:20 "of the Holy Ghost" | [L4] Luke 1:35 names the Holy Ghost coming upon Mary while Matthew 1:20 names the Holy Ghost as source of conception.',
    { cure_trial_resend: false },
    { CR1: 'Luke 1:35 "The Holy Ghost shall come upon thee" Matthew 1:20 "of the Holy Ghost"' },
    { kjvMap: SAMPLE_KJV },
  );
  assert.match(cureOut.outcome.raw_text, /TALLY TOTAL:\s*DEFENDER 0 \| CHALLENGER 0 \| SPLIT 1/);

  // Mechanical E-OOR / vp1Oor2024 check bypasses substantive Gate veto (`isDeterministicTallyRule` & `isMechanicalValidatorRejection`),
  // while [N2] ensures substantive E-APPLY or E-OOR notes merely mentioning "Link Examination" NEVER bypass Ergo oversight!
  assert.equal(isDeterministicTallyRule('E-OOR', 'vp1Oor2024: names [CR3] Link Examination'), true);
  assert.equal(isDeterministicTallyRule('E-OOR', 'Link Examination ([CR3]) is not a Closing Statement'), true);
  assert.equal(isDeterministicTallyRule('E-APPLY', 'Link Examination concession eligibility override'), false, 'N2: E-APPLY mentioning Link Examination must NOT bypass Ergo');
  assert.equal(isDeterministicTallyRule('E-OOR', 'substantive load-bearing narrowing in Link Examination'), false, 'N2: substantive E-OOR mentioning Link Examination must NOT bypass Ergo');
  assert.equal(isMechanicalValidatorRejection('vp1Oor2024: quoted sentence not found verbatim', 'E-OOR'), true);
  assert.equal(isDeterministicTallyRule('E-COL', 'D1 vs C1'), false);

  // 3. Symmetric same-batch E-PREM SPARED + E-KEY BROKEN|WITHDRAWN suppression
  const symDisagreements = [
    {
      seat: 'deepseek',
      id: 'P1.1',
      rule: 'E-PREM',
      item: 'DEFENDER Premise 6',
      verdict: 'DISAGREE',
      right: 'SPARED',
      reason: 'Premise 6 is spared on kept limb.',
      flagged_line: 'CONCEDED LINKS: 1 -- Premise 6.',
    },
    {
      seat: 'deepseek',
      id: 'K1.1',
      rule: 'E-KEY',
      item: 'KEYSTONE: D6',
      verdict: 'DISAGREE',
      right: 'WITHDRAWN',
      reason: 'Keystone withdrawn because Premise 6 was counted.',
      flagged_line: 'KEYSTONE: D6 -- STANDS',
    },
  ] as Parameters<typeof suppressStage1ConflictingEKeyStands>[0];
  const symLogs: EnforcerLogEntry[] = [
    {
      run_token: 'ODV1-sym',
      seat: 'deepseek',
      kind: 'enforcer_check',
      rule: 'E-KEY',
      item: 'KEYSTONE: D6',
      cure_status: null,
      cure_reason: 'Keystone withdrawn because Premise 6 was counted.',
    },
  ];
  const symRes = suppressStage1ConflictingEKeyStands(
    symDisagreements,
    symLogs,
    [{ seat: 'deepseek', raw_text: 'KEYSTONE: D6 -- STANDS\nCONCEDED LINKS: 1 -- Premise 6.' } as JudgeSeatOutcome],
    { DR2: 'UNSUPPORTED-L4 PREMISES\n6. LINK 6: "quote"' },
    { run_token: 'ODV1-sym', seat_role: 'panel' },
  );
  assert.equal(symRes.suppressed.length, 1, 'Same-batch E-PREM SPARED + E-KEY WITHDRAWN must suppress E-KEY');
  assert.equal(symRes.disagreements.some(d => d.rule === 'E-KEY'), false);

  // 4. WALL-15805 #4: K-N NARROWING (1) catches Run 39 chatgpt 1486 Premises 3 & 6 without inline CONCEDED LINKS quotes,
  //    while passing a judge who quotes [CR1] and tests the kept limb
  const knRounds = {
    CR1: 'DECLARED CHAIN\n4. Joseph knew he was not the cause.\n6. Christ had no biological father.',
    DR2: 'UNSUPPORTED-L4 PREMISES\n3. LINK 4: "Joseph reasoned as one not the cause"\n6. LINK 6: "name-giver house reckons the tribe"',
    CR3: [
      '## LINK 4: NARROWED TO: the angel grounds taking Mary in "of the Holy Ghost".',
      'Dropped: the inference that the putting away shows Joseph reasoning as one who was not the cause.',
      '## LINK 6 [premise 6]: NARROWED TO: Hebrews 7:14 states our Lord sprang out of Juda.',
      'Dropped (CONCEDED): that the name-giver house reckons the tribe.',
    ].join('\n'),
  };
  const gpt1486Bad = [
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 3: CONCEDED (stated); Premise 6: CONCEDED (stated).',
    'RULING -- defender premise 3 -- CONCEDED (stated)',
    'APPLIED: In [CR3] LINK 4: NARROWED TO: the angel grounds taking Mary. Dropped: "the inference that the putting away shows Joseph reasoning as one who was not the cause." Counted CONCEDED (stated).',
    'RULING -- defender premise 6 -- CONCEDED (stated)',
    'APPLIED: In [CR3] LINK 6: NARROWED TO: Hebrews 7:14. Dropped: "that the name-giver house reckons the tribe." Counted CONCEDED (stated).',
  ].join('\n');
  const knBad = runDeterministicCureAudit(gpt1486Bad, { rounds: knRounds }).items.filter(i => i.rule === 'K-N');
  assert.equal(knBad.length, 0, `Wave AU Ruling 127: K-N(a) narrowing second-guessing stripped (0 hits), got ${knBad.length}`);

  const gptGoodNarrowingTest = [
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CONCEDED LINKS: 1 -- Premise 3: CONCEDED (stated).',
    'RULING -- defender premise 3 -- CONCEDED (stated)',
    'APPLIED: In [CR1] declared position "Joseph knew he was not the cause", the kept limb of [CR3] LINK 4: NARROWED TO cannot carry the R1 position without the dropped limb, so Premise 3 is CONCEDED (stated).',
  ].join('\n');
  const knGood = runDeterministicCureAudit(gptGoodNarrowingTest, { rounds: knRounds }).items.filter(i => i.rule === 'K-N');
  assert.equal(knGood.length, 0, 'Zero FP: judge quoting [CR1] R1 position and proving kept limb cannot carry it must PASS K-N');
});
