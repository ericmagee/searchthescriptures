/**
 * Phase 46 (`Wave AN`, `debate-engine-ts v0.50.0`):
 * Comprehensive offline verification & real Run 34 stored-artifact replay suite for:
 *  - Spot 1 (`BUG-R34-1` & `BUG-R34-2`): `CURE_RULE_GENERAL` scoped retraction rule + `K-S3` `FLAGGED LINE`
 *  - Spot 2 (`BUG-R34-1`): panel & alternate FUM scoped retraction header
 *  - Spot 3 (`BUG-R34-2`): `PANEL_JUDGE_SYS_BASE` `TOUCHES NO LINK` rule + unique indexed `K-S3` labels
 *  - `BUG-R34-3`: cure block headers (`CHANGE TO -- K-SU`, `RESTATED/RETRACTED K-SU`, paren-less `K-SU D4 vs C3:`),
 *    blank-line swallow guard, `mlsCure` body fallback without cross-block stealing, outer-quoted `"RETRACTED"`,
 *    and FUM `sub.response_line === null` no stale Cure 1 carryover
 *  - `BUG-R34-5`: timed-out / provider-errored judge & alternate calls logged cleanly to `call_costs`
 *  - `BUG-R34-6`: `isDeterministicTallyRule` fixed trailing `\b` after `\)` on real Run 34 `spark 88054`
 *  - `BUG-R34-8`: deterministic Ruling 412 `OUT-OF-ROUND CONCESSIONS` `COUNTED` vs `CONCEDED LINKS` audit
 *    replayed on all 4 real Run 34 stored judgments (`1470`, `1471`, `1472`, `sol`)
 */

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  ENF_STATUS,
  evaluateCureReplySubstance,
  extractMultilineCureBlocks,
  mlsCure,
} from '../core/cure.ts';
import {
  applyCureReplyEdits,
  checkOorCountedReconciliation,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import { runCureEvaluate } from '../core/panel_pipeline.ts';
import {
  buildPanelCureUserPrompt,
  CURE_RULE_GENERAL,
  PANEL_JUDGE_SYS_BASE,
} from '../prompts/panel_prompts.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';
import {
  isDeterministicTallyRule,
  stagePanelCuring,
  stageAltJudge,
  stageAltCure,
  stageAltFum,
} from '../orchestrator/stages_panel.ts';
import { runCallCostsCollect } from '../handlers/call_costs.ts';
import { formatDebateMarkdown, resolveCallCostUsd } from '../orchestrator/stages_persist.ts';
import {
  buildDebateRowTokensPayload,
  toFailedCallCostEntry,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../../../..');
const RUN34_DIR = path.join(ROOT, 'inputs', 'run_ts34');

let passed = 0;
let failed = 0;

function check(id: string, desc: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  PASS [${id}] ${desc}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  FAIL [${id}] ${desc}${detail ? ` :: ${detail}` : ''}`);
  }
}

function readRun34Text(name: string): string {
  return fs.readFileSync(path.join(RUN34_DIR, name), 'utf8');
}

async function main() {
  console.log('=== Phase 46: Wave AN (v0.50.0) Cure, Parser, Timeout Cost & Ruling 412 Replay ===');

  // ---------------------------------------------------------------------------
  // AN-1: Version bump
  // ---------------------------------------------------------------------------
  const [anMaj, anMin] = SERVICE_VERSION.split('.').map(Number);
  check(
    'AN-1',
    'SERVICE_VERSION is >= 0.50.0 (Wave AN+)',
    anMaj > 0 || (anMaj === 0 && anMin >= 50),
    `SERVICE_VERSION=${SERVICE_VERSION}`,
  );

  // ---------------------------------------------------------------------------
  // AN-2: Approved Prompt Spot 1 (`CURE_RULE_GENERAL` + `buildPanelCureUserPrompt`)
  // ---------------------------------------------------------------------------
  const approvedRetractRule =
    'Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4]], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 130 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL.';

  check(
    'AN-2a',
    'Spot 1: CURE_RULE_GENERAL drops blanket RETRACTED trap and includes exact approved scoped rule',
    !CURE_RULE_GENERAL.includes('To retract, reply RETRACTED.') &&
      CURE_RULE_GENERAL.includes(
        'Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link shown below (for example: K-B (D1 vs C2): ... or K-S3 (DEFENDER CR4 #1): ...). ' +
          approvedRetractRule,
      ),
    `len=${CURE_RULE_GENERAL.length}`,
  );

  const ks3Prompt = buildPanelCureUserPrompt([
    {
      rule: 'K-S3',
      link: 'DEFENDER CR4 #1',
      line: 'DEFENDER | CR4 | "I grant that Joseph is of David\'s house."',
      why: 'Close-round concession in OUT-OF-ROUND CONCESSIONS (DEFENDER CR4 #1) is missing COUNTED or TOUCHES NO LINK (ruling 412)',
      four_layer_ok: true,
    },
    {
      rule: 'K-S3',
      link: 'DEFENDER CR4 #2',
      line: 'DEFENDER | CR4 | "I grant that the tribe is stated."',
      why: 'Close-round concession in OUT-OF-ROUND CONCESSIONS (DEFENDER CR4 #2) is missing COUNTED or TOUCHES NO LINK (ruling 412)',
      four_layer_ok: true,
    },
  ]);
  check(
    'AN-2b',
    'Spot 1: buildPanelCureUserPrompt emits FLAGGED LINE and unique #1/#2 labels for K-S3 items',
    ks3Prompt.includes('FLAGGED LINE: "DEFENDER | CR4 | "I grant that Joseph is of David\'s house.""') &&
      ks3Prompt.includes('K-S3 (DEFENDER CR4 #1):') &&
      ks3Prompt.includes('FLAGGED LINE: "DEFENDER | CR4 | "I grant that the tribe is stated.""') &&
      ks3Prompt.includes('K-S3 (DEFENDER CR4 #2):'),
    `prompt_len=${ks3Prompt.length}`,
  );

  // ---------------------------------------------------------------------------
  // AN-3: Approved Prompt Spot 2 (Panel FUM & Alt FUM headers in stages_panel.ts)
  // ---------------------------------------------------------------------------
  const stagesPanelSrc = fs.readFileSync(
    path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts', 'orchestrator', 'stages_panel.ts'),
    'utf8',
  );
  const approvedFumLine1 =
    'FOLLOW-UP (FUM): The items below remained uncured in your cure reply. Provide a direct CURED answer on every item.';
  const approvedFumLine2 =
    'Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link (for example: K-L4LEN ([L4] line #1): ... or K-B (D1 vs C2): ...). ' +
    approvedRetractRule;
  const fumLine1Count = stagesPanelSrc.split(approvedFumLine1).length - 1;
  const fumLine2Count = stagesPanelSrc.split(approvedFumLine2).length - 1;
  check(
    'AN-3',
    'Spot 2: both panel FUM and alt FUM carry exact approved header with zero legacy blanket RETRACTED trap',
    !stagesPanelSrc.includes('To retract, reply RETRACTED.') &&
      fumLine1Count === 2 &&
      fumLine2Count === 2,
    `fumLine1Count=${fumLine1Count} fumLine2Count=${fumLine2Count}`,
  );

  // ---------------------------------------------------------------------------
  // AN-4: Approved Prompt Spot 3 (`PANEL_JUDGE_SYS_BASE` + indexed `K-S3` + `core/cure.ts`)
  // ---------------------------------------------------------------------------
  const approvedSpot3Sentence =
    'For any Closing Statement ([CR4] or [DR4]) entry that does not concede a declared link or a listed premise, end its line with TOUCHES NO LINK: <brief reason>.';
  check(
    'AN-4a',
    'Spot 3: PANEL_JUDGE_SYS_BASE OUT-OF-ROUND CONCESSIONS carries TOUCHES NO LINK rule verbatim',
    PANEL_JUDGE_SYS_BASE.includes(`end its line here with COUNTED. ${approvedSpot3Sentence} Ground granted in [CR1]`),
  );

  const solTxt = readRun34Text('evicted_primary_sol.txt');
  const chatgptTxt = readRun34Text('judgment_1472_chatgpt.txt');
  const qwenTxt = readRun34Text('judgment_1470_qwen4max.txt');
  const sparkTxt = readRun34Text('judgment_1471_spark.txt');

  const solAudit = runDeterministicCureAudit(solTxt, {});
  const solKs3 = solAudit.items.filter(it => it.rule === 'K-S3');
  const solKs3Links = solKs3.map(it => String(it.link));
  const solKs3Unique = new Set(solKs3Links);
  const chatgptAudit = runDeterministicCureAudit(chatgptTxt, {});
  const chatgptKs3 = chatgptAudit.items.filter(it => it.rule === 'K-S3');
  const chatgptKs3Links = chatgptKs3.map(it => String(it.link));
  check(
    'AN-4b',
    'Spot 3 (Run 34 replay): sol & chatgpt K-S3 flags get unique indexed labels (DEFENDER CR4 #1..#N)',
    solKs3.length >= 20 &&
      solKs3Unique.size === solKs3.length &&
      solKs3Links[0] === 'DEFENDER CR4 #1' &&
      solKs3Links[1] === 'DEFENDER CR4 #2' &&
      chatgptKs3.length === 3 &&
      chatgptKs3Links.join(',') === 'DEFENDER CR4 #1,DEFENDER CR4 #2,DEFENDER CR4 #3',
    `sol_ks3=${solKs3.length} chatgpt_ks3=${chatgptKs3Links.join(',')}`,
  );

  // Indexed K-S3 1-to-1 matching even when judge answers #2 before #1 with identical short prose
  const indexedKs3Items = [
    {
      rule: 'K-S3',
      link: 'DEFENDER CR4 #1',
      line: 'DEFENDER | CR4 | "I grant that."',
      why: 'missing tag',
      live: true,
    },
    {
      rule: 'K-S3',
      link: 'DEFENDER CR4 #2',
      line: 'DEFENDER | CR4 | "I grant the sharing."',
      why: 'missing tag',
      live: true,
    },
  ];
  const indexedReply = [
    'K-S3 (DEFENDER CR4 #2): TOUCHES NO LINK: sharing flesh and blood grants no link surrender.',
    'K-S3 (DEFENDER CR4 #1): COUNTED -- concedes declared link premise.',
  ].join('\n');
  const indexedEval = evaluateCureReplySubstance(indexedKs3Items, indexedReply, {});
  check(
    'AN-4c',
    'Spot 3: evaluateCureReplySubstance maps indexed K-S3 #1/#2 replies 1-to-1 without colliding',
    indexedEval.items[0].status === 'CURED' &&
      /COUNTED/i.test(String(indexedEval.items[0].response_line || '')) &&
      indexedEval.items[1].status === 'CURED' &&
      /TOUCHES NO LINK/i.test(String(indexedEval.items[1].response_line || '')),
    `#1=${indexedEval.items[0].response_line} | #2=${indexedEval.items[1].response_line}`,
  );

  // K-L4LEN retraction is explicitly rejected per Spots 1 & 2
  const l4RetractEval = evaluateCureReplySubstance(
    [{ rule: 'K-L4LEN', link: '[L4] line #1', line: 'D1 vs C1: ... [L4] over 130 chars', live: true }],
    'K-L4LEN ([L4] line #1): RETRACTED',
    {},
  );
  check(
    'AN-4d',
    'Spot 1/2 parity: RETRACTED on K-L4LEN is rejected UNCURED',
    l4RetractEval.items[0].status === 'UNCURED' &&
      /RETRACTED is not permitted on K-L4LEN/i.test(l4RetractEval.items[0].why),
    `status=${l4RetractEval.items[0].status} why=${l4RetractEval.items[0].why}`,
  );

  // ---------------------------------------------------------------------------
  // AN-5: `BUG-R34-3` cure block headers, blank-line swallow, mlsCure body fallback,
  //       outer-quoted `"RETRACTED"`, and FUM `sub.response_line === null` no stale carryover
  // ---------------------------------------------------------------------------
  const headerReply = [
    'CHANGE TO -- K-SU (D4 vs C3): Matthew 1:24 and Matthew 1:25 read together in one unit.',
    '',
    'RESTATED K-SU D6 vs C3: Romans 1:3 and Romans 1:4 read together in one sentence.',
    '',
    'K-SU WHICH HOLDS: RETRACTED',
    '',
    'RETRACTED K-SU (D4 vs C2): retracted sentence claim.',
  ].join('\n');
  const blocks = extractMultilineCureBlocks(headerReply);
  check(
    'AN-5a',
    'BUG-R34-3: extractMultilineCureBlocks parses CHANGE TO -- K-SU, RESTATED K-SU <pair>, paren-less K-SU <pair>, and RETRACTED K-SU',
    blocks.length === 4 &&
      blocks.every(b => b.rule === 'K-SU'),
    `blocks=${blocks.length} headers=${JSON.stringify(blocks.map(b => b.header))}`,
  );

  const swallowReply = [
    'K-S3 (DEFENDER CR4 #1):',
    'DEFENDER | CR4 | "I grant it." -- TOUCHES NO LINK: grants no link in declared chain.',
    '',
    'WHICH HOLDS: DEFENDER -- [L1] Matthew 1:20 "..."',
    '',
    'D4 vs C3 (Matthew 1:25): UNDERDETERMINED -- GROUND: ...',
  ].join('\n');
  const swallowBlocks = extractMultilineCureBlocks(swallowReply);
  const ks3Block = swallowBlocks.find(b => b.rule === 'K-S3');
  check(
    'AN-5b',
    'BUG-R34-3: K-S3 block does NOT swallow WHICH HOLDS or D4 vs C3 across a blank line',
    Boolean(ks3Block) &&
      !ks3Block!.body.includes('WHICH HOLDS') &&
      !ks3Block!.body.includes('D4 vs C3'),
    `ks3_body=${JSON.stringify(ks3Block?.body || '')}`,
  );

  // mlsCure body fallback when header has bare `K-SU:` vs no stealing when header names another pair
  const bareBodyReply = [
    'K-SU:',
    'D4 vs C3 (Matthew 1:25): RETRACTED',
  ].join('\n');
  const mlsBodyHit = mlsCure(
    { rule: 'K-SU', link: 'SENTENCE D4 vs C3', pair: 'D4 vs C3', live: true },
    bareBodyReply,
    [],
  );
  const wrongHeaderReply = [
    'K-SU (D1 vs C1):',
    'Retracted D1 vs C1; note D4 vs C3 is mentioned only in prose.',
  ].join('\n');
  const mlsNoSteal = mlsCure(
    { rule: 'K-SU', link: 'SENTENCE D4 vs C3', pair: 'D4 vs C3', live: true },
    wrongHeaderReply,
    [],
  );
  check(
    'AN-5c',
    'BUG-R34-3: mlsCure matches bare-header K-SU via body while refusing cross-pair block stealing',
    mlsBodyHit?.st === 'CURED' &&
      mlsBodyHit?.retracted === true &&
      mlsNoSteal?.st === 'UNCURED' &&
      mlsNoSteal?.line === null,
    `bodyHit=${mlsBodyHit?.st}/${mlsBodyHit?.retracted} noSteal=${mlsNoSteal?.st}/${mlsNoSteal?.line}`,
  );

  // Real Run 34 sol FUM reply (`"RETRACTED"`, outer quotes) matches instead of returning silent null!
  const solQuotedRetract = '"RETRACTED"';
  const quotedEval = evaluateCureReplySubstance(
    [{ rule: 'K-S3', link: 'DEFENDER CR4 #1', line: 'DEFENDER | CR4 | "I grant the names."', live: true }],
    solQuotedRetract,
    {},
  );
  check(
    'AN-5d',
    'BUG-R34-3 (Run 34 sol FUM replay): outer-quoted "\\"RETRACTED\\"" matches explicitly (not silent null)',
    quotedEval.items[0].status === 'UNCURED' &&
      quotedEval.items[0].silent === false &&
      quotedEval.items[0].response_line === '"RETRACTED"' &&
      /K-S3 RESPONSE neither counts/i.test(quotedEval.items[0].why),
    `silent=${quotedEval.items[0].silent} resp=${JSON.stringify(quotedEval.items[0].response_line)}`,
  );

  // FUM pass where sub.response_line is null MUST NOT carry Cure 1's stale response_line
  const staleCarryOutcome: JudgeSeatOutcome = {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: '',
    verdict_tag: 'BROKEN',
    framework_verdict: 'BROKEN',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 2,
    challenger_conceded_links: 0,
    engine_result_word: null,
    finish_reason: 'stop',
    drv_items: [
      {
        rule: 'K-S3',
        link: 'DEFENDER CR4 #1',
        line: 'DEFENDER | CR4 | "I grant the names."',
        status: 'UNCURED',
        live: true,
        response_line: 'RETRACTED',
      },
    ],
    drv_uncured: 1,
    cure_skipped_trial_only: false,
    cure_llm_called: true,
    fum_called: false,
    removed: false,
    parse_failed: false,
    removed_reason: null,
    audit_marks: [],
    verdict_raw_before_cure: '',
    conversation_messages: [],
  };
  const fumEvalNoMatch = runCureEvaluate(
    staleCarryOutcome,
    'Unrelated prose with no cure rule answer.',
    {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: false,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    {},
  );
  const fumIt = fumEvalNoMatch.outcome.drv_items[0];
  check(
    'AN-5e',
    'BUG-R34-3: FUM "no written cure response" row keeps response_line=null (never carries stale Cure 1 RETRACTED)',
    fumIt.status === 'UNCURED' &&
      /no written cure response/i.test(String(fumIt.why || '')) &&
      fumIt.response_line === null,
    `resp=${JSON.stringify(fumIt.response_line)} why=${fumIt.why}`,
  );

  // ---------------------------------------------------------------------------
  // AN-6: `BUG-R34-6` `isDeterministicTallyRule` on real Run 34 `spark 88054`
  // ---------------------------------------------------------------------------
  const enfLog = JSON.parse(readRun34Text('enforcer_log.json')) as Array<Record<string, unknown>>;
  const row88054 = enfLog.find(r => Number(r.id) === 88054);
  const row88054Reason = String(row88054?.cure_reason || '');
  check(
    'AN-6a',
    'BUG-R34-6 (Run 34 spark 88054 replay): isDeterministicTallyRule returns true for E-RECHK carrying K-RECHK (K-G7)',
    Boolean(row88054) && isDeterministicTallyRule('E-RECHK', row88054Reason) === true,
    `note=${row88054Reason.slice(0, 90)}`,
  );
  check(
    'AN-6b',
    'BUG-R34-6 negative guard: substantive E-RECHK (K-C / narrowing / concession eligibility) still returns false',
    isDeterministicTallyRule('E-RECHK', 'K-RECHK (K-C) newly introduced on send-back rewrite') === false &&
      isDeterministicTallyRule('E-RECHK', 'K-RECHK (K-G7) narrowed load-bearing premise concession eligibility') === false,
  );

  // ---------------------------------------------------------------------------
  // AN-7: `BUG-R34-8` Ruling 412 audit on ALL 4 real Run 34 stored judgments
  // ---------------------------------------------------------------------------
  const sparkR412 = checkOorCountedReconciliation(sparkTxt);
  const qwenR412 = checkOorCountedReconciliation(qwenTxt);
  const chatgptR412 = checkOorCountedReconciliation(chatgptTxt);
  const solR412 = checkOorCountedReconciliation(solTxt);

  const sparkFullAudit = runDeterministicCureAudit(sparkTxt, {});
  const sparkOorKg7 = sparkFullAudit.items.filter(
    it => it.rule === 'K-G7' && String(it.link) === 'DEFENDER OOR COUNTED',
  );
  check(
    'AN-7a',
    'BUG-R34-8 (Run 34 spark 1471 replay): fires Ruling 412 K-G7 on 2 COUNTED Defender [CR4] lines vs CONCEDED LINKS: 0',
    sparkR412.length === 1 &&
      sparkR412[0].side === 'DEFENDER' &&
      sparkR412[0].counted_line_count === 2 &&
      sparkR412[0].conceded_count === 0 &&
      sparkOorKg7.length === 1 &&
      sparkOorKg7[0].live === true,
    `hits=${sparkR412.length} count=${sparkR412[0]?.counted_line_count} why=${sparkR412[0]?.why}`,
  );
  check(
    'AN-7b',
    'BUG-R34-8 (Run 34 negative replay): ZERO false positives on qwen4max 1470, chatgpt 1472, and sol',
    qwenR412.length === 0 && chatgptR412.length === 0 && solR412.length === 0,
    `qwen=${qwenR412.length} chatgpt=${chatgptR412.length} sol=${solR412.length}`,
  );

  // Cure behavior on K-G7 (DEFENDER OOR COUNTED): count 0 stays UNCURED; count 2 + COLLAPSED cures
  const oorItem = sparkOorKg7[0];
  const badOorCure = evaluateCureReplySubstance(
    [oorItem],
    'K-G7 (DEFENDER OOR COUNTED):\nCORRECTED COUNT: DEFENDER 0\nCORRECTED STANDING: DEFENDER SELF-SUPPORTED',
    {},
  );
  const goodOorCure = evaluateCureReplySubstance(
    [oorItem],
    'K-G7 (DEFENDER OOR COUNTED):\nCORRECTED COUNT: DEFENDER 2\nCORRECTED STANDING: DEFENDER COLLAPSED',
    {},
  );
  check(
    'AN-7c',
    'BUG-R34-8 cure check: keeping count=0 stays UNCURED; raising count=2 + COLLAPSED cures cleanly',
    badOorCure.items[0].status === 'UNCURED' &&
      goodOorCure.items[0].status === 'CURED',
    `bad=${badOorCure.items[0].status} good=${goodOorCure.items[0].status}`,
  );

  // ---------------------------------------------------------------------------
  // AN-8: `BUG-R34-5` timed-out alternate judge calls logged cleanly to `call_costs`
  // ---------------------------------------------------------------------------
  const timeoutEntry = toFailedCallCostEntry(
    'ALTERNATE_PASS_2',
    'grok',
    'grok-4.7',
    660_012,
    'Provider grok-4.7 timed out after 660000ms',
  );
  const tokenPayload = buildDebateRowTokensPayload('ODV1-test-r34-5', [timeoutEntry]);
  const p0 = (tokenPayload.p_calls || [])[0] as Record<string, unknown> | undefined;
  check(
    'AN-8a',
    'BUG-R34-5: toFailedCallCostEntry + buildDebateRowTokensPayload preserves timeout call in p_calls with f=none, elapsed_ms, finish_reason=timeout, error',
    Boolean(p0) &&
      p0!.n === 'ALTERNATE_PASS_2' &&
      p0!.m === 'grok-4.7' &&
      p0!.f === 'none' &&
      p0!.elapsed_ms === 660012 &&
      p0!.finish_reason === 'timeout' &&
      String(p0!.error || '').includes('660000ms') &&
      tokenPayload.p_input === 0 &&
      tokenPayload.p_output === 0,
    `p0=${JSON.stringify(p0)}`,
  );

  // End-to-end stageAltJudge timeout logs failed call into cp.call_costs
  const mockCp: DebateCheckpoint = {
    run_token: 'ODV1-an8-test',
    stage_cursor: 'ALT_JUDGE',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'claude', profile: 'plain', fam: 'anthropic', api_model: 'claude-sonnet-5-5' },
      challenger: { engine: 'claude', profile: 'oracle', fam: 'anthropic', api_model: 'claude-sonnet-5-5' },
      rulebook: 'live',
    },
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'claude', profile: 'plain', fam: 'anthropic', api_model: 'claude-sonnet-5-5' },
    challenger: { engine: 'claude', profile: 'oracle', fam: 'anthropic', api_model: 'claude-sonnet-5-5' },
    flags: {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: false,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    model_catalog: [
      { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', max_tokens: 16000, active: true },
    ],
    seats: {
      defender: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', max_tokens: 16000 },
      challenger: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', max_tokens: 16000 },
      judges: [],
      reserve: null,
      alternates: [{ seat: 'grok', fam: 'grok', api_model: 'grok-4.7', max_tokens: 16000 }],
      enforcer: null,
      enforcer2: null,
    },
    rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' },
    call_costs: [],
    enforcer_log: [],
    panel_judgments: [],
    alt_retry_used: { grok: true },
    active_alt_pass: {
      pass_num: 2,
      stage_name: 'ALTERNATE_PASS_2',
      role: 'alternate',
      pool: [{ seat: 'grok', pe: null }],
      outcomes: [],
      completed_sub_stages: ['ALT_ACCEPT'],
    },
  } as unknown as DebateCheckpoint;

  const timeoutTransports: OrchestratorTransports = {
    llm: {
      async call() {
        throw new Error('Provider grok-4.7 timed out after 660000ms (abort)');
      },
    },
    db: {} as OrchestratorTransports['db'],
  };
  const afterAltTimeout = await stageAltJudge(mockCp, timeoutTransports);
  const loggedTimeout = afterAltTimeout.call_costs.find(c => c.seat === 'grok' && c.finish_reason === 'timeout');
  check(
    'AN-8b',
    'BUG-R34-5 (end-to-end stageAltJudge): timed-out alternate judge is recorded in cp.call_costs',
    Boolean(loggedTimeout) &&
      loggedTimeout!.f === 'none' &&
      loggedTimeout!.model === 'grok-4.7' &&
      String(loggedTimeout!.error || '').includes('660000ms') &&
      afterAltTimeout.active_alt_pass?.outcomes[0]?.verdict_tag === 'PROVIDER_TIMEOUT',
    `call_costs=${JSON.stringify(afterAltTimeout.call_costs)}`,
  );

  // Verify stageAltCure and stageAltFum timeout catches also log failed calls cleanly
  const altCureCp: DebateCheckpoint = {
    ...mockCp,
    stage_cursor: 'ALT_CURE',
    call_costs: [],
    active_alt_pass: {
      ...mockCp.active_alt_pass!,
      outcomes: [
        {
          ...staleCarryOutcome,
          seat: 'grok',
          pool_seat: 'grok',
          fam: 'grok',
          api_model: 'grok-4.7',
          role: 'alternate',
          drv_items: [
            {
              rule: 'K-L4LEN',
              link: '[L4] line #1',
              line: 'D1 vs C1: [L4] over limit',
              why: 'L4 exceeds 130 char',
              status: 'UNCURED',
              live: true,
              four_layer_ok: true,
            },
          ],
          drv_uncured: 1,
        },
      ],
    },
  };
  const afterAltCureTimeout = await stageAltCure(altCureCp, timeoutTransports);
  const afterAltFumTimeout = await stageAltFum(
    {
      ...altCureCp,
      stage_cursor: 'ALT_FUM',
      active_alt_pass: { ...altCureCp.active_alt_pass!, fum_seats: ['grok'] },
    },
    timeoutTransports,
  );
  check(
    'AN-8c',
    'BUG-R34-5 (stageAltCure & stageAltFum): provider timeout logs failed call_costs entry',
    afterAltCureTimeout.call_costs.some(c => c.seat === 'grok' && c.finish_reason === 'timeout') &&
      afterAltFumTimeout.call_costs.some(c => c.seat === 'grok' && c.finish_reason === 'timeout'),
    `cure_costs=${afterAltCureTimeout.call_costs.length} fum_costs=${afterAltFumTimeout.call_costs.length}`,
  );

  // ---------------------------------------------------------------------------
  // AN-10: Wave AN v2 (`AN-1`) `#1` vs `#10` boundary-safe token matching
  // ---------------------------------------------------------------------------
  const ks3Item1 = {
    rule: 'K-S3',
    link: 'DEFENDER CR4 #1',
    line: 'DEFENDER | CR4 | "I grant the first point."',
    why: 'missing tag',
    live: true,
  };
  const ks3Item10 = {
    rule: 'K-S3',
    link: 'DEFENDER CR4 #10',
    line: 'DEFENDER | CR4 | "I grant the tenth point."',
    why: 'missing tag',
    live: true,
  };
  const an1SingleOnly10 = evaluateCureReplySubstance(
    [ks3Item1, ks3Item10],
    'K-S3 (DEFENDER CR4 #10): COUNTED -- concedes declared link ten.',
    {},
  );
  const an1MultiOnly10 = evaluateCureReplySubstance(
    [ks3Item1, ks3Item10],
    'K-S3 (DEFENDER CR4 #10):\nCOUNTED -- concedes declared link ten.',
    {},
  );
  const an1Ordered10Before1 = evaluateCureReplySubstance(
    [ks3Item1, ks3Item10],
    [
      'K-S3 (DEFENDER CR4 #10): TOUCHES NO LINK: tenth point concedes no declared link in the chain.',
      'K-S3 (DEFENDER CR4 #1): COUNTED -- concedes declared link one.',
    ].join('\n'),
    {},
  );
  check(
    'AN-10a',
    'AN-1: single-line & multiline #10-only reply leaves #1 UNCURED/silent while curing #10',
    an1SingleOnly10.items[0].status === 'UNCURED' &&
      an1SingleOnly10.items[0].silent === true &&
      an1SingleOnly10.items[1].status === 'CURED' &&
      an1MultiOnly10.items[0].status === 'UNCURED' &&
      an1MultiOnly10.items[0].silent === true &&
      an1MultiOnly10.items[1].status === 'CURED',
    `single=${an1SingleOnly10.items[0].status}/${an1SingleOnly10.items[1].status} multi=${an1MultiOnly10.items[0].status}/${an1MultiOnly10.items[1].status}`,
  );
  check(
    'AN-10b',
    'AN-1: #10 ordered before #1 maps #1 to COUNTED and #10 to TOUCHES NO LINK without stealing',
    an1Ordered10Before1.items[0].status === 'CURED' &&
      /\bCOUNTED\b/i.test(String(an1Ordered10Before1.items[0].response_line || '')) &&
      an1Ordered10Before1.items[1].status === 'CURED' &&
      /\bTOUCHES\s+NO\s+LINK\b/i.test(String(an1Ordered10Before1.items[1].response_line || '')),
    `#1=${an1Ordered10Before1.items[0].response_line} | #10=${an1Ordered10Before1.items[1].response_line}`,
  );

  // ---------------------------------------------------------------------------
  // AN-11: Wave AN v2 (`AN-2`) K-L4LEN rejects WITHDRAWN and over-length `[L4]` mentioning "withdrawn"
  // ---------------------------------------------------------------------------
  const l4Item = { rule: 'K-L4LEN', link: '[L4] line #1', line: 'D2 vs C1: [L4] over limit', live: true };
  const l4Withdrawn = evaluateCureReplySubstance([l4Item], 'K-L4LEN ([L4] line #1): WITHDRAWN', {});
  const l4OverLengthWithdrawnProse = evaluateCureReplySubstance(
    [l4Item],
    'K-L4LEN ([L4] line #1): [L4] Defender link D2 was withdrawn in the closing round because the quoted scripture rows read together cannot sustain the broader claim across all four layers without contradicting the explicit witness.',
    {},
  );
  check(
    'AN-11',
    'AN-2: K-L4LEN rejects bare WITHDRAWN and rejects >130c [L4] mentioning "withdrawn"',
    l4Withdrawn.items[0].status === 'UNCURED' &&
      l4Withdrawn.items[0].retracted === false &&
      l4OverLengthWithdrawnProse.items[0].status === 'UNCURED' &&
      l4OverLengthWithdrawnProse.items[0].retracted === false &&
      /is \d+ chars/i.test(l4OverLengthWithdrawnProse.items[0].why),
    `bare=${l4Withdrawn.items[0].status}/${l4Withdrawn.items[0].retracted} prose=${l4OverLengthWithdrawnProse.items[0].status} (${l4OverLengthWithdrawnProse.items[0].why})`,
  );

  // ---------------------------------------------------------------------------
  // AN-12: Wave AN v2 (`AN-3`) K-G7 (<SIDE> OOR COUNTED) cure-path hardening
  // ---------------------------------------------------------------------------
  const oorRestated0 = evaluateCureReplySubstance(
    [oorItem],
    'K-G7 (DEFENDER OOR COUNTED): CONCEDED LINKS: 0 -- DEFENSE STANDING: SELF-SUPPORTED',
    {},
  );
  const oorRetagTnl = evaluateCureReplySubstance(
    [oorItem],
    'K-G7 (DEFENDER OOR COUNTED): TOUCHES NO LINK: neither closing grant surrenders a declared link or listed premise.',
    {},
  );
  const oorDistinct2Item = {
    rule: 'K-G7',
    side: 'DEFENDER',
    link: 'DEFENDER OOR COUNTED',
    line: 'CONCEDED LINKS: 1 || DEFENDER | CR4 | "D1" COUNTED ; DEFENDER | CR4 | "D2" COUNTED',
    why: 'OUT-OF-ROUND CONCESSIONS marks 2 distinct DEFENDER link(s)/premise(s) (D1, D2) COUNTED while CONCEDED LINKS is 1 (Ruling 412)',
    min_required_count: 2,
    live: true,
  };
  const oorUndercount1 = evaluateCureReplySubstance(
    [oorDistinct2Item],
    'K-G7 (DEFENDER OOR COUNTED):\nCORRECTED COUNT: DEFENDER 1\nCORRECTED STANDING: DEFENDER PROP-DEPENDENT',
    {},
  );
  const oorRaised2 = evaluateCureReplySubstance(
    [oorDistinct2Item],
    'K-G7 (DEFENDER OOR COUNTED):\nCORRECTED COUNT: DEFENDER 2\nCORRECTED STANDING: DEFENDER COLLAPSED',
    {},
  );
  const oorRetractNoTnl = evaluateCureReplySubstance(
    [oorItem],
    'K-G7 (DEFENDER OOR COUNTED): RETRACTED -- [CR4] "I concede that no row I quote gives Mary\'s house."',
    {},
  );
  const oorRetractWithTnl = evaluateCureReplySubstance(
    [oorItem],
    'K-G7 (DEFENDER OOR COUNTED): RETRACTED -- TOUCHES NO LINK: [CR4] grant surrenders no declared link in the chain.',
    {},
  );
  check(
    'AN-12',
    'AN-3: K-G7 OOR COUNTED blocks restated-0, distinct-link undercount & bare RETRACTED, while curing valid count>=min or TOUCHES NO LINK retag',
    oorRestated0.items[0].status === 'UNCURED' &&
      oorRetagTnl.items[0].status === 'CURED' &&
      oorUndercount1.items[0].status === 'UNCURED' &&
      oorRaised2.items[0].status === 'CURED' &&
      oorRetractNoTnl.items[0].status === 'UNCURED' &&
      oorRetractWithTnl.items[0].status === 'CURED',
    `restated0=${oorRestated0.items[0].status} tnl=${oorRetagTnl.items[0].status} under1=${oorUndercount1.items[0].status} raise2=${oorRaised2.items[0].status} retNoTnl=${oorRetractNoTnl.items[0].status} retTnl=${oorRetractWithTnl.items[0].status}`,
  );

  // ---------------------------------------------------------------------------
  // AN-13: Wave AN v2 (`AN-4`) CURE_INLINE_WRAPPER_RE unwraps RESTATED/CHANGE TO without breaking RETRACTED K-B
  // ---------------------------------------------------------------------------
  const restatedKs3Eval = evaluateCureReplySubstance(
    [
      {
        rule: 'K-S3',
        link: 'DEFENDER CR4 #1',
        line: 'DEFENDER | CR4 | "I grant it."',
        live: true,
      },
    ],
    'RESTATED K-S3 (DEFENDER CR4 #1): NOT HELD -- "I grant it." does not surrender any declared link in the chain.',
    {},
  );
  const retractedKbEval = evaluateCureReplySubstance(
    [
      {
        rule: 'K-B',
        link: 'D1 vs C1',
        line: 'D1 vs C1: DEFENDER LINK BROKEN',
        live: true,
      },
    ],
    'RETRACTED K-B (D1 vs C1): [CR2] "quote"',
    {},
  );
  check(
    'AN-13',
    'AN-4: RESTATED K-S3 NOT HELD unwraps and cures while RETRACTED K-B stays CURED (retracted=true)',
    restatedKs3Eval.items[0].status === 'CURED' &&
      retractedKbEval.items[0].status === 'CURED' &&
      retractedKbEval.items[0].retracted === true,
    `restatedKs3=${restatedKs3Eval.items[0].status} retractedKb=${retractedKbEval.items[0].status}/${retractedKbEval.items[0].retracted}`,
  );

  // ---------------------------------------------------------------------------
  // AN-14: Wave AN v2 (`AN-5`) primary `cureSingleSeat` Cure 1 & FUM timeout cost logging
  // ---------------------------------------------------------------------------
  const primCureCp: DebateCheckpoint = {
    ...mockCp,
    stage_cursor: 'PANEL_CURING',
    call_costs: [],
    panel_judgments: [
      {
        ...staleCarryOutcome,
        seat: 'grok',
        pool_seat: 'grok',
        fam: 'grok',
        api_model: 'grok-4.7',
        role: 'panel',
        drv_items: [
          {
            rule: 'K-L4LEN',
            link: '[L4] line #1',
            line: 'D1 vs C1: [L4] over limit',
            why: 'L4 exceeds 130 char',
            status: 'UNCURED',
            live: true,
            four_layer_ok: true,
          },
        ],
        drv_uncured: 1,
      },
    ],
  };
  const afterPrimCureTimeout = await stagePanelCuring(primCureCp, timeoutTransports);
  let primFumCalls = 0;
  const primFumTimeoutTransports: OrchestratorTransports = {
    llm: {
      async call(req) {
        primFumCalls++;
        if (req.stage.endsWith('_FUM')) {
          throw new Error('Provider grok-4.7 timed out after 540000ms (abort)');
        }
        return {
          text: 'K-L4LEN ([L4] line #1): WITHDRAWN',
          raw: {},
          prompt_tokens: 100,
          completion_tokens: 20,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
    db: {} as OrchestratorTransports['db'],
  };
  const afterPrimFumTimeout = await stagePanelCuring(primCureCp, primFumTimeoutTransports);
  check(
    'AN-14',
    'AN-5: primary stagePanelCuring logs failed timeout calls on Cure 1 and preserves Cure 1 + FUM timeout costs cleanly',
    afterPrimCureTimeout.panel_judgments[0].removed === true &&
      afterPrimCureTimeout.panel_judgments[0].failed_stage === 'PANEL_CURE' &&
      afterPrimCureTimeout.call_costs.some(c => c.stage === 'PANEL_CURING' && c.f === 'none' && c.finish_reason === 'timeout') &&
      primFumCalls === 2 &&
      afterPrimFumTimeout.panel_judgments[0].removed === true &&
      afterPrimFumTimeout.panel_judgments[0].failed_stage === 'PANEL_FUM' &&
      afterPrimFumTimeout.call_costs.some(c => c.stage === 'PANEL_CURING' && c.completion_tokens === 20) &&
      afterPrimFumTimeout.call_costs.some(c => c.stage === 'PANEL_CURING_FUM' && c.f === 'none' && c.finish_reason === 'timeout'),
    `cure1_costs=${afterPrimCureTimeout.call_costs.length} fum_costs=${afterPrimFumTimeout.call_costs.length} fum_stage=${afterPrimFumTimeout.panel_judgments[0].failed_stage}`,
  );

  // ---------------------------------------------------------------------------
  // AN-15: Wave AN v3 (`AN-6`) Probe A -- silent K-G7 OOR COUNTED must NOT steal K-S3 TOUCHES NO LINK
  // ---------------------------------------------------------------------------
  const probeAEval = evaluateCureReplySubstance(
    [
      {
        rule: 'K-S3',
        link: 'DEFENDER CR4 #1',
        line: 'DEFENDER | [CR4] | "I grant background point."',
        live: true,
      },
      oorItem,
    ],
    'K-S3 (DEFENDER CR4 #1): DEFENDER | [CR4] | "I grant background point." -- TOUCHES NO LINK: this closing statement concedes no declared link in the chain.',
    {},
  );
  check(
    'AN-15',
    'AN-6 (Probe A): silent K-G7 OOR COUNTED stays UNCURED/silent when only K-S3 TOUCHES NO LINK is answered',
    probeAEval.items[0].status === 'CURED' &&
      probeAEval.items[1].status === 'UNCURED' &&
      probeAEval.items[1].silent === true &&
      probeAEval.items[1].response_line === null,
    `ks3=${probeAEval.items[0].status} kg7=${probeAEval.items[1].status}/silent=${probeAEval.items[1].silent}/resp=${JSON.stringify(probeAEval.items[1].response_line)}`,
  );

  // ---------------------------------------------------------------------------
  // AN-16: Wave AN v3 (`AN-7`) runCureEvaluate early RETRACT must NOT overwrite K-G7 OOR COUNTED
  // ---------------------------------------------------------------------------
  const oorRetractOutcome: JudgeSeatOutcome = {
    ...staleCarryOutcome,
    drv_items: [{ ...oorDistinct2Item, status: 'UNCURED', response_line: null }],
    drv_uncured: 1,
  };
  const afterEarlyRetract = runCureEvaluate(
    oorRetractOutcome,
    'RETRACT K-G7 (DEFENDER OOR COUNTED)',
    {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: false,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    {},
  );
  check(
    'AN-16',
    'AN-7: runCureEvaluate early RETRACT shortcut cannot mark K-G7 (DEFENDER OOR COUNTED) CURED',
    afterEarlyRetract.outcome.drv_items[0].status === 'UNCURED' &&
      afterEarlyRetract.outcome.drv_uncured === 1,
    `status=${afterEarlyRetract.outcome.drv_items[0].status} why=${afterEarlyRetract.outcome.drv_items[0].why}`,
  );

  // ---------------------------------------------------------------------------
  // AN-17: Wave AN v3 (`AN-8`) rule-prefixed CORRECTED COUNT & CORRECTED STANDING parse & sync
  // ---------------------------------------------------------------------------
  const prefixedReply =
    'K-G7 (DEFENDER OOR COUNTED): CORRECTED COUNT: DEFENDER 2 -- CORRECTED STANDING: DEFENDER COLLAPSED';
  const prefixedEval = evaluateCureReplySubstance([oorDistinct2Item], prefixedReply, {});
  const baseVerdictText = [
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- all links stand.',
    'CONCEDED LINKS: 0 -- none.',
  ].join('\n');
  const syncedEdits = applyCureReplyEdits(baseVerdictText, prefixedReply, [
    { ...oorDistinct2Item, status: 'CURED', response_line: prefixedReply },
  ]);
  check(
    'AN-17',
    'AN-8: rule-prefixed K-G7 CORRECTED COUNT + CORRECTED STANDING cures cleanly and syncs verdict text',
    prefixedEval.items[0].status === 'CURED' &&
      syncedEdits.applied_count === 2 &&
      /CONCEDED LINKS:\s*2\b/.test(syncedEdits.text) &&
      /DEFENSE STANDING:\s*COLLAPSED\b/.test(syncedEdits.text),
    `eval=${prefixedEval.items[0].status} applied=${syncedEdits.applied_count} text=${JSON.stringify(syncedEdits.text)}`,
  );

  // ---------------------------------------------------------------------------
  // AN-18: Wave AN v3 (`AN-9`) full (SIDE, ROUND, #N) tuple blocks cross-side/cross-round #1 stealing
  // ---------------------------------------------------------------------------
  const defCr4Item1 = {
    rule: 'K-S3',
    link: 'DEFENDER CR4 #1',
    line: 'DEFENDER | CR4 | "I grant defender point."',
    live: true,
  };
  const chalDr4Item1 = {
    rule: 'K-S3',
    link: 'CHALLENGER DR4 #1',
    line: 'CHALLENGER | DR4 | "I grant challenger point."',
    live: true,
  };
  const defCr3Item1 = {
    rule: 'K-S3',
    link: 'DEFENDER CR3 #1',
    line: 'DEFENDER | CR3 | "I grant earlier point."',
    live: true,
  };
  const crossSideEval = evaluateCureReplySubstance(
    [defCr4Item1, chalDr4Item1],
    'K-S3 (CHALLENGER DR4 #1):\nCOUNTED under C1',
    {},
  );
  const crossRoundEval = evaluateCureReplySubstance(
    [defCr3Item1, defCr4Item1],
    'K-S3 (DEFENDER CR4 #1):\nCOUNTED under D1',
    {},
  );
  check(
    'AN-18',
    'AN-9: full (SIDE, ROUND, #N) tuple blocks silent DEFENDER CR4 #1 / CR3 #1 from stealing CHALLENGER DR4 #1 / CR4 #1 multiline body',
    crossSideEval.items[0].status === 'UNCURED' &&
      crossSideEval.items[0].silent === true &&
      crossSideEval.items[1].status === 'CURED' &&
      crossRoundEval.items[0].status === 'UNCURED' &&
      crossRoundEval.items[0].silent === true &&
      crossRoundEval.items[1].status === 'CURED',
    `crossSide=${crossSideEval.items[0].status}/${crossSideEval.items[1].status} crossRound=${crossRoundEval.items[0].status}/${crossRoundEval.items[1].status}`,
  );

  // ---------------------------------------------------------------------------
  // AN-19: Wave AN v4 (`WALL-15725 T2`) runCureEvaluate forbids bare RETRACT on K-G1/K-G4/K-G7/K-C
  // while reasoned retraction naming round + quoted words or verse still returns CURED
  // ---------------------------------------------------------------------------
  const t2Rules = ['K-G1', 'K-G4', 'K-G7', 'K-C'] as const;
  let t2BareAllUncured = true;
  let t2ReasonedAllCured = true;
  const t2Diag: string[] = [];
  for (const r of t2Rules) {
    const t2Item = {
      rule: r,
      link: 'D2 vs C2',
      pair: 'D2 vs C2',
      line: 'D2 vs C2: COLLISION -- defender concedes.',
      why: 'unsupported claim',
      live: true,
    };
    const t2Outcome: JudgeSeatOutcome = {
      ...oorRetractOutcome,
      raw_text: 'D2 vs C2 (Matthew 1:19): DEFENDER LINK BROKEN -- old -- POINT: P2\nRESULT: CHALLENGER WINS',
      drv_items: [t2Item],
      drv_uncured: 1,
    };
    const bareRes = runCureEvaluate(
      t2Outcome,
      `RETRACT ${r} (D2 vs C2)`,
      mockCp.flags,
      mockCp.rounds,
    );
    const reasonedRes = runCureEvaluate(
      t2Outcome,
      `${r} (D2 vs C2): RETRACTED -- [DR2] "Joseph her husband" (Matthew 1:19)`,
      mockCp.flags,
      mockCp.rounds,
    );
    if (
      bareRes.outcome.drv_items[0].status !== 'UNCURED' ||
      /UNDERDETERMINED/.test(bareRes.outcome.raw_text)
    ) {
      t2BareAllUncured = false;
    }
    if (
      reasonedRes.outcome.drv_items[0].status !== 'CURED' ||
      !/UNDERDETERMINED.*POINT:\s*P2/.test(reasonedRes.outcome.raw_text)
    ) {
      t2ReasonedAllCured = false;
    }
    t2Diag.push(`${r}:bare=${bareRes.outcome.drv_items[0].status}/reasoned=${reasonedRes.outcome.drv_items[0].status}`);
  }
  check(
    'AN-19',
    'WALL-15725 T2: runCureEvaluate blocks bare RETRACT on K-G1/K-G4/K-G7/K-C while reasoned retraction cures',
    t2BareAllUncured && t2ReasonedAllCured,
    t2Diag.join(', '),
  );
  const an10MixedOutcome: JudgeSeatOutcome = {
    ...oorRetractOutcome,
    raw_text: 'D2 vs C2 (Matthew 1:19): DEFENDER LINK BROKEN -- old -- POINT: P2\nRESULT: CHALLENGER WINS',
    drv_items: [
      {
        rule: 'K-L4LEN',
        link: 'D2 vs C2',
        pair: 'D2 vs C2',
        line: 'D2 vs C2: DEFENDER LINK BROKEN',
        why: 'shortened [L4] to <= 130 characters',
        status: 'CURED',
        live: true,
      },
      {
        rule: 'K-G1',
        link: 'D2 vs C2',
        pair: 'D2 vs C2',
        line: 'D2 vs C2: COLLISION -- defender concedes.',
        why: 'unsupported claim',
        status: 'UNCURED',
        live: true,
      },
    ],
    drv_uncured: 1,
  };
  const an10MixedRes = runCureEvaluate(
    an10MixedOutcome,
    'RETRACT K-G1 (D2 vs C2)',
    mockCp.flags,
    mockCp.rounds,
  );
  check(
    'AN-19b',
    'AN-10: same-pair non-retract CURED (K-L4LEN) + UNCURED K-G1 on bare RETRACT never mutates raw_text to UNDERDETERMINED',
    an10MixedRes.outcome.drv_items[1].status === 'UNCURED' &&
      !/UNDERDETERMINED/.test(an10MixedRes.outcome.raw_text) &&
      /DEFENDER LINK BROKEN/.test(an10MixedRes.outcome.raw_text),
    `kg1=${an10MixedRes.outcome.drv_items[1].status} raw=${JSON.stringify(an10MixedRes.outcome.raw_text)}`,
  );

  // ---------------------------------------------------------------------------
  // AN-20: Wave AN v4 (`WALL-15725 T4`) failed/timed-out calls stay unpriced (`cost_usd: null`, `priced: false`, `b: null`)
  // ---------------------------------------------------------------------------
  const glmTimeout = toFailedCallCostEntry(
    'PANEL_JUDGING',
    'glm54',
    'z-ai/glm-5.4',
    480_000,
    'GLM 5.4 SSE stream timed out after 62716 reasoning chunks',
  );
  const normalPriced = {
    stage: 'PANEL_JUDGING',
    seat: 'sol',
    model: 'gpt-6.1-sol',
    prompt_tokens: 1000,
    completion_tokens: 500,
    cost_usd: 0.05,
    n: 'PANEL_JUDGING',
    m: 'gpt-6.1-sol',
    f: 'openrouter',
    i: 1000,
    o: 500,
    cr: 0,
    w5: 0,
    b: 0.05,
  };
  const t4Payload = buildDebateRowTokensPayload('ODV1-t4-test', [normalPriced, glmTimeout]);
  const t4Calls = (t4Payload.p_calls || []) as Array<Record<string, unknown>>;
  const t4FailedCall = t4Calls.find(c => c.m === 'z-ai/glm-5.4');
  const t4Collect = runCallCostsCollect({
    calls: [
      { node_name: 'PANEL_JUDGING', m: 'gpt-6.1-sol', f: 'openrouter', i: 1000, o: 500, b: 0.05 },
      { node_name: 'PANEL_JUDGING', m: 'z-ai/glm-5.4', f: 'none', i: 0, o: 0, b: null, priced: false },
    ],
  });
  const t4Resolved = resolveCallCostUsd(glmTimeout, [
    { model: 'glm-5.4', input_per_m: 1.0, output_per_m: 3.0 },
  ]);
  const t4Md = formatDebateMarkdown(
    {
      ...mockCp,
      call_costs: [normalPriced, glmTimeout],
      panel_judgments: [],
      alt1_judgments: [],
      alt2_judgments: [],
      score_result: null,
    },
    true,
    { modelPrices: [{ model: 'glm-5.4', input_per_m: 1.0, output_per_m: 3.0 }] },
  );
  check(
    'AN-20',
    'WALL-15725 T4: timed-out calls carry cost_usd=null, priced=false, b=null (never $0 price list) and flag incomplete s30 cost',
    glmTimeout.cost_usd === null &&
      glmTimeout.priced === false &&
      glmTimeout.b === null &&
      Boolean(t4FailedCall) &&
      t4FailedCall!.b === null &&
      t4FailedCall!.priced === false &&
      t4FailedCall!.m === 'z-ai/glm-5.4' &&
      t4FailedCall!.i === 0 &&
      t4FailedCall!.o === 0 &&
      t4Collect.totals.unpriced_calls === 1 &&
      t4Collect.totals.cost_complete === false &&
      t4Collect.totals.billed_cost_usd === 0.05 &&
      t4Resolved.usd === null &&
      t4Resolved.src === 'unpriced' &&
      /1 unpriced; actual cost higher than recorded figure/i.test(t4Md),
    `entry=${JSON.stringify({ cost_usd: glmTimeout.cost_usd, priced: glmTimeout.priced, b: glmTimeout.b })} payload=${JSON.stringify(t4FailedCall)} totals=${JSON.stringify(t4Collect.totals)} resolved=${JSON.stringify(t4Resolved)}`,
  );

  // ---------------------------------------------------------------------------
  // AN-21: Wave AN v4 (`WALL-15725 T1`) 1:1 parity between T1 prompt rule and core/cure.ts
  // for K-G7 (DEFENDER OOR COUNTED): TOUCHES NO LINK & CORRECTED COUNT cure, while RETRACTED [CR4] "..." stays UNCURED
  // ---------------------------------------------------------------------------
  const t1Tnl = evaluateCureReplySubstance(
    [oorDistinct2Item],
    'K-G7 (DEFENDER OOR COUNTED): TOUCHES NO LINK: the closing admission concerns framing only and concedes no declared link.',
    {},
  );
  const t1Count = evaluateCureReplySubstance(
    [oorDistinct2Item],
    'K-G7 (DEFENDER OOR COUNTED): CORRECTED COUNT: DEFENDER 2',
    {},
  );
  const t1ReasonedRetract = evaluateCureReplySubstance(
    [oorDistinct2Item],
    'K-G7 (DEFENDER OOR COUNTED): RETRACTED -- [CR4] "I grant the point" (Matthew 1:19)',
    {},
  );
  check(
    'AN-21',
    'WALL-15725 T1: K-G7 (DEFENDER OOR COUNTED) cures on TOUCHES NO LINK / CORRECTED COUNT and rejects RETRACTED [CR4] "..."',
    t1Tnl.items[0].status === 'CURED' &&
      t1Count.items[0].status === 'CURED' &&
      t1ReasonedRetract.items[0].status === 'UNCURED',
    `tnl=${t1Tnl.items[0].status} count=${t1Count.items[0].status} retract=${t1ReasonedRetract.items[0].status}`,
  );

  // ---------------------------------------------------------------------------
  // AN-9: Locked Surfaces Guard (`Plain csys` & 4 TRIAL checks untouched)
  // ---------------------------------------------------------------------------
  const builtInit = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
  });
  const plainCsys = builtInit.csys;
  const csysSha16 = createHash('sha256').update(plainCsys, 'utf8').digest('hex').slice(0, 16);
  check(
    'AN-9',
    'Locked surfaces preserved: Plain csys = 9,419 B / dccd71ee307d4073 and K-FC/K-FF/K-P/K-R remain TRIAL',
    Buffer.byteLength(plainCsys, 'utf8') === EXPECTED_PLAIN_CSYS_LENGTH &&
      EXPECTED_PLAIN_CSYS_LENGTH === 9384 &&
      csysSha16 === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      EXPECTED_PLAIN_CSYS_SHA256_16 === 'dccd71ee307d4073' &&
      ENF_STATUS['K-FC'] === 'TRIAL' &&
      ENF_STATUS['K-FF'] === 'TRIAL' &&
      ENF_STATUS['K-P'] === 'TRIAL' &&
      ENF_STATUS['K-R'] === 'TRIAL',
    `bytes=${Buffer.byteLength(plainCsys, 'utf8')} sha16=${csysSha16}`,
  );

  console.log(`\nPhase 46 Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
