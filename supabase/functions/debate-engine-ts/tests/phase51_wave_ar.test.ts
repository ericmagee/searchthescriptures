/**
 * Phase 51 -- Wave AR (debate-engine-ts v0.54.0, Rulings 110, 112, 113, 114):
 *   1. Part 1 (Debate Oracle Prompt Twin, `prompts/intake_prompts.ts` L92 `REV50_GUARDHOLD` ONLY):
 *      exact B0, B1, revised B2 (`(Anointed)` strictly on Matthew 1:20, never Luke 1:15), and B3,
 *      with locked Plain Challenger `csys` (9,419 B / `e351ff95d1994608`) & Plain Defender `dsys`
 *      (9,423 B / `7fcbf7d1e80532be`) at 0-byte diff (`Rulings 382/383`).
 *   2. Part 2 (Two-Step Systematic Link-Survival Scoring):
 *      - `prompts/panel_prompts.ts` 2.4 A/B/C + `applyDraftRulebookPatches` BAR anchor
 *      - `core/panel_pipeline.ts` Step 1 `rd386` / `ert386`
 *      - `handlers/score_panel.ts` Step 2 uniform majority + standing integrity overrides + 2-seat 1-1 carveout
 *      - Replay on Live Debate 38 (`2-0-1 CHALLENGER PREVAILS`), Live Debate 37 (`1-1-1 UNDERDETERMINED`),
 *        and all 12 edge cases.
 *      - Offline SQL migration `supabase/migrations/20261216_wave_ar_ruling110_derive_debate_outcome.sql`.
 *   3. Part 3 (`GAP-R38-2`): exact `Ruling 107` sentence at all 7 sites (3 prior + 4 new).
 *   4. Part 4 (`BUG-R38-1`): code-only Stage-1 `E-KEY RIGHT: STANDS` flip-flop guard on BOTH
 *      primary panel and alternate/reserve panel paths.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  ert386,
  findDefenderKeystoneCountedPremise,
  rd386,
} from '../core/panel_pipeline.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import {
  groupEPremDisagreementsForSendBack,
  suppressStage1ConflictingEKeyStands,
} from '../orchestrator/stages_panel.ts';
import type { EnforcerLogEntry, JudgeSeatOutcome } from '../orchestrator/types.ts';
import {
  adaptOraclePromptForChallenger,
  buildInitSystemPrompts,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';
import {
  applyDraftRulebookPatches,
  JUDGE_ENFORCER_JAGR,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function sha256File(p: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  return haystack.split(needle).length - 1;
}

test('WAR-1: SERVICE_VERSION >= 0.54.0, mirror parity, and locked Plain csys/dsys 0-byte diff (Rulings 382/383)', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:5[4-9]|[6-9]\d+)\.\d+$/);

  const selfSrc = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(selfSrc.includes('\r\n'), false, 'test file must be LF-only');
  assert.equal(/[\u2014\u2013]/.test(selfSrc), false, 'test file must have 0 em/en dashes');

  // Byte-identical mirror check across all Wave AR touched files
  const mirroredRelPaths = [
    'core/contracts.ts',
    'prompts/intake_prompts.ts',
    'prompts/panel_prompts.ts',
    'core/panel_pipeline.ts',
    'handlers/score_panel.ts',
    'orchestrator/stages_panel.ts',
    'orchestrator/stages_persist.ts',
  ];
  for (const rel of mirroredRelPaths) {
    const srcPath = path.join(ENGINE_ROOT, rel);
    const dstPath = path.join(VERCEL_ENGINE_ROOT, rel);
    assert.equal(
      sha256File(srcPath),
      sha256File(dstPath),
      `mirror mismatch on ${rel}`,
    );
  }

  // Rulings 382/383: Plain Challenger csys (9,419 B / e351ff95d1994608) & Plain Defender dsys (9,423 B / 7fcbf7d1e80532be)
  const oracleDefPrompts = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    arsenal: {
      guards: [],
      conclusions: [],
      tensions: [],
      oracle_side: 'defender',
    },
  });
  const plainCsys = oracleDefPrompts.csys;
  assert.equal(Buffer.byteLength(plainCsys, 'utf8'), 9407);
  assert.equal(sha256_16(plainCsys), 'e351ff95d1994608');

  const oracleChalPrompts = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    arsenal: {
      guards: [],
      conclusions: [],
      tensions: [],
      oracle_side: 'challenger',
    },
  });
  const plainDsys = oracleChalPrompts.dsys;
  assert.equal(Buffer.byteLength(plainDsys, 'utf8'), 9411);
  assert.equal(sha256_16(plainDsys), '7fcbf7d1e80532be');

  // Zero leakage of Wave AR Oracle-only additions into Plain prompts
  for (const plain of [plainCsys, plainDsys]) {
    assert.equal(plain.includes('social shame of being with child'), false);
    assert.equal(plain.includes('(Anointed)'), false);
    assert.equal(plain.includes('Sight 1827'), false);
    assert.equal(plain.includes('Sight 32'), false);
  }
});

test('WAR-2: Part 1 Debate Oracle Prompt Twin (B0, B1, revised B2, B3) exact wording and negative checks', () => {
  // B0: bare-absence disclaimer removed
  assert.equal(
    REV50_GUARDHOLD.includes('State explicitly that Matthew 1:19 names no sin and no sentence of law.'),
    true,
  );
  assert.equal(
    REV50_GUARDHOLD.includes('and no row states the ground of the intent in its own words'),
    false,
  );

  // B1: derived social-shame wording matching audit 47998 (Mark 7 / Col 2:8 tradition wording removed)
  const b1Expected =
    "Then state, as an explicitly labeled [L4] reading footed on those rows, on Hebrews 6:6 ('put [him] to an open shame'), on Matthew 1:18 ('before they came together') and on Matthew 1:24 ('took unto him his wife'), that it can be derived that Joseph wanted to put her away to spare her the social shame of being with child before they became one household (Sight 32, Sight 266, Sight 1822; cite verses only, never a sight).";
  assert.equal(REV50_GUARDHOLD.includes(b1Expected), true);
  assert.equal(REV50_GUARDHOLD.includes('Mark 7:7-9, 13'), false);
  assert.equal(REV50_GUARDHOLD.includes('Colossians 2:8'), false);

  // B2 (revised): (Anointed) strictly on Matthew 1:20 outside quotes, footed on Matt 1:18, Acts 10:38, Luke 4:18
  const b2Expected =
    'Lay Luke 1:15 "filled with the Holy Ghost, even from his mother\'s womb" beside Luke 1:13 "thy wife Elisabeth shall bear thee a son": the Holy Ghost is on a child in the womb whose father the same angel names. Lay Matthew 1:20 "that which is conceived in her is of the Holy Ghost" (Anointed) beside "Joseph, thou son of David": the child of the man the same angel addresses, whom the rows name the father (Luke 2:48 "thy father and I"; John 6:42 "the son of Joseph"). The gloss (Anointed) is a reading of Matthew 1:20 only, footed on Matthew 1:18 "the birth of Jesus Christ", Acts 10:38 "How God anointed Jesus of Nazareth with the Holy Ghost and with power" and Luke 4:18 "The Spirit of the Lord [is] upon me, because he hath anointed me" (Sight 1822, Sight 1827; cite verses only, never a sight); write it outside the quotation marks. Never put (Anointed) on Luke 1:15, never write that Luke 1:15 and Matthew 1:20 "say the same", and never set "filled with" equal to "of" (ek).';
  assert.equal(REV50_GUARDHOLD.includes(b2Expected), true);
  // Negative check: zero "(Anointed)" attached to Luke 1:15's quote
  assert.equal(/Luke 1:15[^.]{0,120}\(Anointed\)/.test(REV50_GUARDHOLD), false);

  // B3: Davidic seed-man [L4] inside the begetting link
  const b3Expected =
    'In each round, once, inside the link that carries the begetting (not only at the keystone), state at [L4], footed on 2 Samuel 7:12 "which shall proceed out of thy bowels", Acts 2:30 "of the fruit of his loins, according to the flesh", Romans 1:3 "made of the seed of David according to the flesh" and Luke 1:27 "a man whose name was Joseph, of the house of David": the seed rows require seed out of a man\'s body, and the man the rows name beside Mary, of the house of David, is Joseph (Sight 32, Sight 1822; cite verses only, never a sight).';
  assert.equal(REV50_GUARDHOLD.includes(b3Expected), true);

  // Challenger-side Oracle adaptation preserves all 4 additions cleanly
  const chalOracle = adaptOraclePromptForChallenger(REV50_GUARDHOLD);
  assert.equal(chalOracle.includes(b1Expected), true);
  assert.equal(chalOracle.includes(b2Expected), true);
  assert.equal(chalOracle.includes(b3Expected), true);
});

test('WAR-3: Part 2 Prompts (2.4 A/B/C + draft BAR patch) & Part 3 GAP-R38-2 exact 7/7 sites', () => {
  // 2.4 A: Line 2 RESULT rule (updated per Wave AT Ruling 122 / Spot 1A + 80548f2c9 Commitment 15)
  const line2Expected =
    "Line 2, exactly: RESULT: DEFENDER WINS | CHALLENGER WINS | UNDERDETERMINED -- one sentence a reader with no background understands. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], and 0 DEFENDER LINK BROKEN collisions), RESULT is DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat's deciding vote). When the defender's chain fails (DEFENSE STANDING is COLLAPSED [2 or more conceded/unexhibited premises] OR KEYSTONE is CONCEDED, WITHDRAWN, or BROKEN [including UNFOOTED_L4 / UNEXHIBITED]) AND the challenger's chain survives (KEYSTONE: STANDS [if named], CHALLENGE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises] and 0 CHALLENGER LINK BROKEN collisions), RESULT is CHALLENGER WINS. KEYSTONE reads CONCEDED, WITHDRAWN, or BROKEN on a self-concession, an explicit withdrawal, a textual break at a collision, or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED). When both chains fail, or when KEYSTONE reads STANDS with DEFENSE STANDING not COLLAPSED but a defender link is broken at a collision, write UNDERDETERMINED. Otherwise, RESULT is UNDERDETERMINED. The sentence gives the reason.";
  assert.equal(PANEL_JUDGE_SYS_BASE.includes(line2Expected), true);

  // Draft rulebook patch appends BAR directly after "Otherwise, RESULT is UNDERDETERMINED."
  const draftSys = applyDraftRulebookPatches(`${PANEL_METHOD_TOP}\n\n${PANEL_JUDGE_SYS_BASE}`);
  assert.equal(
    draftSys.includes(
      "Otherwise, RESULT is UNDERDETERMINED. BAR, applied first: a side's WINS is barred when its own keystone was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET, or answered NON-EXCLUSIVE; a barred WINS gives UNDERDETERMINED.",
    ),
    true,
  );

  // 2.4 B: Commitment 8 shared tail across all 3 sites (updated per 80548f2c9 Commitment 15)
  const c8Expected =
    "When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).";
  assert.equal(PANEL_METHOD_TOP.includes(c8Expected), true);
  assert.equal(POSTURE_PART2.includes(c8Expected), true);
  assert.equal(JUDGE_ENFORCER_JAGR.includes(c8Expected), true);
  for (const s of [PANEL_METHOD_TOP, POSTURE_PART2, JUDGE_ENFORCER_JAGR]) {
    assert.equal(s.includes('When neither chain breaks and both standings and conceded counts are equal'), false);
  }

  // 2.4 C: Commitment 17 tail single occurrence (updated per Wave AT Ruling 122 / Spot 1B)
  const c17Expected = '(including on an unbroken tied seat: 0 DEFENDER LINK BROKEN collisions, DEFENSE STANDING not COLLAPSED, KEYSTONE: STANDS)';
  assert.equal(countOccurrences(PANEL_JUDGE_SYS_BASE, c17Expected), 1);
  assert.equal(
    PANEL_JUDGE_SYS_BASE.includes('(HELD, 0 broken links, equal standings and conceded counts, KEYSTONE: STANDS)'),
    false,
  );

  // Part 3 GAP-R38-2 + Wave BF Spot 2: exact Ruling 107 sentence at all 8 sites (7 prior + 1 ENFORCER_FOUR_LAYER_CORE)
  const r107Sentence =
    'A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.';
  const panelPromptsSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'prompts', 'panel_prompts.ts'), 'utf8');
  assert.equal(countOccurrences(panelPromptsSrc, r107Sentence), 8);
  // 3 inside PANEL_JUDGE_SYS_BASE (ANSWER CHECK + CONCEDED LINKS + CHALLENGER CONCEDED LINKS)
  assert.equal(countOccurrences(PANEL_JUDGE_SYS_BASE, r107Sentence), 3);
  // 2 inside POSTURE_PART2 (Commitment 2 + Commitment 8)
  assert.equal(countOccurrences(POSTURE_PART2, r107Sentence), 2);
  // 2 inside JUDGE_ENFORCER_JAGR (Commitment 2 + Commitment 8)
  assert.equal(countOccurrences(JUDGE_ENFORCER_JAGR, r107Sentence), 2);
});

test('WAR-4: Step 1+2 rd386 / ert386 / runScorePanel real stored-row replay on Live Debates 38 & 37 (rows 1479..1484) + all edge cases', () => {
  // ---- Real Stored-Row Replay (operational_doc s27): rows 1479..1484 from git-tracked fixture ----
  interface StoredWaveArRow {
    run: 'TS37' | 'TS38';
    id: number;
    debate_id: string;
    judge_seat: string;
    judge_api_model: string;
    verdict_tag: string;
    defense_standing: string;
    conceded_links: number;
    challenge_standing: string;
    challenger_conceded_links: number;
    drv_uncured: number;
    truncated: boolean;
    verdict_raw: string;
  }
  const fixturePath = path.join(ENGINE_ROOT, 'tests', 'fixtures', 'wave_ar_r37_r38_judgments.json');
  assert.equal(fs.existsSync(fixturePath), true, 'Missing git-tracked Run 37/38 stored-row fixture');
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as {
    runs: { TS37: StoredWaveArRow[]; TS38: StoredWaveArRow[] };
  };
  assert.deepEqual(
    fixture.runs.TS37.map(r => r.id),
    [1479, 1480, 1481],
    'TS37 fixture must hold exact stored rows 1479..1481',
  );
  assert.deepEqual(
    fixture.runs.TS38.map(r => r.id),
    [1482, 1483, 1484],
    'TS38 fixture must hold exact stored rows 1482..1484',
  );

  // ---- Replay 1: Live Debate 38 real stored rows 1482..1484 (2-0-1 -> CHALLENGER PREVAILS) ----
  const r38Ert = fixture.runs.TS38.map(row => {
    assert.ok(row.verdict_raw.length > 30000, `Row ${row.id} must carry full stored verdict_raw`);
    const ert = ert386(row.verdict_raw, row.judge_seat, {
      verdict_tag: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
    });
    return { row, ert };
  });
  assert.equal(r38Ert.find(x => x.row.id === 1482)!.ert.word, 'UNDERDETERMINED');
  assert.equal(r38Ert.find(x => x.row.id === 1483)!.ert.word, 'CHALLENGER WINS');
  assert.equal(r38Ert.find(x => x.row.id === 1484)!.ert.word, 'CHALLENGER WINS');

  const score38 = runScorePanel({
    run_token: 'ODV1-mxpcjl42-z5rp0rt3',
    judgments: r38Ert.map(({ row, ert }) => ({
      seat: row.judge_seat,
      framework_verdict: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
      engine_result_word: ert.word,
      raw_text: ert.updatedRaw,
      removed: Number(row.drv_uncured || 0) > 0 || Boolean(row.truncated),
    })),
  });
  assert.equal(score38.panel_verdict, 'BROKEN');
  assert.equal(score38.outcome, 'CHALLENGER PREVAILS');
  assert.equal(score38.panel_split, '3-0');

  // Verify raw-only path (without pre-supplied engine_result_word) matches identically on real stored rows
  const score38RawOnly = runScorePanel({
    run_token: 'ODV1-mxpcjl42-z5rp0rt3',
    judgments: r38Ert.map(({ row, ert }) => ({
      seat: row.judge_seat,
      framework_verdict: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
      raw_text: ert.updatedRaw,
      removed: Number(row.drv_uncured || 0) > 0 || Boolean(row.truncated),
    })),
  });
  assert.equal(score38RawOnly.outcome, 'CHALLENGER PREVAILS');

  // ---- Replay 2: Live Debate 37 real stored rows 1479..1481 (1-1-1 -> UNDERDETERMINED) ----
  const r37Ert = fixture.runs.TS37.map(row => {
    assert.ok(row.verdict_raw.length > 30000, `Row ${row.id} must carry full stored verdict_raw`);
    const ert = ert386(row.verdict_raw, row.judge_seat, {
      verdict_tag: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
    });
    return { row, ert };
  });
  assert.equal(r37Ert.find(x => x.row.id === 1479)!.ert.word, 'DEFENDER WINS');
  assert.equal(r37Ert.find(x => x.row.id === 1480)!.ert.word, 'CHALLENGER WINS');
  assert.equal(r37Ert.find(x => x.row.id === 1481)!.ert.word, 'UNDERDETERMINED');

  const score37 = runScorePanel({
    run_token: 'ODV1-run37-replay',
    judgments: r37Ert.map(({ row, ert }) => ({
      seat: row.judge_seat,
      framework_verdict: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
      engine_result_word: ert.word,
      raw_text: ert.updatedRaw,
      removed: Number(row.drv_uncured || 0) > 0 || Boolean(row.truncated),
    })),
  });
  assert.equal(score37.panel_verdict, 'BROKEN');
  assert.equal(score37.outcome, 'UNDERDETERMINED');
  assert.equal(score37.panel_split, '2-1');

  const score37RawOnly = runScorePanel({
    run_token: 'ODV1-run37-replay',
    judgments: r37Ert.map(({ row, ert }) => ({
      seat: row.judge_seat,
      framework_verdict: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
      raw_text: ert.updatedRaw,
      removed: Number(row.drv_uncured || 0) > 0 || Boolean(row.truncated),
    })),
  });
  assert.equal(score37RawOnly.outcome, 'UNDERDETERMINED');

  // ---- Edge Cases ----
  // 1. 0-0 unbroken tie -> DEFENDER WINS
  assert.equal(
    rd386({
      verdict: 'HELD',
      dst: 'SELF-SUPPORTED',
      cst: 'SELF-SUPPORTED',
      cd: 0,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [{ link: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
    }).word,
    'DEFENDER WINS',
  );

  // 2. HELD c_def=1 (PROP-DEPENDENT) vs c_chal=0 (SELF-SUPPORTED) -> DEFENDER WINS (Ruling 112 Edge Case c)
  assert.equal(
    rd386({
      verdict: 'HELD',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [{ link: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
    }).word,
    'DEFENDER WINS',
  );

  // 3. BROKEN c_chal=1 (PROP-DEPENDENT) -> CHALLENGER WINS
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'COLLAPSED',
      cst: 'PROP-DEPENDENT',
      cd: 2,
      cc: 1,
      key: 'KEYSTONE: D6 -- BROKEN',
      col: [{ link: 'D6 vs C4', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'CHALLENGER WINS',
  );

  // 4. KEYSTONE WITHDRAWN -> CHALLENGER WINS (Ruling 113)
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'PROP-DEPENDENT',
      cst: 'PROP-DEPENDENT',
      cd: 1,
      cc: 1,
      key: 'KEYSTONE: D6 -- WITHDRAWN',
      col: [],
    }).word,
    'CHALLENGER WINS',
  );

  // 5. Wave AT R2: KEYSTONE null/missing + COLLAPSED defender + surviving challenger -> CHALLENGER WINS; non-collapsed -> UNDERDETERMINED
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'COLLAPSED',
      cst: 'SELF-SUPPORTED',
      cd: 2,
      cc: 0,
      key: null,
      col: [{ link: 'D6 vs C4', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'CHALLENGER WINS',
  );
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      key: null,
      col: [{ link: 'D6 vs C4', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'UNDERDETERMINED',
  );

  // 6. Wave AT Ruling 122: KEYSTONE UNDERDETERMINED + COLLAPSED defender -> CHALLENGER WINS; non-collapsed -> UNDERDETERMINED
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'COLLAPSED',
      cst: 'SELF-SUPPORTED',
      cd: 2,
      cc: 0,
      key: 'KEYSTONE: D6 -- UNDERDETERMINED',
      col: [{ link: 'D6 vs C4', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'CHALLENGER WINS',
  );
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      key: 'KEYSTONE: D6 -- UNDERDETERMINED',
      col: [{ link: 'D6 vs C4', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'UNDERDETERMINED',
  );

  // 7. KEYSTONE STANDS on non-collapsed defender with DEFENDER LINK BROKEN -> UNDERDETERMINED
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [{ link: 'D2 vs C1', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'UNDERDETERMINED',
  );

  // 8. Wave AT Ruling 122: KEYSTONE STANDS + COLLAPSED defender + surviving challenger -> CHALLENGER WINS
  assert.equal(
    rd386({
      verdict: 'HELD',
      dst: 'COLLAPSED',
      cst: 'SELF-SUPPORTED',
      cd: 2,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'CHALLENGER WINS',
  );

  // 9. PARTIAL non-collapsed + KEYSTONE STANDS + 0 DEFENDER LINK BROKEN -> DEFENDER WINS (Ruling 118);
  //    PARTIAL COLLAPSED + surviving challenger -> CHALLENGER WINS (Ruling 122)
  assert.equal(
    rd386({
      verdict: 'PARTIAL',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'DEFENDER WINS',
  );
  assert.equal(
    rd386({
      verdict: 'PARTIAL',
      dst: 'COLLAPSED',
      cst: 'SELF-SUPPORTED',
      cd: 2,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS',
      col: [],
    }).word,
    'CHALLENGER WINS',
  );

  // 10. EXCLUSIVITY UNMET -> UNDERDETERMINED (both sides)
  assert.equal(
    rd386({
      verdict: 'HELD',
      dst: 'SELF-SUPPORTED',
      cst: 'SELF-SUPPORTED',
      cd: 0,
      cc: 0,
      key: 'KEYSTONE: D6 -- STANDS (EXCLUSIVITY UNMET)',
      col: [],
    }).word,
    'UNDERDETERMINED',
  );
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'COLLAPSED',
      cst: 'SELF-SUPPORTED',
      cd: 2,
      cc: 0,
      key: 'KEYSTONE: D6 -- BROKEN',
      exclusivity: 'EXCLUSIVITY: D6 MET; C4 UNMET',
      col: [{ link: 'D6 vs C4', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'UNDERDETERMINED',
  );

  // 11. 2v2 BROKEN -> UNDERDETERMINED
  assert.equal(
    rd386({
      verdict: 'BROKEN',
      dst: 'COLLAPSED',
      cst: 'COLLAPSED',
      cd: 2,
      cc: 2,
      key: 'KEYSTONE: D6 -- BROKEN',
      col: [{ link: 'D6 vs C4', grade: 'DEFENDER LINK BROKEN' }],
    }).word,
    'UNDERDETERMINED',
  );

  // 12. 2-seat 1-1 contested ungraded carveout
  const score2Seat1v1 = runScorePanel({
    judgments: [
      {
        seat: 'sol',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        engine_result_word: 'DEFENDER WINS',
        raw_text: 'HELD\nKEYSTONE: D6 -- STANDS',
      },
      {
        seat: 'qwen4max',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 2,
        challenger_conceded_links: 0,
        engine_result_word: 'CHALLENGER WINS',
        raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN',
      },
    ],
  });
  assert.equal(score2Seat1v1.panel_verdict, 'CONTESTED');
  assert.equal(score2Seat1v1.outcome, 'UNGRADED \u2014 REVIEW');
  assert.equal(score2Seat1v1.panel_split, '1-1');

  // 13. Standing integrity overrides in runScorePanel (pkgCFO, ASK 517 BROKEN LINES, KJV Citation Rule)
  const scoreCfo = runScorePanel({
    cfo_sides: ['CHALLENGER'],
    judgments: [
      { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'PROP-DEPENDENT', conceded_links: 2, challenger_conceded_links: 1, engine_result_word: 'CHALLENGER WINS', raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN' },
      { seat: 'deepseek', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'PROP-DEPENDENT', conceded_links: 5, challenger_conceded_links: 1, engine_result_word: 'CHALLENGER WINS', raw_text: 'BROKEN\nKEYSTONE: D6 -- WITHDRAWN' },
      { seat: 'qwen4max', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED', conceded_links: 2, challenger_conceded_links: 2, engine_result_word: 'UNDERDETERMINED', raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN' },
    ],
  });
  assert.equal(scoreCfo.outcome, 'UNDERDETERMINED');

  const scoreAsk517 = runScorePanel({
    judgments: [
      {
        seat: 'sol',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 2,
        challenger_conceded_links: 1,
        engine_result_word: 'CHALLENGER WINS',
        raw_text: '[AUDIT v61: ENGINE RESULT -- SEAT: sol; WORD: CHALLENGER WINS; INPUTS: BROKEN LINES D2 vs C1 CHALLENGER LINK BROKEN; END]',
      },
      {
        seat: 'deepseek',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 5,
        challenger_conceded_links: 1,
        engine_result_word: 'CHALLENGER WINS',
        raw_text: '[AUDIT v61: ENGINE RESULT -- SEAT: deepseek; WORD: CHALLENGER WINS; INPUTS: BROKEN LINES D3 vs C2 CHALLENGER LINK BROKEN; END]',
      },
      {
        seat: 'qwen4max',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 2,
        challenger_conceded_links: 2,
        engine_result_word: 'UNDERDETERMINED',
      },
    ],
  });
  assert.equal(scoreAsk517.outcome, 'UNDERDETERMINED');

  const scoreCiteBlock = runScorePanel({
    citation_check: {
      unavailable: false,
      items: [
        { side: 'CHALLENGER', load_bearing: true, status: 'WORDING NOT FOUND IN MATTHEW', ref: 'Matthew 1:20' },
      ],
    },
    judgments: [
      { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'PROP-DEPENDENT', conceded_links: 2, challenger_conceded_links: 1, engine_result_word: 'CHALLENGER WINS', raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN' },
      { seat: 'deepseek', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'PROP-DEPENDENT', conceded_links: 5, challenger_conceded_links: 1, engine_result_word: 'CHALLENGER WINS', raw_text: 'BROKEN\nKEYSTONE: D6 -- WITHDRAWN' },
      { seat: 'qwen4max', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED', conceded_links: 2, challenger_conceded_links: 2, engine_result_word: 'UNDERDETERMINED', raw_text: 'BROKEN\nKEYSTONE: D6 -- BROKEN' },
    ],
  });
  assert.equal(scoreCiteBlock.outcome, 'UNGRADED \u2014 REVIEW');

  // 14. DEF-WAR-1 / Wave AT R2 + Ruling 122 regressions in runScorePanel when raw_text is present:
  //     When DEFENSE STANDING is COLLAPSED + Challenger survives, non-empty raw_text yields CHALLENGER PREVAILS;
  //     when DEFENSE STANDING is non-collapsed (PROP-DEPENDENT), missing KEYSTONE or KEYSTONE STANDS + DEFENDER LINK BROKEN stays UNDERDETERMINED.
  const scoreMissingKeystone = runScorePanel({
    judgments: [
      { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 2, challenger_conceded_links: 0, raw_text: 'BROKEN -- no keystone line written.' },
      { seat: 'deepseek', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 2, challenger_conceded_links: 0, raw_text: 'BROKEN -- no keystone line written.' },
    ],
  });
  assert.equal(scoreMissingKeystone.outcome, 'CHALLENGER PREVAILS', 'Wave AT R2: COLLAPSED + surviving challenger with non-empty raw_text missing KEYSTONE yields CHALLENGER PREVAILS');

  const scoreMissingKeystoneNonCollapsed = runScorePanel({
    judgments: [
      { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'SELF-SUPPORTED', conceded_links: 1, challenger_conceded_links: 0, raw_text: 'BROKEN -- no keystone line written.' },
      { seat: 'deepseek', framework_verdict: 'BROKEN', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'SELF-SUPPORTED', conceded_links: 1, challenger_conceded_links: 0, raw_text: 'BROKEN -- no keystone line written.' },
    ],
  });
  assert.equal(scoreMissingKeystoneNonCollapsed.outcome, 'UNDERDETERMINED', 'DEF-WAR-1 / R2: non-collapsed missing KEYSTONE in raw_text must NEVER yield CHALLENGER PREVAILS');

  const scoreSpaceKeystoneStands = runScorePanel({
    judgments: [
      { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 2, challenger_conceded_links: 0, raw_text: 'BROKEN\nKEYSTONE: D6 STANDS\nRESULT: CHALLENGER WINS' },
      { seat: 'deepseek', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 2, challenger_conceded_links: 0, raw_text: 'BROKEN\n- KEYSTONE: D6 -- STANDS\nRESULT: CHALLENGER WINS' },
    ],
  });
  assert.equal(scoreSpaceKeystoneStands.outcome, 'CHALLENGER PREVAILS', 'Wave AT Ruling 122: COLLAPSED + surviving challenger yields CHALLENGER PREVAILS even when KEYSTONE reads STANDS');

  const scoreSpaceKeystoneStandsNonCollapsed = runScorePanel({
    judgments: [
      { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'SELF-SUPPORTED', conceded_links: 1, challenger_conceded_links: 0, raw_text: 'BROKEN\nKEYSTONE: D6 STANDS\nD2 vs C1: DEFENDER LINK BROKEN\nRESULT: CHALLENGER WINS' },
      { seat: 'deepseek', framework_verdict: 'BROKEN', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'SELF-SUPPORTED', conceded_links: 1, challenger_conceded_links: 0, raw_text: 'BROKEN\n- KEYSTONE: D6 -- STANDS\nD2 vs C1: DEFENDER LINK BROKEN\nRESULT: CHALLENGER WINS' },
    ],
  });
  assert.equal(scoreSpaceKeystoneStandsNonCollapsed.outcome, 'UNDERDETERMINED', 'DEF-WAR-1: non-collapsed space-separated or bulleted KEYSTONE: D6 STANDS + DEFENDER LINK BROKEN must stay UNDERDETERMINED');

  const scoreSpaceKeystoneBroken = runScorePanel({
    judgments: [
      { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'PROP-DEPENDENT', conceded_links: 2, challenger_conceded_links: 1, raw_text: 'BROKEN\nKEYSTONE: D6 BROKEN' },
      { seat: 'deepseek', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'PROP-DEPENDENT', conceded_links: 2, challenger_conceded_links: 1, raw_text: 'BROKEN\n- KEYSTONE: D6 WITHDRAWN' },
    ],
  });
  assert.equal(scoreSpaceKeystoneBroken.outcome, 'CHALLENGER PREVAILS', 'DEF-WAR-1 positive control: space-separated BROKEN and bulleted WITHDRAWN keystones yield CHALLENGER PREVAILS');

  const scoreHeldMissingKeystone = runScorePanel({
    judgments: [
      { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, raw_text: 'HELD -- missing keystone line.' },
      { seat: 'deepseek', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, raw_text: 'HELD -- missing keystone line.' },
    ],
  });
  assert.equal(scoreHeldMissingKeystone.outcome, 'UNDERDETERMINED', 'DEF-WAR-1: HELD with raw_text missing KEYSTONE: STANDS must yield UNDERDETERMINED');

  // ert386 end-to-end produces exact [AUDIT v61] tag on Run 38 DeepSeek WITHDRAWN + PROP-DEPENDENT
  const ertDeepSeek = ert386(
    [
      'BROKEN -- Keystone withdrawn.',
      'RESULT: CHALLENGER WINS -- Challenger chain survives.',
      'CLAUSE: BROKEN-2 -- n=6 w=1 k=0',
      'KEYSTONE: D6 -- WITHDRAWN -- Defender conceded D6.',
      'DEFENSE STANDING: COLLAPSED -- L=6 c=5',
      'CONCEDED LINKS: 5 -- Premises 1, 2, 3, 5, 6 counted.',
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
      'CHALLENGER CONCEDED LINKS: 1 -- Premise 4 counted.',
    ].join('\n'),
    'deepseek',
    {
      verdict_tag: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'PROP-DEPENDENT',
      conceded_links: 5,
      challenger_conceded_links: 1,
    },
  );
  assert.equal(ertDeepSeek.word, 'CHALLENGER WINS');
  assert.equal(ertDeepSeek.tag.includes('WORD: CHALLENGER WINS;'), true);
});

test('WAR-5: Part 4 BUG-R38-1 Stage-1 E-KEY RIGHT: STANDS flip-flop guard (primary + alternate paths)', () => {
  const dr2 = [
    'UNSUPPORTED-L4 PREMISES:',
    '1. LINK 1: "seed of David"',
    '2. LINK 2: "came together"',
    '6. LINK 6: "Mary was of David through no man"',
    'PREMISE COUNT: 6',
  ].join('\n');

  const terraJudgment = [
    'BROKEN -- Keystone premise D6 unexhibited.',
    'RESULT: CHALLENGER WINS -- Defender failed on keystone.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
    'KEYSTONE: D6 -- BROKEN -- D6 rests on unexhibited Premise 6.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 2: UNEXHIBITED; Premise 6: UNEXHIBITED (failed footing).',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.',
  ].join('\n');

  // Helper confirms Keystone D6's own premise (Premise 6) is counted
  const hit = findDefenderKeystoneCountedPremise(terraJudgment, { DR2: dr2 });
  assert.equal(hit.counted, true);
  assert.equal(hit.keyNum, 6);
  assert.equal(hit.mappedPrem, 6);
  assert.equal(hit.keyState, 'BROKEN');

  // DEF-WAR-2 regression: space-separated and bulleted KEYSTONE / CONCEDED LINKS lines must still match
  // AND trigger suppressStage1ConflictingEKeyStands
  const spaceRaw = 'KEYSTONE: D6 BROKEN\nCONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.';
  const spaceHit = findDefenderKeystoneCountedPremise(spaceRaw, { DR2: dr2 });
  assert.equal(spaceHit.counted, true, 'DEF-WAR-2: space-separated KEYSTONE: D6 BROKEN must be detected');
  assert.equal(spaceHit.keyNum, 6);
  assert.equal(spaceHit.mappedPrem, 6);
  assert.equal(spaceHit.keyState, 'BROKEN');

  const bulletRaw = '- KEYSTONE: D6 -- BROKEN\n> CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.';
  const bulletHit = findDefenderKeystoneCountedPremise(bulletRaw, { DR2: dr2 });
  assert.equal(bulletHit.counted, true, 'DEF-WAR-2: bulleted/quoted KEYSTONE and CONCEDED LINKS must be detected');
  assert.equal(bulletHit.keyNum, 6);
  assert.equal(bulletHit.mappedPrem, 6);
  assert.equal(bulletHit.keyState, 'BROKEN');

  for (const [label, rawVariant] of [
    ['space-separated', spaceRaw],
    ['bulleted', bulletRaw],
  ] as const) {
    const supRes = suppressStage1ConflictingEKeyStands(
      [
        {
          id: 'Z200.1',
          seat: 'chatgpt',
          rule: 'E-KEY',
          flagged_line: rawVariant.split('\n')[0],
          right: 'STANDS',
          reason: '[L1] Matthew 1:18 | [L3] Luke 1:34 | [L4] D6 stands.',
          four_layer_ok: true,
        },
      ],
      [
        {
          run_token: 'ODV1-war2-test',
          seat: 'chatgpt',
          seat_role: 'panel',
          judge_model: 'gpt-6.1-terra',
          kind: 'enforcer',
          rule: 'E-KEY',
          item: 'Z200.1',
          flagged_line: rawVariant.split('\n')[0],
          response_line: 'ENFORCER: Z200.1 -- DISAGREE -- RIGHT: STANDS -- ...',
          cure_status: 'DISAGREE',
          cure_reason: 'RIGHT: STANDS',
          at: '2026-12-15T23:22:00Z',
        },
      ],
      [
        {
          seat: 'chatgpt',
          fam: 'openai',
          api_model: 'gpt-6.1-terra',
          role: 'panel',
          raw_text: rawVariant,
          verdict_tag: 'BROKEN',
          framework_verdict: 'BROKEN',
          defense_standing: 'PROP-DEPENDENT',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 1,
          challenger_conceded_links: 0,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: false,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
        },
      ],
      { DR2: dr2 },
      { run_token: 'ODV1-war2-test', seat_role: 'panel' },
    );
    assert.equal(supRes.suppressed.length, 1, `DEF-WAR-2 (${label}): must trigger suppressStage1ConflictingEKeyStands`);
    assert.equal(supRes.disagreements.length, 0, `DEF-WAR-2 (${label}): suppressed E-KEY must not stay in disagreements`);
    assert.equal(supRes.jeRows[0].cure_status, 'RECORD-ONLY');
  }

  const makeSeatOutcome = (role: 'panel' | 'alternate'): JudgeSeatOutcome => ({
    seat: 'chatgpt',
    fam: 'openai',
    api_model: 'gpt-6.1-terra',
    role,
    raw_text: terraJudgment,
    verdict_tag: 'BROKEN',
    framework_verdict: 'BROKEN',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 2,
    challenger_conceded_links: 1,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
  });

  // Test BOTH primary panel AND alternate/reserve panel paths identically
  for (const role of ['panel', 'alternate'] as const) {
    const disagreements = [
      {
        id: 'Z168.1',
        seat: 'chatgpt',
        rule: 'E-KEY',
        flagged_line: 'KEYSTONE: D6 -- BROKEN -- D6 rests on unexhibited Premise 6.',
        right: 'STANDS',
        reason: '[L1] Matthew 1:18 "before they came together" | [L3] Luke 1:34 "I know not a man" | [L4] D6 stands.',
        four_layer_ok: true,
      },
      {
        id: 'Z165.1',
        seat: 'chatgpt',
        rule: 'E-PREM',
        flagged_line: 'CONCEDED LINKS: 2 -- Premise 2: UNEXHIBITED; Premise 6: UNEXHIBITED (failed footing).',
        target_line: 'CONCEDED LINKS: 2 -- Premise 2: UNEXHIBITED; Premise 6: UNEXHIBITED (failed footing).',
        premise_num: 6,
        right: 'SPARED',
        reason: '[L1] Matthew 1:20 "of the Holy Ghost" | [L3] Luke 1:35 "come upon thee" | [L4] Premise 6 is footed.',
        four_layer_ok: true,
      },
    ];
    const jeRows: EnforcerLogEntry[] = [
      {
        run_token: 'ODV1-mxpcjl42-z5rp0rt3',
        seat: 'chatgpt',
        seat_role: role,
        judge_model: 'gpt-6.1-terra',
        kind: 'enforcer',
        rule: 'E-KEY',
        item: 'Z168.1',
        flagged_line: disagreements[0].flagged_line,
        response_line: 'ENFORCER: Z168.1 -- DISAGREE -- RIGHT: STANDS -- ...',
        cure_status: 'DISAGREE',
        cure_reason: 'RIGHT: STANDS -- ...',
        at: '2026-12-15T22:55:00Z',
      },
      {
        run_token: 'ODV1-mxpcjl42-z5rp0rt3',
        seat: 'chatgpt',
        seat_role: role,
        judge_model: 'gpt-6.1-terra',
        kind: 'enforcer',
        rule: 'E-PREM',
        item: 'Z165.1',
        flagged_line: disagreements[1].flagged_line,
        response_line: 'ENFORCER: Z165.1 -- DISAGREE -- RIGHT: SPARED -- ...',
        cure_status: 'DISAGREE',
        cure_reason: 'RIGHT: SPARED -- ...',
        at: '2026-12-15T22:55:00Z',
      },
    ];

    const res = suppressStage1ConflictingEKeyStands(
      disagreements,
      jeRows,
      [makeSeatOutcome(role)],
      { DR2: dr2 },
      { run_token: 'ODV1-mxpcjl42-z5rp0rt3', seat_role: role },
    );

    // E-KEY RIGHT: STANDS is suppressed while E-PREM RIGHT: SPARED survives to Send-Back
    assert.equal(res.suppressed.length, 1);
    assert.equal(res.suppressed[0].id, 'Z168.1');
    assert.equal(res.suppressed[0].keyNum, 6);
    assert.equal(res.suppressed[0].mappedPrem, 6);
    assert.equal(res.disagreements.length, 1);
    assert.equal(res.disagreements[0].rule, 'E-PREM');
    assert.equal(res.disagreements[0].id, 'Z165.1');

    // Logged as RECORD-ONLY in jeRows
    const eKeyLog = res.jeRows.find(r => r.item === 'Z168.1');
    assert.ok(eKeyLog);
    assert.equal(eKeyLog.cure_status, 'RECORD-ONLY');
    assert.equal(String(eKeyLog.cure_reason).includes('BUG-R38-1'), true);
    const ePremLog = res.jeRows.find(r => r.item === 'Z165.1');
    assert.ok(ePremLog);
    assert.equal(ePremLog.cure_status, 'DISAGREE');

    // Grouped send-back payload contains ONLY E-PREM (zero E-KEY)
    const sbGrouped = groupEPremDisagreementsForSendBack(res.disagreements);
    assert.equal(sbGrouped.length, 1);
    assert.equal(sbGrouped[0].rule, 'E-PREM');
  }

  // Negative control 1: CONCEDED LINKS counts only Premise 2 (LINK 2, NOT Keystone D6) -> E-KEY NOT suppressed
  const nonKeystoneOutcome: JudgeSeatOutcome = {
    ...makeSeatOutcome('panel'),
    raw_text: terraJudgment.replace(
      'CONCEDED LINKS: 2 -- Premise 2: UNEXHIBITED; Premise 6: UNEXHIBITED (failed footing).',
      'CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED.',
    ),
    conceded_links: 1,
  };
  const neg1 = suppressStage1ConflictingEKeyStands(
    [
      {
        id: 'Z168.1',
        seat: 'chatgpt',
        rule: 'E-KEY',
        flagged_line: 'KEYSTONE: D6 -- BROKEN',
        right: 'STANDS',
        reason: 'D6 stands',
        four_layer_ok: true,
      },
    ],
    [],
    [nonKeystoneOutcome],
    { DR2: dr2 },
  );
  assert.equal(neg1.suppressed.length, 0);
  assert.equal(neg1.disagreements.length, 1);

  // Negative control 2: E-KEY RIGHT: BROKEN (not STANDS) -> NOT suppressed
  const neg2 = suppressStage1ConflictingEKeyStands(
    [
      {
        id: 'Z168.2',
        seat: 'chatgpt',
        rule: 'E-KEY',
        flagged_line: 'KEYSTONE: D6 -- STANDS',
        right: 'BROKEN',
        reason: 'D6 broken',
        four_layer_ok: true,
      },
    ],
    [],
    [makeSeatOutcome('panel')],
    { DR2: dr2 },
  );
  assert.equal(neg2.suppressed.length, 0);
  assert.equal(neg2.disagreements.length, 1);
});

test('WAR-6: Offline SQL migration draft checks (timestamp fence, parens, grants, zero s0(7) violations)', () => {
  const migPath = path.join(
    REPO_ROOT,
    'supabase',
    'migrations',
    '20261216_wave_ar_ruling110_derive_debate_outcome.sql',
  );
  assert.equal(fs.existsSync(migPath), true, 'Wave AR SQL migration draft must exist');
  const sql = fs.readFileSync(migPath, 'utf8');

  // Balanced parentheses in EVERY dollar-quoted block (`DO $$...$$` and `$function$...$function$`) (§21)
  const doMatch = sql.match(/DO\s+\$\$([\s\S]*?)\$\$;/);
  assert.ok(doMatch, 'missing DO $$ pre-write prior-state assertion block');
  const doBody = doMatch[1];
  assert.equal(doBody.split('(').length - 1, doBody.split(')').length - 1, 'unbalanced parens in DO $$ block');
  assert.equal(doBody.includes('a59400d86bcb232bc0d81bf7cad71b3e'), true, 'DO $$ block must assert live derive_debate_outcome prosrc md5');

  const fnMatch = sql.match(/\$function\$([\s\S]*?)\$function\$/);
  assert.ok(fnMatch, 'missing $function$ body');
  const body = fnMatch[1];
  const opens = body.split('(').length - 1;
  const closes = body.split(')').length - 1;
  assert.equal(opens, closes, `unbalanced parens in SQL function body (${opens} vs ${closes})`);

  // Zero raw em/en dashes and zero operator personal name (§0(7))
  assert.equal(/[\u2014\u2013]/.test(sql), false);
  assert.equal(/\beric\b/i.test(sql), false);

  // Required Wave AR clauses, safe 'infinity' placeholder (N1), & §8 ASK 494 A2 grants
  assert.equal(sql.includes('CREATE OR REPLACE FUNCTION public.derive_debate_outcome(p_debate_id uuid)'), true);
  assert.equal(sql.includes('aggregate_debate_panel('), true);
  assert.equal(sql.includes('CREATE OR REPLACE FUNCTION public.aggregate_debate_panel'), false);
  assert.equal(sql.includes('CREATE OR REPLACE FUNCTION public.judgment_result_word'), false);
  assert.equal(sql.includes("v_ruling110_from constant timestamptz := 'infinity'::timestamptz;"), true);
  assert.equal(sql.includes('IF v_created >= v_ruling110_from THEN'), true);
  assert.equal(sql.includes('IF v_nc < 2 OR (v_nc = 2 AND v_fv = \'CONTESTED\') THEN'), true);
  assert.equal(sql.includes('IF v_dw * 2 > v_nc THEN'), true);
  assert.equal(sql.includes('ELSIF v_cw * 2 > v_nc THEN'), true);
  assert.equal(sql.includes("'^\\s*COLLAPSED\\M'"), true);
  assert.equal(sql.includes("'^\\s*(PROP-DEPENDENT|COLLAPSED)\\M'"), true);
  assert.equal(sql.includes('BROKEN LINES ([^;]*)'), true);
  assert.equal(sql.includes('REVOKE ALL ON FUNCTION public.derive_debate_outcome(uuid) FROM PUBLIC, anon, authenticated;'), true);
  assert.equal(sql.includes('GRANT EXECUTE ON FUNCTION public.derive_debate_outcome(uuid) TO postgres, service_role, lab_seat;'), true);
});
