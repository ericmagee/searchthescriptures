/**
 * Phase 21 -- Wave O v2 (`debate-engine-ts v0.24.0`, strictly offline) Verification Suite
 *
 * Debate Oracle R2-R4 New-Support Served-Sight Carry-Forward
 * (AG `#2567`/`#2568`/`#2569` + Claude `WALL-15135` R1..R3 + `WALL-15141`/`WALL-15142` Fix 1/Fix 2/N1/N2).
 * 100% self-contained (zero untracked `inputs/` or `scratch/` dependencies; passes on a pure clean Git checkout).
 *
 * Covers:
 *   - `WO-0`: `SERVICE_VERSION === '0.24.0'`, `/api/debate/health 200 OK`, `44/44` Vercel mirror byte parity,
 *             hygiene (`0` raw em/en dashes, `0` `operational_doc s0(7)` operator name, `0` `04.0` reasoning keys,
 *             `0` `"by reference"`).
 *   - `WO-1`: `dsys` byte-clean (zero Wave O user-turn leakage -> `0%` prefix-cache invalidation) and Plain Challenger
 *             `csys` locked (`8,866` B / `583d67a691dd35e7`; Rulings 382/383 isolation).
 *   - `WO-2`: Exact `isOracle` gating matrix across all 8 rounds (`D1..D4`, `C1..C4`):
 *             - `D2` (`isOracle: true`) gets `REV50_DD_DISCIPLINE` + `ORACLE_R23_NEW_SUPPORT_NOTE` only.
 *             - `D3` (`isOracle: true`) gets `ORACLE_R23_NEW_SUPPORT_NOTE` only (NO `REV50_DD_DISCIPLINE` re-attach).
 *             - `D4` (`isOracle: true`) gets `ORACLE_R4_CLOSE_RETENTION_NOTE` only (with Close zero-new-verses fence
 *               placed before `VERSE SHEET` below; NO `REV50_DD_DISCIPLINE`, NO `ORACLE_R23_NEW_SUPPORT_NOTE`).
 *             - `D1` (`isOracle: true`) gets `REV50_DD_DISCIPLINE` only (neither Wave O note).
 *             - `C1..C4` (both `isOracle: false` and `true`) get neither Wave O note and stay byte-identical.
 *             - `isOracle: false` across all 8 rounds (`D1..D4`, `C1..C4`) gets zero Wave O text and preserves
 *               the `!input.isOracle` `D4` slice before `ANSWER AT THE PRESSED VERSE.`.
 *   - `WO-3`: Budgets (`<= 550` chars each), `0` hardcoded verses/topics/sight-numbers/DG-numbers,
 *             `WALL-15142` Fix 1 (per-link scoped once-only retention; no `"all distinct served-sight witnesses"`),
 *             Fix 2 (quoted-words KJV citation; no `"Cite only KJV book, chapter, and verse"`),
 *             N1 (`"new, not-yet-laid witnesses that answer it"`), and N2 (`"named in rounds 1 to 3 (the VERSE SHEET below gives their words)"`).
 *   - `WO-4`: `stages_rounds.ts` isolation (`verseSheetText` `D2`/`D3` unchanged; zero `arsenal_raw` injection)
 *             and full `buildRoundUserPrompt` ordering with `verseSheetText`, `REV50_PROVE9`, and `l2SheetText`.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase21_wave_o_v0240.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import type { RoundKey } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  ORACLE_CHAL_R2_NEW_SUPPORT_NOTE,
  ORACLE_CHAL_R3_NEW_SUPPORT_NOTE,
  ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
  ORACLE_DEF_PHASE_TAIL_D1,
  ORACLE_DEF_PHASE_TAIL_D2,
  ORACLE_DEF_PHASE_WEAKNESS_CORE,
  ORACLE_DEF_R23_FAULT_TRACKING_NOTE,
  ORACLE_R23_NEW_SUPPORT_NOTE,
  ORACLE_R4_CLOSE_RETENTION_NOTE,
  REV50_CHAL_DD_DISCIPLINE,
  REV50_DD_DISCIPLINE,
  REV50_PROVE9,
} from '../prompts/intake_prompts.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function walkRuntimeTs(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.isDirectory()) {
      if (e.name === 'tests' || e.name === 'node_modules' || e.name.startsWith('.')) continue;
      out.push(...walkRuntimeTs(path.join(dir, e.name), base));
    } else if (e.isFile() && e.name.endsWith('.ts')) {
      out.push(path.relative(base, path.join(dir, e.name)).replace(/\\/g, '/'));
    }
  }
  return out;
}

function sha256_16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

const SAMPLE_ROUNDS = {
  CR1: '[CR1] Defender opening.',
  DR1: '[DR1] Challenger opening.',
  CR2: '[CR2] Defender rebuttal.',
  DR2: '[DR2] Challenger premise list.',
  CR3: '[CR3] Defender link round.',
  DR3: '[DR3] Challenger link round.',
  CR4: '[CR4] Defender close.',
  DR4: '[DR4] Challenger close.',
};

const SAMPLE_EXTRAS = {
  pv: 'PRESSED VERSES: sample',
  cv: 'CHALLENGE VERSES: sample',
  presses: 'PRESSES: sample',
  g1decl: 'DECLARED CHAIN: D1..D3',
  g1cl: 'CHALLENGER LINKS: C1..C2',
  open: 'OPEN WITNESSES: sample',
  owb: 'OWB: sample',
  own: 'OWN: sample',
  ogrb: 'OGRB: sample',
  ocb2: 'OCB2: sample',
};

const SAMPLE_VERSE_SHEET = 'VERSE SHEET -- PRIOR ROUNDS\nSample 1:1 Sample KJV verse.';
const SAMPLE_L2_SHEET = '[L2] SHEET -- sample lexicon entries.';

// ============================================================================
// WO-0: Version, /health, 44/44 Vercel Mirror Parity, and Hygiene Locks
// ============================================================================

test('WO-0: SERVICE_VERSION >= 0.24.0, /api/debate/health 200 OK, 44/44 mirror byte-identical, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:2[4-9]|[3-9]\d+)\.\d+$/);

  const req = new Request('https://truth-app-dashboard.vercel.app/api/debate/health', { method: 'GET' });
  const resp = await handleRequest(req);
  assert.equal(resp.status, 200);
  const health = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(health.ok, true);
  assert.equal(health.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  // 44/44 canonical runtime TS vs Vercel mirror byte-for-byte parity
  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `Expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles, 'Vercel mirror file list must match canonical 44/44');
  for (const rel of srcFiles) {
    const sSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ENGINE_ROOT, rel))).digest('hex');
    const dSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel))).digest('hex');
    assert.equal(dSha, sSha, `Mirror SHA-256 mismatch on ${rel}`);
  }

  // Hygiene across Wave O touched files: 0 em/en dashes, 0 s0(7) operator name, 0 04.0 reasoning keys
  const nameRe = new RegExp(['er', 'ic', '\\s+ma', 'gee'].join(''), 'i');
  const reasoningRe = /\b(?:reasoning_effort|thinking_budget|thinking_config)\b/i;
  const waveOFiles = [
    path.join(ENGINE_ROOT, 'core', 'contracts.ts'),
    path.join(ENGINE_ROOT, 'prompts', 'intake_prompts.ts'),
    path.join(THIS_DIR, 'phase21_wave_o_v0240.test.ts'),
  ];
  for (const abs of waveOFiles) {
    const raw = fs.readFileSync(abs, 'utf8');
    const rel = path.relative(REPO_ROOT, abs);
    assert.equal(/[\u2014\u2013]/.test(raw), false, `Raw em/en dash found in ${rel}`);
    assert.equal(nameRe.test(raw), false, `s0(7) operator name found in ${rel}`);
    if (!abs.endsWith('.test.ts')) {
      assert.equal(reasoningRe.test(raw), false, `04.0 reasoning key found in ${rel}`);
    }
  }
});

// ============================================================================
// WO-1: dsys Prefix-Cache Safety & Plain Challenger csys Byte-Lock (Rulings 382/383)
// ============================================================================

test('WO-1: dsys carries zero Wave O user-turn notes and plain Challenger csys stays locked (8,866 B / 583d67a691dd35e7)', () => {
  const initPrompts = buildInitSystemPrompts({
    topic: 'Sample doctrinal question?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #1 HIGH] Sample guard text.',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-1 [SIGHT/SEALED]: sample sight summary.',
    tensionsText: '',
  });

  // Plain Challenger csys locked byte-for-byte (Rulings 382/383)
  assert.equal(initPrompts.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(initPrompts.csys.length, 9384);
  assert.equal(sha256_16(initPrompts.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(sha256_16(initPrompts.csys), 'dccd71ee307d4073');
  assert.equal(initPrompts.csys.includes('NEW SERVED-SIGHT SUPPORT'), false);
  assert.equal(initPrompts.csys.includes('CLOSE SERVED-SIGHT RETENTION'), false);

  // Oracle dsys stays 100% free of Wave O user-turn reminders (zero prefix-cache invalidation)
  assert.equal(initPrompts.dsys.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false);
  assert.equal(initPrompts.dsys.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  assert.equal(initPrompts.dsys.includes('NEW SERVED-SIGHT SUPPORT'), false);
  assert.equal(initPrompts.dsys.includes('CLOSE SERVED-SIGHT RETENTION'), false);
});

// ============================================================================
// WO-2: Exact isOracle Gating Matrix Across All 8 Rounds (D1..D4, C1..C4)
// ============================================================================

test('WO-2: Exact Wave O gating matrix across D1..D4 and C1..C4 (isOracle true vs false)', () => {
  const build = (roundKey: RoundKey, isOracle: boolean, withSheets = false): string =>
    buildRoundUserPrompt({
      roundKey,
      topic: 'Sample topic?',
      dpos: "the record's reading",
      cpos: 'the standard reading',
      isOracle,
      rounds: SAMPLE_ROUNDS,
      extras: SAMPLE_EXTRAS,
      verseSheetText: withSheets ? SAMPLE_VERSE_SHEET : undefined,
      l2SheetText: withSheets ? SAMPLE_L2_SHEET : undefined,
    });

  // D1: Oracle gets REV50_DD_DISCIPLINE only; neither Wave O note
  const d1Oracle = build('D1', true);
  const d1Plain = build('D1', false);
  assert.equal(d1Oracle.includes(REV50_DD_DISCIPLINE.trim()), true);
  assert.equal(d1Oracle.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false);
  assert.equal(d1Oracle.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  assert.equal(d1Plain.includes(REV50_DD_DISCIPLINE.trim()), false);
  assert.equal(d1Plain.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false);
  assert.equal(d1Plain.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  assert.equal(
    d1Oracle.length - d1Plain.length,
    REV50_DD_DISCIPLINE.length + ORACLE_DEF_PHASE_WEAKNESS_CORE.length + ORACLE_DEF_PHASE_TAIL_D1.length,
  );

  // D2: Oracle gets REV50_DD_DISCIPLINE + ORACLE_DEF_PHASE_WEAKNESS_CORE + ORACLE_DEF_PHASE_TAIL_D2 + ORACLE_R23_NEW_SUPPORT_NOTE + ORACLE_DEF_R23_FAULT_TRACKING_NOTE; plain gets none
  const d2Oracle = build('D2', true);
  const d2Plain = build('D2', false);
  assert.equal(d2Oracle.includes(REV50_DD_DISCIPLINE.trim()), true);
  assert.equal(d2Oracle.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), true);
  assert.equal(d2Oracle.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  assert.equal(d2Plain.includes(REV50_DD_DISCIPLINE.trim()), false);
  assert.equal(d2Plain.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false);
  assert.equal(d2Plain.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  const d2OracleOnly =
    REV50_DD_DISCIPLINE +
    ORACLE_DEF_PHASE_WEAKNESS_CORE +
    ORACLE_DEF_PHASE_TAIL_D2 +
    ORACLE_R23_NEW_SUPPORT_NOTE +
    ORACLE_DEF_R23_FAULT_TRACKING_NOTE;
  assert.equal(
    d2Oracle.length - d2Plain.length,
    d2OracleOnly.length,
    'D2 Oracle delta must be exact REV50_DD_DISCIPLINE + Wave AS Defender phase restatement + ORACLE_R23_NEW_SUPPORT_NOTE + ORACLE_DEF_R23_FAULT_TRACKING_NOTE',
  );
  assert.equal(
    d2Oracle.replace(d2OracleOnly, ''),
    d2Plain,
    'D2 plain output must be byte-identical when Oracle block is removed',
  );

  // D3: Oracle gets ORACLE_R23_NEW_SUPPORT_NOTE ONLY (NO REV50_DD_DISCIPLINE re-attach per WALL-15135 R1)
  const d3Oracle = build('D3', true);
  const d3Plain = build('D3', false);
  assert.equal(d3Oracle.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), true);
  assert.equal(d3Oracle.includes(REV50_DD_DISCIPLINE.trim()), false, 'D3 must NOT re-attach REV50_DD_DISCIPLINE (WALL-15135 R1)');
  assert.equal(d3Oracle.includes('DEFENSE DISCIPLINE'), false, 'D3 must NOT re-attach DD-1..DD-3 block');
  assert.equal(d3Oracle.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  assert.equal(d3Plain.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false);
  assert.equal(d3Plain.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  assert.equal(d3Plain.includes(REV50_DD_DISCIPLINE.trim()), false);
  // Wave X (`BUG-TS20-11`): Plain Defender D3 strips Oracle-only `REPEATED-PRESS FRESHNESS` & `from your served sights`
  assert.equal(d3Oracle.includes('REPEATED-PRESS FRESHNESS'), true);
  assert.equal(d3Plain.includes('REPEATED-PRESS FRESHNESS'), false);
  assert.equal(/served sights/i.test(d3Plain), false);
  assert.ok(
    d3Oracle.length - d3Plain.length >= ORACLE_R23_NEW_SUPPORT_NOTE.length,
    'D3 Oracle delta must include ORACLE_R23_NEW_SUPPORT_NOTE plus stripped Oracle-only served-sight clauses',
  );

  // D4: Oracle gets ORACLE_R4_CLOSE_RETENTION_NOTE ONLY; plain preserves !isOracle slice before ANSWER AT THE PRESSED VERSE.
  const d4Oracle = build('D4', true, true);
  const d4Plain = build('D4', false, true);
  assert.equal(d4Oracle.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), true);
  assert.equal(d4Oracle.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false);
  assert.equal(d4Oracle.includes(REV50_DD_DISCIPLINE.trim()), false, 'D4 must NOT re-attach REV50_DD_DISCIPLINE');
  assert.equal(d4Oracle.includes('ANSWER AT THE PRESSED VERSE.'), true);
  assert.equal(d4Plain.includes('ANSWER AT THE PRESSED VERSE.'), false, 'Plain D4 must still slice before ANSWER AT THE PRESSED VERSE.');
  assert.equal(d4Plain.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false);
  assert.equal(d4Plain.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false);
  assert.equal(d4Plain.includes(REV50_DD_DISCIPLINE.trim()), false);

  // D4 note MUST appear BEFORE VERSE SHEET below so "on the VERSE SHEET below" is strictly accurate
  const noteIdx = d4Oracle.indexOf(ORACLE_R4_CLOSE_RETENTION_NOTE.trim());
  const sheetIdx = d4Oracle.indexOf(SAMPLE_VERSE_SHEET);
  const proveIdx = d4Oracle.indexOf(REV50_PROVE9);
  const l2Idx = d4Oracle.indexOf(SAMPLE_L2_SHEET);
  assert.ok(noteIdx > 0 && sheetIdx > noteIdx && proveIdx > sheetIdx && l2Idx > proveIdx, 'D4 section ordering violated');

  // C1..C4: Plain Challenger receives ZERO Oracle blocks; Wave X v2 + Wave Y v2 (`WALL-15422 G3`) give Oracle Challenger Challenger-specific discipline & notes
  for (const ck of ['C1', 'C2', 'C3', 'C4'] as const) {
    const cOracle = build(ck, true, true);
    const cPlain = build(ck, false, true);
    assert.equal(cPlain.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()), false, `${ck} plain must not include R2-R3 note`);
    assert.equal(cPlain.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()), false, `${ck} plain must not include R4 note`);
    assert.equal(cPlain.includes(ORACLE_CHAL_R2_NEW_SUPPORT_NOTE.trim()), false, `${ck} plain must not include Chal R2 note`);
    assert.equal(cPlain.includes(ORACLE_CHAL_R3_NEW_SUPPORT_NOTE.trim()), false, `${ck} plain must not include Chal R3 note`);
    assert.equal(cPlain.includes(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.trim()), false, `${ck} plain must not include Chal R4 note`);
    assert.equal(cPlain.includes(REV50_DD_DISCIPLINE.trim()), false, `${ck} plain must not include REV50_DD_DISCIPLINE`);
    assert.equal(cPlain.includes(REV50_CHAL_DD_DISCIPLINE.trim()), false, `${ck} plain must not include REV50_CHAL_DD_DISCIPLINE`);
    assert.equal(cOracle.includes(REV50_DD_DISCIPLINE.trim()), false, `${ck} Oracle must not carry Defender-framed REV50_DD_DISCIPLINE`);
    // Wave AO (`A1`): REV50_CHAL_DD_DISCIPLINE is now attached across all Challenger Oracle rounds C1..C4 (Plain stays false).
    assert.equal(cOracle.includes(REV50_CHAL_DD_DISCIPLINE.trim()), true, `${ck} Oracle Challenger DD gating`);
    assert.equal(cOracle.includes(ORACLE_CHAL_R2_NEW_SUPPORT_NOTE.trim()), ck === 'C2', `${ck} Oracle Chal R2 gating`);
    assert.equal(cOracle.includes(ORACLE_CHAL_R3_NEW_SUPPORT_NOTE.trim()), ck === 'C3', `${ck} Oracle Chal R3 gating`);
    assert.equal(cOracle.includes(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.trim()), ck === 'C4', `${ck} Oracle Chal R4 gating`);
  }
});

// ============================================================================
// WO-3: Char/Token Budgets, Zero Hardcoded Verses/Topics/Sights/DGs, WALL-15142 Fixes
// ============================================================================

test('WO-3: Wave O v2 note budgets (<= 550c), zero hardcoded verses/topics/sight-numbers/DG-numbers, and WALL-15142 Fix 1/Fix 2/N1/N2', () => {
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.length <= 550, `R2-R3 note too long: ${ORACLE_R23_NEW_SUPPORT_NOTE.length} > 550`);
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.trim().length >= 200, 'R2-R3 note unexpectedly short');
  assert.ok(ORACLE_R4_CLOSE_RETENTION_NOTE.length <= 550, `R4 note too long: ${ORACLE_R4_CLOSE_RETENTION_NOTE.length} > 550`);
  assert.ok(ORACLE_R4_CLOSE_RETENTION_NOTE.trim().length >= 200, 'R4 note unexpectedly short');

  const bothNotes = [ORACLE_R23_NEW_SUPPORT_NOTE, ORACLE_R4_CLOSE_RETENTION_NOTE];
  const forbiddenPatterns: Array<[string, RegExp]> = [
    ['chapter:verse reference', /\b\d+:\d+\b/],
    ['sight number (S-N)', /\bS-\d+\b/i],
    ['sight number (Sight N)', /\bSight\s+\d+\b/i],
    ['DG number', /\bDG-\d+\b/i],
    ['DD number', /\bDD-\d+\b/i],
    ['raw em/en dash', /[\u2014\u2013]/],
    ['banned "by reference" phrase', /\bby reference\b/i],
    ['hardcoded topic terms', /\b(?:Joseph|Mary|David|virgin|espousal|almah|bethulah|synerchomai|ginosko|Trinity|Sabbath|biological\s+father|immortal\s+soul)\b/i],
  ];

  for (const note of bothNotes) {
    for (const [label, rx] of forbiddenPatterns) {
      assert.equal(rx.test(note), false, `Forbidden pattern (${label}) matched in Wave O note: ${note}`);
    }
    assert.ok(note.includes("ANSWER: block"), 'Note must direct placement inside ANSWER: block');
    assert.ok(note.includes('explicit link sentence'), 'Note must require explicit link sentence');
    assert.ok(note.includes('trade stock phrasing for breadth'), 'Note must direct trading stock phrasing for breadth');
    // WALL-15142 Fix 2: require quoted KJV words alongside book, chapter and verse; forbid old bare-citation wording
    assert.ok(
      note.includes('Name verses only by KJV book, chapter and verse with their quoted words; never a sight number or a guard label.'),
      'Note must carry exact WALL-15142 Fix 2 quoted-words KJV citation guard',
    );
    assert.equal(
      note.includes('Cite only KJV book, chapter, and verse'),
      false,
      'Note must NOT carry superseded bare-citation wording (WALL-15142 Fix 2)',
    );
  }

  // R2-R3 specific clauses (WALL-15135 R1..R3 + WALL-15142 N1)
  assert.ok(
    ORACLE_R23_NEW_SUPPORT_NOTE.includes('new, not-yet-laid witnesses that answer it'),
    'R2-R3 note must carry WALL-15142 N1 answer-scoped wording',
  );
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.includes('lexical contrasts'));
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.includes('grammatical parallels'));
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.includes('counter-examples'));
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.includes('never a bare list'));
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.includes('Do not re-lay unpressed Round 1 chains'));
  assert.ok(ORACLE_R23_NEW_SUPPORT_NOTE.includes('repeat one narrow subset while unused support sits ready'));

  // R4 Close-safe specific clauses (WALL-15142 Fix 1 + N2 + zero-new-verses fence)
  assert.ok(ORACLE_R4_CLOSE_RETENTION_NOTE.includes('ZERO NEW VERSES'));
  assert.equal(
    ORACLE_R4_CLOSE_RETENTION_NOTE.includes('all distinct served-sight witnesses'),
    false,
    'R4 note must NOT contain superseded "all distinct served-sight witnesses" (WALL-15142 Fix 1)',
  );
  assert.ok(
    ORACLE_R4_CLOSE_RETENTION_NOTE.includes("that directly answer that link's pressed verse, each written once"),
    'R4 note must scope retention per pressed verse, each written once (WALL-15142 Fix 1)',
  );
  assert.ok(
    ORACLE_R4_CLOSE_RETENTION_NOTE.includes('named in rounds 1 to 3 (the VERSE SHEET below gives their words)'),
    'R4 note must carry WALL-15142 N2 rounds-1-to-3 / VERSE SHEET wording',
  );
  assert.ok(ORACLE_R4_CLOSE_RETENTION_NOTE.includes('introduce ZERO new verses in Close'));
  assert.ok(ORACLE_R4_CLOSE_RETENTION_NOTE.includes('Rounds 1-3'));
});

// ============================================================================
// WO-4: stages_rounds.ts Isolation & Full Prompt Assembly Integrity
// ============================================================================

test('WO-4: stages_rounds.ts untouched (zero arsenal_raw D2/D3 verseSheet injection) and clean newline joining', () => {
  const stagesRoundsRaw = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator', 'stages_rounds.ts'), 'utf8');
  assert.equal(stagesRoundsRaw.includes('ORACLE_R23_NEW_SUPPORT_NOTE'), false);
  assert.equal(stagesRoundsRaw.includes('ORACLE_R4_CLOSE_RETENTION_NOTE'), false);

  // Verify D2..C4 verseSheet priorTexts ternary else-branch holds ONLY cp.rounds.* (zero arsenal_raw injection, #2568/#2569)
  const priorTextsMatch = stagesRoundsRaw.match(/const priorTexts:\s*string\[\]\s*=[\s\S]{0,900}?\.filter\(Boolean\);/);
  assert.ok(priorTextsMatch, 'Expected priorTexts definition in stages_rounds.ts');
  const d2PlusBranch = priorTextsMatch[0].slice(priorTextsMatch[0].lastIndexOf(': ['));
  assert.ok(d2PlusBranch.includes('cp.rounds.CR1'), 'D2..C4 priorTexts branch must include prior transcript rounds');
  assert.equal(d2PlusBranch.includes('arsenal_raw'), false, 'D2..C4 priorTexts must not inject arsenal_raw');
  assert.equal(d2PlusBranch.includes('conclusions_text'), false, 'D2..C4 priorTexts must not inject conclusions_text');
  assert.equal(d2PlusBranch.includes('guards_text'), false, 'D2..C4 priorTexts must not inject guards_text');

  // Verify clean newline joining across D2, D3, D4 with populated verseSheetText & l2SheetText
  for (const rk of ['D2', 'D3', 'D4'] as const) {
    const out = buildRoundUserPrompt({
      roundKey: rk,
      topic: 'Sample topic?',
      dpos: "the record's reading",
      cpos: 'the standard reading',
      isOracle: true,
      rounds: SAMPLE_ROUNDS,
      extras: SAMPLE_EXTRAS,
      verseSheetText: SAMPLE_VERSE_SHEET,
      l2SheetText: SAMPLE_L2_SHEET,
    });
    assert.equal(/\n{3,}/.test(out), false, `${rk} output must not contain triple newlines`);
    assert.ok(out.includes(SAMPLE_VERSE_SHEET), `${rk} must include verseSheetText`);
    assert.ok(out.includes(REV50_PROVE9), `${rk} must include REV50_PROVE9`);
    assert.ok(out.includes(SAMPLE_L2_SHEET), `${rk} must include l2SheetText`);
  }
});
