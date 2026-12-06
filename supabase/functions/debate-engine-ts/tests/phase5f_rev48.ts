import fs from 'node:fs';
import path from 'node:path';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  ENF_STATUS,
  enfLive,
  filterCurePromptItems,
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
import { createMockTransports } from '../orchestrator/transports.ts';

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

// P5f-0: SERVICE_VERSION bumped to 0.8.5 with 20 supported handlers
assert(
  SERVICE_VERSION === '0.8.5' && SUPPORTED_HANDLERS.length === 20,
  'P5f-0: SERVICE_VERSION is 0.8.5 with 20 supported handlers',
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

console.log(`\nPhase 5f (Rev 48 & Run 45733 Parity v${SERVICE_VERSION}) Summary: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
