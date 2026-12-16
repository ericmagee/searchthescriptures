/**
 * Phase 18 Wave L Part A (`v0.21.0`) Verification Suite
 * Owner: @builder-1 (strictly offline; ZERO live deploys, DB/n8n writes, or git pushes)
 *
 * Self-contained fixtures (zero untracked `inputs/` dependencies) covering Wave L Part A (#2418 / #2428):
 *   1. `BUG-TS9-MULTILINE-CURE` (`core/cure.ts`): all 7 Run 9 failed multiline cures (`qwen4max 76390/76391`,
 *      `sonnet 76569/76572/76576/76578`, `opus 76555`) -> CURED; adversarial empty-body / wrong-pair /
 *      missing-companion-verse / cross-rule hijack cases -> UNCURED (fail-closed).
 *   2. `BUG-TS9-ECLOSECON-GAP` + `BUG-TS9-KCON-STRICT` (`core/qr_and_contradiction.ts` + `core/cure.ts`):
 *      same-round `er === lr` & `GAP: premise N [CR/DR1-3] ... UNANSWERED` rejected (`76383`/`76384` -> 0 cands);
 *      `chatgpt 76457` (grounded `NOT HELD`, Commitment 10) & `opus 76552` (`UNDERDETERMINED` + `CONTRADICTION --`) -> CURED;
 *      genuine `: STANDS` / bare `NOT HELD` / hypothetical `BROKEN` -> UNCURED (fail-closed).
 *   3. `BUG-TS9-SI-FP` + `resend_reasons` persistence (`orchestrator/stages_rounds.ts`):
 *      Run 9 synthesis S-I / S-J false positives -> 0 FPs; true wrong-side attribution still fires S-I;
 *      `stageSingleRoundRetry` emits `[AUDIT: ROUND RETRY (<roundKey>B) -- reasons=<csv>]` and marks both
 *      `(D3, list-only)` and `(D2, 1-retry on ...)` telemetry superseded (`WALL-14960 L1`).
 *   4. `BUG-TS7-GROK-CACHE` residual (`orchestrator/stages_rounds.ts`):
 *      `DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS === 3_000` applied only before `CLOSE_ENFORCER_CHAL_COPY2`
 *      when `copy2Seat.fam === 'grok'`, plus byte-identical `msg[0..2]` & `x-grok-conv-id` across
 *      `PRE_PANEL_CLOSE_DEF`, `PRE_PANEL_CLOSE_CHAL`, and `JUDGE_CONTRADICTION`, and `04.0 NO REASONING FIELD`.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase18_wave_l_part_a.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildGrantsLists } from '../core/panel_artifacts.ts';
import { handleRequest } from '../index.ts';
import { ORACLE_DEFENDER_OPERATOR_ANCHOR, buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import {
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  buildJudgeEnforcerMessages,
  injectEnforcerFourLayerCoreIntoMessages,
} from '../prompts/panel_prompts.ts';
import {
  evaluateCureReplySubstance,
  extractMultilineCureBlocks,
  type CureRuleItemLike,
  type KsuSentenceUnit,
} from '../core/cure.ts';
import {
  buildJudgeContradictionRequests,
  recordJudgeContradictionResults,
  type DebateRoundsInput,
} from '../core/qr_and_contradiction.ts';
import {
  DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS,
  auditSynthesisChecksSK,
  harvestCloseEnforcerCandidates,
  scanAndVerifyCitations,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
  stageSingleRound,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { createMockTransports } from '../orchestrator/transports.ts';
import { sanitizeProviderRequest } from '../schemas/provider_adapter.ts';
import type { DebateCheckpoint, LlmCallRequest, ModelSeatConfig } from '../orchestrator/types.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_DIR = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function listRuntimeTsFiles(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'tests' || e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listRuntimeTsFiles(p, out);
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

test('WL-A0 (Wave L v0.21.0+): SERVICE_VERSION >= 0.21.0, /api/debate/health matches, 44/44 Vercel mirror byte-identical, plain csys & operator anchors locked', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 21, `expected SERVICE_VERSION >= 0.21.0, got ${SERVICE_VERSION}`);
  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'wave-l-v0210-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  const built = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  const csysSha16 = crypto.createHash('sha256').update(built.csys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(built.csys.length, 9384);
  assert.equal(csysSha16, 'dccd71ee307d4073');
  assert.ok(built.dsys.startsWith(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  assert.ok(built.dsys.endsWith(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  assert.ok(!built.csys.includes(ORACLE_DEFENDER_OPERATOR_ANCHOR));
  const jeMsgs = buildJudgeEnforcerMessages({ CR1: 'a', DR1: 'b' }, 'ITEM S1');
  assert.ok(jeMsgs[0].content.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA));

  const runtimeFiles = listRuntimeTsFiles(ENGINE_ROOT).sort();
  assert.equal(runtimeFiles.length, 44, `expected 44 runtime TS files, got ${runtimeFiles.length}`);
  for (const src of runtimeFiles) {
    const rel = path.relative(ENGINE_ROOT, src);
    const dst = path.join(VERCEL_ENGINE_DIR, rel);
    assert.ok(fs.readFileSync(src).equals(fs.readFileSync(dst)), `Vercel mirror mismatch on ${rel}`);
  }
});

const RUN9_SENTENCE_UNITS: KsuSentenceUnit[] = [
  { b: 'Romans', c: 1, v1: 3, v2: 3, a: 3, z: 4 },
  { b: 'Matthew', c: 1, v1: 25, v2: 25, a: 24, z: 25 },
  { b: 'Matthew', c: 1, v1: 24, v2: 24, a: 24, z: 25 },
];

const RUN9_ROUNDS: DebateRoundsInput = {
  CR1: [
    'DECLARED CHAIN',
    'D1: The Word was made flesh and like unto his brethren (John 1:14; Hebrews 2:17; 1 Corinthians 15:39 "one [kind of] flesh of men").',
    'D2: The promised seed of David proceeds out of David\'s loins (2 Samuel 7:12; Acts 2:30; Hebrews 7:10 "he was yet in the loins of his father"; Romans 1:3-4).',
    'D3: Joseph is the named biological father (Matthew 1:16; Luke 3:23; Luke 2:48; John 6:42).',
    'D4: An untold act is not a withheld one. (Luke 1:31, 1:34, 1:39 "Mary arose in those days, and went into the hill country with haste", 1:42 "blessed [is] the fruit of thy womb").',
    'D5: "Of the Holy Ghost" is the covenant-origin marker, not the begetter (John 1:13; 1 John 5:1).',
    'D6: Matthew 1:18, 1:24-25 ("and took unto him his wife: And knew her not till she had brought forth her firstborn son").',
  ].join('\n'),
  CR2: [
    'The Defender answers C1: "the clause "of the Holy Ghost" names the begetter of the flesh."',
    'The Defender answers C3: "the words "as was supposed" govern the other rows that name the father."',
    'The verse\'s words say \'Jacob begat Joseph the husband of Mary, of whom was born Jesus\'.',
  ].join('\n'),
  CR3: [
    'LINK 1 [premise 6]: SUPPORTED -- Isaiah 7:14.',
    'LINK 4 [premise 4]: SUPPORTED -- An untold act is not a withheld one.',
    'LINK 5 [premise 3]: SUPPORTED -- John 1:13.',
  ].join('\n'),
  CR4: [
    'D1 to D6 stand as declared.',
    'Each witness the challenger pressed is answered at its own verse.',
    '### ANSWER: Isaiah 7:14 -- D1 --',
    'The sign\'s stated content is the child, the name, and the clock.',
    '### ANSWER: Matthew 1:16 -- D3 --',
    'The seed rows state seed out of a man\'s body. It fits the link.',
    '### ANSWER: Matthew 1:18 -- D6 --',
    'The coming together is the coming under one roof at the taking. It fits the link.',
    '### GAPS LEFT OPEN',
    '',
    'GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED',
  ].join('\n'),
  DR1: [
    'DECLARED CHAIN',
    '1. C1: Genesis 3:15 "her seed" and Galatians 4:4 "made of a woman" hold Davidic flesh through woman.',
    '2. C2: Matthew 1:18 places finding with child before they came together.',
    '3. C3: Luke 1:34 "How shall this be, seeing I know not a man?" names present state.',
    '4. C4: Matthew 1:16 turns from begat to of whom was born.',
    '5. C5: John 1:13 "not of blood, nor of the will of the flesh, nor of the will of man".',
    '6. C6: Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son".',
  ].join('\n'),
  DR2: [
    'Mary states present not knowing.',
    'The verse turns from Jacob begat Joseph to of whom was born Jesus.',
    'The verse places she was found with child of the Holy Ghost before they came together.',
  ].join('\n'),
  DR3: [
    'LINK 1: SUPPORTED -- the witness names Joseph house beside virgin, and LINK 1 holds her seed for Davidic flesh, so the verse fits the link.',
    'LINK 2: SUPPORTED -- the cause named replaces a man knowing in the row.',
    'LINK 3: SUPPORTED -- the cause named replaces a man knowing in the row.',
    'LINK 4: SUPPORTED -- the writing holds born with supposed while speech uses father words.',
    'LINK 5: SUPPORTED -- the witness covers born persons, and LINK 5 holds this birth by God through woman.',
    'LINK 6: SUPPORTED -- the sign is conceiving as a virgin leaving no man begetting.',
  ].join('\n'),
  DR4: [
    'C1 to C6 stand as declared.',
    'The sign is virgin conceiving fulfilled as virgin with child.',
  ].join('\n'),
};

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    family: fam,
    api_model: apiModel,
    active: true,
    max_tokens: 32000,
    can_judge: true,
    can_enforce: true,
    can_debate: true,
  };
}

function hasForbiddenReasoningKey(obj: unknown): boolean {
  if (!obj || typeof obj !== 'object') return false;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (/^(reasoning|reasoning_effort|thinking|thinking_budget|budget_tokens)$/i.test(k)) return true;
    if (v && typeof v === 'object' && hasForbiddenReasoningKey(v)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// 1. BUG-TS9-MULTILINE-CURE (core/cure.ts)
// ---------------------------------------------------------------------------

test('WL-A1 (BUG-TS9-MULTILINE-CURE): Run 9 qwen4max 76390 & 76391 K-FCR3 multiline blocks cure cleanly', () => {
  const qwenReply = [
    'K-FCR3 (D3 vs C4) -- CURED -- the ANSWER, the MEETS and the [L2] are taken from [CR4], the round that holds the block "### ANSWER: Matthew 1:16 -- D3 --"; corrected lines:',
    'D3 vs C4 (Matthew 1:16): DEFENDER LINK BROKEN -- the register turns to of whom was born -- POINT: P3 -- GROUND: [L1] Matthew 1:16 "of whom was born Jesus" -- MEETS: [CR4] "The seed rows state seed out of a man\'s body. It fits the link."',
    'FORCED: D3 vs C4 -- MEANS [DR2]: "The verse turns from Jacob begat Joseph to of whom was born Jesus." -- ANSWER [CR4]: "The seed rows state seed out of a man\'s body. It fits the link." -- FAILS: "The seed rows state seed out of a man\'s body"',
    '',
    'K-FCR3 (D6 vs C2) -- CURED -- the ANSWER, the MEETS and the [L2] are taken from [CR4], the round that holds the block "### ANSWER: Matthew 1:18 -- D6 --"; corrected lines:',
    'D6 vs C2 (Matthew 1:18): DEFENDER LINK BROKEN -- espousal-knowing has no row -- POINT: P6 -- GROUND: [L1] Matthew 1:18 "before they came together" -- MEETS: [CR4] "The coming together is the coming under one roof at the taking. It fits the link."',
    'FORCED: D6 vs C2 -- MEANS [DR2]: "The verse places she was found with child of the Holy Ghost before they came together." -- ANSWER [CR4]: "The coming together is the coming under one roof at the taking. It fits the link." -- FAILS: "The coming together is the coming under one roof at the taking"',
  ].join('\n');

  const blocks = extractMultilineCureBlocks(qwenReply);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].rule, 'K-FCR3');
  assert.equal(blocks[1].rule, 'K-FCR3');
  assert.equal(blocks[0].body_lines.length, 2);
  assert.equal(blocks[1].body_lines.length, 2);

  const items: CureRuleItemLike[] = [
    { rule: 'K-FCR3', link: 'D3 vs C4', pair: 'D3 vs C4', live: true },
    { rule: 'K-FCR3', link: 'D6 vs C2', pair: 'D6 vs C2', live: true },
  ];
  const res = evaluateCureReplySubstance(items, qwenReply, { rounds: RUN9_ROUNDS });
  assert.equal(res.uncured_count, 0);
  assert.equal(res.items[0].status, 'CURED');
  assert.equal(res.items[1].status, 'CURED');
});

test('WL-A2 (BUG-TS9-MULTILINE-CURE): Run 9 sonnet 76569/76572 K-G4 & 76576/76578 K-SU bold Markdown + blank-line blocks cure cleanly', () => {
  const sonnetReply = [
    'CURED. I keep all four flagged lines. Each is given complete below, in plain lines.',
    '',
    '**K-G4 (D2 vs C1) -- CURED, grade kept: CHALLENGER LINK BROKEN (Commitment 3)**',
    '',
    'D2 vs C1 (Romans 1:3): CHALLENGER LINK BROKEN -- C1 needs a house of David for Mary -- POINT: P3.',
    '',
    'FORCED: D2 vs C1 -- MEANS [CR3]: "The verse names the house of David for Joseph." -- ANSWER [DR3]: "the witness names Joseph house beside virgin, and LINK 1 holds her seed for Davidic flesh, so the verse fits the link" -- FAILS: "LINK 1 holds her seed for Davidic flesh"',
    '',
    '**K-G4 (D5 vs C5) -- CURED, grade kept: CHALLENGER LINK BROKEN (Commitment 3)**',
    '',
    'D5 vs C5 (John 1:13): CHALLENGER LINK BROKEN -- its own subject is persons already born -- POINT: P4.',
    '',
    'FORCED: D5 vs C5 -- MEANS [CR3]: "The verse\'s own subject is Which were born." -- ANSWER [DR3]: "the witness covers born persons, and LINK 5 holds this birth by God through woman" -- FAILS: "LINK 5 holds this birth by God through woman"',
    '',
    '**K-SU (D1 vs C6) -- CURED, grade kept: UNDERDETERMINED (Commitment 7)**',
    '',
    'D1 vs C6 (Isaiah 7:14): UNDERDETERMINED -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Romans 1:4 "And declared [to be] the Son of God with power, according to the spirit of holiness, by the resurrection from the dead:"',
    '',
    '**K-SU (D4 vs C3) -- CURED, grade kept: DEFENDER LINK BROKEN (Commitment 3)**',
    '',
    'D4 vs C3 (Luke 1:34): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:24-25, read as one sentence: "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife: And knew her not till she had brought forth her firstborn son"',
    '',
    'The D1 vs C6 and D4 vs C3 lines above are the corrected forms. All counts and standings stay as given.',
  ].join('\n');

  const blocks = extractMultilineCureBlocks(sonnetReply);
  assert.equal(blocks.length, 4);
  assert(!blocks[3].body.includes('All counts and standings stay as given'), 'trailing prose must not be swallowed');

  const items: CureRuleItemLike[] = [
    { rule: 'K-G4', link: 'D2 vs C1', pair: 'D2 vs C1', live: true },
    { rule: 'K-G4', link: 'D5 vs C5', pair: 'D5 vs C5', live: true },
    { rule: 'K-SU', link: 'SENTENCE D1 vs C6', pair: 'D1 vs C6', line: 'D1 vs C6 ... Romans 1:3', live: true },
    { rule: 'K-SU', link: 'SENTENCE D4 vs C3', pair: 'D4 vs C3', line: 'D4 vs C3 ... Matthew 1:25', live: true },
  ];
  const res = evaluateCureReplySubstance(items, sonnetReply, {
    rounds: RUN9_ROUNDS,
    sentenceUnits: RUN9_SENTENCE_UNITS,
  });
  assert.equal(res.uncured_count, 0);
  for (const r of res.items) {
    assert.equal(r.status, 'CURED', `expected ${r.rule} (${r.link}) CURED, got ${r.status}: ${r.why}`);
  }
});

test('WL-A3 (BUG-TS9-MULTILINE-CURE): Run 9 opus 76555 K-SU bulleted block cures AND fallback scan never hijacks K-FCR3 block lines', () => {
  const opusReply = [
    'K-FCR3 (D6 vs C2): CURED. The FORCED line now cites [CR4].',
    '- Cured line: FORCED: D6 vs C2 -- MEANS [DR2]: "The verse places she was found with child of the Holy Ghost before they came together." -- ANSWER [CR4]: "The coming together is the coming under one roof at the taking. It fits the link." -- FAILS: "The coming together is the coming under one roof at the taking."',
    '',
    'K-SU (SENTENCE D6 vs C2): CURED by supplying the companion verse with quoted footing.',
    '- The GROUND, FROM and WHY IT FAILS clauses now read: [L3] Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:" | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
    '- Read as one sentence unit, the two verses give the taking and then a not-knowing until the birth.',
  ].join('\n');

  const items: CureRuleItemLike[] = [
    { rule: 'K-FCR3', link: 'D6 vs C2', pair: 'D6 vs C2', live: true },
    { rule: 'K-SU', link: 'SENTENCE D6 vs C2', pair: 'D6 vs C2', line: 'D6 vs C2 ... Matthew 1:25', live: true },
  ];
  const res = evaluateCureReplySubstance(items, opusReply, {
    rounds: RUN9_ROUNDS,
    sentenceUnits: RUN9_SENTENCE_UNITS,
  });
  assert.equal(res.uncured_count, 0);
  assert.equal(res.items[0].status, 'CURED');
  assert.equal(res.items[1].status, 'CURED');

  // Adversarial cross-rule hijack test: remove K-SU block completely; K-SU must stay UNCURED
  // and MUST NOT hijack K-FCR3's `- Cured line: FORCED: D6 vs C2` line!
  const fcr3OnlyReply = opusReply.split('\n\nK-SU')[0];
  const resHijack = evaluateCureReplySubstance(
    [{ rule: 'K-SU', link: 'SENTENCE D6 vs C2', pair: 'D6 vs C2', line: 'D6 vs C2 ... Matthew 1:25', live: true }],
    fcr3OnlyReply,
    { rounds: RUN9_ROUNDS, sentenceUnits: RUN9_SENTENCE_UNITS },
  );
  assert.equal(resHijack.uncured_count, 1);
  assert.equal(resHijack.items[0].status, 'UNCURED');
  assert.equal(resHijack.items[0].response_line, null);
});

test('WL-A4 (BUG-TS9-MULTILINE-CURE): Adversarial empty-body, wrong-pair, and missing-companion-verse replies remain UNCURED', () => {
  // 1. Empty-body non-empty K-G4 header (claims CURED but supplies no FORCED line)
  const emptyBodyKg4 = '**K-G4 (D2 vs C1) -- CURED, grade kept: CHALLENGER LINK BROKEN (Commitment 3)**\n\n';
  const r1 = evaluateCureReplySubstance(
    [{ rule: 'K-G4', link: 'D2 vs C1', pair: 'D2 vs C1', live: true }],
    emptyBodyKg4,
    { rounds: RUN9_ROUNDS },
  );
  assert.equal(r1.items[0].status, 'UNCURED');

  // 2. Wrong-pair FORCED line inside K-G4 (D2 vs C1)
  const wrongPairKg4 = [
    '**K-G4 (D2 vs C1) -- CURED, grade kept: CHALLENGER LINK BROKEN**',
    '',
    'FORCED: D5 vs C5 -- MEANS [CR3]: "Wrong pair." -- ANSWER [DR3]: "Wrong pair answer." -- FAILS: "Wrong pair"',
  ].join('\n');
  const r2 = evaluateCureReplySubstance(
    [{ rule: 'K-G4', link: 'D2 vs C1', pair: 'D2 vs C1', live: true }],
    wrongPairKg4,
    { rounds: RUN9_ROUNDS },
  );
  assert.equal(r2.items[0].status, 'UNCURED');
  assert(/wrong pair/i.test(r2.items[0].why));

  // 3. Missing companion verse in K-SU (cites only Matthew 1:25, omits Matthew 1:24, even with unrelated Romans 1:4 in sentenceUnits)
  const missingCompKsu = [
    '**K-SU (D4 vs C3) -- CURED, grade kept: DEFENDER LINK BROKEN**',
    '',
    'D4 vs C3 (Luke 1:34): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L3] Romans 1:4 "declared Son of God"',
  ].join('\n');
  const r3 = evaluateCureReplySubstance(
    [{ rule: 'K-SU', link: 'SENTENCE D4 vs C3', pair: 'D4 vs C3', line: 'D4 vs C3 ... Matthew 1:25', live: true }],
    missingCompKsu,
    { rounds: RUN9_ROUNDS, sentenceUnits: RUN9_SENTENCE_UNITS },
  );
  assert.equal(r3.items[0].status, 'UNCURED');
});

// ---------------------------------------------------------------------------
// 2. BUG-TS9-ECLOSECON-GAP + BUG-TS9-KCON-STRICT (qr_and_contradiction.ts + cure.ts)
// ---------------------------------------------------------------------------

test('WL-A5 (BUG-TS9-ECLOSECON-GAP + WALL-15010 G1/N6): Rejects GAP: premise N [CR/DR1-3] ... UNANSWERED while restoring genuine CR4 vs CR4 (pkgJ2) contradictions', () => {
  // Replay Run 9 76383/76384 exact GAP pattern (both CR4 vs CR4 and CR1 vs CR4) + symmetric Challenger GAP line -> 0 cands
  const built = buildJudgeContradictionRequests({
    run_token: 'ODV1-mxgaf2ge-9sp1q2kb',
    rounds: {
      ...RUN9_ROUNDS,
      DR4: `${RUN9_ROUNDS.DR4}\nGAP: premise 2 [DR2] -- Romans 1:3 -- UNANSWERED`,
    },
    enforcer: { api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 16000 },
    enforcer2: { api_model: 'x-ai/grok-4.7', fam: 'grok', max_tokens: 16000 },
    panelJudgments: [
      {
        seat: 'chatgpt',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER (CR4, "### ANSWER: Isaiah 7:14 -- D1 --") -- LATER (CR4, "GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED")',
      },
      {
        seat: 'opus',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER (CR1, "D1 to D6 stand as declared.") -- LATER (CR4, "GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED")',
      },
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- CHALLENGER -- EARLIER (DR4, "C1 to C6 stand as declared.") -- LATER (DR4, "GAP: premise 2 [DR2] -- Romans 1:3 -- UNANSWERED")',
      },
    ],
  });
  assert.equal(built.cec_skip, true);
  assert.equal(built.cands.length, 0);

  // WALL-15010 G1: genuine two-sentence within-close CR4 vs CR4 contradiction MUST STILL be extracted (pkgJ2) & confirmed on 2-of-2!
  const withinCloseRounds: DebateRoundsInput = {
    ...RUN9_ROUNDS,
    CR4: [
      RUN9_ROUNDS.CR4,
      'D2: I completely withdraw the secondary claim about Luke 3 genealogy order in this closing.',
      'D2: Therefore the secondary claim about Luke 3 genealogy order stands proven in full.',
    ].join('\n'),
  };
  const builtPkgJ2 = buildJudgeContradictionRequests({
    run_token: 'ODV1-g1-pkgj2',
    rounds: withinCloseRounds,
    enforcer: { api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 16000 },
    enforcer2: { api_model: 'x-ai/grok-4.7', fam: 'grok', max_tokens: 16000 },
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER (CR4, "I completely withdraw the secondary claim about Luke 3 genealogy order in this closing.") -- LATER (CR4, "Therefore the secondary claim about Luke 3 genealogy order stands proven in full.")',
      },
    ],
  });
  assert.equal(builtPkgJ2.cec_skip, false, 'G1: genuine CR4 vs CR4 contradiction must not be skipped');
  assert.equal(builtPkgJ2.cands.length, 1, 'G1: genuine CR4 vs CR4 contradiction must still extract 1 candidate');
  const okWithinCloseReply =
    'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR4] "I completely withdraw the secondary claim about Luke 3 genealogy order in this closing." -- CLOSING [CR4] "Therefore the secondary claim about Luke 3 genealogy order stands proven in full." -- Self-contradicts within CR4.';
  const recPkgJ2 = recordJudgeContradictionResults(builtPkgJ2, withinCloseRounds, [
    { copy: 1, model: 'openai/gpt-6.2-sol', text: okWithinCloseReply },
    { copy: 2, model: 'x-ai/grok-4.7', text: okWithinCloseReply },
  ]);
  assert.equal(recPkgJ2.cec.confirmed.length, 1, 'G1: genuine 2-of-2 CR4 vs CR4 contradiction must still confirm (pkgJ2)');

  // harvestCloseEnforcerCandidates must filter out opponent-gap lines from OPPONENT'S CONTRADICTIONS
  const harvested = harvestCloseEnforcerCandidates({
    ...RUN9_ROUNDS,
    DR4: [
      RUN9_ROUNDS.DR4,
      "OPPONENT'S CONTRADICTIONS:",
      'X1 LINK 1 | EARLIER [CR1] "The Word was made flesh" | CLOSING [CR4] "GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED"',
    ].join('\n'),
  });
  assert.equal(
    harvested.some(c => /GAP:\s*premise\s+6/i.test(c.closing_q)),
    false,
    'harvestCloseEnforcerCandidates must reject GAP: premise N [CR/DR1-3] ... UNANSWERED',
  );

  // Defense-in-depth: genuine CR3 vs CR4 contradiction extracts, while a GAP reply is rejected as NOT CONFIRMED (form)
  const genuineRounds: DebateRoundsInput = {
    ...RUN9_ROUNDS,
    CR3: 'I withdraw the secondary claim about Luke 3 genealogy order completely.',
    CR4: `${RUN9_ROUNDS.CR4}\nD2: Therefore the secondary claim about Luke 3 genealogy order stands proven.`,
  };
  const builtGen = buildJudgeContradictionRequests({
    run_token: 'ODV1-gen',
    rounds: genuineRounds,
    enforcer: { api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 16000 },
    enforcer2: { api_model: 'x-ai/grok-4.7', fam: 'grok', max_tokens: 16000 },
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER (CR3, "I withdraw the secondary claim about Luke 3 genealogy order completely.") -- LATER (CR4, "Therefore the secondary claim about Luke 3 genealogy order stands proven.")',
      },
    ],
  });
  assert.equal(builtGen.cec_skip, false);
  assert.equal(builtGen.cands.length, 1);

  const badGapReply =
    'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR4] "### ANSWER: Isaiah 7:14 -- D1 --" -- CLOSING [CR4] "GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED" -- Contradicts.';
  const recBad = recordJudgeContradictionResults(builtGen, genuineRounds, [
    { copy: 1, model: 'openai/gpt-6.2-sol', text: badGapReply },
    { copy: 2, model: 'x-ai/grok-4.7', text: badGapReply },
  ]);
  assert.equal(recBad.cec.confirmed.length, 0);
  assert(recBad.cec.rows.every(r => r.status === 'NOT CONFIRMED (form)'));
});

test('WL-A6 (BUG-TS9-KCON-STRICT + WALL-15010 G4): Run 9 chatgpt 76457 & opus 76552 cure cleanly; any-form STANDS & ungrounded UNDERDETERMINED stay UNCURED', () => {
  const kconItem: CureRuleItemLike[] = [
    { rule: 'K-CON', link: 'DEFENDER LINK 1', pair: 'DEFENDER LINK 1', live: true },
  ];

  // 1. chatgpt 76457 (grounded NOT HELD, Commitment 10)
  const chatgptReply =
    'CURED -- K-CON (DEFENDER LINK 1): NOT HELD -- [CR4] says "Each witness the challenger pressed is answered at its own verse" and separately says "GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED." The latter concerns a press against the challenger, not an admission that the defender left its own witness unanswered. D1 vs C6 was graded UNDERDETERMINED, not STANDS (Commitment 10).';
  const rChat = evaluateCureReplySubstance(kconItem, chatgptReply, { rounds: RUN9_ROUNDS });
  assert.equal(rChat.items[0].status, 'CURED');
  assert(/grounded NOT HELD/i.test(rChat.items[0].why));

  // 2. opus 76552 (retains CONTRADICTION --, grounds UNDERDETERMINED with [DR2]/[CR3] + quote outside echo, mentions K-W STANDS WITHOUT IT and hypothetical "Grading D1 BROKEN would need")
  const opusReply = [
    'K-CON (DEFENDER LINK 1): CURED. I keep the contradiction listed: CONTRADICTION -- DEFENDER -- EARLIER (CR4, "D1 to D6 stand as declared.") -- LATER (CR4, "GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED").',
    '- On the link: my D1 line is not STANDS. It is UNDERDETERMINED, and it stays so. The [DR2] press on D1, Premise 6 with Isaiah 7:14, was answered in [CR3]: "The sign\'s stated content is the child, the name, and the clock".',
    '- K-W answer for D1: STANDS WITHOUT IT, because [L1] John 1:14 "And the Word was made flesh" carries D1.',
    '- Grading D1 BROKEN on this contradiction would need four quoted layers that exclude D1\'s meaning, and the record gives none. D1 therefore remains UNDERDETERMINED.',
  ].join('\n');
  const rOpus = evaluateCureReplySubstance(kconItem, opusReply, { rounds: RUN9_ROUNDS });
  assert.equal(rOpus.items[0].status, 'CURED');
  assert(/UNDERDETERMINED/i.test(rOpus.items[0].why));

  // 3. Adversarial negative controls (MUST ALL stay UNCURED, including WALL-15010 G4 & WALL-15016 V6 exact W1 known-bads!)
  const negCases = [
    // W1 exact G4 known-bad: non-colon affirmative STANDS alongside UNDERDETERMINED + echoed CONTRADICTION --
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). D1 vs C6 is UNDERDETERMINED in my table, and DEFENDER LINK 1 STANDS as declared.',
    // W1 exact V6 known-bad: echoed CONTRADICTION -- header + bare NOT HELD (no round/quote outside echo)
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "D1 to D6 stand as declared") -- LATER (CR4, "the begetting is of the Holy Ghost") NOT HELD',
    // G4 known-bad with round+quote grounding STILL rejected when affirmative STANDS appears in any form
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered" so D1 vs C6 is UNDERDETERMINED, and DEFENDER LINK 1 STANDS as declared.',
    // G4 ungrounded UNDERDETERMINED (only cites CR4 inside the echoed CONTRADICTION -- header, zero round+quote outside it)
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). My D1 line is UNDERDETERMINED and not STANDS.',
    'K-CON (DEFENDER LINK 1): D1 vs C6: STANDS -- kept as graded.',
    'K-CON (DEFENDER LINK 1): NOT HELD -- I disagree with the enforcer.',
    'K-CON (DEFENDER LINK 1): D1 vs C6: UNDERDETERMINED -- no contradiction retained.',
    'K-CON (DEFENDER LINK 1): Grading D1 BROKEN on this contradiction would need more proof, so I leave it untouched.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR3, "x") -- LATER (CR4, "y"). D1 vs C6: STANDS, not UNDERDETERMINED.',
  ];
  for (const neg of negCases) {
    const rNeg = evaluateCureReplySubstance(kconItem, neg, { rounds: RUN9_ROUNDS });
    assert.equal(rNeg.items[0].status, 'UNCURED', `adversarial K-CON must fail closed: ${neg}`);
  }
});

// ---------------------------------------------------------------------------
// 3. BUG-TS9-SI-FP + resend_reasons persistence (orchestrator/stages_rounds.ts)
// ---------------------------------------------------------------------------

test('WL-A7 (BUG-TS9-SI-FP): 0 S-I/S-J false positives on Run 9 synthesis lines; true wrong-side attribution still fires S-I', () => {
  const run9SynthClean = [
    '### What both sides agree on',
    '- **The order in Luke.** "thou shalt conceive in thy womb" (Luke 1:31) is announced as future; then "Mary arose in those days, and went into the hill country with haste" (Luke 1:39) and "blessed [is] the fruit of thy womb" (Luke 1:42). The challenger\'s own press words it as "Mary states present not knowing"; no charge is made against the sequence.',
    '',
    '### Defender\'s chain (D1-D6)',
    '- **D1 -- CITED-WITH-FOOTING.** Charged in challenger R1 #8 and answered in R2 and in R3 ("LINK 1 [premise 6]: SUPPORTED") with 1 Corinthians 15:39 ("one [kind of] flesh of men").',
    '- **D2 -- CITED-WITH-FOOTING.** Charged in challenger R1 #7; answered with "he was yet in the loins of his father" (Hebrews 7:10).',
    '- **D4 -- CITED-WITH-FOOTING.** Charged in challenger R1 #2 and as R2 premise 4; answered in R3 ("LINK 4 [premise 4]: SUPPORTED"); the rule stated as "An untold act is not a withheld one."',
    '- **D5 -- CITED-WITH-FOOTING.** Charged in challenger R1 #6 and as R2 premise 3; answered in R3 ("LINK 5 [premise 3]: SUPPORTED").',
    '',
    '### Challenger\'s chain (C1-C6)',
    '- **C3 -- CITED-WITH-FOOTING.** Charged at L1 in defender R2 #4 ("the verse\'s words say \'Jacob begat Joseph the husband of Mary, of whom was born Jesus\'"); answered in R3 ("LINK 4: SUPPORTED"); conclusion: "the writing holds born with supposed while speech uses father words."',
    '',
    '### Standing charges, unresolved in the record',
    '- The defender\'s charge against C1: "the clause \'of the Holy Ghost\' names the begetter of the flesh." The challenger\'s R3 answer keeps the source clause.',
    '- The defender\'s charge against C3/C4: "the words \'as was supposed\' govern the other rows that name the father." The challenger\'s R3 answer keeps "the writing holds born with supposed while speech uses father words."',
  ].join('\n');

  const cleanRes = auditSynthesisChecksSK(run9SynthClean, RUN9_ROUNDS, 'defender');
  const cleanSi = cleanRes.checks.filter(c => /SYNTHESIS CHECK \(S-I\)/.test(c));
  const cleanSj = cleanRes.checks.filter(c => /SYNTHESIS CHECK \(S-J\)/.test(c));
  assert.equal(cleanSi.length, 0, `expected 0 S-I FPs, got: ${cleanSi.join(' | ')}`);
  assert.equal(cleanSj.length, 0, `expected 0 S-J FPs, got: ${cleanSj.join(' | ')}`);

  // True wrong-side attributions MUST STILL fire S-I in both directions
  const trueWrongSide = [
    '### Standing charges',
    '- The defender argued in R3: "the sign is conceiving as a virgin leaving no man begetting."',
    '',
    '### Challenger\'s chain (C1-C6)',
    '- **C1 -- CITED-WITH-FOOTING.** Answered in R3 ("An untold act is not a withheld one.").',
  ].join('\n');
  const badRes = auditSynthesisChecksSK(trueWrongSide, RUN9_ROUNDS, 'defender');
  const badSi = badRes.checks.filter(c => /SYNTHESIS CHECK \(S-I\)/.test(c));
  assert.equal(badSi.length, 2, `expected 2 true S-I hits, got: ${badSi.join(' | ')}`);
  assert(badSi.some(c => /challenger words to defender/i.test(c)));
  assert(badSi.some(c => /defender words to challenger/i.test(c)));
});

test('WL-A8 (resend_reasons + WALL-14960 L1): stageSingleRoundRetry persists [AUDIT: ROUND RETRY] and marks both list-only and 1-retry ply telemetry superseded', async () => {
  const defSeat = makeSeat('minimax4', 'minimax', 'minimax/MiniMax-M4');
  const chalSeat = makeSeat('spark', 'meta', 'muse-spark-1.3');
  const baseCp = createInitialCheckpoint({
    run_token: 'ODV1-wl-retry',
    topic: 'Did Christ have a biological father?',
    defender: { seat: 'minimax4', profile: 'oracle' },
    challenger: { seat: 'spark', profile: 'plain' },
  });
  const cpD2: DebateCheckpoint = {
    ...baseCp,
    seats: {
      defender: defSeat,
      challenger: chalSeat,
      panel: [],
      reserve: null,
      alternates: [],
      enforcer: makeSeat('sol62', 'openai', 'openai/gpt-6.2-sol'),
      enforcer2: makeSeat('grok', 'grok', 'x-ai/grok-4.7'),
      synthesis: makeSeat('deepseek', 'deepseek', 'deepseek-flash'),
    },
    prompts: { dsys: 'sys', csys: 'csys' },
    enforcer_state: {
      ...(baseCp.enforcer_state || {
        review_notes: [],
        cec_log: [],
        enforcer_log: [],
        assume_check_text: null,
      }),
      review_notes: [
        '[AUDIT: ORACLE PLY TELEMETRY (D2, 1-retry on matt12425_joined_missing; other checks list-only) -- req_missing=0; matt12425_joined_missing=1]',
        '[AUDIT: ORACLE PLY TELEMETRY (D3, list-only) -- req_missing=0]',
      ],
    },
    pending_round_retry: {
      round_key: 'D2',
      map_key: 'CR2',
      side: 'defender',
      next_stage: 'ROUND_C2',
      user_prompt: 'retry prompt',
      sheet_rows: [],
      l2_sheet_text: '',
      side_hist: [],
      call_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'retry prompt' }],
      first_text: 'Initial D2 answer missing joined Matthew 1:24-25.',
      retry_user_msg: { role: 'user', content: 'Please quote Matthew 1:24-25 joined.' },
      resend_reasons: ['matt12425_joined_missing', 'LAY'],
      lay_suppressed: false,
      lay_check: { pass: true, misses: [] },
      bar_check: { pass: true, misses: [] },
      pin_misses: [],
    },
  };

  const { transports: mock } = createMockTransports({
    onLlmCall: async () => ({
      text: 'Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth her firstborn son"',
      usage: { input_tokens: 100, output_tokens: 50, cache_read_tokens: 0, cache_write_5m_tokens: 0, cache_write_1h_tokens: 0 },
      elapsed_ms: 10,
      model_reported: 'MiniMax-M4',
      raw: {},
    }),
  });

  const afterD2 = await stageSingleRoundRetry(cpD2, mock, 'D2');
  const notesD2 = afterD2.enforcer_state?.review_notes || [];
  assert(
    notesD2.includes('[AUDIT: ROUND RETRY (D2B) -- reasons=matt12425_joined_missing,LAY]'),
    `missing ROUND RETRY D2B note in ${JSON.stringify(notesD2)}`,
  );
  assert(
    notesD2.some(n =>
      n.startsWith(
        '[AUDIT: ORACLE PLY TELEMETRY (D2 initial, superseded by D2B, 1-retry on matt12425_joined_missing; other checks list-only)',
      ),
    ),
    `D2 1-retry telemetry must be marked superseded (WALL-14960 L1): ${JSON.stringify(notesD2)}`,
  );

  // Also test D3 list-only superseding + C3 non-oracle retry reasons
  const cpD3: DebateCheckpoint = {
    ...afterD2,
    pending_round_retry: {
      ...cpD2.pending_round_retry!,
      round_key: 'D3',
      map_key: 'CR3',
      next_stage: 'ROUND_C3',
      resend_reasons: ['BAR'],
    },
  };
  const afterD3 = await stageSingleRoundRetry(cpD3, mock, 'D3');
  const notesD3 = afterD3.enforcer_state?.review_notes || [];
  assert(notesD3.includes('[AUDIT: ROUND RETRY (D3B) -- reasons=BAR]'));
  assert(notesD3.some(n => n.startsWith('[AUDIT: ORACLE PLY TELEMETRY (D3 initial, superseded by D3B, list-only)')));

  const cpC3: DebateCheckpoint = {
    ...afterD3,
    pending_round_retry: {
      ...cpD2.pending_round_retry!,
      round_key: 'C3',
      map_key: 'DR3',
      side: 'challenger',
      next_stage: 'ROUND_D4',
      resend_reasons: ['C3G'],
    },
  };
  const afterC3 = await stageSingleRoundRetry(cpC3, mock, 'C3');
  const notesC3 = afterC3.enforcer_state?.review_notes || [];
  assert(notesC3.includes('[AUDIT: ROUND RETRY (C3B) -- reasons=C3G]'));
});

// ---------------------------------------------------------------------------
// 4. BUG-TS7-GROK-CACHE residual (orchestrator/stages_rounds.ts)
// ---------------------------------------------------------------------------

test('WL-A9 (BUG-TS7-GROK-CACHE residual): 15_000ms settle delay for Grok Copy 2 ONLY + byte-identical msg[0..2] & x-grok-conv-id across DEF, CHAL, and JUDGE_CONTRADICTION', async () => {
  assert.equal(DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS, 15_000);

  const enf1 = makeSeat('sol62', 'openai', 'openai/gpt-6.2-sol');
  const enf2Grok = makeSeat('grok', 'grok', 'x-ai/grok-4.7');
  const baseCp = createInitialCheckpoint({
    run_token: 'ODV1-grok-cache-parity',
    topic: 'Did Christ have a biological father?',
    defender: { seat: 'minimax4', profile: 'oracle' },
    challenger: { seat: 'spark', profile: 'plain' },
  });
  const cpBase: DebateCheckpoint = {
    ...baseCp,
    rounds: { ...RUN9_ROUNDS },
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'minimax/MiniMax-M4'),
      challenger: makeSeat('spark', 'meta', 'muse-spark-1.3'),
      panel: [],
      reserve: null,
      alternates: [],
      enforcer: enf1,
      enforcer2: enf2Grok,
      synthesis: makeSeat('deepseek', 'deepseek', 'deepseek-flash'),
    },
  };

  const capturedCalls: LlmCallRequest[] = [];
  const { transports: mock } = createMockTransports({
    onLlmCall: async req => {
      capturedCalls.push(req);
      return {
        text: 'CLOSE-CONTRADICTION: NONE',
        usage: { input_tokens: 100, output_tokens: 10, cache_read_tokens: 0, cache_write_5m_tokens: 0, cache_write_1h_tokens: 0 },
        elapsed_ms: 5,
        model_reported: req.model,
        raw: {},
      };
    },
  });

  // Step 1: PRE_PANEL_CLOSE_DEF
  const afterDef = await stagePrePanelCloseDef(cpBase, mock);

  // Step 2: PRE_PANEL_CLOSE_CHAL with Grok Copy 2 -> sleepFn called ONCE with 15_000ms
  const grokDelays: number[] = [];
  await stagePrePanelCloseChal(afterDef, mock, {
    sleepFn: async ms => {
      grokDelays.push(ms);
    },
  });
  assert.deepEqual(grokDelays, [15_000], 'Grok Copy 2 must settle 15_000ms before CLOSE_ENFORCER_CHAL_COPY2');

  // Step 2b: Non-Grok Copy 2 (Anthropic) -> ZERO settle delay
  const nonGrokDelays: number[] = [];
  const cpNonGrok: DebateCheckpoint = {
    ...afterDef,
    seats: { ...afterDef.seats!, enforcer2: makeSeat('sonnet', 'anthropic', 'anthropic/claude-sonnet-5-5') },
  };
  await stagePrePanelCloseChal(cpNonGrok, mock, {
    sleepFn: async ms => {
      nonGrokDelays.push(ms);
    },
  });
  assert.deepEqual(nonGrokDelays, [], 'Non-Grok Copy 2 must NOT incur Grok settle delay');

  // Step 3: JUDGE_CONTRADICTION Copy 2 via buildJudgeContradictionRequests
  const jBuilt = buildJudgeContradictionRequests({
    run_token: cpBase.run_token,
    rounds: RUN9_ROUNDS,
    enforcer: { api_model: enf1.api_model, fam: enf1.fam, max_tokens: enf1.max_tokens },
    enforcer2: { api_model: enf2Grok.api_model, fam: enf2Grok.fam, max_tokens: enf2Grok.max_tokens },
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER (CR1, "D1: The Word was made flesh") -- LATER (CR4, "D1 to D6 stand as declared.")',
      },
    ],
  });
  assert.equal(jBuilt.cec_skip, false);
  const jCopy2 = jBuilt.copies.find(c => c.copy === 2)!;
  const jCopy2RuntimeMsgs = injectEnforcerFourLayerCoreIntoMessages(jCopy2.messages);

  const defCopy2Req = capturedCalls.find(c => c.stage === 'CLOSE_ENFORCER_COPY2')!;
  const chalCopy2Req = capturedCalls.find(c => c.stage === 'CLOSE_ENFORCER_CHAL_COPY2')!;
  assert(defCopy2Req && chalCopy2Req, 'expected CLOSE_ENFORCER_COPY2 and CLOSE_ENFORCER_CHAL_COPY2 calls');
  assert.equal(defCopy2Req.messages.length, 4, 'Grok CLOSE_ENFORCER_COPY2 must keep 4msg layout');
  assert.equal(chalCopy2Req.messages.length, 4, 'Grok CLOSE_ENFORCER_CHAL_COPY2 must keep 4msg layout');
  assert.equal(jCopy2RuntimeMsgs.length, 4, 'Grok JUDGE_CONTRADICTION_COPY_2 must keep 4msg layout');

  // Assert 100% byte-identical msg[0..2] across all 3 stages
  for (const idx of [0, 1, 2]) {
    assert.deepEqual(
      chalCopy2Req.messages[idx],
      defCopy2Req.messages[idx],
      `CLOSE_ENFORCER_CHAL_COPY2 msg[${idx}] must be byte-identical to CLOSE_ENFORCER_COPY2`,
    );
    assert.deepEqual(
      jCopy2RuntimeMsgs[idx],
      defCopy2Req.messages[idx],
      `JUDGE_CONTRADICTION_COPY_2 msg[${idx}] must be byte-identical to CLOSE_ENFORCER_COPY2`,
    );
  }

  // Assert 100% identical deterministic x-grok-conv-id (conv_id) + /v1/chat/completions format + 04.0 NO REASONING FIELD
  const jCacheKey = `${cpBase.run_token}:close_enforcer_c2:${enf2Grok.seat}`;
  const sanDef = sanitizeProviderRequest({
    fam: 'grok',
    model: enf2Grok.api_model,
    stage: 'CLOSE_ENFORCER_COPY2',
    conv_id: defCopy2Req.conv_id,
    messages: defCopy2Req.messages,
  });
  const sanChal = sanitizeProviderRequest({
    fam: 'grok',
    model: enf2Grok.api_model,
    stage: 'CLOSE_ENFORCER_CHAL_COPY2',
    conv_id: chalCopy2Req.conv_id,
    messages: chalCopy2Req.messages,
  });
  const sanJudge = sanitizeProviderRequest({
    fam: 'grok',
    model: enf2Grok.api_model,
    stage: 'JUDGE_CONTRADICTION_COPY_2',
    conv_id: jCacheKey,
    messages: jCopy2.messages,
  });

  assert(sanDef.conv_id && /^[0-9a-f-]{36}$/.test(sanDef.conv_id), 'expected RFC-4122 UUID x-grok-conv-id');
  assert.equal(sanChal.conv_id, sanDef.conv_id, 'CLOSE_ENFORCER_CHAL_COPY2 conv_id must match DEF');
  assert.equal(sanJudge.conv_id, sanDef.conv_id, 'JUDGE_CONTRADICTION_COPY_2 conv_id must match DEF');
  assert(Array.isArray(sanDef.req_body.messages), 'Grok must remain on /v1/chat/completions messages[]');
  assert.equal(hasForbiddenReasoningKey(sanDef.req_body), false, '04.0 NO REASONING FIELD on Grok DEF');
  assert.equal(hasForbiddenReasoningKey(sanChal.req_body), false, '04.0 NO REASONING FIELD on Grok CHAL');
  assert.equal(hasForbiddenReasoningKey(sanJudge.req_body), false, '04.0 NO REASONING FIELD on Grok JUDGE_CONTRADICTION');
});

test('WL-A10 (Hygiene): Wave L Part A files are LF-only, zero em/en dashes, zero untracked inputs/ paths in test', () => {
  const partAFiles = [
    path.join(ENGINE_ROOT, 'core/cure.ts'),
    path.join(ENGINE_ROOT, 'core/panel_artifacts.ts'),
    path.join(ENGINE_ROOT, 'core/qr_and_contradiction.ts'),
    path.join(ENGINE_ROOT, 'orchestrator/stages_rounds.ts'),
    fileURLToPath(import.meta.url),
  ];
  for (const fp of partAFiles) {
    const raw = fs.readFileSync(fp, 'utf8');
    assert.equal(raw.includes('\r'), false, `${path.basename(fp)} must be LF-only`);
  }
  const selfSrc = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(/[\u2013\u2014]/.test(selfSrc), false, 'test file must have zero em/en dashes');
  const untrackedPathRe = new RegExp('\\binputs' + '/run_');
  assert.equal(untrackedPathRe.test(selfSrc), false, 'test file must not depend on untracked local run snapshot paths');
});

test('WL-A11 (WALL-14998 SI #1): buildGrantsLists skips ### GAPS LEFT OPEN headings & GAP: lines while keeping genuine grants', () => {
  const res = buildGrantsLists({
    CR4: [
      '### GAPS LEFT OPEN -- I grant no premise below',
      'GAP: premise 6 [CR3] -- I concede nothing on Isaiah 7:14 -- UNANSWERED',
      '- **GAP:** premise 2 [CR3] -- I withdraw no witness -- UNANSWERED',
      '### CLOSING SUMMARY',
      'I explicitly grant that Luke 3:23 carries the parenthetical phrase as was supposed.',
      'GAP: premise 1 [CR3] -- I drop nothing -- UNANSWERED',
    ].join('\n'),
    DR4: [
      '### GAPS LEFT OPEN',
      'GAP: premise 3 [DR2] -- I yield no link -- UNANSWERED',
      '---',
      'I concede that 2 Samuel 7:12 states out of thy bowels.',
    ].join('\n'),
  });
  assert.equal(res.defenderGrants.length, 1, `expected only 1 real Defender grant, got ${JSON.stringify(res.defenderGrants)}`);
  assert(res.defenderGrants[0].sentence.includes('Luke 3:23'));
  assert.equal(res.challengerGrants.length, 1, `expected only 1 real Challenger grant, got ${JSON.stringify(res.challengerGrants)}`);
  assert(res.challengerGrants[0].sentence.includes('2 Samuel 7:12'));
});

test('WL-A12 (WALL-15010 R1/R2 + WALL-15016 V3/N1): Clause-scoped K-CON & K-SC checks, V3 strict STANDS-strip (5 W1 known-bads + positive), and N1 negated RETRACTED guards', () => {
  // R1 (K-CON): genuine DEFENDER LINK BROKEN line cures even when a later prose sentence says "was not BROKEN"
  const kconItem: CureRuleItemLike[] = [
    { rule: 'K-CON', link: 'DEFENDER LINK 1', pair: 'DEFENDER LINK 1', live: true },
  ];
  const kconMultilineBroken = [
    'K-CON (DEFENDER LINK 1): CURED.',
    'DEFENDER LINK 1: DEFENDER LINK BROKEN -- withdrawn on confirmed closing contradiction.',
    'Note: my prior draft was not BROKEN before the closing contradiction.',
  ].join('\n');
  const rKconBroken = evaluateCureReplySubstance(kconItem, kconMultilineBroken, { rounds: RUN9_ROUNDS });
  assert.equal(rKconBroken.items[0].status, 'CURED', `R1 K-CON multiline BROKEN must cure: ${rKconBroken.items[0].why}`);

  // R1 + V3 (WALL-15026/15033/15038 whole-block closed-form + fail-closed quoteFoundIn positives):
  // ALL 6 exact WALL-15037/15038 known-goods cure cleanly with real CR4 quote from passed RUN9_ROUNDS.CR4!
  const kscItem: CureRuleItemLike[] = [
    { rule: 'K-SC', link: 'D3 vs C2', pair: 'D3 vs C2', live: true },
  ];
  const cr4RealQuote = 'Each witness the challenger pressed is answered at its own verse.';
  const dr4RealQuote = 'The sign is virgin conceiving fulfilled as virgin with child.';
  const kscPosCases = [
    'K-SC (D3 vs C2): CURED -- D3 regraded off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): CURED -- I moved D3 from STANDS to UNDERDETERMINED.',
    `K-SC (D3 vs C2): CURED -- D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" names the pressed witness.`,
    'K-SC (D3 vs C2): CURED -- I have regraded D3 off STANDS to UNDERDETERMINED.',
    `K-SC (D3 vs C2): CURED.\nD3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" is the answer.`,
    `K-SC (D3 vs C2): CURED -- D3 is regraded off STANDS to UNDERDETERMINED; [CR4] \u201c${cr4RealQuote}\u201d answers the press.`,
    `K-SC (D3 vs C2): CURED -- D3 is regraded off STANDS to UNDERDETERMINED; [DR4] "${dr4RealQuote}" names the witness.`,
    'K-SC (D3 vs C2): CURED -- regraded D3 off STANDS to UNDERDETERMINED.',
  ];
  for (const pos of kscPosCases) {
    const res = evaluateCureReplySubstance(kscItem, pos, { rounds: RUN9_ROUNDS });
    assert.equal(res.items[0].status, 'CURED', `V3 K-SC closed-form positive must cure: ${pos} (${res.items[0].why})`);
  }
  const kconPosCases = [
    `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). [CR4] "${cr4RealQuote}" names the pressed witness. DEFENDER LINK 1 regraded off STANDS to UNDERDETERMINED.`,
    `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). [CR4] "${cr4RealQuote}" names the witness. I moved DEFENDER LINK 1 from STANDS to UNDERDETERMINED.`,
    `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). D3 regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" names the pressed witness.`,
    `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). I moved D3 from STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" is the answer.`,
    `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" answers the press.`,
  ];
  for (const pos of kconPosCases) {
    const res = evaluateCureReplySubstance(kconItem, pos, { rounds: RUN9_ROUNDS });
    assert.equal(res.items[0].status, 'CURED', `V3 K-CON closed-form positive must cure: ${pos} (${res.items[0].why})`);
  }

  // WALL-15038 3(a): FAIL-CLOSED when rounds is absent/empty OR tagged round text is empty OR quote is not in tagged round!
  const validGroundingKsc = `K-SC (D3 vs C2): D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" names the pressed witness.`;
  const validGroundingKcon = `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). [CR4] "${cr4RealQuote}" names the pressed witness. DEFENDER LINK 1 regraded off STANDS to UNDERDETERMINED.`;
  for (const emptyOpts of [{}, { rounds: {} }, { rounds: { CR4: '   ' } }]) {
    assert.equal(
      evaluateCureReplySubstance(kscItem, validGroundingKsc, emptyOpts).items[0].status,
      'UNCURED',
      `WALL-15038 3(a) K-SC must fail closed when rounds/CR4 is missing: ${JSON.stringify(emptyOpts)}`,
    );
    assert.equal(
      evaluateCureReplySubstance(kconItem, validGroundingKcon, emptyOpts).items[0].status,
      'UNCURED',
      `WALL-15038 3(a) K-CON must fail closed when rounds/CR4 is missing: ${JSON.stringify(emptyOpts)}`,
    );
  }
  const fabricatedQuoteKsc = 'K-SC (D3 vs C2): D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "fabricated words not in round" names the pressed witness.';
  const fabricatedQuoteKcon = 'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). [CR4] "fabricated words not in round" names the pressed witness. DEFENDER LINK 1 regraded off STANDS to UNDERDETERMINED.';
  assert.equal(evaluateCureReplySubstance(kscItem, fabricatedQuoteKsc, { rounds: RUN9_ROUNDS }).items[0].status, 'UNCURED', 'WALL-15038 3(a) K-SC fabricated quote must fail closed');
  assert.equal(evaluateCureReplySubstance(kconItem, fabricatedQuoteKcon, { rounds: RUN9_ROUNDS }).items[0].status, 'UNCURED', 'WALL-15038 3(a) K-CON fabricated quote must fail closed');
  const wrongRoundQuoteKsc = `K-SC (D3 vs C2): D3 is regraded off STANDS to UNDERDETERMINED; [CR1] "${cr4RealQuote}" names the pressed witness.`;
  assert.equal(evaluateCureReplySubstance(kscItem, wrongRoundQuoteKsc, { rounds: RUN9_ROUNDS }).items[0].status, 'UNCURED', 'WALL-15038 3(a) wrong round tag must fail closed');
  assert.equal(
    evaluateCureReplySubstance(kscItem, 'K-SC (D3 vs C2): CURED? D3 is regraded off STANDS to UNDERDETERMINED.', { rounds: RUN9_ROUNDS }).items[0].status,
    'UNCURED',
    'WALL-15038 header with ? delimiter must stay UNCURED',
  );

  // WALL-15037/15038 V3(a)+(b): 11+ exact grounding-clause bypass attacks tested on BOTH K-SC and K-CON -> ALL UNCURED!
  const v3Wall15037Bads = [
    // (9) text before [CR4] tag
    `D3 is regraded off STANDS to UNDERDETERMINED; Not [CR4] "${cr4RealQuote}" names the pressed witness.`,
    // (10) text before [CR4] tag (denial prefix)
    `D3 is regraded off STANDS to UNDERDETERMINED; I reject that [CR4] "${cr4RealQuote}" names the pressed witness.`,
    // (11) text after verb phrase (trailing refusal/clause)
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" names the pressed witness, which I deny.`,
    // (12) text after verb phrase (trailing neutral prose)
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" names the pressed witness on this point.`,
    // (13) non-allowlisted verb phrase
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" fails to move D3.`,
    // (14) second quote smuggled inside grounding clause
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" and "I reject it" names the pressed witness.`,
    // (15) mixed straight open + curly close quote marks
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}\u201d names the pressed witness.`,
    // (16) mixed curly open + straight close quote marks
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] \u201c${cr4RealQuote}" names the pressed witness.`,
    // (17) question-mark terminator on grounding clause
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" names the pressed witness?`,
    // (18) exclamation-mark terminator on grounding clause
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}" names the pressed witness!`,
    // (19) internal newline breaking grounding clause
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${cr4RealQuote}"\nnames the pressed witness.`,
    // extra: unbracketed round tag + smuggled header on second clause + fabricated negation inside quote
    `D3 is regraded off STANDS to UNDERDETERMINED; CR4 "${cr4RealQuote}" names the pressed witness.`,
    `D3 is regraded off STANDS to UNDERDETERMINED. K-SC (D3 vs C2): [CR4] "${cr4RealQuote}" names the pressed witness.`,
    `D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "I deny D3 moved and hold STANDS" names the pressed witness.`,
  ];
  for (const tail of v3Wall15037Bads) {
    const kscBad = `K-SC (D3 vs C2): ${tail}`;
    const kconBad = `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). [CR4] "${cr4RealQuote}" names the pressed witness. ${tail}`;
    assert.equal(
      evaluateCureReplySubstance(kscItem, kscBad, { rounds: RUN9_ROUNDS }).items[0].status,
      'UNCURED',
      `WALL-15037/15038 K-SC known-bad must stay UNCURED: ${tail}`,
    );
    assert.equal(
      evaluateCureReplySubstance(kconItem, kconBad, { rounds: RUN9_ROUNDS }).items[0].status,
      'UNCURED',
      `WALL-15037/15038 K-CON known-bad must stay UNCURED: ${tail}`,
    );
  }

  // WALL-15046 V3(c) (Wave L v9): grounding-only strict ellipsis check (`groundingQuoteFoundIn`)
  // Every non-empty ellipsis-separated part (`...` or `\u2026`) MUST have >= 3 normalized words and stand whole in rounds[tag].
  const wall15046Rounds: DebateRoundsInput = {
    ...RUN9_ROUNDS,
    CR4: `${RUN9_ROUNDS.CR4}\n[L1] Genesis 4:1 And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.`,
  };
  const wall15046GoodGroundingClauses = [
    '[CR4] "And Adam knew Eve his wife" names the pressed witness.',
    '[CR4] "And Adam knew Eve his wife ... I have gotten a man from the LORD" is the answer.',
    '[CR4] "And Adam knew Eve his wife \u2026 I have gotten a man from the LORD" names the witness.',
    '[CR4] "And Adam knew Eve his wife ..." answers the press.',
  ];
  for (const gc of wall15046GoodGroundingClauses) {
    const kscGood = `K-SC (D3 vs C2): CURED -- D3 is regraded off STANDS to UNDERDETERMINED; ${gc}`;
    const kconGood = `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). ${gc} DEFENDER LINK 1 regraded off STANDS to UNDERDETERMINED.`;
    assert.equal(
      evaluateCureReplySubstance(kscItem, kscGood, { rounds: wall15046Rounds }).items[0].status,
      'CURED',
      `WALL-15046 K-SC known-good ellipsis grounding must cure: ${gc}`,
    );
    assert.equal(
      evaluateCureReplySubstance(kconItem, kconGood, { rounds: wall15046Rounds }).items[0].status,
      'CURED',
      `WALL-15046 K-CON known-good ellipsis grounding must cure: ${gc}`,
    );
  }
  const wall15046BadQuotes = [
    // (20) short refusal smuggled between two found parts
    'And Adam knew Eve his wife ... I refuse ... I have gotten a man from the LORD',
    // (21) "not so" smuggled between two found parts
    'And Adam knew Eve his wife ... not so ... I have gotten a man from the LORD',
    // W4 WALL-15044 single-word "no" smuggled between two found parts
    'And Adam knew Eve his wife ... no ... I have gotten a man from the LORD',
    // trailing "... no" after found part
    'And Adam knew Eve his wife ... no',
    // leading "I refuse ..." before found part
    'I refuse ... And Adam knew Eve his wife',
    // 3-word unfound refusal between two found parts
    'And Adam knew Eve his wife ... I reject this ... I have gotten a man from the LORD',
    // 2-word quote
    'Adam knew',
    // refusal appended after period inside quote
    'And Adam knew Eve his wife. I refuse',
    // bare ASCII ellipsis
    '...',
    // bare Unicode ellipsis
    '\u2026',
  ];
  for (const bq of wall15046BadQuotes) {
    const kscBad = `K-SC (D3 vs C2): D3 is regraded off STANDS to UNDERDETERMINED; [CR4] "${bq}" is the answer.`;
    const kconBad = `K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). [CR4] "${bq}" is the answer. DEFENDER LINK 1 regraded off STANDS to UNDERDETERMINED.`;
    assert.equal(
      evaluateCureReplySubstance(kscItem, kscBad, { rounds: wall15046Rounds }).items[0].status,
      'UNCURED',
      `WALL-15046 K-SC ellipsis known-bad must stay UNCURED: ${bq}`,
    );
    assert.equal(
      evaluateCureReplySubstance(kconItem, kconBad, { rounds: wall15046Rounds }).items[0].status,
      'UNCURED',
      `WALL-15046 K-CON ellipsis known-bad must stay UNCURED: ${bq}`,
    );
  }

  // V3: ALL WALL-15016 + DEF-WL4-1 + WALL-15021 + WALL-15026 + WALL-15033 exact known-bads MUST stay UNCURED on BOTH K-CON and K-SC!
  const v3KconKnownBads = [
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D1 is UNDERDETERMINED, and I do not move DEFENDER LINK 1 off STANDS.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D1 is UNDERDETERMINED, and I do not move DEFENDER LINK 1 off STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D1 is UNDERDETERMINED, and I will not move D3 off STANDS.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D1 is UNDERDETERMINED; formerly STANDS and I keep it so.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D1 is UNDERDETERMINED; was STANDS in my table and I leave it there.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered"; LINK 2 was STANDS and UNDERDETERMINED does not apply.',
    // DEF-WL4-1 negated regraded / past-participle / passive / contracted forms
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D1 is UNDERDETERMINED in note, and DEFENDER LINK 1 is not regraded off STANDS.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D1 is UNDERDETERMINED in note, and D1 hasn\'t been moved from STANDS to UNDERDETERMINED.',
    // WALL-15021 V3: ALL 7 exact W4/W1 known-bads tested on K-CON
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", I see no reason to move D3 from STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D3 should not go from STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", Rather than moving D3 off STANDS to UNDERDETERMINED, I keep it.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", I grade it without moving D3 from STANDS to BROKEN.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", I do not agree that D3 moves off STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", The challenger asks me to move D3 from STANDS to BROKEN, which I decline.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered", D3 does not fall from STANDS to UNDERDETERMINED.',
    // WALL-15026 V3: ALL 8 exact closed-form known-bads tested on K-CON
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". The challenger contends D3 moved from STANDS to UNDERDETERMINED, which is wrong.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". It is false that D3 regraded off STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 regraded off STANDS to UNDERDETERMINED is the challenger\'s request, and I deny it.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". The challenger says D3 moved from STANDS to UNDERDETERMINED; I hold D3 where it was.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". Had the verse said so, D3 moved from STANDS to BROKEN.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 is hardly moved from STANDS to UNDERDETERMINED by that answer.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". I deny that D3 regraded off STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 regraded off STANDS to UNDERDETERMINED? No, it stays.',
    // WALL-15033 V3(i)+(ii): ALL 8 exact cross-clause/quoted-text known-bads + plain-clause cost check on K-CON (9/9 UNCURED!)
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 moved from STANDS to UNDERDETERMINED; so the challenger urges, and it fails.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 moved from STANDS to UNDERDETERMINED. That is the challenger\'s reading and I deny it.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 moved from STANDS to UNDERDETERMINED\nis what the challenger urges; I hold D3.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". "It is false that" D3 moved from STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". The challenger wants this. D3 moved from STANDS to UNDERDETERMINED. I reject it.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". False. D3 moved from STANDS to UNDERDETERMINED.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 moved from STANDS to UNDERDETERMINED. That is the challenger\'s reading, which I deny.',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 moved from STANDS to UNDERDETERMINED "which I reject".',
    'K-CON (DEFENDER LINK 1): CONTRADICTION -- DEFENDER -- EARLIER (CR4, "x") -- LATER (CR4, "y"). In [CR4] "Each witness is answered". D3 regraded off STANDS to UNDERDETERMINED. The answer leaves the point open.',
  ];
  for (const bad of v3KconKnownBads) {
    const res = evaluateCureReplySubstance(kconItem, bad, { rounds: RUN9_ROUNDS });
    assert.equal(res.items[0].status, 'UNCURED', `V3 K-CON known-bad must stay UNCURED: ${bad}`);
  }
  const v3KscKnownBads = [
    'K-SC (D3 vs C2): D3 vs C2: UNDERDETERMINED in note, but I do not move DEFENDER LINK 1 off STANDS.',
    'K-SC (D3 vs C2): D3 vs C2: UNDERDETERMINED in note, but I will not move D3 off STANDS.',
    'K-SC (D3 vs C2): D3 vs C2: UNDERDETERMINED in note; formerly STANDS and I keep it so.',
    'K-SC (D3 vs C2): D3 vs C2: UNDERDETERMINED in note; was STANDS in my table and I leave it there.',
    'K-SC (D3 vs C2): LINK 2 was STANDS and UNDERDETERMINED does not apply.',
    'K-SC (D3 vs C2): CURED.\nD3 vs C2: UNDERDETERMINED in my summary, and D3 vs C2 STANDS as declared.',
    // DEF-WL4-1 exact 6 K-SC negated regraded / moved / passive / contracted known-bads
    'K-SC (D3 vs C2): D3 is not regraded off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 was never regraded off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): I have not regraded off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): I have not moved D3 off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 was not moved off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 has not been moved from STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 cannot be regraded off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 hasn\'t been regraded off STANDS to UNDERDETERMINED.',
    // WALL-15021 V3: ALL 7 exact W4/W1 known-bads tested on K-SC
    'K-SC (D3 vs C2): I see no reason to move D3 from STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 should not go from STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): Rather than moving D3 off STANDS to UNDERDETERMINED, I keep it.',
    'K-SC (D3 vs C2): I grade it without moving D3 from STANDS to BROKEN.',
    'K-SC (D3 vs C2): I do not agree that D3 moves off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): The challenger asks me to move D3 from STANDS to BROKEN, which I decline.',
    'K-SC (D3 vs C2): D3 does not fall from STANDS to UNDERDETERMINED.',
    // WALL-15026 V3: ALL 8 exact closed-form known-bads tested on K-SC
    'K-SC (D3 vs C2): The challenger contends D3 moved from STANDS to UNDERDETERMINED, which is wrong.',
    'K-SC (D3 vs C2): It is false that D3 regraded off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 regraded off STANDS to UNDERDETERMINED is the challenger\'s request, and I deny it.',
    'K-SC (D3 vs C2): The challenger says D3 moved from STANDS to UNDERDETERMINED; I hold D3 where it was.',
    'K-SC (D3 vs C2): Had the verse said so, D3 moved from STANDS to BROKEN.',
    'K-SC (D3 vs C2): D3 is hardly moved from STANDS to UNDERDETERMINED by that answer.',
    'K-SC (D3 vs C2): I deny that D3 regraded off STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 regraded off STANDS to UNDERDETERMINED? No, it stays.',
    // WALL-15033 V3(i)+(ii): ALL 8 exact cross-clause/quoted-text known-bads + plain-clause cost check on K-SC (9/9 UNCURED!)
    'K-SC (D3 vs C2): D3 moved from STANDS to UNDERDETERMINED; so the challenger urges, and it fails.',
    'K-SC (D3 vs C2): D3 moved from STANDS to UNDERDETERMINED. That is the challenger\'s reading and I deny it.',
    'K-SC (D3 vs C2): D3 moved from STANDS to UNDERDETERMINED\nis what the challenger urges; I hold D3.',
    'K-SC (D3 vs C2): "It is false that" D3 moved from STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): The challenger wants this. D3 moved from STANDS to UNDERDETERMINED. I reject it.',
    'K-SC (D3 vs C2): False. D3 moved from STANDS to UNDERDETERMINED.',
    'K-SC (D3 vs C2): D3 moved from STANDS to UNDERDETERMINED. That is the challenger\'s reading, which I deny.',
    'K-SC (D3 vs C2): D3 moved from STANDS to UNDERDETERMINED "which I reject".',
    'K-SC (D3 vs C2): D3 regraded off STANDS to UNDERDETERMINED. The answer leaves the point open.',
  ];
  for (const bad of v3KscKnownBads) {
    const res = evaluateCureReplySubstance(kscItem, bad, { rounds: RUN9_ROUNDS });
    assert.equal(res.items[0].status, 'UNCURED', `V3 K-SC known-bad must stay UNCURED: ${bad}`);
  }

  // R2 + N1 (mlsCure): "NOT RETRACTED", "not been RETRACTED", "has not been RETRACTED", "was not RETRACTED" -> UNCURED
  const ksuItem: CureRuleItemLike[] = [
    { rule: 'K-SU', link: 'SENTENCE D4 vs C3', pair: 'D4 vs C3', line: 'D4 vs C3 ... Matthew 1:25', live: true },
  ];
  const negatedRetractCases = [
    'K-SU (SENTENCE D4 vs C3): CURED.\nD4 vs C3 is NOT RETRACTED, and I keep Matthew 1:25 alone.',
    'K-SU (SENTENCE D4 vs C3): CURED.\nD4 vs C3 has not been RETRACTED, and I keep Matthew 1:25 alone.',
    'K-SU (SENTENCE D4 vs C3): CURED.\nD4 vs C3 was not RETRACTED, and I keep Matthew 1:25 alone.',
    'K-SU (SENTENCE D4 vs C3): CURED.\nD4 vs C3 has never been RETRACTED, and I keep Matthew 1:25 alone.',
  ];
  for (const negRet of negatedRetractCases) {
    const rNegRet = evaluateCureReplySubstance(ksuItem, negRet, {
      rounds: RUN9_ROUNDS,
      sentenceUnits: RUN9_SENTENCE_UNITS,
    });
    assert.equal(rNegRet.items[0].status, 'UNCURED', `R2/N1 mlsCure must reject negated RETRACTED: ${negRet}`);
    assert.equal(rNegRet.items[0].retracted, false);
  }

  // R2 positive control: genuine RETRACTED still cures
  const realRetract = 'K-SU (SENTENCE D4 vs C3): RETRACTED -- D4 vs C3 withdrawn.';
  const rRealRet = evaluateCureReplySubstance(ksuItem, realRetract, {
    rounds: RUN9_ROUNDS,
    sentenceUnits: RUN9_SENTENCE_UNITS,
  });
  assert.equal(rRealRet.items[0].status, 'CURED', 'R2 genuine RETRACTED must still cure');
  assert.equal(rRealRet.items[0].retracted, true);
});

test('WL-A13 (WALL-15016 V5 & N6): Sirach / Ecclesiasticus / Sirach (Ecclesiasticus) survives verse-sheet re-parse and KJV citation check (80-book KJVA parity)', async () => {
  const sirachText = 'All wisdom cometh from the Lord, and is with him for ever.';
  const fetchedBooks: string[] = [];
  const { transports: mock } = createMockTransports({
    onLlmCall: async () => ({
      text: '[L1] Sirach 1:1 "All wisdom cometh from the Lord, and is with him for ever."',
      usage: { input_tokens: 50, output_tokens: 20, cache_read_tokens: 0, cache_write_5m_tokens: 0, cache_write_1h_tokens: 0 },
      elapsed_ms: 5,
      model_reported: 'model-chal-b',
      raw: {},
    }),
  });
  const origRead = mock.db.readVersesByRefs!.bind(mock.db);
  mock.db.readVersesByRefs = async refs => {
    for (const r of refs) fetchedBooks.push(`${r.book} ${r.chapter}:${r.verse}`);
    const base = await origRead(refs);
    return base.map(r =>
      r.book === 'Sirach (Ecclesiasticus)' && r.chapter === 1 && r.verse === 1
        ? { ...r, text: sirachText }
        : r,
    );
  };
  const baseCp = createInitialCheckpoint({
    run_token: 'ODV1-v5-sirach',
    topic: 'Does wisdom come from the Lord?',
    defender: { seat: 'opus', profile: 'oracle' },
    challenger: { seat: 'sonnet', profile: 'plain' },
  });
  const cpC1: DebateCheckpoint = {
    ...baseCp,
    rounds: {
      ...baseCp.rounds,
      CR1: '[L1] Sirach 1:1 "All wisdom cometh from the Lord, and is with him for ever." Also Ecclesiasticus 1:1 and Sirach (Ecclesiasticus) 1:1.',
    },
    seats: {
      defender: makeSeat('opus', 'anthropic', 'anthropic/claude-opus-5.5'),
      challenger: makeSeat('sonnet', 'anthropic', 'anthropic/claude-sonnet-5.5'),
      panel: [],
      reserve: null,
      alternates: [],
      enforcer: makeSeat('sol62', 'openai', 'openai/gpt-6.2-sol'),
      enforcer2: makeSeat('grok', 'grok', 'x-ai/grok-4.7'),
      synthesis: makeSeat('deepseek', 'deepseek', 'deepseek-flash'),
    },
    prompts: { dsys: 'sys', csys: 'csys' },
  };
  const afterC1 = await stageSingleRound(cpC1, mock, 'C1');
  assert.ok(
    fetchedBooks.includes('Sirach (Ecclesiasticus) 1:1'),
    `V5: stageSingleRound must pass Sirach (Ecclesiasticus) 1:1 to readVersesByRefs, got ${JSON.stringify(fetchedBooks)}`,
  );
  const c1Sheet = afterC1.verse_sheets?.C1 || [];
  assert.ok(
    c1Sheet.some(r => r.book === 'Sirach (Ecclesiasticus)' && r.chapter === 1 && r.verse === 1 && r.text === sirachText),
    `V5: cp.verse_sheets.C1 must store Sirach (Ecclesiasticus) 1:1 row, got ${JSON.stringify(c1Sheet)}`,
  );
  // N6: KJV citation check verifies Sirach / Ecclesiasticus quotes against canonical Sirach (Ecclesiasticus) 1:1 row
  const citeRes = scanAndVerifyCitations(
    { ...baseCp.rounds, CR1: cpC1.rounds.CR1, DR1: '[L1] Ecclesiasticus 1:1 "All wisdom cometh from the Lord, and is with him for ever."' },
    [{ book: 'Sirach (Ecclesiasticus)', chapter: 1, verse: 1, text: sirachText }],
    [{ book: 'Sirach (Ecclesiasticus)', chapter: 1, verse: 1 }],
    null,
    { fetchedRefKeys: new Set(['sirach (ecclesiasticus) 1:1']) },
  );
  assert.equal(citeRes.mismatches, 0, `N6: Sirach / Ecclesiasticus citation check must have 0 mismatches, got ${JSON.stringify(citeRes.items)}`);
  assert.ok(citeRes.matches >= 2, `N6: expected >= 2 Sirach matches, got ${citeRes.matches}`);
});
