import fs from 'node:fs';
import path from 'node:path';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  checkKcRestatedResultRequirement,
  reconcileStaleKcUncured,
} from '../core/cure.ts';
import {
  REV42_CHALLENGER_PROMPT_RULES,
  REV49_ASK517_STANDING_RULE,
  REV49_ORACLE_HARDENING_DIRECTIVE,
  REV49_ORACLE_PROMPT_RULES,
} from '../core/prompt_rules.ts';
import { auditL2VerseBinding } from '../core/round_audit.ts';
import {
  evaluateSendBackTransportFailure,
  filterSameVerdictEAns,
  parseSendBackTransportFailureStamp,
  syncDefenderKeystoneCard,
} from '../core/sendback.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import { runPromptRules } from '../handlers/prompt_rules.ts';
import { createInitialCheckpoint, runDebateToCompletion } from '../orchestrator/runner.ts';
import { createLiveLlmTransport, createMockTransports } from '../orchestrator/transports.ts';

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
const res45763Raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45763_result.json'), 'utf8'));
const res45763 = Array.isArray(res45763Raw) ? res45763Raw[0] : res45763Raw;
const jud45763 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45763_judgments.json'), 'utf8')) as Array<
  Record<string, unknown>
>;
const enf45763 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45763_enforcer.json'), 'utf8')) as Array<
  Record<string, unknown>
>;
const res45733Raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45733_result.json'), 'utf8'));
const res45733 = Array.isArray(res45733Raw) ? res45733Raw[0] : res45733Raw;

console.log(`=== TRUTH Debate Engine TS -- Phase 5g Rev 49 & Run 45763 Parity (v${SERVICE_VERSION}) ===`);

// P5g-0: SERVICE_VERSION >= 0.8.7 with 20 supported handlers
assert(
  /^0\.(?:8\.[789]|9\.\d+|[1-9]\d+\.\d+)$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
  'P5g-0: SERVICE_VERSION is >= 0.8.7 with 20 supported handlers',
  `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
);

// P5g-1: REV49-1 (NEW-45763-1) K-C already-broken guard + post-send-back stale K-C reconciliation
{
  // Replay Run 45763 qwen4max row 70474: D4 vs C3 was ALREADY DEFENDER LINK BROKEN -> restated DEFENDER LINK BROKEN with 0 CORRECTED RESULT -> CURED
  const qwen70474 = checkKcRestatedResultRequirement(
    'D4 vs C3 (Matthew 1:20): DEFENDER LINK BROKEN -- names no man as its source.',
    'DEFENDER LINK BROKEN',
    0,
  );
  // V087-4 regression: dash-delimited already-broken collision line -> CURED
  const dashAlreadyBroken = checkKcRestatedResultRequirement(
    'D4 vs C3 -- DEFENDER LINK BROKEN -- names no man as its source.',
    'DEFENDER LINK BROKEN',
    0,
  );
  // Negative control 1: pair originally UNDERDETERMINED newly regraded DEFENDER LINK BROKEN without CORRECTED RESULT -> UNCURED
  const newlyBrokenNoRes = checkKcRestatedResultRequirement(
    'D4 vs C3 (Matthew 1:20): UNDERDETERMINED -- both fit.',
    'DEFENDER LINK BROKEN',
    0,
  );
  // Negative control 2: pair flipped from DEFENDER LINK BROKEN to CHALLENGER LINK BROKEN without CORRECTED RESULT -> UNCURED
  const flippedSideNoRes = checkKcRestatedResultRequirement(
    'D4 vs C3 (Matthew 1:20): DEFENDER LINK BROKEN -- old.',
    'CHALLENGER LINK BROKEN',
    0,
  );
  // Positive control: newly broken WITH 1 CORRECTED RESULT -> CURED
  const newlyBrokenWithRes = checkKcRestatedResultRequirement(
    'D4 vs C3 (Matthew 1:20): UNDERDETERMINED -- both fit.',
    'DEFENDER LINK BROKEN',
    1,
  );
  // Post-send-back reconciliation: qwen4max D4 vs C3 flipped to UNDERDETERMINED clears stale K-C uncured
  const recCleared = reconcileStaleKcUncured(
    [{ rule: 'K-C', pair: 'D4 vs C3' }],
    { 'D4 vs C3': 'UNDERDETERMINED' },
    false,
  );
  // Negative control: pair STILL DEFENDER LINK BROKEN and result NOT cured -> stays uncured
  const recKept = reconcileStaleKcUncured(
    [{ rule: 'K-C', pair: 'D4 vs C3' }],
    { 'D4 vs C3': 'DEFENDER LINK BROKEN' },
    false,
  );

  assert(
    qwen70474.cured === true &&
      qwen70474.needs_corrected_result === false &&
      dashAlreadyBroken.cured === true &&
      dashAlreadyBroken.needs_corrected_result === false &&
      newlyBrokenNoRes.cured === false &&
      newlyBrokenNoRes.needs_corrected_result === true &&
      flippedSideNoRes.cured === false &&
      newlyBrokenWithRes.cured === true &&
      recCleared.cleared.length === 1 &&
      recCleared.remaining.length === 0 &&
      recCleared.drv_uncured_delta === -1 &&
      recKept.remaining.length === 1 &&
      recKept.drv_uncured_delta === 0,
    'P5g-1 (REV49-1 NEW-45763-1): Run 45763 qwen4max row 70474 cures cleanly; newly broken or flipped-side without CORRECTED RESULT stays UNCURED; post-send-back reconciliation clears superseded K-C',
    JSON.stringify({ qwen70474, newlyBrokenNoRes, flippedSideNoRes, recCleared, recKept }),
  );
}

// P5g-2: REV49-2 (NEW-45763-2) HTTP 503 bounded retry + fail-closed send-back transport failure
{
  // Replay Run 45763 argon 49/49 HTTP 503 send-back trace -> fail-closed drv_uncured += 1 + audit stamp
  const argonItems = [
    { rule: 'E-COL' },
    { rule: 'E-PREM' },
    { rule: 'E-LAY' },
    { rule: 'E-VOID' },
    { rule: 'E-RES' },
  ];
  const failClosed = evaluateSendBackTransportFailure(
    '503 UNAVAILABLE: This model is currently experiencing high demand',
    argonItems,
  );
  const parsedStamp = parseSendBackTransportFailureStamp(failClosed.audit_stamp);
  // V087-3 regression: error string containing semicolons round-trips cleanly
  const semiFail = evaluateSendBackTransportFailure(
    'HTTP 503; UNAVAILABLE; upstream overloaded',
    argonItems,
  );
  const semiParsed = parseSendBackTransportFailureStamp(semiFail.audit_stamp);
  // Negative control: no error -> no fail-closed
  const noErr = evaluateSendBackTransportFailure(null, argonItems);
  // Negative control: error with only non-enforced / trial items -> no fail-closed
  const trialOnly = evaluateSendBackTransportFailure('503 UNAVAILABLE', [
    { rule: 'E-ANS' },
    { rule: 'E-LAY', trial: true },
  ]);

  // Live transport bounded retry: 2 transient 503s followed by 200 OK -> succeeds on attempt 3
  let callsRecover = 0;
  const transportRecover = createLiveLlmTransport({
    endpoints: { gemini: { url: 'https://example.invalid/gemini', apiKey: 'test-key' } },
    maxTries: 3,
    waitBetweenTriesMs: 0,
    fetchImpl: (async () => {
      callsRecover++;
      if (callsRecover < 3) {
        return new Response('overloaded', { status: 503 });
      }
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK_AFTER_RETRY' }] } }] }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch,
  });
  const recResp = await transportRecover.call({
    stage: 'ALT_SEND_BACK',
    seat: 'argon',
    fam: 'gemini',
    model: 'gemini-4-argon',
    messages: [{ role: 'user', content: 'test' }],
  });

  // Persistent 503 across all 3 tries -> throws after 3 attempts
  let callsFail = 0;
  let threw503 = false;
  const transportFail = createLiveLlmTransport({
    endpoints: { gemini: { url: 'https://example.invalid/gemini', apiKey: 'test-key' } },
    maxTries: 3,
    waitBetweenTriesMs: 0,
    fetchImpl: (async () => {
      callsFail++;
      return new Response('overloaded', { status: 503 });
    }) as typeof fetch,
  });
  try {
    await transportFail.call({
      stage: 'ALT_SEND_BACK',
      seat: 'argon',
      fam: 'gemini',
      model: 'gemini-4-argon',
      messages: [{ role: 'user', content: 'test' }],
    });
  } catch (e) {
    threw503 = /HTTP 503/.test(String(e));
  }

  assert(
    failClosed.fail_closed === true &&
      failClosed.drv_uncured_delta === 1 &&
      failClosed.enforced_count === 5 &&
      parsedStamp.matched === true &&
      parsedStamp.items_count === 5 &&
      semiFail.fail_closed === true &&
      semiParsed.matched === true &&
      semiParsed.items_count === 5 &&
      noErr.fail_closed === false &&
      trialOnly.fail_closed === false &&
      callsRecover === 3 &&
      recResp.text === 'OK_AFTER_RETRY' &&
      callsFail === 3 &&
      threw503 === true,
    'P5g-2 (REV49-2 NEW-45763-2): transient HTTP 503 retries 3x and recovers; persistent 503 throws after 3x and fail-closed guard increments drv_uncured with parseable AUDIT v41 stamp',
    JSON.stringify({ failClosed, parsedStamp, callsRecover, callsFail, threw503 }),
  );
}

// P5g-3: REV49-3 (NEW-45763-3) L2C bare ANSWER:/MEANS: & sibling [L2] binding on live Run 45763 & 45733 CR4
{
  const audit45763 = auditL2VerseBinding(String(res45763.defender_r4 || ''));
  const audit45733 = auditL2VerseBinding(String(res45733.defender_r4 || ''));
  // Negative control: genuinely unbound [L2] with zero verse ref anywhere in block
  const auditUnbound = auditL2VerseBinding('Some unrelated note.\n\n[L2] strongs G1080 without any verse.');
  // V087-2a regression: cross-block [L4] MUST NOT bleed into a new unheaded/verse-less ANSWER block
  const auditNoCrossBlockBleed = auditL2VerseBinding(
    'ANSWER: Matthew 1:18 -- D3 --\n[L1] Matthew 1:18 quote.\n\n[L4] Standing on Romans 1:3.\n\nANSWER: Unheaded Note Without Verse\n\n[L2] Strongs G4905 orphan without verse.',
  );
  // V087-2b regression: singular Psalm (e.g. Psalm 132:11) MUST bind cleanly
  const auditSingularPsalm = auditL2VerseBinding(
    'ANSWER: Psalm 132:11 -- D1 --\n\n[L2] Hebrew peri (H6529) fruit of thy body.',
  );

  assert(
    audit45763.total_l2_tags >= 100 &&
      audit45763.unbound_count === 0 &&
      audit45733.total_l2_tags >= 30 &&
      audit45733.unbound_count === 0 &&
      auditUnbound.unbound_count === 1 &&
      auditNoCrossBlockBleed.unbound_count === 1 &&
      auditSingularPsalm.bound_count === 1 &&
      auditSingularPsalm.unbound_count === 0,
    'P5g-3 (REV49-3 NEW-45763-3 & V087-2): live Run 45763 CR4 unbound [L2] tags reduced to 0 (0 regressions on Run 45733 CR4); cross-block [L4] bleed prevented; singular Psalm 132:11 binds cleanly',
    JSON.stringify({ audit45763, audit45733, auditUnbound, auditNoCrossBlockBleed, auditSingularPsalm }),
  );
}

// P5g-4: REV49-4 (BUG-45685-2) Same-verdict E-ANS suppression replayed on ALL Run 45763 E-ANS DISAGREE rows
{
  const eansDisagree = enf45763.filter(
    r => r.rule === 'E-ANS' && /^ENFORCER DISAGREE\b/i.test(String(r.cure_reason || '')),
  );
  // Also test direct matrix: MEETS vs MEETS, FAILS vs MISSES, MEETS vs MISSES, MISSES vs MEETS
  const mMeets = filterSameVerdictEAns('MEETS', 'MEETS');
  const mFails = filterSameVerdictEAns('FAILS', 'MISSES');
  const mReal1 = filterSameVerdictEAns('MEETS', 'MISSES');
  const mReal2 = filterSameVerdictEAns('MISSES', 'MEETS');

  // V087-1 fix: parse actual judgeGrade from r.response_line (0 unparsed) and assert exact 117/7 ground truth
  let unparsed = 0;
  let suppressedTotal = 0;
  let keptTotal = 0;
  let meetsToMeets = 0;
  let missesToMisses = 0;
  let missesToMeets = 0;
  let meetsToMisses = 0;
  for (const r of eansDisagree) {
    const reason = String(r.cure_reason || '');
    const resp = String(r.response_line || '').trim();
    const rightM = reason.match(/\(right:\s*(MEETS|MISSES|FAILS)\)/i);
    const judgeM = resp.match(/^(MEETS|MISSES|FAILS)\b/i);
    if (!rightM || !judgeM) {
      unparsed++;
      continue;
    }
    const right = rightM[1].toUpperCase();
    const judge = judgeM[1].toUpperCase();
    const res = filterSameVerdictEAns(judge, right);
    if (res.suppress) {
      suppressedTotal++;
      if (res.norm_judge === 'MEETS') meetsToMeets++;
      else missesToMisses++;
    } else {
      keptTotal++;
      if (res.norm_judge === 'MISSES' && res.norm_right === 'MEETS') missesToMeets++;
      else if (res.norm_judge === 'MEETS' && res.norm_right === 'MISSES') meetsToMisses++;
    }
  }

  assert(
    eansDisagree.length === 124 &&
      unparsed === 0 &&
      suppressedTotal === 117 &&
      keptTotal === 7 &&
      meetsToMeets === 116 &&
      missesToMisses === 1 &&
      missesToMeets === 4 &&
      meetsToMisses === 3 &&
      mMeets.suppress === true &&
      mMeets.status === 'ENFORCER HELD' &&
      mFails.suppress === true &&
      mFails.status === 'ENFORCER HELD' &&
      mReal1.suppress === false &&
      mReal1.status === 'ENFORCER DISAGREE' &&
      mReal2.suppress === false,
    'P5g-4 (REV49-4 BUG-45685-2 & V087-1): exact Run 45763 replay (124/124 parsed, 0 unparsed) suppresses 117 same-verdict E-ANS (116 MEETS->MEETS, 1 MISSES->MISSES) and preserves 7 genuine disagreements (4 MISSES->MEETS, 3 MEETS->MISSES)',
    JSON.stringify({ totalDisagree: eansDisagree.length, unparsed, suppressedTotal, keptTotal, meetsToMeets, missesToMisses, missesToMeets, meetsToMisses }),
  );
}

// P5g-5: REV49-5 Oracle-only prompt hardening (Rulings 382/383 isolation verified E2E)
{
  const oracleRules = runPromptRules({ operation: 'oracle_rules' }) as {
    scope: string;
    rules: Record<string, string>;
  };
  const { transports, telemetry } = createMockTransports();
  const cp = createInitialCheckpoint({
    topic: 'Rev 49 Oracle prompt hardening isolation',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'openai' },
    run_token: 'ODV1-P5G-HARDEN-1',
  });
  await runDebateToCompletion(cp, transports);
  const defCalls = telemetry.llmCalls.filter(c => /^ROUND_D[1-4]$/.test(c.req.stage));
  const chalCalls = telemetry.llmCalls.filter(c => /^ROUND_C[1-4]$/.test(c.req.stage));

  assert(
    REV49_ORACLE_HARDENING_DIRECTIVE.includes('Acts 11:12') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('Joseph, thou son of David') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('Hebrews 7:14') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('almah (H5959)') &&
      REV49_ORACLE_PROMPT_RULES.REV49_ORACLE_HARDENING === REV49_ORACLE_HARDENING_DIRECTIVE &&
      oracleRules.rules.REV49_ORACLE_HARDENING === REV49_ORACLE_HARDENING_DIRECTIVE &&
      !('REV49_ORACLE_HARDENING' in REV42_CHALLENGER_PROMPT_RULES) &&
      defCalls.every(c => c.req.messages[0].content.includes(REV49_ORACLE_HARDENING_DIRECTIVE)) &&
      chalCalls.every(c => !c.req.messages[0].content.includes('REV 49 ORACLE HARDENING')),
    'P5g-5 (REV49-5 Oracle hardening): injected on Oracle Defender rounds D1..D4 ONLY (G4905, Matt 1:20 S-H, Heb 7:14, Matt 1:23); Challenger completely untouched (Rulings 382/383)',
  );
}

// P5g-6: REV49-6 ASK 517 standing rule alignment + pkgRCD compound heading guard
{
  const qwenCompound = 'RULING -- D6 vs C6 and KEYSTONE D6 -- DEFENDER LINK BROKEN';
  const syncedChalBreak = syncDefenderKeystoneCard(qwenCompound, 'CHALLENGER LINK BROKEN');
  const syncedUndet = syncDefenderKeystoneCard(qwenCompound, 'UNDERDETERMINED');
  const stayedDefBreak = syncDefenderKeystoneCard(qwenCompound, 'DEFENDER LINK BROKEN');

  assert(
    !/cannot be SELF-SUPPORTED/i.test(REV49_ASK517_STANDING_RULE) &&
      /conceded-premise count c alone/i.test(REV49_ASK517_STANDING_RULE) &&
      syncedChalBreak.stale_defender_break === true &&
      syncedChalBreak.updated_line.includes('CHALLENGER LINK BROKEN') &&
      syncedUndet.stale_defender_break === true &&
      syncedUndet.updated_line.includes('UNDERDETERMINED') &&
      stayedDefBreak.stale_defender_break === false &&
      stayedDefBreak.updated_line === qwenCompound,
    'P5g-6 (REV49-6 ASK 517 + pkgRCD compound card): ASK 517 rule aligns standing strictly to c; compound D6/KEYSTONE card syncs cleanly when D6 vs C6 flips to CHALLENGER LINK BROKEN',
    JSON.stringify({ syncedChalBreak, syncedUndet, stayedDefBreak }),
  );
}

// P5g-7: Full Run 45763 4-judge shadow parity check (argon 1347, sol 1348, grok 1349, removed qwen4max)
{
  const checks = jud45763.map(j => {
    const p = runParseJudgment({ raw_payload: String(j.verdict_raw || '') }).summary;
    return {
      seat: j.judge_seat,
      ok:
        p.verdict_tag === j.verdict_tag &&
        p.defense_standing === j.defense_standing &&
        p.conceded_links === Number(j.conceded_links ?? 0) &&
        p.challenge_standing === j.challenge_standing &&
        p.challenger_conceded_links === Number(j.challenger_conceded_links ?? 0),
    };
  });
  const qwenRem = Array.isArray(res45763.drv_removed) ? res45763.drv_removed[0] : null;
  const qwenParsed = qwenRem ? runParseJudgment({ raw_payload: String(qwenRem.verdict_raw || '') }).summary : null;

  assert(
    checks.length === 3 &&
      checks.every(c => c.ok) &&
      qwenParsed !== null &&
      qwenParsed.verdict_tag === 'HELD' &&
      qwenParsed.defense_standing === 'SELF-SUPPORTED' &&
      qwenParsed.conceded_links === 0 &&
      qwenParsed.challenge_standing === 'PROP-DEPENDENT' &&
      qwenParsed.challenger_conceded_links === 1,
    'P5g-7 (Run 45763 4-judge shadow parity): 4/4 exact parity on argon 1347, sol 1348, grok 1349, and removed qwen4max (HELD / DEFENDER WINS)',
    JSON.stringify({ checks, qwenParsed }),
  );
}

console.log(`\nPhase 5g (Rev 49 & Run 45763 Parity v${SERVICE_VERSION}) Summary: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
