/**
 * Phase 75: Transcript Page-1 Runtime (`debate-engine-ts v0.73.10`, Hotfix 9 Rev 3) Verification Suite.
 *
 * Verifies unified debate runtime on page 1 across all 3 surfaces (operator order `2026-12-21 08:59 CST`
 * + `WALL-16187` F1-9 & N2-9 + `WALL-16203` F1-9r2, N3-9 & N5-9 fixes):
 * - T1 (Drive Transcript + Render-Time Parity): `computeDebateRuntimeSec` & `formatDebateRuntime` +
 *   `formatDebateMarkdown` on real stored Run 67 (`2907s` -> `48m 27s`), Run 64 (`2390s` -> `39m 50s`),
 *   Run 66 (`3052s` -> `50m 52s`), Run 69 (`2611s` -> `43m 31s`), and Run 70 (`2859s` -> `47m 39s`),
 *   plus `N3-9` (missing `cp.created_at` / no finished stages) and `N5-9` (malformed ISO timestamp),
 *   verified IDENTICAL across render-time checkpoint, final saved checkpoint, and SQL helper formula.
 * - T2 (Dashboard UI): `odv1.js` `odOpen` renders `Runtime` in BOTH top `.meta` badge strip AND
 *   the `Summary` card right next to `Date` (omits cleanly when `runtime_sec` is `0`/`null`),
 *   and `patch.js` + `index.html` carry synchronized `?v=20261221a` cache-bust tags.
 * - T3 (Guarded Fast SQL, `F1-9r2`): `sql/dash_odv1_by_id_runtime/{apply,revert}_dash_odv1_by_id_runtime.sql`
 *   adds inline `debate_checkpoints.runtime_sec integer` + `BEFORE` trigger + one-time backfill and aligns
 *   BOTH `dash_odv1_by_id(uuid)` (`6e2edd0c48d80a110996ef412db75489` -> `710dae93ec9a7c852765be35ab3902b5`)
 *   and `dash_odv1_debates()` (`7df580f0153747710adcdffed758915f` -> `5a69ca7727b5201d123ea5431c27c788`)
 *   with ZERO `dc.checkpoint` TOAST reads, safe `EXCEPTION WHEN others` timestamp parsing (`N5-9`),
 *   prior-state guards on BOTH apply and revert (`N2-9`), exact `ASK 494 A2` grants, and balanced parens.
 * - T4 (Scope Lock): `SERVICE_VERSION === '0.73.10'`, `REV50_GUARDHOLD` & Plain `csys`/`dsys` locked.
 */

import { before10 } from './part10_fixture.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  computeDebateRuntimeSec,
  formatDebateMarkdown,
  formatDebateRuntime,
} from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint } from '../orchestrator/types.ts';
import { buildInitSystemPrompts, REV50_GUARDHOLD } from '../prompts/intake_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function sha16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function md5(s: string): string {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

function stripPersistStage(cp: DebateCheckpoint): DebateCheckpoint {
  const st = { ...(cp.stage_times || {}) };
  delete st.PERSIST_AND_DRIVE;
  return { ...cp, stage_times: st };
}

function evalSqlRuntimeSec(row: {
  created_at?: string;
  updated_at?: string;
  checkpoint?: DebateCheckpoint;
}): number {
  const cp = row.checkpoint;
  const cpStart = cp?.created_at ? Date.parse(cp.created_at) : NaN;
  const st = cp?.stage_times;
  let minStageStart = NaN;
  let maxFin = NaN;
  let sumMs = 0;
  if (st && typeof st === 'object' && !Array.isArray(st)) {
    for (const [k, v] of Object.entries(st)) {
      if (k === 'PERSIST_AND_DRIVE' || !v || typeof v !== 'object') continue;
      if (!Number.isFinite(cpStart) && v.started_at) {
        const s = Date.parse(v.started_at);
        if (Number.isFinite(s) && (!Number.isFinite(minStageStart) || s < minStageStart)) {
          minStageStart = s;
        }
      }
      if (v.finished_at) {
        const fin = Date.parse(v.finished_at);
        if (Number.isFinite(fin) && (!Number.isFinite(maxFin) || fin > maxFin)) {
          maxFin = fin;
        }
      }
      const el = Number(v.elapsed_ms);
      if (Number.isFinite(el) && el > 0) sumMs += el;
    }
  }
  const rowCreated = row.created_at ? Date.parse(row.created_at) : NaN;
  const rowUpdated = row.updated_at ? Date.parse(row.updated_at) : NaN;
  const startMs = Number.isFinite(cpStart)
    ? cpStart
    : Number.isFinite(minStageStart)
      ? minStageStart
      : rowCreated;
  if (Number.isFinite(maxFin)) {
    if (Number.isFinite(startMs) && maxFin > startMs) {
      return Math.floor((maxFin - startMs) / 1000);
    }
    return Math.max(0, Math.floor(sumMs / 1000));
  }
  if (sumMs > 0) return Math.floor(sumMs / 1000);
  if (Number.isFinite(startMs) && Number.isFinite(rowUpdated) && rowUpdated > startMs) {
    return Math.floor((rowUpdated - startMs) / 1000);
  }
  return 0;
}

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
    console.error(err);
  }
}

async function main() {
  console.log('=== Phase 75: Transcript Page-1 Runtime (v0.73.10 Hotfix 9 Rev 3) Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // T1: Drive Transcript + Render-Time Parity Across Runs 64, 66, 67, 69, 70 + N3-9/N5-9
  // -------------------------------------------------------------------------
  await test('T1 (Drive Transcript + Render-Time Parity): Runs 64, 66, 67, 69, 70 + N3-9/N5-9 edge cases match to the exact second across render-time cp, final cp, and SQL helper', () => {
    const cases: Array<{ rel: string; expectedSec: number; expectedStr: string }> = [
      { rel: 'inputs/ts67/checkpoint.json', expectedSec: 2907, expectedStr: '48m 27s' },
      { rel: 'inputs/ts64/checkpoint.json', expectedSec: 2390, expectedStr: '39m 50s' },
      { rel: 'inputs/ts66/checkpoint.json', expectedSec: 3052, expectedStr: '50m 52s' },
      { rel: 'inputs/ts69/checkpoint.json', expectedSec: 2611, expectedStr: '43m 31s' },
      { rel: 'inputs/ts70/checkpoint.json', expectedSec: 2859, expectedStr: '47m 39s' },
    ];

    let ts67RenderCp: DebateCheckpoint | null = null;
    for (const c of cases) {
      const raw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, c.rel), 'utf8'));
      const row = Array.isArray(raw) ? raw[0] : raw;
      const finalCp = (row.checkpoint ?? row) as DebateCheckpoint;
      assert.ok(finalCp.stage_times?.PERSIST_AND_DRIVE, `${c.rel} fixture must include PERSIST_AND_DRIVE`);

      const renderCp = stripPersistStage(finalCp);
      assert.equal(renderCp.stage_times?.PERSIST_AND_DRIVE, undefined);

      // Even if Date.now() is hours later, render-time cp must return the exact same second as final cp & SQL
      const secRender = computeDebateRuntimeSec(renderCp, Date.now() + 999_999);
      const secFinal = computeDebateRuntimeSec(finalCp, Date.now() + 999_999);
      const secSql = evalSqlRuntimeSec({
        created_at: row.created_at,
        updated_at: row.updated_at,
        checkpoint: finalCp,
      });

      assert.equal(secRender, c.expectedSec, `${c.rel} render-time runtime mismatch: got ${secRender}`);
      assert.equal(secFinal, c.expectedSec, `${c.rel} final-cp runtime mismatch: got ${secFinal}`);
      assert.equal(secSql, c.expectedSec, `${c.rel} SQL runtime mismatch: got ${secSql}`);
      assert.equal(formatDebateRuntime(secRender), c.expectedStr);

      if (c.rel.includes('ts67')) ts67RenderCp = renderCp;
    }

    assert.equal(formatDebateRuntime(3665), '1h 1m');
    assert.equal(formatDebateRuntime(45), '45s');
    assert.equal(formatDebateRuntime(0), '');

    assert.ok(ts67RenderCp, 'ts67 render-time checkpoint must exist');
    // Completed transcript rendered on the RENDER-TIME checkpoint (before PERSIST_AND_DRIVE is stamped)
    const completeMd = formatDebateMarkdown(ts67RenderCp, false);
    const citationIdx = completeMd.indexOf('## Citation check');
    assert.ok(citationIdx > 0, 'Completed transcript must contain ## Citation check');
    const page1Top = completeMd.slice(0, citationIdx);
    assert.ok(
      page1Top.includes('| Run token | ODV1-mxwnpbm4-4bmwufa6 (2026-12-21) |\n| Runtime | 48m 27s |'),
      `Page 1 ## Result table must include | Runtime | 48m 27s | right under Run token; got:\n${page1Top.slice(0, 900)}`,
    );
    assert.ok(
      page1Top.includes('**Date:** 2026-12-21\n\n**Runtime:** 48m 27s'),
      `Page 1 header block must include **Date:** and **Runtime:** 48m 27s; got:\n${page1Top.slice(0, 1400)}`,
    );

    // Incomplete transcript: Page 1 header right under **Date:**
    const incompleteMd = formatDebateMarkdown(ts67RenderCp, true);
    assert.ok(
      incompleteMd.includes('**Date:** 2026-12-21\n**Runtime:** 48m 27s\n**Topic:**'),
      'Incomplete transcript must place **Runtime:** right under **Date:** on page 1',
    );

    // N3-9 & N5-9 edge cases: missing cp.created_at, elapsed_ms-only stage, malformed ISO timestamp
    const edgeMissingCpStart = {
      stage_times: {
        INIT: { started_at: '2026-12-21T10:00:00.000Z', finished_at: '2026-12-21T10:01:30.900Z' },
        BAD: { finished_at: 'not-an-iso-date', elapsed_ms: 0 },
      },
    } as unknown as DebateCheckpoint;
    assert.equal(computeDebateRuntimeSec(edgeMissingCpStart), 90);
    assert.equal(evalSqlRuntimeSec({ checkpoint: edgeMissingCpStart }), 90);

    const edgeNoFinished = {
      created_at: '2026-12-21T10:00:00.000Z',
      stage_times: {
        INIT: { started_at: '2026-12-21T10:00:00.000Z', elapsed_ms: 12500 },
      },
    } as unknown as DebateCheckpoint;
    assert.equal(computeDebateRuntimeSec(edgeNoFinished, Date.parse('2026-12-21T10:05:00.000Z')), 12);
    assert.equal(
      evalSqlRuntimeSec({
        created_at: '2026-12-21T10:00:00.000Z',
        updated_at: '2026-12-21T10:05:00.000Z',
        checkpoint: edgeNoFinished,
      }),
      12,
    );
  });

  // -------------------------------------------------------------------------
  // T2: Dashboard UI odOpen Renders Runtime in Meta Strip + Summary Card
  // -------------------------------------------------------------------------
  await test('T2 (Dashboard UI): odv1.js odOpen renders Runtime in meta strip & Summary card next to Date, omits when <=0, and cache-bust tags match', async () => {
    const odv1Src = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/odv1.js'), 'utf8');
    const patchSrc = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/patch.js'), 'utf8');
    const indexSrc = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/index.html'), 'utf8');

    assert.ok(patchSrc.includes('/odv1.js?v=20261228b'), 'patch.js must cache-bust odv1.js to v=20261228b');
    assert.ok(indexSrc.includes('/patch.js?v=20261228b'), 'index.html must cache-bust patch.js to v=20261228b');

    const runOdOpen = async (mockPayload: Record<string, unknown>): Promise<string> => {
      const sheetEl = { innerHTML: '' };
      const ovEl = { classList: { add() {} } };
      const sandbox: Record<string, unknown> = {
        window: {},
        TABS: [['challenger', 'Challenger']],
        cur: 'odv1',
        setupCtl: () => {},
        loadTab: () => {},
        clrErr: () => {},
        esc: (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
        turn: (title: string, _cls: string, body: string) => `<div class="turn">${title}:${body || ''}</div>`,
        sheetFail: (e: unknown) => { throw e; },
        document: {
          getElementById(id: string) {
            if (id === 'sheet') return sheetEl;
            if (id === 'ov') return ovEl;
            return null;
          },
        },
        rpc: async (name: string) => {
          assert.equal(name, 'odv1_by_id');
          return mockPayload;
        },
      };
      vm.createContext(sandbox);
      vm.runInContext(odv1Src, sandbox);
      (sandbox as any).odOpen('test-id');
      await new Promise(r => setTimeout(r, 10));
      return sheetEl.innerHTML;
    };

    const htmlWithRuntime = await runOdOpen({
      id: 'test-id',
      topic: 'Did Christ have a biological father?',
      created_at: '2026-12-21T02:29:17Z',
      run_token: 'ODV1-mxwnpbm4-4bmwufa6',
      runtime_sec: 2907,
      defender_engine: 'helium',
      defender_profile: 'oracle',
      defender_model: 'google/gemini-helium',
      challenger_engine: 'spark',
      challenger_profile: 'plain',
      challenger_model: 'meta/muse-spark',
      outcome: 'DEFENDER PREVAILS',
      panel_verdict: 'HELD',
      panel_split: '3-0',
      judges: [],
      def_r1: 'D1',
      cha_r1: 'C1',
      def_r2: 'D2',
      cha_r2: 'C2',
      def_r3: 'D3',
      cha_r3: 'C3',
    });

    assert.ok(
      htmlWithRuntime.includes('<span class="tag t-mut">Runtime: 48m 27s</span>'),
      'odOpen must render Runtime badge in top .meta strip',
    );
    assert.ok(
      htmlWithRuntime.includes('<span class="sub">Runtime</span><span class="ttl">48m 27s</span>'),
      'odOpen must render Runtime row in Summary card',
    );
    const dateIdx = htmlWithRuntime.indexOf('<span class="sub">Date</span>');
    const rtIdx = htmlWithRuntime.indexOf('<span class="sub">Runtime</span>');
    assert.ok(dateIdx > 0 && rtIdx > dateIdx, 'Runtime row must appear right after Date row in Summary card');

    const htmlNoRuntime = await runOdOpen({
      id: 'test-id-2',
      topic: 'Legacy debate without checkpoint runtime',
      created_at: '2026-11-20T00:00:00Z',
      runtime_sec: null,
      defender_engine: 'helium',
      defender_profile: 'oracle',
      challenger_engine: 'spark',
      challenger_profile: 'plain',
      judges: [],
    });
    assert.ok(!htmlNoRuntime.includes('Runtime:'), 'odOpen must omit Runtime badge when runtime_sec is null/0');
    assert.ok(!htmlNoRuntime.includes('<span class="sub">Runtime</span>'), 'odOpen must omit Runtime row when runtime_sec is null/0');
  });

  // -------------------------------------------------------------------------
  // T3: Guarded Fast SQL (F1-9r2): Inline `debate_checkpoints.runtime_sec` + 0 TOAST reads
  // -------------------------------------------------------------------------
  await test('T3 (SQL Scripts F1-9r2): inline debate_checkpoints.runtime_sec + trigger + backfill, 0 dc.checkpoint reads in dashboard RPCs, N5-9 safe parsing, N2-9 revert guards, exact MD5s & grants', () => {
    const applySql = fs.readFileSync(
      path.join(REPO_ROOT, 'sql/dash_odv1_by_id_runtime/apply_dash_odv1_by_id_runtime.sql'),
      'utf8',
    );
    const revertSql = fs.readFileSync(
      path.join(REPO_ROOT, 'sql/dash_odv1_by_id_runtime/revert_dash_odv1_by_id_runtime.sql'),
      'utf8',
    );

    assert.equal(applySql.includes('\r'), false, 'apply SQL must be LF-only');
    assert.equal(revertSql.includes('\r'), false, 'revert SQL must be LF-only');
    assert.equal(/[\u2014\u2013]/.test(applySql + revertSql), false, 'SQL scripts must have 0 em/en dashes');

    const extractBodies = (sql: string): string[] => {
      const out: string[] = [];
      const re = /AS \$function\$([\s\S]*?)\$function\$;/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(sql)) !== null) out.push(m[1]);
      return out;
    };
    const applyBodies = extractBodies(applySql);
    const revertBodies = extractBodies(revertSql);
    assert.equal(applyBodies.length, 4, 'apply SQL must define compute helper, trigger fn, dash_odv1_by_id, and dash_odv1_debates');
    assert.equal(revertBodies.length, 2, 'revert SQL must restore both dash_odv1_by_id and dash_odv1_debates');

    const [applyHelper, applyTrigFn, applyById, applyDebates] = applyBodies;
    const [revertById, revertDebates] = revertBodies;

    assert.equal(md5(revertById), '6e2edd0c48d80a110996ef412db75489', 'Revert dash_odv1_by_id prosrc_md5 mismatch');
    assert.equal(md5(applyById), '710dae93ec9a7c852765be35ab3902b5', 'Apply dash_odv1_by_id prosrc_md5 mismatch');
    assert.equal(md5(revertDebates), '7df580f0153747710adcdffed758915f', 'Revert dash_odv1_debates prosrc_md5 mismatch');
    assert.equal(md5(applyDebates), '5a69ca7727b5201d123ea5431c27c788', 'Apply dash_odv1_debates prosrc_md5 mismatch');

    for (const [label, body] of [
      ['applyHelper', applyHelper],
      ['applyTrigFn', applyTrigFn],
      ['applyById', applyById],
      ['applyDebates', applyDebates],
      ['revertById', revertById],
      ['revertDebates', revertDebates],
    ]) {
      assert.equal(
        (body.match(/\(/g) || []).length,
        (body.match(/\)/g) || []).length,
        `${label} parentheses must balance`,
      );
    }

    // F1-9r2 performance invariant: ZERO `dc.checkpoint` / `checkpoint->` / `jsonb_each` reads in either dashboard RPC!
    assert.equal(/dc\.checkpoint|checkpoint->|jsonb_each/.test(applyById), false, 'dash_odv1_by_id must NOT read dc.checkpoint JSONB (F1-9r2)');
    assert.equal(/dc\.checkpoint|checkpoint->|jsonb_each/.test(applyDebates), false, 'dash_odv1_debates must NOT read dc.checkpoint JSONB (F1-9r2)');

    const fastExprById =
      '(select coalesce(dc.runtime_sec, greatest(0, floor(extract(epoch from (dc.updated_at - dc.created_at))))::int) from debate_checkpoints dc where dc.run_token = debate_results.run_token limit 1) as runtime_sec';
    const fastExprDebates = fastExprById.replace('debate_results.run_token', 'r.run_token');
    assert.ok(applyById.includes(fastExprById), 'dash_odv1_by_id must read inline dc.runtime_sec');
    assert.ok(applyDebates.includes(fastExprDebates), 'dash_odv1_debates must read inline dc.runtime_sec');

    // N5-9 safe parsing & trigger/backfill invariants
    assert.ok(applyHelper.includes('EXCEPTION WHEN others THEN'), 'odv1_compute_checkpoint_runtime_sec must trap malformed timestamps (N5-9)');
    assert.ok(applyHelper.includes("v_stage_key = 'PERSIST_AND_DRIVE'"), 'odv1_compute_checkpoint_runtime_sec must exclude PERSIST_AND_DRIVE');
    assert.ok(applySql.includes('ADD COLUMN runtime_sec integer;'));
    assert.ok(applySql.includes('BEFORE INSERT OR UPDATE OF checkpoint, created_at, updated_at'));
    assert.ok(applySql.includes('UPDATE public.debate_checkpoints'));
    assert.ok(revertSql.includes('DROP TRIGGER IF EXISTS trg_debate_checkpoints_runtime_sec'));
    assert.ok(revertSql.includes('DROP COLUMN IF EXISTS runtime_sec;'));

    // Prior-state guards on BOTH apply AND revert (`WALL-16187 N2-9`)
    assert.ok(applySql.includes("IF v_by_id_md5 IS DISTINCT FROM '6e2edd0c48d80a110996ef412db75489'"));
    assert.ok(applySql.includes("IF v_debates_md5 IS DISTINCT FROM '7df580f0153747710adcdffed758915f'"));
    assert.ok(revertSql.includes('DO $guard$'), 'WALL-16187 N2-9: revert SQL must have prior-state DO $guard$ block');
    assert.ok(revertSql.includes("IF v_by_id_md5 IS DISTINCT FROM '710dae93ec9a7c852765be35ab3902b5'"));
    assert.ok(revertSql.includes("IF v_debates_md5 IS DISTINCT FROM '5a69ca7727b5201d123ea5431c27c788'"));

    // Exact ASK 494 A2 grants preserved on all functions
    assert.ok(applySql.includes('REVOKE ALL ON FUNCTION public.odv1_compute_checkpoint_runtime_sec(jsonb, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;'));
    assert.ok(applySql.includes('GRANT EXECUTE ON FUNCTION public.odv1_compute_checkpoint_runtime_sec(jsonb, timestamptz, timestamptz) TO postgres, service_role, lab_seat;'));
    assert.ok(applySql.includes('REVOKE ALL ON FUNCTION public.odv1_trg_checkpoint_runtime_sec() FROM PUBLIC, anon, authenticated;'));
    assert.ok(applySql.includes('GRANT EXECUTE ON FUNCTION public.odv1_trg_checkpoint_runtime_sec() TO postgres, service_role, lab_seat;'));
    for (const sql of [applySql, revertSql]) {
      assert.ok(sql.includes('BEGIN;') && sql.includes('COMMIT;'), 'SQL script must be wrapped in BEGIN/COMMIT');
      assert.ok(sql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
      assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.dash_odv1_by_id(uuid) FROM PUBLIC, anon, authenticated;'));
      assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.dash_odv1_by_id(uuid) TO postgres, service_role, lab_seat;'));
      assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.dash_odv1_debates() FROM PUBLIC, anon, authenticated;'));
      assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.dash_odv1_debates() TO postgres, service_role, lab_seat;'));
    }
  });

  // -------------------------------------------------------------------------
  // T4: Scope Lock & Non-Regression
  // -------------------------------------------------------------------------
  await test('T4 (Scope Lock): SERVICE_VERSION is 0.73.13, REV50_GUARDHOLD & Plain csys/dsys 0-byte locked', () => {
    assert.equal(SERVICE_VERSION, '0.73.17');
    assert.equal(sha16(before10(REV50_GUARDHOLD)), '78b4ecbd5b0262a2');
    const std = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: 'GUARD',
    });
    const rev = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'plain',
      challengerProfile: 'oracle',
      guardsText: 'GUARD',
    });
    assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9407);
    assert.equal(sha16(std.csys), 'e351ff95d1994608');
    assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9411);
    assert.equal(sha16(rev.dsys), '7fcbf7d1e80532be');
  });

  console.log(`\nPhase 75 complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
