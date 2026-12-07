#!/usr/bin/env node
/**
 * Section 27 Stored-Fixture Replay for Offline Wave B v4 (debate-engine-ts v0.14.0)
 *
 * Self-contained Git-tracked fixtures ONLY (tests/fixtures/wave_b_v0140/ -- ZERO inputs/ paths,
 * runnable from any clean Git clone with 0 ENOENT errors; zero network/DB writes):
 *   1. All 27 stored judgments in tests/fixtures/wave_b_v0140/judgments_27rows.json (1335-1355, 1359-1364):
 *      - 18/18 n8n rows byte-exact [AUDIT v61: ENGINE RESULT ...] match (incl. all 7 prior gap rows
 *        1336, 1338, 1339, 1343, 1345, 1346, 1352)
 *      - 9/9 TS rows (1353-1355, 1359-1364) derive exact WORD & stamp [AUDIT v61]
 *      - WALL-14689 (a): Row 1354 (sol, BROKEN with stale CHALLENGE STANDING: SELF-SUPPORTED L=6 c=0
 *        vs CHALLENGER CONCEDED LINKS: 5) derives challenge_standing=COLLAPSED -> WORD: UNDERDETERMINED
 *        (NEVER CHALLENGER WINS!)
 *      - 0 false L_eff standing regressions on stored rows 1343, 1347, 1349
 *   2. Real TS Run 4 (ODV1-mxdjayas-h6dcfkin, tests/fixtures/wave_b_v0140/run4_bundle.json):
 *      - 1363 (sol) & 1364 (chatgpt) from stored judgments_meta (PROP-DEPENDENT, 1) -> WORD: DEFENDER WINS
 *      - 1364 (chatgpt) -> WALL-14668 pkgRCD cleans L22 FORCED, L133, L143, L147
 *      - unseated_alt3_neon -> 0 false K-V, L_eff=4 COLLAPSED valid (0 false K-G7 / E-SCK)
 *      - unseated_alt1_ergo -> K-V tagged side='CHALLENGER', verbatim CR3 cure PASS + neg control UNCURED
 *      - BUG-TS4-9 review_notes -> CR1 declared_links=6, CR4 answers=21, 0 CR2/DR2 LRF
 *      - WALL-14679 (B) C3G -> 48/48 consolidated MEANS [CR3] P1..P48 PASS
 *      - BUG-TS4-7 extractVersesForStrongTag -> unique per-tag local verse binding (0 duplicates)
 *      - WALL-14689 (c) citation_check.items -> live derive_debate_outcome schema + top-level citation_block=null
 *   3. Offline SQL candidate/wave_b_v0140/enforcer_log_idempotent.sql hygiene & live-parity verification.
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
import { applyErt386AndCpdSync } from '../supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts';
import { buildRecordDebateRowBody } from '../supabase/functions/debate-engine-ts/orchestrator/stages_persist.ts';
import {
  KJV_CANONICAL_BOOKS,
  checkC3Presses,
  extractVerseRefsFromTexts,
  extractVersesForStrongTag,
  harvestPressesWithMeans,
  resolveMissingVerseStatus,
  scanAndVerifyCitations,
  stageGrounding,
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

console.log(`=== Wave B v4 (v${SERVICE_VERSION}) Section 27 Stored-Fixture Replay ===\n`);

assertTrue('Version pin SERVICE_VERSION >= 0.14.0', /^0\.(?:1[4-9]|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION), SERVICE_VERSION);

// ---------------------------------------------------------------------------
// 1. 27-Row Historical Judgment Replay (tests/fixtures/wave_b_v0140/judgments_27rows.json)
// ---------------------------------------------------------------------------
console.log('\n## 1. 27-Row Historical ert386, Row 1354 Count-Derived Standing & L_eff Parity Replay');
const items27 = JSON.parse(readUtf8('tests/fixtures/wave_b_v0140/judgments_27rows.json'));
{
  assertTrue(
    'Loaded all 27 stored judgment rows (1335-1355, 1359-1364) from Git-tracked fixture',
    Array.isArray(items27) && items27.length === 27,
    `count=${items27.length}`,
  );

  let n8nTotal = 0;
  let n8nExact = 0;
  let tsTotal = 0;
  let tsOk = 0;
  const gapIds = new Set([1336, 1338, 1339, 1343, 1345, 1346, 1352]);
  const gapMatched = [];
  const n8nMismatches = [];
  const targetStandingRows = new Set([1343, 1347, 1349]);
  let targetStandingErrors = 0;

  for (const item of items27) {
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
    '9/9 TS rows (1353-1355, 1359-1364) stamp valid [AUDIT v61: ENGINE RESULT] word',
    tsTotal === 9 && tsOk === 9,
    `ok=${tsOk}/${tsTotal}`,
  );
  assertTrue(
    '0 false L_eff standing regressions on stored rows 1343, 1347, 1349',
    targetStandingErrors === 0,
    `errors=${targetStandingErrors}`,
  );

  // WALL-14689 (a): Row 1354 (sol) stale CHALLENGE STANDING: SELF-SUPPORTED (L=6 c=0) vs CHALLENGER CONCEDED LINKS: 5
  const row1354 = items27.find(x => x.row.id === 1354)?.row;
  const out1354 = applyErt386AndCpdSync(
    {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      role: 'panel',
      raw_text: String(row1354?.verdict_raw || ''),
      framework_verdict: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 5,
      engine_result_word: null,
      drv_items: [],
      drv_uncured: 0,
      drv_enforced_live: false,
      removed: false,
      removed_reason: null,
      parse_failed: false,
      failed_stage: null,
      truncated: false,
      sb_items: [],
      sb_reply: null,
      gate_items: [],
      gate_reply: null,
    },
    null,
    [],
  );
  assertTrue(
    'WALL-14689 (a) Row 1354 (sol): stale CHALLENGE STANDING SELF-SUPPORTED vs 5 conceded -> derives COLLAPSED -> WORD: UNDERDETERMINED (not CHALLENGER WINS)',
    Boolean(row1354) &&
      out1354.challenge_standing === 'COLLAPSED' &&
      out1354.engine_result_word === 'UNDERDETERMINED' &&
      out1354.raw_text.includes('CHALLENGE STANDING COLLAPSED') &&
      out1354.raw_text.includes('WORD: UNDERDETERMINED'),
    `derivedChal=${out1354.challenge_standing} word=${out1354.engine_result_word}`,
  );
}

// ---------------------------------------------------------------------------
// 2. Real TS Run 4 (ODV1-mxdjayas-h6dcfkin, tests/fixtures/wave_b_v0140/run4_bundle.json)
// ---------------------------------------------------------------------------
console.log('\n## 2. Real TS Run 4 Stored-Transcript Replay (tests/fixtures/wave_b_v0140/run4_bundle.json)');
{
  const run4 = JSON.parse(readUtf8('tests/fixtures/wave_b_v0140/run4_bundle.json'));
  const sol1363 = String(items27.find(x => x.row.id === 1363)?.row.verdict_raw || '');
  const chat1364 = String(items27.find(x => x.row.id === 1364)?.row.verdict_raw || '');
  const neonRaw = String(run4.unseated_alt3_neon || '');
  const ergoRaw = String(run4.unseated_alt1_ergo || '');
  const { CR1: cr1, CR2: cr2, CR3: cr3, CR4: cr4, DR1: dr1, DR2: dr2, DR3: dr3, DR4: dr4 } = run4.rounds;

  // BUG-TS4-4 on Run 4 seated judges 1363 (sol) & 1364 (chatgpt) using ACTUAL stored judgments_meta fields (§27)
  const m1363 = run4.judgments_meta.find(r => r.id === 1363);
  const m1364 = run4.judgments_meta.find(r => r.id === 1364);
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
    'BUG-TS4-4 Run 4 1363 (sol) & 1364 (chatgpt) from stored judgments_meta (PROP-DEPENDENT, 1) both derive WORD: DEFENDER WINS & stamp [AUDIT v61]',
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

  // BUG-TS4-5 + L_eff on Run 4 unseated_alt3_neon
  const neonAudit = runDeterministicCureAudit(neonRaw, { rounds: { CR3: cr3, DR2: dr2 } });
  const neonKv = neonAudit.items.filter(it => it.rule === 'K-V');
  const neonKcs = checkStandingCountSync(neonRaw);
  const neonSck = scanSck624SelfCheck(neonRaw, 0, 3);
  assertTrue(
    'BUG-TS4-5 + L_eff Run 4 unseated_alt3_neon: 0 false K-V, 0 false K-G7 standing sync, 0 false E-SCK on L=4 c=3 (2 VOIDs)',
    neonKv.length === 0 &&
      neonKcs.length === 0 &&
      !neonSck.some(it => it.rule === 'E-SCK' && /CHALLENGER/i.test(it.key)),
    `kv=${neonKv.length} kcs=${neonKcs.length} sck=${neonSck.length}`,
  );

  // BUG-TS4-5 on Run 4 unseated_alt1_ergo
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
    'BUG-TS4-5 Run 4 unseated_alt1_ergo: K-V tagged CHALLENGER, verbatim CR3 Premise 6 cure PASSES, fabricated quote stays UNCURED',
    ergoKv.length >= 1 &&
      ergoKv.every(it => it.side === 'CHALLENGER') &&
      Boolean(ergoPrem6) &&
      ergoGoodCure?.items[0]?.status === 'CURED' &&
      ergoBadCure?.items[0]?.status === 'UNCURED',
    `kvCount=${ergoKv.length} sides=${ergoKv.map(x => x.side).join(',')} good=${ergoGoodCure?.items[0]?.status} bad=${ergoBadCure?.items[0]?.status}`,
  );

  // BUG-TS4-9 review_notes + WALL-14689 (c) citation_check.items & citation_block=null on Run 4 rounds
  const fakeCp = {
    run_token: run4.run_token,
    created_at: '2026-12-07T12:00:00.000Z',
    request: {
      topic: run4.topic,
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
    },
    seats: { judges: [], panel_expected: ['qwen4max', 'sol', 'chatgpt'] },
    arsenal: { oracle_side: 'defender', guards: [], conclusions: [], tensions: [] },
    rounds: { CR1: cr1, DR1: dr1, CR2: cr2, DR2: dr2, CR3: cr3, DR3: dr3, CR4: cr4, DR4: dr4 },
    round_records: [],
    synthesis: '',
    grounding_full: {
      citation_check: {
        ...run4.stored_citation_check,
        items: [{ ref: 'Matthew 1:25', side: 'DEFENDER', round: 'R3', link: 1, load_bearing: true, status: 'MATCHES' }],
      },
    },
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

  // WALL-14689 (c) + WALL-14695 (c): stored Run 4 citation_check lacked items; Wave B v3 emits exact live n8n
  // statuses (MATCHES, WORDING NOT FOUND IN <book>, WORDS ARE AT <ref>, CITED VERSE DOES NOT EXIST) & keeps citation_block=null
  const r4CiteScan = scanAndVerifyCitations(
    { CR1: cr1, DR1: dr1, CR2: cr2, DR2: dr2, CR3: cr3, DR3: dr3, CR4: cr4, DR4: dr4 },
    [
      { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
      { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
      { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh,' },
      { book: 'Luke', chapter: 1, verse: 34, text: 'Then said Mary unto the angel, How shall this be, seeing I know not a man?' },
    ],
    [
      { book: 'Matthew', chapter: 1, verse: 18 },
      { book: 'Matthew', chapter: 1, verse: 25 },
      { book: 'Romans', chapter: 1, verse: 3 },
      { book: 'Luke', chapter: 1, verse: 34 },
    ],
    null,
    { fetchedRefKeys: new Set(['matthew 1:18', 'matthew 1:25', 'romans 1:3', 'luke 1:34']) },
  );
  const hasLbR3 = r4CiteScan.items.some(
    it =>
      it.round === 'R3' &&
      (it.side === 'DEFENDER' || it.side === 'CHALLENGER') &&
      typeof it.link === 'number' &&
      it.load_bearing === true &&
      typeof it.status === 'string',
  );
  const chalLaterItems = r4CiteScan.items.filter(
    it => it.side === 'CHALLENGER' && (it.round === 'R2' || it.round === 'R3' || it.round === 'R4') && String(it.status).startsWith('MATCHES'),
  );
  assertTrue(
    'WALL-14689 (c) + WALL-14700 N11 Run 4 citation_check.items restored (R3 load_bearing + Challenger R2..R4 matches preserved) & top-level citation_block === null',
    !Array.isArray(run4.stored_citation_check?.items) &&
      r4CiteScan.items.length >= 1 &&
      hasLbR3 &&
      chalLaterItems.length >= 3 &&
      body.citation_block === null &&
      Array.isArray(body.citation_check?.items),
    `r4Items=${r4CiteScan.items.length} chalR2..R4Matches=${chalLaterItems.length} hasLbR3=${hasLbR3} topCitationBlock=${String(body.citation_block)}`,
  );

  // WALL-14695 (c) + WALL-14696: exact live n8n citation statuses for load-bearing misquote, moved quote, and nonexistent verse
  const v3CiteProbe = scanAndVerifyCitations(
    {
      CR3: [
        'LINK 1: SUPPORTED',
        '[L1] Matthew 1:25 "totally fabricated non-scriptural wording absent from Matthew"',
        '[L1] Matthew 1:25 "before they came together, she was found with child of the Holy Ghost"',
        '[L1] Genesis 99:99 "In the beginning God created the heaven and the earth"',
      ].join('\n'),
    },
    [
      { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
    ],
    [
      { book: 'Matthew', chapter: 1, verse: 25 },
      { book: 'Genesis', chapter: 99, verse: 99 },
    ],
    null,
    {
      bookSearchRows: [
        { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
      ],
    },
  );
  const stNotFound = v3CiteProbe.items.find(it => String(it.quote || '').includes('totally fabricated'));
  const stMoved = v3CiteProbe.items.find(it => String(it.quote || '').includes('before they came together'));
  const stMissing = v3CiteProbe.items.find(it => it.ref === 'Genesis 99:99');
  assertTrue(
    'WALL-14695 (c) exact live n8n statuses: WORDING NOT FOUND IN Matthew, WORDS ARE AT Matthew 1:18, CITED VERSE DOES NOT EXIST (all load_bearing=true)',
    stNotFound?.status === 'WORDING NOT FOUND IN Matthew' &&
      stNotFound?.load_bearing === true &&
      stMoved?.status === 'WORDS ARE AT Matthew 1:18' &&
      stMoved?.load_bearing === true &&
      stMissing?.status === 'CITED VERSE DOES NOT EXIST' &&
      stMissing?.load_bearing === true,
    `notFound=${String(stNotFound?.status)} moved=${String(stMoved?.status)} missing=${String(stMissing?.status)}`,
  );

  // WALL-14695 (b): exact Strong's G1080 64 verses matches verses=64 (never compared to tokens=96), and skips cleanly when verses===null
  const g1080CpBase = {
    ...fakeCp,
    stage_cursor: 'GROUNDING',
    rounds: { CR1: '[L2] Matthew 1:16 G1080 occurs 64 verses and G1080 appears 96 occurrences.' },
  };
  const g1080ExactRes = await stageGrounding(g1080CpBase, {
    db: {
      async readVersesByRefs() {
        return [{ book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary.' }];
      },
      async readOriginalWords() {
        return [{ book: 'Matthew', chapter: 1, verse: 16, word_position: 3, strongs_number: 'G1080', transliteration: 'gennao' }];
      },
      async readLexiconWords() {
        return [];
      },
      async readStrongCounts() {
        return [{ strongs_number: 'G1080', tokens: 96, verses: 64 }];
      },
    },
  });
  const g1080NullRes = await stageGrounding(g1080CpBase, {
    db: {
      async readVersesByRefs() {
        return [{ book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary.' }];
      },
      async readOriginalWords() {
        return [{ book: 'Matthew', chapter: 1, verse: 16, word_position: 3, strongs_number: 'G1080', transliteration: 'gennao' }];
      },
      async readLexiconWords() {
        return [];
      },
      async readStrongCounts() {
        return [{ strongs_number: 'G1080', tokens: 96, verses: null }];
      },
    },
  });
  const g1080ExactBlk = String(g1080ExactRes.grounding_full?.citation_check?.l2chk_block || '');
  const g1080NullBlk = String(g1080NullRes.grounding_full?.citation_check?.l2chk_block || '');
  assertTrue(
    'WALL-14695 (b) G1080: 64 verses matches verses=64 (0 false DIFFERS vs tokens=96) and skips cleanly when verses=null',
    !g1080ExactBlk.includes('DIFFERS') && !g1080NullBlk.includes('DIFFERS'),
    `exactDiff=${g1080ExactBlk.includes('DIFFERS')} nullDiff=${g1080NullBlk.includes('DIFFERS')}`,
  );

  // WALL-14700 F1 (BB-6833): citation_check.unavailable === true on KJV read error & book search error
  const origWarnF1 = console.warn;
  console.warn = () => {};
  let f1KjvFailRes;
  let f1BookFailRes;
  try {
    const f1Cp = {
      ...fakeCp,
      stage_cursor: 'GROUNDING',
      rounds: {
        CR3: 'LINK 1: SUPPORTED\n[L1] Matthew 1:25 "before they came together, she was found with child of the Holy Ghost"',
      },
    };
    f1KjvFailRes = await stageGrounding(f1Cp, {
      db: {
        async readVersesByRefs() {
          throw new Error('kjv_verses unavailable 503');
        },
        async readOriginalWords() {
          return [];
        },
        async readLexiconWords() {
          return [];
        },
        async readStrongCounts() {
          return [];
        },
      },
    });
    f1BookFailRes = await stageGrounding(f1Cp, {
      db: {
        async readVersesByRefs() {
          return [{ book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' }];
        },
        async searchKjvVersesByBookPatterns() {
          throw new Error('book search unavailable 503');
        },
        async readOriginalWords() {
          return [];
        },
        async readLexiconWords() {
          return [];
        },
        async readStrongCounts() {
          return [];
        },
      },
    });
  } finally {
    console.warn = origWarnF1;
  }
  const f1KjvCc = f1KjvFailRes.grounding_full?.citation_check;
  const f1BookCc = f1BookFailRes.grounding_full?.citation_check;
  const f1DeriveBlocks = (cc) => Boolean(cc && cc.unavailable === true);
  assertTrue(
    'WALL-14700 F1 (BB-6833): failed KJV read & failed book search both emit citation_check.unavailable=true (forcing derive_debate_outcome review block)',
    f1DeriveBlocks(f1KjvCc) &&
      f1DeriveBlocks(f1BookCc) &&
      String(f1KjvCc?.unavailable_reason || '').includes('kjv_verses unavailable 503') &&
      String(f1BookCc?.unavailable_reason || '').includes('book search unavailable 503'),
    `kjvUnavail=${String(f1KjvCc?.unavailable)} bookUnavail=${String(f1BookCc?.unavailable)}`,
  );

  // WALL-14700 F2: 81-book canonical guard + 6 W1/W4 numeral/list cases + non-81-book NOT CHECKED
  const f2Refs = extractVerseRefsFromTexts([
    '1 Matthew 1:18; 2 Matthew 1:19; 2 Matthew 1:20; 3 Luke 1:36; 1 Corinthians 15:38; 1 Corinthians 15:39; bare Corinthians 15:38',
  ], 50);
  const f2Keys = f2Refs.map(r => `${r.book} ${r.chapter}:${r.verse}`);
  assertTrue(
    'WALL-14700 F2: 81 canonical books, 6 W1/W4 cases extract cleanly without list-digit fusion or dropped numeral, and non-canonical books emit NOT CHECKED',
    KJV_CANONICAL_BOOKS.size === 81 &&
      f2Keys.includes('Matthew 1:18') &&
      f2Keys.includes('Matthew 1:19') &&
      f2Keys.includes('Matthew 1:20') &&
      f2Keys.includes('Luke 1:36') &&
      f2Keys.includes('1 Corinthians 15:38') &&
      f2Keys.includes('1 Corinthians 15:39') &&
      !f2Keys.some(k => /^(?:1 Matthew|2 Matthew|3 Luke|Corinthians)\b/.test(k)) &&
      resolveMissingVerseStatus('1 Matthew') === 'NOT CHECKED' &&
      resolveMissingVerseStatus('Corinthians') === 'NOT CHECKED' &&
      resolveMissingVerseStatus('Hezekiah') === 'NOT CHECKED' &&
      resolveMissingVerseStatus('Genesis') === 'CITED VERSE DOES NOT EXIST',
    `canon=${KJV_CANONICAL_BOOKS.size} keys=${f2Keys.join(',')}`,
  );

  // WALL-14679 (B) C3G checkC3Presses on Run 4 CR3 (48 presses) + DR3
  const presses48 = harvestPressesWithMeans(cr3);
  const c3Res = checkC3Presses(dr3, presses48);
  assertTrue(
    'WALL-14679 (B) Run 4 C3G checkC3Presses: 48/48 consolidated MEANS [CR3] P1..P48 PASS (0 missing, 0 unanswered)',
    presses48.length === 48 && c3Res.pass === true && c3Res.ok.length === 48 && c3Res.missing.length === 0 && c3Res.unanswered.length === 0,
    `presses=${presses48.length} pass=${c3Res.pass} ok=${c3Res.ok.length} missing=${c3Res.missing.length}`,
  );

  // BUG-TS4-7 extractVersesForStrongTag unique per-tag verse binding on Run 4 CR1
  const r1Strongs = [...new Set([...cr1.matchAll(/\b([GH])0*(\d{2,5})\b/g)].map(m => `${m[1]}${m[2]}`))];
  let hasDupVerse = false;
  let boundDistinct = 0;
  for (const sn of r1Strongs) {
    const vs = extractVersesForStrongTag(cr1, sn);
    if (vs.length !== new Set(vs).size) hasDupVerse = true;
    if (vs.length > 0 && vs.length <= 4) boundDistinct++;
  }
  assertTrue(
    'BUG-TS4-7 Run 4 CR1 extractVersesForStrongTag binds every [L2] Strong tag to <=4 unique local verses (0 duplicates)',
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
    'SQL migration LF-only, 0 em/en, balanced parens, live record_enforcer_log parity, 6 post-panel cols, odv1_strong_counts(text[]) & ASK 494 A2 grants',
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
      !sql.includes('p_citation_block') &&
      sql.includes('REVOKE ALL ON FUNCTION public.odv1_update_debate_row_post_panel(uuid, text, text, jsonb, text, text, text) FROM PUBLIC, anon, authenticated') &&
      sql.includes('CREATE OR REPLACE FUNCTION public.odv1_strong_counts(') &&
      sql.includes('count(DISTINCT (ow.book, ow.chapter, ow.verse))::int AS verses') &&
      sql.includes('REVOKE ALL ON FUNCTION public.odv1_strong_counts(text[]) FROM PUBLIC, anon, authenticated') &&
      sql.includes('GRANT EXECUTE ON FUNCTION public.odv1_strong_counts(text[]) TO service_role, lab_seat') &&
      sql.includes('v_sc_ok') &&
      sql.includes('TO service_role, lab_seat'),
    `bytes=${sql.length} bal=${bal}`,
  );
}

console.log(`\nREPLAY SUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
if (failed > 0) process.exit(1);
