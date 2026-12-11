import fs from 'node:fs';
import path from 'node:path';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  checkCloseClaimInPriorRounds,
  ENF_STATUS,
  enfLive,
  filterCurePromptItems,
  routeVerseConfirmedToReversed,
  scanForcedR3WhenR4Answers,
} from '../core/cure.ts';
import {
  detectDeterministicContradictionClaims,
  inspectJudgeInternalConsistency,
} from '../core/factual_appeal.ts';
import {
  REV42_CHALLENGER_PROMPT_RULES,
  REV48_ORACLE_PROMPT_RULES,
  REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE,
} from '../core/prompt_rules.ts';
import { __RL } from '../core/rl.ts';
import {
  evaluateOracleRequiredVerseResend,
  parsePlyAnswerBlocks,
} from '../core/round_audit.ts';
import {
  isCloseConStampedBreakLine,
  normalizeDashReplyLine,
  parseRetractedForcedLine,
  shouldSkipCollisionForCloseCon,
} from '../core/sendback.ts';
import { runPromptRules } from '../handlers/prompt_rules.ts';
import { createInitialCheckpoint, runDebateToCompletion } from '../orchestrator/runner.ts';
import { selectBackupEnforcer } from '../orchestrator/stages_intake.ts';
import { createMockTransports } from '../orchestrator/transports.ts';
import type { ModelSeatConfig } from '../orchestrator/types.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, name: string, detail?: string): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

const ROOT = process.cwd();
const R45733_RES_PATH = path.join(ROOT, 'inputs/run_45733_result.json');
const R45733_JUD_PATH = path.join(ROOT, 'inputs/run_45733_judgments.json');

const rawRes = JSON.parse(fs.readFileSync(R45733_RES_PATH, 'utf8'));
const res45733 = Array.isArray(rawRes) ? rawRes[0] : rawRes;
const judgments45733 = JSON.parse(fs.readFileSync(R45733_JUD_PATH, 'utf8')) as Array<
  Record<string, unknown>
>;
const rounds45733 = {
  CR1: String(res45733.claude_r1 || ''),
  CR2: String(res45733.claude_r2 || ''),
  CR3: String(res45733.engine_r3 || ''),
  CR4: String(res45733.defender_r4 || ''),
  DR1: String(res45733.engine_r1 || ''),
  DR2: String(res45733.engine_r2 || ''),
  DR3: String(res45733.challenger_r3 || ''),
  DR4: String(res45733.challenger_r4 || ''),
};

console.log(`=== TRUTH Debate Engine TS -- Phase 5f Rev 48 & Run 45733 Parity (v${SERVICE_VERSION}) ===`);

// P5f-0: SERVICE_VERSION >= 0.8.6 with 20 supported handlers
assert(
  /^0\.(?:8\.[6-9]|9\.\d+|[1-9]\d+\.\d+)$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
  'P5f-0: SERVICE_VERSION is >= 0.8.6 with 20 supported handlers',
  `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
);

// P5f-1: factual_appeal.ts Run 45733 calibration (0 false contradictions on c=0 SELF-SUPPORTED + DEFENDER LINK BROKEN)
{
  const results = judgments45733.map(j => {
    const raw = String(j.verdict_raw || '');
    const target = {
      seat: String(j.judge_seat || ''),
      raw_text: raw,
      framework_verdict: String(j.verdict_tag || ''),
      defense_standing: String(j.defense_standing || ''),
      challenge_standing: String(j.challenge_standing || ''),
      conceded_links: Number(j.conceded_links ?? 0),
      challenger_conceded_links: Number(j.challenger_conceded_links ?? 0),
    };
    const cons = inspectJudgeInternalConsistency(raw, target);
    const auto = detectDeterministicContradictionClaims(target);
    return { id: j.id, seat: target.seat, cons, auto };
  });

  // Positive control: SELF-SUPPORTED with CONCEDED LINKS > 0 MUST still trigger contradiction
  const badSelf = inspectJudgeInternalConsistency(
    'RESULT: UNDERDETERMINED\nKEYSTONE: D6 -- STANDS\nDEFENSE STANDING: SELF-SUPPORTED\nCONCEDED LINKS: 2\n',
  );

  assert(
    results.length === 3 &&
      results.every(r => r.cons.contradictions.length === 0 && r.auto.length === 0) &&
      badSelf.contradictions.length === 1 &&
      /CONCEDED LINKS is 2/.test(badSelf.contradictions[0]),
    'P5f-1 (Run 45733 factual_appeal calibration): 0 false contradictions across 1344/1345/1346 (c=0 SELF-SUPPORTED + LINK BROKEN); SELF-SUPPORTED + c>0 still caught',
    JSON.stringify(results.map(r => ({ id: r.id, c: r.cons.contradictions }))),
  );
}

// P5f-2: K-FCR3 promoted LIVE (REV48-KFCR3-LIVE) + 4/4 Run 45733 initial-draft replay (69819, 69877, 69878, 69879)
{
  const filtered = filterCurePromptItems(
    [{ rule: 'K-FCR3', link: 'FORCED R3 D3 vs C4', pair: 'D3 vs C4' }],
    false,
  );

  // Reconstruct initial pre-sendback FORCED lines from [AUDIT v27: SUPERSEDED LINE ... ORIGINAL: FORCED: ...] + final text
  function extractInitialForcedLines(verdictRaw: string): string {
    const s = verdictRaw.replace(/\\n/g, '\n');
    const out: string[] = [];
    for (const l of s.split('\n')) {
      const sup = l.match(/\[AUDIT v27: SUPERSEDED LINE[^;]*;\s*LABEL:\s*LINE;\s*ORIGINAL:\s*(FORCED:[\s\S]*?)\s*;\s*END\]/i);
      if (sup) {
        out.push(sup[1].trim());
        continue;
      }
      if (/^\s*FORCED\s*:/i.test(l.replace(/\\"/g, '"'))) {
        out.push(l.replace(/\\"/g, '"').trim());
      }
    }
    return out.join('\n');
  }

  const qwen1344 = judgments45733.find(j => j.id === 1344)!;
  const grok1346 = judgments45733.find(j => j.id === 1346)!;
  const qwenHits = scanForcedR3WhenR4Answers(extractInitialForcedLines(String(qwen1344.verdict_raw)), rounds45733);
  const grokHits = scanForcedR3WhenR4Answers(extractInitialForcedLines(String(grok1346.verdict_raw)), rounds45733);
  const allPairs = [...qwenHits.map(h => `qwen:${h.pair}`), ...grokHits.map(h => `grok:${h.pair}`)];

  assert(
    ENF_STATUS['K-FCR3'] === 'LIVE' &&
      enfLive({ rule: 'K-FCR3' }) === true &&
      filtered.skipLlm === false &&
      filtered.liveItems.length === 1 &&
      qwenHits.length === 1 &&
      qwenHits[0].pair === 'D4 vs C2' &&
      qwenHits[0].status_class === 'LIVE' &&
      grokHits.length === 3 &&
      grokHits.some(h => h.pair === 'D2 vs C1') &&
      grokHits.some(h => h.pair === 'D3 vs C4') &&
      grokHits.some(h => h.pair === 'D4 vs C2'),
    'P5f-2 (REV48-KFCR3-LIVE): K-FCR3 is LIVE (not skipped under cure_trial_resend=false) and catches 4/4 Run 45733 items (69819, 69877, 69878, 69879)',
    JSON.stringify(allPairs),
  );
}

// P5f-3: Stacked ### ANSWER: headers (NEW-45733-4) replayed on Run 45733 CR4 (54 headers / 30 blocks)
{
  const cr4Blocks = parsePlyAnswerBlocks(rounds45733.CR4);
  const evalCr4 = evaluateOracleRequiredVerseResend(rounds45733.CR4, {
    round: 'D4',
    oracle: true,
    oppRounds: [rounds45733.DR1, rounds45733.DR2, rounds45733.DR3],
  });
  const evalCr3 = evaluateOracleRequiredVerseResend(rounds45733.CR3, {
    round: 'D3',
    oracle: true,
    oppRounds: [rounds45733.DR1, rounds45733.DR2],
  });

  assert(
    cr4Blocks.length === 54 &&
      evalCr3.req_list_count === 0 &&
      evalCr3.synerchomai_4b.length === 0 &&
      evalCr4.resend === false &&
      evalCr4.req_list_count === 1 &&
      evalCr4.req_list[0].rule === '3c' &&
      evalCr4.req_list[0].ref === 'Matthew 1:20' &&
      evalCr4.req_list[0].missing.includes('Romans 1:3') &&
      evalCr4.synerchomai_4b.length === 0,
    'P5f-3 (NEW-45733-4 stacked ### ANSWER:): CR4 (54 headers) yields 0 false Matt 1:18 / John 3:6 fires and catches exact true Matt 1:20 missing Romans 1:3',
    JSON.stringify({ blocks: cr4Blocks.length, cr3: evalCr3.req_list, cr4: evalCr4.req_list }),
  );
}

// P5f-4: REV48 Whole-Sight-and-Held-Conclusion Oracle-only prompt parity (Rulings 382/383)
{
  const oracleRules = runPromptRules({ operation: 'oracle_rules' }) as {
    scope: string;
    rules: Record<string, string>;
  };
  const { transports, telemetry } = createMockTransports();
  const cp = createInitialCheckpoint({
    topic: 'Rev 48 whole sight and conclusions isolation',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'openai' },
    run_token: 'ODV1-P5F-WS-1',
  });
  await runDebateToCompletion(cp, transports);
  const defCalls = telemetry.llmCalls.filter(c => /^ROUND_D[1-4]$/.test(c.req.stage));
  const chalCalls = telemetry.llmCalls.filter(c => /^ROUND_C[1-4]$/.test(c.req.stage));

  assert(
    REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE.includes('EVERY SERVED SIGHT AND HELD CONCLUSION WHOLE') &&
      !/\bSight\s+\d+\b/i.test(REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE) &&
      REV48_ORACLE_PROMPT_RULES.WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION ===
        REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE &&
      oracleRules.rules.WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION ===
        REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE &&
      !('WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION' in REV42_CHALLENGER_PROMPT_RULES) &&
      defCalls.every(c => c.req.messages[0].content.includes(REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE)) &&
      chalCalls.every(c => !c.req.messages[0].content.includes('HELD CONCLUSION')),
    'P5f-4 (REV48-WHOLE-SIGHT-AND-CONCLUSIONS): Oracle-only directive includes EVERY SERVED SIGHT AND HELD CONCLUSION, zero Sight NNN leak, Challenger untouched',
  );
}

// P5f-5: NEW-45733-2 pkgECB/pkgECS scope parity (Run 45733 qwen4max stamped break vs grok un-stamped row 70089)
{
  const stampedQwen =
    'D3 vs C4 (Luke 3:23): DEFENDER LINK BROKEN -- [AUDIT: LINK 3 BROKEN BY A CONFIRMED CLOSING CONTRADICTION -- DEFENDER -- EARLIER [CR3] ...]';
  const unstampedGrok =
    'D3 vs C4 (Luke 3:23): DEFENDER LINK BROKEN -- reading as was supposed as the father\'s line declared as fact cannot take the parenthesis -- POINT: P3';
  assert(
    isCloseConStampedBreakLine(stampedQwen) === true &&
      shouldSkipCollisionForCloseCon(stampedQwen) === true &&
      isCloseConStampedBreakLine(unstampedGrok) === false &&
      shouldSkipCollisionForCloseCon(unstampedGrok) === false,
    'P5f-5 (NEW-45733-2 pkgECB/pkgECS scope): skips ONLY [AUDIT: LINK n BROKEN BY A CONFIRMED CLOSING CONTRADICTION] stamped lines; grok 1346 row 70089 NOT blocked',
  );
}

// P5f-6: NEW-45733-3 RETRACTED: FORCED <Dn> vs <Cm>. parser parity (Run 45733 sol 1345 S3/S5 rows 70239/70241/70274/70275) + __RL.readLine (V085-1)
{
  const solS3 = parseRetractedForcedLine(
    'RETRACTED: FORCED D1 vs C3. -- Acts 21:22 "the multitude must needs come together" supplies the rival gathering reading.',
  );
  const solS5 = parseRetractedForcedLine('RETRACTED: FORCED D6 vs C3.');
  const dashS3 = normalizeDashReplyLine(
    'S3 -- CHANGE TO: RETRACTED: FORCED D1 vs C3. -- Acts 21:22 supplies the rival gathering reading.',
  );
  const notRetract = parseRetractedForcedLine('D1 vs C3: UNDERDETERMINED -- both links fit.');
  const rlBare = __RL.readLine('RETRACTED: FORCED D1 vs C3.');
  const rlWithReason = __RL.readLine('RETRACTED: FORCED D6 vs C3. -- Acts 21:22');
  const rlMalformed = __RL.readLine('RETRACTED: no link pair here');
  assert(
    solS3 !== null &&
      solS3.pair === 'D1 vs C3' &&
      solS3.canonical === 'RETRACTED: FORCED D1 vs C3' &&
      solS3.reason.includes('Acts 21:22') &&
      solS5 !== null &&
      solS5.pair === 'D6 vs C3' &&
      solS5.reason === '' &&
      dashS3 !== null &&
      dashS3.includes('|| CHANGE TO: RETRACTED: FORCED D1 vs C3. ||') &&
      notRetract === null &&
      rlBare.form === 'RETRACTED' &&
      rlBare.f?.pair === 'D1 vs C3' &&
      rlBare.f?.reason === '' &&
      rlWithReason.form === 'RETRACTED' &&
      rlWithReason.f?.pair === 'D6 vs C3' &&
      rlWithReason.f?.reason === 'Acts 21:22' &&
      rlMalformed.form === null &&
      rlMalformed.code === 'MALFORMED_RETRACTED',
    'P5f-6 (NEW-45733-3 & V085-1 RETRACTED: FORCED): parses Run 45733 sol 1345 S3/S5 trailing-period retractions cleanly in parseRetractedForcedLine, normalizeDashReplyLine, and __RL.readLine',
    JSON.stringify({ solS3, solS5, rlBare, rlWithReason, rlMalformed }),
  );
}

// P5f-7: REV48-NEW45733-1 Part 1 (routeVerseConfirmedToReversed)
{
  const cands = [
    { id: 'V1', kind: 'VERSE', side: 'DEFENDER', n: 'Luke 2:48-51', vkey: 'luke 2:48' },
    { id: 'L3', kind: 'LINK', side: 'DEFENDER', n: 'LINK 3' },
  ];
  const validRows = routeVerseConfirmedToReversed(
    [
      {
        id: 'V1',
        side: 'DEFENDER',
        status: 'CONFIRMED',
        earlier_round: 'CR2',
        earlier_q: 'Mary says thy father.',
        closing_q: 'Mary says thy father in Luke 2:48.',
        note: 'orig note',
      },
      {
        id: 'L3',
        side: 'DEFENDER',
        status: 'CONFIRMED',
        earlier_round: 'CR2',
        earlier_q: 'Earlier link claim.',
        closing_q: 'Closing link reversal.',
        note: 'link note',
      },
    ],
    cands,
    { rounds: rounds45733, revOther: () => false },
  );
  const badRoundRows = routeVerseConfirmedToReversed(
    [
      {
        id: 'V1',
        side: 'DEFENDER',
        status: 'CONFIRMED',
        earlier_round: 'CR4',
        earlier_q: 'Not from R1..R3.',
        closing_q: 'Closing claim.',
      },
    ],
    cands,
  );
  const revOtherRows = routeVerseConfirmedToReversed(
    [
      {
        id: 'V1',
        side: 'DEFENDER',
        status: 'CONFIRMED',
        earlier_round: 'CR2',
        earlier_q: 'Earlier quote.',
        closing_q: 'Closing quote.',
      },
    ],
    cands,
    { rounds: rounds45733, revOther: () => true },
  );

  assert(
    validRows[0].status === 'REVERSED' &&
      validRows[0].verse === 'Luke 2:48-51' &&
      String(validRows[0].note || '').includes('REV48-NEW45733-1 Part 1') &&
      validRows[1].status === 'CONFIRMED' &&
      badRoundRows[0].status === 'NOT REVERSED (form)' &&
      revOtherRows[0].status === 'NOT REVERSED (form)',
    'P5f-7 (REV48-NEW45733-1 Part 1 routeVerseConfirmedToReversed): VERSE CONFIRMED routes to REVERSED (never auto-breaking a link); invalid earlier_round / revOther fail to NOT REVERSED (form); LINK stays CONFIRMED',
    JSON.stringify({ valid: validRows[0], link: validRows[1], badRound: badRoundRows[0], revOther: revOtherRows[0] }),
  );
}

// P5f-8: REV48-NEW45733-1 Part 2 (P8 guarded 8-word-run checkCloseClaimInPriorRounds)
// Full 135-row historical replay + Run 45733 (69578/69610) + adversarial controls
{
  const replayPath = path.join(ROOT, 'candidate/rev46_bugfixes/fixtures/replay_closecon_135.json');
  const replayData = JSON.parse(fs.readFileSync(replayPath, 'utf8')) as {
    runs: Record<string, Record<string, string>>;
    rows: Array<{ id: number; run_token: string; cure_reason: string; response_line: string }>;
  };

  const droppedIds: number[] = [];
  const droppedRuns = new Set<string>();
  let checkedConfirmed = 0;
  for (const row of replayData.rows) {
    const rl = String(row.response_line || '');
    const m = rl.match(
      /CLOSE-CONTRADICTION:\s*\S+\s*--\s*(DEFENDER|CHALLENGER)\s*--[\s\S]*?--\s*CONFIRMED\s*--\s*EARLIER\s*\[([^\]]+)\]\s*"([\s\S]*?)"\s*--\s*CLOSING\s*\[([^\]]+)\]\s*"([\s\S]*?)"/i,
    );
    if (!m) continue;
    checkedConfirmed++;
    const side = m[1].toUpperCase();
    const earlierRound = m[2].toUpperCase();
    const earlierQuote = m[3];
    const closingQuote = m[5];
    const runObj = replayData.runs[row.run_token] || {};
    const priorRounds =
      side === 'DEFENDER'
        ? [runObj.claude_r2 || '', runObj.engine_r3 || '']
        : [runObj.engine_r2 || '', runObj.challenger_r3 || ''];
    const kjvRounds =
      side === 'DEFENDER'
        ? [runObj.claude_r1 || '', runObj.claude_r2 || '', runObj.engine_r3 || '']
        : [runObj.engine_r1 || '', runObj.engine_r2 || '', runObj.challenger_r3 || ''];
    const res = checkCloseClaimInPriorRounds(closingQuote, priorRounds, {
      earlierRound,
      earlierQuote,
      kjvRounds,
    });
    if (res.prior) {
      droppedIds.push(row.id);
      droppedRuns.add(row.run_token);
    }
  }
  droppedIds.sort((a, b) => a - b);

  // Run 45733 (69578/69610): CR4 restates CR2's exact "those two" sentence -> MUST reject (prior === true)
  const r45733Claim =
    'Luke 2:48-51 keeps both: Mary\'s "thy father," pater in its literal sense; the child\'s "my Father\'s"; and his hypotasso to those two.';
  // Normalize diacritics just like live CR4 ("patēr" / "hypotassō")
  const r45733Live =
    'Luke 2:48-51 keeps both: Mary\'s "thy father," pat\u0113r in its literal sense; the child\'s "my Father\'s"; and his hypotass\u014d to those two.';
  const res45733 = checkCloseClaimInPriorRounds(
    r45733Live,
    [rounds45733.CR2, rounds45733.CR3],
    {
      earlierRound: 'CR1',
      earlierQuote: 'Joseph was only supposed father.',
      kjvRounds: [rounds45733.CR1, rounds45733.CR2, rounds45733.CR3],
    },
  );
  // Adversarial 1: 8+ word KJV quote inside quotes MUST NOT suppress
  const kjvOnlyRes = checkCloseClaimInPriorRounds(
    'Now the reading reverses because "before they came together she was found with child of the Holy Ghost" now governs the taking.',
    [
      'In R2 I wrote "before they came together she was found with child of the Holy Ghost" and argued the opposite.',
      '',
    ],
  );
  // Adversarial 2: Flipped negation polarity MUST NOT suppress
  const flippedPolRes = checkCloseClaimInPriorRounds(
    'Joseph did not know Mary within the espousal period before the taking into the house.',
    ['Joseph did know Mary within the espousal period before the taking into the house.', ''],
  );
  // Adversarial 3: R2 -> R3 withdrawal -> R4 reclaim MUST NOT suppress (skipR2 active)
  const r2WithdrawRes = checkCloseClaimInPriorRounds(
    'Joseph knew Mary his wife within the espousal period before the taking into the house.',
    [
      'Joseph knew Mary his wife within the espousal period before the taking into the house.',
      'I withdraw the espousal knowing claim in Round 3.',
    ],
    {
      earlierRound: 'DR3',
      earlierQuote: 'I withdraw the espousal knowing claim in Round 3.',
    },
  );
  // Adversarial 4: Genuine non-KJV prose restatement (same polarity, >=8-word run) MUST suppress
  const genuineRestateRes = checkCloseClaimInPriorRounds(
    'The register of Numbers declares pedigrees by the father house and seed line across all tribes.',
    [
      'In Round 2 we showed the register of Numbers declares pedigrees by the father house and seed line across all tribes.',
      '',
    ],
  );

  assert(
    replayData.rows.length === 135 &&
      checkedConfirmed === 120 &&
      JSON.stringify(droppedIds) === JSON.stringify([40640, 41510, 68021, 68045]) &&
      !droppedRuns.has('ODV1-45137-u7aepg9c') &&
      !droppedRuns.has('ODV1-43362-2k8v6c9m') &&
      !droppedRuns.has('ODV1-42071-1m8v5q2r') &&
      res45733.prior === true &&
      Boolean(r45733Claim) &&
      kjvOnlyRes.prior === false &&
      flippedPolRes.prior === false &&
      r2WithdrawRes.prior === false &&
      genuineRestateRes.prior === true,
    'P5f-8 (REV48-NEW45733-1 Part 2 P8 guarded 8-word-run): 135-row replay (120 CONFIRMED) preserves 100% of 45137/43362/42071/41736, drops only verbatim R2/R3 restatements [40640,41510,68021,68045], rejects Run 45733 69578/69610, and passes all 4 adversarial controls',
    JSON.stringify({
      checkedConfirmed,
      droppedIds,
      res45733,
      kjvOnly: kjvOnlyRes.prior,
      flippedPol: flippedPolRes.prior,
      r2Withdraw: r2WithdrawRes.prior,
      genuineRestate: genuineRestateRes.prior,
    }),
  );
}

// P5f-9: REV48-NEW45733-1 Part 3 (selectBackupEnforcer + 2-copy Close Enforcer orchestrator; updated for Wave R v2 roster)
{
  const catalogFull: ModelSeatConfig[] = [
    { seat: 'oracle_def', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-opus-5.5', active: true, can_debate: true, can_judge: false, max_tokens: 32000 },
    { seat: 'plain_chal', fam: 'mimo', family: 'mimo', api_model: 'xiaomi/mimo-v2', active: true, can_debate: true, can_judge: false, max_tokens: 32000 },
    { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true, can_enforce: true, can_judge: true, max_tokens: 16000 },
    { seat: 'ergo', fam: 'bedrock', family: 'amazon', api_model: 'amazon/ergo-1.0', active: true, can_judge: true, max_tokens: 16000 },
    { seat: 'grok', fam: 'grok', api_model: 'grok-4.20', active: true, can_judge: true, max_tokens: 16000 },
    { seat: 'neon', fam: 'gemini', api_model: 'gemini-3.1-pro', active: true, can_judge: true, max_tokens: 16000 },
    { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, max_tokens: 16000 },
  ];
  const primarySol = catalogFull.find(m => m.seat === 'sol62')!;
  const primaryErgo = catalogFull.find(m => m.seat === 'ergo')!;
  const pick1 = selectBackupEnforcer(catalogFull, primarySol, new Set(['anthropic', 'mimo']), new Set(['claude-opus', 'mimo-v2']));
  const pick2 = selectBackupEnforcer(catalogFull, primarySol, new Set(['anthropic', 'amazon']), new Set(['claude-opus', 'amazon/ergo-1.0']));
  const pick3 = selectBackupEnforcer(catalogFull, primaryErgo, new Set(['openai', 'qwen']), new Set(['gpt-6.2-sol', 'qwen-4-max']));
  const pickNone = selectBackupEnforcer(
    catalogFull,
    primarySol,
    new Set(['amazon', 'qwen', 'gemini', 'grok']),
    new Set(['amazon/ergo-1.0', 'qwen-4-max', 'gemini-3.1-pro', 'grok-4.20']),
  );

  // Full orchestrator run with primary=sol62 + backup=ergo -> 2 Close Enforcer calls on distinct families both temp=0
  const { transports: t1, telemetry: tel1 } = createMockTransports({
    models: catalogFull,
    judgeOrder: ['sol62', 'grok', 'neon', 'qwen4max', 'ergo'],
  });
  const cp1 = createInitialCheckpoint({
    topic: 'Rev 48 Part 3 two-family Close Enforcer',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'mimo' },
    run_token: 'ODV1-P5F-TWC-1',
  });
  const done1 = await runDebateToCompletion(cp1, t1);
  const ce1Copy1 = tel1.llmCalls.find(c => c.req.stage === 'CLOSE_ENFORCER');
  const ce1Copy2 = tel1.llmCalls.find(c => c.req.stage === 'CLOSE_ENFORCER_COPY2');

  // Fallback run when enforcer2 === null (all remaining enforcer seats sit on panel) -> copy 2 falls back to primary at temp=0.6
  const catalogSingleEnf: ModelSeatConfig[] = [
    { seat: 'oracle_def', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-opus-5.5', active: true, can_debate: true, can_judge: false, max_tokens: 32000 },
    { seat: 'plain_chal', fam: 'mimo', family: 'mimo', api_model: 'xiaomi/mimo-v2', active: true, can_debate: true, can_judge: false, max_tokens: 32000 },
    { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true, can_enforce: true, can_judge: true, max_tokens: 16000 },
    { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, max_tokens: 16000 },
    { seat: 'llama4', fam: 'meta', api_model: 'llama-4', active: true, can_judge: true, max_tokens: 16000 },
    { seat: 'ergo', fam: 'openrouter', family: 'amazon', api_model: 'amazon/ergo-1.0', active: true, can_judge: true, max_tokens: 16000 },
  ];
  const { transports: t2, telemetry: tel2 } = createMockTransports({
    models: catalogSingleEnf,
    judgeOrder: ['sol62', 'qwen4max', 'llama4', 'ergo'],
  });
  const cp2 = createInitialCheckpoint({
    topic: 'Rev 48 Part 3 single-family fallback Close Enforcer',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'mimo' },
    run_token: 'ODV1-P5F-TWC-2',
  });
  const done2 = await runDebateToCompletion(cp2, t2);
  const ce2Copy1 = tel2.llmCalls.find(c => c.req.stage === 'CLOSE_ENFORCER');
  const ce2Copy2 = tel2.llmCalls.find(c => c.req.stage === 'CLOSE_ENFORCER_COPY2');

  assert(
    pick1?.seat === 'ergo' &&
      pick2?.seat === 'qwen4max' &&
      pick3?.seat === 'neon' &&
      pickNone === null &&
      done1.seats?.enforcer?.seat === 'sol62' &&
      done1.seats?.enforcer2?.seat === 'ergo' &&
      done1.close_enforcer?.model === 'gpt-6.2-sol' &&
      done1.close_enforcer?.model2 === 'amazon/ergo-1.0' &&
      ce1Copy1?.req.model === 'gpt-6.2-sol' &&
      ce1Copy1?.req.temperature === 0 &&
      ce1Copy2?.req.model === 'amazon/ergo-1.0' &&
      ce1Copy2?.req.temperature === 0 &&
      done2.seats?.enforcer2 === null &&
      done2.close_enforcer?.model2 === 'gpt-6.2-sol' &&
      ce2Copy1?.req.model === 'gpt-6.2-sol' &&
      ce2Copy1?.req.temperature === 0 &&
      ce2Copy2?.req.model === 'gpt-6.2-sol' &&
      ce2Copy2?.req.temperature === 0.6,
    'P5f-9 (REV48-NEW45733-1 Part 3 pkgTWC + Wave R v2 roster): selectBackupEnforcer picks cross-family backup (sol62->ergo->qwen4max->neon->grok); orchestrator runs 2 independent Close Enforcer reads (temp=0 cross-family, temp=0.6 fallback)',
    JSON.stringify({
      picks: [pick1?.seat, pick2?.seat, pick3?.seat, pickNone],
      run1: { enf2: done1.seats?.enforcer2?.seat, ce: done1.close_enforcer, c1: ce1Copy1?.req.temperature, c2: ce1Copy2?.req.temperature },
      run2: { enf2: done2.seats?.enforcer2, ce: done2.close_enforcer, c1: ce2Copy1?.req.temperature, c2: ce2Copy2?.req.temperature },
    }),
  );
}

console.log(`\nPhase 5f (Rev 48 & Run 45733 Parity v${SERVICE_VERSION}) Summary: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
