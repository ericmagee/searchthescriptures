/**
 * Phase 50 -- Wave AQ (debate-engine-ts v0.53.0):
 *   1. Approved Concise Layer 4 Rule Placement (`L4 field length MAX is 130 char.`) across all 24
 *      prompt & cure-feedback surfaces (`WAVE_AQ_L4_RULE_REVIEW.md` / Ruling 77), preserving [L3],
 *      `applyDraftRulebookPatches` anchor, `0` Wave AJ/AL/AM shields, and `prompts/intake_prompts.ts`
 *      0-byte diff (locked Plain `csys`/`dsys` + Oracle prompts untouched).
 *   2. BUG-R37-1 (P0 High): Compound standing+conceded Gate `CHANGE TO:` split (`core/gate.ts`) +
 *      `E-RECHK|K-G7` SOFT non-evicting tier preservation (`core/panel_pipeline.ts`), replayed on
 *      real stored Run 37 `judge_evicted_chatgpt.txt` (`#89514`/`#89515`).
 *   3. BUG-R37-2 + W4-LXX-1/2: Per-clause `K-LXX` (`core/panel_cure_audit.ts`) clearing real Run 37
 *      `judge_1480_sol.txt` line 154 (`"No reading rests on the Septuagint."`), while catching
 *      `"no doubt"`/`"no question"` (`W4-LXX-1`) and unrelated-object refusal verbs (`W4-LXX-2`).
 *   4. BUG-R36-1 (expanded): `pkgOOR` (`core/sendback.ts`) + `K-S3` (`core/panel_cure_audit.ts`)
 *      clearing real Run 37 `judge_1481_deepseek.txt` 10/10 single-quoted pipe-column lines
 *      (`#89614..89623`) and `judge_1480_sol.txt` `CHALLENGER | DR4 | NONE:` (`#89427`, `#89123`),
 *      while catching fabricated quotes and non-close `COUNTED:`.
 *   5. BUG-R36-3: `E-CLOSECON` `cure_reason` distinguishes single-copy candidate vs 2-of-2 consensus.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { evaluateCureReplySubstance, L4_MAX_CHARS_RULE } from '../core/cure.ts';
import { eplOk } from '../core/enforcer_parse.ts';
import {
  gateEvaluateReply,
  scanSck624SelfCheck,
  splitCompoundStandingConcededChange,
  type GateItemSpec,
} from '../core/gate.ts';
import { runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import {
  extractJudgeEnforcerItems,
  parseConcededLinksPerPremise,
  runRereadAndGate,
  type SeatCureOutcome,
} from '../core/panel_pipeline.ts';
import {
  isSameGradeEnforcerDisagree,
  sbApply,
  scanPkgOorCloseConcessions,
  vp1Oor2024,
  type SendBackItemSpec,
} from '../core/sendback.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { checkRereadValidity, extractReplacedWordGrade } from '../handlers/reread.ts';
import { groupEPremDisagreementsForSendBack } from '../orchestrator/stages_panel.ts';
import { formatCloseEnforcerCureReason } from '../orchestrator/stages_rounds.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import {
  applyDraftRulebookPatches,
  buildEnforcerSystemPrefix,
  buildGateUserPrompt,
  buildPanelCureUserPrompt,
  buildSendBackUserPrompt,
  CURE_RULE_GENERAL,
  ENFORCER_FOLLOWUP_RULES,
  ENFORCER_FOUR_LAYER_CORE,
  ENFORCER_POSTURE_PROMPT,
  injectEnforcerFourLayerCoreIntoMessages,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(HERE, '..');
const RUN37_DIR = path.join(HERE, 'fixtures', 'run_ts37');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function readEngineRel(rel: string): string {
  return fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
}

function nonCommentLines(src: string): string {
  return src
    .split('\n')
    .filter(l => {
      const t = l.trimStart();
      return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*');
    })
    .join('\n');
}

function loadRun37Rounds(): Record<string, string> {
  const tr = fs.readFileSync(path.join(RUN37_DIR, 'transcript_rounds.txt'), 'utf8');
  const parts = tr.split(/================ ([A-Z0-9_]+) \(\d+ chars\) ================\r?\n/);
  const sec: Record<string, string> = {};
  for (let i = 1; i < parts.length; i += 2) {
    sec[parts[i]] = parts[i + 1] || '';
  }
  return {
    CR1: sec.ENGINE_R1 || '',
    CR2: sec.ENGINE_R2 || '',
    CR3: sec.ENGINE_R3 || '',
    DR3: sec.CHALLENGER_R3 || '',
    CR4: sec.DEFENDER_R4 || '',
    DR4: sec.CHALLENGER_R4 || '',
  };
}

function makeOutcome(overrides: Partial<SeatCureOutcome> = {}): SeatCureOutcome {
  return {
    seat: 'chatgpt',
    api_model: 'gpt-6.1-terra',
    fam: 'openai',
    role: 'panel',
    raw_text: '',
    verdict_tag: 'PARTIAL',
    framework_verdict: 'PARTIAL',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 3,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    removed: false,
    ...overrides,
  };
}

test('WAQ-1: SERVICE_VERSION 0.53.0, all 24 approved L4 surfaces clean, [L3] & anchor preserved, 0 shields, intake_prompts 0-byte diff', () => {
  assert.ok(/^0\.(?:5[3-9]|[6-9]\d)\.\d+$/.test(SERVICE_VERSION), `SERVICE_VERSION >= 0.53.0 (got ${SERVICE_VERSION})`);
  assert.equal(L4_MAX_CHARS_RULE, 'L4 field length MAX is 130 char.');

  const selfSrc = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(selfSrc.includes('\r\n'), false, 'test file must be LF-only');
  assert.equal(/[\u2014\u2013]/.test(selfSrc), false, 'test file must have 0 em/en dashes');

  // 1. All rendered prompt surfaces carry exact approved concise L4 rule
  const sbPrompt = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-COL', flagged_line: 'D6 vs C3: DEFENDER LINK BROKEN', reason: 'sample', four_layer_ok: true },
  ]);
  const gatePrompt = buildGateUserPrompt(
    [{ gid: 'G1', kind: 'K-CNT', src: 'E-GATE B7', why: 'sample', four_layer_ok: true }],
    true,
  );
  const curePrompt = buildPanelCureUserPrompt(
    [{ rule: 'K-L4LEN', link: 'D1', line: 'D1 vs C1: [L4] overlong', why: L4_MAX_CHARS_RULE, four_layer_ok: true }],
    'K-L4LEN',
  );
  const closeNorm = injectEnforcerFourLayerCoreIntoMessages(
    [{ role: 'system', content: 'You are the Close Enforcer. | [L4] inference' }],
    'CLOSE_ENFORCER',
  )[0].content;
  const acxArr = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-waq-test' },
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
  const acxUser = acxFirst.acx_skip ? '' : String(acxFirst.body.messages[1]?.content || '');

  const mustCarryConciseL4: Array<[string, string]> = [
    ['ENFORCER_FOUR_LAYER_CORE', ENFORCER_FOUR_LAYER_CORE],
    ['ENFORCER_POSTURE_PROMPT', ENFORCER_POSTURE_PROMPT],
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['POSTURE_PART2', POSTURE_PART2],
    ['CURE_RULE_GENERAL', CURE_RULE_GENERAL],
    ['ENFORCER_FOLLOWUP_RULES', ENFORCER_FOLLOWUP_RULES],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
    ['JUDGE_ENFORCER_USER_ROLE_REMINDER', JUDGE_ENFORCER_USER_ROLE_REMINDER],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
    ['buildSendBackUserPrompt', sbPrompt],
    ['buildGateUserPrompt', gatePrompt],
    ['buildPanelCureUserPrompt', curePrompt],
    ['buildEnforcerSystemPrefix', buildEnforcerSystemPrefix({ CR1: 'c1', DR1: 'd1' })],
    ['injectEnforcerFourLayerCoreIntoMessages', closeNorm],
    ['qr_and_contradiction.ts', nonCommentLines(readEngineRel('core/qr_and_contradiction.ts'))],
    ['stages_panel.ts', nonCommentLines(readEngineRel('orchestrator/stages_panel.ts'))],
    ['stages_rounds.ts', nonCommentLines(readEngineRel('orchestrator/stages_rounds.ts'))],
    ['assume_check_build.user', acxUser],
  ];
  for (const [name, txt] of mustCarryConciseL4) {
    assert.ok(
      txt.includes('L4 field length MAX is 130 char.'),
      `${name} must carry exact approved concise L4 rule`,
    );
  }

  // Surface 24: K-L4LEN retract rejection message in core/cure.ts
  const retractEval = evaluateCureReplySubstance(
    [{ rule: 'K-L4LEN', link: 'D1', line: 'D1: ...', why: 'L4 over 130 chars' }],
    'K-L4LEN (D1): RETRACTED',
    {},
  );
  assert.equal(retractEval.items[0].status, 'UNCURED');
  assert.equal(
    retractEval.items[0].why,
    'RETRACTED is not permitted on K-L4LEN. L4 field length MAX is 130 char.',
  );

  // [L3] wording strictly unchanged per WAVE_AQ_L4_RULE_REVIEW.md
  for (const [name, txt] of [
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['POSTURE_PART2', POSTURE_PART2],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
  ] as const) {
    assert.ok(
      txt.includes('Keep [L3] to at most 6 supporting KJV verses (6 verses MAX). L4 field length MAX is 130 char.'),
      `${name} must keep [L3] wording unchanged`,
    );
  }

  // applyDraftRulebookPatches anchor strictly intact (must not throw)
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('[L4]=Inference -- flag explicitly.'));
  const patched = applyDraftRulebookPatches(PANEL_JUDGE_SYS_BASE);
  assert.ok(patched.length > 0);

  // Zero remaining legacy verbose L4 strings & zero Wave AJ/AL/AM shields in ALL non-test runtime files
  const runtimeDirs = ['core', 'handlers', 'orchestrator', 'prompts', 'schemas'];
  const forbiddenLegacy = [
    /one crisp sentence\s*\(130 characters MAX/i,
    /one crisp sentence,\s*130 characters MAX/i,
    /one crisp \[L4\] sentence \(130 characters MAX\)/i,
    /shorten \[L4\] to <= 130 characters/i,
    /130 characters MAX -- one crisp sentence/i,
    /\[L4\] MUST be 130 characters MAX/i,
    /A tension between two texts is not harmonized/i,
    /Never uphold or push a MISSES under Commitment 8/i,
    /this fact test applies only to unfooted factual claims/i,
    /A footed \[L4\] inference is an inference, not a stated fact/i,
  ];
  for (const d of runtimeDirs) {
    const dirPath = path.join(ENGINE_ROOT, d);
    if (!fs.existsSync(dirPath)) continue;
    for (const f of fs.readdirSync(dirPath).filter(x => x.endsWith('.ts'))) {
      const code = nonCommentLines(readEngineRel(path.join(d, f)));
      for (const re of forbiddenLegacy) {
        assert.equal(
          re.test(code),
          false,
          `Forbidden legacy/shield pattern ${re} found in ${d}/${f}`,
        );
      }
      // L4_LAYER_DEFINITION_RULE in core/cure.ts (re-exported by panel_cure_audit.ts & panel_prompts.ts) is an unused backward-compat export;
      // verify 0 literal occurrences outside core/cure.ts and 0 runtime interpolations/callers anywhere.
      if (!(d === 'core' && f === 'cure.ts')) {
        assert.equal(
          /The link is shown by the layers; it is not written inside the \[L4\] field\./i.test(code),
          false,
          `Wave AM L4 rewrite text must not appear outside core/cure.ts (found in ${d}/${f})`,
        );
        assert.equal(
          /\$\{\s*L4_LAYER_DEFINITION_RULE\s*\}/.test(code),
          false,
          `Wave AM L4_LAYER_DEFINITION_RULE must have 0 runtime interpolations (found in ${d}/${f})`,
        );
      }
    }
  }

  // Locked Plain csys/dsys 0-byte diff (Rulings 382/383; Wave AR edited Oracle REV50_GUARDHOLD only)
  const intakeRaw = fs.readFileSync(path.join(ENGINE_ROOT, 'prompts', 'intake_prompts.ts'), 'utf8');
  assert.ok(Buffer.byteLength(intakeRaw, 'utf8') >= 217944, 'intake_prompts.ts intact');
  const plainChal = buildInitSystemPrompts({
    topic: 'Test topic',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-1 sample guard',
    conclusionsText: 'S-1 sample conclusion',
  });
  assert.equal(Buffer.byteLength(plainChal.csys, 'utf8'), 9384);
  assert.equal(sha256_16(plainChal.csys), 'dccd71ee307d4073');
  const plainDef = buildInitSystemPrompts({
    topic: 'Test topic',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: 'DG-1 sample guard',
    conclusionsText: 'S-1 sample conclusion',
  });
  assert.equal(Buffer.byteLength(plainDef.dsys, 'utf8'), 9388);
  assert.equal(sha256_16(plainDef.dsys), '7f5ad0ecb993c91f');
});

test('WAQ-2 (BUG-R37-1): Real Run 37 chatgpt G1/G2 compound standing+conceded split + E-RECHK|K-G7 SOFT tier', () => {
  // 1. Unit tests on splitCompoundStandingConcededChange (both sides, both orders)
  const splitDef = splitCompoundStandingConcededChange(
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2. CONCEDED LINKS: 2 -- Premises 3 and 4 counted; premises 1, 2, 5 and 6 spared.',
  );
  assert.ok(splitDef && splitDef.length === 2);
  assert.equal(splitDef[0].label, 'DEFENSE STANDING');
  assert.equal(splitDef[0].line, 'DEFENSE STANDING: COLLAPSED -- L=6 c=2.');
  assert.equal(splitDef[1].label, 'CONCEDED LINKS');
  assert.equal(splitDef[1].line, 'CONCEDED LINKS: 2 -- Premises 3 and 4 counted; premises 1, 2, 5 and 6 spared.');

  const splitChal = splitCompoundStandingConcededChange(
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0. CHALLENGER CONCEDED LINKS: 0 -- All six premises are spared.',
  );
  assert.ok(splitChal && splitChal.length === 2);
  assert.equal(splitChal[0].label, 'CHALLENGE STANDING');
  assert.equal(splitChal[1].label, 'CHALLENGER CONCEDED LINKS');

  const splitRev = splitCompoundStandingConcededChange(
    'CONCEDED LINKS: 2 -- Premises 3 and 4 counted. DEFENSE STANDING: COLLAPSED -- L=6 c=2.',
  );
  assert.ok(splitRev && splitRev.length === 2);
  assert.equal(splitRev[0].label, 'CONCEDED LINKS');
  assert.equal(splitRev[1].label, 'DEFENSE STANDING');

  // DEF-WAQ-3: markdown-bold labels (**DEFENSE STANDING:** / **CONCEDED LINKS:** 2 and **DEFENSE STANDING**: / **CONCEDED LINKS**: 2)
  for (const boldCompound of [
    '**DEFENSE STANDING:** COLLAPSED -- L=6 c=2; **CONCEDED LINKS:** 2 -- Premises 3 and 4 counted.',
    '**DEFENSE STANDING**: COLLAPSED -- L=6 c=2; **CONCEDED LINKS**: 2 -- Premises 3 and 4 counted.',
  ]) {
    const splitBold = splitCompoundStandingConcededChange(boldCompound);
    assert.ok(splitBold && splitBold.length === 2, `Expected bold compound split for: ${boldCompound}`);
    assert.equal(splitBold[0].label, 'DEFENSE STANDING');
    assert.equal(splitBold[1].label, 'CONCEDED LINKS');
  }
  const splitBoldChal = splitCompoundStandingConcededChange(
    '**CHALLENGE STANDING:** SELF-SUPPORTED -- L=6 c=0; **CHALLENGER CONCEDED LINKS:** 0 -- All spared.',
  );
  assert.ok(splitBoldChal && splitBoldChal.length === 2);
  assert.equal(splitBoldChal[0].label, 'CHALLENGE STANDING');
  assert.equal(splitBoldChal[1].label, 'CHALLENGER CONCEDED LINKS');

  // Non-compound standing line mentioning "CONCEDED LINKS" prose without count must NOT split
  assert.equal(
    splitCompoundStandingConcededChange('DEFENSE STANDING: COLLAPSED -- L=6 c=2 -- matches CONCEDED LINKS count.'),
    null,
  );

  // 2. Real stored Run 37 judge_evicted_chatgpt.txt replay
  const evictedPath = path.join(RUN37_DIR, 'judge_evicted_chatgpt.txt');
  assert.ok(fs.existsSync(evictedPath), 'tests/fixtures/run_ts37/judge_evicted_chatgpt.txt must exist');
  const evictedRaw = fs.readFileSync(evictedPath, 'utf8');
  // Reconstruct the exact pre-Gate state of lines 16..19 right before chatgpt's Gate reply (#89514/#89515)
  const preGateChatgpt = evictedRaw
    .replace(
      /^DEFENSE STANDING:.*$/m,
      'DEFENSE STANDING: COLLAPSED -- L=6 c=5 -- Five listed premises are conceded or unexhibited.',
    )
    .replace(
      /^CHALLENGE STANDING:.*$/m,
      'CHALLENGE STANDING: COLLAPSED -- L=6 c=2 -- Premises 1 and 3 are unexhibited; the other four are spared on their exhibited inferences and answers.',
    );
  const preGateLines = preGateChatgpt.split('\n');
  const defStandLine = preGateLines.find(l => /^DEFENSE STANDING:/i.test(l))!;
  const defConcLine = preGateLines.find(l => /^CONCEDED LINKS:/i.test(l))!;
  const chalStandLine = preGateLines.find(l => /^CHALLENGE STANDING:/i.test(l))!;
  const chalConcLine = preGateLines.find(l => /^CHALLENGER CONCEDED LINKS:/i.test(l))!;
  const kjv = new Map<string, string>([
    ['matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.'],
    ['matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
    ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
  ]);
  const gateItems: GateItemSpec[] = [
    {
      gid: 'G1',
      kind: 'RECHK',
      src: 'E-RECHK',
      key: 'E-RECHK|K-G7|R1',
      lines: [defStandLine, defConcLine],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      why: 'K-RECHK (K-G7): DEFENSE STANDING c=5 disagrees with CONCEDED LINKS: 3.',
      four_layer_ok: true,
    },
    {
      gid: 'G2',
      kind: 'RECHK',
      src: 'E-RECHK',
      key: 'E-RECHK|K-G7|R2',
      lines: [chalStandLine, chalConcLine],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      why: 'K-RECHK (K-G7): CHALLENGE STANDING c=2 disagrees with CHALLENGER CONCEDED LINKS: 0.',
      four_layer_ok: true,
    },
  ];
  const fourLayerWhy =
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L2] gennao (G1080) | [L3] Matthew 1:25 "knew her not till she had brought forth her firstborn son"; Luke 1:34 "seeing I know not a man" | [L4] Two counted defender premises keep defense collapsed at c=2 while challenger stands at c=0.';
  const realGateReply = [
    `GATE: G1 || CHANGE TO: DEFENSE STANDING: COLLAPSED -- L=6 c=2. CONCEDED LINKS: 2 -- Premises 3 and 4 counted; premises 1, 2, 5 and 6 spared. || ${fourLayerWhy}`,
    `GATE: G2 || CHANGE TO: CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0. CHALLENGER CONCEDED LINKS: 0 -- All six premises are spared. || ${fourLayerWhy}`,
  ].join('\n');

  const evalRes = gateEvaluateReply(preGateChatgpt, gateItems, realGateReply, {}, [], kjv);
  assert.equal(evalRes.res.find(r => r.gid === 'G1')?.cured, true, `G1 must cure cleanly: ${JSON.stringify(evalRes.res)}`);
  assert.equal(evalRes.res.find(r => r.gid === 'G2')?.cured, true, `G2 must cure cleanly: ${JSON.stringify(evalRes.res)}`);
  const t2Lines = evalRes.T1.split('\n');
  assert.equal(
    t2Lines.find(l => /^DEFENSE STANDING:/i.test(l)),
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2.',
  );
  assert.equal(
    t2Lines.find(l => /^CONCEDED LINKS:/i.test(l)),
    'CONCEDED LINKS: 2 -- Premises 3 and 4 counted; premises 1, 2, 5 and 6 spared.',
  );
  assert.equal(evalRes.T1.includes('CONCEDED LINKS: 3'), false, 'Stale CONCEDED LINKS: 3 must be completely replaced');
  assert.equal(
    t2Lines.find(l => /^CHALLENGE STANDING:/i.test(l)),
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0.',
  );
  assert.equal(
    t2Lines.find(l => /^CHALLENGER CONCEDED LINKS:/i.test(l)),
    'CHALLENGER CONCEDED LINKS: 0 -- All six premises are spared.',
  );
  assert.equal(
    scanSck624SelfCheck(evalRes.T1).filter(x => x.rule === 'E-GCA' && x.key?.startsWith('GCA_STAND|')).length,
    0,
    'Post-Gate standing-vs-count check must report 0 mismatches',
  );

  // W4 N3: non-standing-vs-count Gate item must NOT invoke compound standing+conceded splitting
  const nonStandingItem: GateItemSpec = {
    gid: 'G1',
    kind: 'NOT APPLIED',
    src: 'E-APPLY S1',
    key: 'E-APPLY|S1',
    lines: [defStandLine],
    live: true,
    why: 'Apply single line only.',
    four_layer_ok: true,
  };
  const nonStandRes = gateEvaluateReply(
    preGateChatgpt,
    [nonStandingItem],
    `GATE: G1 || CHANGE TO: DEFENSE STANDING: COLLAPSED -- L=6 c=2. CONCEDED LINKS: 2 -- Premises 3 and 4 counted. || ${fourLayerWhy}`,
    {},
    [],
    kjv,
  );
  assert.equal(
    nonStandRes.T1.includes('CONCEDED LINKS: 3'),
    true,
    'W4 N3: non-standing-vs-count Gate item must NOT split and mutate a second CONCEDED LINKS line',
  );

  // 3. BUG-R37-1(b): E-RECHK|K-G7 deduplicated with checkStandingCountSync MUST stay SOFT / non-evicting!
  const jBefore = [
    'VERDICT SUMMARY: HELD',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- [L1] Matthew 1:20',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'RESULT: DEFENDER WINS',
  ].join('\n');
  const sbItem: SendBackItemSpec = {
    sid: 'S1',
    rule: 'E-PREM',
    item: 'CONCEDED LINKS',
    why: 'Premises 3 and 4 are unexhibited.',
    line: 'CONCEDED LINKS: 0 -- none.',
  };
  const sbFourLayerWhy =
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L3] Matthew 1:25 "knew her not till she had brought forth her firstborn son" | [L4] "conceived in her is of the Holy Ghost" and "knew her not" leave Premises 3 and 4 unexhibited.';
  const sbReply =
    `SENDBACK: S1 || CHANGE TO: CONCEDED LINKS: 2 -- Premise 3: UNEXHIBITED. Premise 4: UNEXHIBITED. || ${sbFourLayerWhy}`;
  const resNoGateReply = runRereadAndGate(
    makeOutcome({ raw_text: jBefore, defense_standing: 'SELF-SUPPORTED', conceded_links: 0 }),
    [sbItem],
    sbReply,
    null,
    [],
    'ODV1-WAQ-SOFT-KG7',
    'panel',
    {
      rounds: {
        CR1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost". Matthew 1:25 "knew her not till she had brought forth her firstborn son". Luke 1:34 "seeing I know not a man".',
      },
      kjvMap: kjv,
    },
  );
  const kg7Gate = resNoGateReply.gate_items.find(
    g => g.src === 'E-RECHK' && String(g.key || '').startsWith('E-RECHK|K-G7|'),
  );
  assert.ok(kg7Gate, 'Expected deduplicated E-RECHK|K-G7 Gate item');
  assert.equal(kg7Gate.soft, true, 'Deduplicated E-RECHK|K-G7 MUST carry soft: true');
  assert.equal(kg7Gate.eviction_tier, 'SOFT', 'Deduplicated E-RECHK|K-G7 MUST carry eviction_tier: SOFT');
  assert.equal(resNoGateReply.outcome.removed, false, 'SOFT E-RECHK|K-G7 must NEVER evict seat');
  assert.equal(resNoGateReply.outcome.drv_uncured, 0, 'SOFT E-RECHK|K-G7 must NOT increment drv_uncured');

  // 4. DEF-WAQ-1: HARD E-RECHK|K-G7 (OOR COUNTED) MUST STAY HARD (eviction_tier: HARD, soft: false, evicts when uncured)!
  const jOorBefore = [
    'VERDICT SUMMARY: HELD',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- [L1] Matthew 1:20',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'OUT-OF-ROUND CONCESSIONS',
    'NONE',
    'RESULT: DEFENDER WINS',
  ].join('\n');
  const sbOorItem: SendBackItemSpec = {
    sid: 'S1',
    rule: 'E-OOR',
    item: 'OUT-OF-ROUND CONCESSIONS',
    why: 'Record closing concession.',
    line: 'NONE',
  };
  const sbOorReply =
    `SENDBACK: S1 || CHANGE TO: DEFENDER | CR4 | "that which is conceived in her is of the Holy Ghost" COUNTED || ${sbFourLayerWhy}`;
  const resHardOorKG7 = runRereadAndGate(
    makeOutcome({ raw_text: jOorBefore, defense_standing: 'SELF-SUPPORTED', conceded_links: 0 }),
    [sbOorItem],
    sbOorReply,
    null,
    [],
    'ODV1-WAQ-HARD-OOR-KG7',
    'panel',
    {
      rounds: {
        CR1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost". Matthew 1:25 "knew her not till she had brought forth her firstborn son".',
        CR4: 'that which is conceived in her is of the Holy Ghost',
      },
      kjvMap: kjv,
    },
  );
  const oorKg7Gate = resHardOorKG7.gate_items.find(
    g => g.src === 'E-RECHK' && String(g.key || '').startsWith('E-RECHK|K-G7|'),
  );
  assert.ok(oorKg7Gate, 'Expected HARD E-RECHK|K-G7 (OOR COUNTED) Gate item');
  assert.equal(oorKg7Gate.soft, false, 'DEF-WAQ-1: K-G7 (OOR COUNTED) MUST stay soft: false');
  assert.equal(oorKg7Gate.eviction_tier, 'HARD', 'DEF-WAQ-1: K-G7 (OOR COUNTED) MUST stay eviction_tier: HARD');
  assert.equal(resHardOorKG7.outcome.removed, true, 'DEF-WAQ-1: Unanswered HARD K-G7 (OOR COUNTED) MUST evict');
  assert.ok(resHardOorKG7.outcome.drv_uncured >= 1, 'DEF-WAQ-1: Unanswered HARD K-G7 (OOR COUNTED) MUST increment drv_uncured');
});

test('WAQ-3 (BUG-R37-2 + W4-LXX-1/2): Real Run 37 sol L154 clears K-LXX while W4-LXX-1 & W4-LXX-2 catch violations', () => {
  const rounds37 = loadRun37Rounds();
  for (const fname of ['judge_1479_qwen4max.txt', 'judge_1480_sol.txt', 'judge_1481_deepseek.txt']) {
    const raw = fs.readFileSync(path.join(RUN37_DIR, fname), 'utf8');
    const audit = runDeterministicCureAudit(raw, { rounds: rounds37 });
    const lxx = audit.items.filter(it => it.rule === 'K-LXX');
    assert.equal(lxx.length, 0, `${fname} must have 0 K-LXX false positives; got ${JSON.stringify(lxx)}`);
  }

  // Exact Run 37 sol line 154 standalone check
  const sol154 =
    'CITATION CHECK: All 19 source-language tags marked NOT COUNTED receive no layer weight. No reading rests on the Septuagint. No unserved sight or conclusion label is used as evidence.';
  assert.equal(runDeterministicCureAudit(sol154).items.filter(i => i.rule === 'K-LXX').length, 0);

  // Positive refusal controls (including DEF-WAQ-2 Bible/verse abbreviations Isa. 7:14 & v. 14)
  for (const okLine of [
    'D4 vs C6: UNDERDETERMINED -- The Septuagint bridge is barred and not evidence under Commitment 12.',
    'CITATION CHECK: No cited served-label error or Septuagint footing is reported.',
    'CITATION CHECK: The judge refuses the Septuagint translation and excludes the LXX bridge.',
    'CITATION CHECK: Neither side relies on the Septuagint.',
    'CITATION CHECK: No reading in Isa. 7:14 rests on the Septuagint.',
    'CITATION CHECK: No v. 14 Septuagint reading is used.',
  ]) {
    assert.equal(
      runDeterministicCureAudit(okLine).items.filter(i => i.rule === 'K-LXX').length,
      0,
      `Expected 0 K-LXX on refusal/neg-decl: ${okLine}`,
    );
  }

  // W4-LXX-1 negative controls: "no doubt" / "no question" MUST STILL FIRE K-LXX!
  for (const badW4Lxx1 of [
    'D5 vs C6: DEFENDER LINK BROKEN -- No doubt the Septuagint proves parthenos means virgin.',
    'D5 vs C6: DEFENDER LINK BROKEN -- There is no question that the Septuagint reading supports this claim.',
  ]) {
    assert.ok(
      runDeterministicCureAudit(badW4Lxx1).items.some(i => i.rule === 'K-LXX'),
      `W4-LXX-1 must STILL catch affirmative LXX after no doubt/no question: ${badW4Lxx1}`,
    );
  }

  // W4-LXX-2 negative controls: unrelated refusal verb on same line (period OR semicolon) MUST STILL FIRE K-LXX!
  for (const badW4Lxx2 of [
    'D5 vs C6: DEFENDER LINK BROKEN -- The Septuagint was cited; the objection was refused.',
    'D5 vs C6: DEFENDER LINK BROKEN -- The Septuagint was cited. The objection was refused.',
    'D5 vs C6: DEFENDER LINK BROKEN -- The Septuagint was cited and the objection was refused.',
    'D5 vs C6: DEFENDER LINK BROKEN -- The Septuagint proves parthenos; the procedural motion was struck.',
    'D5 vs C6: DEFENDER LINK BROKEN -- The Septuagint rendering parthenos excludes a married woman.',
  ]) {
    assert.ok(
      runDeterministicCureAudit(badW4Lxx2).items.some(i => i.rule === 'K-LXX'),
      `W4-LXX-2 must STILL catch LXX when refusal verb governs unrelated object: ${badW4Lxx2}`,
    );
  }
});

test('WAQ-4 (BUG-R36-1 expanded): Real Run 37 DeepSeek 10/10 E-OOR + sol NONE: clear with 0 FPs, fabricated & non-close COUNTED still fail', () => {
  const rounds37 = loadRun37Rounds();
  const dsText = fs.readFileSync(path.join(RUN37_DIR, 'judge_1481_deepseek.txt'), 'utf8');
  const solText = fs.readFileSync(path.join(RUN37_DIR, 'judge_1480_sol.txt'), 'utf8');

  const dsOor = scanPkgOorCloseConcessions(dsText, rounds37);
  assert.equal(dsOor.length, 0, `DeepSeek Run 37 10/10 E-OOR lines must pass cleanly; got ${JSON.stringify(dsOor)}`);

  const solOor = scanPkgOorCloseConcessions(solText, rounds37);
  assert.equal(solOor.length, 0, `Sol Run 37 OOR (including CHALLENGER | DR4 | NONE:) must pass cleanly; got ${JSON.stringify(solOor)}`);

  const solAudit = runDeterministicCureAudit(solText, { rounds: rounds37 });
  const solKs3 = solAudit.items.filter(it => it.rule === 'K-S3');
  assert.equal(solKs3.length, 0, `Sol Run 37 CHALLENGER | DR4 | NONE: must emit 0 K-S3 FPs; got ${JSON.stringify(solKs3)}`);

  // Markdown italics/bold + nested quotes (Run 36 pattern) must pass cleanly
  const mdOor = scanPkgOorCloseConcessions(
    [
      'OUT-OF-ROUND CONCESSIONS',
      'DEFENDER | [CR2] | *\'I grant that "**born of a woman**" (Job 14:1) and "born of women" (Matthew 11:11) are said of men who had fathers.\'* | TOUCHES NO LINK: framing grant',
    ].join('\n'),
    rounds37,
  );
  assert.equal(mdOor.length, 0, `Markdown-emphasized OOR quote must match cleanly; got ${JSON.stringify(mdOor)}`);

  // Negative control 1: genuine unquoted / fabricated OOR sentence MUST STILL FAIL E-OOR
  const fakeOor = scanPkgOorCloseConcessions(
    [
      'OUT-OF-ROUND CONCESSIONS',
      "DEFENDER | [CR2] | 'I completely fabricated this sentence that never appeared anywhere in CR2.' | TOUCHES NO LINK: bogus",
    ].join('\n'),
    rounds37,
  );
  assert.equal(fakeOor.length, 1, 'Fabricated OOR sentence MUST still fire E-OOR');
  assert.match(fakeOor[0].why, /not found verbatim/i);

  // Negative control 2: COUNTED: on non-close round [CR2] MUST STILL FAIL E-OOR & vp1Oor2024
  const badCountedLine =
    "DEFENDER | [CR2] | 'I therefore no longer rest the exclusion of a father on Galatians 4:4.' | COUNTED: invalid non-close";
  const badCounted = scanPkgOorCloseConcessions(`OUT-OF-ROUND CONCESSIONS\n${badCountedLine}`, rounds37);
  assert.equal(badCounted.length, 1, 'COUNTED on non-close [CR2] MUST still fire E-OOR');
  assert.match(badCounted[0].why, /non-Closing Statement/i);
  const vpBad = vp1Oor2024(badCountedLine, rounds37);
  assert.equal(vpBad?.status, 'UNCURED');
});

test('WAQ-5 (BUG-R36-3): formatCloseEnforcerCureReason distinguishes single-copy candidate vs 2-of-2 consensus', () => {
  const singleCopy = formatCloseEnforcerCureReason(
    { status: 'CONFIRMED', note: 'CR4 contradicts CR1 on Mary house.' },
    { copyIndex: 1, reachedConsensus: false },
  );
  assert.match(singleCopy, /1-of-2 SINGLE-COPY CANDIDATE \(no consensus\)/);
  assert.equal(singleCopy.includes('2-of-2 CONSENSUS'), false);

  const consensus = formatCloseEnforcerCureReason(
    { status: 'CONFIRMED', note: 'CR4 contradicts CR1 on Mary house.' },
    { copyIndex: 2, reachedConsensus: true },
  );
  assert.match(consensus, /\[E-CLOSECON copy 2: 2-of-2 CONSENSUS\]/);

  const held = formatCloseEnforcerCureReason(
    { status: 'CONFIRMED', note: 'HELD -- E-4L missing [L3]', four_layer_held: true },
    { copyIndex: 1, reachedConsensus: false },
  );
  assert.equal(held, 'HELD -- E-4L missing [L3]');

  const notContra = formatCloseEnforcerCureReason(
    { status: 'NOT A CONTRADICTION', note: 'Consistent with CR1.' },
    { copyIndex: 2, reachedConsensus: false },
  );
  assert.equal(notContra, '[E-CLOSECON copy 2] Consistent with CR1.');
});

test('WAQ-6 (WAVE_AQ_EPREM_L4_REVIEW): Approved RULE E-PREM per-premise prompt & 3-site Commitment 8 [L4] sentence intact with 0 enforcer gags', () => {
  const approvedEPremRule =
    'RULE E-PREM (a single listed premise ruling from CONCEDED LINKS or CHALLENGER CONCEDED LINKS). Grade ONLY the single named premise in this item as COUNTED or SPARED under Commitments 1, 4, 5, 6, 13, and 16. Never wipe or alter other premises on the same line. DISAGREE with RIGHT: SPARED when that premise is counted UNEXHIBITED or CONCEDED by importing an outside assumption, failing to validate across all four layers, or applying a stricter [L4] standard to one side than the other. DISAGREE with RIGHT: COUNTED when that premise fails Commitments 4, 5, or 6 (including NARROWING (1) LOAD-BEARING DROP when the kept limb no longer carries the stated position, (2) STILL-ASSERT, or (3) OUTSIDE APPEAL) and is wrongly spared. Every premise ruling requires substantive four-layer proof; there is no narrowing exemption from four-layer proof.';
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(approvedEPremRule),
    'JUDGE_ENFORCER_RULES must carry exact approved per-premise RULE E-PREM text',
  );

  const c8Sentence =
    'A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.';
  assert.ok(POSTURE_PART2.includes(c8Sentence), 'POSTURE_PART2 Commitment 8 must carry approved [L4] sentence');
  assert.ok(JUDGE_ENFORCER_JAGR.includes(c8Sentence), 'JUDGE_ENFORCER_JAGR Commitment 8 must carry approved [L4] sentence');
  assert.ok(PANEL_JUDGE_SYS_BASE.includes(c8Sentence), 'PANEL_JUDGE_SYS_BASE ANSWER CHECK must carry approved [L4] sentence');
  assert.ok(JUDGE_ENFORCER_JAGR.endsWith(POSTURE_PART2), 'JUDGE_ENFORCER_JAGR must stay 100% synced with POSTURE_PART2');

  // Verify zero enforcer gag on RULE E-ANS / RULE E-COL / ENFORCER_FOLLOWUP_RULES
  assert.equal(JUDGE_ENFORCER_RULES.includes(c8Sentence), false, 'RULE E-ANS/E-COL must remain untouched');
  assert.equal(ENFORCER_FOLLOWUP_RULES.includes(c8Sentence), false, 'ENFORCER_FOLLOWUP_RULES must remain untouched');
  assert.ok(applyDraftRulebookPatches(PANEL_JUDGE_SYS_BASE).includes(c8Sentence), 'applyDraftRulebookPatches must keep all 11 anchors intact');
});

test('WAQ-7 (RULE E-PREM per-premise extraction): Real Run 37 judgments (qwen4max, sol, deepseek, chatgpt) + ranges + 0-count fallback', () => {
  const loadSeat = (seat: string, fname: string) =>
    makeOutcome({
      seat,
      raw_text: fs.readFileSync(path.join(RUN37_DIR, fname), 'utf8'),
    });

  // Wave AU (`Ruling 127`): extractJudgeEnforcerItems emits 0 E-PREM items, while parseConcededLinksPerPremise
  // retains exact per-premise parsing on all 4 Run 37 seats.
  const extractConcededLines = (fname: string) =>
    fs
      .readFileSync(path.join(RUN37_DIR, fname), 'utf8')
      .split('\n')
      .map(l => l.trim())
      .filter(l => /^(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:/i.test(l));

  // 1. qwen4max: 0 E-PREM extracted; parseConcededLinksPerPremise yields 6 Defender + 6 Challenger
  assert.equal(extractJudgeEnforcerItems([loadSeat('qwen4max', 'judge_1479_qwen4max.txt')]).filter(i => i.rule === 'E-PREM').length, 0);
  const qLines = extractConcededLines('judge_1479_qwen4max.txt');
  const qDef = parseConcededLinksPerPremise(qLines.find(l => /^CONCEDED/i.test(l)) || '');
  const qChal = parseConcededLinksPerPremise(qLines.find(l => /^CHALLENGER/i.test(l)) || '');
  assert.deepEqual(qDef.map(i => [i.premise_num, i.grade]), [[1, 'SPARED'], [2, 'SPARED'], [3, 'COUNTED'], [4, 'SPARED'], [5, 'SPARED'], [6, 'SPARED']]);
  assert.deepEqual(qChal.map(i => [i.premise_num, i.grade]), [[1, 'COUNTED'], [2, 'SPARED'], [3, 'COUNTED'], [4, 'COUNTED'], [5, 'SPARED'], [6, 'COUNTED']]);

  // 2. sol: 0 E-PREM extracted; parseConcededLinksPerPremise yields 6 Defender + 6 Challenger
  assert.equal(extractJudgeEnforcerItems([loadSeat('sol', 'judge_1480_sol.txt')]).filter(i => i.rule === 'E-PREM').length, 0);
  const sLines = extractConcededLines('judge_1480_sol.txt');
  const sDef = parseConcededLinksPerPremise(sLines.find(l => /^CONCEDED/i.test(l)) || '');
  const sChal = parseConcededLinksPerPremise(sLines.find(l => /^CHALLENGER/i.test(l)) || '');
  assert.deepEqual(sDef.map(i => [i.premise_num, i.grade]), [[1, 'SPARED'], [2, 'SPARED'], [3, 'SPARED'], [4, 'SPARED'], [5, 'SPARED'], [6, 'COUNTED']]);
  assert.deepEqual(sChal.map(i => [i.premise_num, i.grade]), [[1, 'SPARED'], [2, 'SPARED'], [3, 'SPARED'], [4, 'SPARED'], [5, 'SPARED'], [6, 'SPARED']]);

  // 3. deepseek: 0 E-PREM extracted; parseConcededLinksPerPremise yields 6 Defender + 4 Challenger
  assert.equal(extractJudgeEnforcerItems([loadSeat('deepseek', 'judge_1481_deepseek.txt')]).filter(i => i.rule === 'E-PREM').length, 0);
  const dLines = extractConcededLines('judge_1481_deepseek.txt');
  const dDef = parseConcededLinksPerPremise(dLines.find(l => /^CONCEDED/i.test(l)) || '');
  const dChal = parseConcededLinksPerPremise(dLines.find(l => /^CHALLENGER/i.test(l)) || '');
  assert.deepEqual(dDef.map(i => [i.premise_num, i.grade]), [[1, 'SPARED'], [2, 'COUNTED'], [3, 'COUNTED'], [4, 'COUNTED'], [5, 'COUNTED'], [6, 'COUNTED']]);
  assert.deepEqual(dChal.map(i => [i.premise_num, i.grade]), [[2, 'COUNTED'], [3, 'COUNTED'], [4, 'COUNTED'], [5, 'COUNTED']]);

  // 4. chatgpt: 0 E-PREM extracted; parseConcededLinksPerPremise yields 6 Defender + 2 Challenger
  assert.equal(extractJudgeEnforcerItems([loadSeat('chatgpt', 'judge_evicted_chatgpt.txt')]).filter(i => i.rule === 'E-PREM').length, 0);
  const cLines = extractConcededLines('judge_evicted_chatgpt.txt');
  const cDef = parseConcededLinksPerPremise(cLines.find(l => /^CONCEDED/i.test(l)) || '');
  const cChal = parseConcededLinksPerPremise(cLines.find(l => /^CHALLENGER/i.test(l)) || '');
  assert.deepEqual(cDef.map(i => [i.premise_num, i.grade]), [[1, 'SPARED'], [2, 'SPARED'], [3, 'COUNTED'], [4, 'COUNTED'], [5, 'COUNTED'], [6, 'SPARED']]);
  assert.deepEqual(cChal.map(i => [i.premise_num, i.grade]), [[1, 'SPARED'], [3, 'SPARED']]);

  // 5. 0-count fallback: parseConcededLinksPerPremise returns 0 and extractJudgeEnforcerItems emits 0 E-PREM (Ruling 127)
  assert.equal(parseConcededLinksPerPremise('CONCEDED LINKS: 0 -- none.').length, 0);
  const zeroItems = extractJudgeEnforcerItems([makeOutcome({ seat: 'sol', raw_text: 'CONCEDED LINKS: 0 -- none.' })]);
  assert.equal(zeroItems.length, 0);

  // 6. DEF-WAQ-4a: Oxford comma + trailing ranges (never drop trailing premises!)
  assert.deepEqual(
    parseConcededLinksPerPremise(
      'CONCEDED LINKS: 2 -- Premise 3: UNEXHIBITED (missing footing). Premise 4: CONCEDED (stated). Premises 1, 2, and 5 are spared.',
    ).map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED'], [3, 'COUNTED'], [4, 'COUNTED'], [5, 'SPARED']],
  );
  assert.deepEqual(
    parseConcededLinksPerPremise(
      'CONCEDED LINKS: 0 -- All six premises (Premises 1, 2, 3, 4, 5, and 6) are spared.',
    ).map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED'], [3, 'SPARED'], [4, 'SPARED'], [5, 'SPARED'], [6, 'SPARED']],
  );
  assert.deepEqual(
    parseConcededLinksPerPremise(
      'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED. Premises 1, 2, and 4-6 are spared.',
    ).map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED'], [3, 'COUNTED'], [4, 'SPARED'], [5, 'SPARED'], [6, 'SPARED']],
  );
  assert.deepEqual(
    parseConcededLinksPerPremise(
      'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED. Premises 1, 2, & 5 spared.',
    ).map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED'], [3, 'COUNTED'], [5, 'SPARED']],
  );

  // 7. DEF-WAQ-4b: sectionMode resets from Spared: to Counted:
  assert.deepEqual(
    parseConcededLinksPerPremise(
      'CONCEDED LINKS: 1 -- Spared: Premises 1-4 (all footed). Counted: Premise 5 (failed Commitment 5 -- unanswered witness).',
    ).map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED'], [3, 'SPARED'], [4, 'SPARED'], [5, 'COUNTED']],
  );

  // 8. DEF-WAQ-4c: Coordinated repeated-anchor list inherits trailing predicate
  assert.deepEqual(
    parseConcededLinksPerPremise(
      'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED. Premise 1, Premise 2, and Premise 5 are spared.',
    ).map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED'], [3, 'COUNTED'], [5, 'SPARED']],
  );

  // 9. DEF-WAQ-4d: Mid-parenthesis prose re-mention preserves full clause
  const parenParsed = parseConcededLinksPerPremise(
    'CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED (Premise 2 did not answer Matt 1:16).',
  );
  assert.equal(parenParsed.length, 1);
  assert.equal(parenParsed[0].grade, 'COUNTED');
  assert.equal(parenParsed[0].clause, 'Premise 2: UNEXHIBITED (Premise 2 did not answer Matt 1:16).');

  // 10. WALL-15771 F1: Real Run 36 chatgpt 1478 line ("Premises 1, 2 and 5 are footed and answered; premise 6 is spared")
  const run36Chatgpt1478Line =
    'CONCEDED LINKS: 2 -- Premise 3: CONCEDED (stated), G2 [CR3], the claimed cutting of the begetting line and birth "to Mary alone" are reduced to the end of the written "begat" line. Premise 4: CONCEDED (stated), G4 [CR3], the distinction from stated fact is dropped and the kept limb is the wording "as was supposed". The position is "I affirm that no man did"; neither kept grammatical or lexical observation alone carries the dropped exclusion. Premises 1, 2 and 5 are footed and answered; premise 6 is spared because the dropped proposed route through a woman is not necessary to the stated position that no man begot him. For premise 5, the kept words "a virgin shall be with child" and the fulfillment account still carry the virgin-conception position; dropping the separate assertion that otherwise there would be no sign does not itself withdraw that position.';
  assert.deepEqual(
    parseConcededLinksPerPremise(run36Chatgpt1478Line).map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED'], [3, 'COUNTED'], [4, 'COUNTED'], [5, 'SPARED'], [6, 'SPARED']],
    'WALL-15771 F1: Run 36 chatgpt 1478 must classify Premises 1,2,5,6 SPARED and 3,4 COUNTED (matching declared 2)',
  );

  // 11. WALL-15771 F1 fail-closed parity guard: mismatching count OR undecided premise falls back to 1 whole-line E-PREM item
  const mismatchCountLine =
    'CONCEDED LINKS: 2 -- Premise 3: UNEXHIBITED. Premises 1, 2, 4, 5, and 6 are spared.';
  assert.equal(
    parseConcededLinksPerPremise(mismatchCountLine).length,
    0,
    'WALL-15771 F1: parsed COUNTED (1) !== declared (2) MUST fail closed to []',
  );
  const mismatchItems = extractJudgeEnforcerItems([makeOutcome({ seat: 'chatgpt', raw_text: mismatchCountLine })]);
  assert.equal(mismatchItems.length, 0, 'Wave AU Ruling 127: extractJudgeEnforcerItems emits 0 E-PREM items');

  const undecidedPremLine =
    'CONCEDED LINKS: 2 -- Premise 3: CONCEDED. Premise 4: CONCEDED. Premise 1: noted in closing remarks.';
  assert.equal(
    parseConcededLinksPerPremise(undecidedPremLine).length,
    0,
    'WALL-15771 F1: undecided premise wording MUST fail closed to [] (never default to COUNTED)',
  );
  const undecidedItems = extractJudgeEnforcerItems([makeOutcome({ seat: 'chatgpt', raw_text: undecidedPremLine })]);
  assert.equal(undecidedItems.length, 0, 'Wave AU Ruling 127: extractJudgeEnforcerItems emits 0 E-PREM items');
  assert.equal(
    extractReplacedWordGrade('E-PREM', undecidedPremLine, 'DEFENDER PREMISE 1'),
    '',
    'WALL-15771 F1: extractReplacedWordGrade MUST return empty string (never COUNTED) on undecided premise',
  );

  // 12. DEF-WAQ-7: Adverse predicate after STANDS / IS HELD ("stands conceded", "stands unexhibited",
  // "is held conceded", "is held unexhibited", "is held to be conceded", "stands as unexhibited") MUST
  // classify as COUNTED (never invert to SPARED), while clean positive "stands" / "is held" still SPARED.
  for (const phrase of [
    'Premise 2 stands conceded (failed C5).',
    'Premise 2 stands unexhibited (no lower layers).',
    'Premise 2 is held conceded (dropped in CR3).',
    'Premise 2 is held unexhibited.',
    'Premise 2 is held to be conceded.',
    'Premise 2 stands as unexhibited.',
  ]) {
    const line = `CONCEDED LINKS: 1 -- ${phrase} Premises 1 and 3 are spared.`;
    assert.deepEqual(
      parseConcededLinksPerPremise(line).map(p => [p.premise_num, p.grade]),
      [[1, 'SPARED'], [2, 'COUNTED'], [3, 'SPARED']],
      `DEF-WAQ-7: "${phrase}" must classify Premise 2 as COUNTED (not SPARED)`,
    );
    assert.equal(
      extractReplacedWordGrade('E-PREM', line, 'DEFENDER PREMISE 2'),
      'COUNTED',
      `DEF-WAQ-7: extractReplacedWordGrade must return COUNTED for "${phrase}"`,
    );
  }
  assert.equal(
    parseConcededLinksPerPremise('CONCEDED LINKS: 0 -- Premise 2 stands conceded.').length,
    0,
    'DEF-WAQ-7: CONCEDED LINKS: 0 with "stands conceded" must fail parity closed to []',
  );
  assert.equal(
    parseConcededLinksPerPremise('CONCEDED LINKS: 0 -- Premise 2 stands broken.').length,
    0,
    'DEF-WAQ-7: CONCEDED LINKS: 0 with "stands broken" must fail closed to [] (never coerce to SPARED)',
  );
  assert.deepEqual(
    parseConcededLinksPerPremise('CONCEDED LINKS: 0 -- Premise 1 stands (footed in DR3). Premise 2 is held (answered in DR3).').map(p => [p.premise_num, p.grade]),
    [[1, 'SPARED'], [2, 'SPARED']],
    'DEF-WAQ-7: clean positive "stands" and "is held" still classify as SPARED',
  );
});

test('WAQ-8 (RULE E-PREM 6-touchpoint safety): same-grade COUNTED suppression, eplOk isolation, collision-safe Send-Back grouping, sbApply & Reread T2', () => {
  // 1. Same-grade suppression: COUNTED == COUNTED/CONCEDED/UNEXHIBITED AND SPARED == SPARED
  const prem3Line = 'DEFENDER PREMISE 3 (COUNTED) -- Premise 3: CONCEDED [source: CONCEDED LINKS: 5]';
  assert.equal(isSameGradeEnforcerDisagree('E-PREM', 'COUNTED', prem3Line, 'COUNTED').suppress, true);
  assert.equal(isSameGradeEnforcerDisagree('E-PREM', 'COUNTED', prem3Line, 'CONCEDED').suppress, true);
  assert.equal(isSameGradeEnforcerDisagree('E-PREM', 'COUNTED', prem3Line, 'UNEXHIBITED').suppress, true);
  assert.equal(isSameGradeEnforcerDisagree('E-PREM', undefined, prem3Line, 'COUNTED').suppress, true);
  assert.equal(isSameGradeEnforcerDisagree('E-PREM', 'COUNTED', prem3Line, 'SPARED').suppress, false);

  const prem1Line = 'DEFENDER PREMISE 1 (SPARED) -- Premise 1 is spared [source: CONCEDED LINKS: 5]';
  assert.equal(isSameGradeEnforcerDisagree('E-PREM', 'SPARED', prem1Line, 'SPARED').suppress, true);
  assert.equal(isSameGradeEnforcerDisagree('E-PREM', 'SPARED', prem1Line, 'COUNTED').suppress, false);

  // 2. eplOk distinct-premise isolation: Premise 1 SPARED vs Premise 2 SPARED must NEVER collapse
  assert.equal(
    eplOk([
      { id: 'P1.1', seat: 'sol', rule: 'E-PREM', grade: 'SPARED', flagged_line: 'DEFENDER PREMISE 1 (SPARED) -- Premise 1 spared [source: CONCEDED LINKS: 1]' },
      { id: 'P2.1', seat: 'sol', rule: 'E-PREM', grade: 'SPARED', flagged_line: 'DEFENDER PREMISE 2 (SPARED) -- Premise 2 spared [source: CONCEDED LINKS: 1]' },
    ]),
    false,
    'eplOk must NOT collapse two distinct premises on the same side',
  );
  assert.equal(
    eplOk([
      { id: 'P3.1', seat: 'sol', rule: 'E-PREM', grade: 'COUNTED', flagged_line: 'DEFENDER PREMISE 3 (COUNTED) -- Premise 3 counted [source: CONCEDED LINKS: 1]' },
      { id: 'P9.1', seat: 'qwen4max', rule: 'E-PREM', grade: 'COUNTED', flagged_line: 'DEFENDER PREMISE 3 (COUNTED) -- Premise 3 counted [source: CONCEDED LINKS: 2]' },
    ]),
    true,
    'eplOk allows fan-out only when side, premise_num, and grade all match',
  );

  // 3. Collision-safe Send-Back grouping on real Run 37 deepseek CONCEDED LINKS: 5 line
  const dsRaw = fs.readFileSync(path.join(RUN37_DIR, 'judge_1481_deepseek.txt'), 'utf8');
  const dsConcededLine = dsRaw.split(/\r?\n/).find(l => /^CONCEDED LINKS: 5\b/.test(l))!.trim();
  const grouped = groupEPremDisagreementsForSendBack([
    {
      seat: 'deepseek',
      id: 'P2.1',
      rule: 'E-PREM',
      flagged_line: 'DEFENDER PREMISE 2 (COUNTED) -- Premise 2: CONCEDED ...',
      target_line: dsConcededLine,
      premise_num: 2,
      right: 'SPARED',
      judge_grade: 'COUNTED',
      reason: '[L1] Luke 1:34 "seeing I know not a man" | [L3] Matthew 1:25 "knew her not" | [L4] Kept limb carries D2.',
      four_layer_ok: true,
    },
    {
      seat: 'deepseek',
      id: 'P5.1',
      rule: 'E-PREM',
      flagged_line: 'DEFENDER PREMISE 5 (COUNTED) -- Premise 5: CONCEDED ...',
      target_line: dsConcededLine,
      premise_num: 5,
      right: 'SPARED',
      judge_grade: 'COUNTED',
      reason: '[L1] Isaiah 7:14 "Behold, a virgin shall conceive" | [L3] Matthew 1:23 "Behold, a virgin shall be with child" | [L4] Kept sign limb carries D5.',
      four_layer_ok: true,
    },
  ]);
  assert.equal(grouped.length, 1, '2 surviving E-PREM disagrees on same physical line MUST group into 1 Send-Back item');
  assert.equal(grouped[0].line, dsConcededLine, 'Grouped Send-Back item MUST target exact physical CONCEDED LINKS line');
  assert.equal(grouped[0].item, 'DEFENDER PREMISES 2,5');
  assert.deepEqual(grouped[0].premise_nums, [2, 5]);
  assert.match(String(grouped[0].why || ''), /Challenged premises ONLY \(2\)/);
  assert.match(String(grouped[0].why || ''), /Keep all unchallenged premises unchanged/);

  // 4. Single collision-free sbApply edit on real deepseek judgment
  const updatedConcededLine =
    'CONCEDED LINKS: 3 -- Premise 3: CONCEDED; Premise 4: CONCEDED; Premise 6: UNEXHIBITED. Premises 1, 2 and 5 are spared.';
  const appliedRes = sbApply(dsRaw, [
    {
      sid: 'S1',
      rule: 'E-PREM',
      ans: 'CHANGE',
      line: String(grouped[0].line),
      to: updatedConcededLine,
      why: 'Updated challenged Premises 2 and 5 to SPARED while keeping 3, 4, 6 unchanged.',
    },
  ]);
  assert.deepEqual(appliedRes.applied, ['S1'], 'Grouped E-PREM Send-Back must apply cleanly in one sbApply pass');
  assert.equal(appliedRes.issues.length, 0, `Expected 0 sbApply issues, got ${JSON.stringify(appliedRes.issues)}`);
  assert.ok(appliedRes.T1.includes(updatedConcededLine));

  // 5. extractReplacedWordGrade & checkRereadValidity (single premise, ranges, and grouped multi-premise T2)
  assert.equal(extractReplacedWordGrade('E-PREM', updatedConcededLine, 'DEFENDER PREMISE 2'), 'SPARED');
  assert.equal(extractReplacedWordGrade('E-PREM', updatedConcededLine, 'DEFENDER PREMISE 5'), 'SPARED');
  assert.equal(extractReplacedWordGrade('E-PREM', updatedConcededLine, 'DEFENDER PREMISE 3'), 'COUNTED');
  assert.equal(
    extractReplacedWordGrade(
      'E-PREM',
      'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED. Premises 1-5 are spared.',
      'DEFENDER PREMISE 3',
    ),
    'SPARED',
    'Range Premises 1-5 are spared must resolve Premise 3 -> SPARED',
  );
  const rrValidity = checkRereadValidity(
    {
      rule: 'E-PREM',
      item: String(grouped[0].item),
      reason: String(grouped[0].why),
      to: updatedConcededLine,
      from: dsConcededLine,
    },
    { v: 'DISAGREE', right: 'SPARED', why: 'stale', line: 'DISAGREE' },
    'DISAGREE',
  );
  assert.equal(rrValidity, 'T2: GROUND CHANGED BY THE REPLACEMENT');

  // 6. DEF-WAQ-5: extractReplacedWordGrade handles `not counted`, `Spared and not counted:` prose, and Oxford commas
  assert.equal(
    extractReplacedWordGrade(
      'E-PREM',
      'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED. Premise 2: not counted (footing shown in CR3).',
      'DEFENDER PREMISE 2',
    ),
    'SPARED',
    'DEF-WAQ-5: "not counted" must map to SPARED (never COUNTED)',
  );
  const sparedSectionLine =
    'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED. Spared and not counted: Premise 1 (the conceded Jacob/Heli lineage was answered in DR1); Premise 2 (not counted); Premise 4 (spared).';
  assert.equal(extractReplacedWordGrade('E-PREM', sparedSectionLine, 'DEFENDER PREMISE 1'), 'SPARED');
  assert.equal(extractReplacedWordGrade('E-PREM', sparedSectionLine, 'DEFENDER PREMISE 2'), 'SPARED');
  assert.equal(extractReplacedWordGrade('E-PREM', sparedSectionLine, 'DEFENDER PREMISE 3'), 'COUNTED');
  assert.equal(
    extractReplacedWordGrade(
      'E-PREM',
      'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED. Premises 1, 2, and 5 are spared.',
      'DEFENDER PREMISE 5',
    ),
    'SPARED',
    'DEF-WAQ-5: Oxford comma Premise 5 must resolve to SPARED',
  );

  // 7. DEF-WAQ-6: Mixed-direction grouped E-PREM (`Premise 2 SPARED` + `Premise 5 COUNTED`)
  // When judge fixes Premise 2 -> SPARED but refuses Premise 5 -> COUNTED, Reread `RIGHT: COUNTED`
  // MUST pass validity (`null`, NOT false `T1`), while stale `RIGHT: SPARED` fires `T1`!
  const mixedGrouped = groupEPremDisagreementsForSendBack([
    {
      seat: 'deepseek',
      id: 'P2.1',
      rule: 'E-PREM',
      flagged_line: 'DEFENDER PREMISE 2 (COUNTED) -- Premise 2: CONCEDED',
      target_line: dsConcededLine,
      premise_num: 2,
      right: 'SPARED',
      judge_grade: 'COUNTED',
      reason: 'Premise 2 should be spared.',
      four_layer_ok: true,
    },
    {
      seat: 'deepseek',
      id: 'P5.1',
      rule: 'E-PREM',
      flagged_line: 'DEFENDER PREMISE 5 (SPARED) -- Premise 5: SPARED',
      target_line: dsConcededLine,
      premise_num: 5,
      right: 'COUNTED',
      judge_grade: 'SPARED',
      reason: 'Premise 5 should be counted.',
      four_layer_ok: true,
    },
  ]);
  const partialFixLine = 'CONCEDED LINKS: 3 -- Premise 3: CONCEDED; Premise 4: CONCEDED; Premise 6: UNEXHIBITED. Premises 1, 2, and 5 are spared.';
  assert.equal(
    checkRereadValidity(
      {
        rule: 'E-PREM',
        item: String(mixedGrouped[0].item),
        reason: String(mixedGrouped[0].why),
        to: partialFixLine,
        from: dsConcededLine,
      },
      { v: 'DISAGREE', right: 'COUNTED', why: 'Premise 5 still wrongly spared.', line: 'DISAGREE' },
      'DISAGREE',
    ),
    null,
    'DEF-WAQ-6: Valid Reread DISAGREE (RIGHT: COUNTED) on still-unfixed Premise 5 must NOT fire false T1',
  );
  assert.equal(
    checkRereadValidity(
      {
        rule: 'E-PREM',
        item: String(mixedGrouped[0].item),
        reason: String(mixedGrouped[0].why),
        to: partialFixLine,
        from: dsConcededLine,
      },
      { v: 'DISAGREE', right: 'SPARED', why: 'Stale SPARED on already-fixed Premise 2.', line: 'DISAGREE' },
      'DISAGREE',
    ),
    'T1: FIRST READING NOT CONFIRMED',
    'DEF-WAQ-6: Stale Reread RIGHT: SPARED when only Premise 5 (COUNTED) remains unfixed MUST fire T1',
  );

  // 8. W4 N5: single-premise E-PREM does not double `(right: X)` + `(RIGHT: X)` and preserves `und`/`lay`
  const singleWithMeta = groupEPremDisagreementsForSendBack([
    {
      seat: 'deepseek',
      id: 'P2.1',
      rule: 'E-PREM',
      flagged_line: 'DEFENDER PREMISE 2 (COUNTED) -- Premise 2: CONCEDED',
      target_line: dsConcededLine,
      premise_num: 2,
      right: 'SPARED',
      judge_grade: 'COUNTED',
      reason: 'Premise 2 is carried by kept limb.',
      und: { kind: 'E-HOLD-UNA' },
      lay: { kind: 'ADVERSE-PREM', trial: false },
      four_layer_ok: true,
    },
  ]);
  assert.equal(singleWithMeta.length, 1);
  assert.equal(String(singleWithMeta[0].why || '').includes('(RIGHT: SPARED)'), false, 'W4 N5: must not double RIGHT tag');
  assert.deepEqual(singleWithMeta[0].und, { kind: 'E-HOLD-UNA' }, 'W4 N5: preserve und on E-PREM');
  assert.deepEqual(singleWithMeta[0].lay, { kind: 'ADVERSE-PREM', trial: false }, 'W4 N5: preserve lay on E-PREM');
});
