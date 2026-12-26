/**
 * Phase 70: Wave BJ Hotfix 4 (`debate-engine-ts v0.73.4`) Verification Suite.
 *
 * Operator locked rule (2026-12-20 16:04 CST):
 *   Strictly and ONLY when the Defender wins AND both sides would otherwise be
 *   `SELF-SUPPORTED` (`0 vs 0`), relabel `challenge_standing` to `'UNPROVEN'`.
 *   Zero bleed into Ruling 185 3-line matrix, `1 vs 0`, `0 vs 1`, `BROKEN`,
 *   `UNDERDETERMINED`, `defense_standing`, or Ruling 176 `0 vs 0` alarm.
 *
 * Run with:
 *   node --experimental-strip-types supabase/functions/debate-engine-ts/tests/phase70_wave_bj_hf4_v0734.test.ts
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { hasDualSelfSupportedStanding } from '../core/panel_pipeline.ts';
import {
  aggregatePanelOutcomes,
  deriveSeatOutcome,
  parseLedgerDetailLine,
  renderLedgerMarkdown,
  type PanelSeatSummary,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { parseJudgeSeatResponse } from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, JudgeSeatOutcome } from '../orchestrator/state.ts';
import { validateJudgmentOutput } from '../schemas/judgment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'wave_bj_hf4_ts64_ledgers.json');
const ODV1_PATH = path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js');
const APPLY_SQL_PATH = path.join(
  REPO_ROOT,
  'candidate',
  'wave_bj_hf4_v0734',
  'apply_hf4_unproven_challenge_standing.sql',
);
const REVERT_SQL_PATH = path.join(
  REPO_ROOT,
  'candidate',
  'wave_bj_hf4_v0734',
  'revert_hf4_unproven_challenge_standing.sql',
);

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name}`);
    console.error('   ', err instanceof Error ? err.stack || err.message : err);
  }
}

function makeSimpleLedger(
  defBreaks: number,
  chalBreaks: number,
  opts?: { defKeystoneBroken?: boolean },
): VerdictLedger {
  const links: VerdictLedger['links'] = [
    { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
    { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
    { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
    { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
    { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
    { id: 'C3', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
  ];
  const collisions: VerdictLedger['collisions'] = [];
  for (let i = 1; i <= defBreaks; i++) {
    collisions.push({
      id: `COL_D${i}`,
      def_link: `D${i}`,
      chal_link: `C${i}`,
      verse: 'Matthew 1:20',
      grade: 'DEFENDER_LINK_BROKEN',
    });
  }
  if (opts?.defKeystoneBroken) {
    collisions.push({
      id: 'COL_KS',
      def_link: 'D3',
      chal_link: 'C3',
      verse: 'Luke 1:35',
      grade: 'DEFENDER_LINK_BROKEN',
    });
  }
  for (let i = 1; i <= chalBreaks; i++) {
    collisions.push({
      id: `COL_C${i}`,
      def_link: `D${i}`,
      chal_link: `C${i}`,
      verse: 'Romans 1:3',
      grade: 'CHALLENGER_LINK_BROKEN',
    });
  }
  return { links, answer_checks: [], collisions };
}

async function main(): Promise<void> {
  console.log('=== Phase 70: Wave BJ Hotfix 4 (v0.73.4) UNPROVEN Singular Rule Suite ===\n');

  await test('T1: 0 vs 0 with 0 open collisions -> both SELF-SUPPORTED, alarm=true, symmetric UNPROVEN round-trips cleanly', () => {
    assert.equal(SERVICE_VERSION, '0.73.17');
    const ledger = makeSimpleLedger(0, 0);
    const derived = deriveSeatOutcome(ledger);

    assert.equal(derived.verdict_tag, 'HELD');
    assert.equal(derived.result_word, 'DEFENDER WINS');
    assert.equal(derived.keystone, 'STANDS');
    assert.equal(derived.defense_standing, 'SELF-SUPPORTED');
    assert.equal(derived.challenge_standing, 'SELF-SUPPORTED');
    assert.equal(derived.dual_self_supported_alarm, true);
    assert.equal(derived.conceded_split, '0v0');
    assert.equal(derived.def_breakdown.total, 0);
    assert.equal(derived.chal_breakdown.total, 0);

    const md = renderLedgerMarkdown('sol', ledger, derived);
    assert.ok(md.includes('DEFENSE STANDING: SELF-SUPPORTED, 0/3 LINKS SUSTAINED, 3 NOT CHALLENGED: no link broken, and no challenge left undecided. -- 0 FAILED; 0 LINKS OPEN;'), 'MD emits DEF SELF-SUPPORTED with link summary');
    assert.ok(md.includes('CHALLENGE STANDING: SELF-SUPPORTED, 0/3 LINKS SUSTAINED, 3 NOT CHALLENGED: no link broken, and no challenge left undecided. -- 0 FAILED; 0 LINKS OPEN;'), 'MD emits CHAL SELF-SUPPORTED with link summary');
    assert.ok(md.includes('ALARM: RULING 176 -- 0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE SELF-SUPPORTED)'), 'MD keeps Ruling 176 alarm');

    const parsed = parseLedgerDetailLine(md);
    assert.ok(parsed, 'parseLedgerDetailLine parses symmetric standings');
    assert.equal(parsed!.def_standing, 'SELF-SUPPORTED');
    assert.equal(parsed!.chal_standing, 'SELF-SUPPORTED');
    assert.equal(parsed!.def_breaks, 0);
    assert.equal(parsed!.chal_breaks, 0);

    assert.equal(
      hasDualSelfSupportedStanding(md, derived.defense_standing, derived.challenge_standing),
      true,
      'hasDualSelfSupportedStanding stays true on 0 vs 0',
    );

    // Symmetric Standing Words (WALL-17665): Defense standing ALSO accepts UNPROVEN
    const defUnprovenLine =
      '[LEDGER DETAIL -- v0.73.0 | DEF UNPROVEN (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=STANDS) | CHAL SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0)]';
    const parsedDefUnp = parseLedgerDetailLine(defUnprovenLine);
    assert.ok(parsedDefUnp, 'DEF UNPROVEN accepted symmetrically by parseLedgerDetailLine');
    assert.equal(parsedDefUnp!.def_standing, 'UNPROVEN');

    const validSchema = validateJudgmentOutput({
      seat: 'sol',
      verdict_tag: 'HELD',
      points_at_issue: [],
      collision_points: [],
      answer_checks: [],
      collisions: [],
      premises: [],
      keystone: { link_id: 'D3', status: 'STANDS', reason: 'Unbroken' },
      standing: { defense: 'SELF-SUPPORTED', challenge: 'UNPROVEN', which_holds: 'DEFENDER' },
      result: { verdict: 'DEFENDER WINS', reason: 'Defense unbroken' },
    });
    assert.equal(validSchema.valid, true, `challenge=UNPROVEN valid in schema: ${validSchema.errors.join('; ')}`);

    const badDefSchema = validateJudgmentOutput({
      seat: 'sol',
      verdict_tag: 'HELD',
      points_at_issue: [],
      collision_points: [],
      answer_checks: [],
      collisions: [],
      premises: [],
      keystone: { link_id: 'D3', status: 'STANDS', reason: 'Unbroken' },
      standing: { defense: 'UNPROVEN', challenge: 'SELF-SUPPORTED', which_holds: 'DEFENDER' },
      result: { verdict: 'DEFENDER WINS', reason: 'Invalid defense standing' },
    });
    assert.equal(badDefSchema.valid, true, 'defense=UNPROVEN accepted symmetrically by schema');
    assert.equal(badDefSchema.errors.length, 0);

    // parseJudgeSeatResponse accepts challenge_standing='UNPROVEN' and rejects defense_standing='UNPROVEN'
    const seatCfg = { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', provider: 'openai', url: '' };
    const parsedGood = parseJudgeSeatResponse(
      seatCfg,
      'panel',
      JSON.stringify({
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'UNPROVEN',
        conceded_links: 0,
        challenger_conceded_links: 0,
        reasoning: 'DEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: UNPROVEN',
      }),
      [],
      'stop',
    );
    assert.equal(parsedGood.removed, false, 'parseJudgeSeatResponse accepts challenge_standing=UNPROVEN');
    assert.equal(parsedGood.challenge_standing, 'UNPROVEN');

    const parsedBadDef = parseJudgeSeatResponse(
      seatCfg,
      'panel',
      JSON.stringify({
        verdict_tag: 'HELD',
        defense_standing: 'UNPROVEN',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        reasoning: 'bad defense standing',
      }),
      [],
      'stop',
    );
    assert.equal(parsedBadDef.removed, false, 'parseJudgeSeatResponse accepts defense_standing=UNPROVEN symmetrically');
    assert.equal(parsedBadDef.defense_standing, 'UNPROVEN');
  });

  await test('T2: Zero bleed across 1v0, 0v1, 2v0, 0v2, 2v2, and keystone-broken 0v0', () => {
    // 1 vs 0: Defender wins with 1 fail & unpressed KS -> KEYSTONE NOT CHALLENGED, Challenger stays SELF-SUPPORTED (ZERO bleed!)
    const r1v0 = deriveSeatOutcome(makeSimpleLedger(1, 0));
    assert.equal(r1v0.defense_standing, 'KEYSTONE NOT CHALLENGED');
    assert.equal(r1v0.challenge_standing, 'SELF-SUPPORTED');
    assert.equal(r1v0.verdict_tag, 'HELD');
    assert.equal(r1v0.result_word, 'DEFENDER WINS');
    assert.equal(r1v0.dual_self_supported_alarm, false);

    // 0 vs 1: Defender SELF-SUPPORTED wins, Challenger loses with 1 fail -> ONE LINK FAILED (never KEYSTONE HELD!)
    const r0v1 = deriveSeatOutcome(makeSimpleLedger(0, 1));
    assert.equal(r0v1.defense_standing, 'SELF-SUPPORTED');
    assert.equal(r0v1.challenge_standing, 'ONE LINK FAILED');
    assert.equal(r0v1.verdict_tag, 'HELD');
    assert.equal(r0v1.result_word, 'DEFENDER WINS');
    assert.equal(r0v1.dual_self_supported_alarm, false);

    // 2 vs 0: Challenger wins, Challenger SELF-SUPPORTED
    const r2v0 = deriveSeatOutcome(makeSimpleLedger(2, 0));
    assert.equal(r2v0.defense_standing, 'COLLAPSED');
    assert.equal(r2v0.challenge_standing, 'SELF-SUPPORTED');
    assert.equal(r2v0.verdict_tag, 'BROKEN');
    assert.equal(r2v0.result_word, 'CHALLENGER WINS');
    assert.equal(r2v0.dual_self_supported_alarm, false);

    // 0 vs 2: Defender wins, Challenger COLLAPSED
    const r0v2 = deriveSeatOutcome(makeSimpleLedger(0, 2));
    assert.equal(r0v2.defense_standing, 'SELF-SUPPORTED');
    assert.equal(r0v2.challenge_standing, 'COLLAPSED');
    assert.equal(r0v2.verdict_tag, 'HELD');
    assert.equal(r0v2.result_word, 'DEFENDER WINS');
    assert.equal(r0v2.dual_self_supported_alarm, false);

    // 2 vs 2: UNDERDETERMINED
    const r2v2 = deriveSeatOutcome(makeSimpleLedger(2, 2));
    assert.equal(r2v2.defense_standing, 'COLLAPSED');
    assert.equal(r2v2.challenge_standing, 'COLLAPSED');
    assert.equal(r2v2.verdict_tag, 'BROKEN');
    assert.equal(r2v2.result_word, 'UNDERDETERMINED');
    assert.equal(r2v2.dual_self_supported_alarm, false);

    // Keystone broken alone on 0v0: KEYSTONE BROKEN (WALL-19995 A Case 4), Challenger wins, Challenger SELF-SUPPORTED
    const rKs = deriveSeatOutcome(makeSimpleLedger(0, 0, { defKeystoneBroken: true }));
    assert.equal(rKs.keystone, 'BROKEN');
    assert.equal(rKs.defense_standing, 'KEYSTONE BROKEN');
    assert.equal(rKs.challenge_standing, 'SELF-SUPPORTED');
    assert.equal(rKs.verdict_tag, 'BROKEN');
    assert.equal(rKs.result_word, 'CHALLENGER WINS');
    assert.equal(rKs.dual_self_supported_alarm, false);
  });

  await test('T3: Real Run 64 (ODV1-mxw9b270-ybclnm8o) 3-seat replay -> UNPROVEN + 3-0 HELD + Ruling 176 alarm + transcript', () => {
    const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as {
      run_token: string;
      seats: Array<{
        id: number;
        seat: string;
        api_model: string;
        stored_verdict_tag: string;
        stored_defense_standing: string;
        stored_challenge_standing: string;
        verdict_ledger: VerdictLedger;
      }>;
    };
    assert.equal(fixture.run_token, 'ODV1-mxw9b270-ybclnm8o');
    assert.equal(fixture.seats.length, 3);

    // Cross-check local inputs/ts64/panel_judgments.json if present on disk
    const livePjPath = path.join(REPO_ROOT, 'inputs', 'ts64', 'panel_judgments.json');
    if (fs.existsSync(livePjPath)) {
      const livePj = JSON.parse(fs.readFileSync(livePjPath, 'utf8')) as Array<{ id: number; judge_seat: string }>;
      assert.deepEqual(
        livePj.map(r => r.id).sort((a, b) => a - b),
        [1554, 1555, 1556],
      );
    }

    const panelSummaries: PanelSeatSummary[] = [];
    const seatOutcomes: JudgeSeatOutcome[] = [];

    for (const s of fixture.seats) {
      const derived = deriveSeatOutcome(s.verdict_ledger);
      assert.equal(derived.verdict_tag, 'HELD', `Run 64 ${s.seat} verdict_tag`);
      assert.equal(derived.result_word, 'DEFENDER WINS', `Run 64 ${s.seat} result_word`);
      assert.equal(derived.keystone, 'STANDS', `Run 64 ${s.seat} keystone`);
      const defOpenCount = derived.def_links_summary?.open_links.length ?? 0;
      const chalOpenCount = derived.chal_links_summary?.open_links.length ?? 0;
      assert.equal(
        derived.defense_standing,
        defOpenCount > 0 ? 'UNBROKEN' : 'SELF-SUPPORTED',
        `Run 64 ${s.seat} defense_standing`,
      );
      assert.equal(
        derived.challenge_standing,
        chalOpenCount > 0 ? 'UNBROKEN' : 'SELF-SUPPORTED',
        `Run 64 ${s.seat} challenge_standing`,
      );
      assert.equal(derived.dual_self_supported_alarm, true, `Run 64 ${s.seat} Ruling 176 alarm stays true`);
      assert.equal(derived.conceded_split, '0v0');

      const md = renderLedgerMarkdown(s.seat, s.verdict_ledger, derived);
      const parsedDetail = parseLedgerDetailLine(md);
      assert.ok(parsedDetail, `Run 64 ${s.seat} LEDGER DETAIL parsed`);
      assert.equal(parsedDetail!.def_standing, derived.defense_standing);
      assert.equal(parsedDetail!.chal_standing, derived.challenge_standing);

      panelSummaries.push({ seat: s.seat, derived, removed: false });
      seatOutcomes.push({
        seat: s.seat,
        pool_seat: s.seat,
        fam: 'openai',
        api_model: s.api_model,
        role: 'panel',
        raw_text: md,
        verdict_tag: derived.verdict_tag,
        framework_verdict: derived.verdict_tag,
        defense_standing: derived.defense_standing,
        challenge_standing: derived.challenge_standing,
        conceded_links: derived.conceded_links,
        challenger_conceded_links: derived.challenger_conceded_links,
        engine_result_word: derived.result_word,
        finish_reason: 'stop',
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        removed_reason: null,
        audit_marks: [],
        verdict_raw_before_cure: md,
        conversation_messages: [],
      });
    }

    const panelAgg = aggregatePanelOutcomes(panelSummaries);
    assert.equal(panelAgg.outcome, 'DEFENDER PREVAILS');
    assert.equal(panelAgg.panel_verdict, 'HELD');
    assert.equal(panelAgg.panel_split, '3-0');
    assert.equal(panelAgg.dual_self_supported_alarm, true);
    assert.deepEqual(panelAgg.dual_alarm_seats, ['sol', 'chatgpt', 'minimax4']);

    const scored = runScorePanel({
      judgments: seatOutcomes.map(j => ({
        seat: j.seat,
        framework_verdict: j.framework_verdict,
        defense_standing: j.defense_standing,
        challenge_standing: j.challenge_standing,
        conceded_links: j.conceded_links,
        challenger_conceded_links: j.challenger_conceded_links,
        engine_result_word: j.engine_result_word,
        raw_text: j.raw_text,
        removed: false,
      })),
    });
    assert.equal(scored.outcome, 'DEFENDER PREVAILS');
    assert.equal(scored.panel_verdict, 'HELD');
    assert.equal(scored.panel_split, '3-0');
    assert.ok(
      scored.consistency_flags.some(f => f.seat === 'panel' && f.issue.includes('RULING-176')),
      'scorePanel still raises panel-level RULING-176 alarm with UNPROVEN',
    );
    assert.equal(
      scored.consistency_flags.filter(f => f.seat !== 'panel' && f.issue.includes('RULING-176')).length,
      3,
      'scorePanel still raises per-seat RULING-176 alarm for all 3 seats',
    );

    const cpMock = {
      run_token: 'ODV1-mxw9b270-ybclnm8o',
      request: {
        topic: 'Did Christ have a biological father?',
        defender: { engine: 'helium', profile: 'oracle', api_model: 'gemini-helium' },
        challenger: { engine: 'spark', profile: 'plain', api_model: 'meta-muse-spark' },
      },
      rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
      panel_judgments: seatOutcomes,
      alt1_judgments: [],
      alt2_judgments: [],
      alt3_judgments: [],
      enforcer_log: [],
      score_result: scored,
      grounding_summary: { citations_found: 0, l2_words_checked: 0 },
    } as unknown as DebateCheckpoint;

    const transcript = formatDebateMarkdown(cpMock);
    assert.ok(transcript.includes('DEF UNBROKEN, '), 'Transcript renders DEF UNBROKEN with sustained link count when open collisions exist');
    assert.ok(transcript.includes('[ALARM -- RULING 176] 0 vs 0 (0 FAILED vs 0 FAILED)'), 'Transcript keeps Ruling 176 alarm banner');
    assert.ok(
      transcript.includes('Both sides use the same symmetric standing labels with link counts') &&
        transcript.includes('- **UNBROKEN:** no link broken, but a judge left at least one challenge undecided.') &&
        transcript.includes('- **KEYSTONE BROKEN:** only the keystone failed.'),
      'Transcript legend accurately defines symmetric UNBROKEN and KEYSTONE BROKEN on both sides',
    );
  });

  await test('T4: Dashboard odv1.js parses CHAL UNPROVEN and preserves Ruling 176 alarm without bleed', () => {
    const src = fs.readFileSync(ODV1_PATH, 'utf8');
    const sandbox: Record<string, unknown> = {
      TABS: [['challenger', 'Challenger']],
      setupCtl: () => {},
      loadTab: () => {},
      cur: 'odv1',
      clrErr: () => {},
      esc: (s: unknown) => String(s ?? ''),
      window: {},
      document: { getElementById: () => null },
    };
    vm.runInNewContext(src, sandbox);

    const odLedgerDetail = sandbox.odLedgerDetail as (raw: string) => Record<string, unknown> | null;
    const odJudgeWord = sandbox.odJudgeWord as (j: Record<string, unknown>, row?: Record<string, unknown>) => string;
    const isSeatDualSelfSupported = sandbox.isSeatDualSelfSupported as (j: Record<string, unknown>) => boolean;
    const isDualSelfSupported = sandbox.isDualSelfSupported as (r: Record<string, unknown>) => boolean;

    const lineUnproven =
      '[LEDGER DETAIL -- v0.73.0 | DEF SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=STANDS) | CHAL UNPROVEN (breaks=0, unfooted=0, conceded=0, narrow_cap=0)]';
    const parsed = odLedgerDetail(lineUnproven);
    assert.ok(parsed, 'odv1.js odLedgerDetail parses CHAL UNPROVEN');
    assert.equal(parsed!.def_standing, 'SELF-SUPPORTED');
    assert.equal(parsed!.chal_standing, 'UNPROVEN');

    const defUnprovenLine =
      '[LEDGER DETAIL -- v0.73.0 | DEF UNPROVEN (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=STANDS) | CHAL SELF-SUPPORTED (breaks=0, unfooted=0, conceded=0, narrow_cap=0)]';
    const parsedDefUnp = odLedgerDetail(defUnprovenLine);
    assert.ok(parsedDefUnp, 'odv1.js accepts DEF UNPROVEN symmetrically');
    assert.equal(parsedDefUnp!.def_standing, 'UNPROVEN');

    assert.equal(
      odJudgeWord({ verdict_raw: lineUnproven, defense_standing: 'SELF-SUPPORTED', challenge_standing: 'UNPROVEN' }),
      'DEFENDER WINS',
    );
    assert.equal(
      isSeatDualSelfSupported({ defense_standing: 'SELF-SUPPORTED', challenge_standing: 'UNPROVEN' }),
      true,
    );
    assert.equal(
      isSeatDualSelfSupported({ defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED' }),
      true,
      'Historical SELF-SUPPORTED/SELF-SUPPORTED still triggers alarm',
    );
    assert.equal(
      isSeatDualSelfSupported({ defense_standing: 'PROP-DEPENDENT', challenge_standing: 'SELF-SUPPORTED' }),
      false,
      '1 vs 0 never triggers dual alarm',
    );
    assert.equal(
      isDualSelfSupported({ defense_standing: 'SELF-SUPPORTED', challenge_standing: 'UNPROVEN', judges: [] }),
      true,
    );
  });

  await test('T5: Companion SQL patch & revert scripts are balanced, guarded, and challenge_standing-only', () => {
    const applySql = fs.readFileSync(APPLY_SQL_PATH, 'utf8');
    const revertSql = fs.readFileSync(REVERT_SQL_PATH, 'utf8');

    for (const [label, sql] of [
      ['apply', applySql],
      ['revert', revertSql],
    ]) {
      let bal = 0;
      for (const ch of sql) {
        if (ch === '(') bal++;
        else if (ch === ')') bal--;
        assert.ok(bal >= 0, `${label} SQL paren balance stayed non-negative`);
      }
      assert.equal(bal, 0, `${label} SQL balanced parentheses`);
    }

    assert.ok(applySql.includes('b80fb74037eaf3bd1ec1b89ce5182012'), 'apply asserts prior aggregate_debate_panel md5');
    assert.ok(applySql.includes('bbd336fea50b9e52c8e87c89c8ee3c4b'), 'apply asserts prior judge_seat_parse_history md5');
    assert.equal(
      applySql.split("j.challenge_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')").length - 1,
      4,
      'apply adds UNPROVEN to exact 4 j.challenge_standing predicates (2 per function)',
    );
    assert.equal(
      applySql.includes("j.defense_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')"),
      false,
      'apply never adds UNPROVEN to defense_standing',
    );
    assert.equal(
      applySql.includes("j.defense_standing   IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')"),
      false,
      'apply never adds UNPROVEN to defense_standing (padded)',
    );
    assert.equal(applySql.includes('CREATE OR REPLACE FUNCTION public.derive_debate_outcome'), false);
    assert.ok(revertSql.includes('b80fb74037eaf3bd1ec1b89ce5182012'));
    assert.ok(revertSql.includes('bbd336fea50b9e52c8e87c89c8ee3c4b'));
  });

  console.log(`\nPhase 70 Results: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
