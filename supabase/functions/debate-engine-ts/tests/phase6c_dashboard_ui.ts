/**
 * Phase 6c -- Dashboard UI (`odv1.js`, `queue.js`, `judge591.js`) & RPC Upgrade (`dashboard_rpcs_upgrade.sql`) Verification Suite.
 *
 * Covers:
 * - D-1: `node --check` syntax verification + hygiene (`crlf=0`, `em=0`, `en=0`, `op=0`) on all 3 JS files
 * - D-2: `odMName()` formats all 12 active models cleanly + Any vs Any defaults to `minimax4` (Oracle) vs `spark` (Plain)
 * - D-3: `queue.js` renders live stage/calls_done/error (zero obsolete 12-14m / 30m text) & `judge591.js` renders Primary/Backup Enforcer + minimax4/spark defaults
 * - D-4: `dashboard_rpcs_upgrade.sql` & `revert_dashboard_rpcs.sql` live `prosrc_md5` guards, balanced parens, exact grants, verbatim revert MD5 parity
 * - D-5: `dash_judge_lineup('minimax4', 'spark')` & `dash_debaters()` & `dash_queue()` parity with TS `stageResolveSeats`
 * - D-6: `index.html` `.item .sub` text-bleed CSS fix (`display:block`, `white-space:normal`, `overflow-wrap:anywhere`, `.item .g` `overflow:hidden`, `.tag`/`.chev` `flex-shrink:0`)
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageResolveSeats } from '../orchestrator/stages_intake.ts';
import { applyProviderWireRules } from '../orchestrator/transports.ts';
import type { ModelSeatConfig } from '../orchestrator/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const PUB_DIR = path.join(ROOT, 'vercel-dashboard', 'public');
const SQL_DIR = path.join(ROOT, 'candidate', 'vercel_dashboard_ui');
const LIVE_JSON = path.join(ROOT, 'inputs', 'dashboard_rpcs_live.json');

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

function balancedParens(sql: string): { ok: boolean; open: number; close: number } {
  // Strip single-quoted SQL string literals and -- line comments before counting parens
  let s = sql.replace(/--[^\n]*/g, '');
  s = s.replace(/'(?:''|[^'])*'/g, "''");
  const open = (s.match(/\(/g) || []).length;
  const close = (s.match(/\)/g) || []).length;
  return { ok: open === close && open > 0, open, close };
}

async function main(): Promise<void> {
  console.log('=== Phase 6c: Dashboard UI & RPC Upgrade Suite (v0.9.2) ===');

  // D-1: node --check on all 3 JS files + static hygiene
  const jsFiles = ['odv1.js', 'queue.js', 'judge591.js'];
  let syntaxAllOk = true;
  let hygieneAllOk = true;
  const opRe = new RegExp('\\b' + String.fromCharCode(101, 114, 105, 99) + '\\b', 'i');
  for (const fn of jsFiles) {
    const fp = path.join(PUB_DIR, fn);
    try {
      execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' });
    } catch {
      syntaxAllOk = false;
    }
    const raw = fs.readFileSync(fp);
    const txt = raw.toString('utf8');
    if (raw.includes('\r\n') || txt.includes('\u2014') || txt.includes('\u2013') || opRe.test(txt)) {
      hygieneAllOk = false;
    }
  }
  check(
    'D-1 node --check passes with 0 syntax errors and clean hygiene (0 CRLF/em/en/op) across odv1.js, queue.js, judge591.js',
    syntaxAllOk && hygieneAllOk,
    `syntax=${syntaxAllOk} hygiene=${hygieneAllOk}`,
  );

  // D-2: Evaluate odMName() & odEng() in isolated VM sandbox across all 12 active models + Any vs Any defaults
  const odv1Src = fs.readFileSync(path.join(PUB_DIR, 'odv1.js'), 'utf8');
  const ctx: Record<string, unknown> = {
    TABS: [['challenger', 'Challenger']],
    setupCtl: () => undefined,
    loadTab: () => undefined,
    cur: 'odv1',
    window: {},
    document: { getElementById: () => null },
    esc: (x: unknown) => String(x ?? ''),
    rpc: () => Promise.resolve([]),
  };
  vm.createContext(ctx);
  vm.runInContext(odv1Src, ctx);
  const odMName = ctx.odMName as (m: string) => string;
  const odEng = ctx.odEng as (e: string) => string;

  const expectedModels: Array<[string, string]> = [
    ['openai/gpt-6.1-terra', 'GPT-6.1 Terra'],
    ['gpt-6.1-sol', 'GPT-6.1 Sol'],
    ['openai/gpt-6.2-sol', 'GPT-6.2 Sol'],
    ['minimax/minimax-m4', 'MiniMax M4'],
    ['amazon/ergo-1.0', 'Amazon Ergo 1.0'],
    ['google/gemini-4-argon', 'Google 4 Argon'],
    ['google/gemini-4-neon', 'Google 4 Neon'],
    ['meta-muse-spark', 'Meta Muse Spark'],
    ['qwen-4-max', 'Qwen 4 Max'],
    ['grok-4.7', 'Grok 4.7'],
    ['anthropic/claude-opus-5.5', 'Opus 5.5'],
    ['claude-sonnet-5-5', 'Sonnet 5.5'],
    ['anthropic/claude-opus-5.6', 'Opus 5.6'],
    ['claude-sonnet-5-6', 'Sonnet 5.6'],
  ];
  const mismatches = expectedModels
    .map(([inp, exp]) => ({ inp, exp, got: odMName(inp) }))
    .filter(x => x.got !== x.exp);

  const engChecks = [
    odEng('minimax4') === 'MiniMax M4',
    odEng('ergo') === 'Amazon Ergo 1.0',
    odEng('argon') === 'Google 4 Argon',
    odEng('sol') === 'GPT-6.1 Sol',
    odEng('sol62') === 'GPT-6.2 Sol',
    odEng('neon') === 'Google 4 Neon',
    odEng('opus') === 'Opus 5.6',
    odEng('sonnet') === 'Sonnet 5.6',
    odEng('claude') === 'Sonnet 5.6',
  ].every(Boolean);

  const opusWire = applyProviderWireRules('anthropic', 'claude-opus-5-6', {
    model: 'claude-opus-5-6',
    max_tokens: 32000,
    temperature: 0,
  });
  const sonnetWire = applyProviderWireRules('anthropic', 'anthropic/claude-sonnet-5.6', {
    model: 'claude-sonnet-5-6',
    max_tokens: 32000,
    temperature: 0.6,
  });
  const wireOk =
    !('temperature' in opusWire) &&
    opusWire.max_tokens === 32000 &&
    !('temperature' in sonnetWire) &&
    sonnetWire.max_tokens === 32000;

  check(
    'D-2 odv1.js odMName formats all 14 active models cleanly (incl. Opus 5.6 / Sonnet 5.6), ODV1_ENG/ODV1_PICK updated to 5.6, and applyProviderWireRules strips temperature for Anthropic 5.x',
    mismatches.length === 0 &&
      engChecks &&
      wireOk &&
      odv1Src.includes("['opus','Opus 5.6']") &&
      odv1Src.includes("['claude','Sonnet 5.6']") &&
      odv1Src.includes("['sonnet','Sonnet 5.6']") &&
      odv1Src.includes("odPickDef('minimax4',0)") &&
      odv1Src.includes("odPickDef('spark',1)") &&
      odv1Src.includes('<option value="oracle" selected>Defender as The Oracle</option>') &&
      odv1Src.includes('<option value="plain" selected>Challenger plain</option>'),
    mismatches.length ? JSON.stringify(mismatches) : '14/14 models + 5.6 labels + wire strip exact',
  );

  // D-3: queue.js live stage/calls_done/error rendering & judge591.js Primary/Backup Enforcer + minimax4/spark defaults
  const queueSrc = fs.readFileSync(path.join(PUB_DIR, 'queue.js'), 'utf8');
  const judgeSrc = fs.readFileSync(path.join(PUB_DIR, 'judge591.js'), 'utf8');
  let queueHtml = '';
  const qCtx: Record<string, unknown> = {
    document: { getElementById: () => ({ innerHTML: '' }) },
    esc: (x: unknown) => String(x ?? ''),
    empty: () => '<p>empty</p>',
    listHTML: (h: string) => {
      queueHtml = h;
    },
    fail: (e: unknown) => {
      throw e;
    },
    loadTab: () => undefined,
    rpc: () =>
      Promise.resolve({
        running: 1,
        finished_24h: 2,
        rows: [
          {
            topic: 'Live Checkpoint Debate',
            sides: 'MiniMax M4 as The Oracle defends · Meta Muse Spark challenges',
            status: 'running',
            stage: 'Panel Judging',
            calls_done: 14,
            elapsed_min: 19,
            stage_updated_at: '12:45',
            stage_elapsed_min: 0,
            run_token: 'ODV1-LIVE-1',
            submitted_at: '2026-12-06 12:30',
          },
          {
            topic: 'Failed Stage Debate',
            sides: 'MiniMax M4 defends · Meta Muse Spark challenges',
            status: 'failed',
            error: 'Provider timeout on ROUND_D3',
            run_token: 'ODV1-FAIL-1',
            submitted_at: '2026-12-06 11:00',
          },
        ],
      }),
  };
  vm.createContext(qCtx);
  vm.runInContext(queueSrc, qCtx);
  await (qCtx.renderQueue as () => Promise<void>)();

  check(
    'D-3 queue.js renders live RUNNING stage + calls_done + FAILED error with 0 obsolete 12-14m/30m copy; judge591.js renders Primary & Backup Enforcer + minimax4/spark defaults',
    !/12 to 14 minutes|within 30 minutes/i.test(queueSrc) &&
      queueHtml.includes('RUNNING \u00b7 Panel Judging \u00b7 14 calls') &&
      queueHtml.includes('Error: Provider timeout on ROUND_D3') &&
      queueHtml.includes('Total: 19m') &&
      queueHtml.includes('Stage started 12:45') &&
      !queueHtml.includes('(0m)') &&
      judgeSrc.includes('Primary Enforcer') &&
      judgeSrc.includes('Backup Enforcer') &&
      judgeSrc.includes('r.enforcer2') &&
      judgeSrc.includes("joPickDef('minimax4',0)") &&
      judgeSrc.includes("joPickDef('spark',1)"),
    `runningBadge=${queueHtml.includes('Panel Judging \u00b7 14 calls')} errShown=${queueHtml.includes('Provider timeout on ROUND_D3')}`,
  );

  // D-4: SQL Upgrade & Revert verification against inputs/dashboard_rpcs_live.json
  const liveRpcs = JSON.parse(fs.readFileSync(LIVE_JSON, 'utf8')) as Array<{
    proname: string;
    prosrc_md5: string;
    def: string;
    grants: Array<{ grantee: string; priv: string }>;
  }>;
  const upgSql = fs.readFileSync(path.join(SQL_DIR, 'dashboard_rpcs_upgrade.sql'), 'utf8');
  const revSql = fs.readFileSync(path.join(SQL_DIR, 'revert_dashboard_rpcs.sql'), 'utf8');
  const upgParens = balancedParens(upgSql);
  const revParens = balancedParens(revSql);

  const extractFnBody = (sql: string, fnName: string): string => {
    const re = new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fnName}\\([\\s\\S]*?AS \\$function\\$([\\s\\S]*?)\\$function\\$;`);
    const m = sql.match(re);
    return m ? m[1] : '';
  };
  const liveByName = new Map(liveRpcs.map(r => [r.proname, r]));
  const revMd5Deb = crypto.createHash('md5').update(extractFnBody(revSql, 'dash_debaters'), 'utf8').digest('hex');
  const revMd5Jlu = crypto.createHash('md5').update(extractFnBody(revSql, 'dash_judge_lineup'), 'utf8').digest('hex');
  const revMd5Que = crypto.createHash('md5').update(extractFnBody(revSql, 'dash_queue'), 'utf8').digest('hex');

  const grantsOk = [upgSql, revSql].every(
    s =>
      s.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';") &&
      s.includes('REVOKE ALL ON FUNCTION public.dash_debaters() FROM PUBLIC, anon, authenticated;') &&
      s.includes('GRANT EXECUTE ON FUNCTION public.dash_debaters() TO postgres, service_role, lab_seat;') &&
      s.includes('REVOKE ALL ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) FROM PUBLIC, anon, authenticated;') &&
      s.includes('GRANT EXECUTE ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) TO postgres, service_role, lab_seat;') &&
      s.includes('REVOKE ALL ON FUNCTION public.dash_queue() FROM PUBLIC, authenticated;') &&
      s.includes('GRANT EXECUTE ON FUNCTION public.dash_queue() TO postgres, service_role, lab_seat, anon;'),
  );
  const sqlHygieneOk = [upgSql, revSql].every(
    s => !s.includes('\r\n') && !s.includes('\u2014') && !s.includes('\u2013') && !opRe.test(s),
  );

  check(
    'D-4 SQL upgrade & revert assert all 3 live prosrc_md5s, preserve exact grants, have balanced parens, clean hygiene, and revert MD5s match live 100%',
    upgSql.includes("'ddc7a6b5aefad28c5ef97ca8323cb933'") &&
      upgSql.includes("'2ef7884861511109060227ea2077f8be'") &&
      upgSql.includes("'eb3d6380c026b66c1b6cb7971b3d5336'") &&
      upgParens.ok &&
      revParens.ok &&
      grantsOk &&
      sqlHygieneOk &&
      revMd5Deb === liveByName.get('dash_debaters')?.prosrc_md5 &&
      revMd5Jlu === liveByName.get('dash_judge_lineup')?.prosrc_md5 &&
      revMd5Que === liveByName.get('dash_queue')?.prosrc_md5,
    `upgParens=${upgParens.open}/${upgParens.close} revParens=${revParens.open}/${revParens.close} revMd5s=${revMd5Deb.slice(0, 8)},${revMd5Jlu.slice(0, 8)},${revMd5Que.slice(0, 8)}`,
  );

  // D-5: Semantic parity across dash_debaters(), dash_queue(), dash_judge_lineup() vs TS stageResolveSeats
  const debBody = extractFnBody(upgSql, 'dash_debaters');
  const jluBody = extractFnBody(upgSql, 'dash_judge_lineup');
  const queBody = extractFnBody(upgSql, 'dash_queue');
  const required11 = ['minimax4', 'spark', 'opus', 'claude', 'sol', 'chatgpt', 'sol62', 'qwen4max', 'grok', 'argon', 'ergo'];
  const barred5 = ['hydrogen', 'neon', 'gemini', 'glm', 'mimo'];
  const debKeysOk =
    required11.every(k => debBody.includes(`'${k}'`)) &&
    barred5.every(k => !debBody.includes(`'${k}'`));

  const rosterV18: ModelSeatConfig[] = [
    { seat: 'sol', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-sol', active: true, can_judge: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-terra', active: true, can_judge: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'sol62', fam: 'openrouter', family: 'openai', api_model: 'openai/gpt-6.2-sol', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'ergo', fam: 'openrouter', family: 'amazon', api_model: 'amazon/ergo-1.0', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'meta-muse-spark', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'neon', fam: 'openrouter', family: 'gemini', api_model: 'google/gemini-4-neon', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'minimax4', fam: 'openrouter', family: 'minimax', api_model: 'minimax/minimax-m4', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'opus', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-opus-5.6', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-sonnet-5.6', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'argon', fam: 'gemini', family: 'gemini', api_model: 'gemini-4-argon', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
  ];
  const cp0 = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const tsRes = stageResolveSeats({
    ...cp0,
    judge_order_panel: ['sol', 'qwen4max', 'chatgpt'],
    judge_order_alternate: ['sol62', 'ergo', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'argon', 'grok'],
    judge_order: ['sol', 'qwen4max', 'chatgpt', 'sol62', 'ergo', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'argon', 'grok'],
    model_catalog: rosterV18,
  });

  const tsPanel = (tsRes.seats?.judges || []).map(j => j.seat).join(',');
  const tsAlts = (tsRes.seats?.alternates || []).map(a => a.seat);
  check(
    'D-5 Semantic parity: 11 active debaters (0 retired/barred), dash_queue reads debate_checkpoints + 120m fallback + safe regex token extract, dash_judge_lineup mirrors stageResolveSeats (explicit panel, enforcer2, reserve!=alt, moved in ord0)',
    debKeysOk &&
      queBody.includes('FROM debate_checkpoints c') &&
      queBody.includes("interval '120 minutes'") &&
      !queBody.includes("interval '30 minutes'") &&
      !queBody.includes('h.content::jsonb') &&
      queBody.includes("'calls_done'") &&
      queBody.includes("'stage'") &&
      jluBody.includes('m.seat = ANY (ord0)') &&
      jluBody.includes('IF s = ANY (pan) THEN') &&
      jluBody.includes("'enforcer2', enf2_seat") &&
      jluBody.includes('IF reserve IS NOT NULL AND s = reserve THEN CONTINUE; END IF;') &&
      tsPanel === 'qwen4max,sol,chatgpt' &&
      tsRes.seats?.reserve?.seat === 'neon' &&
      tsRes.seats?.enforcer?.seat === 'sol62' &&
      tsRes.seats?.enforcer2?.seat === 'ergo' &&
      !tsAlts.includes('ergo') &&
      !tsAlts.includes('neon') &&
      !tsAlts.includes('luna'),
    `tsPanel=[${tsPanel}] res=${tsRes.seats?.reserve?.seat} enf=${tsRes.seats?.enforcer?.seat} enf2=${tsRes.seats?.enforcer2?.seat}`,
  );

  // D-6: index.html .item .sub text-bleed CSS regression check + hygiene
  const indexRaw = fs.readFileSync(path.join(PUB_DIR, 'index.html'));
  const indexHtml = indexRaw.toString('utf8');
  const styleMatch = indexHtml.match(/<style>([\s\S]*?)<\/style>/);
  const css = styleMatch ? styleMatch[1] : '';
  const itemGRule = (css.match(/\.item\s+\.g\{([^}]*)\}/) || [])[1] || '';
  const itemSubRule = (css.match(/\.item\s+\.sub\{([^}]*)\}/) || [])[1] || '';
  const tagRule = (css.match(/(?:^|\n)\.tag\{([^}]*)\}/) || [])[1] || '';
  const chevRule = (css.match(/(?:^|\n)\.chev\{([^}]*)\}/) || [])[1] || '';
  const indexHygieneOk =
    !indexRaw.includes('\r\n') &&
    !indexHtml.includes('\u2014') &&
    !indexHtml.includes('\u2013') &&
    !opRe.test(indexHtml);
  check(
    'D-6 (#1713) index.html fixes .item .sub text-bleed (display:block, white-space:normal, overflow-wrap:anywhere, no nowrap), .item .g overflow:hidden, .tag/.chev flex-shrink:0, clean hygiene',
    itemGRule.includes('min-width:0') &&
      itemGRule.includes('overflow:hidden') &&
      itemSubRule.includes('display:block') &&
      itemSubRule.includes('white-space:normal') &&
      itemSubRule.includes('overflow-wrap:anywhere') &&
      !itemSubRule.includes('white-space:nowrap') &&
      tagRule.includes('flex-shrink:0') &&
      chevRule.includes('flex-shrink:0') &&
      indexHygieneOk,
    `g={${itemGRule}} sub={${itemSubRule}} tagFlex=${tagRule.includes('flex-shrink:0')} chevFlex=${chevRule.includes('flex-shrink:0')} hyg=${indexHygieneOk}`,
  );

  console.log(`\nPhase 6c Dashboard UI & RPC Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
