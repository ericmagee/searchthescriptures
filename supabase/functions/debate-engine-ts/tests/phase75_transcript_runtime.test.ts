/**
 * Phase 75: Transcript Page-1 Runtime (`debate-engine-ts v0.73.9`, Hotfix 9 Rev 2) Verification Suite.
 *
 * Verifies unified debate runtime on page 1 across all 3 surfaces (operator order `2026-12-21 08:59 CST`
 * + `WALL-16187` F1-9 & N2-9 fixes):
 * - T1 (Drive Transcript + Render-Time Parity): `computeDebateRuntimeSec` & `formatDebateRuntime` +
 *   `formatDebateMarkdown` on real stored Run 67 (`2907s` -> `48m 27s`), Run 64 (`2390s` -> `39m 50s`),
 *   and Run 66 (`3052s` -> `50m 52s`), verified IDENTICAL across render-time checkpoint (before
 *   `PERSIST_AND_DRIVE` is stamped), final saved checkpoint, and SQL `runtime_sec` formula.
 * - T2 (Dashboard UI): `odv1.js` `odOpen` renders `Runtime` in BOTH top `.meta` badge strip AND
 *   the `Summary` card right next to `Date` (omits cleanly when `runtime_sec` is `0`/`null`),
 *   and `patch.js` + `index.html` carry synchronized `?v=20261221a` cache-bust tags.
 * - T3 (Guarded SQL): `sql/dash_odv1_by_id_runtime/{apply,revert}_dash_odv1_by_id_runtime.sql`
 *   align BOTH `dash_odv1_by_id(uuid)` (`6e2edd0c48d80a110996ef412db75489` -> `947ee29bee6e116a1960d54f10d6e985`)
 *   and `dash_odv1_debates()` (`7df580f0153747710adcdffed758915f` -> `71df15c9b47b6f385af03d7cc0a6d39a`),
 *   carry prior-state guards on BOTH apply and revert (`WALL-16187 N2-9`), exact grants, and balanced parens.
 * - T4 (Scope Lock): `SERVICE_VERSION === '0.73.9'`, `REV50_GUARDHOLD` & Plain `csys`/`dsys` locked.
 */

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
  const st = cp?.stage_times;
  let endMs = NaN;
  if (st && typeof st === 'object' && !Array.isArray(st)) {
    for (const [k, v] of Object.entries(st)) {
      if (k === 'PERSIST_AND_DRIVE' || !v || typeof v !== 'object') continue;
      const fin = v.finished_at ? Date.parse(v.finished_at) : NaN;
      if (Number.isFinite(fin) && (!Number.isFinite(endMs) || fin > endMs)) {
        endMs = fin;
      }
    }
  }
  if (!Number.isFinite(endMs) && row.updated_at) {
    endMs = Date.parse(row.updated_at);
  }
  const startStr = cp?.created_at || row.created_at || '';
  const startMs = startStr ? Date.parse(startStr) : NaN;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 0;
  return Math.max(0, Math.floor((endMs - startMs) / 1000));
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
  console.log('=== Phase 75: Transcript Page-1 Runtime (v0.73.9 Hotfix 9 Rev 2) Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // T1: Drive Transcript + Render-Time Parity Across Run 67, Run 64, Run 66
  // -------------------------------------------------------------------------
  await test('T1 (Drive Transcript + Render-Time Parity): Run 67 (2907s/48m 27s), Run 64 (2390s/39m 50s), and Run 66 (3052s/50m 52s) match to the exact second across render-time cp, final cp, and SQL', () => {
    const cases: Array<{ rel: string; expectedSec: number; expectedStr: string }> = [
      { rel: 'inputs/ts67/checkpoint.json', expectedSec: 2907, expectedStr: '48m 27s' },
      { rel: 'inputs/ts64/checkpoint.json', expectedSec: 2390, expectedStr: '39m 50s' },
      { rel: 'inputs/ts66/checkpoint.json', expectedSec: 3052, expectedStr: '50m 52s' },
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
  });

  // -------------------------------------------------------------------------
  // T2: Dashboard UI odOpen Renders Runtime in Meta Strip + Summary Card
  // -------------------------------------------------------------------------
  await test('T2 (Dashboard UI): odv1.js odOpen renders Runtime in meta strip & Summary card next to Date, omits when <=0, and cache-bust tags match', async () => {
    const odv1Src = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/odv1.js'), 'utf8');
    const patchSrc = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/patch.js'), 'utf8');
    const indexSrc = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/index.html'), 'utf8');

    assert.ok(patchSrc.includes('/odv1.js?v=20261221a'), 'patch.js must cache-bust odv1.js to v=20261221a');
    assert.ok(indexSrc.includes('/patch.js?v=20261221a'), 'index.html must cache-bust patch.js to v=20261221a');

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
  // T3: Guarded SQL Apply/Revert Parity for BOTH dash_odv1_by_id & dash_odv1_debates
  // -------------------------------------------------------------------------
  await test('T3 (SQL Scripts): apply & revert scripts align both dash_odv1_by_id and dash_odv1_debates with exact MD5s, prior-state guards on BOTH scripts (N2-9), and balanced parens', () => {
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
    assert.equal(applyBodies.length, 2, 'apply SQL must define both dash_odv1_by_id and dash_odv1_debates');
    assert.equal(revertBodies.length, 2, 'revert SQL must restore both dash_odv1_by_id and dash_odv1_debates');

    const [applyById, applyDebates] = applyBodies;
    const [revertById, revertDebates] = revertBodies;

    assert.equal(md5(revertById), '6e2edd0c48d80a110996ef412db75489', 'Revert dash_odv1_by_id prosrc_md5 mismatch');
    assert.equal(md5(applyById), '947ee29bee6e116a1960d54f10d6e985', 'Apply dash_odv1_by_id prosrc_md5 mismatch');
    assert.equal(md5(revertDebates), '7df580f0153747710adcdffed758915f', 'Revert dash_odv1_debates prosrc_md5 mismatch');
    assert.equal(md5(applyDebates), '71df15c9b47b6f385af03d7cc0a6d39a', 'Apply dash_odv1_debates prosrc_md5 mismatch');

    for (const [label, body] of [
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

    // Identical unified runtime_sec expression in BOTH apply functions (differing only in table qualifier)
    const formulaById =
      "(select greatest(0, floor(extract(epoch from (coalesce((select max((st.value->>'finished_at')::timestamptz) from jsonb_each(case when jsonb_typeof(dc.checkpoint->'stage_times') = 'object' then dc.checkpoint->'stage_times' else '{}'::jsonb end) as st where st.key <> 'PERSIST_AND_DRIVE' and jsonb_typeof(st.value) = 'object' and nullif(st.value->>'finished_at', '') is not null), dc.updated_at) - coalesce(nullif(dc.checkpoint->>'created_at', '')::timestamptz, dc.created_at)))))::int from debate_checkpoints dc where dc.run_token = debate_results.run_token limit 1) as runtime_sec";
    const formulaDebates = formulaById.replace('debate_results.run_token', 'r.run_token');
    assert.ok(applyById.includes(formulaById), 'dash_odv1_by_id must carry unified render-time floor formula');
    assert.ok(applyDebates.includes(formulaDebates), 'dash_odv1_debates must carry identical unified render-time floor formula');

    // Prior-state guards on BOTH apply AND revert (`WALL-16187 N2-9`)
    assert.ok(applySql.includes("IF v_by_id_md5 IS DISTINCT FROM '6e2edd0c48d80a110996ef412db75489'"));
    assert.ok(applySql.includes("IF v_debates_md5 IS DISTINCT FROM '7df580f0153747710adcdffed758915f'"));
    assert.ok(revertSql.includes("DO $guard$"), 'WALL-16187 N2-9: revert SQL must have prior-state DO $guard$ block');
    assert.ok(revertSql.includes("IF v_by_id_md5 IS DISTINCT FROM '947ee29bee6e116a1960d54f10d6e985'"));
    assert.ok(revertSql.includes("IF v_debates_md5 IS DISTINCT FROM '71df15c9b47b6f385af03d7cc0a6d39a'"));

    // Exact grants preserved on both functions in both scripts
    for (const sql of [applySql, revertSql]) {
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
  await test('T4 (Scope Lock): SERVICE_VERSION is 0.73.9, REV50_GUARDHOLD & Plain csys/dsys 0-byte locked', () => {
    assert.equal(SERVICE_VERSION, '0.73.9');
    assert.equal(sha16(REV50_GUARDHOLD), '3ce082e96b53f02a');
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
    assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9384);
    assert.equal(sha16(std.csys), 'dccd71ee307d4073');
    assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9388);
    assert.equal(sha16(rev.dsys), '7f5ad0ecb993c91f');
  });

  console.log(`\nPhase 75 complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
