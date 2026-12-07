#!/usr/bin/env node
/**
 * Section 27 Stored-Fixture Replay for Offline Wave B (debate-engine-ts v0.14.0)
 *
 * Replays real stored production rows (strictly offline, zero network/DB writes):
 *   1. All 24 stored judgments in inputs/wave_b_8runs/judgments_8runs.json:
 *      - 18/18 n8n rows byte-exact [AUDIT v61: ENGINE RESULT ...] match (incl. all 7 prior gap rows
 *        1336, 1338, 1339, 1343, 1345, 1346, 1352)
 *      - 6/6 TS rows (1353..1355, 1359..1361) derive exact WORD & stamp [AUDIT v61]
 *      - 0 false L_eff standing regressions across all 24 rows (incl. 1343, 1347, 1349)
 *   2. Real TS Run 4 (ODV1-mxdjayas-h6dcfkin, inputs/run_ts4/):
 *      - judgment_1363_sol.txt & judgment_1364_chatgpt.txt -> ert386 WORD: DEFENDER WINS stamped
 *      - judgment_1364_chatgpt.txt -> WALL-14668 pkgRCD cleans L22 FORCED, L133, L143, L147
 *      - unseated_alt3_neon.txt -> 0 false K-V, L_eff=4 COLLAPSED valid (0 false K-G7 / E-SCK)
 *      - unseated_alt1_ergo.txt -> K-V tagged side='CHALLENGER', verbatim CR3 cure PASS + neg control UNCURED
 *      - claude_r1.txt + result_meta.json (defender_r4) -> BUG-TS4-9 review_notes (declared_links=6, answers=21, 0 CR2/DR2 LRF)
 *      - engine_r3.txt (48 presses) + result_meta.json (challenger_r3) -> WALL-14679 (B) C3G 48/48 PASS
 *      - claude_r1.txt -> BUG-TS4-7 extractVersesForStrongTag unique per-tag local verse binding
 *   3. Offline SQL candidate/wave_b_v0140/enforcer_log_idempotent.sql hygiene & balance check.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../supabase/functions/debate-engine-ts/core/contracts.ts';
import { evaluateCureReplySubstance } from '../supabase/functions/debate-engine-ts/core/cure.ts';
import { scanSck624SelfCheck } from '../supabase/functions/debate-engine-ts/core/gate.ts';
import {
  checkStandingCountSync,
  runDeterministicCureAudit,
} from '../supabase/functions/debate-engine-ts/core/panel_cure_audit.ts';
import {
  ert386,
  syncPostSendBackJudgmentLines,
} from '../supabase/functions/debate-engine-ts/core/panel_pipeline.ts';
import { buildRecordDebateRowBody } from '../supabase/functions/debate-engine-ts/orchestrator/stages_persist.ts';
import {
  checkC3Presses,
  extractVersesForStrongTag,
  harvestPressesWithMeans,
} from '../supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function assertTrue(label, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}${detail ? ` (${detail})` : ''}`);
  }
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

console.log(`=== Wave B (v${SERVICE_VERSION}) Section 27 Stored-Fixture Replay ===\n`);

assertTrue('Version pin SERVICE_VERSION === 0.14.0', SERVICE_VERSION === '0.14.0', SERVICE_VERSION);

// ---------------------------------------------------------------------------
// 1. 24-Row Historical Judgment Replay (inputs/wave_b_8runs/judgments_8runs.json)
// ---------------------------------------------------------------------------
console.log('\n## 1. 24-Row Historical ert386 & L_eff Parity Replay (inputs/wave_b_8runs/judgments_8runs.json)');
{
  const items = JSON.parse(readUtf8('inputs/wave_b_8runs/judgments_8runs.json'));
  assertTrue('Loaded 24 stored judgment rows', Array.isArray(items) && items.length === 24, `count=${items.length}`);

  let n8nTotal = 0;
  let n8nExact = 0;
  let tsTotal = 0;
  let tsOk = 0;
  const gapIds = new Set([1336, 1338, 1339, 1343, 1345, 1346, 1352]);
  const gapMatched = [];
  const n8nMismatches = [];
  const targetStandingRows = new Set([1343, 1347, 1349]);
  let targetStandingErrors = 0;

  for (const item of items) {
    const r = item.row;
    const raw = String(r.verdict_raw || '');
    const liveTags = [...raw.matchAll(/\[AUDIT v61: ENGINE RESULT[^\]]*\]/g)].map(m => m[0]);
    const fields = {
      verdict_tag: r.verdict_tag,
      defense_standing: r.defense_standing,
      challenge_standing: r.challenge_standing,
      conceded_links: r.conceded_links,
      challenger_conceded_links: r.challenger_conceded_links,
    };

    if (liveTags.length > 0) {
      n8nTotal++;
      const expectedTag = liveTags[liveTags.length - 1];
      // Strip the final live [AUDIT v61] tag to simulate pre-ert386 judgment text
      const stripped = raw.replace(/\n?\[AUDIT v61: ENGINE RESULT[^\]]*\]\s*$/, '');
      const got = ert386(stripped, r.judge_seat, fields);
      if (got.tag === expectedTag) {
        n8nExact++;
        if (gapIds.has(r.id)) gapMatched.push(r.id);
      } else {
        n8nMismatches.push({ id: r.id, seat: r.judge_seat, expectedTag, gotTag: got.tag });
      }
    } else {
      tsTotal++;
      const got = ert386(raw, r.judge_seat, fields, null, { skipIfIdentical: true });
      if (got.word && got.updatedRaw.includes('[AUDIT v61: ENGINE RESULT') && got.updatedRaw.includes(`WORD: ${got.word}`)) {
        tsOk++;
      }
    }

    if (targetStandingRows.has(r.id)) {
      const mm = checkStandingCountSync(raw);
      if (mm.length > 0) targetStandingErrors += mm.length;
    }
  }

  assertTrue(
    '18/18 n8n rows match live [AUDIT v61: ENGINE RESULT] byte-exact',
    n8nTotal === 18 && n8nExact === 18,
    `exact=${n8nExact}/${n8nTotal}${n8nMismatches.length ? ` diffs=${JSON.stringify(n8nMismatches.map(m => m.id))}` : ''}`,
  );
  assertTrue(
    'All 7 prior gap rows (1336, 1338, 1339, 1343, 1345, 1346, 1352) closed byte-exact',
    gapMatched.length === 7,
    `matched=[${gapMatched.sort((a, b) => a - b).join(',')}]`,
  );
  assertTrue(
    '6/6 TS rows (1353..1355, 1359..1361) stamp valid [AUDIT v61: ENGINE RESULT] word',
    tsTotal === 6 && tsOk === 6,
    `ok=${tsOk}/${tsTotal}`,
  );
  assertTrue(
    '0 false L_eff standing regressions on stored rows 1343, 1347, 1349',
    targetStandingErrors === 0,
    `errors=${targetStandingErrors}`,
  );
}

// ---------------------------------------------------------------------------
// 2. Real TS Run 4 (ODV1-mxdjayas-h6dcfkin, inputs/run_ts4/)
// ---------------------------------------------------------------------------
console.log('\n## 2. Real TS Run 4 Stored-Transcript Replay (inputs/run_ts4/)');
{
  const sol1363 = readUtf8('inputs/run_ts4/judgment_1363_sol.txt');
  const chat1364 = readUtf8('inputs/run_ts4/judgment_1364_chatgpt.txt');
  const neonRaw = readUtf8('inputs/run_ts4/unseated_alt3_neon.txt');
  const ergoRaw = readUtf8('inputs/run_ts4/unseated_alt1_ergo.txt');
  const cr1 = readUtf8('inputs/run_ts4/claude_r1.txt');
  const cr2 = readUtf8('inputs/run_ts4/claude_r2.txt');
  const dr1 = readUtf8('inputs/run_ts4/engine_r1.txt');
  const dr2 = readUtf8('inputs/run_ts4/engine_r2.txt');
  const cr3 = readUtf8('inputs/run_ts4/engine_r3.txt'); // Defender R3 in Run 4 dump
  const rmRaw = JSON.parse(readUtf8('inputs/run_ts4/result_meta.json'));
  const rm = Array.isArray(rmRaw) ? rmRaw[0] : rmRaw;
  const dr3 = String(rm.challenger_r3 || '');
  const cr4 = String(rm.defender_r4 || '');
  const dr4 = String(rm.challenger_r4 || '');

  // BUG-TS4-4 on Run 4 seated judges 1363 (sol) & 1364 (chatgpt) using ACTUAL stored judgments_meta.json fields (§27)
  const jMeta = JSON.parse(readUtf8('inputs/run_ts4/judgments_meta.json'));
  const m1363 = jMeta.find(r => r.id === 1363);
  const m1364 = jMeta.find(r => r.id === 1364);
  const e1363 = ert386(sol1363, m1363.judge_seat, {
    verdict_tag: m1363.verdict_tag,
    defense_standing: m1363.defense_standing,
    challenge_standing: m1363.challenge_standing,
    conceded_links: m1363.conceded_links,
    challenger_conceded_links: m1363.challenger_conceded_links,
  });
  const e1364 = ert386(chat1364, m1364.judge_seat, {
    verdict_tag: m1364.verdict_tag,
    defense_standing: m1364.defense_standing,
    challenge_standing: m1364.challenge_standing,
    conceded_links: m1364.conceded_links,
    challenger_conceded_links: m1364.challenger_conceded_links,
  });
  assertTrue(
    'BUG-TS4-4 Run 4 1363 (sol) & 1364 (chatgpt) from stored judgments_meta.json (PROP-DEPENDENT, 1) both derive WORD: DEFENDER WINS & stamp [AUDIT v61]',
    m1363?.challenge_standing === 'PROP-DEPENDENT' &&
      m1363?.challenger_conceded_links === 1 &&
      m1364?.challenge_standing === 'PROP-DEPENDENT' &&
      m1364?.challenger_conceded_links === 1 &&
      e1363.word === 'DEFENDER WINS' &&
      e1363.updatedRaw.includes('WORD: DEFENDER WINS') &&
      e1364.word === 'DEFENDER WINS' &&
      e1364.updatedRaw.includes('WORD: DEFENDER WINS'),
    `1363=${e1363.word}(${m1363?.challenge_standing}/${m1363?.challenger_conceded_links}) 1364=${e1364.word}(${m1364?.challenge_standing}/${m1364?.challenger_conceded_links})`,
  );

  // WALL-14668 pkgRCD on Run 4 1364 (chatgpt)
  const synced1364 = syncPostSendBackJudgmentLines(chat1364);
  const s1364 = synced1364.text;
  assertTrue(
    'WALL-14668 Run 4 1364 (chatgpt) pkgRCD cleans stale FORCED, premise 6/D6, bare RULING -- D1 -- BROKEN, & APPLIED',
    synced1364.retracted_forced >= 1 &&
      /RETRACTED: FORCED D1 vs C1.*pkgRCD/i.test(s1364) &&
      /SPARED \(pkgRCD\) AND UNDERDETERMINED \(pkgRCD\)/i.test(s1364) &&
      /RULING -- D1 -- STANDS \(pkgRCD\)/i.test(s1364) &&
      /so D1 STANDS \(pkgRCD\)\./i.test(s1364),
    `retractedForced=${synced1364.retracted_forced} updatedCards=${synced1364.updated_cards}`,
  );

  // BUG-TS4-5 + L_eff on Run 4 unseated_alt3_neon.txt
  const neonAudit = runDeterministicCureAudit(neonRaw, { rounds: { CR3: cr3, DR2: dr2 } });
  const neonKv = neonAudit.items.filter(it => it.rule === 'K-V');
  const neonKcs = checkStandingCountSync(neonRaw);
  const neonSck = scanSck624SelfCheck(neonRaw, 0, 3);
  assertTrue(
    'BUG-TS4-5 + L_eff Run 4 unseated_alt3_neon.txt: 0 false K-V, 0 false K-G7 standing sync, 0 false E-SCK on L=4 c=3 (2 VOIDs)',
    neonKv.length === 0 &&
      neonKcs.length === 0 &&
      !neonSck.some(it => it.rule === 'E-SCK' && /CHALLENGER/i.test(it.key)),
    `kv=${neonKv.length} kcs=${neonKcs.length} sck=${neonSck.length}`,
  );

  // BUG-TS4-5 on Run 4 unseated_alt1_ergo.txt (side='CHALLENGER' + CR3 slice cure PASS + fabricated neg control UNCURED)
  const ergoAudit = runDeterministicCureAudit(ergoRaw, { rounds: { CR3: cr3, DR2: dr2 } });
  const ergoKv = ergoAudit.items.filter(it => it.rule === 'K-V');
  const ergoPrem6 = ergoKv.find(it => Number(it.premise) === 6 || /6/.test(String(it.link)));
  const cr3PremIdx = cr3.search(/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);
  const cr3PremTail = cr3PremIdx >= 0 ? cr3.slice(cr3PremIdx) : cr3;
  const p6LineMatch = cr3PremTail.match(/^\s*6[.)]\s*(.+)$/m);
  const p6Words = p6LineMatch ? p6LineMatch[1].replace(/[*_`]+/g, '').trim().split(/\s+/).slice(0, 12).join(' ') : '';
  const ergoGoodCure = ergoPrem6
    ? evaluateCureReplySubstance(
        [ergoPrem6],
        `CURE 1: Premise 6 -- Verbatim from CR3: "${p6Words}" goes beyond the quote, so the VOID ruling stands.`,
        { rounds: { CR3: cr3, DR2: dr2 } },
      )
    : null;
  const ergoBadCure = ergoPrem6
    ? evaluateCureReplySubstance(
        [ergoPrem6],
        'CURE 1: Premise 6 -- Challenger claimed "fabricated phrase her father word stands nowhere in CR3" and the VOID ruling stands.',
        { rounds: { CR3: cr3, DR2: dr2 } },
      )
    : null;
  assertTrue(
    'BUG-TS4-5 Run 4 unseated_alt1_ergo.txt: K-V tagged CHALLENGER, verbatim CR3 Premise 6 cure PASSES, fabricated quote stays UNCURED',
    ergoKv.length >= 1 &&
      ergoKv.every(it => it.side === 'CHALLENGER') &&
      Boolean(ergoPrem6) &&
      ergoGoodCure?.items[0]?.status === 'CURED' &&
      ergoBadCure?.items[0]?.status === 'UNCURED',
    `kvCount=${ergoKv.length} sides=${ergoKv.map(x => x.side).join(',')} good=${ergoGoodCure?.items[0]?.status} bad=${ergoBadCure?.items[0]?.status}`,
  );

  // BUG-TS4-9 review_notes on Run 4 rounds
  const fakeCp = {
    run_token: 'ODV1-mxdjayas-h6dcfkin',
    created_at: '2026-12-07T12:00:00.000Z',
    request: {
      topic: rm.topic || 'Run 4',
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
    },
    seats: { judges: [], panel_expected: ['qwen4max', 'sol', 'chatgpt'] },
    arsenal: { oracle_side: 'defender', guards: [], conclusions: [], tensions: [] },
    rounds: { CR1: cr1, DR1: dr1, CR2: cr2, DR2: dr2, CR3: cr3, DR3: dr3, CR4: cr4, DR4: dr4 },
    round_records: [],
    synthesis: '',
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    enforcer_state: { review_notes: [] },
  };
  const body = buildRecordDebateRowBody(fakeCp, false);
  const notes = String(body.review_notes || '');
  assertTrue(
    'BUG-TS4-9 Run 4 review_notes: CR1 declared_links=6, CR4 answers=21, LRF has 0 false CR2/DR2 misses',
    /CR1 CHECK \(record-only\) -- declared_links=6\b/.test(notes) &&
      /CLOSE PRESS LIST \(CR4\) -- answers=21\b/.test(notes) &&
      !/LRF[^;\n]*\b(?:CR2|DR2)\b/i.test(notes),
    `decl6=${/declared_links=6\b/.test(notes)} ans21=${/answers=21\b/.test(notes)}`,
  );

  // WALL-14679 (B) C3G checkC3Presses on Run 4 engine_r3 (48 presses) + challenger_r3
  const presses48 = harvestPressesWithMeans(cr3);
  const c3Res = checkC3Presses(dr3, presses48);
  assertTrue(
    'WALL-14679 (B) Run 4 C3G checkC3Presses: 48/48 consolidated MEANS [CR3] P1..P48 PASS (0 missing, 0 unanswered)',
    presses48.length === 48 && c3Res.pass === true && c3Res.ok.length === 48 && c3Res.missing.length === 0 && c3Res.unanswered.length === 0,
    `presses=${presses48.length} pass=${c3Res.pass} ok=${c3Res.ok.length} missing=${c3Res.missing.length}`,
  );

  // BUG-TS4-7 extractVersesForStrongTag unique per-tag verse binding on Run 4 claude_r1.txt
  const r1Strongs = [...new Set([...cr1.matchAll(/\b([GH])0*(\d{2,5})\b/g)].map(m => `${m[1]}${m[2]}`))];
  let hasDupVerse = false;
  let boundDistinct = 0;
  for (const sn of r1Strongs) {
    const vs = extractVersesForStrongTag(cr1, sn);
    if (vs.length !== new Set(vs).size) hasDupVerse = true;
    if (vs.length > 0 && vs.length <= 4) boundDistinct++;
  }
  assertTrue(
    'BUG-TS4-7 Run 4 claude_r1.txt extractVersesForStrongTag binds every [L2] Strong tag to <=4 unique local verses (0 duplicates)',
    r1Strongs.length > 0 && !hasDupVerse && boundDistinct === r1Strongs.length,
    `strongs=${r1Strongs.length} bound=${boundDistinct} dup=${hasDupVerse}`,
  );
}

// ---------------------------------------------------------------------------
// 3. Offline SQL Migration Verification (candidate/wave_b_v0140/enforcer_log_idempotent.sql)
// ---------------------------------------------------------------------------
console.log('\n## 3. Offline SQL Migration Integrity (candidate/wave_b_v0140/enforcer_log_idempotent.sql)');
{
  const sql = readUtf8('candidate/wave_b_v0140/enforcer_log_idempotent.sql');
  const cr = sql.includes('\r');
  const emEn = /[\u2013\u2014]/.test(sql);
  let bal = 0;
  let minBal = 0;
  for (const ch of sql) {
    if (ch === '(') bal++;
    else if (ch === ')') {
      bal--;
      if (bal < minBal) minBal = bal;
    }
  }
  assertTrue(
    'SQL migration LF-only, 0 em/en, balanced parens, Anti_Neon_C1 session, idempotent DELETE, 7 post-panel cols & ASK 494 A2 grants',
    !cr &&
      !emEn &&
      bal === 0 &&
      minBal === 0 &&
      sql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1'") &&
      sql.includes("'3ab3c3bdbf3775216d462248b52093fc'") &&
      sql.includes("RAISE EXCEPTION 'record_enforcer_log: p_run_token required'") &&
      sql.includes("RAISE EXCEPTION 'record_enforcer_log: p_rows must be a json array'") &&
      sql.includes('jsonb_array_length(p_rows) = 0') &&
      sql.includes("COALESCE(r->>'kind','cure')") &&
      sql.includes("public.enforcer_status_stored(r->>'cure_status', r->>'cure_reason')") &&
      sql.includes("'rows', v_inserted") &&
      sql.includes('DELETE FROM public.debate_enforcer_log') &&
      sql.includes('odv1_update_debate_row_post_panel') &&
      sql.includes('TO service_role, lab_seat'),
    `bytes=${sql.length} bal=${bal}`,
  );
}

console.log(`\nREPLAY SUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
if (failed > 0) process.exit(1);
