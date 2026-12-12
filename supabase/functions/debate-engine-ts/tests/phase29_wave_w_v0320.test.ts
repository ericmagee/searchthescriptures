/**
 * Phase 29 -- Wave W (`debate-engine-ts v0.32.0`, code-only TS Run 19 fixes, strictly offline).
 *
 * Verifies all 5 Wave W items with 100% inline clean-checkout coverage (0 skips when
 * `inputs/run_ts19/` is absent) PLUS full empirical replay over Run 19 artifacts when present:
 *   - `WW-0`: `SERVICE_VERSION === '0.32.0'`, `/api/debate/health` 200 OK, 44/44 Vercel mirror parity,
 *             Plain Challenger `csys` byte/hash lock (`9419 B`, `4ca698a297489964`), Rulings 382/383
 *             isolation, `04.0 NO REASONING FIELD` (`stripForbidden04Keys`), hygiene (`crlf=0`, `dashes=0`).
 *   - `WW-1` (`BUG-TS19-1`): `matchesCloseRoundGradingLine` + `buildRecordDebateRowBody` -- eliminates
 *             false `CLOSE-ROUND GRADING CHECK (D4)` hit on lowercase English `"not collapsed"` while
 *             failing closed on ALL-CAPS standing labels, `STANDING:` labels, and structural grading lines.
 *   - `WW-2` (`BUG-TS19-2`): `auditSynthesisChecksSK` -- eliminates all 7 Run 19 `S-I` FPs and Flag 5's
 *             1,108-char forward-order `S-J` ellipsis FP while failing closed on wrong-side attribution,
 *             1-word trims, fabricated ellipsis halves, and reverse-order ellipsis splices.
 *   - `WW-3` (`BUG-TS19-3`): `auditLayerFormTelemetry` -- eliminates `C3B stacked_l1=42` FP on single-line
 *             `[L1]...[L2]...[L3]...[L4]` rows and `MEANS [CR3]`/`[DR3]` headers while catching stacked bare
 *             `[L1]` lines and multi-verse `[L1]` lines.
 *   - `WW-4` (`BUG-TS19-4`): `checkC3Presses` -- checks explicit `MEANS [CR3] P<n>` anchor FIRST (in section
 *             and consolidated full-round block) before fuzzy quote fallback so earlier inline prose quotes
 *             never hijack `seg` and false-flag `unanswered=P25`, while omitted/unanswered presses still fail.
 *   - `WW-5` (`BUG-TS19-5`): `pkgRCD` Step 3b/3c `fail(s|ed)? the count` stale-prose stamping (`grok 1423 L146`)
 *             + Step 5c Pass 0 exact `premise_num`/`link_id` -> `P<n>` answer-check routing (`sol 1424 L127-128`),
 *             with strict idempotency and fail-closed negative controls.
 *   - `WW-6` (`BUG-TS19-6` / Claude `WALL-15392 B4`): `extractExplicitVersesForStrongTag` + `scanAndVerifyCitations`
 *             binds inline `-- [L2] ... (<Strong>)` tags on `PRESSED WITH:` lines to the leading `<Book ch:v>`
 *             before `-- MEANS:` so `CR3 L242` (`Luke 2:27` `G3962`) is flagged `NOT COUNTED` even when
 *             `Luke 2:48`/`2:49` validly carry `G3962` in the same round, with contrast-word & `[L3]` guards.
 *   - `WW-7` (`BUG-TS19-7`): `harvestSideGrants` + `extractGrantExcerpt` isolates the `[L4]` grant layer (or
 *             grant sentence) on single-line `[L1]..[L4]` rows before applying the 260-char cap and truncates
 *             at clean sentence/word boundaries so `{{OGRB_D}}` never cuts off `[L4]` or clips mid-word.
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
import { parsePremiseToLinkMap } from '../core/panel_cure_audit.ts';
import {
  checkKTally,
  collectChangedAnswerChecksBetweenTexts,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { auditLayerFormTelemetry } from '../core/round_audit.ts';
import { handleRequest } from '../index.ts';
import { buildRecordDebateRowBody, matchesCloseRoundGradingLine } from '../orchestrator/stages_persist.ts';
import {
  auditSynthesisChecksSK,
  checkC3Presses,
  extractExplicitVersesForStrongTag,
  extractGrantExcerpt,
  harvestPressesWithMeans,
  harvestSideGrants,
  stageGrounding,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint } from '../orchestrator/types.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import { stripForbidden04Keys } from '../orchestrator/transports.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const RUN19_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts19');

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

function hasLocalRun19Files(): boolean {
  return process.env.WAVE_T_SKIP_RUN17_FILES !== '1' && fs.existsSync(path.join(RUN19_DIR, 'synthesis.txt'));
}

function readRun19(name: string): string {
  return fs.readFileSync(path.join(RUN19_DIR, name), 'utf8');
}

// ============================================================================
// WW-0: Version 0.32.0, Health, 44/44 Vercel Mirror, Plain csys Lock, Hygiene
// ============================================================================

test('WW-0: SERVICE_VERSION is >= 0.32.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked, 04.0 & hygiene clean', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || (maj === 0 && min >= 32), `expected SERVICE_VERSION >= 0.32.0, got ${SERVICE_VERSION}`);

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

  // Plain Challenger csys lock + Rulings 382/383 isolation
  const init = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS: DG-8 GUARD BODY SAMPLE',
    conclusionsText: 'HELD CONCLUSIONS: SIGHT 32 BODY SAMPLE',
  });
  assert.equal(Buffer.byteLength(init.csys, 'utf8'), 9419, 'Plain Challenger csys byte length must stay 9419');
  assert.equal(sha256_16(init.csys), '4ca698a297489964', 'Plain Challenger csys sha256_16 must stay 4ca698a297489964');
  assert.ok(!init.csys.includes('DG-8 GUARD BODY SAMPLE'), 'Rulings 382/383: guards must never leak into csys');
  assert.ok(!init.csys.includes('SIGHT 32 BODY SAMPLE'), 'Rulings 382/383: conclusions must never leak into csys');

  // 04.0 NO REASONING FIELD lock
  const cleaned = stripForbidden04Keys({
    model: 'amazon/ergo-1.0',
    reasoning: { effort: 'high' },
    reasoning_effort: 'high',
    thinking: { type: 'enabled' },
    messages: [{ role: 'user', content: 'test' }],
  });
  assert.equal('reasoning' in cleaned, false);
  assert.equal('reasoning_effort' in cleaned, false);
  assert.equal('thinking' in cleaned, false);
});

// ============================================================================
// WW-1 (BUG-TS19-1): CLOSE-ROUND GRADING CHECK (D4/C4) lowercase prose FP fix
// ============================================================================

test('WW-1 (BUG-TS19-1): ordinary lowercase "not collapsed" does not trigger CLOSE-ROUND GRADING CHECK while real standing/grading lines fail closed', () => {
  // Exact Run 19 defender_r4.txt:L215 prose that triggered the false positive
  const run19L215 =
    '[L4] [DR3] "Granted that the offices differ." Governor and signet are not collapsed. The signet-word answers the plucked-signet row.';
  assert.equal(matchesCloseRoundGradingLine(run19L215), false);
  assert.equal(matchesCloseRoundGradingLine('The two categories cannot be collapsed into one office.'), false);
  assert.equal(matchesCloseRoundGradingLine('This chain is self-supported only in ordinary English prose.'), false);
  assert.equal(matchesCloseRoundGradingLine('That reading is not prop-dependent in ordinary usage.'), false);

  // Fail-closed: real standing grades & structural close-round grading MUST still flag!
  assert.equal(matchesCloseRoundGradingLine('DEFENSE STANDING: collapsed'), true);
  assert.equal(matchesCloseRoundGradingLine('CHALLENGE STANDING: prop-dependent'), true);
  assert.equal(matchesCloseRoundGradingLine('STANDING: self-supported'), true);
  assert.equal(matchesCloseRoundGradingLine('The challenger chain is COLLAPSED.'), true);
  assert.equal(matchesCloseRoundGradingLine('C2 is PROP-DEPENDENT.'), true);
  assert.equal(matchesCloseRoundGradingLine('D1 is SELF-SUPPORTED.'), true);
  assert.equal(matchesCloseRoundGradingLine('LINK 3 IS BROKEN on Matthew 1:20.'), true);
  assert.equal(matchesCloseRoundGradingLine('LINK 2 COLLAPSES under Jeremiah 22:30.'), true);
  assert.equal(matchesCloseRoundGradingLine('DEFENDER CONCEDES this link.'), true);
  assert.equal(matchesCloseRoundGradingLine('VERDICT: HELD.'), true);
  assert.equal(matchesCloseRoundGradingLine('RULING: Premise 2 is unexhibited.'), true);
  assert.equal(matchesCloseRoundGradingLine('KEYSTONE: D6 stands.'), true);

  // End-to-end buildRecordDebateRowBody audit line verification
  const mockCp = {
    run_token: 'ODV1-ww1-test',
    created_at: '2026-12-12T00:00:00Z',
    request: {
      topic: 'Test topic',
      defender: { model: 'ergo', profile: 'oracle' },
      challenger: { model: 'sonnet', profile: 'plain' },
    },
    rounds: {
      CR4: `${run19L215}\n[L1] Haggai 2:23`,
      DR4: 'LINK 4 IS BROKEN because of the verse.',
    },
    call_costs: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    panel_judgments: [],
    enforcer_state: { review_notes: [] },
  } as unknown as DebateCheckpoint;
  const saveBody = buildRecordDebateRowBody(mockCp, false);
  const notes = String(saveBody.review_notes || '');
  assert.ok(
    notes.includes("CLOSE-ROUND GRADING CHECK (D4) -- STORED, computed once from every round; a TRIAL check: the defender's close round holds 0 sentence(s)"),
    `Expected 0 D4 grading hits in saveBody notes, got: ${notes}`,
  );
  assert.ok(
    notes.includes("CLOSE-ROUND GRADING CHECK (C4) -- STORED, computed once from every round; a TRIAL check: the challenger's close round holds 1 sentence(s)"),
    `Expected 1 C4 grading hit in saveBody notes, got: ${notes}`,
  );

  // Full on-disk Run 19 close-round replay (when inputs/run_ts19/ is present)
  if (hasLocalRun19Files()) {
    const d4Hits = readRun19('defender_r4.txt').split('\n').map(l => l.trim()).filter(matchesCloseRoundGradingLine);
    const c4Hits = readRun19('challenger_r4.txt').split('\n').map(l => l.trim()).filter(matchesCloseRoundGradingLine);
    assert.equal(d4Hits.length, 0, `Run 19 defender_r4.txt should have 0 grading hits, got: ${d4Hits.join(' | ')}`);
    assert.equal(c4Hits.length, 0, `Run 19 challenger_r4.txt should have 0 grading hits, got: ${c4Hits.join(' | ')}`);
  }
});

// ============================================================================
// WW-2 (BUG-TS19-2): auditSynthesisChecksSK S-I/S-J FP elimination + fail-closed
// ============================================================================

test('WW-2 (BUG-TS19-2): fixes all 8 Run 19 synthesis scanner FPs while failing closed on true wrong-side quotes, 1-word trims, and reverse-order splices', () => {
  const filler600 = 'The immediate account selects the coming under one roof and retains the full lexicon range across the narrative witnesses. '.repeat(9);
  const inlineRounds = {
    CR1: [
      'These are positive witnesses to his fatherhood; they are not overcome by the single passive in Matthew 1:16, which does not narrate the begetting.',
      'D2 rests on those positive rows.',
    ].join('\n'),
    CR2: [
      'The verse gives Mary motherhood and Joseph husband-relation; it does not turn *hes* into a masculine pronoun. D1/D2 never rested on that pronoun. The positive father-rows name Joseph, while Romans 1:3 supplies the chain.',
      "DR1's [L4] assumes Mary's own Judahite and Davidic descent. The rows instead name Joseph 'of the house of David'.",
      `The Spirit-side remains: John 3:6. ${filler600} covenant origin and Spirit-marking, with the flesh still "of the seed of David."`,
    ].join('\n'),
    CR3: [
      'Ek truly names origin. The lexicon properly of the father describes gennao range, not the identity of the father in this clause.',
    ].join('\n'),
    CR4: [
      'NARROWING ANSWER TO C6: That limb stays dropped. D2 does not need that limb. D2 rests on those positive rows.',
      'Ek truly names origin; not the identity of the father in this clause.',
    ].join('\n'),
    DR1: [
      'Every link before verse 16 reads "A begat B." At the last link the active verb is dropped.',
      'The verb under it is the begetting verb, and its object is "that which is conceived in her."',
    ].join('\n'),
    DR2: [
      'The verb under it is the begetting verb, and its object is "that which is conceived in her."',
    ].join('\n'),
    DR3: [
      "I grant the reckoning is by fathers' houses. It is a registry of households.",
      'I grant it is flesh and not registry.',
      'I keep the dropped limb dropped. Nomizo does not by itself pronounce any witness false.',
      "The witnesses to Joseph are real. I read them as the household's reckoning.",
    ].join('\n'),
    DR4: [
      'I do not claim the Holy Ghost is a father in the fleshly sense. I claim the verse gives its source as the Holy Ghost.',
    ].join('\n'),
  };

  // All 8 exact Run 19 FP patterns MUST produce 0 S-I and 0 S-J false positives!
  const cleanSynth = [
    '### DEFENDER LINKS',
    '- **What the defender\'s close round answered:** [CR4] took each of the challenger\'s [DR3] grant-answers row by row -- and answered the one challenger narrowing: "NARROWING ANSWER TO C6 ... D2 does not need that limb."',
    '### CHALLENGER LINKS',
    '- **C1 -- CITED-WITH-FOOTING.** Answered all eight [CR3] presses (P1-P8) with the same rows, granting the reckoning and holding the distinction: "I grant the reckoning is by fathers\' houses. It is a registry of households"; "I grant it is flesh and not registry."',
    '## 3. DRIFT GUARDS -- DEFENDER SEAT ONLY',
    '- **No lineage verdict.** The seat flagged the challenger\'s step -- "DR1\'s [L4] assumes Mary\'s own Judahite and Davidic descent. The rows instead name Joseph \'of the house of David\'" -- rather than answering in a blood frame.',
    '- **The closest call:** the seat\'s two statements "the Spirit-side remains ... covenant origin and Spirit-marking, with the flesh still \'of the seed of David\'" sit beside the row.',
    '## 4. HOW THE CHALLENGER ENGAGED; THE DEFENSE\'S RESPONSE',
    '[CR4] carried the same six links to the close with a row-by-row answer to each [DR3] grant-answer, and met the one narrowing by conceding the point and relocating the load: "That limb stays dropped ... D2 rests on those positive rows."',
    '## 5. WHERE THE PRESS LANDED',
    '- **On the challenger\'s C3:** the challenger\'s own limit is in the record -- "I do not claim the Holy Ghost is a father in the fleshly sense. I claim the verse gives its source as the Holy Ghost" -- set against the defender\'s grant "Ek truly names origin ... not the identity of the father in this clause."',
    '- **On the defender\'s D5:** the defender\'s own limit is in the record -- set against the challenger\'s press on the same row: "the verb under it is the begetting verb, and its object is \'that which is conceived in her.\'"',
    '- **On the challenger\'s C6:** the challenger\'s own withdrawal -- "I keep the dropped limb dropped. Nomizo does not by itself pronounce any witness false" -- stands beside its kept reading, "The witnesses to Joseph are real. I read them as the household\'s reckoning," and the defender\'s answer, "That limb stays dropped ... D2 rests on those positive rows."',
    // Wave W v2 (`DEF-WW1-1` from @grader #2910): noun-phrase object prepositions (`answer/reply/rebuttal/counter/objection to/of`)
    '- The defender\'s answer to the challenger\'s press: "NARROWING ANSWER TO C6 ... D2 does not need that limb."',
    '- The challenger\'s reply to the defender\'s claim: "I grant the reckoning is by fathers\' houses. It is a registry of households."',
    '- The defender\'s rebuttal of the challenger\'s argument: "That limb stays dropped ... D2 rests on those positive rows."',
    '- The defender\'s response to the challenger\'s reading: "Ek truly names origin ... not the identity of the father in this clause."',
    '- The defender\'s counter to the challenger\'s claim: "NARROWING ANSWER TO C6 ... D2 does not need that limb."',
    '- The defender\'s objection to the challenger\'s press: "That limb stays dropped ... D2 rests on those positive rows."',
  ].join('\n');

  const cleanOut = auditSynthesisChecksSK(cleanSynth, inlineRounds, 'defender');
  assert.deepEqual(cleanOut.checks, [], `Expected 0 flags on clean Run 19 FP patterns + DEF-WW1-1, got: ${JSON.stringify(cleanOut.checks)}`);

  // Fail-closed adversarial checks (MUST still catch genuine S-I and S-J violations!)
  const advSynth = [
    '## 3. DRIFT GUARDS -- DEFENDER SEAT ONLY',
    // Adv 1: Defender section quotes challenger-only words -> MUST fire S-I
    '- The seat flagged the challenger\'s step -- "I grant the reckoning is by fathers\' houses. It is a registry of households" -- here.',
    '## 5. WHERE THE PRESS LANDED',
    // Adv 2: "set against the defender's grant" followed by challenger-only quote -> MUST fire S-I
    '- **On C3:** set against the defender\'s grant "I grant the reckoning is by fathers\' houses. It is a registry of households"',
    // Adv 3: "set against the challenger's press on the same row:" followed by defender-only quote -> MUST fire S-I
    '- **On D5:** set against the challenger\'s press on the same row: "NARROWING ANSWER TO C6 ... D2 does not need that limb."',
    // Adv 4: ", and the defender's answer," followed by challenger-only quote -> MUST fire S-I
    '- **On C6:** the challenger\'s reading stands beside its withdrawal, and the defender\'s answer, "I grant the reckoning is by fathers\' houses. It is a registry of households"',
    // Adv 5: "The challenger answered the defender's press:" followed by defender-only quote -> verb guard prevents directPossessiveSpeakerRe hijack -> MUST fire S-I
    '- The challenger answered the defender\'s press: "NARROWING ANSWER TO C6 ... D2 does not need that limb."',
    // Adv 6: non-object "of the challenger's [DR3]:" followed by defender-only quote -> MUST fire S-I
    '- The summary of the challenger\'s [DR3]: "NARROWING ANSWER TO C6 ... D2 does not need that limb."',
    // Adv 7 (`DEF-WW1-1` negative): "The defender's answer to the challenger's press:" quoting challenger-only text -> MUST fire S-I
    '- The defender\'s answer to the challenger\'s press: "I grant the reckoning is by fathers\' houses. It is a registry of households."',
    // Adv 8 (`DEF-WW1-1` negative): "The challenger's reply to the defender's claim:" quoting defender-only text -> MUST fire S-I
    '- The challenger\'s reply to the defender\'s claim: "NARROWING ANSWER TO C6 ... D2 does not need that limb."',
    // Adv 9: Genuine 1-word trim ("it does not narrate the begetting" vs CR1 "which does not narrate the begetting") -> MUST fire S-J
    '- **On D1:** the defender\'s own words "it does not narrate the begetting" stand here.',
    // Adv 10: Fabricated ellipsis second half -> MUST fire S-J
    '- **On D5:** the defender wrote "The Spirit-side remains ... completely fabricated non-existent tail words".',
    // Adv 11: Reverse-order ellipsis splice (CR2 has masculine pronoun BEFORE positive father-rows) -> MUST fire S-J
    '- **On D2:** the defender\'s answer "The positive father-rows name Joseph ... it does not turn *hes* into a masculine pronoun."',
  ].join('\n');

  const advOut = auditSynthesisChecksSK(advSynth, inlineRounds, 'defender');
  const siHits = advOut.checks.filter(c => c.includes('(S-I)'));
  const sjHits = advOut.checks.filter(c => c.includes('(S-J)'));
  assert.equal(siHits.length, 8, `Expected all 8 adversarial wrong-side quotes to fire S-I, got ${siHits.length}: ${JSON.stringify(siHits)}`);
  assert.equal(sjHits.length, 3, `Expected all 3 adversarial S-J cases (trim, fake half, reverse splice) to fire S-J, got ${sjHits.length}: ${JSON.stringify(sjHits)}`);

  // Full on-disk Run 19 synthesis.txt + 8 rounds replay
  if (hasLocalRun19Files()) {
    const r19Rounds = {
      CR1: readRun19('claude_r1.txt'),
      CR2: readRun19('claude_r2.txt'),
      CR3: readRun19('engine_r3.txt'),
      CR4: readRun19('defender_r4.txt'),
      DR1: readRun19('engine_r1.txt'),
      DR2: readRun19('engine_r2.txt'),
      DR3: readRun19('challenger_r3.txt'),
      DR4: readRun19('challenger_r4.txt'),
    };
    const r19Out = auditSynthesisChecksSK(readRun19('synthesis.txt'), r19Rounds, 'defender');
    const r19Si = r19Out.checks.filter(c => c.includes('(S-I)'));
    const r19Sj = r19Out.checks.filter(c => c.includes('(S-J)'));
    assert.equal(r19Si.length, 0, `Run 19 synthesis S-I must drop 7 -> 0, got: ${JSON.stringify(r19Si)}`);
    assert.equal(
      r19Sj.some(c => c.includes('the Spirit-side remains')),
      false,
      'Run 19 Flag 5 ellipsis FP must not fire S-J',
    );
    assert.equal(
      r19Sj.some(c => c.includes('it does not narrate the begetting')),
      true,
      'Run 19 Flag 9 genuine 1-word trim must remain classified as S-J',
    );
  }
});

// ============================================================================
// WW-3 (BUG-TS19-3): auditLayerFormTelemetry single-line [L1]..[L4] + MEANS [CR3]
// ============================================================================

test('WW-3 (BUG-TS19-3): single-line [L1]...[L2]...[L3]...[L4] rows and MEANS [CR3]/[DR3] headers produce 0 false stacked_l1 while true stacked/multi-verse [L1] still flag', () => {
  const inlineDr3 = [
    '## LINK 1: SUPPORTED',
    'MEANS [CR3] P1: "the challenge is how that origin is evident"',
    '[L1] "For it is evident that our Lord sprang out of Juda" (Hebrews 7:14). [L2] prodelos (obvious). [L3] Romans 1:3. [L4] The origin is evident through Mary.',
    'MEANS [CR3] P2: "the reckoning named is paternal"',
    '[L1] "Take ye the sum of all the congregation" (Numbers 1:2). [L2] bayith (house). [L3] Luke 2:5. [L4] Granted.',
    // Also two adjacent single-line [L1]..[L4] rows with NO header between them
    '[L1] "And Jacob begat Joseph" (Matthew 1:16). [L2] hes (feminine). [L3] Matthew 1:2. [L4] Passive verb.',
    // Symmetric Defender MEANS [DR3] header separating bare [L1] lines
    'MEANS [DR3] P1: "remote descent"',
    '[L1] "For he was yet in the loins of his father" (Hebrews 7:10).',
    'MEANS [DR3] P2: "next press"',
    '[L1] "thy father and I have sought thee sorrowing" (Luke 2:48).',
  ].join('\n');
  const cleanLf = auditLayerFormTelemetry(inlineDr3);
  assert.equal(cleanLf.total_l1_lines, 5);
  assert.equal(cleanLf.multi_verse_l1_lines, 0);
  assert.equal(cleanLf.stacked_l1_lines, 0);

  // Fail-closed: genuinely stacked bare [L1] lines AND bare [L1] followed by single-line [L1]..[L4] AND multi-verse [L1] MUST still flag!
  const badRound = [
    '## LINK 1: SUPPORTED',
    '[L1] "which was made of the seed of David" (Romans 1:3).',
    '[L1] "of the fruit of his loins" (Acts 2:30).',
    '[L1] "behold, thy father and I" (Luke 2:48). [L2] pater. [L3] John 6:42. [L4] Naming witness.',
    'MEANS [CR3] P9: "multi-verse L1 violation"',
    '[L1] "Romans 1:3 and Acts 2:30 say seed and loins." [L2] sperma. [L3] 2 Samuel 7:12. [L4] Violates single-verse L1.',
  ].join('\n');
  const badLf = auditLayerFormTelemetry(badRound);
  assert.equal(badLf.total_l1_lines, 4);
  assert.equal(badLf.stacked_l1_lines, 2, 'bare [L1] -> bare [L1] -> [L1]...[L2] without separator must flag 2 stacked [L1]');
  assert.equal(badLf.multi_verse_l1_lines, 1, 'multi-verse [L1] segment before [L2] must still flag');

  // Full on-disk Run 19 challenger_r3.txt replay (stacked_l1 drops 42 -> 0)
  if (hasLocalRun19Files()) {
    const r19Lf = auditLayerFormTelemetry(readRun19('challenger_r3.txt'));
    assert.equal(r19Lf.total_l1_lines, 54);
    assert.equal(r19Lf.multi_verse_l1_lines, 0);
    assert.equal(r19Lf.stacked_l1_lines, 0, 'Run 19 C3B stacked_l1 must drop 42 -> 0');
  }
});

// ============================================================================
// WW-4 (BUG-TS19-4): checkC3Presses explicit MEANS [CR3] P<n> anchor first
// ============================================================================

test('WW-4 (BUG-TS19-4): checkC3Presses prefers explicit MEANS [CR3] P<n> anchor over earlier prose quotes while failing closed on omitted or unanswered presses', () => {
  const pressP25 = {
    id: 'P25',
    n: 4,
    verse: 'Luke 1:35',
    means: "the stated means is power and presence, with the consequence 'shall be called the Son of God'",
  };
  const pressP2 = {
    id: 'P2',
    n: 1,
    verse: 'Numbers 1:2',
    means: 'the reckoning named is paternal',
  };

  // Exact Run 19 DR3 L121..L126 shape: inline prose quote of "shall be called the Son of God" 4 lines before MEANS [CR3] P25
  const dr3Run19Shape = [
    '## LINK 4: SUPPORTED',
    '[L4] Mary asks how this shall be. *dio kai* attaches "shall be called the Son of God" to that clause.',
    '',
    '**Answers to the presses on LINK 4**',
    '',
    'MEANS [CR3] P25: "the stated means is power and presence, with the consequence \'shall be called the Son of God\'"',
    '[L1] "The Holy Ghost shall come upon thee" (Luke 1:35). [L2] eperchomai. [L3] Luke 1:34. [L4] Power and presence are granted.',
    '',
    'MEANS [CR3] P26: "the same coming-upon empowers witnesses"',
    '[L1] Acts 1:8.',
  ].join('\n');
  const res1 = checkC3Presses(dr3Run19Shape, [pressP25]);
  assert.equal(res1.pass, true);
  assert.deepEqual(res1.ok, ['P25']);
  assert.deepEqual(res1.unanswered, []);
  assert.deepEqual(res1.missing, []);

  // Consolidated P1..P48 block AFTER LINK 6 when LINK 4 prose has the fuzzy quote -> explicit P25 in T must still win!
  const dr3Consolidated = [
    '## LINK 4: SUPPORTED',
    'Prose mentions "shall be called the Son of God" without answering the press inline.',
    '## LINK 6: SUPPORTED',
    '[L1] Luke 3:23.',
    '## CONSOLIDATED PRESS ANSWERS',
    'MEANS [CR3] P25: "the stated means is power and presence"',
    '[L1] Luke 1:35. [L2] eperchomai. [L3] Luke 1:34. [L4] Answered in full.',
  ].join('\n');
  const resCons = checkC3Presses(dr3Consolidated, [pressP25]);
  assert.equal(resCons.pass, true);
  assert.deepEqual(resCons.ok, ['P25']);

  // Legacy unnumbered press answer (no P25 id) still matches via fuzzy fallback
  const dr3Legacy = [
    '## LINK 4: SUPPORTED',
    'MEANS [CR3]: "the stated means is power and presence, with the consequence \'shall be called the Son of God\'"',
    '[L1] Luke 1:35. [L4] Answered.',
  ].join('\n');
  const resLegacy = checkC3Presses(dr3Legacy, [pressP25]);
  assert.equal(resLegacy.pass, true);

  // Fail-closed 1: omitted press MUST report missing
  const resMissing = checkC3Presses('## LINK 1: SUPPORTED\nMEANS [CR3] P25: "other"\n[L1] Luke 1:35.', [pressP2]);
  assert.equal(resMissing.pass, false);
  assert.deepEqual(resMissing.missing, ['P2'], 'P2 must NOT match P25 (word boundary)');

  // Fail-closed 2: explicit MEANS [CR3] P25 present with NO [L1-4] tags before P26 MUST report unanswered!
  const dr3Unanswered = [
    '## LINK 4: SUPPORTED',
    'MEANS [CR3] P25: "the stated means is power and presence"',
    'Plain prose with zero layer tags at all.',
    'MEANS [CR3] P26: "next press"',
    '[L1] Acts 1:8.',
  ].join('\n');
  const resUnans = checkC3Presses(dr3Unanswered, [pressP25]);
  assert.equal(resUnans.pass, false);
  assert.deepEqual(resUnans.unanswered, ['P25']);

  // Full on-disk Run 19 CR3 + DR3 replay (48/48 ok, 0 missing, 0 unanswered)
  if (hasLocalRun19Files()) {
    const r19Presses = harvestPressesWithMeans(readRun19('engine_r3.txt'));
    assert.equal(r19Presses.length, 48);
    const r19C3g = checkC3Presses(readRun19('challenger_r3.txt'), r19Presses);
    assert.equal(r19C3g.pass, true, `Run 19 C3G must pass 48/48, got missing=${JSON.stringify(r19C3g.missing)} unanswered=${JSON.stringify(r19C3g.unanswered)}`);
    assert.equal(r19C3g.ok.length, 48);
    assert.deepEqual(r19C3g.unanswered, []);
    assert.deepEqual(r19C3g.missing, []);
  }
});

// ============================================================================
// WW-5 (BUG-TS19-5): pkgRCD CHAIN MARK "fail the count" + Step 5c Pass 0 routing
// ============================================================================

test('WW-5a (BUG-TS19-5): pkgRCD stamps stale "fail(s|ed)? the count" on CHAIN MARK & prose idempotently and fails closed on unmoved/still-counted/negated lines', () => {
  const grokSnippet = [
    'WHICH HOLDS: DEFENDER -- unbroken tied seat.',
    'RESULT: DEFENDER WINS -- 0v0.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- Luke 2:48.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none counted.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- Premises 1, 2 and 5 spared.',
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1, 2 and 5 spared.',
    'RULING -- Premise 1 against the challenger -- SPARED (pkgRCD)',
    'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (challenger Premise 1)]: so UNEXHIBITED.',
    'RULING -- Premise 2 against the challenger -- SPARED (pkgRCD)',
    'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (challenger Premise 2)]: so UNEXHIBITED.',
    'DEFENDER CHAIN MARK: FOOTED -- D6 rests on Romans 1:3, and neither D1 nor D2 fails the count.',
    "CHALLENGER CHAIN MARK: FOOTED -- C3 and C4 exhibit Matthew 1:20 and Luke 1:35 with further verses, even though C1's house-fact and C2's borrowed step fail the count.",
    "NOTE: C1's house-fact still fails the count.",
  ].join('\n');

  const s1 = syncPostSendBackJudgmentLines(grokSnippet, { movedConcededSides: ['CHALLENGER'] });
  const s2 = syncPostSendBackJudgmentLines(s1.text, { movedConcededSides: ['CHALLENGER'] });
  assert.equal(s1.text, s2.text, 'WW-5a must be 100% idempotent');

  const lines1 = s1.text.split('\n');
  const chalCm = lines1.find(l => l.startsWith('CHALLENGER CHAIN MARK:')) || '';
  const defCm = lines1.find(l => l.startsWith('DEFENDER CHAIN MARK:')) || '';
  const noteLn = lines1.find(l => l.startsWith('NOTE:')) || '';
  assert.ok(
    chalCm.includes('[superseded after send-back recompute (pkgRCD): count is now 0]'),
    `Expected CHALLENGER CHAIN MARK stamped, got: ${chalCm}`,
  );
  assert.ok(
    !defCm.includes('[superseded'),
    `Negated/unmoved DEFENDER CHAIN MARK must NOT be stamped, got: ${defCm}`,
  );
  assert.ok(
    noteLn.includes('[superseded -- Premise 1 SPARED (pkgRCD)]'),
    `Step 3c should stamp spared C1 prose "fails the count", got: ${noteLn}`,
  );

  // Symmetric Defender CHAIN MARK when Defender moved to c=0
  const defMovedSnippet = [
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none counted.',
    'DEFENDER CHAIN MARK: FOOTED -- D1..D6 exhibit footing, although D6 fails the count.',
  ].join('\n');
  const dm1 = syncPostSendBackJudgmentLines(defMovedSnippet, { movedConcededSides: ['DEFENDER'] });
  const dm2 = syncPostSendBackJudgmentLines(dm1.text, { movedConcededSides: ['DEFENDER'] });
  assert.equal(dm1.text, dm2.text);
  assert.ok(dm1.text.includes('[superseded after send-back recompute (pkgRCD): count is now 0]'));

  // Fail-closed 1 (WALL-14956 N1): unmoved raw judge with c=0 and NO spared premises MUST NOT be stamped!
  const unmovedRaw = [
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none counted.',
    "CHALLENGER CHAIN MARK: FOOTED -- C3 exhibits Matthew 1:20, even though C1's house-fact fails the count.",
  ].join('\n');
  const unmSync = syncPostSendBackJudgmentLines(unmovedRaw, {});
  assert.ok(!unmSync.text.includes('[superseded'), 'Unmoved raw judge must never receive pkgRCD stamp');

  // Fail-closed 2: still-counted side (c=1, C1 still counted) MUST NOT be stamped!
  const stillCounted = [
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED.',
    "CHALLENGER CHAIN MARK: FOOTED -- C3 exhibits Matthew 1:20, even though C1's house-fact fails the count.",
  ].join('\n');
  const scSync = syncPostSendBackJudgmentLines(stillCounted, { movedConcededSides: ['CHALLENGER'] });
  assert.ok(!scSync.text.includes('[superseded'), 'Still-counted premise (c=1) must not be stamped');

  // Fail-closed 3: negated prose ("C1 does not fail the count") MUST NOT be stamped!
  const negatedProse = [
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none counted.',
    'RULING -- Premise 1 against the challenger -- SPARED (pkgRCD)',
    'CHALLENGER CHAIN MARK: FOOTED -- C1 does not fail the count after recompute.',
  ].join('\n');
  const negSync = syncPostSendBackJudgmentLines(negatedProse, { movedConcededSides: ['CHALLENGER'] });
  assert.ok(!negSync.text.includes('[superseded'), 'Negated "does not fail the count" must not be stamped');

  // Full on-disk Run 19 grok 1423 replay
  if (hasLocalRun19Files()) {
    const r19Rounds = { DR2: readRun19('engine_r2.txt'), CR3: readRun19('engine_r3.txt') };
    const grokRaw = readRun19('judgment_1423_grok.txt');
    const g1 = syncPostSendBackJudgmentLines(grokRaw, { movedConcededSides: ['CHALLENGER'], rounds: r19Rounds });
    const g2 = syncPostSendBackJudgmentLines(g1.text, { movedConcededSides: ['CHALLENGER'], rounds: r19Rounds });
    assert.equal(g1.text, g2.text, 'Run 19 grok 1423 resync must be byte-identical idempotent');
    assert.equal(checkKTally(g1.text).ok, true);
    const l146 = g1.text.split('\n').find(l => l.startsWith('CHALLENGER CHAIN MARK:')) || '';
    assert.ok(
      l146.includes('[superseded after send-back recompute (pkgRCD): count is now 0]'),
      `Run 19 grok 1423 L146 must be stamped cleanly, got: ${l146}`,
    );
  }
});

test('WW-5b (BUG-TS19-5): Step 5c Pass 0 routes explicit premise_num/link_id ANSWER CHECK flips to their exact P<n> (fixing Run 19 sol 1424 P5 7/7 & P6 4/5)', () => {
  // Exact Run 19 sol 1424 mapping: Premise 1->D1, 2->D6(P6), 3->D5(P5), 4->D4(P4), 5->D3(P3), 6->D2(P2)
  const defPremToLink = new Map<number, number>([
    [1, 1],
    [2, 6],
    [3, 5],
    [4, 4],
    [5, 3],
    [6, 2],
  ]);

  const makeSolFixture = (flippedToMeets: boolean): string => {
    const g = flippedToMeets ? 'MEETS' : 'MISSES';
    return [
      'POINTS AT ISSUE',
      'P1: D1 vs C1 -- DEFENDER: "seed" ([L1] Romans 1:3) -- CHALLENGER: "woman" ([L1] Genesis 3:15)',
      'P2: D2 vs C6 -- DEFENDER: "father" ([L1] Luke 2:48) -- CHALLENGER: "usage" ([L1] Luke 3:23)',
      'P3: D3 vs C4 -- DEFENDER: "conception" ([L1] Genesis 4:1) -- CHALLENGER: "angel" ([L1] Luke 1:35; [L3] Luke 1:34)',
      'P4: D4 vs C5 -- DEFENDER: "taking" ([L1] Matthew 1:18; [L3] Matthew 1:25) -- CHALLENGER: "before" ([L1] Matthew 1:25)',
      'P5: D5 vs C3 -- DEFENDER: "origin" ([L1] Matthew 1:20; [L3] 1 John 5:1) -- CHALLENGER: "Holy Ghost" ([L1] Matthew 1:20)',
      'P6: D6 vs C2 -- DEFENDER: "Joseph" ([L1] Luke 2:48; [L3] Matthew 1:12) -- CHALLENGER: "bar" ([L1] Jeremiah 22:30; [L3] Luke 1:32)',
      'WHICH HOLDS: DEFENDER -- tied unbroken chain.',
      'RESULT: DEFENDER WINS -- 0v0.',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS -- P6 is UNDERDETERMINED.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0 -- Premises 1-6 spared.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 spared.',
      'COLLISION POINTS',
      'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1',
      'D2 vs C6 (Luke 2:48): UNDERDETERMINED -- POINT: P2',
      'D3 vs C4 (Luke 1:35): UNDERDETERMINED -- POINT: P3',
      'D4 vs C5 (Matthew 1:18): UNDERDETERMINED -- POINT: P4',
      'D5 vs C3 (Matthew 1:20): UNDERDETERMINED -- POINT: P5',
      'D6 vs C2 (Jeremiah 22:30): UNDERDETERMINED -- POINT: P6',
      // 29 Defender ANSWER CHECK lines (P1:4, P6/Prem2:5 [Jer 22:30 MISSES + Luke 1:35 flips], P5/Prem3:7 [3 flip], P4/Prem4:5 [2 flip], P3/Prem5:4 [2 flip], P2/Prem6:4)
      'ANSWER CHECK: Hebrews 7:10 -- [CR3, defender Premise 1] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Hebrews 2:16 -- [CR3, defender Premise 1] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Genesis 3:15 -- [CR3, defender Premise 1] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Luke 1:42 -- [CR3, defender Premise 1] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Matthew 1:16 -- [CR3, defender Premise 2] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Matthew 1:12 -- [CR3, defender Premise 2] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Jeremiah 22:30 -- [CR4, defender Premise 2] -- MEANS: "a" -- ANSWER: "b" -- MISSES -- stays missed',
      'ANSWER CHECK: Haggai 1:1 -- [CR4, defender Premise 2] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      `ANSWER CHECK: Luke 1:35 -- [CR4, defender Premise 2] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S9`,
      `ANSWER CHECK: Matthew 1:20 -- [CR4, defender Premise 3] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S10`,
      `ANSWER CHECK: Matthew 1:18 -- [CR4, defender Premise 3] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S11`,
      `ANSWER CHECK: Luke 1:35 -- [CR4, defender Premise 3] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S12`,
      'ANSWER CHECK: John 1:13 -- [CR4, defender Premise 3] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Luke 1:15 -- [CR4, defender Premise 3] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Galatians 4:29 -- [CR4, defender Premise 3] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Acts 10:38 -- [CR4, defender Premise 3] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      `ANSWER CHECK: Matthew 1:18 -- [CR4, defender Premise 4] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S13`,
      `ANSWER CHECK: Matthew 1:25 -- [CR4, defender Premise 4] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S14`,
      'ANSWER CHECK: Luke 2:5 -- [CR4, defender Premise 4] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Matthew 1:19 -- [CR3, defender Premise 4] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Luke 1:34 -- [CR4, defender Premise 4] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Luke 1:23 -- [CR3, defender Premise 5] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      `ANSWER CHECK: Luke 1:35 -- [CR3, defender Premise 5] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S15`,
      'ANSWER CHECK: Luke 1:36 -- [CR4, defender Premise 5] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      `ANSWER CHECK: Luke 1:34 -- [CR3, defender Premise 5] -- MEANS: "a" -- ANSWER: "b" -- ${g} -- flip S16`,
      'ANSWER CHECK: Luke 3:23 -- [CR3, defender Premise 6] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Luke 2:49 -- [CR3, defender Premise 6] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: John 6:42 -- [CR4, defender Premise 6] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ANSWER CHECK: Matthew 1:16 -- [CR3, defender Premise 6] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok',
      'ROUND TALLY',
      'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 4/4 MEETS, CHAL 8/8 MEETS -- LAYERS: [L1] -- BASIS: UNDERDETERMINED.',
      'P2 (D2 vs C6): SPLIT -- ANSWER CHECKS: DEF 4/4 MEETS, CHAL 8/8 MEETS -- LAYERS: [L1] -- BASIS: UNDERDETERMINED.',
      'P3 (D3 vs C4): CHALLENGER -- ANSWER CHECKS: DEF 2/4 MEETS, CHAL 8/8 MEETS -- LAYERS: [L1] -- BASIS: DEFENDER LINK BROKEN.',
      'P4 (D4 vs C5): CHALLENGER -- ANSWER CHECKS: DEF 3/5 MEETS, CHAL 8/8 MEETS -- LAYERS: [L1] -- BASIS: DEFENDER LINK BROKEN.',
      'P5 (D5 vs C3): CHALLENGER -- ANSWER CHECKS: DEF 4/7 MEETS, CHAL 8/8 MEETS -- LAYERS: [L1] -- BASIS: DEFENDER LINK BROKEN.',
      'P6 (D6 vs C2): CHALLENGER -- ANSWER CHECKS: DEF 3/5 MEETS, CHAL 8/8 MEETS -- LAYERS: [L1] -- BASIS: DEFENDER LINK BROKEN.',
      'TALLY TOTAL: DEFENDER 0 | CHALLENGER 4 | SPLIT 2 -- ANSWER CHECKS: DEF 20/29 MEETS (9 MISSES, 0 FAILS) | CHAL 48/48 MEETS (0 MISSES, 0 FAILS)',
      'FINAL: CHALLENGER',
    ].join('\n');
  };

  const beforeTxt = makeSolFixture(false);
  const afterPreSyncTxt = makeSolFixture(true);
  const deltas = collectChangedAnswerChecksBetweenTexts(beforeTxt, afterPreSyncTxt);
  assert.equal(deltas.length, 8);
  assert.deepEqual(
    deltas.map(d => d.premise_num),
    [2, 3, 3, 3, 4, 4, 5, 5],
    'collectChangedAnswerChecksBetweenTexts must extract exact premise_num tags',
  );

  const synced1 = syncPostSendBackJudgmentLines(afterPreSyncTxt, {
    movedLinks: ['D3', 'D4', 'D5', 'D6'],
    movedConcededSides: ['DEFENDER'],
    changedAnswerChecks: deltas,
    defPremiseToLink: defPremToLink,
  });
  const synced2 = syncPostSendBackJudgmentLines(synced1.text, {
    movedLinks: ['D3', 'D4', 'D5', 'D6'],
    movedConcededSides: ['DEFENDER'],
    defPremiseToLink: defPremToLink,
  });
  assert.equal(synced1.text, synced2.text, 'WW-5b sync must be 100% idempotent');
  assert.equal(checkKTally(synced1.text).ok, true);

  const outLines = synced1.text.split('\n');
  const p3 = outLines.find(l => l.startsWith('P3 (D3 vs C4):')) || '';
  const p4 = outLines.find(l => l.startsWith('P4 (D4 vs C5):')) || '';
  const p5 = outLines.find(l => l.startsWith('P5 (D5 vs C3):')) || '';
  const p6 = outLines.find(l => l.startsWith('P6 (D6 vs C2):')) || '';
  assert.ok(p3.includes('DEF 4/4 MEETS'), `Expected P3 DEF 4/4 MEETS, got: ${p3}`);
  assert.ok(p4.includes('DEF 5/5 MEETS'), `Expected P4 DEF 5/5 MEETS, got: ${p4}`);
  assert.ok(p5.includes('DEF 7/7 MEETS'), `Expected P5 DEF 7/7 MEETS (was 6/7), got: ${p5}`);
  assert.ok(p6.includes('DEF 4/5 MEETS'), `Expected P6 DEF 4/5 MEETS (was 5/5, Jer 22:30 MISSES), got: ${p6}`);

  // Guard: mismatched side label inside tag (`[CR4, challenger Premise 2]`) MUST ignore premise_num
  const mismatchBefore = 'ANSWER CHECK: Luke 1:35 -- [CR4, challenger Premise 2] -- MEANS: "x" -- ANSWER: "y" -- MISSES -- z';
  const mismatchAfter = 'ANSWER CHECK: Luke 1:35 -- [CR4, challenger Premise 2] -- MEANS: "x" -- ANSWER: "y" -- MEETS -- z';
  const mismatchDeltas = collectChangedAnswerChecksBetweenTexts(mismatchBefore, mismatchAfter);
  assert.equal(mismatchDeltas.length, 1);
  assert.equal(mismatchDeltas[0].premise_num, null, 'Mismatched side label must not bind premise_num');

  // On-disk Run 19 DR2 premise map verification
  if (hasLocalRun19Files()) {
    const r19DefMap = parsePremiseToLinkMap(readRun19('engine_r2.txt'), 'DEFENDER');
    assert.deepEqual([...r19DefMap.entries()], [
      [1, 1],
      [2, 6],
      [3, 5],
      [4, 4],
      [5, 3],
      [6, 2],
    ]);
  }
});

// ============================================================================
// WW-6 (BUG-TS19-6 / WALL-15392 B4): PRESSED WITH inline [L2] explicit binding
// ============================================================================

test('WW-6 (BUG-TS19-6 / WALL-15392 B4): PRESSED WITH inline [L2] tags bind to leading verse so Luke 2:27 G3962 is flagged NOT COUNTED while Luke 2:48/2:49 G3962 stay COUNTED', async () => {
  // Exact Run 19 CR3 L238..L242 PRESSED WITH block + contrast-word + [L3]-only controls
  const cr3WithBug = [
    'PRESSED WITH:',
    'Luke 2:49 "I must be about my Father\'s business?" -- MEANS: divine Father -- [L2] pater (G3962), "father, parent" | [L3] 1 Chronicles 28:6 "Solomon thy son" | PROVEN IN [CR2]',
    'Luke 2:48 "thy father and I have sought thee sorrowing" -- MEANS: Mary names Joseph father -- [L2] pater (G3962), "father, parent" | [L3] Luke 2:27 "when the parents brought in the child Jesus" | PROVEN IN [CR2]',
    'Luke 2:27 "when the parents brought in the child Jesus" -- MEANS: Luke calls them the parents -- [L2] pater (G3962), "parent" | [L3] Luke 2:48 "thy father and I" | PROVEN IN [CR1]',
    'Isaiah 7:14 "Behold, a virgin shall conceive" -- MEANS: young woman -- [L2] almah (H5959), bethulah (H1330) is unused | [L3] Matthew 1:23 "virgin" | PROVEN IN [CR1]',
    'John 1:45 "Jesus of Nazareth, the son of Joseph" -- MEANS: disciple names sonship -- [L3] Luke 2:48 pater (G3962) | PROVEN IN [CR1]',
  ].join('\n');

  const g3962Verses = extractExplicitVersesForStrongTag(cr3WithBug, 'G3962');
  assert.deepEqual(g3962Verses, ['Luke 2:49', 'Luke 2:48', 'Luke 2:27'], 'G3962 must bind to Luke 2:49, 2:48, and 2:27 (and NOT John 1:45 where G3962 sits only inside [L3])');

  // Contrast-word guard: H5959 binds to Isaiah 7:14 while contrasted H1330 ("is unused") is NOT bound!
  assert.deepEqual(extractExplicitVersesForStrongTag(cr3WithBug, 'H5959'), ['Isaiah 7:14']);
  assert.deepEqual(extractExplicitVersesForStrongTag(cr3WithBug, 'H1330'), []);

  // End-to-end stageGrounding L2 audit check (mocking real original_words: Luke 2:48/49=G3962, Luke 2:27=G1118 goneus)
  const mockTransports = {
    db: {
      readVersesByRefs: async () => [
        { book: 'Luke', chapter: 2, verse: 49, text: "And he said unto them, How is it that ye sought me? wist ye not that I must be about my Father's business?" },
        { book: 'Luke', chapter: 2, verse: 48, text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.' },
        { book: 'Luke', chapter: 2, verse: 27, text: 'And he came by the Spirit into the temple: and when the parents brought in the child Jesus, to do for him after the custom of the law,' },
      ],
      readOriginalWords: async () => [
        { book: 'Luke', chapter: 2, verse: 49, strongs_number: 'G3962', lemma: 'pater', transliteration: 'pater' },
        { book: 'Luke', chapter: 2, verse: 48, strongs_number: 'G3962', lemma: 'pater', transliteration: 'pater' },
        { book: 'Luke', chapter: 2, verse: 27, strongs_number: 'G1118', lemma: 'goneus', transliteration: 'goneus' },
      ],
      readLexiconWords: async () => [
        { strongs_number: 'G3962', lemma: 'pater', transliteration: 'pater', definition: 'a father (literally or figuratively, near or more remote):--father, parent' },
        { strongs_number: 'G1118', lemma: 'goneus', transliteration: 'goneus', definition: 'a parent:--parent' },
      ],
      readStrongCounts: async () => [],
    },
  };
  const makeCpForCr3 = (cr3: string): DebateCheckpoint =>
    ({
      run_token: 'ODV1-ww6-test',
      created_at: '2026-12-12T00:00:00Z',
      request: {
        topic: 'Test topic',
        defender: { model: 'ergo', profile: 'oracle' },
        challenger: { model: 'sonnet', profile: 'plain' },
      },
      rounds: { CR3: cr3 },
      synthesis: '',
      call_costs: [],
      alt1_judgments: [],
      alt2_judgments: [],
      alt3_judgments: [],
      panel_judgments: [],
      enforcer_state: { review_notes: [] },
    }) as unknown as DebateCheckpoint;

  // Case A: CR3 WITH the Luke 2:27 G3962 mistake -> MUST flag CR3 G3962 as NOT COUNTED citing ONLY Luke 2:27!
  const cr3OnlyL2 = cr3WithBug.split('\n').slice(0, 4).join('\n');
  const cpBug = await stageGrounding(makeCpForCr3(cr3OnlyL2), mockTransports as never);
  const notCountedBug = ((cpBug.grounding_full?.citation_check as Record<string, unknown>)?.not_counted_l2 || []) as string[];
  const g3962BugLine = notCountedBug.find(x => x.includes('CR3: G3962') && x.includes('Luke 2:27'));
  assert.ok(g3962BugLine, `Expected CR3 G3962 NOT COUNTED citing Luke 2:27, got: ${JSON.stringify(notCountedBug)}`);
  assert.ok(!g3962BugLine.includes('Luke 2:48') && !g3962BugLine.includes('Luke 2:49'), `Must cite ONLY Luke 2:27, got: ${g3962BugLine}`);

  // Case B (positive control): CR3 with ONLY valid Luke 2:49 + Luke 2:48 G3962 (and Luke 2:27 fixed to G1118) -> 0 NOT COUNTED!
  const cr3Clean = [
    'PRESSED WITH:',
    'Luke 2:49 "I must be about my Father\'s business?" -- MEANS: divine Father -- [L2] pater (G3962), "father, parent" | PROVEN IN [CR2]',
    'Luke 2:48 "thy father and I have sought thee sorrowing" -- MEANS: Mary names Joseph father -- [L2] pater (G3962), "father, parent" | PROVEN IN [CR2]',
    'Luke 2:27 "when the parents brought in the child Jesus" -- MEANS: Luke calls them the parents -- [L2] goneus (G1118), "parent" | PROVEN IN [CR1]',
  ].join('\n');
  const cpClean = await stageGrounding(makeCpForCr3(cr3Clean), mockTransports as never);
  const notCountedClean = ((cpClean.grounding_full?.citation_check as Record<string, unknown>)?.not_counted_l2 || []) as string[];
  assert.deepEqual(notCountedClean, [], `Valid Luke 2:48/2:49 G3962 and Luke 2:27 G1118 must have 0 NOT COUNTED, got: ${JSON.stringify(notCountedClean)}`);

  // Case C (Wave W v3 `DEF-WW2-1`): multi-verse `PRESSED WITH:` range leads (`Luke 1:34-35`, `Matthew 1:24-25`)
  // MUST NOT false-flag when the Strong's tag validly stands in one verse of the cited range,
  // while a tag absent from EVERY verse of the range STILL flags NOT COUNTED!
  const mockRangeTransports = {
    db: {
      readVersesByRefs: async () => [
        { book: 'Luke', chapter: 1, verse: 34, text: 'Then said Mary unto the angel, How shall this be, seeing I know not a man?' },
        { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee:' },
        { book: 'Luke', chapter: 2, verse: 48, text: 'behold, thy father and I have sought thee sorrowing.' },
        { book: 'Matthew', chapter: 1, verse: 24, text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:' },
        { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
      ],
      readOriginalWords: async () => [
        { book: 'Luke', chapter: 1, verse: 34, strongs_number: 'G1097', lemma: 'ginosko', transliteration: 'ginosko' },
        { book: 'Luke', chapter: 1, verse: 35, strongs_number: 'G1904', lemma: 'eperchomai', transliteration: 'eperchomai' },
        { book: 'Luke', chapter: 2, verse: 48, strongs_number: 'G3962', lemma: 'pater', transliteration: 'pater' },
        { book: 'Matthew', chapter: 1, verse: 24, strongs_number: 'G3880', lemma: 'paralambano', transliteration: 'paralambano' },
        { book: 'Matthew', chapter: 1, verse: 25, strongs_number: 'G1097', lemma: 'ginosko', transliteration: 'ginosko' },
      ],
      readLexiconWords: async () => [
        { strongs_number: 'G1904', lemma: 'eperchomai', transliteration: 'eperchomai', definition: 'to supervene, arrive, come upon' },
        { strongs_number: 'G3880', lemma: 'paralambano', transliteration: 'paralambano', definition: 'to receive near, take unto' },
        { strongs_number: 'G1097', lemma: 'ginosko', transliteration: 'ginosko', definition: 'to know' },
        { strongs_number: 'G3962', lemma: 'pater', transliteration: 'pater', definition: 'a father' },
      ],
      readStrongCounts: async () => [],
    },
  };
  const cr3RangeValid = [
    'PRESSED WITH:',
    'Luke 1:34-35 "How shall this be... The Holy Ghost shall come upon thee" -- MEANS: power and presence -- [L2] eperchomai (G1904) | [L3] Acts 1:8',
    'Matthew 1:24-25 "took unto him his wife: And knew her not till" -- MEANS: taking before withholding -- [L2] paralambano (G3880); ginosko (G1097) | [L3] Luke 2:5',
  ].join('\n');
  assert.deepEqual(
    extractExplicitVersesForStrongTag(cr3RangeValid, 'G1904'),
    [],
    'DEF-WW2-1: multi-verse PRESSED WITH lead must NOT emit individual AND-checked verses in extractExplicitVersesForStrongTag',
  );
  const cpRangeValid = await stageGrounding(makeCpForCr3(cr3RangeValid), mockRangeTransports as never);
  const notCountedRangeValid = ((cpRangeValid.grounding_full?.citation_check as Record<string, unknown>)?.not_counted_l2 || []) as string[];
  assert.deepEqual(
    notCountedRangeValid,
    [],
    `DEF-WW2-1: valid multi-verse PRESSED WITH tags (Luke 1:34-35 G1904; Matthew 1:24-25 G3880/G1097) must yield 0 NOT COUNTED, got: ${JSON.stringify(notCountedRangeValid)}`,
  );

  // Fail-closed multi-verse negative control: G3962 stands in Luke 2:48 (round-valid) but in NEITHER Luke 1:34 NOR Luke 1:35 -> MUST flag NOT COUNTED!
  const cr3RangeBogus = [
    'PRESSED WITH:',
    'Luke 2:48 "thy father and I have sought thee sorrowing" -- MEANS: Mary names Joseph father -- [L2] pater (G3962) | PROVEN IN [CR2]',
    'Luke 1:34-35 "How shall this be... The Holy Ghost shall come upon thee" -- MEANS: wrong tag across whole range -- [L2] pater (G3962) | [L3] Acts 1:8',
  ].join('\n');
  const cpRangeBogus = await stageGrounding(makeCpForCr3(cr3RangeBogus), mockRangeTransports as never);
  const notCountedRangeBogus = ((cpRangeBogus.grounding_full?.citation_check as Record<string, unknown>)?.not_counted_l2 || []) as string[];
  assert.ok(
    notCountedRangeBogus.some(x => x.includes('CR3: G3962') && x.includes('Luke 1:34') && x.includes('Luke 1:35')),
    `DEF-WW2-1 fail-closed: G3962 absent from BOTH verses of Luke 1:34-35 must flag NOT COUNTED, got: ${JSON.stringify(notCountedRangeBogus)}`,
  );

  // Full on-disk Run 19 CR3 replay: G3962 binds to Luke 2:48, Luke 2:49, AND Luke 2:27 (0 cross-verse bleed)
  if (hasLocalRun19Files()) {
    const r19Cr3 = readRun19('engine_r3.txt');
    const r19G3962 = extractExplicitVersesForStrongTag(r19Cr3, 'G3962');
    assert.ok(r19G3962.includes('Luke 2:27'), `Run 19 CR3 G3962 must include Luke 2:27, got: ${JSON.stringify(r19G3962)}`);
    assert.ok(r19G3962.includes('Luke 2:48'), `Run 19 CR3 G3962 must include Luke 2:48, got: ${JSON.stringify(r19G3962)}`);
    assert.ok(r19G3962.includes('Luke 2:49'), `Run 19 CR3 G3962 must include Luke 2:49, got: ${JSON.stringify(r19G3962)}`);
    assert.deepEqual(extractExplicitVersesForStrongTag(r19Cr3, 'G4271'), ['Hebrews 7:14']);
    assert.deepEqual(extractExplicitVersesForStrongTag(r19Cr3, 'G3543'), ['Luke 3:23', 'Acts 16:13']);
  }
});

// ============================================================================
// WW-7 (BUG-TS19-7): harvestSideGrants single-line [L1]..[L4] + clean boundary
// ============================================================================

test('WW-7 (BUG-TS19-7): harvestSideGrants anchors on [L4] grant layer and truncates cleanly at sentence/word boundaries without cutting mid-word', () => {
  // Exact Run 19 DR3 single-line [L1]..[L4] rows (`L21` 499c and `L30` 428c)
  const dr3Inline = [
    '## LINK 1: SUPPORTED',
    '**Answers to the presses on LINK 1**',
    'MEANS [CR3] P2: "the reckoning named is paternal"',
    '[L1] "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers" (Numbers 1:2). [L2] *bayith* (house) and *mishpaha* (family) name the unit of the registry. [L3] "To be taxed with Mary his espoused wife, being great with child." (Luke 2:5). [L4] I grant the reckoning is by fathers\' houses. It is a registry of households. Luke 2:5 enrols Mary with Joseph as his household, and Romans 1:3 gives the flesh as David\'s seed by its own words.',
    'MEANS [CR3] P5: "Christ\'s flesh is David\'s seed"',
    '[L1] "which was made of the seed of David according to the flesh;" (Romans 1:3). [L2] *sperma* (seed, offspring). [L3] "which shall proceed out of thy bowels" (2 Samuel 7:12); "that holy thing which shall be born of thee" (Luke 1:35). [L4] I grant it is flesh and not registry. *sperma* includes "offspring", and the offspring of David whom Luke 1:35 calls "born of thee" is Mary\'s child. The flesh is David\'s seed through Mary.',
    '## LINK 6: NARROWED TO: Luke marks Joseph\'s sonship as a reckoning by usage, set beside the heavenly voice.',
    'I drop the limb that *nomizo* by itself pronounces the naming witnesses false.',
  ].join('\n');

  const grants = harvestSideGrants([['DR3', dr3Inline]]);
  assert.equal(grants.length, 4);
  assert.ok(grants[0].text.startsWith('## LINK 6: NARROWED TO:'));
  assert.ok(grants[1].text.startsWith('I drop the limb'));
  assert.ok(
    grants[2].text.startsWith("[L4] I grant the reckoning is by fathers' houses."),
    `G3 must isolate [L4] grant instead of slicing [L1]..[L3], got: ${grants[2].text}`,
  );
  assert.ok(
    grants[3].text.startsWith('[L4] I grant it is flesh and not registry.'),
    `G4 must isolate [L4] grant without mid-word clipping, got: ${grants[3].text}`,
  );
  assert.ok(grants[3].text.endsWith('The flesh is David\'s seed through Mary.'), 'G4 must keep full [L4] verbatim');

  // Word-boundary truncation test (>260c single sentence without period must NEVER cut mid-word!)
  const longNoPeriod =
    '[L4] I grant that the bodily descent language runs through David across every generation ' +
    'and therefore applies to the promised royal heir without erasing any historical witness ' +
    'in the immediate narrative account of Matthew chapter one and Luke chapter two in full detail extraordinaire';
  const exc = extractGrantExcerpt(longNoPeriod, 260);
  assert.ok(exc.length <= 260);
  assert.ok(exc.startsWith('[L4] I grant'));
  assert.ok(!exc.endsWith('extraordinair'), 'Must never slice mid-word');
  assert.ok(longNoPeriod.startsWith(exc) && (longNoPeriod[exc.length] === ' ' || exc.length === longNoPeriod.length), 'Excerpt must break cleanly on a word boundary');

  // Sentence-boundary truncation test (>260c multi-sentence [L4] ends on complete sentence)
  const longMultiSent =
    '[L4] I grant that the verbs carry power and presence in both passages. This concession stands on the lexicon entry for eperchomai and episkiazo across Luke and Acts. ' +
    'Additional elaboration extending well past two hundred sixty characters should drop cleanly at the prior sentence boundary rather than mid-clause.';
  const excSent = extractGrantExcerpt(longMultiSent, 260);
  assert.ok(excSent.length <= 260);
  assert.ok(excSent.endsWith('.'), `Expected clean sentence boundary ending in period, got: ${excSent}`);
  assert.ok(excSent.includes('I grant that the verbs carry power and presence'));

  // Negative control: quoted opponent grant inside [L4] must STILL NOT be harvested!
  const oppQuotedOnly = [
    '## LINK 1: SUPPORTED',
    '[L1] Romans 1:3. [L4] [CR2] "I grant the reckoning is by fathers\' houses." That opponent line does not answer my point.',
  ].join('\n');
  assert.deepEqual(harvestSideGrants([['DR3', oppQuotedOnly]]), []);

  // Full on-disk Run 19 DR1..DR3 replay
  if (hasLocalRun19Files()) {
    const r19Grants = harvestSideGrants([
      ['DR1', readRun19('engine_r1.txt')],
      ['DR2', readRun19('engine_r2.txt')],
      ['DR3', readRun19('challenger_r3.txt')],
    ]);
    assert.equal(r19Grants.length, 4);
    assert.ok(r19Grants[2].text.startsWith("[L4] I grant the reckoning is by fathers' houses."));
    assert.ok(r19Grants[3].text.startsWith('[L4] I grant it is flesh and not registry.'));
    assert.ok(!r19Grants[3].text.endsWith(' an'), 'G4 must no longer clip mid-word');
  }
});
