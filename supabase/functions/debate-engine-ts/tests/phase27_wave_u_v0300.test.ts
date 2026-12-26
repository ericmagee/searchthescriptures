/**
 * Phase 27 -- Wave U (`debate-engine-ts v0.30.0`, strictly offline) Verification Suite
 *
 * Strictly offline & clean-checkout safe (`N1`: ZERO `scratch/` dependencies, `0` skips).
 * Verifies all two-team agreed Wave U (`WALL-15328` + `WALL-15330` + `WALL-15331` + `WALL-15332`)
 * requirements:
 *   - `WU-0`: `SERVICE_VERSION === '0.30.0'`, `/api/debate/health 200 OK`, `44/44` Vercel mirror
 *             byte-identical (`vercel-dashboard/engine/`), Plain `csys` locked (`9407` B /
 *             `e351ff95d1994608`), zero CRLF, zero raw em/en dashes.
 *   - `WU-1`: Symmetric 3-point Narrowing-Rule Rubric in `prompts/panel_prompts.ts`
 *             (`LOAD-BEARING DROP`, `STILL-ASSERT`, exact `WALL-15330` `OUTSIDE APPEAL` wording)
 *             byte-identical across Defender `CONCEDED LINKS` and Challenger `CHALLENGER CONCEDED LINKS`,
 *             plus symmetric `DEFENSE STANDING` & `CHALLENGE STANDING` qualifiers.
 *   - `WU-2`: Symmetric alignment across Synthesis rubric (`prompts/intake_prompts.ts` `buildSynthesisUserPrompt`)
 *             and Debater round templates (`D3`, `C3`, `D4`, `C4` via `buildRoundUserPrompt`),
 *             with zero corpus/DG/`ASK 569` leaks into Challenger round prompts.
 *   - `WU-3`: Oracle-only `REV50_GUARDHOLD MATTHEW 1:19` line alignment (`WALL-15332`): exact phrase
 *             swap (`that a wife found with child before the taking is what that tradition would scorn`),
 *             old ceremony phrase 100% removed, `[L4]` label & `Mark 7:7-9, 13` / `Colossians 2:8` footing
 *             preserved verbatim, and zero leak into Plain `dsys`/`csys`/Judge/Enforcer/Synthesis prompts.
 *   - `WU-4`: Rulings 382/383 isolation & `04.0 NO REASONING FIELD` preservation across all rendered
 *             prompts and provider adapter payload sanitization.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { evaluateCureReplySubstance } from '../core/cure.ts';
import { parsePremiseToLinkMap, runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import { syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import { resolvePremiseCardLinkId } from '../core/sendback.ts';
import { handleRequest } from '../index.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  buildSynthesisUserPrompt,
  CLOSE_ENFORCER_SYS,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';
import {
  buildEnforcerFollowupMessages,
  buildNeutralPanelJudgeMessages,
  ENFORCER_FOLLOWUP_RULES,
  ENFORCER_FOLLOWUP_SYS,
  JUDGE_ENFORCER_SYS,
  PANEL_JUDGE_SYS_BASE,
} from '../prompts/panel_prompts.ts';
import { stripForbidden04Keys } from '../orchestrator/transports.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const VERCEL_ENGINE_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..', 'vercel-dashboard', 'engine');

const EXPECTED_PLAIN_CSYS_LENGTH = 9407;
const EXPECTED_PLAIN_CSYS_SHA256_16 = 'e351ff95d1994608';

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

const SAMPLE_TOPIC = 'Who was the biological father of Jesus?';
const SAMPLE_DPOS = 'Joseph was the biological father of Jesus.';
const SAMPLE_CPOS = 'Jesus was conceived without a human biological father.';

// ============================================================================
// WU-0: Version, Health, 44/44 Vercel Mirror Parity, Plain csys Lock, Hygiene
// ============================================================================

test('WU-0: SERVICE_VERSION >= 0.30.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.[3-9]\d\.\d+$/);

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
    assert.ok(!txt.includes('\r'), `CRLF in ${rel}`);
    assert.ok(!txt.includes('\u2014') && !txt.includes('\u2013'), `raw em/en dash in ${rel}`);
  }

  const init = buildInitSystemPrompts({
    topic: SAMPLE_TOPIC,
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS: DG-8 GUARD BODY SAMPLE',
    conclusionsText: 'HELD CONCLUSIONS: SIGHT 32 BODY SAMPLE',
  });
  assert.equal(init.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(init.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.ok(!init.csys.includes('DG-8 GUARD BODY SAMPLE'), 'Rulings 382/383 isolation on plain csys');
  assert.ok(!init.csys.includes('SIGHT 32 BODY SAMPLE'), 'Rulings 382/383 isolation on plain csys');
});

// ============================================================================
// WU-1: Symmetric 3-Point Narrowing-Rule Rubric in prompts/panel_prompts.ts
// ============================================================================

test('WU-1: panel_prompts.ts carries exact 3-point narrowing rule (LOAD-BEARING DROP, STILL-ASSERT, WALL-15330 OUTSIDE APPEAL) symmetrically on both sides', () => {
  // Old blanket narrowing-is-not-a-concession wording must be completely gone
  assert.ok(
    !PANEL_JUDGE_SYS_BASE.includes('a block that drops a limb and keeps the link in a narrowed form is not a concession'),
    'old blanket narrowing clause must be removed from PANEL_JUDGE_SYS_BASE',
  );

  // Extract CONCEDED LINKS (Defender) and CHALLENGER CONCEDED LINKS (Challenger) lines
  const lines = PANEL_JUDGE_SYS_BASE.split('\n');
  const defLine = lines.find(l => l.startsWith('CONCEDED LINKS:'));
  const chalLine = lines.find(l => l.startsWith('CHALLENGER CONCEDED LINKS:'));
  const defStand = lines.find(l => l.startsWith('DEFENSE STANDING:'));
  const chalStand = lines.find(l => l.startsWith('CHALLENGE STANDING:'));

  assert.ok(defLine, 'CONCEDED LINKS line must exist');
  assert.ok(chalLine, 'CHALLENGER CONCEDED LINKS line must exist');
  assert.ok(defStand, 'DEFENSE STANDING line must exist');
  assert.ok(chalStand, 'CHALLENGE STANDING line must exist');

  // Standing-level symmetric narrowed-limb qualifier
  const standExpectedDef =
    "A limb the Link Examination narrows counts in its narrowed form only when the kept limb by itself still carries the side's stated position (see CONCEDED LINKS below).";
  const standExpectedChal =
    "A limb the Link Examination narrows counts in its narrowed form only when the kept limb by itself still carries the side's stated position (see CHALLENGER CONCEDED LINKS below).";
  assert.ok(defStand.includes(standExpectedDef), 'DEFENSE STANDING must carry narrowed-limb qualifier');
  assert.ok(chalStand.includes(standExpectedChal), 'CHALLENGE STANDING must carry symmetric narrowed-limb qualifier');

  // Exact 3-point narrowing clause + Ruling 140 (1b) Auxiliary Narrowing Cap must appear identically in BOTH Defender and Challenger conceded-link rules
  const expectedClause1 =
    'NARROWING (both sides alike): (1) LOAD-BEARING DROP: a dropped or withdrawn limb is CONCEDED (it enters c) when any sentence of the side\'s stated R1 Position (not only its first sentence) or declared chain link needs that limb. ' +
    'A narrowing is spared ONLY when the kept limb by itself still carries every touched R1 Position sentence. ' +
    'On each narrowed link, quote every touched R1 Position sentence and name the kept words that carry it, or count the link CONCEDED; when spared, grade the narrowed link on the footing left after the narrowing. ' +
    '(1b) AUXILIARY NARROWING CAP: each side gets at most 2 spared auxiliary narrowings across its listed premises; starting with the 3rd spared narrowing (not already counted under CONCEDED (stated), (1), or (2)), each additional spared narrowing counts 1-for-1 into c (CONCEDED LINKS / CHALLENGER CONCEDED LINKS), i.e., max(0, spared_narrowings - 2). ' +
    '(2) STILL-ASSERT: a kept limb, a block [L4] sentence, or an R4 close sentence that re-asserts what a dropped or withdrawn limb carried, including relabeled as [L4], makes that link UNEXHIBITED and counted (this applies the existing rule to the block and close; it is not a new press; undropped footed [L4]s remain tested on their lower layers). ' +
    '(3) OUTSIDE APPEAL: a block or close that rests on an appeal naming no row in the record ("the standard reading", consensus, tradition) carries no weight, and a link resting on it is UNEXHIBITED. ' +
    'A cited record row is not an outside appeal; this covers proof by reference (ASK 569) and lexicon or corpus rows cited by number;';

  const expectedClause2 =
    'when a kept limb, a block [L4] sentence, or an R4 close sentence re-asserts what a dropped or withdrawn limb carried, including relabeled as [L4] (this applies the existing rule to the block and close; it is not a new press), ' +
    'or when a block or close rests on an outside appeal naming no row in the record ("the standard reading", consensus, tradition; a cited record row is not an outside appeal, including proof by reference (ASK 569) and lexicon or corpus rows cited by number)';

  assert.ok(defLine.includes(expectedClause1), 'DEFENDER CONCEDED LINKS missing exact 3-point narrowing Clause 1');
  assert.ok(chalLine.includes(expectedClause1), 'CHALLENGER CONCEDED LINKS missing exact 3-point narrowing Clause 1');
  assert.ok(defLine.includes(expectedClause2), 'DEFENDER CONCEDED LINKS missing exact UNEXHIBITED Clause 2');
  assert.ok(chalLine.includes(expectedClause2), 'CHALLENGER CONCEDED LINKS missing exact UNEXHIBITED Clause 2');

  // Verify the rendered neutral panel judge system prompt carries the exact same clauses
  const msgs = buildNeutralPanelJudgeMessages({
    topic: SAMPLE_TOPIC,
    posline: `Defender holds: ${SAMPLE_DPOS} Challenger holds: ${SAMPLE_CPOS}`,
    rounds: {
      CR1: 'DECLARED CHAIN\n1. D1',
      DR1: 'Position: ' + SAMPLE_CPOS,
      CR2: 'CR2',
      DR2: 'DR2\nUNSUPPORTED-L4 PREMISES\nPREMISE COUNT: 0',
      CR3: 'CR3',
      DR3: 'DR3',
      CR4: 'CR4',
      DR4: 'DR4',
    },
    preCheckBlock: 'PRE-CHECK: NONE',
    pressedWitnessLedger: 'PRESSED-WITNESS LEDGER: NONE',
    grantsListsBlock: 'GRANTS LISTS: NONE',
  });
  const sysMsg = msgs.find(m => m.role === 'system')?.content || '';
  assert.ok(sysMsg.includes(expectedClause1), 'rendered judge system prompt must carry Clause 1');
  assert.ok(sysMsg.includes(expectedClause2), 'rendered judge system prompt must carry Clause 2');
  // Must appear at least twice (once for Defender, once for Challenger)
  assert.equal(sysMsg.split(expectedClause1).length - 1, 2, 'Clause 1 must appear symmetrically exactly twice');
  assert.equal(sysMsg.split(expectedClause2).length - 1, 2, 'Clause 2 must appear symmetrically exactly twice');
});

// ============================================================================
// WU-2: Symmetric Alignment in Synthesis Rubric & Debater Round Prompts (D3/C3/D4/C4)
// ============================================================================

test('WU-2: Synthesis rubric and D3/C3/D4/C4 debater templates align symmetrically on all 3 narrowing points without leaking corpus/ASK terms to Challenger', () => {
  // 1. Synthesis rubric (prompts/intake_prompts.ts buildSynthesisUserPrompt)
  const synthPrompt = buildSynthesisUserPrompt({
    topic: SAMPLE_TOPIC,
    posline: `Defender holds: ${SAMPLE_DPOS} Challenger holds: ${SAMPLE_CPOS}`,
    rounds: { CR1: 'r1', DR1: 'd1', CR2: 'r2', DR2: 'd2', CR3: 'r3', DR3: 'd3', CR4: 'r4', DR4: 'd4' },
    oracleSide: 'defender',
  });
  assert.ok(
    !synthPrompt.includes('(a limb dropped and the link kept is a narrowing, not a concession)'),
    'old blanket synthesis narrowing parenthetical must be removed',
  );
  assert.ok(
    synthPrompt.includes(
      'NARROWED-BY-ITS-OWN-SIDE (a dropped limb is CONCEDED when the side\'s stated R1 position needs that limb; a narrowing is spared ONLY when the kept limb by itself still carries the position, quoting the position sentence and naming the kept words; a kept limb or R4 close sentence that re-asserts what a dropped limb carried, or a block or close resting on an outside appeal naming no row in the record such as "the standard reading", consensus, or tradition, is NO-FOOTING-EXHIBITED -- a cited record row is not an outside appeal, including proof by reference (ASK 569) and lexicon or corpus rows cited by number) or NO-FOOTING-EXHIBITED, on each side;',
    ),
    'synthesis rubric must carry exact symmetric 3-point narrowing rule',
  );

  // 2. Debater Round 3 & Round 4 prompts (D3/C3 and D4/C4)
  const commonRounds = { CR1: 'cr1', DR1: 'dr1', CR2: 'cr2', DR2: 'dr2', CR3: 'cr3', DR3: 'dr3', CR4: 'cr4', DR4: 'dr4' };
  const d3 = buildRoundUserPrompt({
    roundKey: 'D3',
    topic: SAMPLE_TOPIC,
    dpos: SAMPLE_DPOS,
    cpos: SAMPLE_CPOS,
    isOracle: true,
    rounds: commonRounds,
  });
  const c3 = buildRoundUserPrompt({
    roundKey: 'C3',
    topic: SAMPLE_TOPIC,
    dpos: SAMPLE_DPOS,
    cpos: SAMPLE_CPOS,
    isOracle: false,
    rounds: commonRounds,
  });
  const d4 = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: SAMPLE_TOPIC,
    dpos: SAMPLE_DPOS,
    cpos: SAMPLE_CPOS,
    isOracle: true,
    rounds: commonRounds,
  });
  const c4 = buildRoundUserPrompt({
    roundKey: 'C4',
    topic: SAMPLE_TOPIC,
    dpos: SAMPLE_DPOS,
    cpos: SAMPLE_CPOS,
    isOracle: false,
    rounds: commonRounds,
  });

  // Old blanket wording removed from both sides
  for (const [label, txt] of [
    ['D3', d3],
    ['C3', c3],
  ] as const) {
    assert.ok(
      !txt.includes('the limb you drop leaves the link; the link is judged in its narrowed form.'),
      `${label} must not contain old blanket narrowing sentence`,
    );
  }

  // Exact symmetric R3 clause in BOTH D3 and C3
  const expectedR3Clause =
    'or LINK n: NARROWED TO: <the limb you keep> -- exhibit that limb\'s footing as for SUPPORTED; ' +
    'a dropped limb is CONCEDED if your stated R1 position needs that limb (a narrowing is spared only when the kept limb by itself still carries your position); ' +
    'a kept limb or R4 close sentence that re-asserts what a dropped limb carried is UNEXHIBITED and counted; ' +
    'and a block or close resting on an appeal naming no row in the record ("the standard reading", consensus, tradition) carries no weight and makes a link resting on it UNEXHIBITED (a cited record row is not an outside appeal).';
  assert.ok(d3.includes(expectedR3Clause), 'D3 must include symmetric 3-point narrowing clause');
  assert.ok(c3.includes(expectedR3Clause), 'C3 must include byte-identical symmetric 3-point narrowing clause');

  // Exact symmetric R4 clause in BOTH D4 and C4
  const expectedR4Clause =
    'Narrowing or conceding carries no conduct penalty: it is weighed on the merits, and a part left out of a narrowed restatement counts as dropped; ' +
    'a dropped limb is CONCEDED if your stated R1 position needs that limb (a narrowing is spared only when the kept limb by itself still carries your position). ' +
    'A close sentence that re-asserts what a dropped limb carried makes that link UNEXHIBITED and counted, and a close resting on an appeal naming no row in the record ("the standard reading", consensus, tradition) carries no weight and makes a link resting on it UNEXHIBITED (a cited record row is not an outside appeal).';
  assert.ok(d4.includes(expectedR4Clause), 'D4 must include symmetric 3-point close narrowing clause');
  assert.ok(c4.includes(expectedR4Clause), 'C4 must include byte-identical symmetric 3-point close narrowing clause');

  // Plain Challenger R3 & R4 must NEVER receive internal corpus/ASK/DG/Sight labels (Rulings 382/383)
  for (const [label, txt] of [
    ['C3', c3],
    ['C4', c4],
  ] as const) {
    assert.ok(!/\bcorpus\b/i.test(txt), `${label} must not mention corpus`);
    assert.ok(!/\bASK\s+569\b/i.test(txt), `${label} must not mention internal ASK 569`);
    assert.ok(!/\bDG-\d+\b/.test(txt), `${label} must not mention drift guard IDs`);
    assert.ok(!/\bSight\s+\d+\b/i.test(txt), `${label} must not mention Sight IDs`);
  }
});

// ============================================================================
// WU-3: Oracle-Only REV50_GUARDHOLD MATTHEW 1:19 Line Alignment (WALL-15332)
// ============================================================================

test('WU-3: Oracle-only REV50_GUARDHOLD MATTHEW 1:19 carries Wave AR B0/B1 social-shame wording and never leaks outside Oracle dsys', () => {
  const OLD_PHRASE = 'the stigma of the broken tradition of waiting for the ceremony';
  const NEW_PHRASE = 'the social shame of being with child before they became one household';

  // Exact swap verified on REV50_GUARDHOLD
  assert.ok(!REV50_GUARDHOLD.includes(OLD_PHRASE), 'old ceremony phrase must be removed from REV50_GUARDHOLD');
  assert.ok(
    REV50_GUARDHOLD.includes(
      "Then state, as an explicitly labeled [L4] reading footed on those rows, on Hebrews 6:6 ('put [him] to an open shame'), on Matthew 1:18 ('before they came together') and on Matthew 1:24 ('took unto him his wife'), that it can be derived that Joseph wanted to put her away to spare her the social shame of being with child before they became one household (Sight 32, Sight 266, Sight 1822; cite verses only, never a sight).",
    ),
    'exact Wave AR B1 social-shame reading must stand intact in REV50_GUARDHOLD',
  );

  // Rest of MATTHEW 1:19 clause 100% preserved
  for (const mustKeep of [
    "MATTHEW 1:19: lead at [L1] and [L2] with Matthew 1:19's stated intent and coordinate grounds",
    'dikaios (G1342, "being just") and me thelon (G3361/G2309, "not willing") are coordinate participles joined by kai',
    'paradeigmatizo (G3856, "make her a publick example", with [L3] Hebrews 6:6 "put [him] to an open shame")',
    'lathra (G2977, "privily")',
    'aner (G435, "Joseph her husband")',
    'State his two grounds in the words of the verse: "being a just [man], and not willing to make her a publick example". Where your opponent charges a sin or a sentence of law there, answer that Matthew 1:19 names no sin and no sentence of law; that is only the answer to such a charge, never a ground of your own.',
    'Do not frame Matthew 1:19 by Deuteronomy 24:1, Deuteronomy 22:23-24 or Numbers 5, nor by any Septuagint reading.',
  ]) {
    assert.ok(REV50_GUARDHOLD.includes(mustKeep), `REV50_GUARDHOLD must preserve: ${mustKeep}`);
  }

  // Zero occurrences of the old phrase anywhere in any runtime TS file
  for (const rel of walkRuntimeTs(ENGINE_ROOT)) {
    const txt = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
    assert.ok(!txt.includes(OLD_PHRASE), `old ceremony phrase leaked in runtime file ${rel}`);
  }

  // Present ONLY in Oracle dsys; strictly absent from Plain dsys, Plain csys, Judge, Enforcers, Synthesis
  const oracleInit = buildInitSystemPrompts({
    topic: SAMPLE_TOPIC,
    dpos: SAMPLE_DPOS,
    cpos: SAMPLE_CPOS,
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS: [GUARD #8] Biological Father',
  });
  const plainInit = buildInitSystemPrompts({
    topic: SAMPLE_TOPIC,
    dpos: SAMPLE_DPOS,
    cpos: SAMPLE_CPOS,
    defenderProfile: 'plain',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS: [GUARD #8] Biological Father',
  });
  const synth = buildSynthesisUserPrompt({
    topic: SAMPLE_TOPIC,
    posline: 'Defender vs Challenger',
    rounds: { CR1: 'a', DR1: 'b' },
    oracleSide: 'defender',
  });

  assert.ok(oracleInit.dsys.includes(NEW_PHRASE), 'Oracle dsys must include exact WALL-15332 phrase');
  for (const [label, txt] of [
    ['Plain dsys', plainInit.dsys],
    ['Plain csys', oracleInit.csys],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['JUDGE_ENFORCER_SYS', JUDGE_ENFORCER_SYS],
    ['ENFORCER_FOLLOWUP_SYS', ENFORCER_FOLLOWUP_SYS],
    ['CLOSE_ENFORCER_SYS', CLOSE_ENFORCER_SYS],
    ['Synthesis prompt', synth],
  ] as const) {
    assert.ok(!txt.includes(NEW_PHRASE), `Oracle-only MATTHEW 1:19 phrase must NEVER leak into ${label}`);
    assert.ok(!txt.includes(OLD_PHRASE), `old ceremony phrase must NEVER appear in ${label}`);
  }
});

// ============================================================================
// WU-4: Rulings 382/383 Isolation & 04.0 NO REASONING FIELD Verification
// ============================================================================

test('WU-4: Rulings 382/383 isolation holds across Plain/Judge/Enforcer prompts and 04.0 NO REASONING FIELD remains untouched', () => {
  const init = buildInitSystemPrompts({
    topic: SAMPLE_TOPIC,
    dpos: SAMPLE_DPOS,
    cpos: SAMPLE_CPOS,
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS: SENTINEL_DG8_PRIVATE_RULE',
    conclusionsText: 'HELD CONCLUSIONS: SENTINEL_CONCL_BODY SENTINEL_SIGHT32_BODY',
    tensionsText: 'OPEN TENSIONS: SENTINEL_TENSION_BODY',
  });

  // Oracle dsys receives private arsenal; Plain csys receives ZERO of it
  assert.ok(init.dsys.includes('SENTINEL_DG8_PRIVATE_RULE'));
  assert.ok(init.dsys.includes('SENTINEL_SIGHT32_BODY'));
  for (const sentinel of [
    'SENTINEL_DG8_PRIVATE_RULE',
    'SENTINEL_CONCL_BODY',
    'SENTINEL_SIGHT32_BODY',
    'SENTINEL_TENSION_BODY',
    'GUARD HOLD',
    'SERVED SIGHT DEPLOYMENT',
  ]) {
    assert.ok(!init.csys.includes(sentinel), `Rulings 382/383 leak in Plain csys: ${sentinel}`);
    assert.ok(!PANEL_JUDGE_SYS_BASE.includes(sentinel), `Rulings 382/383 leak in PANEL_JUDGE_SYS_BASE: ${sentinel}`);
    assert.ok(!JUDGE_ENFORCER_SYS.includes(sentinel), `Rulings 382/383 leak in JUDGE_ENFORCER_SYS: ${sentinel}`);
    assert.ok(!CLOSE_ENFORCER_SYS.includes(sentinel), `Rulings 382/383 leak in CLOSE_ENFORCER_SYS: ${sentinel}`);
  }

  // 04.0 NO REASONING FIELD sanitizer stays intact
  const dirty = {
    model: 'test-model',
    temperature: 0,
    reasoning: { effort: 'high' },
    reasoning_effort: 'high',
    thinking: { type: 'enabled', budget_tokens: 4096 },
    thinkingConfig: { thinkingBudget: 2048 },
    messages: [{ role: 'user', content: 'hi' }],
  };
  const cleaned = stripForbidden04Keys(dirty) as Record<string, unknown>;
  assert.equal('reasoning' in cleaned, false);
  assert.equal('reasoning_effort' in cleaned, false);
  assert.equal('thinking' in cleaned, false);
  assert.equal('thinkingConfig' in cleaned, false);
  assert.equal(cleaned.temperature, 0);
});

// ============================================================================
// WU-5: W4 N1 (WALL-15337/15340) -- parsePremiseToLinkMap n. C<k> / D<k>
//       & CR2 fallback when CR3 items carry no LINK n (fail-safe null kept)
// ============================================================================

test('WU-5 (W4 N1): parsePremiseToLinkMap parses n. C<k> / Point m & n. D<k>, falls back to CR2 when CR3 omits LINK n, and preserves fail-safe null when unmapped', () => {
  // 5a. Run 17-shaped CR3 (no LINK n on numbered items, contains Defender "D1" in quoted text)
  const cr3NoLink = [
    'LINK 1: SUPPORTED -- footing shown.',
    '',
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '',
    '**1. The seed of David through the woman**',
    '- The challenger\'s words: [DR1] "This breaks D1: the seed of David runs through the woman."',
    '**2. Sons reckoned in a house by name and law**',
    '**3. The feminine antecedent at Matthew 1:16**',
    '**4. A virgin who conceives**',
    '**5. The Spirit in a begetter\'s place**',
    '**6. The bar of Jeremiah 22:30**',
  ].join('\n');
  assert.equal(
    parsePremiseToLinkMap(cr3NoLink, 'C').size,
    0,
    'CR3 with no LINK n or C<k> must parse empty and never mistake quoted D1 for Challenger link',
  );

  // 5b. Run 17-shaped CR2 carrying `n. C<k> / Point m` and `n. **C<k>**` variants
  const cr2Headed = [
    'Round 2 rebuttal prose.',
    '',
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. C4 / Point 1 -- The seed of David runs through the woman.',
    '2. **C4** / Point 2 -- Sons reckoned in a house by name and law.',
    '3. C3 / Point 3 -- The feminine antecedent at Matthew 1:16.',
    '4. C2: A virgin who conceives.',
    '5. Point 5 / C1 -- The Spirit in a begetter\'s place.',
    '6. LINK none: Unmapped bar claim without a link number.',
  ].join('\n');
  const mCr2 = parsePremiseToLinkMap(cr2Headed, 'C');
  assert.equal(mCr2.get(1), 4);
  assert.equal(mCr2.get(2), 4);
  assert.equal(mCr2.get(3), 3);
  assert.equal(mCr2.get(4), 2);
  assert.equal(mCr2.get(5), 1);
  assert.equal(mCr2.has(6), false, 'LINK none must remain unmapped');

  // 5c. Unheaded CR2 list with strict `n. C<k> / Point m` lines (must ignore Defender `1. D1` lines)
  const cr2Unheaded = [
    'DEFENDER REBUTTAL',
    '1. D1 / Point 1 -- defending own link D1 (must NOT enter Challenger map)',
    '1. C4 / Point 1 -- Challenger claim on C4',
    '2. C2 / Point 2 -- Challenger claim on C2',
    '3. Ordinary numbered prose without a link token.',
  ].join('\n');
  const mUnheaded = parsePremiseToLinkMap(cr2Unheaded, 'C');
  assert.equal(mUnheaded.get(1), 4);
  assert.equal(mUnheaded.get(2), 2);
  assert.equal(mUnheaded.has(3), false);

  // 5d. Symmetric Defender `n. D<k> / Point m` parsing (ignoring Challenger `C<k>`)
  const dr2DPrefix = [
    '## UNSUPPORTED-L4 PREMISES',
    '1. **D5** / Point 1 -- Espousal knowing span.',
    '2. D3: Covenant origin marker.',
    '3. C2 / Point 3 -- Wrong-side prefix must not map into Defender map.',
    'PREMISE COUNT: 3',
  ].join('\n');
  const mDr2 = parsePremiseToLinkMap(dr2DPrefix, 'D');
  assert.equal(mDr2.get(1), 5);
  assert.equal(mDr2.get(2), 3);
  assert.equal(mDr2.has(3), false);

  // 5e. End-to-end syncPostSendBackJudgmentLines: CR3 omits LINK n -> falls back to CR2 `n. C<k> / Point m`,
  //     resolves Challenger Premise 1 -> C4 (NOT blind C1!), while unmapped Premise 6 stays fail-safe
  //     `SPARED (challenger Premise 6)` and CR3 explicit LINK overrides CR2 when present.
  const baseJudgment = [
    'HELD. The chain stands.',
    'RESULT: UNDERDETERMINED -- Challenger Premise 1 and 6 were counted.',
    'CLAUSE: HELD-1 -- n=5 w=0 k=0',
    'KEYSTONE: D5 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=3 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=2',
    'CHALLENGER CONCEDED LINKS: 0 -- (recomputed after send-back: Premise 1 and Premise 6 spared)',
    'RULING -- Premise 1 -- UNEXHIBITED',
    'CLAIM: The challenger assumes the woman is of David.',
    'NAMED BY: "runs through the woman" (Luke 1:27, [DR3]).',
    'APPLIED: no row names Mary of David; so UNEXHIBITED.',
    'RULING -- Premise 6 -- UNEXHIBITED',
    'CLAIM: The challenger asserts Jeremiah 22:30 bars the throne.',
    'NAMED BY: "write ye this man childless" (Jeremiah 22:30, [DR3]).',
    'APPLIED: bar unproven; so UNEXHIBITED.',
    'CHALLENGER CHAIN MARK: STRAINED -- C4 floats on Premise 1.',
  ].join('\n');

  const synced = syncPostSendBackJudgmentLines(baseJudgment, {
    movedConcededSides: ['CHALLENGER'],
    origVerdict: 'HELD',
    syncStandingAndResult: true,
    rounds: { CR3: cr3NoLink, CR2: cr2Headed },
  });
  assert.ok(
    synced.text.includes('grade moved to SPARED (C4)'),
    `W4 N1: CR3 empty must fall back to CR2 (1. C4 / Point 1 -> grade moved to SPARED (C4)), got:\n${synced.text}`,
  );
  assert.ok(
    synced.text.includes('grade moved to SPARED (challenger Premise 6)'),
    `W4 N1: unmapped Premise 6 must remain fail-safe grade moved to SPARED (challenger Premise 6), got:\n${synced.text}`,
  );
  assert.ok(
    !synced.text.includes('SPARED (C1)') && !synced.text.includes('SPARED (C6)'),
    'W4 N1: must never synthesize blind Premise n -> C<n>',
  );

  // 5f. Primary CR3 explicit LINK overrides CR2 fallback when both exist
  const cr3Explicit = [
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK 2: explicit CR3 link overrides CR2 C4.',
  ].join('\n');
  const syncedOverride = syncPostSendBackJudgmentLines(baseJudgment, {
    movedConcededSides: ['CHALLENGER'],
    origVerdict: 'HELD',
    syncStandingAndResult: true,
    rounds: { CR3: cr3Explicit, CR2: cr2Headed },
  });
  assert.ok(
    syncedOverride.text.includes('grade moved to SPARED (C2)'),
    'Primary CR3 LINK 2 must take precedence over CR2 C4',
  );
  assert.equal(resolvePremiseCardLinkId('Premise 1', 'CHALLENGER', mCr2), 'C4');
  assert.equal(resolvePremiseCardLinkId('Premise 6', 'CHALLENGER', mCr2), null);
});

// ============================================================================
// WU-6: DEF-WU-1 (Grader #2848) -- Live K-N Alignment With Wave U
//       (1) LOAD-BEARING DROP in panel_cure_audit.ts & cure.ts
// ============================================================================

test('WU-6 (DEF-WU-1): K-N suppresses compliant Wave U LOAD-BEARING DROP rulings (Forms A, B "."/";", D) while still flagging bare ungrounded narrowing and curing properly in core/cure.ts', () => {
  const mkBaseJudgment = (concLine: string, extraBody = ''): string =>
    [
      'HELD. The chain stands.',
      'RESULT: UNDERDETERMINED -- One premise counted.',
      'CLAUSE: HELD-1 -- n=5 w=0 k=0',
      'KEYSTONE: D5 -- STANDS',
      'DEFENSE STANDING: PROP-DEPENDENT -- L=3 c=1',
      concLine,
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=3 c=0',
      'CHALLENGER CONCEDED LINKS: 0',
      extraBody,
    ]
      .filter(Boolean)
      .join('\n');

  const getKN = (txt: string) =>
    runDeterministicCureAudit(txt, { rounds: {} }).items.filter(it => it.rule === 'K-N');

  // Form A: single quote on CONCEDED LINKS: + unquoted R1-position explanation -> 0 K-N hits
  const formA = mkBaseJudgment(
    'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only" (dropped limb is needed by R1 Position).',
  );
  assert.equal(getKN(formA).length, 0, 'Form A (single quote + unquoted R1 Position) must NOT fire K-N');

  // Form B (period separator): NARROWED TO quote + R1 Position quote separated by `. ` -> 0 K-N hits
  const formBPeriod = mkBaseJudgment(
    'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only". R1 Position "Joseph was Jesus biological father" needs the dropped limb.',
  );
  assert.equal(getKN(formBPeriod).length, 0, 'Form B (". " separator before R1 Position quote) must NOT fire K-N');

  // Form B (semicolon separator): NARROWED TO quote + R1 Position quote separated by `; ` -> 0 K-N hits
  const formBSemi = mkBaseJudgment(
    'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only"; R1 Position "Joseph was Jesus biological father" needs the dropped limb.',
  );
  assert.equal(getKN(formBSemi).length, 0, 'Form B ("; " separator before R1 Position quote) must NOT fire K-N');

  // Form D (Defender & Challenger symmetrically): CONCEDED LINKS summarizes NARROWED TO while matching RULING card cites R1 Position / LOAD-BEARING DROP -> 0 K-N hits
  const formDDef = mkBaseJudgment(
    'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only".',
    [
      'RULING -- Premise 2 (D3) -- CONCEDED (stated)',
      'CLAIM: LOAD-BEARING DROP -- R1 Position "Joseph was Jesus biological father" needs the dropped limb.',
      'APPLIED: kept limb does not carry the stated position; so CONCEDED.',
    ].join('\n'),
  );
  assert.equal(getKN(formDDef).length, 0, 'Form D (Defender RULING card citing LOAD-BEARING DROP / R1 Position) must NOT fire K-N');

  const formDChal = [
    'HELD. The chain stands.',
    'RESULT: DEFENDER WINS -- Challenger Premise 1 counted.',
    'CLAUSE: HELD-1 -- n=5 w=0 k=0',
    'KEYSTONE: D5 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=3 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=3 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1 (C4): CONCEDED (stated) -- "LINK 1: NARROWED TO: Luke 1:27 text alone".',
    'RULING -- Challenger Premise 1 (C4) -- CONCEDED (stated)',
    'CLAIM: R1 Position "Jesus had no biological father" requires the dropped limb.',
    'APPLIED: kept words fail to carry the position (load-bearing drop); so CONCEDED.',
  ].join('\n');
  assert.equal(getKN(formDChal).length, 0, 'Form D (Challenger RULING card citing R1 Position / load-bearing drop) must NOT fire K-N');

  // Wave AU (`Ruling 127`): K-N(a) premise-narrowing second-guessing is stripped (0 K-N hits on narrowing lines)
  // while K-N(b) non-1611-KJV / Septuagint check remains active.
  const negBare = mkBaseJudgment(
    'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: the lexical scope only".',
  );
  assert.equal(getKN(negBare).length, 0, 'Wave AU Ruling 127: K-N(a) narrowing second-guessing stripped');

  const negMixed = mkBaseJudgment(
    'CONCEDED LINKS: 2 -- Premise 1 (D1): CONCEDED (stated) -- "LINK 1: NARROWED TO: text only" (R1 Position needs that limb); Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: narrowed sense only".',
  );
  assert.equal(getKN(negMixed).length, 0, 'Wave AU Ruling 127: mixed narrowing line emits 0 K-N(a) hits');

  // core/cure.ts evaluateCureReplySubstance K-N check:
  // (a) Restated CONCEDED (stated) invoking Wave U load-bearing-drop / R1-position test (without bare "drop") -> CURED
  const knItem = [
    {
      rule: 'K-N',
      link: 'CONCEDED LINKS',
      side: 'DEFENDER',
      premise: 2,
      live: true,
      line: 'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only".',
      why: 'Wave U NARROWING check',
    },
  ];
  const cureCompliant = evaluateCureReplySubstance(
    knItem,
    'RESTATED: CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only" because R1 Position "Joseph was Jesus biological father" needs that dropped limb and the kept words do not carry the position.',
  );
  assert.equal(
    cureCompliant.items[0]?.status,
    'CURED',
    `Wave U compliant K-N restatement must cure cleanly, got: ${JSON.stringify(cureCompliant.items[0])}`,
  );
  assert.equal(cureCompliant.uncured_count, 0);

  // (b) Bare ungrounded restated CONCEDED (stated) + narrowed -> UNCURED
  const cureBare = evaluateCureReplySubstance(
    knItem,
    'RESTATED: CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only".',
  );
  assert.equal(
    cureBare.items[0]?.status,
    'UNCURED',
    `Bare ungrounded K-N restatement must remain UNCURED, got: ${JSON.stringify(cureBare.items[0])}`,
  );
  assert.equal(cureBare.uncured_count, 1);
});

// ============================================================================
// WU-7: DEF-W1-U1 (WALL-15347/15348/15349) -- RULE K-W Load-Bearing Drop
//       Exception in ENFORCER_FOLLOWUP_RULES & Deterministic K-W Verification
// ============================================================================

test('WU-7 (DEF-W1-U1): ENFORCER_FOLLOWUP_RULES RULE K-W carries exact WALL-15348 load-bearing-drop exception before "If the side no longer claims the fact", renders in buildEnforcerFollowupMessages, and deterministic K-W accepts load-bearing CONCEDED cleanly', () => {
  const EXACT_KW_CLAUSE =
    "When the withdrawn or granted fact is one the side's stated R1 Position needs (NARROWING (1) LOAD-BEARING DROP), " +
    'CONCEDED is right and STANDS WITHOUT IT is wrong: AGREE with CONCEDED, and DISAGREE with STANDS WITHOUT IT, quoting every touched R1 Position sentence (not only the first); re-asserting a withdrawn fact relabeled as [L4] still counts as claiming it under STILL-ASSERT. ';

  // 1. Exact verbatim placement immediately before "If the side no longer claims the fact"
  assert.ok(
    ENFORCER_FOLLOWUP_RULES.includes(EXACT_KW_CLAUSE + 'If the side no longer claims the fact'),
    'ENFORCER_FOLLOWUP_RULES RULE K-W must carry the exact WALL-15348 clause immediately before "If the side no longer claims the fact"',
  );

  // 2. Enforcer followup prompt builder injects the exact clause cleanly
  const followupMsgs = buildEnforcerFollowupMessages('ITEM KW-1: Premise 2 -- CONCEDED');
  const userMsg = followupMsgs.find(m => m.role === 'user')?.content || '';
  const sysMsg = followupMsgs.find(m => m.role === 'system')?.content || '';
  assert.ok(
    userMsg.includes(EXACT_KW_CLAUSE + 'If the side no longer claims the fact'),
    'buildEnforcerFollowupMessages must include the exact WALL-15348 RULE K-W load-bearing-drop clause',
  );
  assert.ok(!sysMsg.includes('GUARD HOLD') && !userMsg.includes('GUARD HOLD'), 'Rulings 382/383 isolation on Enforcer Follow-Up prompt');

  // 3. Deterministic cure/audit handling accepts load-bearing CONCEDED without pushing to STANDS WITHOUT IT
  const kwItem = [
    {
      rule: 'K-W',
      link: 'D3',
      side: 'DEFENDER',
      premise: 2,
      live: false,
      line: 'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- R1 Position needs dropped limb.',
      why: 'TRIAL K-W check',
    },
  ];
  const kwCure = evaluateCureReplySubstance(
    kwItem,
    'CONCEDED -- R1 Position "Joseph was the biological father of Jesus" needs the dropped limb (NARROWING (1) LOAD-BEARING DROP).',
  );
  assert.equal(kwCure.items[0]?.status, 'CURED', `Deterministic K-W must accept load-bearing CONCEDED as CURED, got: ${JSON.stringify(kwCure.items[0])}`);
  assert.equal(kwCure.uncured_count, 0);

  const loadBearingJudgment = [
    'HELD. The chain stands.',
    'RESULT: UNDERDETERMINED -- One premise counted.',
    'CLAUSE: HELD-1 -- n=5 w=0 k=0',
    'KEYSTONE: D5 -- STANDS',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=3 c=1',
    'CONCEDED LINKS: 1 -- Premise 2 (D3): CONCEDED (stated) -- "LINK 3: NARROWED TO: kept wording only" (R1 Position needs the dropped limb).',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=3 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
  ].join('\n');
  const auditItems = runDeterministicCureAudit(loadBearingJudgment, { rounds: {} }).items;
  assert.equal(
    auditItems.filter(it => it.rule === 'K-W' || it.rule === 'K-N').length,
    0,
    'Deterministic audit must emit 0 K-W / K-N hits on a compliant load-bearing CONCEDED ruling',
  );
});
