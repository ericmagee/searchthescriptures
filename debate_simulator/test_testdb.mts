// Proof harness for debate_simulator/lib/testdb.mts and material/save_schema.sql.
// Usage: node --experimental-strip-types debate_simulator/test_testdb.mts
// Runs BOTH a good case and bad cases (including WALL-20201 over-limit cut + rollback,
// live write-guard triggers, and external-address refusal) through actual commit 425793367
// Debate Engine code against offline in-process PostgreSQL (@electric-sql/pglite).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeData, readMaterial } from './lib/data.mts';
import {
  ExternalAddressRefusedError,
  StatementTimeoutError,
  TIMING_DISCLAIMER,
  makeTestDb,
} from './lib/testdb.mts';

const ENGINE_COMMIT = '425793367';
const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '..');

// Close the network road before loading engine code (matches sim.mts).
globalThis.fetch = (async (u: unknown) => {
  throw new Error(`TEST_TESTDB: network road closed (${String((u as any)?.url ?? u).slice(0, 60)})`);
}) as typeof fetch;

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

/** Cross-platform loader for actual commit 425793367 engine code (works on Windows + Linux without bash). */
async function loadCommitEngine(commit: string) {
  const sha = execFileSync('git', ['rev-parse', '--verify', `${commit}^{commit}`], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).trim();
  const dir = join(HERE, '.engines', sha.slice(0, 12));
  const paths = ['supabase/functions/debate-engine-ts', 'vercel-dashboard/lib/working_builds.ts'];
  const root = join(dir, paths[0]);
  if (!existsSync(join(root, 'orchestrator', 'runner.ts'))) {
    mkdirSync(dir, { recursive: true });
    const have = paths.filter(p => {
      try {
        execFileSync('git', ['cat-file', '-e', `${sha}:${p}`], { cwd: REPO_ROOT, stdio: 'ignore' });
        return true;
      } catch {
        return false;
      }
    });
    const tarFile = join(dir, '_engine.tar');
    execFileSync('git', ['archive', '--format=tar', '-o', tarFile, sha, ...have], { cwd: REPO_ROOT });
    execFileSync('tar', ['-xf', tarFile, '-C', dir]);
    rmSync(tarFile, { force: true });
  }
  const wb = join(dir, paths[1]);
  let enabled: string[] = [];
  if (existsSync(wb)) {
    const m = await import(pathToFileURL(wb).href);
    enabled = m.putBuildsToWork(process.env);
  }
  const { about: _about, ...live } = JSON.parse(
    readFileSync(join(HERE, 'material', 'live_settings.json'), 'utf8'),
  );
  Object.assign(process.env, live);
  const runnerMod = await import(pathToFileURL(join(root, 'orchestrator', 'runner.ts')).href);
  const persistMod = await import(pathToFileURL(join(root, 'orchestrator', 'stages_persist.ts')).href);
  return { sha, root, runner: runnerMod, persist: persistMod, enabled };
}

function buildCleanVerdictRaw(seat: string): string {
  return [
    `FRAMEWORK VERDICT: HELD`,
    `DEFENSE STANDING: SELF-SUPPORTED`,
    `CONCEDED LINKS: 0`,
    `CHALLENGE STANDING: COLLAPSED`,
    `CHALLENGER CONCEDED LINKS: 2`,
    `RESULT: DEFENDER WINS`,
    `EXCLUSIVITY: EXCLUSIVE`,
    `[AUDIT v61: ENGINE RESULT -- SEAT: ${seat}; WORD: DEFENDER WINS; BASIS: direct]`,
  ].join('\n');
}

function buildGoodCheckpoint(base: any, runToken: string) {
  const cp = structuredClone(base);
  const seats = ['sol', 'chatgpt', 'spark'];
  const seatModels: Record<string, { fam: string; api_model: string }> = {
    sol: { fam: 'anthropic', api_model: 'claude-opus-5-5' },
    chatgpt: { fam: 'openai', api_model: 'gpt-5.4' },
    spark: { fam: 'google', api_model: 'gemini-3.1-pro-preview' },
  };
  cp.run_token = runToken;
  cp.stage_cursor = 'EARLY_SAVE';
  cp.done = false;
  cp.error = null;
  cp.cancelled = false;
  cp.debate_id = null;
  cp.salvage_written = false;
  cp.save_failed = false;
  cp.alt1_judgments = Array.isArray(cp.alt1_judgments) ? cp.alt1_judgments : [];
  cp.alt2_judgments = Array.isArray(cp.alt2_judgments) ? cp.alt2_judgments : [];
  cp.alt3_judgments = Array.isArray(cp.alt3_judgments) ? cp.alt3_judgments : [];
  cp.completed_stages = Array.isArray(cp.completed_stages) ? cp.completed_stages : [];
  cp.panel_prompts = Array.isArray(cp.panel_prompts) ? cp.panel_prompts : [];
  cp.conversation_history = cp.conversation_history || { defender: [], challenger: [] };
  cp.request = {
    ...(cp.request || {}),
    topic: 'TestDB Offline Verification: Does Romans 1:3 establish Davidic descent?',
    defender_position: 'Romans 1:3 directly affirms Davidic descent according to the flesh.',
    challenger_position: 'Romans 1:3 is purely figurative.',
    data_class: 'study',
    variant: 'ORACLE_DEBATE_V1',
    dry_run: false,
    regrade: false,
  };
  cp.panel_judgments = seats.map(seat => ({
    seat,
    fam: seatModels[seat].fam,
    api_model: seatModels[seat].api_model,
    role: 'panel',
    raw_text: buildCleanVerdictRaw(seat),
    framework_verdict: 'HELD',
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 0,
    challenger_conceded_links: 2,
    finish_reason: 'stop',
    conceded_split: { defender: [], challenger: ['C1', 'C2'] },
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
  }));
  cp.panel_meta = {
    prompts_sent: seats,
    panel_effective: seats,
    panel_expected: seats,
    pass_count: 1,
    alt_needed: false,
    panel_failed: null,
    derived_outcome: null,
  };
  cp.score_result = {
    verdict: 'HELD',
    panel_verdict: 'HELD',
    outcome: 'DEFENDER PREVAILS',
    panel_split: '3-0',
    judged_by: seats,
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 0,
    challenger_conceded_links: 2,
  };
  cp.call_costs = [
    {
      s: 'ROUND_D1',
      seat: 'defender',
      m: 'claude-opus-5-5',
      i: 12000,
      o: 3000,
      cw: 0,
      cr: 0,
      b: 0,
    },
    {
      s: 'PANEL_JUDGING',
      seat: 'sol',
      m: 'claude-opus-5-5',
      i: 18000,
      o: 4000,
      cw: 0,
      cr: 5000,
      b: 0,
    },
  ];
  cp.enforcer_log = [
    {
      seat: 'sol',
      seat_role: 'panel',
      judge_model: 'claude-opus-5-5',
      kind: 'enforcer_check',
      rule: 'E-LAYER',
      item: 'D1',
      flagged_line: 'D1 check',
      cure_status: 'CURED',
      cure_reason: 'Verified clean on offline testdb proof',
      at: new Date().toISOString(),
    },
  ];
  cp.stage_times = { INIT: 120, ROUND_D1: 2400, PANEL_JUDGING: 3100 };
  return cp;
}

async function runExternalRefusalChecks() {
  const badTargets: Array<[string, unknown]> = [
    ['postgres:// string', 'postgres://user:pass@db.example.com:5432/postgres'],
    ['postgresql:// dataDir', { dataDir: 'postgresql://localhost:5432/postgres' }],
    ['https:// supabaseUrl', { supabaseUrl: 'https://abcdef.supabase.co' }],
    ['host/port options', { host: '127.0.0.1', port: 5432 }],
    ['connectionString option', { connectionString: 'postgres://localhost/test' }],
    ['UNC network share dataDir', { dataDir: '\\\\fileserver\\share\\pgdata' }],
    ['file:/// URI dataDir', { dataDir: 'file:///tmp/pg' }],
    ['file://server/share URI dataDir', { dataDir: 'file://server/share/pg' }],
    ['idb:// URI dataDir', { dataDir: 'idb://browserdb' }],
    ['IPv6 [::1]:5432 dataDir', { dataDir: '[::1]:5432' }],
    ['nested object external url', { extra: { url: 'postgres://evil/db' } }],
  ];
  const results: Array<{ target: string; refused: boolean; code: string }> = [];
  for (const [label, opt] of badTargets) {
    let caught: any = null;
    try {
      const db = await makeTestDb(opt as any);
      await db.close();
    } catch (err) {
      caught = err;
    }
    assert(
      caught instanceof ExternalAddressRefusedError && caught.code === 'SIM_EXTERNAL_ADDRESS_REFUSED',
      `Expected ExternalAddressRefusedError for ${label}, got ${String(caught)}`,
    );
    results.push({ target: label, refused: true, code: caught.code });
  }
  return results;
}

async function runGoodCase(engine: any, baseMaterial: any) {
  const runToken = 'ODV1-99001-sim-good';
  const testDb = await makeTestDb({
    statementTimeoutMs: 8000,
    seedModels: [
      { seat: 'claude_synthesis', provider: 'anthropic', role: 'engine', api_model: 'claude-opus-5-5', family: 'anthropic' },
      { seat: 'deepseek_debate', provider: 'deepseek', role: 'engine', api_model: 'deepseek/deepseek-v3.2', family: 'deepseek' },
      { seat: 'sol', provider: 'anthropic', role: 'engine', api_model: 'claude-sonnet-5-0', family: 'anthropic' },
      { seat: 'chatgpt', provider: 'openai', role: 'engine', api_model: 'gpt-5.4', family: 'openai' },
      { seat: 'spark', provider: 'google', role: 'engine', api_model: 'gemini-3.1-pro-preview', family: 'google' },
      { seat: 'minimax4', provider: 'minimax', role: 'engine', api_model: 'minimax/minimax-m2.7', family: 'minimax' },
      { seat: 'ergo', provider: 'amazon', role: 'engine', api_model: 'amazon/nova-pro-v1', family: 'amazon' },
    ],
  });
  try {
    let cp = buildGoodCheckpoint(baseMaterial, runToken);
    const missing = new Set<string>();
    const data = makeData(cp, missing);
    const combinedDb = { ...data.db, ...testDb.db };
    const driveFiles: any[] = [];
    const drive = {
      createTextFile: async (req: any) => {
        driveFiles.push(req);
        return { fileId: 'sim-drive-good-1', name: req.name };
      },
    };
    const llm = {
      call: async (req: any) => {
        throw new Error(`Unexpected LLM call during persist test: ${req.stage}/${req.seat}`);
      },
    };

    // Step 1: Run actual 425793367 EARLY_SAVE via stepDebate (writes debate_results row + checkpoint).
    cp = await engine.runner.stepDebate(cp, {
      db: combinedDb,
      llm,
      drive,
      checkpoints: testDb.checkpoints,
    });
    assert(cp.debate_id, `EARLY_SAVE must produce debate_id (got ${String(cp.debate_id)}, error=${cp.error})`);
    await testDb.checkpoints.save(runToken, cp);

    // Step 2: Advance cursor directly to PERSIST_AND_DRIVE and run actual 425793367 stagePersistAndDrive via stepDebate.
    cp.stage_cursor = 'PERSIST_AND_DRIVE';
    cp = await engine.runner.stepDebate(cp, {
      db: combinedDb,
      llm,
      drive,
      checkpoints: testDb.checkpoints,
    });
    assert(cp.done === true && !cp.error, `PERSIST_AND_DRIVE must finish cleanly (done=${cp.done}, error=${cp.error})`);
    await testDb.checkpoints.save(runToken, cp);

    // Step 3: Exercise auxiliary write-half RPCs (question round, early alternate round-trip, replay judgments).
    const qr = await testDb.db.recordQuestionRound({
      p_run_token: runToken,
      p_regrade: false,
      p_dry: false,
      p_status: 'RAN',
      p_record: { questions: 2, answers: 2 },
    });
    assert(qr.id != null, 'recordQuestionRound must return inserted id');

    await testDb.db.recordEarlyAlternate({
      p_run_token: runToken,
      p_seat_for: 'sol',
      p_alt_seat: 'minimax4',
      p_api_model: 'minimax/minimax-m2.7',
      p_payload_sha: 'sha-test-001',
      p_reply: 'FRAMEWORK VERDICT: HELD\nRESULT: DEFENDER WINS',
      p_error: null,
      p_ms: 420,
    });
    const ea = await testDb.db.getEarlyAlternate(runToken);
    assert(ea && ea.seat === 'minimax4' && String(ea.raw_text || '').includes('DEFENDER WINS'), 'getEarlyAlternate must round-trip reply');

    // Exercise recordReplayJudgments (3 distinct seats matching saved ORACLE_DEBATE_V1 row).
    await testDb.db.recordReplayJudgments({
      p_rows: ['sol', 'chatgpt', 'spark'].map(seat => ({
        exec_id: 'sim-replay-1',
        run_token: runToken,
        debate_id: String(cp.debate_id),
        rulebook: 'current',
        judge_seat: seat,
        judge_api_model: seat === 'sol' ? 'claude-opus-5-5' : seat === 'chatgpt' ? 'gpt-5.4' : 'gemini-3.1-pro-preview',
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 2,
        result_line: 'RESULT: DEFENDER WINS',
        exclusivity_line: 'EXCLUSIVITY: EXCLUSIVE',
        finish_reason: 'stop',
        verdict_raw: buildCleanVerdictRaw(seat),
      })),
    });
    const replayCount = Number(
      (
        await testDb.query(
          'SELECT count(*)::int AS n FROM public.debate_replay_judgments WHERE debate_id = $1::uuid',
          [String(cp.debate_id)],
        )
      ).rows[0].n,
    );
    assert(replayCount === 3, `Expected 3 debate_replay_judgments rows, got ${replayCount}`);

    // Exercise recordEnforcerLog (single-array form) in addition to recordEnforcerLogBatch.
    await testDb.recordEnforcerLog([
      {
        debate_id: String(cp.debate_id),
        run_token: runToken,
        seat: 'sol',
        seat_role: 'panel',
        judge_model: 'claude-opus-5-5',
        kind: 'enforcer_check',
        rule: 'E-LAYER',
        item: 'D1',
        flagged_line: 'D1 single-array check',
        cure_status: 'CURED',
        cure_reason: 'Verified clean via recordEnforcerLog(rows)',
        at: new Date().toISOString(),
      },
    ]);

    // Exercise recordPanelSubstitution and recordPanelAlternates on a pre-judgment ORACLE_DEBATE_V1 row
    // (live SQL enforces both RPCs run BEFORE any debate_judgments row exists, and enforces G1/G-SAME/G2/G3).
    const subRow = await testDb.recordDebateRow({
      run_token: 'ODV1-99005-panel-sub-alt',
      topic: 'Panel substitution and alternates RPC verification',
      engine: 'debate-engine-ts',
      variant: 'ORACLE_DEBATE_V1',
      defender_engine: 'claude',
      challenger_engine: 'deepseek',
      panel_expected: ['sol', 'chatgpt', 'spark'],
    });
    const subRes = await testDb.recordPanelSubstitution({
      p_debate_id: subRow.debate_id,
      p_substitution: {
        failed_seat: 'spark',
        substitute: 'minimax4',
        failure_kind: 'timeout',
        at: new Date().toISOString(),
      },
    });
    assert(
      subRes.ok === true && subRes.written === true,
      `recordPanelSubstitution must return { ok: true, written: true }, got ${JSON.stringify(subRes)}`,
    );
    const altRes = await testDb.recordPanelAlternates({
      p_debate_id: subRow.debate_id,
      p_alternates: [
        {
          removed_seat: 'chatgpt',
          alternate_seat: 'ergo',
          alternate_api_model: 'amazon/nova-pro-v1',
        },
      ],
      p_drv_removed: [
        {
          seat: 'chatgpt',
          reason: 'simulated uncured drv removal',
        },
      ],
    });
    assert(
      altRes.ok === true && altRes.written === true,
      `recordPanelAlternates must return { ok: true, written: true }, got ${JSON.stringify(altRes)}`,
    );
    const subPanelRow = (
      await testDb.query('SELECT panel_expected FROM public.debate_results WHERE id = $1::uuid', [
        String(subRow.debate_id),
      ])
    ).rows[0];
    assert(
      Array.isArray(subPanelRow.panel_expected) &&
        subPanelRow.panel_expected.includes('minimax4') &&
        subPanelRow.panel_expected.includes('ergo') &&
        subPanelRow.panel_expected.includes('sol'),
      `Expected panel_expected updated to [ergo, minimax4, sol], got ${JSON.stringify(subPanelRow.panel_expected)}`,
    );

    // Exercise markGradingFailed (odv1_mark_grading_failed) and cancelled checkpoint guard (BUG-R33-13).
    await testDb.db.markGradingFailed({ p_cutoff: new Date().toISOString() });
    await testDb.query(
      "UPDATE public.debate_checkpoints SET status = 'cancelled' WHERE run_token = $1",
      [runToken],
    );
    await testDb.checkpoints.save(runToken, { ...cp, done: false, stage_cursor: 'SHOULD_NOT_OVERWRITE' });
    const afterCancelStatus = await testDb.checkpoints.readStatus(runToken);
    assert(afterCancelStatus === 'cancelled', `BUG-R33-13 guard failed: expected cancelled, got ${afterCancelStatus}`);
    const loadedCancelled = await testDb.checkpoints.load(runToken);
    assert(loadedCancelled && loadedCancelled.cancelled === true && loadedCancelled.done === true, 'load() must flag cancelled checkpoint');
    await testDb.query(
      "UPDATE public.debate_checkpoints SET status = 'done' WHERE run_token = $1",
      [runToken],
    );

    // Inspect committed PostgreSQL rows directly.
    const dr = (
      await testDb.query(
        `SELECT id, run_token, outcome, panel_verdict, panel_split, judged_by,
                run_cost_usd, quarantine_reason, data_class
           FROM public.debate_results WHERE id = $1::uuid`,
        [String(cp.debate_id)],
      )
    ).rows[0];
    const jRows = (
      await testDb.query(
        `SELECT judge_seat, verdict_tag, defense_standing, challenge_standing, truncated
           FROM public.debate_judgments WHERE debate_id = $1::uuid ORDER BY judge_seat`,
        [String(cp.debate_id)],
      )
    ).rows;
    const enfCount = Number(
      (
        await testDb.query(
          'SELECT count(*)::int AS n FROM public.debate_enforcer_log WHERE debate_id = $1::uuid',
          [String(cp.debate_id)],
        )
      ).rows[0].n,
    );
    const ckRow = (
      await testDb.query(
        'SELECT status, stage_cursor, runtime_sec FROM public.debate_checkpoints WHERE run_token = $1',
        [runToken],
      )
    ).rows[0];
    const snapCount = Number(
      (await testDb.query('SELECT count(*)::int AS n FROM public.table_snapshot_queue')).rows[0].n,
    );

    assert(dr.outcome === 'DEFENDER PREVAILS', `Expected outcome DEFENDER PREVAILS, got ${dr.outcome}`);
    assert(dr.panel_verdict === 'HELD', `Expected panel_verdict HELD, got ${dr.panel_verdict}`);
    assert(dr.panel_split === '3-0', `Expected panel_split 3-0, got ${dr.panel_split}`);
    assert(jRows.length === 3 && jRows.every((r: any) => r.truncated === false), 'Expected 3 clean judgment rows');
    assert(Number(dr.run_cost_usd) > 0, `Expected positive run_cost_usd computed from model_prices, got ${dr.run_cost_usd}`);
    assert(enfCount === 1, `Expected 1 debate_enforcer_log row, got ${enfCount}`);
    assert(ckRow && ckRow.status === 'done' && ckRow.runtime_sec != null, `Expected debate_checkpoints row with trigger-computed runtime_sec`);

    const totalSaveMs = Number(
      testDb.timings.reduce((acc, t) => acc + t.elapsed_ms, 0).toFixed(2),
    );
    return {
      run_token: runToken,
      debate_id: dr.id,
      outcome: dr.outcome,
      panel_verdict: dr.panel_verdict,
      panel_split: dr.panel_split,
      judged_by: dr.judged_by,
      run_cost_usd: Number(dr.run_cost_usd),
      judgments: jRows.length,
      clean_judgments: jRows.filter((r: any) => !r.truncated).length,
      enforcer_log_rows: enfCount,
      checkpoint_status: ckRow.status,
      checkpoint_runtime_sec: Number(ckRow.runtime_sec),
      snapshot_queue_rows: snapCount,
      drive_files: driveFiles.length,
      pg_version: testDb.pgVersion,
      statement_timeout_ms: testDb.statementTimeoutMs,
      panel_sub_alt_expected: subPanelRow.panel_expected,
      total_save_ms: totalSaveMs,
      rpc_timings: testDb.timings.map(t => `${t.op}:${t.elapsed_ms}ms`),
      timing_disclaimer: testDb.timingDisclaimer,
    };
  } finally {
    await testDb.close();
  }
}

async function runBadCases(engine: any, baseMaterial: any) {
  // BAD CASE 1 (WALL-20201 #2): Over-limit save (~9.5M char record matching 12-27 fault) is CUT and ROLLED BACK.
  const tightLimitMs = 15;
  const bigRunToken = 'ODV1-99002-sim-timeout';
  const timeoutDb = await makeTestDb({ statementTimeoutMs: tightLimitMs });
  let timeoutSummary: Record<string, unknown>;
  try {
    const bigPad = 'A'.repeat(9_500_000);
    const bigCp = buildGoodCheckpoint(baseMaterial, bigRunToken);
    bigCp.rounds = { ...(bigCp.rounds || {}), CR1: `${bigCp.rounds?.CR1 || ''}\n${bigPad}` };

    // 1a. Run actual 425793367 EARLY_SAVE (recordDebateRow) over limit -> cut + rollback.
    const missing = new Set<string>();
    const data = makeData(bigCp, missing);
    const combinedDb = { ...data.db, ...timeoutDb.db };
    const drive = { createTextFile: async () => ({ fileId: 'x', name: 'x' }) };
    const llm = { call: async () => { throw new Error('no llm'); } };

    let rowCutErr: any = null;
    try {
      await combinedDb.recordDebateRow({
        run_token: bigRunToken,
        topic: bigCp.request.topic,
        engine: 'debate-engine-ts',
        variant: 'ORACLE_DEBATE_V1',
        claude_r1: bigCp.rounds.CR1,
      });
    } catch (err) {
      rowCutErr = err;
    }
    assert(
      rowCutErr instanceof StatementTimeoutError && rowCutErr.code === '57014' && rowCutErr.rolledBack === true,
      `Expected StatementTimeoutError (57014, rolledBack=true) on 9.5M-char recordDebateRow, got ${String(rowCutErr)}`,
    );

    // 1b. Also run 425793367 checkpoints.save with 9.5M-char checkpoint -> cut + rollback.
    let cpCutErr: any = null;
    try {
      await timeoutDb.checkpoints.save(bigRunToken, bigCp);
    } catch (err) {
      cpCutErr = err;
    }
    assert(
      cpCutErr instanceof StatementTimeoutError && cpCutErr.code === '57014' && cpCutErr.rolledBack === true,
      `Expected StatementTimeoutError (57014, rolledBack=true) on 9.5M-char checkpoint save, got ${String(cpCutErr)}`,
    );

    // 1c. Run actual 425793367 stepDebate(EARLY_SAVE) over limit -> BOTH recordDebateRow and runner.ts checkpoints.save cut + roll back!
    let stepErr: any = null;
    try {
      await engine.runner.stepDebate(structuredClone(bigCp), {
        db: combinedDb,
        llm,
        drive,
        checkpoints: timeoutDb.checkpoints,
      });
    } catch (err) {
      stepErr = err;
    }
    assert(
      stepErr instanceof StatementTimeoutError && stepErr.code === '57014' && stepErr.rolledBack === true,
      `Expected stepDebate(EARLY_SAVE) to surface StatementTimeoutError (57014, rolledBack=true), got ${String(stepErr)}`,
    );

    // Verify 0 rows committed in debate_results and debate_checkpoints after all rollbacks!
    const drRows = Number(
      (await timeoutDb.query('SELECT count(*)::int AS n FROM public.debate_results WHERE run_token = $1', [bigRunToken])).rows[0].n,
    );
    const ckRows = Number(
      (await timeoutDb.query('SELECT count(*)::int AS n FROM public.debate_checkpoints WHERE run_token = $1', [bigRunToken])).rows[0].n,
    );
    assert(drRows === 0, `Rollback failed: expected 0 debate_results rows, found ${drRows}`);
    assert(ckRows === 0, `Rollback failed: expected 0 debate_checkpoints rows, found ${ckRows}`);

    timeoutSummary = {
      case: 'WALL-20201 over-limit save (~9.5M chars)',
      limit_ms: tightLimitMs,
      recordDebateRow_elapsed_ms: rowCutErr.elapsedMs,
      recordDebateRow_code: rowCutErr.code,
      checkpoint_save_elapsed_ms: cpCutErr.elapsedMs,
      checkpoint_save_code: cpCutErr.code,
      engine_stepDebate_cut_op: stepErr.op,
      engine_stepDebate_elapsed_ms: stepErr.elapsedMs,
      engine_stepDebate_code: stepErr.code,
      debate_results_rows_committed: drRows,
      debate_checkpoints_rows_committed: ckRows,
      rolled_back: true,
      pglite_native_statement_timeout: timeoutDb.pgliteNativeStatementTimeout,
      timing_disclaimer: timeoutDb.timingDisclaimer,
    };
  } finally {
    await timeoutDb.close();
  }

  // BAD CASE 2: Live DB write-guards (W2 corpus fence + truncated judge quarantine + debate_errors).
  const guardDb = await makeTestDb({ statementTimeoutMs: 8000 });
  let guardSummary: Record<string, unknown>;
  try {
    // 2a. W2 corpus fence trigger (trg_debate_results_reject_w2) must reject & roll back.
    let w2Err = '';
    try {
      await guardDb.db.recordDebateRow({
        run_token: 'ODV1-99003-w2-bad',
        topic: 'Illegal W2 row entering debate_results',
        engine: 'w2-true-debate',
        variant: 'W2_TRUE_DEBATE',
      });
    } catch (err: any) {
      w2Err = String(err?.message || err);
    }
    assert(w2Err.includes('CORPUS FENCE (WO-11 v2)'), `Expected W2 corpus fence error, got: ${w2Err}`);
    const w2Rows = Number(
      (await guardDb.query("SELECT count(*)::int AS n FROM public.debate_results WHERE run_token = 'ODV1-99003-w2-bad'")).rows[0].n,
    );
    assert(w2Rows === 0, `Expected 0 W2 rows after rollback, found ${w2Rows}`);

    // 2b. Truncated/unclean judgment triggers trg_debate_judgments_write_guard -> truncated=true + audit_log GUARD row.
    const saved = await guardDb.db.recordDebateRow({
      run_token: 'ODV1-99004-bad-judge',
      topic: 'Bad judge truncation guard verification',
      engine: 'debate-engine-ts',
      variant: 'ORACLE_DEBATE_V1',
      panel_expected: ['sol', 'chatgpt', 'spark'],
    });
    const badJ = await guardDb.db.recordDebateJudgment({
      debate_id: saved.debate_id,
      judge_seat: 'sol',
      judge_api_model: 'claude-opus-5-5',
      verdict_raw: 'Partial output [TRUNCATED AT TOKEN LIMIT]',
      verdict_tag: null,
      finish_reason: 'length',
    });
    assert(badJ.truncated === true, `Expected write guard to set truncated=true, got ${JSON.stringify(badJ)}`);

    // 2c. recordDebateError writes cleanly to public.debate_errors.
    const errRow = await guardDb.db.recordDebateError({
      run_token: 'ODV1-99004-bad-judge',
      stage: 'PERSIST_AND_DRIVE',
      error_message: 'Panel failed quorum: judge sol truncated (finish_reason=length)',
      error_detail: { seat: 'sol', truncated: true },
    });
    assert(errRow && errRow.id, 'Expected inserted debate_errors row');

    const guardAuditRows = Number(
      (
        await guardDb.query(
          "SELECT count(*)::int AS n FROM public.audit_log WHERE session_title LIKE 'GUARD: debate_judgments%'",
        )
      ).rows[0].n,
    );
    const errCount = Number(
      (
        await guardDb.query(
          "SELECT count(*)::int AS n FROM public.debate_errors WHERE execution_id = 'ODV1-99004-bad-judge'",
        )
      ).rows[0].n,
    );
    assert(guardAuditRows === 1, `Expected 1 audit_log GUARD row, found ${guardAuditRows}`);
    assert(errCount === 1, `Expected 1 debate_errors row, found ${errCount}`);

    // 2d. Concurrent Promise.allSettled rollback isolation (DEF-1/DEFECT-P2-1):
    // a failing W2 write's ROLLBACK must NEVER abort or wipe a concurrent valid write!
    const [concBad, concGoodRow, concGoodErr] = await Promise.allSettled([
      guardDb.recordDebateRow({
        run_token: 'ODV1-99006-conc-bad-w2',
        topic: 'Concurrent W2 failure',
        engine: 'w2-true-debate',
        variant: 'W2_TRUE_DEBATE',
      }),
      guardDb.recordDebateRow({
        run_token: 'ODV1-99006-conc-good-row',
        topic: 'Concurrent valid study debate row',
        engine: 'debate-engine-ts',
        variant: 'ORACLE_DEBATE_V1',
      }),
      guardDb.recordDebateError({
        run_token: 'ODV1-99006-conc-good-err',
        stage: 'CONCURRENT_TEST',
        error_message: 'Concurrent sibling error row must survive W2 rollback',
      }),
    ]);
    assert(concBad.status === 'rejected', 'Concurrent bad W2 write must reject');
    assert(concGoodRow.status === 'fulfilled', `Concurrent good row must fulfill, got ${JSON.stringify(concGoodRow)}`);
    assert(concGoodErr.status === 'fulfilled', `Concurrent good error must fulfill, got ${JSON.stringify(concGoodErr)}`);
    const concGoodRowCount = Number(
      (await guardDb.query("SELECT count(*)::int AS n FROM public.debate_results WHERE run_token = 'ODV1-99006-conc-good-row'")).rows[0].n,
    );
    const concGoodErrCount = Number(
      (await guardDb.query("SELECT count(*)::int AS n FROM public.debate_errors WHERE execution_id = 'ODV1-99006-conc-good-err'")).rows[0].n,
    );
    const concBadRowCount = Number(
      (await guardDb.query("SELECT count(*)::int AS n FROM public.debate_results WHERE run_token = 'ODV1-99006-conc-bad-w2'")).rows[0].n,
    );
    assert(concGoodRowCount === 1, `Concurrent valid debate_results row wiped! expected 1, got ${concGoodRowCount}`);
    assert(concGoodErrCount === 1, `Concurrent valid debate_errors row wiped! expected 1, got ${concGoodErrCount}`);
    assert(concBadRowCount === 0, `Concurrent bad W2 row leaked! expected 0, got ${concBadRowCount}`);

    guardSummary = {
      w2_corpus_fence_rejected: true,
      w2_rows_committed: w2Rows,
      w2_error: w2Err.slice(0, 120),
      truncated_judge_quarantined: badJ.truncated === true,
      audit_log_guard_rows: guardAuditRows,
      debate_errors_rows: errCount,
      concurrent_rollback_isolation: {
        bad_w2_rows: concBadRowCount,
        sibling_good_row_survived: concGoodRowCount === 1,
        sibling_good_error_survived: concGoodErrCount === 1,
      },
    };
  } finally {
    await guardDb.close();
  }

  return { timeoutSummary, guardSummary };
}

async function main() {
  const t0 = Date.now();
  const engine = await loadCommitEngine(ENGINE_COMMIT);
  const baseMaterial = readMaterial('start_2026-12-26_0849.json.gz');

  const externalRefusals = await runExternalRefusalChecks();
  const good = await runGoodCase(engine, baseMaterial);
  const bad = await runBadCases(engine, baseMaterial);

  console.log('=== TEST_TESTDB PROOF (SIMULATION, NOT A LIVE DEBATE) ===');
  console.log(`engine: ${engine.sha.slice(0, 9)} (${engine.enabled.length} switches on) | elapsed: ${Date.now() - t0} ms`);
  console.log(`postgres: ${good.pg_version}`);
  console.log(`timing_note: ${TIMING_DISCLAIMER}`);
  console.log(`\n[1] EXTERNAL-ADDRESS REFUSAL (${externalRefusals.length}/${externalRefusals.length} refused):`);
  console.log(JSON.stringify(externalRefusals, null, 2));
  console.log('\n[2] GOOD CASE (real 425793367 EARLY_SAVE + PERSIST_AND_DRIVE -> live PG RPCs & triggers):');
  console.log(JSON.stringify(good, null, 2));
  console.log('\n[3] BAD CASE A (WALL-20201 over-limit ~9.5M char save -> cut, SQLSTATE 57014, ROLLED BACK, 0 rows):');
  console.log(JSON.stringify(bad.timeoutSummary, null, 2));
  console.log('\n[4] BAD CASE B (live W2 corpus fence + truncated-judge write guard + debate_errors):');
  console.log(JSON.stringify(bad.guardSummary, null, 2));
  console.log('\nALL TEST_TESTDB CHECKS PASSED.');
}

main().catch(err => {
  console.error('TEST_TESTDB FAILED:', err);
  process.exit(1);
});
