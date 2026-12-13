/**
 * Phase 31 -- Wave Y (`debate-engine-ts v0.34.0`, strictly offline Live TS Run 21 code fixes).
 *
 * Verifies all 6 Wave Y v1 items with 100% inline clean-checkout coverage (0 skips when
 * `WAVE_Y_SKIP_RUN21_FILES=1` or `inputs/run_ts21/` is absent) PLUS empirical replay over
 * stored Run 21 (`ODV1-mxk9u48a-pt9v4lcs`) artifacts when present locally:
 *   - `WY-0`: `SERVICE_VERSION === '0.34.0'`, `/api/debate/health` 200 OK, 44/44 Vercel mirror parity,
 *             standard-orientation byte-identity (`Plain csys 9419 B / 4ca698a297489964`), Rulings 382/383
 *             zero-corpus isolation in BOTH orientations, `04.0` no-reasoning-field, and repo hygiene.
 *   - `WY-1` (`BUG-TS21-1`): `STALE_TAIL_ZERO_CONCEDED_PROSE_RE` stamps stale `assumption is unexhibited`
 *             / `assertion is unexhibited` tails (`chatgpt 1431 L127`) when `c=0` after send-back,
 *             while preserving negation guards (`no ...`, `not unexhibited`) and unmoved fail-closed behavior.
 *   - `WY-2` (`BUG-TS21-2`): `stripGrantLabelsForStrongs` recognizes bold `**OPPONENT'S GRANTS**` and
 *             excludes quoted opponent grant lines (`G<n> [CR/DR1-4]`), clearing Run 21 `DR4 L30` `H1004`
 *             false `NOT COUNTED` while preserving side-owned `[L2]` tags (`Abba (G5)`) and real unbound
 *             tags (`CR2 L35` `G2147` at `Matthew 1:19` -> `NOT COUNTED`).
 *   - `WY-3` (`BUG-TS21-3`): `extractL2StrongGlossQuotesFromLine` / `auditL2QuotedGlosses` stops gloss
 *             quote binding at top-level sentence boundaries (`. `, `; `), clearing Run 21 `CR1 L11`
 *             false `GLOSS ADDED` on `G4905` (`"out of Holy Spirit"`), while preserving same-sentence
 *             `GLOSS ADDED` catches, `i.e.` abbreviations, and multi-verse locators.
 *   - `WY-4` (`BUG-TS21-4`): Strong's count-claim extractor rejects local passage/voice counts like
 *             Run 21 `DR1 L66` (`begat 39 times active and was born passive once`) and bare unqualified
 *             `times` -> `0` false `DIFFERS`, while canon-wide wrong counts (`NT`/`KJV`/`scripture`/`record`)
 *             still fire `DIFFERS`.
 *   - `WY-5` (`BUG-TS21-5` `(a)/(b)/(c)`):
 *             (a) `checkG4905ConjugalL4Answer` skips `OPPONENT'S GRANTS` (`DR4 L12`) and round-covered
 *                 `PRESSED WITH:` compact witness rows (`DR2 L84`) while still failing closed on unaddressed
 *                 `ANSWER:`/`LINK` blocks and uncovered `PRESSED WITH:` rounds;
 *             (b) `checkMatt12425JoinedSentence` stops `LINK` collection at `**ANSWERS TO THE PRESSES**`
 *                 so `DR3 LINK 6` does not swallow `P16 Matthew 1:18`;
 *             (c) `runRereadAndGate` + `gateEvaluateReply` deduplicate identical `E-RECHK (K-G7)` vs
 *                 `E-SCK` standing-vs-count Gate items (`chatgpt 1431` rows `81541`/`81542` -> 1 item
 *                 with symmetric two-way cure options and strict `scanSck624SelfCheck` cure validation).
 *   - `WY-6` (`WALL-15421 B6`): `extractGrantExcerpt` & `harvestSideGrants` anchor long `[L4]` lines
 *             (`> 260` chars) around the matched grant sentence so Run 21 `CR4 L65` -> `G21` preserves
 *             `"I grant the covenant father-title."` verbatim without mid-sentence clipping.
 *
 * Pure offline tests (zero network calls, zero live DB writes, zero raw em/en dashes, LF only).
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { gateEvaluateReply } from '../core/gate.ts';
import {
  runRereadAndGate,
  STALE_TAIL_ZERO_CONCEDED_PROSE_RE,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import type { JudgeSeatOutcome, SendBackItemSpec } from '../core/panel_pipeline.ts';
import {
  auditL2QuotedGlosses,
  checkG4905ConjugalL4Answer,
  checkMatt12425JoinedSentence,
} from '../core/round_audit.ts';
import { handleRequest } from '../index.ts';
import {
  computeOraclePlyTelemetry,
  extractGrantExcerpt,
  extractStrongsFromTexts,
  guardRetryRoundReplacement,
  harvestSideGrants,
  stageGrounding,
  stripGrantLabelsForStrongs,
} from '../orchestrator/stages_rounds.ts';
import { stripForbidden04Keys } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  adaptOraclePromptForChallenger,
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  ORACLE_CHAL_C1_COACHING,
  ORACLE_CHAL_C2_COACHING,
  ORACLE_CHAL_C3_COACHING,
  ORACLE_CHAL_R2_NEW_SUPPORT_NOTE,
  ORACLE_CHAL_R3_NEW_SUPPORT_NOTE,
  ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
  ORACLE_R23_NEW_SUPPORT_NOTE,
  ORACLE_R4_CLOSE_RETENTION_NOTE,
  REV50_CHAL_DD_DISCIPLINE,
  REV50_ORACLE9,
} from '../prompts/intake_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const RUN21_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts21');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function walkRuntimeTs(dir: string, relBase = ''): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name === 'tests' || ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkRuntimeTs(full, rel));
    else if (ent.isFile() && ent.name.endsWith('.ts')) out.push(rel);
  }
  return out;
}

function hasLocalRun21Files(): boolean {
  if (process.env.WAVE_Y_SKIP_RUN21_FILES === '1') return false;
  return (
    fs.existsSync(path.join(RUN21_DIR, 'debate_result.json')) &&
    fs.existsSync(path.join(RUN21_DIR, 'defender_r1.txt')) &&
    fs.existsSync(path.join(RUN21_DIR, 'defender_r2.txt')) &&
    fs.existsSync(path.join(RUN21_DIR, 'defender_r4.txt')) &&
    fs.existsSync(path.join(RUN21_DIR, 'challenger_r3.txt')) &&
    fs.existsSync(path.join(RUN21_DIR, 'challenger_r4.txt')) &&
    fs.existsSync(path.join(RUN21_DIR, 'debate_judgments.json'))
  );
}

function readRun21Text(name: string): string {
  return fs.readFileSync(path.join(RUN21_DIR, name), 'utf8');
}

function makeBaseCp(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    run_token: 'ODV1-WY-TEST',
    topic: 'Did Christ have a biological father?',
    stage_cursor: 'GROUNDING',
    side_profiles: { defender: 'plain', challenger: 'oracle' },
    defender: { seat: 'opus', api_model: 'claude-opus-5-5', fam: 'anthropic', profile: 'plain', max_tokens: 16000 },
    challenger: { seat: 'minimax4', api_model: 'minimax/minimax-m2.7', fam: 'minimax', profile: 'oracle', max_tokens: 16000 },
    seats: {
      defender: { seat: 'opus', fam: 'anthropic', api_model: 'claude-opus-5-5', max_tokens: 16000 },
      challenger: { seat: 'minimax4', fam: 'minimax', api_model: 'minimax/minimax-m2.7', max_tokens: 16000 },
      panel: [],
      panel_expected: ['qwen4max', 'grok', 'chatgpt'],
      alternates: [],
      reserve: null,
      judge_order_version: 27,
    },
    rounds: { CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
    synthesis: '',
    judgments: [],
    alt_judgments: [],
    enforcer_logs: [],
    stage_times: {},
    call_costs: [],
    flags: { ply_resend: false },
    conversation_history: { defender: [], challenger: [] },
    ...overrides,
  } as unknown as DebateCheckpoint;
}

function makeOutcome(overrides: Partial<JudgeSeatOutcome> = {}): JudgeSeatOutcome {
  return {
    seat: 'chatgpt',
    api_model: 'openai/gpt-6.1-terra',
    fam: 'openai',
    role: 'panel',
    raw_text: '',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    ...overrides,
  };
}

// ============================================================================
// WY-0: Version 0.34.0, Health, 44/44 Mirror, Plain csys Byte-Identity, R382/383
// ============================================================================

test('WY-0: SERVICE_VERSION >= 0.34.0, health 200 OK, 44/44 Vercel mirror, Plain csys 9419 B / 4ca698a297489964, Rulings 382/383 BOTH orientations, 04.0 & hygiene clean', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 34, `expected SERVICE_VERSION >= 0.34.0, got ${SERVICE_VERSION}`);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles);
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(ENGINE_ROOT, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel));
    assert.ok(a.equals(b), `Vercel mirror drifted on ${rel}`);
    const txt = a.toString('utf8');
    assert.ok(!txt.includes('\r\n'), `CRLF found in ${rel}`);
    assert.ok(!/[\u2013\u2014]/.test(txt), `raw em/en dash found in ${rel}`);
    assert.ok(!/from\s+['"]node:/.test(txt), `node:* import found in runtime file ${rel}`);
  }

  // Standard orientation: Plain csys byte-identical (9,419 B / 4ca698a297489964) & Rulings 382/383 clean
  const stdSys = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS: GUARD_CORPUS_SENTINEL_ALPHA',
    conclusionsText: 'HELD CONCLUSIONS: CONC_CORPUS_SENTINEL_BETA',
    tensionsText: '\n\nOPEN TENSIONS:\n- TENSION_CORPUS_SENTINEL_GAMMA',
  });
  assert.equal(Buffer.byteLength(stdSys.csys, 'utf8'), 9419, 'Plain csys byte length must stay 9,419');
  assert.equal(sha256_16(stdSys.csys), '4ca698a297489964', 'Plain csys SHA256-16 must stay 4ca698a297489964');
  assert.ok(!stdSys.csys.includes('GUARD_CORPUS_SENTINEL_ALPHA'), 'Ruling 382: Plain csys must never receive guards');
  assert.ok(!stdSys.csys.includes('CONC_CORPUS_SENTINEL_BETA'), 'Ruling 382: Plain csys must never receive conclusions');

  // Reversed orientation: Plain dsys receives ZERO corpus & Oracle csys receives full corpus
  const revSys = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nACTIVE DRIFT GUARDS: GUARD_CORPUS_SENTINEL_ALPHA',
    conclusionsText: 'HELD CONCLUSIONS: CONC_CORPUS_SENTINEL_BETA',
    tensionsText: '\n\nOPEN TENSIONS:\n- TENSION_CORPUS_SENTINEL_GAMMA',
  });
  assert.ok(!revSys.dsys.includes('GUARD_CORPUS_SENTINEL_ALPHA'), 'Ruling 382/383: Plain dsys must never receive guards');
  assert.ok(!revSys.dsys.includes('CONC_CORPUS_SENTINEL_BETA'), 'Ruling 382/383: Plain dsys must never receive conclusions');
  assert.ok(revSys.csys.includes('GUARD_CORPUS_SENTINEL_ALPHA'), 'Oracle csys must receive guards');

  // Engine Manual 04.0 NO REASONING FIELD sanity
  const stripped = stripForbidden04Keys({ model: 'x', reasoning: { effort: 'high' }, reasoning_effort: 'high', messages: [] });
  assert.equal('reasoning' in stripped, false);
  assert.equal('reasoning_effort' in stripped, false);
});

// ============================================================================
// WY-1 (BUG-TS21-1): STALE_TAIL_ZERO_CONCEDED_PROSE_RE assumption/assertion
// ============================================================================

test('WY-1 (BUG-TS21-1): STALE_TAIL_ZERO_CONCEDED_PROSE_RE stamps stale assumption/assertion tails when c=0 after send-back, preserves negation guards and unmoved fail-closed', () => {
  // Direct regex checks
  assert.ok(
    STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test(
      'although the separate tradition assumption is unexhibited.',
    ),
  );
  assert.ok(
    STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test(
      'though the secondary assertion remains conceded.',
    ),
  );

  const beforeText = [
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Premise 4 tradition assumption is unexhibited.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.',
    'CHALLENGER CHAIN MARK: FOOTED -- All six listed links have textual rows and stated layers; the challenger exhibits a complete six-link chain, although the separate tradition assumption is unexhibited.',
    'RESULT: DEFENDER WINS',
  ].join('\n');

  const afterText = beforeText
    .replace(
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Premise 4 tradition assumption is unexhibited.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    )
    .replace(
      'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.',
      'CHALLENGER CONCEDED LINKS: 0 -- Premise 4 is spared.',
    );

  // Positive: Premise 4 spared (c=1 -> c=0) stamps chatgpt 1431 L127 prose cleanly
  const synced = syncPostSendBackJudgmentLines(afterText, { movedConcededSides: ['CHALLENGER'] });
  const cmLine = synced.text.split('\n').find(l => l.startsWith('CHALLENGER CHAIN MARK:'));
  assert.ok(
    cmLine && cmLine.includes('[superseded after send-back recompute (pkgRCD): count is now 0]'),
    `Expected stale assumption tail to be stamped, got: ${cmLine}`,
  );
  // Idempotent on second pass
  const synced2 = syncPostSendBackJudgmentLines(synced.text, { movedConcededSides: ['CHALLENGER'] });
  assert.equal(synced2.text, synced.text, 'Second sync pass must be idempotent');

  // Negative control 1 (negation guard): "no separate tradition assumption is unexhibited" -> NEVER stamped!
  const negAfterA = afterText.replace(
    'although the separate tradition assumption is unexhibited.',
    'and no separate tradition assumption is unexhibited.',
  );
  const negSyncA = syncPostSendBackJudgmentLines(negAfterA, { movedConcededSides: ['CHALLENGER'] });
  const negLineA = negSyncA.text.split('\n').find(l => l.startsWith('CHALLENGER CHAIN MARK:'));
  assert.ok(
    negLineA && !negLineA.includes('[superseded'),
    `Negation guard ("no ... assumption is unexhibited") must NOT stamp: ${negLineA}`,
  );

  // Negative control 2 (negation guard): "assumption is not unexhibited" -> NEVER stamped!
  const negAfterB = afterText.replace(
    'although the separate tradition assumption is unexhibited.',
    'and the separate tradition assumption is not unexhibited.',
  );
  const negSyncB = syncPostSendBackJudgmentLines(negAfterB, { movedConcededSides: ['CHALLENGER'] });
  const negLineB = negSyncB.text.split('\n').find(l => l.startsWith('CHALLENGER CHAIN MARK:'));
  assert.ok(
    negLineB && !negLineB.includes('[superseded'),
    `Negation guard ("assumption is not unexhibited") must NOT stamp: ${negLineB}`,
  );

  // Negative control 3 (unmoved fail-closed): raw judgment with c=0 and NO moved side -> NEVER stamped!
  const unmovedSync = syncPostSendBackJudgmentLines(afterText);
  const unmovedLine = unmovedSync.text.split('\n').find(l => l.startsWith('CHALLENGER CHAIN MARK:'));
  assert.ok(
    unmovedLine && !unmovedLine.includes('[superseded'),
    `Unmoved raw self-contradiction must NOT be stamped: ${unmovedLine}`,
  );

  // Empirical Run 21 replay on stored chatgpt 1431 judgment when present locally
  if (hasLocalRun21Files()) {
    const judgments = JSON.parse(readRun21Text('debate_judgments.json')) as Array<{ id: number; verdict_raw?: string }>;
    const j1431 = judgments.find(j => j.id === 1431);
    const raw1431 =
      (j1431 && j1431.verdict_raw) ||
      (fs.existsSync(path.join(RUN21_DIR, 'judgment_1431_chatgpt.txt')) ? readRun21Text('judgment_1431_chatgpt.txt') : '');
    assert.ok(raw1431.length > 0, 'Run 21 judgment 1431 must be present');
    const replay = syncPostSendBackJudgmentLines(raw1431, { movedConcededSides: ['CHALLENGER'] });
    const replayLine = replay.text.split('\n').find(l => l.startsWith('CHALLENGER CHAIN MARK:'));
    assert.ok(
      replayLine && replayLine.includes('[superseded after send-back recompute (pkgRCD): count is now 0]'),
      `Run 21 chatgpt 1431 L127 must stamp cleanly after send-back recompute, got: ${replayLine}`,
    );
  }
});

// ============================================================================
// WY-2 (BUG-TS21-2): Bold **OPPONENT'S GRANTS** + G<n> [CR/DR] Strong's exclusion
// ============================================================================

test('WY-2 (BUG-TS21-2): stripGrantLabelsForStrongs excludes bold OPPONENT\'S GRANTS quoted opponent lines (DR4 H1004) while preserving side-owned [L2] tags and failing closed on CR2 G2147', async () => {
  const dr4Inline = [
    '**DR4 CLOSE**',
    '',
    "**OPPONENT'S GRANTS**",
    'G25 [CR4] "[L4] I grant that the virgin is afterward taken as a wife. Genesis 24:16 puts damsel and virgin in one verse." SUPPORTS: virgin.',
    'G27 [CR4] "[L4] I grant that reckoning is by the house of the fathers. Bayith (H1004) is "a house... especially family". Joseph is "of the house and lineage of David" (Luke 2:4)." SUPPORTS: reckoning by fathers house.',
    '',
    "**OPPONENT'S CONTRADICTIONS:**",
    'None alleged in this close.',
    '',
    '**C1: seed out of bowels**',
    '[L1] Romans 8:15: "whereby we cry, Abba, Father."',
    '[L2] Abba (G5) at Romans 8:15 means father.',
  ].join('\n');

  const strippedDr4 = stripGrantLabelsForStrongs(dr4Inline);
  assert.ok(!strippedDr4.includes('H1004'), `Quoted opponent grant H1004 must be excluded: ${strippedDr4}`);
  assert.ok(strippedDr4.includes('G5'), `Own argument tag G5 must be preserved: ${strippedDr4}`);
  assert.deepEqual(extractStrongsFromTexts([dr4Inline]), ['G5']);

  // Wave Y v2 (`DEF-WY1-3` / `ADV-4`): continuation line inside bold OPPONENT'S GRANTS must NOT leak H1004,
  // and ANY unrecognized bold closing heading (`**CLOSING ARGUMENT**`) must close OPPONENT'S GRANTS so
  // subsequent side-owned `G5: Abba at Romans 8:15 means father.` is NEVER deleted!
  const adv4WrapAndBoldHead = [
    "**OPPONENT'S GRANTS**",
    'G1 [CR3] "quoted grant"',
    '  continuation line quoting H1004 (Genesis 24:16)',
    '**CLOSING ARGUMENT**',
    'G5: Abba at Romans 8:15 means father.',
  ].join('\n');
  const strippedAdv4 = stripGrantLabelsForStrongs(adv4WrapAndBoldHead);
  assert.ok(!strippedAdv4.includes('H1004'), `DEF-WY1-3: wrapped OPPONENT'S GRANTS continuation must not leak H1004: ${strippedAdv4}`);
  assert.ok(strippedAdv4.includes('G5: Abba'), `DEF-WY1-3: side-owned G5 after **CLOSING ARGUMENT** must survive: ${strippedAdv4}`);
  assert.deepEqual(extractStrongsFromTexts([adv4WrapAndBoldHead]), ['G5']);

  // Real unbound Strong's tag in own argument (`CR2 L35`: G2147 under Matthew 1:19, not Matthew 1:18)
  const cr2Unbound = [
    '**Matthew 1:19 (C3).** "Found" translates *heurisko* (G2147), "to find... perceive, see", a discovery of what was not known.',
  ].join('\n');
  assert.deepEqual(extractStrongsFromTexts([cr2Unbound]), ['G2147']);

  // End-to-end stageGrounding verification: DR4 H1004 -> 0 NOT COUNTED, CR2 G2147 -> NOT COUNTED
  const cp = makeBaseCp({
    rounds: {
      CR1: '',
      DR1: '',
      CR2: cr2Unbound,
      DR2: '',
      CR3: '',
      DR3: '',
      CR4: '',
      DR4: dr4Inline,
    },
  });
  const transports: OrchestratorTransports = {
    llm: { call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0 }) },
    db: {
      readVersesByRefs: async () => [
        { book: 'Romans', chapter: 8, verse: 15, text: 'whereby we cry, Abba, Father.' },
        { book: 'Matthew', chapter: 1, verse: 19, text: 'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.' },
      ],
      readOriginalWords: async () => [
        { book: 'Romans', chapter: 8, verse: 15, strongs_number: 'G5', lemma: 'abba', transliteration: 'abba' },
        { book: 'Matthew', chapter: 1, verse: 19, strongs_number: 'G1342', lemma: 'dikaios', transliteration: 'dikaios' },
      ],
      readLexiconWords: async () => [
        { strongs_number: 'G5', transliteration: 'abba', anchor_gloss: 'father' },
        { strongs_number: 'G2147', transliteration: 'heurisko', anchor_gloss: 'to find' },
        { strongs_number: 'H1004', transliteration: 'bayith', anchor_gloss: 'a house' },
      ],
      readStrongCounts: async () => [],
    } as unknown as OrchestratorTransports['db'],
  };
  const gOut = await stageGrounding(cp, transports);
  const l2Block = String((gOut.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '');
  assert.ok(!l2Block.includes('H1004'), `DR4 quoted opponent grant H1004 must never appear as NOT COUNTED, got:\n${l2Block}`);
  assert.match(l2Block, /NOT COUNTED[\s\S]*CR2[\s\S]*G2147/i, `Real unbound CR2 G2147 must still fail closed as NOT COUNTED, got:\n${l2Block}`);

  // Empirical Run 21 replay on actual DR4 & CR2 when present locally
  if (hasLocalRun21Files()) {
    const dr4Real = readRun21Text('challenger_r4.txt');
    const dr4Strongs = extractStrongsFromTexts([dr4Real]);
    assert.equal(dr4Strongs.includes('H1004'), false, `Run 21 DR4 must not extract H1004 from G27 [CR4], got: ${dr4Strongs.join(',')}`);
    const drJson = JSON.parse(readRun21Text('debate_result.json')) as { claude_r2?: string };
    const cr2Real = String(drJson.claude_r2 || '');
    assert.equal(extractStrongsFromTexts([cr2Real]).includes('G2147'), true, 'Run 21 CR2 must still extract own G2147');
  }
});

// ============================================================================
// WY-3 (BUG-TS21-3): Sentence/clause boundary stop in extractL2StrongGlossQuotesFromLine
// ============================================================================

test('WY-3 (BUG-TS21-3): auditL2QuotedGlosses stops gloss binding at sentence boundaries (Run 21 CR1 L11 G4905) while preserving same-sentence GLOSS ADDED, i.e., and multi-verse locators', () => {
  const lexicon = new Map([
    [
      'G4905',
      {
        strongs_number: 'G4905',
        anchor_gloss:
          'to convene, depart in company with, associate with, or (specially), cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort',
      },
    ],
    [
      'G1537',
      {
        strongs_number: 'G1537',
        anchor_gloss:
          'a primary preposition denoting origin (the point whence action or motion proceeds), from, out (of place, time, or cause):--out of, from, by, of',
      },
    ],
    [
      'G1097',
      {
        strongs_number: 'G1097',
        anchor_gloss:
          'to know (absolutely) in a great variety of applications:--allow, be aware (of), feel, know, perceive, understand',
      },
    ],
  ]);

  // Positive 1: Run 21 CR1 L11 verbatim sentence boundary between G4905 and "out of Holy Spirit"
  const cr1L11 =
    '**[L2]** *prin e synelthein autous* means "before they came together". *Synerchomai* (G4905) means to come or go together, and here it denotes the couple\'s union. *Ek pneumatos hagiou* means "out of Holy Spirit". *Ek* (G1537) marks origin or source, "out of".';
  const rCr1 = auditL2QuotedGlosses([['CR1', cr1L11]], lexicon);
  assert.equal(
    rCr1.glossRows.filter(i => i.strong === 'G4905').length,
    0,
    `Sentence boundary must stop G4905 from binding "out of Holy Spirit", got: ${JSON.stringify(rCr1.glossRows)}`,
  );

  // Positive 2: top-level semicolon clause boundary also stops cross-clause binding
  const semiLine =
    '[L2] *Synerchomai* (G4905) means to come together; *ek pneumatos* means "out of Holy Spirit".';
  const rSemi = auditL2QuotedGlosses([['CR1', semiLine]], lexicon);
  assert.equal(rSemi.glossRows.filter(i => i.strong === 'G4905').length, 0);

  // Negative control 1 (fail-closed): genuine added gloss word in SAME sentence STILL fires GLOSS ADDED
  const badSameSent =
    '[L2] *Synerchomai* (G4905) means "to come together and permanently dwell in conjugal matrimony".';
  const rBad1 = auditL2QuotedGlosses([['CR1', badSameSent]], lexicon);
  assert.ok(
    rBad1.glossRows.some(i => i.strong === 'G4905' && i.status === 'GLOSS ADDED'),
    `Same-sentence added gloss must still fire GLOSS ADDED, got: ${JSON.stringify(rBad1.glossRows)}`,
  );

  // Negative control 2: abbreviation (`i.e.` and `Gr.`) inside same sentence must NOT block GLOSS ADDED
  const badAbbrev =
    '[L2] *Synerchomai* (G4905), i.e. means "to come together in permanent matrimony".';
  const rBad2 = auditL2QuotedGlosses([['CR1', badAbbrev]], lexicon);
  assert.ok(
    rBad2.glossRows.some(i => i.strong === 'G4905' && i.status === 'GLOSS ADDED'),
    `i.e. abbreviation must NOT prematurely terminate gloss binding, got: ${JSON.stringify(rBad2.glossRows)}`,
  );
  const badGrAbbrev =
    '[L2] *Synerchomai* (G4905), Gr. means "to come together in permanent matrimony".';
  const rBadGr = auditL2QuotedGlosses([['CR1', badGrAbbrev]], lexicon);
  assert.ok(
    rBadGr.glossRows.some(i => i.strong === 'G4905' && i.status === 'GLOSS ADDED'),
    `Gr. abbreviation must NOT prematurely terminate gloss binding, got: ${JSON.stringify(rBadGr.glossRows)}`,
  );

  // Negative control 3: multi-verse semicolon locator (`at Matthew 1:25; Luke 1:34 -- means "..."`) must still bind
  const badMultiRef =
    '[L2] *Ginosko* (G1097) at Matthew 1:25; Luke 1:34 -- means "to know and marry perpetually".';
  const rBad3 = auditL2QuotedGlosses([['CR1', badMultiRef]], lexicon);
  assert.ok(
    rBad3.glossRows.some(i => i.strong === 'G1097' && i.status === 'GLOSS ADDED'),
    `Multi-verse locator semicolon must NOT prematurely terminate gloss binding, got: ${JSON.stringify(rBad3.glossRows)}`,
  );

  // Empirical Run 21 CR1 replay when present locally
  if (hasLocalRun21Files()) {
    const drJson = JSON.parse(readRun21Text('debate_result.json')) as { claude_r1?: string };
    const cr1Real = String(drJson.claude_r1 || '');
    const rReal = auditL2QuotedGlosses([['CR1', cr1Real]], lexicon);
    assert.equal(
      rReal.glossRows.filter(i => i.strong === 'G4905' && i.status === 'GLOSS ADDED').length,
      0,
      `Run 21 CR1 G4905 must produce 0 false GLOSS ADDED, got: ${JSON.stringify(rReal.glossRows)}`,
    );
  }
});

// ============================================================================
// WY-4 (BUG-TS21-4): Strong's count-claim extractor rejects local passage/voice counts
// ============================================================================

test('WY-4 (BUG-TS21-4): L2 COUNT CLAIMS ignores local passage/voice counts (Run 21 DR1 L66 begat 39 times active) while catching real canon-wide wrong Strong counts', async () => {
  const dr1Local = [
    'Premise 4 -- LINK 4 -- ANSWER: Matthew 1:16 -- C2 --',
    '[L1] Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."',
    '[L2] At Matthew 1:16 gennao (G1080) meaning to procreate properly of the father but by extension of the mother, meaning begat 39 times active and was born passive once, and hes meaning of whom feminine, meaning of whom.',
    '[L2] G1080 occurs 39 tokens in Matthew 1.',
  ].join('\n');

  const makeTransports = (): OrchestratorTransports => ({
    llm: { call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0 }) },
    db: {
      readVersesByRefs: async () => [
        { book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.' },
      ],
      readOriginalWords: async () => [
        { book: 'Matthew', chapter: 1, verse: 16, strongs_number: 'G1080', lemma: 'gennao', transliteration: 'gennao' },
      ],
      readLexiconWords: async () => [
        { strongs_number: 'G1080', transliteration: 'gennao', anchor_gloss: 'to procreate' },
      ],
      readStrongCounts: async () => [{ strongs_number: 'G1080', verses: 56, tokens: 96 }],
    } as unknown as OrchestratorTransports['db'],
  });

  // Positive: local Matthew 1 genealogy count -> 0 DIFFERS
  const gLocal = await stageGrounding(
    makeBaseCp({ rounds: { CR1: '', DR1: dr1Local, CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' } }),
    makeTransports(),
  );
  const localBlock = String((gLocal.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '');
  assert.ok(!localBlock.includes('DIFFERS'), `Local genealogy/voice counts must emit 0 DIFFERS, got:\n${localBlock}`);

  // Negative controls (fail-closed): canon-wide wrong counts with NT / KJV / scripture / record qualifiers STILL fire DIFFERS
  for (const canonWrongLine of [
    '[L2] At Matthew 1:16 gennao (G1080) occurs 39 times in the NT.',
    '[L2] At Matthew 1:16 gennao (G1080) has 39 KJV tokens.',
    '[L2] At Matthew 1:16 gennao (G1080) appears 39 times in scripture.',
    '[L2] At Matthew 1:16 gennao (G1080): 39 record tokens.',
  ]) {
    const gWrong = await stageGrounding(
      makeBaseCp({
        rounds: {
          CR1: '',
          DR1: `[L1] Matthew 1:16: "And Jacob begat Joseph"\n${canonWrongLine}`,
          CR2: '',
          DR2: '',
          CR3: '',
          DR3: '',
          CR4: '',
          DR4: '',
        },
      }),
      makeTransports(),
    );
    const wrongBlock = String((gWrong.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '');
    assert.ok(
      wrongBlock.includes('[DR1] G1080: claimed 39 tokens, record has 96 (DIFFERS)'),
      `Canon-wide wrong count must still fire DIFFERS for "${canonWrongLine}", got:\n${wrongBlock}`,
    );
  }

  // Empirical Run 21 DR1 replay when present locally
  if (hasLocalRun21Files()) {
    const dr1Real = readRun21Text('defender_r1.txt');
    const gReal = await stageGrounding(
      makeBaseCp({ rounds: { CR1: '', DR1: dr1Real, CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' } }),
      makeTransports(),
    );
    const realBlock = String((gReal.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '');
    assert.ok(
      !realBlock.includes('[DR1] G1080: claimed 39 tokens'),
      `Run 21 DR1 L66 must emit 0 false DIFFERS for G1080, got:\n${realBlock}`,
    );
  }
});

// ============================================================================
// WY-5 (BUG-TS21-5): (a) G4905 telemetry, (b) Matt 1:24-25 LINK stop, (c) E-GATE dedup
// ============================================================================

test('WY-5 (BUG-TS21-5): (a) checkG4905ConjugalL4Answer skips OPPONENT\'S GRANTS & covered PRESSED WITH rows, (b) checkMatt12425JoinedSentence stops at ANSWERS TO THE PRESSES, (c) E-GATE deduplicates E-RECHK(K-G7) vs E-SCK', () => {
  // --- (a) checkG4905ConjugalL4Answer ---
  const dr4GrantOnly = [
    '**DR4 CLOSE**',
    "**OPPONENT'S GRANTS**",
    'G9 [CR3] "- I grant that synerchomai (G4905) ranges from "accompany, assemble" to "cohabit (conjugally)"." SUPPORTS: range of synerchomai.',
    "**OPPONENT'S CONTRADICTIONS:**",
    'None.',
  ].join('\n');
  assert.deepEqual(checkG4905ConjugalL4Answer(dr4GrantOnly), [], 'OPPONENT\'S GRANTS quote must emit 0 G4905 telemetry hits');

  const dr2CoveredPressedWith = [
    'Premise 1 -- LINK 1 -- ANSWER: Matthew 1:18 -- C1 --',
    '[L2] At Matthew 1:18 synerchomai (G4905): to convene, depart in company with, associate with, or (specially), cohabit (conjugally).',
    '[L4] The sense cohabit (conjugally) is answered from the account: Joseph took unto him his wife and knew her not till.',
    '',
    'UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: "The only conjugal knowing is dated after the birth."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together" -- MEANS: finding before taking -- [L2] synerchomai (to convene, or (specially), cohabit (conjugally)) | [L3] Matthew 1:24 "took unto him his wife:"',
  ].join('\n');
  assert.deepEqual(
    checkG4905ConjugalL4Answer(dr2CoveredPressedWith),
    [],
    'Compact PRESSED WITH witness row covered by earlier explicit [L4] conjugal answer must emit 0 telemetry hits',
  );

  // Fail-closed negative controls for (a)
  const badAnswerBlockEvenWithSibling = [
    '### ANSWER: Matthew 1:18 -- D1 --',
    '[L2] synerchomai (G4905): cohabit (conjugally)',
    '[L4] The sense cohabit (conjugally) is answered.',
    '### ANSWER: Matthew 1:19 -- D2 --',
    '[L2] synerchomai (G4905): cohabit (conjugally)',
    '[L4] Joseph was a just man.',
  ].join('\n');
  assert.equal(
    checkG4905ConjugalL4Answer(badAnswerBlockEvenWithSibling).length,
    1,
    'Unanswered ANSWER block must STILL fire even if another block answered conjugal',
  );

  const badUncoveredPressedWith = [
    'UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: "Claim."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together" -- MEANS: finding before taking -- [L2] synerchomai (cohabit (conjugally)) | [L3] Matthew 1:24',
  ].join('\n');
  assert.equal(
    checkG4905ConjugalL4Answer(badUncoveredPressedWith).length,
    1,
    'PRESSED WITH block with NO [L4] conjugal answer anywhere in round must STILL fire',
  );

  // --- (b) checkMatt12425JoinedSentence stops LINK block collection at ANSWERS TO THE PRESSES ---
  const dr3StopAtAnswers = [
    'LINK 6: SUPPORTED -- born of woman with fathers, likewise took part',
    '[L1] Galatians 4:4: "made of a woman"',
    '',
    '**ANSWERS TO THE PRESSES**',
    'MEANS [CR3] P16: "the account after the list opens by marking the birth as differently ordered"',
    '[L1] Matthew 1:18: "before they came together, she was found with child"',
    '[L3] Matthew 1:24 with "took unto him his wife"',
  ].join('\n');
  assert.deepEqual(
    checkMatt12425JoinedSentence(dr3StopAtAnswers),
    [],
    'LINK 6 must NOT swallow P16 Matthew 1:18 across **ANSWERS TO THE PRESSES**',
  );

  // Fail-closed negative control for (b): LINK block genuinely citing Matthew 1:18 before ANSWERS TO THE PRESSES without joined sentence STILL fires
  const dr3RealMatt118InLink = [
    'LINK 4: SUPPORTED -- just and not willing one intent',
    '[L3] Matthew 1:18: "before they came together, she was found with child"',
    '[L3] Matthew 1:24: "took unto him his wife:"',
    '',
    '**ANSWERS TO THE PRESSES**',
  ].join('\n');
  const fMatt = checkMatt12425JoinedSentence(dr3RealMatt118InLink);
  assert.equal(fMatt.length, 1, 'Genuine LINK citing Matthew 1:18 without joined sentence must still fire');
  assert.ok(fMatt[0].answering_blocks.some(h => /LINK 4/i.test(h)));

  // --- (c) E-GATE dedup: E-RECHK (K-G7) vs E-SCK ---
  const jBefore = [
    'VERDICT SUMMARY: HELD',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- [L1] Romans 1:3',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1 -- The challenger exhibits its other listed links, but its tradition-and-scorn step assumes an unshown subject for the tradition.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.',
    'RESULT: DEFENDER WINS',
  ].join('\n');
  const sbItem: SendBackItemSpec = {
    sid: 'S1',
    rule: 'E-PREM',
    item: 'CHALLENGER CONCEDED LINKS',
    why: 'Premise 4 is answered in DR3.',
    line: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.',
  };
  const wy5KjvEarly = new Map<string, string>([
    ['mark 7:8', 'For laying aside the commandment of God, ye hold the tradition of men, as the washing of pots and cups: and many other such like things ye do.'],
    ['colossians 2:8', 'Beware lest any man spoil you through philosophy and vain deceit, after the tradition of men, after the rudiments of the world, and not after Christ.'],
  ]);
  const wy5RoundsEarly = {
    DR3: 'Mark 7:8 "ye hold the tradition of men" and Colossians 2:8 "after the tradition of men" answer Premise 4.',
  };
  const sbReply =
    'SENDBACK: S1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 0 -- Premise 4 is spared. || [L1] Mark 7:8 "ye hold the tradition of men" | [L3] Colossians 2:8 "after the tradition of men" | [L4] Because "ye hold the tradition of men" and "after the tradition of men" stand exhibited in DR3, Premise 4 is spared.';

  const dedupPreGate = runRereadAndGate(
    makeOutcome({ raw_text: jBefore }),
    [sbItem],
    sbReply,
    null,
    [],
    'ODV1-WY-DEDUP',
    'panel',
    { rounds: wy5RoundsEarly, kjvMap: wy5KjvEarly },
  );
  const chalStandingGates = dedupPreGate.gate_items.filter(
    g =>
      g.key === 'E-SCK|CHALLENGER' ||
      (g.src === 'E-RECHK' && String(g.key || '').startsWith('E-RECHK|K-G7|')),
  );
  assert.equal(
    chalStandingGates.length,
    1,
    `Identical K-G7 vs E-SCK standing-vs-count mismatch must emit EXACTLY 1 Gate item, got: ${JSON.stringify(dedupPreGate.gate_items)}`,
  );
  const singleItem = chalStandingGates[0];
  assert.equal(singleItem.src, 'E-RECHK');
  assert.equal(singleItem.lines.length, 2, 'Deduplicated item must carry BOTH standing and conceded lines');
  assert.ok(singleItem.why.includes('(1) CHANGE TO your CHALLENGER CONCEDED LINKS line'));
  assert.ok(singleItem.why.includes('(2) CHANGE TO your CHALLENGE STANDING line'));

  // Symmetric cure verification via gateEvaluateReply (both paths cure; unresolved CHANGE TO fails closed)
  const textAfterSb = jBefore.replace(
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 0 -- Premise 4 is spared.',
  );
  const wy5Kjv = new Map<string, string>([
    ['mark 7:8', 'For laying aside the commandment of God, ye hold the tradition of men, as the washing of pots and cups: and many other such like things ye do.'],
    ['colossians 2:8', 'Beware lest any man spoil you through philosophy and vain deceit, after the tradition of men, after the rudiments of the world, and not after Christ.'],
  ]);
  const cureStanding = gateEvaluateReply(
    textAfterSb,
    [singleItem],
    `GATE: ${singleItem.gid} || CHANGE TO: CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared -- [L1] Mark 7:8 "ye hold the tradition of men" | [L2] paradosis (G3862) | [L3] Colossians 2:8 "after the tradition of men" | [L4] Because "ye hold the tradition of men" (G3862) and "after the tradition of men" exhibit the tradition distinction across all six premises, CHALLENGE STANDING aligns with c=0. || Matches c=0 via four layers.`,
    {},
    [],
    wy5Kjv,
  );
  assert.equal(cureStanding.res[0].cured, true, 'Changing CHALLENGE STANDING to SELF-SUPPORTED L=6 c=0 must cure');

  const cureCount = gateEvaluateReply(
    textAfterSb,
    [singleItem],
    `GATE: ${singleItem.gid} || CHANGE TO: CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED -- [L1] Mark 7:8 "ye hold the tradition of men" | [L2] paradosis (G3862) | [L3] Colossians 2:8 "after the tradition of men" | [L4] Because "ye hold the tradition of men" (G3862) and "after the tradition of men" do not apply to espousal, Premise 4 stands unexhibited. || Matches PROP-DEPENDENT c=1 with four layers.`,
    {},
    [],
    wy5Kjv,
  );
  assert.equal(cureCount.res[0].cured, true, 'Changing CHALLENGER CONCEDED LINKS back to 1 must cure symmetrically');

  const bogusCure = gateEvaluateReply(
    textAfterSb,
    [singleItem],
    `GATE: ${singleItem.gid} || CHANGE TO: CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Reworded but still mismatched. || Keeps mismatch.`,
    {},
  );
  assert.equal(bogusCure.res[0].cured, false, 'Unresolved standing-vs-count CHANGE TO must fail closed (cured: false)');

  // Negative control: TWO DIFFERENT sides mismatching (CHALLENGER new via SB + DEFENDER pre-existing) -> 2 distinct Gate items!
  const jTwoSides = jBefore.replace(
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Pre-existing mismatch.',
  );
  const twoSideGate = runRereadAndGate(
    makeOutcome({ raw_text: jTwoSides, defense_standing: 'PROP-DEPENDENT' }),
    [sbItem],
    sbReply,
    null,
    [],
    'ODV1-WY-TWOSIDES',
    'panel',
    { rounds: wy5RoundsEarly, kjvMap: wy5KjvEarly },
  );
  assert.ok(
    twoSideGate.gate_items.some(g => g.src === 'E-RECHK' && String(g.key).startsWith('E-RECHK|K-G7|')),
    'CHALLENGER new K-G7 item must be present',
  );
  assert.ok(
    twoSideGate.gate_items.some(g => g.key === 'E-SCK|DEFENDER'),
    'Distinct DEFENDER pre-existing E-SCK mismatch must NOT be deduplicated away',
  );

  // Wave Y v2 (`DEF-WY1-2` / `ADV-3`): DEFENDER K-G7 line whose free-text prose mentions `CHALLENGE STANDING`
  // must STILL deduplicate to 1 Gate item (not 2) AND MUST FAIL CLOSED (`cured: false`) on bogus uncured CHANGE TO!
  const jDefMentionsChal = [
    'VERDICT SUMMARY: HELD',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- [L1] Romans 1:3',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Differs from CHALLENGE STANDING because Premise 6 is counted.',
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All six premises spared.',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'RESULT: DEFENDER WINS',
  ].join('\n');
  const sbDefItem: SendBackItemSpec = {
    sid: 'S1',
    rule: 'E-PREM',
    item: 'CONCEDED LINKS',
    why: 'Premise 6 is answered.',
    line: 'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.',
  };
  const sbDefReply =
    'SENDBACK: S1 || CHANGE TO: CONCEDED LINKS: 0 -- Premise 6 is spared. || [L1] Mark 7:8 "ye hold the tradition of men" | [L3] Colossians 2:8 "after the tradition of men" | [L4] Because "ye hold the tradition of men" and "after the tradition of men" stand exhibited, Premise 6 is spared.';
  const adv3PreGate = runRereadAndGate(
    makeOutcome({
      raw_text: jDefMentionsChal,
      defense_standing: 'PROP-DEPENDENT',
      conceded_links: 1,
      challenge_standing: 'SELF-SUPPORTED',
      challenger_conceded_links: 0,
    }),
    [sbDefItem],
    sbDefReply,
    null,
    [],
    'ODV1-WY-ADV3',
    'panel',
    { rounds: wy5RoundsEarly, kjvMap: wy5KjvEarly },
  );
  const adv3StandingGates = adv3PreGate.gate_items.filter(
    g =>
      g.key === 'E-SCK|DEFENDER' ||
      (g.src === 'E-RECHK' && String(g.key || '').startsWith('E-RECHK|K-G7|')),
  );
  assert.equal(
    adv3StandingGates.length,
    1,
    `DEF-WY1-2: DEFENDER K-G7 prose mentioning CHALLENGE STANDING must still dedup to 1 Gate item, got: ${JSON.stringify(adv3PreGate.gate_items)}`,
  );
  const adv3TextAfterSb = jDefMentionsChal.replace(
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.',
    'CONCEDED LINKS: 0 -- Premise 6 is spared.',
  );
  const adv3BogusCure = gateEvaluateReply(
    adv3TextAfterSb,
    [adv3StandingGates[0]],
    `GATE: ${adv3StandingGates[0].gid} || CHANGE TO: DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1 -- Still mismatched mentioning CHALLENGE STANDING. || Keeps mismatch.`,
    {},
  );
  assert.equal(
    adv3BogusCure.res[0].cured,
    false,
    'DEF-WY1-2: uncured DEFENDER K-G7 mentioning CHALLENGE STANDING MUST fail closed (cured: false)',
  );

  // Empirical Run 21 replay on DR2, DR3, DR4 when present locally
  if (hasLocalRun21Files()) {
    const dr2Real = readRun21Text('defender_r2.txt');
    const dr3Real = readRun21Text('challenger_r3.txt');
    const dr4Real = readRun21Text('challenger_r4.txt');
    assert.deepEqual(checkG4905ConjugalL4Answer(dr2Real), [], 'Run 21 DR2 must produce 0 G4905 telemetry hits');
    assert.deepEqual(checkG4905ConjugalL4Answer(dr4Real), [], 'Run 21 DR4 must produce 0 G4905 telemetry hits');
    const dr3Matt = checkMatt12425JoinedSentence(dr3Real);
    for (const f of dr3Matt) {
      assert.ok(
        !f.answering_blocks.some(h => /LINK\s+6\b/i.test(h)),
        `Run 21 DR3 LINK 6 must NOT swallow P16 Matthew 1:18, got: ${JSON.stringify(f.answering_blocks)}`,
      );
    }
  }
});

// ============================================================================
// WY-6 (WALL-15421 B6): harvestSideGrants / extractGrantExcerpt long [L4] anchor
// ============================================================================

test('WY-6 (WALL-15421 B6): extractGrantExcerpt and harvestSideGrants anchor long [L4] lines around the matched grant sentence verbatim (Run 21 CR4 L65 -> G21)', () => {
  const cr4L65 =
    '[L4] The challenger says the covenant title runs beside a begotten son: "David begets and God names". In 1 Chronicles 28:6 the man is the one whose son it is: "Solomon thy son". In Matthew 1:20 the source is "of the Holy Ghost", and in Luke 1:35 the thing is "that holy thing". The covenant son of 2 Samuel 7:14 is one who "commit[s] iniquity" and is chastened, and the thing of Luke 1:35 is called "holy". I grant the covenant father-title. D2 rests on the source stated in Matthew 1:20, which is "of the Holy Ghost".';

  const exc = extractGrantExcerpt(cr4L65, 260);
  assert.ok(exc.length <= 260, `Excerpt must fit within 260 chars, got ${exc.length}: ${exc}`);
  assert.ok(
    exc.includes('I grant the covenant father-title.'),
    `Excerpt must preserve the full grant sentence, got: ${exc}`,
  );
  assert.ok(
    cr4L65.includes(exc),
    `Excerpt must remain a 100% contiguous verbatim substring of CR4 L65, got: ${exc}`,
  );

  // Length-preserving quote mask: earlier quoted "I grant" must NOT hijack anchor from later unquoted "I grant"
  const quotedThenOwn =
    '[L4] The opponent wrote "I grant nothing on this point" in opening prose, and spent more than two hundred characters arguing about secondary genealogical patterns across Matthew and Luke before moving on to the covenant title in Second Samuel chapter seven. I grant the covenant title stands alongside the begotten son.';
  const excQuoted = extractGrantExcerpt(quotedThenOwn, 260);
  assert.ok(
    excQuoted.includes('I grant the covenant title stands alongside the begotten son.'),
    `Length-preserving quote mask must anchor on the UNQUOTED grant, got: ${excQuoted}`,
  );
  assert.ok(quotedThenOwn.includes(excQuoted));

  // Wave Y v2 (`DEF-WY1-1` / `ADV-1`): `[DR2] "..."` followed later by another quote (`"of the Holy Ghost"`)
  // must NEVER swallow the unquoted own grant `"I grant the covenant father-title."` in between!
  const adv1BetweenQuotes =
    '[L4] In [DR2] "David begets and God names" the challenger pressed 1 Chronicles 28:6 and 2 Samuel 7:14 across more than two hundred characters of argument concerning the covenant son who commits iniquity and is chastened in contrast to Luke 1:35. I grant the covenant father-title. D2 rests on Matthew 1:20, which says "of the Holy Ghost".';
  const adv1Exc = extractGrantExcerpt(adv1BetweenQuotes, 260);
  assert.ok(adv1Exc.length <= 260);
  assert.ok(
    adv1Exc.includes('I grant the covenant father-title.'),
    `DEF-WY1-1: extractGrantExcerpt must not swallow grant between [DR2] "..." and later quote, got: ${adv1Exc}`,
  );
  assert.ok(adv1BetweenQuotes.includes(adv1Exc));
  const adv1Harvested = harvestSideGrants([['CR4', adv1BetweenQuotes]]);
  assert.equal(adv1Harvested.length, 1, `DEF-WY1-1: harvestSideGrants must harvest 1 grant, got: ${JSON.stringify(adv1Harvested)}`);
  assert.ok(adv1Harvested[0].text.includes('I grant the covenant father-title.'));

  // Negative control: quoted opponent grant ONLY must still NOT be harvested
  const quotedOnly = '[L4] The opponent stated in [DR2]: "I grant the covenant father-title." That does not answer D2.';
  assert.deepEqual(harvestSideGrants([['CR4', quotedOnly]]), []);

  // Empirical Run 21 CR4 replay when present locally
  if (hasLocalRun21Files()) {
    const cr4Real = readRun21Text('defender_r4.txt');
    const cr4Grants = harvestSideGrants([['CR4', cr4Real]]);
    const g21 = cr4Grants.find(g => g.text.includes('I grant the covenant father-title.'));
    assert.ok(
      g21,
      `Run 21 CR4 harvestSideGrants must preserve "I grant the covenant father-title." without clipping, got: ${JSON.stringify(cr4Grants.map(g => g.text))}`,
    );
    assert.ok(cr4Real.includes(g21.text), 'Harvested CR4 G21 excerpt must be a verbatim substring of CR4');
  }
});

// ============================================================================
// WY-7 (Wave Y v2 PART B — GAP-R1..R4): Oracle-ONLY Challenger C1..C4 Coaching Parity
// ============================================================================

test('WY-7 (GAP-R1..R4): Oracle Challenger C1..C4 receive full Defender-parity coaching while Plain C1..C4, Plain D1..D4, Oracle D1..D4, and locked C4_USER_TEMPLATE stay 100% untouched', () => {
  const args = {
    topic: 'Did Christ have a biological father?',
    dpos: 'the standard reading',
    cpos: "the record's reading",
    rounds: { CR1: 'D1 text', DR1: 'C1 text', CR2: 'D2 text', DR2: 'C2 text', CR3: 'D3 text', DR3: 'C3 text', CR4: 'D4 text' },
    extras: { presses: 'PRESSES THE DEFENDER MADE:\nP1 (LINK 1) Matthew 1:18 -- MEANS: "finding before union"' },
  };

  // Oracle Challenger C1..C4 carry all 4 new coaching blocks
  const c1O = buildRoundUserPrompt({ ...args, roundKey: 'C1', isOracle: true });
  assert.ok(c1O.includes(ORACLE_CHAL_C1_COACHING.trim()));
  assert.ok(c1O.includes('Full L1-L2-L3. Tag every claim.'));
  assert.ok(c1O.includes('ROUND LABELS:'));
  assert.ok(c1O.includes('OFFENSIVE SERVED-SIGHT OPENING.'));
  assert.ok(c1O.includes('DECLARED CHAIN'));

  const c2O = buildRoundUserPrompt({ ...args, roundKey: 'C2', isOracle: true });
  assert.ok(c2O.includes(ORACLE_CHAL_C2_COACHING.trim()));
  assert.ok(c2O.includes(ORACLE_CHAL_R2_NEW_SUPPORT_NOTE.trim()));
  assert.ok(!c2O.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), 'WALL-15422 G3: C2 must NOT use Defender ANSWER: block note');
  assert.ok(!c2O.includes("lay them in that link's ANSWER: block"), 'WALL-15422 G3: C2 must direct to PRESSED WITH:');
  assert.ok(c2O.includes('Tag every layer.'));
  assert.ok(c2O.includes('OFFENSIVE SERVED-SIGHT SEARCH.'));
  assert.ok(c2O.includes('PREMISE CHARGE FIDELITY (COMMITMENT 6).'));

  const c3O = buildRoundUserPrompt({ ...args, roundKey: 'C3', isOracle: true });
  assert.ok(c3O.includes(ORACLE_CHAL_C3_COACHING.trim()));
  assert.ok(c3O.includes(ORACLE_CHAL_R3_NEW_SUPPORT_NOTE.trim()));
  assert.ok(!c3O.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), 'WALL-15422 G3: C3 must use Challenger LINK/Answers note');
  assert.ok(c3O.includes('ROUND LABELS:'));
  assert.ok(c3O.includes('LINK 3 [premise 4]:'));
  assert.ok(c3O.includes('ANSWERS TO THE PRESSES (REQUIRED FORMAT ON ATTEMPT 1).'));
  assert.ok(c3O.includes('MEANS [CR3] <id>:'));
  assert.ok(c3O.includes('REPEATED-PRESS FRESHNESS.'));
  assert.ok(c3O.includes('COMPLETE CONTRASTS AND SERVED WITNESSES.'));

  const c4O = buildRoundUserPrompt({ ...args, roundKey: 'C4', isOracle: true });
  assert.ok(c4O.includes(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.trim()));
  assert.ok(c4O.includes('ZERO NEW VERSES -- DR1..DR3 ONLY'));
  assert.ok(c4O.includes('ANSWER AT THE PRESSED VERSE (FOR OPEN PRESSES ON YOUR OWN LINKS C1..Cm).'));
  assert.ok(c4O.includes('CLOSE COMPLETENESS AND DISCIPLINE.'));
  assert.ok(c4O.includes('INLINE KJV QUOTING IN EVERY CLOSING BLOCK (NO BARE REFERENCE-ONLY LISTS).'));
  assert.ok(c4O.includes('zero new presses, zero new premises, and zero charges or grades against D1..Dn'));
  assert.ok(!c4O.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), 'Oracle Challenger C4 must use ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE, not Defender note');
  assert.ok(!c4O.includes("that link's ANSWER: block"), 'WALL-15422 G3: C4 must NOT instruct Defender ANSWER: block');

  // WALL-15422 G6: REV50_CHAL_DD_DISCIPLINE DD-1 offensive chain pressing & DD-3 keystone alignment
  assert.ok(REV50_CHAL_DD_DISCIPLINE.includes("Press interlocking chains from your served rows against the defender's links"));
  assert.ok(REV50_CHAL_DD_DISCIPLINE.includes('aiming at the keystone Dn and the links it stands on -- defeating one isolated verse or term does not break the chain.'));

  // Plain Challenger C1..C4 receive ZERO Oracle coaching blocks (Rulings 382/383)
  for (const rk of ['C1', 'C2', 'C3', 'C4'] as const) {
    const plain = buildRoundUserPrompt({ ...args, roundKey: rk, isOracle: false });
    assert.ok(!plain.includes('ORACLE CHALLENGER'), `Plain ${rk} must never include ORACLE CHALLENGER coaching`);
    assert.ok(!/served\s+sight/i.test(plain), `Plain ${rk} must never mention served sights`);
    assert.ok(!plain.includes('REPEATED-PRESS FRESHNESS'), `Plain ${rk} must never include Oracle-only freshness block`);
  }

  // Oracle Defender D1..D4 and Plain Defender D1..D4 receive ZERO ORACLE_CHAL_* blocks
  for (const rk of ['D1', 'D2', 'D3', 'D4'] as const) {
    for (const isO of [true, false]) {
      const def = buildRoundUserPrompt({ ...args, roundKey: rk, isOracle: isO });
      assert.ok(!def.includes('ORACLE CHALLENGER'), `Defender ${rk} (isOracle=${isO}) must never carry Challenger coaching`);
    }
  }
  const d4O = buildRoundUserPrompt({ ...args, roundKey: 'D4', isOracle: true });
  assert.ok(d4O.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), 'Oracle Defender D4 must keep ORACLE_R4_CLOSE_RETENTION_NOTE intact');

  // Zero raw em/en dashes and zero hardcoded sight numbers/guard labels in all 6 new constants
  for (const blk of [
    ORACLE_CHAL_C1_COACHING,
    ORACLE_CHAL_C2_COACHING,
    ORACLE_CHAL_C3_COACHING,
    ORACLE_CHAL_R2_NEW_SUPPORT_NOTE,
    ORACLE_CHAL_R3_NEW_SUPPORT_NOTE,
    ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
  ]) {
    assert.ok(!/[\u2013\u2014]/.test(blk), 'No raw em/en dashes permitted');
    assert.ok(!/\b(?:Sight\s+\d+|DG-\d+|S-\d+)\b/i.test(blk), 'No hardcoded sight/guard numbers in round coaching');
  }
});

// ============================================================================
// WY-8 (Wave Y v2 PART B — GAP-SYS-1 & GAP-SYS-2): Oracle Challenger csys Adaptation
// ============================================================================

test('WY-8 (GAP-SYS-1 & GAP-SYS-2): Oracle Challenger csys fixes C4P DR1..DR3 trap, REV50_ORACLE9 role mismatch, hardcoded slots, and offensive Sight search with 0-byte change to Plain csys & Oracle Defender dsys', () => {
  const std = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n- DG-8: Joseph is father.',
    conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
    includeRev49SummaryTag: true,
  });
  // Plain Challenger csys exact byte lock
  assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9419);
  assert.equal(sha256_16(std.csys), '4ca698a297489964');
  // Oracle Defender dsys preserves REV50_ORACLE9 and Defender-side wording untouched
  assert.ok(std.dsys.includes(REV50_ORACLE9));
  assert.ok(std.dsys.includes('CR1 through CR3 and DR1 through DR3'));
  assert.ok(!std.dsys.includes('FOR EVERY OFFENSIVE PRESS AND DEFENSIVE ANSWER'));

  const swap = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n- DG-8: Joseph is father.',
    conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
    includeRev49SummaryTag: true,
  });
  // Plain Defender dsys stays 100% clean (Rulings 382/383)
  assert.ok(!swap.dsys.includes('DG-8') && !swap.dsys.includes('Sight 32'));
  assert.ok(!swap.dsys.includes('OFFENSIVE PRESS'));

  // GAP-SYS-1: C4P new-verse trap eliminated + REV50_ORACLE9 role fixed on Challenger Oracle csys
  assert.ok(!swap.csys.includes('DR1 through DR3 and CR1 through CR3'), 'C4P trap must be removed from Oracle Challenger csys');
  assert.ok(!swap.csys.includes('[CR1]-[CR3]'), 'C4P [CR1]-[CR3] trap must be removed from Oracle Challenger csys');
  assert.ok(swap.csys.includes('your rounds DR1 through DR3'), 'Oracle Challenger csys must enforce DR1..DR3 only for DR4');
  assert.ok(
    swap.csys.includes("Carry each charge into your Round 2 UNSUPPORTED-L4 PREMISES list (where it is graded)."),
    'REV50_ORACLE9 must route Challenger charges to Round 2 UNSUPPORTED-L4 PREMISES',
  );
  assert.ok(!swap.csys.includes('Carry each charge into the list of your link round.'));
  assert.ok(!swap.csys.includes('restate each one left unanswered in the GAPS LEFT OPEN form only.'));

  // GAP-SYS-2: Hardcoded Defender chain-slot numbers removed + offensive/defensive Sight search strengthened
  assert.ok(!swap.csys.includes('DR3 LINK 4') && !swap.csys.includes('CR3 LINK 4'));
  assert.ok(!swap.csys.includes('DR3 LINK 6') && !swap.csys.includes('CR3 LINK 6'));
  assert.ok(!swap.csys.includes('only in D3') && !swap.csys.includes('only in C3'));
  assert.ok(!swap.csys.includes('contested D1 knowing') && !swap.csys.includes('contested C1 knowing'));
  assert.ok(!swap.csys.includes('Round 2/3 UNSUPPORTED-L4 PREMISES'));
  assert.ok(swap.csys.includes('Round 2 UNSUPPORTED-L4 PREMISES'));
  assert.ok(swap.csys.includes('MEANS [CR3] P<k>:'));
  assert.ok(swap.csys.includes('SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY OFFENSIVE PRESS AND DEFENSIVE ANSWER'));
  // WALL-15422 G9: Oracle-only Challenger DISCIPLINE line (absent on Plain csys!)
  assert.ok(
    swap.csys.includes('A link honestly conceded as floating is DISCIPLINE, not defeat; a link whose footing you EXHIBIT stands as evidence.'),
    'WALL-15422 G9: Oracle Challenger csys must carry DISCIPLINE line',
  );
  assert.ok(
    !std.csys.includes('A link honestly conceded as floating is DISCIPLINE, not defeat'),
    'WALL-15422 G9: Plain Challenger csys must remain 9,419 B untouched',
  );

  // Wave Y v3 (`WALL-15430 Y-1` & `A2`): zero doubled-article phrases & DR1..DR3 fence parity on both Rev49 & Rev50 tags
  const swapRev50 = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n- DG-8: Joseph is father.',
    conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
    includeRev50SummaryTag: true,
  });
  for (const [label, csys] of [
    ['Rev49', swap.csys],
    ['Rev50', swapRev50.csys],
  ] as const) {
    assert.ok(
      !/\bthe\s+(?:same\s+)?the\b/i.test(csys),
      `Y-1 (${label}): rendered Oracle Challenger csys must contain zero doubled-article phrases ("the same the" / "the the")`,
    );
    assert.ok(
      !/\b(?:a\s+the|the\s+a|(?:corresponding|any)\s+the)\b/i.test(csys),
      `Y-1 (${label}): rendered Oracle Challenger csys must contain zero malformed article pairs`,
    );
    assert.ok(
      csys.includes('In the same DR3 LINK block and ANSWER: Matthew 1:18 block'),
      `Y-1 (${label}): expected clean "In the same DR3 LINK block and ANSWER: Matthew 1:18 block"`,
    );
    assert.ok(
      !csys.includes('In the same the corresponding DR3 LINK block'),
      `Y-1 (${label}): doubled-article text must not appear`,
    );
    assert.ok(
      csys.includes('not already cited in your rounds DR1 through DR3'),
      `A2 (${label}): CLOSE NEW-VERSE GUARD must end with "not already cited in your rounds DR1 through DR3"`,
    );
    assert.ok(
      !csys.includes('not already cited in rounds 1 to 3'),
      `A2 (${label}): bare "not already cited in rounds 1 to 3" must not appear`,
    );
    assert.ok(
      !/\brounds\s+1\s+to\s+3\b/i.test(csys),
      `A2 (${label}): zero unqualified "rounds 1 to 3" references may remain in rendered Oracle Challenger csys`,
    );
  }

  // Direct unit check on adaptOraclePromptForChallenger
  const adapted = adaptOraclePromptForChallenger(
    'Check CR1 through CR3 and DR1 through DR3; inside CR3 LINK 4 and in the same CR3 LINK 4 and CR3 LINK 6 avoid only in D3 and contested D1 knowing; Round 2/3 UNSUPPORTED-L4 PREMISES; remove any verse not already cited in rounds 1 to 3.',
  );
  assert.ok(adapted.includes('your rounds DR1 through DR3'));
  assert.ok(adapted.includes('inside the corresponding DR3 LINK block'));
  assert.ok(adapted.includes('in the same DR3 LINK block'));
  assert.ok(!/\bthe\s+(?:same\s+)?the\b/i.test(adapted));
  assert.ok(adapted.includes('any DR3 LINK block'));
  assert.ok(adapted.includes('only in another link'));
  assert.ok(adapted.includes('contested knowing from another link'));
  assert.ok(adapted.includes('Round 2 UNSUPPORTED-L4 PREMISES'));
  assert.ok(adapted.includes('not already cited in your rounds DR1 through DR3'));
});

// ============================================================================
// WY-9 (Wave Y v2 PART B — GAP-TEL-1, GAP-TEL-2, GAP-RETRY-1): Telemetry & Retry Parity
// ============================================================================

test('WY-9 (GAP-TEL-1, GAP-TEL-2, GAP-RETRY-1): C2 premise overreach telemetry, C4 DR1..DR3-only closeNewRefs, and C2B/C3B retry preservation guards', () => {
  // GAP-TEL-1: computeOraclePlyTelemetry catches Commitment 6 overreach on Oracle Challenger C2 (and NOT on C3)
  const cpTel = makeBaseCp({
    rounds: {
      CR1: '[L1] Matthew 1:18: "before they came together"\n[L3] Genesis 24:16: "damsel was very fair"',
      DR1: '[L1] Romans 1:3: "made of the seed of David according to the flesh"',
      CR2: 'Defender R2.',
      DR2: '[L1] Matthew 1:16: "Jacob begat Joseph"',
      CR3: 'Defender R3.',
      DR3: '[L1] Acts 2:30: "fruit of his loins"',
    },
  });
  const c2WithOverreach = [
    'Challenge body.',
    '',
    'UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: The defender claims Mary alone conceived with no human father whatsoever: "The child is of the Holy Ghost."',
    'PRESSED WITH:',
    'Romans 1:3 "made of the seed of David according to the flesh" -- MEANS: flesh is Davidic seed -- [L3] Acts 2:30 "fruit of his loins"',
    'PREMISE COUNT: 1',
  ].join('\n');
  const telC2 = computeOraclePlyTelemetry(cpTel, 'C2', c2WithOverreach, true);
  assert.ok(
    telC2.telemetryNote && telC2.telemetryNote.includes('cr3_overreach=1'),
    `GAP-TEL-1: Oracle Challenger C2 must emit cr3_overreach telemetry, got: ${telC2.telemetryNote}`,
  );
  // Plain Challenger C2 emits 0 Oracle telemetry
  const telC2Plain = computeOraclePlyTelemetry(cpTel, 'C2', c2WithOverreach, false);
  assert.equal(telC2Plain.telemetryNote, null);

  // GAP-TEL-2: Oracle Challenger C4 checks closeNewRefs against DR1..DR3 ONLY (CR1-only Genesis 24:16 IS flagged!)
  const c4CitingCr1Only = '[L1] Romans 1:3: "made of the seed of David"\n[L3] Genesis 24:16: "damsel was very fair"';
  const telC4 = computeOraclePlyTelemetry(cpTel, 'C4', c4CitingCr1Only, true);
  assert.ok(
    telC4.telemetryNote && telC4.telemetryNote.includes('close_new_verses=1 [Genesis 24:16]'),
    `GAP-TEL-2: Oracle Challenger C4 must flag CR1-only Genesis 24:16 as close_new_verses, got: ${telC4.telemetryNote}`,
  );
  // Contrast: Oracle Defender D4 citing CR1's Genesis 24:16 -> 0 new_in_close
  const telD4 = computeOraclePlyTelemetry(cpTel, 'D4', c4CitingCr1Only, true);
  assert.ok(
    !telD4.telemetryNote || !telD4.telemetryNote.includes('Genesis 24:16'),
    `Oracle Defender D4 may still cite CR1 Genesis 24:16, got: ${telD4.telemetryNote}`,
  );

  // WALL-15422 G7: Oracle Challenger C1..C3 emits list-only chal_attack_sights_laid=<k>/10 when DG-8 is active
  const cpDg8 = makeBaseCp({
    arsenal: { guards: [{ rule_num: 8 }], conclusions: [], tensions: [] } as unknown as DebateCheckpoint['arsenal'],
    rounds: cpTel.rounds,
  });
  const telC1Attack = computeOraclePlyTelemetry(
    cpDg8,
    'C1',
    '[L1] Romans 1:3: "made of the seed of David"\n[L3] 2 Samuel 7:12; Acts 2:30; Hebrews 7:14; Numbers 1:2',
    true,
  );
  assert.ok(
    telC1Attack.telemetryNote && telC1Attack.telemetryNote.includes('chal_attack_sights_laid=5/10'),
    `WALL-15422 G7: expected chal_attack_sights_laid=5/10, got: ${telC1Attack.telemetryNote}`,
  );
  assert.equal(telC1Attack.oracleReqTelemetry, null, 'WALL-15422 G7 telemetry is strictly list-only');
  // Plain Challenger C1 emits 0 attack telemetry
  assert.equal(
    computeOraclePlyTelemetry(cpDg8, 'C1', '[L1] Romans 1:3: "seed of David"', false).telemetryNote,
    null,
  );
  // Defender D1 emits 0 chal_attack_sights_laid
  const telD1Attack = computeOraclePlyTelemetry(cpDg8, 'D1', '[L1] Romans 1:3: "seed of David"', true);
  assert.ok(!telD1Attack.telemetryNote || !telD1Attack.telemetryNote.includes('chal_attack_sights_laid'));

  // GAP-RETRY-1: C2B preserves UNSUPPORTED-L4 PREMISES if retry drops it
  const c2RetryDropped = 'Fixed challenge body only without premise list.';
  const gC2 = guardRetryRoundReplacement('C2', c2WithOverreach, c2RetryDropped);
  assert.equal(gC2.preserved, true);
  assert.ok(gC2.text.includes('UNSUPPORTED-L4 PREMISES') && gC2.text.includes('PREMISE COUNT: 1'));

  // GAP-RETRY-1: C3B merges LINK prefix when retry returns only Answers to the presses
  const c3First = [
    'LINK 1: SUPPORTED -- seed of David',
    '[L1] Romans 1:3',
    'LINK 2: SUPPORTED -- fruit of loins',
    '[L1] Acts 2:30',
    '',
    'Answers to the presses',
    'MEANS [CR3] P1: "old answer"',
  ].join('\n');
  const c3RetryAnsOnly = 'Answers to the presses\nMEANS [CR3] P1: "finding before union"\n[L1] Matthew 1:18\n[L4] Answered.';
  const gC3Merge = guardRetryRoundReplacement('C3', c3First, c3RetryAnsOnly);
  assert.equal(gC3Merge.preserved, true);
  assert.ok(gC3Merge.text.includes('LINK 1: SUPPORTED') && gC3Merge.text.includes('LINK 2: SUPPORTED'));
  assert.ok(gC3Merge.text.includes('MEANS [CR3] P1: "finding before union"'));

  // GAP-RETRY-1: C3B appends preserved Answers to the presses if retry keeps LINKs but drops Answers to the presses
  const c3RetryLinksOnly = 'LINK 1: SUPPORTED -- revised\n[L1] Romans 1:3\nLINK 2: SUPPORTED -- revised\n[L1] Acts 2:30';
  const gC3KeepAns = guardRetryRoundReplacement('C3', c3First, c3RetryLinksOnly);
  assert.equal(gC3KeepAns.preserved, true);
  assert.ok(gC3KeepAns.text.includes('LINK 1: SUPPORTED -- revised') && gC3KeepAns.text.includes('Answers to the presses'));
});
