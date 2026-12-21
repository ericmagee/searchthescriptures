/**
 * Phase 75: Transcript Page-1 Runtime (`debate-engine-ts v0.73.9`) Verification Suite.
 *
 * Verifies debate runtime on page 1 across all 3 surfaces (operator order `2026-12-21 08:59 CST`):
 * - T1 (Drive Transcript): `computeDebateRuntimeSec` & `formatDebateRuntime` + `formatDebateMarkdown`
 *   (both completed and incomplete transcripts) on real stored `inputs/ts67/checkpoint.json` (`2913s` -> `48m 33s`).
 * - T2 (Dashboard UI): `odv1.js` `odOpen` renders `Runtime` in BOTH top `.meta` badge strip AND
 *   the `Summary` card right next to `Date` (omits cleanly when `runtime_sec` is `0`/`null`),
 *   and `patch.js` + `index.html` carry synchronized `?v=20261221a` cache-bust tags.
 * - T3 (Guarded SQL): `sql/dash_odv1_by_id_runtime/{apply,revert}_dash_odv1_by_id_runtime.sql`
 *   carry exact live prior/new `prosrc_md5` (`6e2edd0c48d80a110996ef412db75489` -> `88835b9bd811ed29ee2a6a247e40446f`),
 *   identical `runtime_sec` formula to `dash_odv1_debates()`, exact grants, and balanced parens.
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
  console.log('=== Phase 75: Transcript Page-1 Runtime (v0.73.9) Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // T1: Google Drive Transcript Page 1 Runtime (Real TS67 Replay)
  // -------------------------------------------------------------------------
  await test('T1 (Drive Transcript): Real TS67 computes exact 2913s (48m 33s) and renders **Runtime:** on page 1 of both complete & incomplete transcripts', () => {
    const raw = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'inputs/ts67/checkpoint.json'), 'utf8'),
    );
    const ts67 = (Array.isArray(raw) ? raw[0].checkpoint : raw) as DebateCheckpoint;

    const sec = computeDebateRuntimeSec(ts67);
    assert.equal(sec, 2913, `Expected TS67 wall-clock runtime 2913s (matching DB row updated_at-created_at); got ${sec}`);
    assert.equal(formatDebateRuntime(sec), '48m 33s');
    assert.equal(formatDebateRuntime(3665), '1h 1m');
    assert.equal(formatDebateRuntime(45), '45s');
    assert.equal(formatDebateRuntime(0), '');

    // Completed transcript: Page 1 top (## Result table + header meta right beneath # TRUTH App Debate)
    const completeMd = formatDebateMarkdown(ts67, false);
    const citationIdx = completeMd.indexOf('## Citation check');
    assert.ok(citationIdx > 0, 'Completed transcript must contain ## Citation check');
    const page1Top = completeMd.slice(0, citationIdx);
    assert.ok(
      page1Top.includes('| Run token | ODV1-mxwnpbm4-4bmwufa6 (2026-12-21) |\n| Runtime | 48m 33s |'),
      `Page 1 ## Result table must include | Runtime | 48m 33s | right under Run token; got:\n${page1Top.slice(0, 900)}`,
    );
    assert.ok(
      page1Top.includes('**Date:** 2026-12-21\n\n**Runtime:** 48m 33s'),
      `Page 1 header block must include **Date:** and **Runtime:** 48m 33s; got:\n${page1Top.slice(0, 1400)}`,
    );

    // Incomplete transcript: Page 1 header right under **Date:**
    const incompleteMd = formatDebateMarkdown(ts67, true);
    assert.ok(
      incompleteMd.includes('**Date:** 2026-12-21\n**Runtime:** 48m 33s\n**Topic:**'),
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
      runtime_sec: 2913,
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
      htmlWithRuntime.includes('<span class="tag t-mut">Runtime: 48m 33s</span>'),
      'odOpen must render Runtime badge in top .meta strip',
    );
    assert.ok(
      htmlWithRuntime.includes('<span class="sub">Runtime</span><span class="ttl">48m 33s</span>'),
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
  // T3: Guarded SQL Apply/Revert Parity with dash_odv1_debates()
  // -------------------------------------------------------------------------
  await test('T3 (SQL Scripts): dash_odv1_by_id apply/revert scripts match live prior/new prosrc_md5, dash_odv1_debates formula, and grants', () => {
    const applySql = fs.readFileSync(
      path.join(REPO_ROOT, 'sql/dash_odv1_by_id_runtime/apply_dash_odv1_by_id_runtime.sql'),
      'utf8',
    );
    const revertSql = fs.readFileSync(
      path.join(REPO_ROOT, 'sql/dash_odv1_by_id_runtime/revert_dash_odv1_by_id_runtime.sql'),
      'utf8',
    );
    const debatesSql = fs.readFileSync(
      path.join(REPO_ROOT, 'candidate/dash_odv1_runtime/apply_dash_odv1_runtime.sql'),
      'utf8',
    );

    assert.equal(applySql.includes('\r'), false, 'apply SQL must be LF-only');
    assert.equal(revertSql.includes('\r'), false, 'revert SQL must be LF-only');
    assert.equal(/[\u2014\u2013]/.test(applySql + revertSql), false, 'SQL scripts must have 0 em/en dashes');

    const extractBody = (sql: string): string => {
      const m = sql.match(/AS \$function\$([\s\S]*?)\$function\$;/);
      assert.ok(m, 'SQL must contain AS $function$...$function$;');
      return m[1];
    };
    const applyBody = extractBody(applySql);
    const revertBody = extractBody(revertSql);
    assert.equal(md5(revertBody), '6e2edd0c48d80a110996ef412db75489', 'Revert prosrc_md5 must match live prior hash');
    assert.equal(md5(applyBody), '88835b9bd811ed29ee2a6a247e40446f', 'Apply prosrc_md5 must match expected new hash');
    assert.equal(
      (applyBody.match(/\(/g) || []).length,
      (applyBody.match(/\)/g) || []).length,
      'Apply function body parentheses must balance',
    );
    assert.equal(
      (revertBody.match(/\(/g) || []).length,
      (revertBody.match(/\)/g) || []).length,
      'Revert function body parentheses must balance',
    );

    // Identical runtime_sec epoch formula to dash_odv1_debates()
    const formula = 'extract(epoch from (dc.updated_at - dc.created_at))::int';
    assert.ok(debatesSql.includes(formula), 'Reference dash_odv1_debates SQL must contain epoch formula');
    assert.ok(applyBody.includes(formula), 'dash_odv1_by_id must use identical runtime_sec formula');
    assert.ok(applySql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
    assert.ok(applySql.includes('SECURITY DEFINER'));
    assert.ok(applySql.includes("SET search_path TO 'public'"));
    assert.ok(applySql.includes('REVOKE ALL ON FUNCTION public.dash_odv1_by_id(uuid) FROM PUBLIC, anon, authenticated;'));
    assert.ok(applySql.includes('GRANT EXECUTE ON FUNCTION public.dash_odv1_by_id(uuid) TO postgres, service_role, lab_seat;'));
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
