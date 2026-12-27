/**
 * Phase 53 -- Wave AT (`debate-engine-ts v0.56.0`, Rulings 122 & 123; strictly offline)
 * Comprehensive Self-Contained Verification Suite:
 *
 *  - WAT-0: `SERVICE_VERSION === '0.56.0'`, `/health 200 OK`, `44/44` Vercel mirror SHA-256 parity,
 *           hygiene (`0` CRLF, `0` raw em/en dashes, `0` `node:*`, `0` `s0(7)` name, `0` `04.0`
 *           reasoning keys), and `applyDraftRulebookPatches()` zero-throw verification.
 *  - WAT-1 (Item 1 -- `Ruling 122` Option 1, `WALL-15831/15835/15841/15849/15851`):
 *           Single shared tag-agnostic `evaluateOption1ChainSurvival` used by BOTH `rd386` and
 *           `runScorePanel` (`G1`, `G2`, `C1(a)` empty `verdict_raw` -> `UNDERDETERMINED` in both
 *           cases, `R2` missing `KEYSTONE:` on non-empty raw, `R3` no null-to-0 count coercion,
 *           `N1` numeric `c >= 2` governs), committed 27-row `TS32..TS40` replay (`TS40` 3-0
 *           `CHALLENGER PREVAILS`, `TS38` 2-1 `CHALLENGER PREVAILS` stored + post-`K-SC`, `TS39`
 *           pre-C15 2-1 `DEFENDER PREVAILS`), and verbatim Spots `1A`, `1B`, `1C`, `1D` + `N3` intact.
 *  - WAT-2 (Item 2 -- `BUG-R40-1` + `WALL-15833 F1` + `WALL-15841 N2`):
 *           `isRuleOrCountOnlyL4` / `checkSubstantiveL4Inference` / `checkEnforcerFourLayerSubstance`
 *           block ALL 9 stored targets (`90586, 90650, 90725, 90730, 91125, 91128, 91210, 91280,
 *           91286`) AND pass hard textual negative controls (incl. historical `82346` shape).
 *  - WAT-3 (Item 3 -- `WALL-15836 E2` + `WALL-15841 N3`):
 *           Spot `2A` Oracle `REV50_ORACLE9` `[L3]` 6-verse MAX cap rendered on Oracle Defender &
 *           Oracle Challenger, `intake_prompts.ts:435-441` `.replace` anchors intact, and locked
 *           Plain `csys` (`9,407 B / e351ff95d1994608`) & `dsys` (`9,411 B / 7fcbf7d1e80532be`)
 *           exact 0-byte diff (`0` `DG-`/`Sight `/`S-` leaks).
 *  - WAT-4 (Item 4 -- `GAP-R40-2` + `WALL-15833 A1-A4 / P1-P4`):
 *           Verbatim Spots `3A`, `3B`, `3C`, `3D` rendered on Oracle Challenger `C3`/`C4` with `0`
 *           bleed to Plain `C3`/`C4` or Oracle Defender `D3`/`D4`.
 *  - WAT-5 (Item 5 -- `WALL-15823 M2`):
 *           `K-SC` word-boundary anchor (`D${keyNum}\b`): `D10` collision/withdrawal never matches
 *           keystone `D1`, while `D1` collision/withdrawal still matches cleanly.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase53_wave_at.test.ts
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { evaluateOption1ChainSurvival, SERVICE_VERSION } from '../core/contracts.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import {
  checkSubstantiveL4Inference,
  isRuleOrCountOnlyL4,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  ert386,
  rd386,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { handleRequest } from '../index.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  ORACLE_CHAL_C3_COACHING,
  ORACLE_CHAL_PHASE_OBJECTIVE_CORE,
  ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
  REV50_ORACLE9,
} from '../prompts/intake_prompts.ts';
import {
  applyDraftRulebookPatches,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const FIXTURE_27_PATH = path.join(HERE, 'fixtures', 'wave_at_ts32_ts40_judgments.json');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function sha256File(p: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function walkRuntimeTs(rootDir: string, rel = ''): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(path.join(rootDir, rel), { withFileTypes: true })) {
    const child = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      if (ent.name === 'tests' || ent.name === 'node_modules') continue;
      out.push(...walkRuntimeTs(rootDir, child));
    } else if (ent.isFile() && ent.name.endsWith('.ts')) {
      out.push(child);
    }
  }
  return out.sort();
}

// ============================================================================
// WAT-0: Version Bump 0.56.0, Health 200 OK, 44/44 Mirror Parity, Hygiene, Draft Patch
// ============================================================================

test('WAT-0: SERVICE_VERSION >= 0.56.0, /health 200 OK, 44/44 mirror byte parity, clean hygiene, draft patch OK', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 56, `Expected SERVICE_VERSION >= 0.56.0, got ${SERVICE_VERSION}`);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; service_version: string };
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `Expected 44 runtime files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles);

  const nameRe = new RegExp(['er', 'ic', '\\s+ma', 'gee'].join(''), 'i');
  const reasoningRe = /\b(?:reasoning_effort|thinking_budget|thinking_config)\b/i;

  for (const rel of srcFiles) {
    const sPath = path.join(ENGINE_ROOT, rel);
    const dPath = path.join(VERCEL_ENGINE_ROOT, rel);
    assert.equal(sha256File(sPath), sha256File(dPath), `Vercel mirror SHA-256 drift on ${rel}`);
    const txt = fs.readFileSync(sPath, 'utf8');
    assert.equal(txt.includes('\r\n'), false, `CRLF in ${rel}`);
    assert.equal(/[\u2013\u2014]/.test(txt), false, `raw em/en dash in ${rel}`);
    assert.equal(/from\s+['"]node:/.test(txt), false, `node:* import in runtime ${rel}`);
    assert.equal(nameRe.test(txt), false, `s0(7) personal name in ${rel}`);
    if (rel !== 'schemas/provider_adapter.ts') {
      assert.equal(reasoningRe.test(txt), false, `04.0 reasoning key in ${rel}`);
    }
  }

  // Fail-closed draft rulebook patches MUST succeed after Spot 1A edits
  const draftSys = applyDraftRulebookPatches(`${PANEL_METHOD_TOP}\n\n${PANEL_JUDGE_SYS_BASE}`);
  assert.ok(draftSys.includes('BAR, applied first:'));
});

// ============================================================================
// WAT-1: Option 1 Shared Tag-Agnostic Helper + G1/G2/C1(a)/R2/R3/N1 + Spots 1A..1D
// ============================================================================

test('WAT-1: Option 1 shared evaluateOption1ChainSurvival (G1/G2/C1(a)/R2/R3/N1), Run 40 3-0 replay, and verbatim Spots 1A..1D + N3', () => {
  // G1: PARTIAL + COLLAPSED + surviving challenger -> CHALLENGER WINS
  assert.equal(
    rd386({
      verdict: 'PARTIAL',
      dst: 'COLLAPSED',
      cd: 2,
      cst: 'SELF-SUPPORTED',
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'CHALLENGER WINS',
  );
  // Symmetric: both collapsed -> UNDERDETERMINED
  assert.equal(
    rd386({
      verdict: 'PARTIAL',
      dst: 'COLLAPSED',
      cd: 2,
      cst: 'COLLAPSED',
      cc: 2,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'UNDERDETERMINED',
  );
  // G2: completely tag-agnostic across HELD/PARTIAL/BROKEN
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'PROP-DEPENDENT',
      cd: 1,
      cst: 'SELF-SUPPORTED',
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'DEFENDER WINS',
  );
  assert.equal(
    rd386({
      verdict: 'HELD',
      dst: 'COLLAPSED',
      cd: 2,
      cst: 'PROP-DEPENDENT',
      cc: 1,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'CHALLENGER WINS',
  );

  // C1(a): empty verdict_raw returns UNDERDETERMINED in TS in BOTH collapsed and non-collapsed cases
  assert.equal(
    ert386('', 'sol', {
      verdict_tag: 'PARTIAL',
      defense_standing: 'COLLAPSED',
      conceded_links: 2,
      challenge_standing: 'SELF-SUPPORTED',
      challenger_conceded_links: 0,
    }).word,
    'UNDERDETERMINED',
  );
  assert.equal(
    ert386('', 'sol', {
      verdict_tag: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenge_standing: 'SELF-SUPPORTED',
      challenger_conceded_links: 0,
    }).word,
    'UNDERDETERMINED',
  );
  assert.equal(
    runScorePanel({
      judgments: [
        { seat: 's1', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 3, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: '' },
        { seat: 's2', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: null },
      ],
    }).outcome,
    'UNDERDETERMINED',
  );

  // WALL-15857 F1: omitted/undefined raw_text returns UNDERDETERMINED across BROKEN, HELD, PARTIAL
  // (never coercing keyState from verdict_tag)
  for (const vt of ['BROKEN', 'HELD', 'PARTIAL'] as const) {
    assert.equal(
      runScorePanel({
        judgments: [
          { seat: 's1', framework_verdict: vt, defense_standing: 'COLLAPSED', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 },
          { seat: 's2', framework_verdict: vt, defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 },
        ],
      }).outcome,
      'UNDERDETERMINED',
      `WALL-15857 F1: raw_text: undefined with ${vt} must return UNDERDETERMINED`,
    );
    assert.equal(
      runScorePanel({
        judgments: [
          { seat: 's1', framework_verdict: vt, defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, engine_result_word: 'DEFENDER WINS' },
          { seat: 's2', framework_verdict: vt, defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, engine_result_word: 'DEFENDER WINS' },
        ],
      }).outcome,
      'UNDERDETERMINED',
      `WALL-15857 F1: raw_text: undefined with ${vt} + ew=DEFENDER WINS must still fail closed to UNDERDETERMINED`,
    );
  }

  // WALL-15857 N1: un-tagged raw collision lines track the LAST grade per normalized (D<n>, C<m>) pair
  // (later regrade to UNDERDETERMINED/RETRACTED replaces earlier DEFENDER/CHALLENGER LINK BROKEN)
  const regradedDefRaw = [
    'HELD -- Regraded.',
    'KEYSTONE: D6 -- STANDS',
    'D2 vs C1 (Luke 1:35): DEFENDER LINK BROKEN -- initial break',
    'D2 vs C1 (Luke 1:35): UNDERDETERMINED -- regraded on send-back',
  ].join('\n');
  assert.equal(
    runScorePanel({
      judgments: [
        { seat: 's1', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: regradedDefRaw },
        { seat: 's2', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: regradedDefRaw },
      ],
    }).outcome,
    'DEFENDER PREVAILS',
    'WALL-15857 N1: regraded D2 vs C1 UNDERDETERMINED supersedes earlier DEFENDER LINK BROKEN',
  );
  const regradedChalRaw = [
    'PARTIAL -- Regraded.',
    'KEYSTONE: D6 -- STANDS',
    'D1 vs C3 (Matthew 1:20): CHALLENGER LINK BROKEN -- initial break',
    'D1 vs C3 (Matthew 1:20): RETRACTED -- superseded',
  ].join('\n');
  assert.equal(
    runScorePanel({
      judgments: [
        { seat: 's1', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: regradedChalRaw },
        { seat: 's2', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: regradedChalRaw },
      ],
    }).outcome,
    'CHALLENGER PREVAILS',
    'WALL-15857 N1: retracted D1 vs C3 replaces earlier CHALLENGER LINK BROKEN so surviving Challenger wins',
  );

  // WALL-15857 N3: syncPostSendBackJudgmentLines flips RESULT, WHICH HOLDS, and FINAL to CHALLENGER
  // on a CHALLENGER WINS seat driven strictly by DEFENSE STANDING: COLLAPSED alone (KEYSTONE: STANDS, 0 broken links)
  const collapsedOnlyRaw = [
    'PARTIAL -- Defender standing collapsed.',
    'RESULT: UNDERDETERMINED -- stale pre-Wave-AT result.',
    'CLAUSE: PARTIAL-2 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- D6 has 0 broken collisions.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 1, Premise 2.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D6 vs C1 (Acts 2:30): UNDERDETERMINED -- POINT: P6 -- open.',
    'LINK TALLY',
    'P6: SPLIT -- BASIS: open.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
    'FINAL: DEFENDER',
    'WHICH HOLDS: DEFENDER -- stale pre-Wave-AT which holds.',
  ].join('\n');
  const syncedCollapsedOnly = syncPostSendBackJudgmentLines(collapsedOnlyRaw, {
    syncStandingAndResult: true,
    origVerdict: 'PARTIAL',
    movedConcededSides: ['DEFENDER'],
  });
  assert.match(syncedCollapsedOnly.text, /^RESULT:\s*CHALLENGER WINS\s+\[superseded original UNDERDETERMINED/m);
  assert.match(syncedCollapsedOnly.text, /^WHICH HOLDS:\s*CHALLENGER\s+--\s+\[superseded original DEFENDER/m);
  assert.match(syncedCollapsedOnly.text, /^FINAL:\s*CHALLENGER\s+--\s+\[superseded original DEFENDER/m);
  assert.match(syncedCollapsedOnly.text, /^KEYSTONE:\s*D6\s+--\s+STANDS/m);
  assert.match(syncedCollapsedOnly.text, /^CLAUSE:\s*PARTIAL-2\b/m);

  // JSON-wrapped raw_text (unwrapReasoningText): production JSON verdict_raw with KEYSTONE inside "reasoning"
  const jsonWrappedRaw = JSON.stringify({
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    reasoning: 'HELD -- Chain holds.\nKEYSTONE: D6 -- STANDS\nD1 vs C1: UNDERDETERMINED',
  });
  assert.equal(
    runScorePanel({
      judgments: [
        { seat: 's1', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, engine_result_word: 'DEFENDER WINS', raw_text: jsonWrappedRaw },
        { seat: 's2', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, engine_result_word: 'DEFENDER WINS', raw_text: jsonWrappedRaw },
      ],
    }).outcome,
    'DEFENDER PREVAILS',
    'JSON-wrapped verdict_raw with KEYSTONE: D6 -- STANDS inside "reasoning" must unwrap cleanly',
  );

  // R2: non-empty raw with missing KEYSTONE line
  assert.equal(
    ert386('PARTIAL\nDEFENSE STANDING: COLLAPSED\nCHALLENGE STANDING: SELF-SUPPORTED\n', 'sol', {
      verdict_tag: 'PARTIAL',
      defense_standing: 'COLLAPSED',
      conceded_links: 2,
      challenge_standing: 'SELF-SUPPORTED',
      challenger_conceded_links: 0,
    }).word,
    'CHALLENGER WINS',
  );
  assert.equal(
    ert386('BROKEN\nDEFENSE STANDING: PROP-DEPENDENT\nCHALLENGE STANDING: SELF-SUPPORTED\n', 'sol', {
      verdict_tag: 'BROKEN',
      defense_standing: 'PROP-DEPENDENT',
      conceded_links: 1,
      challenge_standing: 'SELF-SUPPORTED',
      challenger_conceded_links: 0,
    }).word,
    'UNDERDETERMINED',
  );

  // R3: null/undefined counts never coerced to 0
  assert.equal(
    evaluateOption1ChainSurvival({
      verdict: 'PARTIAL',
      defenseStanding: 'COLLAPSED',
      defenderConceded: null,
      challengeStanding: 'SELF-SUPPORTED',
      challengerConceded: null,
      defenderBrokenLinks: 0,
      challengerBrokenLinks: 0,
      keyState: 'STANDS',
    }).word,
    'CHALLENGER WINS',
  );
  assert.equal(
    evaluateOption1ChainSurvival({
      verdict: 'PARTIAL',
      defenseStanding: 'COLLAPSED',
      defenderConceded: 2,
      challengeStanding: null,
      challengerConceded: null,
      defenderBrokenLinks: 0,
      challengerBrokenLinks: 0,
      keyState: 'STANDS',
    }).word,
    'UNDERDETERMINED',
  );

  // N1: numeric c >= 2 collapses even when standing label says SELF-SUPPORTED
  assert.equal(
    evaluateOption1ChainSurvival({
      verdict: 'PARTIAL',
      defenseStanding: 'SELF-SUPPORTED',
      defenderConceded: 2,
      challengeStanding: 'PROP-DEPENDENT',
      challengerConceded: 1,
      defenderBrokenLinks: 0,
      challengerBrokenLinks: 0,
      keyState: 'STANDS',
    }).word,
    'CHALLENGER WINS',
  );

  // Run 40 stored fixture rows (1488..1490) -> 3-0 CHALLENGER PREVAILS
  const rows27 = JSON.parse(fs.readFileSync(FIXTURE_27_PATH, 'utf8')) as Array<Record<string, unknown>>;
  const r40 = rows27.filter(r => [1488, 1489, 1490].includes(Number(r.id)));
  assert.equal(r40.length, 3);
  const r40Panel = runScorePanel({
    judgments: r40.map(row => {
      const ert = ert386(String(row.verdict_raw), String(row.judge_seat), {
        verdict_tag: String(row.verdict_tag),
        defense_standing: String(row.defense_standing),
        challenge_standing: String(row.challenge_standing),
        conceded_links: Number(row.conceded_links),
        challenger_conceded_links: Number(row.challenger_conceded_links),
      });
      assert.equal(ert.word, 'CHALLENGER WINS', `Run 40 row ${row.id} must score CHALLENGER WINS`);
      return {
        seat: String(row.judge_seat),
        framework_verdict: String(row.verdict_tag),
        defense_standing: String(row.defense_standing),
        challenge_standing: String(row.challenge_standing),
        conceded_links: Number(row.conceded_links),
        challenger_conceded_links: Number(row.challenger_conceded_links),
        engine_result_word: ert.word,
        raw_text: ert.updatedRaw,
      };
    }),
  });
  assert.equal(r40Panel.outcome, 'CHALLENGER PREVAILS');
  assert.equal(r40Panel.panel_verdict, 'PARTIAL');
  assert.equal(r40Panel.panel_split, '3-0');

  // Verbatim Spots 1A, 1B, 1C, 1D + N3 untouched (updated to approved 80548f2c9 Commitment 15 wording)
  assert.ok(
    PANEL_JUDGE_SYS_BASE.includes(
      "When the defender's chain fails (DEFENSE STANDING is COLLAPSED [2 or more conceded/unexhibited premises] OR KEYSTONE is CONCEDED, WITHDRAWN, or BROKEN [including UNFOOTED_L4 / UNEXHIBITED]) AND the challenger's chain survives (KEYSTONE: STANDS [if named], CHALLENGE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises] and 0 CHALLENGER LINK BROKEN collisions), RESULT is CHALLENGER WINS. KEYSTONE reads CONCEDED, WITHDRAWN, or BROKEN on a self-concession, an explicit withdrawal, a textual break at a collision, or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED).",
    ),
    'Spot 1A verbatim wording required in PANEL_JUDGE_SYS_BASE',
  );
  assert.ok(
    PANEL_JUDGE_SYS_BASE.includes(
      'Your grades and LINK TALLY FINAL line agree with your finding: RESULT governs WHICH HOLDS and FINAL: WHICH HOLDS: CHALLENGER and FINAL: CHALLENGER go with RESULT: CHALLENGER WINS (whether from verdict BROKEN or from DEFENSE STANDING: COLLAPSED with a surviving challenger), and WHICH HOLDS: DEFENDER and FINAL: DEFENDER go with RESULT: DEFENDER WINS (including on an unbroken tied seat: 0 DEFENDER LINK BROKEN collisions, DEFENSE STANDING not COLLAPSED, KEYSTONE: STANDS).',
    ),
    'Spot 1B verbatim wording (with N1+N2) required in PANEL_JUDGE_SYS_BASE',
  );
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      'a counted CONCEDED LINKS premise on a non-keystone link alone or Commitment 15 by count alone never authorizes KEYSTONE RIGHT: BROKEN or a rule-only/count-only [L4] (and grading a keystone BROKEN for lack of footing [UNFOOTED_L4 / UNEXHIBITED] still requires proved [L1]-[L4] ground showing why the keystone itself lacks footing), while DEFENSE STANDING: COLLAPSED (2 or more counted premises) with a surviving challenger chain (KEYSTONE: STANDS if named, 0 or 1 counted non-keystone premises, 0 CHALLENGER LINK BROKEN) establishes RESULT: CHALLENGER WINS even when KEYSTONE reads STANDS.',
    ),
    'Spot 1C verbatim wording required in JUDGE_ENFORCER_RULES',
  );
  assert.ok(
    ORACLE_CHAL_PHASE_OBJECTIVE_CORE.includes(
      "(an unbroken defender chain awards DEFENDER WINS by default; you win by collapsing the defender's chain to 2 or more failed links (broken, conceded or unexhibited) OR failing keystone Dn on [L1]-[L4] (broken, conceded, withdrawn or left without footing), while keeping your own chain and your own keystone intact)",
    ),
    'Spot 1D verbatim wording required in ORACLE_CHAL_PHASE_OBJECTIVE_CORE',
  );
  // N3 untouched in POSTURE_PART2 & JUDGE_ENFORCER_JAGR
  assert.ok(POSTURE_PART2.includes('my WHICH HOLDS line is my deciding vote.'));
  assert.ok(JUDGE_ENFORCER_JAGR.includes('my WHICH HOLDS line is my deciding vote.'));
});

// ============================================================================
// WAT-2: Item 2 (BUG-R40-1 + WALL-15833 F1: All 9 Stored Targets + Hard Negative Controls)
// ============================================================================

test('WAT-2: isRuleOrCountOnlyL4 blocks all 9 stored Run 39/40 rule/count-only [L4]s and passes hard textual negative controls', () => {
  const mustReject: Array<[number, string]> = [
    [90586, "The conception texts survive, but the judge counts D6's tribe premise; Commitment 15 bars grading that same keystone STANDS."],
    [90650, "Open conception and descent collisions cannot keep D6 standing under Commitment 15 when the judge counts D6's naming premise."],
    [90725, "The stated Judah descent meets the father's-house register; the judge's own count bars a STANDS keystone."],
    [90730, "Judah's evident descent and Davidic flesh remain stated; Commitment 15 breaks the keystone on its counted premise."],
    [91125, "The angel's origin clause and answer to Mary still carry D6; the five-count alone does not show which retained links failed."],
    [91128, "The sign's clock and Gospel application can stand together; the bare total does not identify a premise to count."],
    [91210, "The textual issue is how Spirit origin and Davidic flesh relate to qualified Josephic sonship; the result substitutes a count."],
    [91280, "D6's origin clause can stand while conceded premises collapse the defense; keystone standing cannot decide the whole result."],
    [91286, "Spirit origin and Davidic flesh can stand with conceded premises; the judge weighs both keystone and defense standing."],
  ];

  for (const [id, l4] of mustReject) {
    assert.equal(isRuleOrCountOnlyL4(l4, null).matched, true, `Row ${id} MUST be rejected by isRuleOrCountOnlyL4`);
    assert.equal(checkSubstantiveL4Inference(l4, null).ok, false, `Row ${id} MUST be rejected by checkSubstantiveL4Inference`);
    const syntheticLine = `O1 -- VETO -- [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] ${l4}`;
    const parsed = parseFourLayerWhy(syntheticLine);
    assert.ok(parsed?.l4);
    assert.equal(
      checkEnforcerFourLayerSubstance(syntheticLine, 'E-ERGO-OVERSIGHT').ok,
      false,
      `Row ${id} MUST fail checkEnforcerFourLayerSubstance`,
    );
  }

  // Hard textual negative controls (MUST NOT false-positive!)
  const mustAllow: Array<[string, string]> = [
    [
      'historical 82346 substantive premise distinction',
      'The five-count cannot stand because at least the naming premise answers the changed formula with a distinction between birth and reckoning.',
    ],
    [
      'textual Matthew 1:20 + Romans 1:3 inference',
      'Matthew 1:20 names Spirit origin while Romans 1:3 requires Davidic seed according to the flesh, leaving biological paternity unresolved.',
    ],
    [
      'textual Luke 1:34 present-indicative inference',
      'Luke 1:34 states Mary knew not a man at the announcement, while Luke 1:31 places conception future, so timing remains open.',
    ],
    [
      'textual Hebrews 7:14 + Numbers 1:2 reckoning inference',
      'Hebrews 7:14 calls Judah descent evident and Numbers 1:2 reckons by fathers houses, without naming Mary in David house.',
    ],
  ];

  for (const [label, l4] of mustAllow) {
    assert.equal(isRuleOrCountOnlyL4(l4, null).matched, false, `Negative control (${label}) MUST NOT match isRuleOrCountOnlyL4`);
  }
});

// ============================================================================
// WAT-3 & WAT-4: Spots 2A + 3A..3D Oracle-Only + Plain 0-Byte Diff Lock
// ============================================================================

test('WAT-3 & WAT-4: Spot 2A [L3] 6-verse MAX cap, intake_prompts.ts:435-441 anchors, Spots 3A..3D Oracle-only, and Plain 0-byte diff lock', () => {
  // Spot 2A in REV50_ORACLE9
  assert.ok(
    REV50_ORACLE9.includes('[L3] supporting KJV verses (other verses of the same chapter or other passages, at most 6 verses MAX per block), quoted with their references;'),
    'Spot 2A verbatim 6-verse cap required in REV50_ORACLE9',
  );
  assert.equal(REV50_ORACLE9.includes('[L3] every supporting KJV verse'), false);

  // Build both Oracle Defender and Oracle Challenger system prompts -> verify Spot 2A + N3 anchors
  const oracleChalSys = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nDG-8 test guard',
  });
  const oracleDefSys = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nDG-8 test guard',
  });

  // Plain locks (Rulings 382/383 + Ruling 120): exact 0-byte diff
  assert.equal(oracleDefSys.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(oracleDefSys.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(oracleChalSys.dsys.length, 9411);
  assert.equal(sha256_16(oracleChalSys.dsys), '7fcbf7d1e80532be');
  assert.equal(/\bDG-\d+\b|\bSight\s+\d+\b|\bS-\d+\b/.test(oracleDefSys.csys), false);
  assert.equal(/\bDG-\d+\b|\bSight\s+\d+\b|\bS-\d+\b/.test(oracleChalSys.dsys), false);
  assert.equal(oracleDefSys.csys.includes('at most 6 verses MAX per block'), false, 'Spot 2A must NOT leak into Plain csys');
  assert.equal(oracleChalSys.dsys.includes('at most 6 verses MAX per block'), false, 'Spot 2A must NOT leak into Plain dsys');

  // Both Oracle sides carry Spot 2A AND Challenger `.replace` anchors at intake_prompts.ts:435-441 fired cleanly (WALL-15841 N3)
  assert.ok(oracleChalSys.csys.includes('at most 6 verses MAX per block'));
  assert.ok(oracleDefSys.dsys.includes('at most 6 verses MAX per block'));
  assert.ok(
    oracleChalSys.csys.includes('Carry each charge into your Round 2 UNSUPPORTED-L4 PREMISES list (where it is graded).'),
    'WALL-15841 N3: first REV50_ORACLE9.replace anchor must fire on Oracle Challenger',
  );
  assert.ok(
    oracleChalSys.csys.includes('never use the stock phrase "It fits the link" or "It fits D<n>".'),
    'WALL-15841 N3 + Wave BF Spot 6C: second REV50_ORACLE9.replace anchor must fire on Oracle Challenger',
  );

  // Spots 3A..3D present in Oracle C3/C4 and absent in Plain C3/C4 and Oracle D3/D4
  const c3Oracle = buildRoundUserPrompt({
    roundKey: 'C3',
    topic: 'Did Christ have a biological father?',
    dpos: 'NO',
    cpos: 'YES',
    isOracle: true,
    rounds: { CR3: 'LINK 6: NARROWED TO: origin' },
  });
  const c3Plain = buildRoundUserPrompt({
    roundKey: 'C3',
    topic: 'Did Christ have a biological father?',
    dpos: 'NO',
    cpos: 'YES',
    isOracle: false,
    rounds: { CR3: 'LINK 6: NARROWED TO: origin' },
  });
  const c4Oracle = buildRoundUserPrompt({
    roundKey: 'C4',
    topic: 'Did Christ have a biological father?',
    dpos: 'NO',
    cpos: 'YES',
    isOracle: true,
    rounds: { CR4: 'Defender close' },
  });
  const c4Plain = buildRoundUserPrompt({
    roundKey: 'C4',
    topic: 'Did Christ have a biological father?',
    dpos: 'NO',
    cpos: 'YES',
    isOracle: false,
    rounds: { CR4: 'Defender close' },
  });

  assert.ok(ORACLE_CHAL_C3_COACHING.includes('bare "This is an [L4] reading" sentence alone'));
  assert.ok(c3Oracle.includes('Retain every positive row-footed reading laid in [DR1]-[DR2] through [DR3] and [DR4]'));
  assert.ok(c3Oracle.includes('name the specific positive laid [L1]/[L3] row(s) already in [DR1]-[DR3]'));
  assert.equal(c3Plain.includes('Retain every positive row-footed reading'), false);

  assert.ok(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('Also flag (a) any [CR4] admission that drops or leaves a pressed [L1]/[L3] row without a stated carrier'));
  assert.ok(c4Oracle.includes('exceeds or contradicts the defender\'s [CR3] LINK n narrowing itself'));
  assert.ok(c4Oracle.includes('never relying on bare absence or self-discounting "[L4]" disclaimers alone'));
  assert.equal(c4Plain.includes('exceeds or contradicts the defender\'s [CR3] LINK n narrowing itself'), false);
});

// ============================================================================
// WAT-5: Item 5 (WALL-15823 M2: K-SC Word-Boundary Anchor on D<n>)
// ============================================================================

test('WAT-5: M2 K-SC word-boundary anchor prevents D10 from matching keystone D1', () => {
  // KEYSTONE: D1 -- STANDS with D10 DEFENDER LINK BROKEN -> MUST NOT falsely trigger K-SC on D1
  const rawStandsD10Broken = [
    'PARTIAL -- D1 stands.',
    'KEYSTONE: D1 -- STANDS -- D1 stands.',
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- open.',
    'D10 vs C2 (Romans 1:3): DEFENDER LINK BROKEN -- broken.',
  ].join('\n');
  const ksc1 = runDeterministicCureAudit(rawStandsD10Broken, {}).items.filter(i => i.rule === 'K-SC');
  assert.equal(ksc1.length, 0, 'M2: D10 DEFENDER LINK BROKEN must NEVER match keystone D1 STANDS');

  // KEYSTONE: D1 -- WITHDRAWN with D10 WITHDRAWN (and no D1 withdrawal) -> MUST trigger K-SC on D1
  const rawWithdrawnD10 = [
    'BROKEN -- D1 withdrawn.',
    'KEYSTONE: D1 -- WITHDRAWN -- D1 withdrawn.',
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- open.',
    'D10 vs C2 (Romans 1:3): WITHDRAWN -- D10 dropped.',
  ].join('\n');
  const ksc2 = runDeterministicCureAudit(rawWithdrawnD10, {}).items.filter(i => i.rule === 'K-SC');
  assert.equal(ksc2.length, 1, 'M2: D10 WITHDRAWN must NOT excuse ungrounded KEYSTONE D1 WITHDRAWN');

  // Positive control: actual D1 DEFENDER LINK BROKEN with KEYSTONE: D1 -- STANDS -> MUST trigger K-SC
  const rawStandsD1Broken = [
    'PARTIAL -- D1 stands.',
    'KEYSTONE: D1 -- STANDS -- D1 stands.',
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- broken.',
  ].join('\n');
  const ksc3 = runDeterministicCureAudit(rawStandsD1Broken, {}).items.filter(i => i.rule === 'K-SC');
  assert.equal(ksc3.length, 1, 'M2 positive control: actual D1 DEFENDER LINK BROKEN must trigger K-SC');
});
