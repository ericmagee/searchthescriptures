/**
 * Phase 40 (`debate-engine-ts v0.44.0`, Wave AH):
 * Regression + verbatim Run 29 / Run 28 / Run 27 replay tests covering all Wave AH fixes:
 *   - `WAH-0`: `SERVICE_VERSION === '0.44.0'` & Plain Challenger `csys` byte lock (`9384 B / dccd71ee307d4073`) untouched.
 *   - `WAH-1`: SEV-1 Grok 4.7 (`1454`) minified-JSON `verdict_raw` wipe in `applyCureReplyEdits`
 *              (JSON `reasoning` unwrap + line-leading collision anchor + `>4000c` / `{"verdict_tag"` guard).
 *   - `WAH-2`: SEV-1 `qwen4max` (`84948..84959`) inline `[L1]`/`[L2]`/`[L3]` inside post-canonical `[L4]`
 *              parser chop in `parseFourLayerWhy` (while structural breaks `\n`, `|`, `-- FROM` still terminate).
 *   - `WAH-3`: SEV-2 Amazon Ergo 1.0 `8192` cap removed on `MID_DEBATE_GRANTS_R2`/`R3` (`>= 32768`, `04.0` clean)
 *              + `TRUNCATED/EMPTY` error + `[AUDIT: MID_DEBATE_GRANTS_* TRUNCATED/EMPTY]` review note.
 *   - `WAH-4`: SEV-2 Over-broad `L4_BAR_RESTATEMENT_RES` trailing-summary peel + appositive `[L2]` gloss K1
 *              (`opus 85029` PASSES) while `chatgpt 84746` (`WALL-15601` E4), `sol 84156`, `chatgpt 84167/84172`,
 *              Run 27 controls `83267/83346/83498-83500`, and short/1-layer/fabricated-quote probes ALL STAY HELD!
 *   - `WAH-5`: SEV-3 `B7` non-`[L2]` parenthesized `(G1..G30)` grant stripping (`0` leaks across Run 29 `DR4`/`CR4`
 *              while preserving lexical `Abba (G5)`/`abyssos (G12)`/`[L2]`/`G31+`/`H*`) + `E-SENDBACK-RETRY`,
 *              `E-GATE-RETRY`, and `E-LATE-GATE-RETRY` `enforcer_log` telemetry (`kind='send_back'`, `RECORD-ONLY`).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import {
  applyCureReplyEdits,
  checkL3VerseCap,
  checkSubstantiveL4Inference,
  L3_MAX_VERSES,
  L4_MAX_CHARS,
  scanPkgLayFourLayerProof,
  verifyL4RefBoundQuotesAgainstKjv,
} from '../core/panel_cure_audit.ts';
import { eLayGateCure2024 } from '../core/gate.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { acceptPostureForSeat } from '../orchestrator/stages_intake.ts';
import {
  stageMidDebateGrants,
  extractStrongsFromTexts,
  stripGrantLabelsForStrongs,
} from '../orchestrator/stages_rounds.ts';
import {
  isMechanicalValidatorRejection,
  stageRereadAndGate,
  stageLateGate,
} from '../orchestrator/stages_panel.ts';
import {
  buildGateUserPrompt,
  buildSendBackUserPrompt,
  CURE_RULE_GENERAL,
  ENFORCER_FOLLOWUP_RULES,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  PANEL_POSTURE_PROMPT,
  POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';
import { dedupeEnforcerLogRows } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, ModelSeatConfig } from '../orchestrator/types.ts';
import type { OrchestratorTransports } from '../orchestrator/transports.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '..', '..', '..', '..');

const fix27 = JSON.parse(
  fs.readFileSync(path.join(THIS_DIR, 'fixtures', 'wall15568_run27_replay_rows.json'), 'utf8'),
) as {
  run27_kjvMap: Record<string, string>;
  run27_rounds: Record<string, string>;
  rows: Array<{ id: number; seat: string; rule: string; item: string; response_line: string; flagged_line?: string }>;
};

const KJV_BASE = new Map<string, string>(Object.entries(fix27.run27_kjvMap || {}));
KJV_BASE.set(
  'Jeremiah 22:30',
  'Thus saith the LORD, Write ye this man childless, a man that shall not prosper in his days: for no man of his seed shall prosper, sitting upon the throne of David, and ruling any more in Judah.',
);
KJV_BASE.set(
  'Hebrews 10:5',
  'Wherefore when he cometh into the world, he saith, Sacrifice and offering thou wouldest not, but a body hast thou prepared me:',
);
const ROUNDS27_TEXT = Object.values(fix27.run27_rounds || {}).filter(Boolean).join('\n\n');

const RUN29_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts29');
const HAS_RUN29 =
  fs.existsSync(path.join(RUN29_DIR, 'enforcer_log.json')) &&
  fs.existsSync(path.join(RUN29_DIR, 'result.json')) &&
  fs.existsSync(path.join(RUN29_DIR, 'checkpoint_judges.json'));

const RUN28_LOG_PATH = path.join(REPO_ROOT, 'inputs', 'run_ts28', 'enforcer_log.json');
const RUN28_RES_PATH = path.join(REPO_ROOT, 'inputs', 'run_ts28', 'result.json');
const HAS_RUN28 = fs.existsSync(RUN28_LOG_PATH) && fs.existsSync(RUN28_RES_PATH);

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string, max_tokens = 16000): ModelSeatConfig {
  return { seat, fam, api_model, active: true, max_tokens };
}

// ============================================================================
// WAH-0: Version & Plain Challenger csys lock
// ============================================================================

test('WAH-0: SERVICE_VERSION is >= 0.44.0 and Plain Challenger csys lock (9384 B / dccd71ee307d4073) is untouched', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 44, `Expected SERVICE_VERSION >= 0.44.0, got ${SERVICE_VERSION}`);
  const init = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8: private guard text',
    conclusionsText: 'Sight 32: private conclusion',
    tensionsText: 'Tension 1: private tension',
  });
  assert.equal(init.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  const digestBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(init.csys));
  const sha16 = Array.from(new Uint8Array(digestBuf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
  assert.equal(sha16, EXPECTED_PLAIN_CSYS_SHA256_16);
});

// ============================================================================
// WAH-1: SEV-1 Grok 4.7 Minified-JSON `verdict_raw` Wipe Fix
// ============================================================================

test('WAH-1 (SEV-1 Grok 1454): applyCureReplyEdits unwraps minified JSON reasoning, targets collision lines (not P1/P6), guards >4000c/JSON lines, and replays Run 29 Grok 1454', () => {
  const reasoningBody = [
    'POINTS AT ISSUE',
    'P1: D1 vs C1 -- DEFENDER: "finding before coming together" -- CHALLENGER: "husband and wife" -- AT ISSUE: "timing"',
    'P6: D6 vs C2 -- DEFENDER: "no human begetter" -- CHALLENGER: "seed of David" -- AT ISSUE: "descent"',
    '',
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- old wording -- POINT: P1 -- GROUND: [L1] Matthew 1:18 "before they came together".',
    'D6 vs C2 (Acts 2:30): DEFENDER LINK BROKEN -- old break -- POINT: P6 -- GROUND: [L1] Acts 2:30 "of the fruit of his loins".',
    '',
    'KEYSTONE: D6 -- BROKEN -- old keystone.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED',
    'RESULT: CHALLENGER WINS -- old result.',
  ].join('\n');

  const minifiedJson =
    JSON.stringify({
      verdict_tag: 'BROKEN',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 1,
      challenger_conceded_links: 0,
      reasoning: reasoningBody,
    }) + '\n\n[AUDIT v61: WORD: CHALLENGER WINS]';
  assert.equal(minifiedJson.split('\n')[0].startsWith('{"verdict_tag":"BROKEN"'), true);

  const cureReply = [
    'CHANGE TO: D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- cured wording -- POINT: P1 -- GROUND: [L1] Matthew 1:18 "before they came together" | [L3] Matthew 1:25 "And knew her not till".',
    'CHANGE TO: D6 vs C2 (Acts 2:30): UNDERDETERMINED -- loins descent language fits generations -- POINT: P6 -- GROUND: [L1] Acts 2:30 "of the fruit of his loins" | [L3] Hebrews 7:5 "out of the loins of Abraham".',
  ].join('\n');

  const res = applyCureReplyEdits(minifiedJson, cureReply, [
    { rule: 'K-SU', link: 'SENTENCE D1 vs C1', line: 'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- old wording' },
    { rule: 'K-SU', link: 'SENTENCE D6 vs C2', line: 'D6 vs C2 (Acts 2:30): DEFENDER LINK BROKEN -- old break' },
  ]);

  assert.equal(res.applied_count, 2, 'Both D1 vs C1 and D6 vs C2 cure edits must land');
  assert.ok(/^P1: D1 vs C1 -- DEFENDER:/m.test(res.text), 'POINTS AT ISSUE P1 must NOT be overwritten');
  assert.ok(/^P6: D6 vs C2 -- DEFENDER:/m.test(res.text), 'POINTS AT ISSUE P6 must NOT be overwritten');
  assert.ok(/^D1 vs C1 \(Matthew 1:18\): UNDERDETERMINED -- cured wording/m.test(res.text), 'D1 vs C1 collision line updated');
  assert.ok(/^D6 vs C2 \(Acts 2:30\): UNDERDETERMINED -- loins descent/m.test(res.text), 'D6 vs C2 flipped from BROKEN to UNDERDETERMINED');
  assert.ok(!/^D6 vs C2 \(Acts 2:30\): DEFENDER LINK BROKEN/m.test(res.text), 'Old D6 vs C2 BROKEN line replaced');
  assert.ok(res.text.includes('[AUDIT v61: WORD: CHALLENGER WINS]'), 'Trailing AUDIT block preserved');

  // Defensive guard: malformed unparseable 1-line JSON >4000 chars MUST NOT be wiped by pairRx or headRx
  const malformedBlob = `{"verdict_tag":"BROKEN","reasoning":"${'x'.repeat(4500)} D1 vs C1 (Matthew 1:18): OLD RESULT: CHALLENGER WINS`;
  const guardRes = applyCureReplyEdits(
    malformedBlob,
    'CHANGE TO: D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- new\nCHANGE TO: RESULT: DEFENDER WINS -- new',
    [
      { rule: 'K-SU', link: 'SENTENCE D1 vs C1', line: 'D1 vs C1' },
      { rule: 'K-SU', link: 'RESULT', line: 'RESULT: CHALLENGER WINS' },
    ],
  );
  assert.equal(guardRes.applied_count, 0, 'Malformed >4000c JSON blob must abort single-line replacement');
  assert.equal(guardRes.text, malformedBlob, 'Malformed JSON blob must remain untouched');

  // No-op minified JSON preserves exact original input
  const noopRes = applyCureReplyEdits(minifiedJson, 'NO EDITS HERE', [{ rule: 'K-SU', link: 'D1 vs C1', line: 'D1 vs C1' }]);
  assert.equal(noopRes.applied_count, 0);
  assert.equal(noopRes.text, minifiedJson);

  // Verbatim Run 29 Grok 1454 replay when inputs/run_ts29/ is present
  if (HAS_RUN29) {
    const el29 = JSON.parse(fs.readFileSync(path.join(RUN29_DIR, 'enforcer_log.json'), 'utf8')) as Array<{
      id: number;
      flagged_line?: string;
    }>;
    const cj29 = JSON.parse(fs.readFileSync(path.join(RUN29_DIR, 'checkpoint_judges.json'), 'utf8')) as {
      checkpoint?: { alt1_judgments?: Array<{ seat: string; conversation_messages?: Array<{ content: string }> }> };
      alt1_judgments?: Array<{ seat: string; conversation_messages?: Array<{ content: string }> }>;
    };
    const cp29 = cj29.checkpoint || cj29;
    const grokAlt = (cp29.alt1_judgments || []).find(j => j.seat === 'grok');
    assert.ok(grokAlt?.conversation_messages?.[4]?.content, 'Run 29 grok msg[4] present');
    const origJson = grokAlt.conversation_messages[4].content;
    const replyText = grokAlt.conversation_messages[6].content;
    const r85004 = el29.find(x => x.id === 85004)!;
    const r85006 = el29.find(x => x.id === 85006)!;
    const grokEdit = applyCureReplyEdits(origJson, replyText, [
      { rule: 'K-SU', link: 'SENTENCE D1 vs C1', line: r85004.flagged_line },
      { rule: 'K-SU', link: 'SENTENCE D6 vs C2', line: r85006.flagged_line },
    ]);
    assert.equal(grokEdit.applied_count, 2, 'Run 29 Grok 1454 must apply both 85004 and 85006');
    assert.ok(grokEdit.text.length > 35000, `Run 29 Grok 1454 must NOT wipe judgment (got ${grokEdit.text.length}c)`);
    assert.ok(grokEdit.text.split('\n').length >= 140, 'Run 29 Grok 1454 preserves all ~146 lines');
    assert.ok(/^P1: D1 vs C1 -- DEFENDER:/m.test(grokEdit.text));
    assert.ok(/^P6: D6 vs C2 -- DEFENDER:/m.test(grokEdit.text));
    assert.ok(/^D6 vs C2 \(Acts 2:30\): UNDERDETERMINED/m.test(grokEdit.text));
    assert.ok(!/^D6 vs C2 \(Acts 2:30\): DEFENDER LINK BROKEN/m.test(grokEdit.text));
  }
});

// ============================================================================
// WAH-2: SEV-1 Inline [L1]/[L2]/[L3] Inside [L4] Parser Chop (`qwen4max`)
// ============================================================================

test('WAH-2 (SEV-1 qwen4max): parseFourLayerWhy preserves inline [L1]/[L2]/[L3] inside post-canonical [L4] while honoring structural breaks and keeping short [L4] rejected', () => {
  const inlineTagSample =
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L2] gennao (G1080), to procreate | ' +
    '[L3] Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." | ' +
    '[L3] Luke 1:35 "therefore also that holy thing which shall be born of thee shall be called the Son of God." -- ' +
    'DECIDES [L4]: the begetting verb gennethen in [L1] Matthew 1:20 gives what is in Mary the origin "of the Holy Ghost" and gives Joseph only the command to take her, while [L3] Matthew 1:16 gives the birth as "of whom was born Jesus" and [L3] Luke 1:35 names the mother -- FROM [L1] Matthew 1:20 with [L2] gennao (G1080) and [L3] Matthew 1:16, Luke 1:35';
  const parsed = parseFourLayerWhy(inlineTagSample);
  assert.ok(parsed.l4 && parsed.l4.split(/\s+/).length >= 40, `Expected full [L4] intact, got: ${parsed.l4}`);
  assert.ok(parsed.l4.includes('in [L1] Matthew 1:20 gives'), '[L4] keeps inline [L1] back-reference');
  assert.ok(parsed.l4.includes('while [L3] Matthew 1:16 gives'), '[L4] keeps inline [L3] back-reference');
  assert.ok(!parsed.l4.includes('FROM [L1]'), '[L4] still terminates cleanly at -- FROM structural break');

  // Structural newline break still terminates [L4]
  const nlBreakSample =
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L3] Matthew 1:16 "of whom was born Jesus" | ' +
    '[L4] First inference naming Matthew 1:20 and Matthew 1:16 clearly.\n[L1] Luke 1:35 "born of thee"';
  const parsedNl = parseFourLayerWhy(nlBreakSample);
  assert.ok(parsedNl.l4 && !parsedNl.l4.includes('Luke 1:35'), 'Newline before [L1] terminates [L4]');

  // Commitment 13 leading-[L4] order still parses cleanly
  const leadingL4 =
    'DECIDES [L4]: Matthew 1:20 names "of the Holy Ghost" while Matthew 1:16 shifts to passive "of whom was born Jesus". -- FROM: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Matthew 1:16 "of whom was born Jesus"';
  const parsedLead = parseFourLayerWhy(leadingL4);
  assert.ok(parsedLead.l1?.includes('Matthew 1:20'));
  assert.ok(parsedLead.l3.some(x => x.includes('Matthew 1:16')));
  assert.ok(parsedLead.l4?.includes('Matthew 1:20 names'));

  // Option A (#5/#24): unstated 6-word [L4] floor removed; concise non-empty [L4] passes, empty [L4] MUST STILL FAIL
  const conciseL4 =
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L3] Matthew 1:16 "of whom was born Jesus" | [L4] Divine conception excludes Joseph.';
  const conciseChk = checkEnforcerFourLayerSubstance(conciseL4, 'E-GATE', ROUNDS27_TEXT, KJV_BASE);
  assert.equal(conciseChk.ok, true, 'Option A (#5/#24): concise 4-word [L4] must PASS now that 6-word floor is removed');
  const emptyL4 =
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L3] Matthew 1:16 "of whom was born Jesus" | [L4]   ';
  const emptyChk = checkEnforcerFourLayerSubstance(emptyL4, 'E-GATE', ROUNDS27_TEXT, KJV_BASE);
  assert.equal(emptyChk.ok, false, 'Missing/empty [L4] must STILL FAIL');

  // Crisp <= 100-char [L4] with inline [L1] and [L3] tags MUST PASS end-to-end
  const crispInlineSample =
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L3] Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." -- ' +
    'DECIDES [L4]: [L1] Matthew 1:20 gives "of the Holy Ghost" and [L3] Matthew 1:16 names "of whom was born Jesus". -- FROM: [L1] Matthew 1:20 | [L3] Matthew 1:16';
  const crispParsed = parseFourLayerWhy(crispInlineSample);
  assert.ok(crispParsed.l4 && crispParsed.l4.length <= L4_MAX_CHARS, `Crisp inline [L4] <= 100c: len=${crispParsed.l4?.length}`);
  const crispChk = checkEnforcerFourLayerSubstance(crispInlineSample, 'E-GATE', ROUNDS27_TEXT, KJV_BASE);
  assert.equal(crispChk.ok, true, `Crisp <= 100c inline [L1]/[L3] in [L4] must PASS, got: ${crispChk.reason}`);

  // Verbatim Run 29 qwen4max 84954 (G1..G6): parser preserves full >100-word [L4] without chopping at word 0..5,
  // and now rejects >100-char paragraphs specifically on the new 100-char cap (never false "< 6 words")!
  if (HAS_RUN29) {
    const el29 = JSON.parse(fs.readFileSync(path.join(RUN29_DIR, 'enforcer_log.json'), 'utf8')) as Array<{
      id: number;
      full_reply?: string | null;
    }>;
    const res29 = JSON.parse(fs.readFileSync(path.join(RUN29_DIR, 'result.json'), 'utf8')) as Record<string, string>;
    const rounds29 = [
      res29.engine_r1, res29.challenger_r1, res29.engine_r2, res29.challenger_r2,
      res29.engine_r3, res29.challenger_r3, res29.defender_r4, res29.challenger_r4,
    ].filter(Boolean).join('\n\n');

    const q54 = el29.find(x => x.id === 84954)!;
    const gateLines = String(q54.full_reply || '').split('\n').filter(l => /^GATE:\s*G[1-6]\b/i.test(l.trim()));
    assert.equal(gateLines.length, 6, 'Run 29 qwen4max 84954 has all 6 Gate lines G1..G6');
    for (const ln of gateLines) {
      const parts = ln.split('||').map(s => s.trim());
      const chg = (parts[1] || '').replace(/^CHANGE TO:\s*/i, '').trim();
      const why = parts.slice(2).join(' || ');
      const p = parseFourLayerWhy([chg, why].join(' | '));
      assert.ok((p.l4 || '').split(/\s+/).length >= 100, `${parts[0]} must preserve full >100-word [L4] without chopping`);
      const chk = checkEnforcerFourLayerSubstance([chg, why].join(' | '), 'E-GATE', rounds29, KJV_BASE);
      assert.equal(chk.ok, false, `Run 29 qwen4max ${parts[0]} (>130 chars) must fail the 130-char [L4] cap`);
      assert.ok(chk.reason.includes('L4 field length MAX is 130 char.'), `Expected 130-char cap error (not <6 words), got: ${chk.reason}`);
      assert.equal(isMechanicalValidatorRejection(chk.reason, 'E-GATE'), true, '130-char cap error routes to single mechanical retry');
    }
  }
});

// ============================================================================
// WAH-3: SEV-2 Amazon Ergo 1.0 `MID_DEBATE_GRANTS_R2`/`R3` Cap & Audit Flag
// ============================================================================

test('WAH-3 (SEV-2 Ergo 131072 max_tokens): stageMidDebateGrants uses >= 131072 max_tokens (04.0 clean) and flags TRUNCATED/EMPTY with audit note', async () => {
  const baseCp = (ergoMaxTokens: number): DebateCheckpoint => ({
    schema_version: 'v1',
    run_token: 'ODV1-wah3-test',
    stage_cursor: 'MID_DEBATE_GRANTS_R2',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    },
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'minimax-m4'),
      challenger: makeSeat('spark', 'meta', 'muse-spark'),
      judges: [makeSeat('sol', 'openai', 'gpt-6.1-sol')],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', ergoMaxTokens),
      alternates: [],
    },
    rounds: {
      CR1: 'Defender R1',
      DR1: 'Challenger R1',
      CR2: 'Defender R2: I grant the finding dates the sight.',
      DR2: 'Challenger R2',
    },
    enforcer_state: { review_notes: [], l2_word_check: [], citation_block: [] },
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint);

  // 1. Seat with max_tokens=16000 -> raised to 32768 floor; seat with 65536 -> keeps 65536
  const seenMaxTokens: number[] = [];
  const okTransport = {
    llm: {
      call: async (req: { max_tokens?: number }) => {
        seenMaxTokens.push(Number(req.max_tokens || 0));
        return {
          text: 'SIDE: DEFENDER | ROUND: CR2 | QUOTE: "I grant the finding dates the sight." | STATUS: GRANTED',
          finish_reason: 'stop',
          prompt_tokens: 100,
          completion_tokens: 40,
          cost_usd: 0.001,
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const out16k = await stageMidDebateGrants(baseCp(16000), okTransport, 'R2');
  const out200k = await stageMidDebateGrants(baseCp(200000), okTransport, 'R3');
  assert.equal(seenMaxTokens[0], 131072, 'Ergo max_tokens floor must be full 131072 (not 8192)');
  assert.equal(seenMaxTokens[1], 200000, 'Ergo seat max_tokens > 131072 must be respected');
  assert.equal(out16k.mid_debate_grants?.after_r2?.skipped, false);
  assert.equal(out16k.mid_debate_grants?.after_r2?.error, null);
  assert.equal(out200k.stage_cursor, 'ROUND_D4');

  // 2. Truncated (`finish_reason: 'max_tokens'`) or empty response sets error, skipped=true, and audit note
  const truncTransport = {
    llm: {
      call: async () => ({
        text: '',
        finish_reason: 'max_tokens',
        normalized_finish_reason: 'max_tokens',
        prompt_tokens: 5000,
        completion_tokens: 8192,
        cost_usd: 0.02,
      }),
    },
  } as unknown as OrchestratorTransports;

  const outTrunc = await stageMidDebateGrants(baseCp(16000), truncTransport, 'R2');
  assert.equal(outTrunc.stage_cursor, 'ROUND_D3', 'Truncated MID_DEBATE_GRANTS_R2 still advances to ROUND_D3');
  assert.equal(outTrunc.mid_debate_grants?.after_r2?.skipped, true);
  assert.ok(outTrunc.mid_debate_grants?.after_r2?.error, 'Truncated/empty response must record non-null error');
  assert.ok(
    (outTrunc.enforcer_state?.review_notes || []).some(n =>
      n.includes('[AUDIT: MID_DEBATE_GRANTS_R2 TRUNCATED/EMPTY'),
    ),
    'Must emit [AUDIT: MID_DEBATE_GRANTS_R2 TRUNCATED/EMPTY] note into review_notes',
  );
  assert.equal(outTrunc.call_costs.length, 1, 'Call cost must still be recorded on truncated response');
});

// ============================================================================
// WAH-4: SEV-2 Over-Broad L4_BAR_RESTATEMENT_RES + Strict HOLD Controls
// ============================================================================

test('WAH-4 (#3270 100-char [L4] cap + DEF-WAH-1 all prompt surfaces + DEF-WAH-2 quote-shell fix + #3265 strict controls): <=100c passes, >100c fails & routes to retry, 88c quote-shell FAILS, and strict controls STAY HELD', async () => {
  // 0. Prompt verification (DEF-WAH-1 + L3 6-verse cap + Wave AI 130-char [L4] cap): ALL Judge, Posture, Cure, Send-Back,
  //    Gate, Enforcer, Follow-Up, Reread, Assume-Check, Press-Check, E-SYN, and Close Enforcer prompts
  //    carry BOTH 130 characters MAX ([L4]) and 6 verses MAX ([L3]).
  assert.equal(L4_MAX_CHARS, 130);
  assert.equal(L3_MAX_VERSES, 6);
  const judgePromptChecks: Array<[string, string]> = [
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['POSTURE_PART2', POSTURE_PART2],
    ['PANEL_POSTURE_PROMPT', PANEL_POSTURE_PROMPT],
    ['CURE_RULE_GENERAL', CURE_RULE_GENERAL],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
    ['SendBack', buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-RES', reason: 'x', four_layer_ok: true }])],
    ['Gate', buildGateUserPrompt([{ gid: 'G1', kind: 'K', src: 'S', why: 'W', four_layer_ok: true }], true)],
  ];
  for (const [label, txt] of judgePromptChecks) {
    assert.ok(txt.includes('L4 field length MAX is 240 char.'), `${label} must carry L4 field length MAX is 240 char.`);
    assert.ok(txt.includes('6 verses MAX'), `${label} must carry 6 verses MAX`);
  }
  const enforcerPromptChecks: Array<[string, string]> = [
    ['ENFORCER_FOLLOWUP_RULES', ENFORCER_FOLLOWUP_RULES],
    ['JUDGE_ENFORCER_USER_ROLE_REMINDER', JUDGE_ENFORCER_USER_ROLE_REMINDER],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
  ];
  for (const [label, txt] of enforcerPromptChecks) {
    assert.ok(txt.includes('L4 field length MAX is 130 char.'), `${label} must carry L4 field length MAX is 130 char.`);
    assert.ok(txt.includes('6 verses MAX'), `${label} must carry 6 verses MAX`);
  }
  assert.ok(
    JUDGE_ENFORCER_JAGR.endsWith(POSTURE_PART2),
    'JUDGE_ENFORCER_JAGR must stay 100% synced with POSTURE_PART2',
  );
  // RULE FOUR-LAYER PROOF body paragraph in JUDGE_ENFORCER_RULES must itself carry both caps
  const r4lIdx = JUDGE_ENFORCER_RULES.indexOf('RULE FOUR-LAYER PROOF');
  const replyIdx = JUDGE_ENFORCER_RULES.indexOf('Reply with one line per LINE id');
  assert.ok(r4lIdx >= 0 && replyIdx > r4lIdx);
  const r4lBody = JUDGE_ENFORCER_RULES.slice(r4lIdx, replyIdx);
  assert.ok(r4lBody.includes('L4 field length MAX is 130 char.'), 'JUDGE_ENFORCER_RULES RULE FOUR-LAYER PROOF body must carry L4 field length MAX is 130 char.');
  assert.ok(r4lBody.includes('6 verses MAX'), 'JUDGE_ENFORCER_RULES RULE FOUR-LAYER PROOF body must carry 6 verses MAX');

  // ASSUME_CHECK_PROMPT & TASK 2 PRESS-CHECK
  const assumeArr = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-wah-assume' },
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
  const assumePayload = assumeArr[0];
  assert.equal(assumePayload.acx_skip, false, `Assume/Press payload must build, got: ${JSON.stringify(assumePayload)}`);
  if (!assumePayload.acx_skip) {
    const userPrompt = String(assumePayload.body.messages[1]?.content || '');
    assert.ok(userPrompt.includes('TASK 2, PRESS-CHECK'), 'Must include TASK 2, PRESS-CHECK');
    const [task1Part, task2Part] = userPrompt.split('TASK 2, PRESS-CHECK');
    assert.ok(task1Part.includes('L4 field length MAX is 130 char.') && task1Part.includes('6 verses MAX'), 'ASSUME_CHECK_PROMPT must carry both caps');
    assert.ok(task2Part.includes('L4 field length MAX is 130 char.') && task2Part.includes('6 verses MAX'), 'TASK 2 PRESS-CHECK must carry both caps');
  }

  // E_SYN_RULES & CLOSE_ENFORCER_FOUR_LAYER_APPENDIX in orchestrator/stages_rounds.ts
  const roundsSrc = fs.readFileSync(path.join(THIS_DIR, '..', 'orchestrator', 'stages_rounds.ts'), 'utf8');
  const eSynBlock = roundsSrc.slice(roundsSrc.indexOf('const E_SYN_RULES'), roundsSrc.indexOf('const CLOSE_ENFORCER_FOUR_LAYER_APPENDIX'));
  const closeAppBlock = roundsSrc.slice(roundsSrc.indexOf('const CLOSE_ENFORCER_FOUR_LAYER_APPENDIX'), roundsSrc.indexOf('async function buildPrePanelKjvMap'));
  assert.ok(eSynBlock.includes('L4 field length MAX is 130 char.') && eSynBlock.includes('6 verses MAX'), 'E_SYN_RULES must carry both caps');
  assert.ok(closeAppBlock.includes('L4 field length MAX is 130 char.') && closeAppBlock.includes('6 verses MAX'), 'CLOSE_ENFORCER_FOUR_LAYER_APPENDIX must carry both caps');

  // Live ACCEPT_POSTURE sends PANEL_POSTURE_PROMPT carrying both caps (while locked intake_prompts.ts stays untouched)
  let capturedPostureSent = '';
  await acceptPostureForSeat(
    { run_token: 'ODV1-wah-posture' } as DebateCheckpoint,
    makeSeat('sol', 'openai', 'openai/gpt-6.2-sol'),
    {
      llm: {
        call: async (req: { messages: Array<{ content: string }> }) => {
          capturedPostureSent = String(req.messages[0]?.content || '');
          return { text: 'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.', prompt_tokens: 10, completion_tokens: 5, cost_usd: 0 };
        },
      },
    } as unknown as OrchestratorTransports,
  );
  assert.ok(
    capturedPostureSent.includes('L4 field length MAX is 240 char.') && capturedPostureSent.includes('6 verses MAX'),
    'Live acceptPostureForSeat prompt must carry both L4 field length MAX is 240 char. and 6 verses MAX',
  );

  // 1. Exact 130-char boundary check: <= 130 chars PASSES, 131 chars FAILS and routes into mechanical retry!
  const romLayers = parseFourLayerWhy(
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" | ' +
    '[L2] sperma (G4690) "something sown, i.e. seed; by implication, offspring" | ' +
    '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] placeholder',
  );
  const exact130 =
    'Romans 1:3 "seed of David" and Acts 2:30 "fruit of his loins" confirm Davidic descent across generations in the quoted text alone.';
  assert.equal(exact130.length, 130, `Fixture must be exactly 130 chars, got ${exact130.length}`);
  const r130 = checkSubstantiveL4Inference(exact130, 2, romLayers);
  assert.equal(r130.ok, true, `Exact 130-char [L4] must PASS, got: ${r130.reason}`);

  const over131 = `${exact130}!`;
  assert.equal(over131.length, 131);
  const r131 = checkSubstantiveL4Inference(over131, 2, romLayers);
  assert.equal(r131.ok, false, '131-char [L4] MUST FAIL');
  assert.ok(r131.reason.includes('[L4] is 131 chars. L4 field length MAX is 130 char.'), `Expected exact char count error, got: ${r131.reason}`);
  assert.equal(isMechanicalValidatorRejection(r131.reason), true, '130-char error MUST trigger mechanical retry');

  // 1b. Crisp <= 100-char 2-layer [L4] with trailing bar summary PASSES
  const crispTrailingBar =
    'Romans 1:3 "seed" and Acts 2:30 "loins" denote ancestral descent; neither link is excluded.';
  assert.ok(crispTrailingBar.length <= 100);
  const rCrispBar = checkSubstantiveL4Inference(crispTrailingBar, 2, romLayers);
  assert.equal(rCrispBar.ok, true, `Crisp <=100c 2-layer [L4] with trailing bar summary must PASS, got: ${rCrispBar.reason}`);

  // 2. Standalone checkSubstantiveL4Inference without layers MUST STILL HOLD on bar restatement
  const bareBar = checkSubstantiveL4Inference(
    'Because Romans 1:3 holds on either reading, neither link is excluded by the verse.',
    2,
  );
  assert.equal(bareBar.ok, false, 'Bare bar restatement without layers must STILL HOLD');

  // 3. Short prefix (< 4 substantive non-meta words) + trailing bar restatement MUST STILL HOLD
  const shortPrefixBar = checkSubstantiveL4Inference(
    'Romans 1:3 and Acts 2:30 hold here. Neither link is excluded.',
    2,
    romLayers,
  );
  assert.equal(shortPrefixBar.ok, false, 'Short/bare-ref prefix before trailing bar clause must STILL HOLD');

  // 3b. DEF-WAH-2 adversarial bypass regression: 88c zero-inference quote shell + trailing bar clause MUST FAIL strictly!
  const quoteShellBypass =
    'Romans 1:3 "seed of David" and Acts 2:30 "fruit of his loins". Neither link is excluded.';
  assert.equal(quoteShellBypass.length, 88);
  const rQuoteShell = checkSubstantiveL4Inference(quoteShellBypass, 2, romLayers);
  assert.equal(
    rQuoteShell.ok,
    false,
    `DEF-WAH-2: 88c zero-inference quote shell + trailing bar clause MUST FAIL strictly, got ok=true`,
  );

  // 4. Single-layer stack (ONLY [L1]; no [L2]/[L3]) + trailing bar restatement MUST STILL HOLD
  const singleLayerFixture = parseFourLayerWhy(
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" | [L4] placeholder',
  );
  const singleLayerBar = checkSubstantiveL4Inference(
    'Romans 1:3 names David as forefather in fleshly seed; neither link is excluded.',
    2,
    singleLayerFixture,
  );
  assert.equal(singleLayerBar.ok, false, 'Single-layer stack (< 2 lower layers) must STILL HOLD');

  // 4. Appositive [L2] gloss K1 exemption MUST NEVER exempt fabricated KJV quotes
  const k1FabWithL2 = verifyL4RefBoundQuotesAgainstKjv(
    'Matthew 1:20 "he was born in Egypt" settles the matter.',
    KJV_BASE,
    ['sperma (G4690) "something sown, i.e. seed; by implication, offspring"'],
  );
  assert.equal(k1FabWithL2.ok, false, 'Fabricated KJV quote must STILL FAIL K1 even when l2Segs is supplied');

  const k1AppositiveL2 = verifyL4RefBoundQuotesAgainstKjv(
    'So the sperma, "offspring," of Romans 1:3 names David as forefather.',
    KJV_BASE,
    ['sperma (G4690) "something sown, i.e. seed; by implication, offspring"'],
  );
  assert.equal(k1AppositiveL2.ok, true, 'Appositive [L2] headword + verbatim gloss must NOT false-fire K1');

  // 5. Run 27 real HOLD controls (83267, 83346, 83498, 83499, 83500) MUST ALL STILL HOLD
  for (const holdId of [83267, 83346, 83498, 83499, 83500]) {
    const r27 = fix27.rows.find(x => x.id === holdId);
    assert.ok(r27, `Missing Run 27 control ${holdId}`);
    const chk = checkEnforcerFourLayerSubstance(r27.response_line, r27.rule, ROUNDS27_TEXT, KJV_BASE, {
      flaggedLine: r27.flagged_line,
    });
    assert.equal(chk.ok, false, `Run 27 control ${holdId} must STILL HOLD`);
  }

  // 6. Verbatim Run 28 HOLD controls (sol 84156, chatgpt 84167/84168/84172/84173) MUST ALL STILL HOLD
  if (HAS_RUN28) {
    const rows28 = JSON.parse(fs.readFileSync(RUN28_LOG_PATH, 'utf8')) as Array<{
      id: number;
      seat: string;
      full_reply: string | null;
    }>;
    const res28 = JSON.parse(fs.readFileSync(RUN28_RES_PATH, 'utf8')) as Record<string, string>;
    const rounds28 = [
      res28.engine_r1, res28.challenger_r1, res28.engine_r2, res28.challenger_r2,
      res28.engine_r3, res28.challenger_r3, res28.defender_r4, res28.challenger_r4,
    ].filter(Boolean).join('\n\n');
    const findLine28 = (seat: string, prefix: string): string => {
      const parent = rows28.find(x => x.seat === seat && x.full_reply && x.full_reply.includes(prefix));
      if (!parent?.full_reply) return '';
      let txt = parent.full_reply;
      try {
        const j = JSON.parse(txt);
        if (typeof j.reasoning === 'string') txt = j.reasoning;
      } catch {
        // plain text
      }
      return (txt.split(/\r?\n/).find(l => l.trim().startsWith(prefix)) || '').trim();
    };
    for (const [id, seat, prefix] of [
      [84156, 'sol', 'SENDBACK: S1'],
      [84167, 'chatgpt', 'SENDBACK: S2'],
      [84168, 'chatgpt', 'SENDBACK: S3'],
      [84172, 'chatgpt', 'GATE: G1'],
      [84173, 'chatgpt', 'GATE: G2'],
    ] as const) {
      const ln = findLine28(seat, prefix);
      assert.ok(ln, `Missing Run 28 row ${id}`);
      const parts = ln.split('||').map(s => s.trim());
      const chg = (parts[1] || '').replace(/^CHANGE TO:\s*/i, '').trim();
      const why = parts.slice(2).join(' || ');
      const chk = checkEnforcerFourLayerSubstance([chg, why].join(' | '), 'E-4L', rounds28, KJV_BASE);
      assert.equal(chk.ok, false, `Run 28 HOLD control ${id} (${seat} ${prefix}) must STAY HELD`);
    }
  }

  // 7. Verbatim Run 29 opus 85029 (1182-char paragraph) now rejected on 100-char cap (routes to mechanical retry!)
  //    & chatgpt 84746 STAYS HELD (per #3265 / WALL-15601 E4)
  if (HAS_RUN29) {
    const el29 = JSON.parse(fs.readFileSync(path.join(RUN29_DIR, 'enforcer_log.json'), 'utf8')) as Array<{
      id: number;
      response_line?: string | null;
      full_reply?: string | null;
    }>;
    const res29 = JSON.parse(fs.readFileSync(path.join(RUN29_DIR, 'result.json'), 'utf8')) as Record<string, string>;
    const rounds29 = [
      res29.engine_r1, res29.challenger_r1, res29.engine_r2, res29.challenger_r2,
      res29.engine_r3, res29.challenger_r3, res29.defender_r4, res29.challenger_r4,
    ].filter(Boolean).join('\n\n');

    const op29 = el29.find(x => x.id === 85029)!;
    const opChk = checkEnforcerFourLayerSubstance(op29.response_line || '', 'K-SU', rounds29, KJV_BASE);
    assert.equal(opChk.ok, false, 'Run 29 opus 85029 180-word paragraph exceeds 130-char [L4] cap');
    assert.ok(opChk.reason.includes('L4 field length MAX is 130 char.'), `Expected 130-char cap error, got: ${opChk.reason}`);

    const cgBatch = el29.find(x => x.id === 84728)!;
    const cgWhichHolds = String(cgBatch.full_reply || '').split('\n').find(l => l.includes('WHICH HOLDS:')) || '';
    const cgChk = checkEnforcerFourLayerSubstance(cgWhichHolds, 'K-SU', rounds29, KJV_BASE);
    assert.equal(cgChk.ok, false, 'Run 29 chatgpt 84746 must STAY HELD per #3265 / WALL-15601 E4');
  }
});

// ============================================================================
// WAH-5: SEV-3 B7 Parenthesized (G1..G30) Stripping & Retry enforcer_log Telemetry
// ============================================================================

test('WAH-5 (SEV-3 B7 + Retry Telemetry): Run 29 DR4/CR4 yield 0 G1..G30 grant leaks while preserving lexical Strongs, and retry stages emit queryable enforcer_log rows', async () => {
  const dr4Leaks = [
    '- The defender grants that the house of David follows Joseph (G13), that "born of a woman" is said of men who had fathers (G1), and that the passive and the feminine alone do not state who did not beget (G21).',
    '- The word beside "neither had any man known her" is *bethulah* (G24), and the range of *almah* includes "maid" (G25, G26).',
    '[L4] I grant naming does not make him the begetter (G15).',
    '[L4] The defender grants the pattern three times (G2, G6, G18: "I grant the pattern"). The defender withdrew the place (G3).',
    '[L4] The defender grants that Mary says "thy father" of Joseph (G28) and that "both titles can stand in one verse" (G29, 1 Chronicles 28:6). Luke 3:23 no longer rests on its gloss.',
  ].join('\n');
  assert.deepEqual(extractStrongsFromTexts([dr4Leaks]), [], 'All 9 grant-ID leak patterns must strip to []');

  // Positive lexical controls MUST survive untouched
  const realLex = [
    '[L2] Romans 8:15 "Abba" is Abba (G5) and Matthew 1:20 is gennao (G1080) with bethulah (H1330).',
    'The defender granted that Abba (G5) and agathos (G18) stand in the Greek.',
    'The defender granted this (G12), yet abyssos (G12) is a separate Greek word.',
  ].join('\n');
  const extractedLex = extractStrongsFromTexts([realLex]);
  for (const tag of ['G5', 'G18', 'G12', 'G1080', 'H1330']) {
    assert.ok(extractedLex.includes(tag), `Real Strong's tag ${tag} must survive`);
  }
  const mixedStripped = stripGrantLabelsForStrongs('The defender granted this (G12), yet abyssos (G12) is a separate Greek word.');
  assert.ok(!/granted this\s*\(\s*G12\s*\)/i.test(mixedStripped));
  assert.ok(/abyssos\s*\(\s*G12\s*\)/i.test(mixedStripped));

  // Verbatim Run 29 DR4 & CR4 replay
  if (HAS_RUN29) {
    const dr4Path = path.join(RUN29_DIR, 'defender_r4.txt');
    const cr4Path = path.join(RUN29_DIR, 'challenger_r4.txt');
    if (fs.existsSync(dr4Path) && fs.existsSync(cr4Path)) {
      const r29Dr4G = extractStrongsFromTexts([fs.readFileSync(dr4Path, 'utf8')]).filter(x =>
        /^G([1-9]|[12]\d|30)$/.test(x),
      );
      const r29Cr4G = extractStrongsFromTexts([fs.readFileSync(cr4Path, 'utf8')]).filter(x =>
        /^G([1-9]|[12]\d|30)$/.test(x),
      );
      assert.deepEqual(r29Dr4G, [], `Run 29 defender_r4.txt must yield 0 G1..G30 leaks, got ${JSON.stringify(r29Dr4G)}`);
      assert.deepEqual(r29Cr4G, [], `Run 29 challenger_r4.txt must yield 0 G1..G30 leaks, got ${JSON.stringify(r29Cr4G)}`);
    }
  }

  // Targeted Retry Telemetry: verify E-SENDBACK-RETRY, E-GATE-RETRY, and E-LATE-GATE-RETRY emit valid RECORD-ONLY rows
  const baseJudgment = [
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- old -- POINT: P1 -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    'KEYSTONE: D1 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'WHICH HOLDS: DEFENDER',
    'RESULT: DEFENDER WINS',
    'CLAUSE: HELD-1 -- n=1 w=0 k=0',
  ].join('\n');

  const outcome: JudgeSeatOutcome = {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen4-max',
    raw_text: baseJudgment,
    framework_verdict: 'HELD',
    engine_result_word: 'DEFENDER WINS',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_uncured: 0,
    removed: false,
    conversation_messages: [{ role: 'user', content: 'judge' }, { role: 'assistant', content: baseJudgment }],
  };

  const valid4L =
    '[L1] Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost." | ' +
    '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
    '[L4] Matthew 1:18 "found with child" and Matthew 1:20 "of the Holy Ghost" name divine origin.';

  const calledStages: string[] = [];
  const retryTransport = {
    llm: {
      call: async (req: { stage: string }) => {
        calledStages.push(req.stage);
        if (req.stage.endsWith('_SENDBACK_FORMAT_RETRY')) {
          return {
            text: `SENDBACK: S1 || CHANGE TO: RESULT: DEFENDER WINS -- ${valid4L}`,
            prompt_tokens: 50,
            completion_tokens: 40,
            cost_usd: 0.001,
          };
        }
        if (req.stage.endsWith('_GATE')) {
          return {
            text: 'GATE: G1 || CHANGE TO: RESULT: DEFENDER WINS -- [L1] Matthew 1:18 "before they came together" | [L4] short.',
            prompt_tokens: 50,
            completion_tokens: 20,
            cost_usd: 0.001,
          };
        }
        if (req.stage.endsWith('_GATE_FORMAT_RETRY') || req.stage.endsWith('_LATE_GATE_FORMAT_RETRY')) {
          return {
            text: `GATE: G1 || CHANGE TO: RESULT: DEFENDER WINS -- ${valid4L}`,
            prompt_tokens: 50,
            completion_tokens: 40,
            cost_usd: 0.001,
          };
        }
        return { text: 'OK', prompt_tokens: 10, completion_tokens: 10, cost_usd: 0.0001 };
      },
    },
    db: {
      readVersesByRefs: async () => [
        {
          book: 'Matthew',
          chapter: 1,
          verse: 18,
          text: KJV_BASE.get('Matthew 1:18') || '',
        },
        {
          book: 'Matthew',
          chapter: 1,
          verse: 20,
          text: KJV_BASE.get('Matthew 1:20') || '',
        },
      ],
    },
  } as unknown as OrchestratorTransports;

  // Test SENDBACK_FORMAT_RETRY telemetry row via stageRereadAndGate
  const sbCp = {
    schema_version: 'v1',
    run_token: 'ODV1-wah5-sb',
    stage_cursor: 'REREAD_AND_GATE',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    request: { topic: 'Did Christ have a biological father?' },
    flags: { assume_enforce: false, e_lay: false, b7_enforce: false },
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'minimax-m4'),
      challenger: makeSeat('spark', 'meta', 'muse-spark'),
      judges: [makeSeat('qwen4max', 'qwen', 'qwen4-max')],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
      alternates: [],
    },
    rounds: {
      CR1: 'Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."',
      DR1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    },
    panel_judgments: [outcome],
    pending_sendback_results: [
      {
        seat: 'qwen4max',
        sb_items: [
          {
            sid: 'S1',
            rule: 'E-RES',
            link: 'RESULT',
            line: 'RESULT: DEFENDER WINS',
            why: 'needs four-layer grounding',
            live: true,
            four_layer_ok: true,
          },
        ],
        sb_reply: 'SENDBACK: S1 || CHANGE TO: RESULT: DEFENDER WINS -- [L1] Matthew 1:18 "before they came together" | [L4] short.',
        sb_messages: [{ role: 'user', content: 'sendback prompt' }],
        tail: '',
        bns_facts: [],
        extra_gate_items: [],
      },
    ],
    enforcer_state: { review_notes: [], l2_word_check: [], citation_block: [] },
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint;

  const afterSb = await stageRereadAndGate(sbCp, retryTransport);
  assert.ok(calledStages.some(s => s.endsWith('_SENDBACK_FORMAT_RETRY')), 'SENDBACK_FORMAT_RETRY must fire');
  const sbRetryRow = afterSb.enforcer_log.find(r => r.rule === 'E-SENDBACK-RETRY');
  assert.ok(sbRetryRow, 'E-SENDBACK-RETRY row must be emitted to enforcer_log');
  assert.equal(sbRetryRow.kind, 'send_back');
  assert.equal(sbRetryRow.cure_status, 'RECORD-ONLY');
  assert.equal(sbRetryRow.item, 'S1');
  assert.ok(sbRetryRow.cure_reason?.includes('recovered=1'), `Expected recovered=1, got: ${sbRetryRow.cure_reason}`);
  assert.ok(sbRetryRow.prompt_sent && sbRetryRow.full_reply, 'Retry row persists prompt_sent and full_reply');

  // Test GATE_FORMAT_RETRY telemetry row via stageRereadAndGate (when SB retry still fails -> Gate -> Gate Retry!)
  const gateRetryTransport = {
    ...retryTransport,
    llm: {
      call: async (req: { stage: string }) => {
        calledStages.push(req.stage);
        if (req.stage.endsWith('_SENDBACK_FORMAT_RETRY')) {
          return {
            text: 'SENDBACK: S1 || CHANGE TO: RESULT: DEFENDER WINS -- [L1] Matthew 1:18 "before they came together" | [L4] still short.',
            prompt_tokens: 50,
            completion_tokens: 20,
            cost_usd: 0.001,
          };
        }
        if (req.stage.endsWith('_GATE_GROUND')) {
          return {
            text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- ${valid4L}`,
            prompt_tokens: 50,
            completion_tokens: 40,
            cost_usd: 0.001,
          };
        }
        if (req.stage.includes('_OVERSIGHT')) {
          return {
            text: `OVERSIGHT: O1.1 -- APPROVE -- ${valid4L}`,
            prompt_tokens: 50,
            completion_tokens: 40,
            cost_usd: 0.001,
          };
        }
        if (req.stage.endsWith('_GATE')) {
          return {
            text: 'GATE: G1 || CHANGE TO: RESULT: DEFENDER WINS -- [L1] Matthew 1:18 "before they came together" | [L4] gate short.',
            prompt_tokens: 50,
            completion_tokens: 20,
            cost_usd: 0.001,
          };
        }
        if (req.stage.endsWith('_GATE_FORMAT_RETRY')) {
          return {
            text: `GATE: G1 || CHANGE TO: RESULT: DEFENDER WINS -- ${valid4L}`,
            prompt_tokens: 50,
            completion_tokens: 40,
            cost_usd: 0.001,
          };
        }
        return { text: 'OK', prompt_tokens: 10, completion_tokens: 10, cost_usd: 0.0001 };
      },
    },
  } as unknown as OrchestratorTransports;
  const afterGateRetry = await stageRereadAndGate(sbCp, gateRetryTransport);
  const gateRetryRow = afterGateRetry.enforcer_log.find(r => r.rule === 'E-GATE-RETRY');
  assert.ok(gateRetryRow, 'E-GATE-RETRY row must be emitted to enforcer_log');
  assert.equal(gateRetryRow.kind, 'send_back');
  assert.equal(gateRetryRow.cure_status, 'RECORD-ONLY');
  assert.equal(gateRetryRow.item, 'G1');
  assert.ok(gateRetryRow.cure_reason?.includes('recovered=1'), `Expected Gate recovered=1, got: ${gateRetryRow.cure_reason}`);

  // Test LATE_GATE_FORMAT_RETRY telemetry row via stageLateGate
  const lgCp = {
    ...sbCp,
    run_token: 'ODV1-wah5-lg',
    stage_cursor: 'LATE_GATE',
    pending_sendback_results: null,
    pending_late_gate: [
      {
        seat: 'qwen4max',
        role: 'panel',
        stage_prefix: 'PANEL',
        late_items: [
          {
            gid: 'G1',
            kind: 'NOT APPLIED',
            src: 'E-APPLY S1',
            why: 'RESULT line needs four-layer proof',
            lines: ['RESULT: DEFENDER WINS'],
            four_layer_ok: true,
          },
        ],
        tail: '',
      },
    ],
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint;

  const afterLg = await stageLateGate(lgCp, retryTransport);
  assert.ok(calledStages.some(s => s.endsWith('_LATE_GATE_FORMAT_RETRY')), 'LATE_GATE_FORMAT_RETRY must fire');
  const lgRetryRow = afterLg.enforcer_log.find(r => r.rule === 'E-LATE-GATE-RETRY');
  assert.ok(lgRetryRow, 'E-LATE-GATE-RETRY row must be emitted to enforcer_log');
  assert.equal(lgRetryRow.kind, 'send_back');
  assert.equal(lgRetryRow.cure_status, 'RECORD-ONLY');
  assert.equal(lgRetryRow.item, 'G1');
  assert.ok(lgRetryRow.cure_reason?.includes('recovered=1'), `Expected recovered=1, got: ${lgRetryRow.cure_reason}`);

  // Confirm Postgres CHECK constraint normalization preserves all three retry rows cleanly
  const deduped = dedupeEnforcerLogRows([sbRetryRow, gateRetryRow, lgRetryRow]);
  assert.equal(deduped.length, 3);
  for (const row of deduped) {
    assert.equal(row.kind, 'send_back');
    assert.equal(row.cure_status, 'RECORD-ONLY');
  }
});

// ============================================================================
// WAH-6: Operator 2026-12-13 19:48 CST Directive -- Full KJV Quotes in [L3] + 6-Verse Cap
// ============================================================================

test('WAH-6 (Operator 2026-12-13 19:48 CST [L3] 6-verse cap): <=6 verses PASS, >=7 verses FAIL across Enforcer/Gate/Judge validators & route into mechanical retry', () => {
  assert.equal(L3_MAX_VERSES, 6);

  const l3SixVerses =
    'Romans 1:3 "made of the seed of David according to the flesh;"; ' +
    'Acts 2:30 "of the fruit of his loins, according to the flesh"; ' +
    'Luke 1:35 "The Holy Ghost shall come upon thee"; ' +
    'Luke 1:32 "give unto him the throne of his father David:"; ' +
    'Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"; ' +
    'Galatians 4:4 "God sent forth his Son, made of a woman"';
  const l3SevenVerses =
    `${l3SixVerses}; Hebrews 7:14 "our Lord sprang out of Juda"`;

  // 1. Direct checkL3VerseCap boundary tests (6 PASS, 7 FAIL, range expansion, duplicate dedupe, L1 exclusion)
  const cap6 = checkL3VerseCap(l3SixVerses, ['Matthew 1:18']);
  assert.equal(cap6.ok, true, `6 distinct [L3] verses must PASS, got: ${cap6.reason}`);
  assert.equal(cap6.count, 6);

  const cap7 = checkL3VerseCap(l3SevenVerses, ['Matthew 1:18']);
  assert.equal(cap7.ok, false, '7 distinct [L3] verses MUST FAIL');
  assert.equal(cap7.count, 7);
  assert.equal(
    cap7.reason,
    '[L3] has 7 verses. [L3] MAX 6 verses.',
  );
  assert.equal(
    isMechanicalValidatorRejection(cap7.reason),
    true,
    '6-verse [L3] cap error MUST route into targeted mechanical retry',
  );

  // Duplicate citation of same verse counts once (still 6 -> PASS); L1 repeated in [L3] excluded -> PASS
  const capDup = checkL3VerseCap(
    `${l3SixVerses}; Romans 1:3 "seed of David"; Matthew 1:18 "before they came together"`,
    ['Matthew 1:18'],
  );
  assert.equal(capDup.ok, true, `Duplicate verse & L1 ref must not inflate count past 6, got count=${capDup.count}`);
  assert.equal(capDup.count, 6);

  // Range expansion (`Matthew 1:18-24` = 7 verses; whole-chapter `Matthew 1:1-25` = 25 verses) MUST FAIL
  const capRange = checkL3VerseCap('Matthew 1:18-24 "before they came together"');
  assert.equal(capRange.ok, false, '7-verse range Matthew 1:18-24 MUST FAIL');
  assert.equal(capRange.count, 7);

  // DEF-WAH2-1 regression 1: >20-verse whole-chapter range must NEVER collapse to 1 verse
  const capWholeChapter = checkL3VerseCap('Matthew 1:1-25 "The book of the generation of Jesus Christ"');
  assert.equal(capWholeChapter.ok, false, 'DEF-WAH2-1: Matthew 1:1-25 (25 verses) MUST FAIL');
  assert.equal(capWholeChapter.count, 25);

  // DEF-WAH2-1 regression 2: same-book Ch:V comma-chain (and numbered-book boundary) counted accurately
  const capChVChain = checkL3VerseCap('Matthew 1:18, 1:20, 1:24, 1:25, 2:1, 2:2, 2:3 "quote"');
  assert.equal(capChVChain.ok, false, 'DEF-WAH2-1: 7-verse same-book Ch:V comma-chain MUST FAIL');
  assert.equal(capChVChain.count, 7);

  const capCrossChPair = checkL3VerseCap('Matthew 1:18, 2:1 "quote"');
  assert.equal(capCrossChPair.ok, true);
  assert.equal(capCrossChPair.count, 2);

  const capListRange = checkL3VerseCap('Luke 1:31, 34-35 "quote"');
  assert.equal(capListRange.ok, true);
  assert.equal(capListRange.count, 3);

  const capNumBookComma = checkL3VerseCap('Romans 1:3, 2 Samuel 7:12 "quote"');
  assert.equal(capNumBookComma.ok, true);
  assert.equal(capNumBookComma.count, 2);

  // 2. End-to-end Enforcer (`checkEnforcerFourLayerSubstance`), Gate (`eLayGateCure2024`), and Judge (`scanPkgLayFourLayerProof`)
  const kjv7 = new Map<string, string>(KJV_BASE);
  kjv7.set('Luke 1:32', 'He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:');
  kjv7.set('Isaiah 7:14', 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.');
  kjv7.set('Galatians 4:4', 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,');
  kjv7.set('Hebrews 7:14', 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.');
  const rounds7 = [
    '[CR1]',
    'Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."',
    'Luke 1:35 "The Holy Ghost shall come upon thee"',
    'Luke 1:32 "give unto him the throne of his father David:"',
    'Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"',
    'Galatians 4:4 "God sent forth his Son, made of a woman"',
    'Hebrews 7:14 "our Lord sprang out of Juda"',
    '[DR1]',
    'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    'Acts 2:30 "of the fruit of his loins, according to the flesh"',
  ].join('\n');

  const line6 =
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    `[L3] ${l3SixVerses} | ` +
    '[L4] Matthew 1:18 "of the Holy Ghost" and Romans 1:3 "seed of David" affirm both witnesses.';
  const line7 =
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    `[L3] ${l3SevenVerses} | ` +
    '[L4] Matthew 1:18 "of the Holy Ghost" and Romans 1:3 "seed of David" affirm both witnesses.';

  const enf6 = checkEnforcerFourLayerSubstance(line6, 'E-COL', rounds7, kjv7);
  assert.equal(enf6.ok, true, `Enforcer 6-verse [L3] must PASS, got: ${enf6.reason}`);
  const enf7 = checkEnforcerFourLayerSubstance(line7, 'E-COL', rounds7, kjv7);
  assert.equal(enf7.ok, false, 'Enforcer 7-verse [L3] MUST FAIL');
  assert.ok(enf7.reason.includes('[L3] has 7 verses. [L3] MAX 6 verses.'), `Expected 6-verse error, got: ${enf7.reason}`);

  // Gate (`eLayGateCure2024`)
  const gate6 = eLayGateCure2024(
    { kind: 'ADVERSE-COL', lines: ['D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN'] },
    {
      act: 'CHANGE TO',
      to: `D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: ${line6.replace('[L4]', '[L2] pneuma (G4151, spirit) | [L4]')}`,
      why: 'Grounded across 6 supporting verses.',
    },
    { kjvMap: kjv7 },
  );
  assert.equal(gate6.cured, true, `Gate 6-verse [L3] must PASS, got: ${gate6.why}`);
  const gate7 = eLayGateCure2024(
    { kind: 'ADVERSE-COL', lines: ['D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN'] },
    {
      act: 'CHANGE TO',
      to: `D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: ${line7.replace('[L4]', '[L2] pneuma (G4151, spirit) | [L4]')}`,
      why: 'Grounded across 7 supporting verses.',
    },
    { kjvMap: kjv7 },
  );
  assert.equal(gate7.cured, false, 'Gate 7-verse [L3] MUST FAIL');
  assert.ok(gate7.why.includes('[L3] has 7 verses. [L3] MAX 6 verses.'), `Expected Gate 6-verse error, got: ${gate7.why}`);
  assert.equal(isMechanicalValidatorRejection(gate7.why), true, 'Gate 6-verse rejection must trigger mechanical retry');

  // Judge scanner (`scanPkgLayFourLayerProof`)
  const judgeLine7 = `D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- POINT: P1 -- GROUND: ${line7.replace('[L4]', '[L2] pneuma (G4151, spirit) | [L4]')}`;
  const layFindings = scanPkgLayFourLayerProof(judgeLine7, kjv7);
  assert.ok(
    layFindings.some(f => f.why.includes('[L3] has 7 verses. [L3] MAX 6 verses.')),
    `scanPkgLayFourLayerProof must flag 7-verse [L3], got: ${JSON.stringify(layFindings)}`,
  );
});
