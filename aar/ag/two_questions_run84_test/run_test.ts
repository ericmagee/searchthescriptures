#!/usr/bin/env node
/**
 * RUN 84 12-PRESS PAID TEST HARNESS FOR THE TWO-QUESTIONS FORM
 * (W2_TO_AG_2026-12-26.md s3; Walls 19874 D, 19890 C 1-3, 19909 C, 19911 A WATCH, 19912; Entry 40).
 *
 * Seats tested on stored Run 84 (ODV1-my4jcz16-u0o64j8r, 2026-12-26 08:49 CST, all 8 rounds CR1..CR4 & DR1..DR4):
 *   - spark   : meta/muse-spark-1.3   (Panel Judge 1, 1 whole sheet + at most 1 return)
 *   - sol     : openai/gpt-6.1-sol    (Panel Judge 2, 1 whole sheet + at most 1 return)
 *   - chatgpt : openai/gpt-6.1-terra  (Panel Judge 3, 1 whole sheet + at most 1 return)
 *   - sol62   : openai/gpt-6.2-sol    (Central Enforcer, 1 whole sheet + at most 1 return)
 *
 * Modes:
 *   --dry-run | --walk                Free offline walk (ZERO network calls, ZERO paid calls).
 *   --off                             With --dry-run/--walk: verify switch-OFF live parity.
 *   --money                           With --dry-run/--walk: exercise raw-reply-before-parse & $3.50 cap booking offline.
 *   --made <mode>                     With --dry-run/--walk: clean | return | meets_open | watch_not_carried | blank | cut | lost.
 *   --live --expected-sha <sha>       Paid run (gated behind exact graded commit SHA, zero-cost GET /models preflight,
 *                                     hard $3.50 spend stop, raw-reply-before-parse persistence, fail-fast on 401/403/429/0-tokens).
 *   --wt <dir>                        Engine worktree (default: repo root containing this script).
 *   --seat <csv|all>                  Subset of spark,sol,chatgpt,sol62 or all (default: all).
 *   --cap <usd>                       Spend stop in USD (default: 3.50; capped at 3.50 in --live).
 *
 * ZERO sealed keys are read or referenced anywhere in this script. Output is strictly unmarked.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

type Row = Record<string, any>;
type Msg = { role: string; content: string };
type SeatName = 'spark' | 'sol' | 'chatgpt' | 'sol62';
type MadeMode = 'clean' | 'return' | 'meets_open' | 'watch_not_carried' | 'blank' | 'cut' | 'lost';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (flag: string): string | null => {
  const i = argv.indexOf(flag);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : null;
};

const LIVE = argv.includes('--live');
const DRY = argv.includes('--dry-run') || argv.includes('--walk');
assert(LIVE !== DRY, 'Pass exactly one of --dry-run / --walk (free) or --live (paid).');

const OFF = argv.includes('--off');
const MONEY = argv.includes('--money');
const MADE = (arg('--made') || 'clean') as MadeMode;
const VALID_MADE: readonly MadeMode[] = ['clean', 'return', 'meets_open', 'watch_not_carried', 'blank', 'cut', 'lost'];
assert(VALID_MADE.includes(MADE), `--made must be one of: ${VALID_MADE.join(', ')}`);
assert(!(LIVE && (OFF || MONEY || argv.includes('--made'))), '--off, --money, and --made are dry-run/walk only.');

const WT = path.resolve(arg('--wt') || path.resolve(HERE, '../../..'));
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (LIVE) {
  const expectedSha = arg('--expected-sha');
  assert(expectedSha && SHA === expectedSha, `--live requires --expected-sha matching worktree HEAD (${SHA}).`);
}

const CAP = Number(arg('--cap') || '3.50');
assert(Number.isFinite(CAP) && CAP > 0, '--cap must be a positive number.');
if (LIVE) assert(CAP <= 3.5, `Hard spend cap cannot exceed $3.50 in --live (got $${CAP}).`);

const ALL_SEATS: readonly SeatName[] = ['spark', 'sol', 'chatgpt', 'sol62'];
const seatArg = (arg('--seat') || 'all').trim().toLowerCase();
const SEATS: SeatName[] =
  seatArg === 'all'
    ? [...ALL_SEATS]
    : seatArg.split(',').map(s => {
        const k = s.trim() as SeatName;
        assert(ALL_SEATS.includes(k), `Unknown seat "${k}". Allowed: ${ALL_SEATS.join(', ')}, all`);
        return k;
      });
const JUDGE_SEATS = SEATS.filter(s => s !== 'sol62');
const RUN_ENFORCER = SEATS.includes('sol62');

// ---------------------------------------------------------------------------
// 1. Live switches + working builds + switch under test (before engine import)
// ---------------------------------------------------------------------------
Object.assign(process.env, {
  JUDGES_LAYERS_RULE_ENABLED: 'true',
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
  TEMP_LAYER_STATEMENTS_ENABLED: 'true',
  UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true',
  ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true',
  BREAK_RULE_SIGNED_WORDS_ENABLED: 'false',
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
});
// Single-call whole-sheet judging (buildVerdictLedgerJudgeMessages) does not send Call-2 keystoneBlock;
// stop KEYSTONE_STATEMENT_ENABLED via BUILDS_STOPPED so judges are never asked to cure an unprinted field.
process.env.BUILDS_STOPPED = 'KEYSTONE_STATEMENT_ENABLED';

const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
const BUILDS: string[] = putBuildsToWork(process.env);
assert(!BUILDS.includes('JUDGES_NEW_SIGNED_WORDS_ENABLED'), 'JUDGES_NEW_SIGNED_WORDS_ENABLED must stay OFF in WORKING_BUILDS.');
process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = String(!OFF);

const load = (rel: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', rel)).href);
const { judgesNewSignedWordsEnabled } = await load('core/signed_words.ts');
const Q = await load('core/two_questions.ts');
const V = await load('core/verdict_ledger.ts');
const PP = await load('prompts/panel_prompts.ts');
const SP = await load('orchestrator/stages_panel.ts');
const { createLiveLlmTransport } = await load('orchestrator/transports.ts');

assert.equal(judgesNewSignedWordsEnabled(), !OFF, 'JUDGES_NEW_SIGNED_WORDS_ENABLED state mismatch.');

// ---------------------------------------------------------------------------
// 2. Load Run 84 bundle (all 8 rounds, 12 collisions, 28 pressed verses, KJV)
// ---------------------------------------------------------------------------
const md5 = (s: string | Buffer): string => crypto.createHash('md5').update(s).digest('hex');
const readJson = (f: string): Row => JSON.parse(fs.readFileSync(f, 'utf8'));

const BUNDLE_PATH = path.join(HERE, 'inputs/run84_test_bundle.json.gz');
assert(fs.existsSync(BUNDLE_PATH), `Missing Run 84 test bundle: ${BUNDLE_PATH}`);
const BUNDLE_BYTES = fs.readFileSync(BUNDLE_PATH);
const BUNDLE_MD5 = md5(BUNDLE_BYTES);
const BUNDLE: Row = JSON.parse(zlib.gunzipSync(BUNDLE_BYTES).toString('utf8'));
const CHECKLIST: Row = BUNDLE.canonical_checklist;
const ROUNDS: Record<string, string> = BUNDLE.rounds;
const KJV_MAP = new Map<string, string>(Object.entries(BUNDLE.kjv || {}));
const KJV_ROWS = [...KJV_MAP].map(([k, text]) => {
  const m = k.match(/^(.+) (\d+):(\d+)$/);
  assert(m, `Bad KJV key: ${k}`);
  return { book: m[1], chapter: Number(m[2]), verse: Number(m[3]), text };
});

// Verify bundle integrity before anything runs.
for (const rk of ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4']) {
  assert(typeof ROUNDS[rk] === 'string' && ROUNDS[rk].length > 500, `Missing or short round ${rk} in Run 84 bundle.`);
}
assert.equal(CHECKLIST.collisions.length, 12, 'Run 84 checklist must hold 12 collisions (P1..P12).');
assert.equal(CHECKLIST.pressed_verses.length, 28, 'Run 84 checklist must hold 28 pressed verses (V1..V28).');

// WALL-19890 C 2: exact Challenger DR2 press lines for Matthew 1:20 (P4) and Luke 1:35 (P6)
const DR2_P4_PRESS_MARKER_1 = 'The Holy Ghost is the source of what is begotten in her womb.';
const DR2_P4_PRESS_MARKER_2 = 'To say by whom a woman is with child is to say who begot, and Matthew says Mary is with child of the Holy Ghost.';
const DR2_P6_PRESS_MARKER = "The act stated for this conceiving is the Holy Ghost's, and the name Son of God follows from it.";
assert(ROUNDS.DR2.includes(DR2_P4_PRESS_MARKER_1) && ROUNDS.DR2.includes(DR2_P4_PRESS_MARKER_2), 'Bundle DR2 missing P4 Matthew 1:20 press text.');
assert(ROUNDS.DR2.includes(DR2_P6_PRESS_MARKER), 'Bundle DR2 missing P6 Luke 1:35 press text.');

// Output directory
const modeFolder = LIVE
  ? 'raw'
  : MONEY
    ? `walk_money_${MADE}`
    : OFF
      ? 'walk_off'
      : `walk_${MADE}`;
const OUT = path.resolve(path.join(HERE, modeFolder));
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------------------
// 3. Pricing & Budget Guard (exact model_prices verified from Run 84 billing)
// ---------------------------------------------------------------------------
interface PriceRow {
  input: number;
  cache: number;
  output: number;
  est_in: number;
  est_out_first: number;
  est_out_return: number;
  max_out_book: number;
}
const PRICES: Record<string, PriceRow> = {
  'muse-spark-1.3': { input: 1.25, cache: 0.15, output: 4.25, est_in: 165_000, est_out_first: 21_500, est_out_return: 18_000, max_out_book: 64_000 },
  'gpt-6.1-sol': { input: 2.0, cache: 0.1, output: 10.0, est_in: 165_000, est_out_first: 18_000, est_out_return: 9_000, max_out_book: 64_000 },
  'gpt-6.1-terra': { input: 1.0, cache: 0.05, output: 5.0, est_in: 165_000, est_out_first: 18_000, est_out_return: 9_000, max_out_book: 64_000 },
  'gpt-6.2-sol': { input: 2.0, cache: 0.1, output: 10.0, est_in: 146_000, est_out_first: 13_500, est_out_return: 8_000, max_out_book: 64_000 },
};

const bareModel = (m: string): string => String(m || '').replace(/^(?:openai|meta)\//i, '').trim();
const priceOf = (m: string): PriceRow => {
  const b = bareModel(m);
  const p = PRICES[b];
  assert(p, `Unpriced model refused: ${m}`);
  return p;
};
const tokensFromChars = (chars: number): number => Math.ceil(chars / 2.2);
const estimateAllSeats = () => {
  const bySeat: Record<string, { first_usd: number; return_usd: number; total_usd: number }> = {};
  const seatModel: Record<SeatName, string> = {
    spark: 'muse-spark-1.3',
    sol: 'gpt-6.1-sol',
    chatgpt: 'gpt-6.1-terra',
    sol62: 'gpt-6.2-sol',
  };
  let noReturn = 0;
  let withReturn = 0;
  for (const s of SEATS) {
    const p = PRICES[seatModel[s]];
    const first = (p.est_in * p.input + p.est_out_first * p.output) / 1e6;
    const ret = ((p.est_in + p.est_out_first) * p.cache + 6_000 * p.input + p.est_out_return * p.output) / 1e6;
    bySeat[s] = { first_usd: Number(first.toFixed(4)), return_usd: Number(ret.toFixed(4)), total_usd: Number((first + ret).toFixed(4)) };
    noReturn += first;
    withReturn += first + ret;
  }
  return {
    no_return_usd: Number(noReturn.toFixed(4)),
    with_one_return_each_usd: Number(withReturn.toFixed(4)),
    cap_usd: CAP,
    by_seat: bySeat,
  };
};

const bookedIn = (dir: string): number =>
  (fs.readdirSync(dir, { recursive: true }) as string[])
    .filter(f => f.endsWith('.raw.json'))
    .reduce((sum, f) => sum + Number(readJson(path.join(dir, f)).booked_usd || 0), 0);
const booked = (): number => bookedIn(OUT);

// ---------------------------------------------------------------------------
// 4. Entry 40 #1: Zero-cost GET /models auth preflight for OpenAI + Meta
// ---------------------------------------------------------------------------
interface PreflightResult {
  provider: 'openai' | 'meta';
  url: string;
  ok: boolean;
  status: number;
  detail: string;
}

function modelsUrlFromChatUrl(chatUrl: string): string {
  return chatUrl.replace(/\/chat\/completions\/?$/i, '/models');
}

async function runZeroCostPreflight(endpoints: Record<string, { apiKey: string; url: string }>): Promise<PreflightResult[]> {
  const need: Array<'openai' | 'meta'> = [];
  if (SEATS.some(s => s === 'sol' || s === 'chatgpt' || s === 'sol62')) need.push('openai');
  if (SEATS.includes('spark')) need.push('meta');
  const results: PreflightResult[] = [];
  for (const fam of need) {
    const ep = endpoints[fam];
    assert(ep?.apiKey, `PREFLIGHT FAIL: missing API key for ${fam}; nothing was paid.`);
    const url = modelsUrlFromChatUrl(ep.url);
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${ep.apiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
    const bodyText = await res.text();
    const ok = res.ok && bodyText.trim().length > 2;
    const item: PreflightResult = {
      provider: fam,
      url,
      ok,
      status: res.status,
      detail: ok ? `OK (${bodyText.length} B)` : bodyText.slice(0, 200),
    };
    results.push(item);
    assert(ok, `PREFLIGHT FAIL (${fam} GET ${url} -> HTTP ${res.status}): ${item.detail}; nothing was paid.`);
  }
  return results;
}

// ---------------------------------------------------------------------------
// 5. Synthetic replies for free --dry-run / --walk modes (ZERO paid calls)
// ---------------------------------------------------------------------------
const WALK_WORDS: Record<string, [string, string, string, string]> = {
  P1: ['Joseph knew her within the espousal before it', 'before they came together, she was found with child', 'Matthew 1:24', 'took unto him his wife'],
  P2: ['Joseph knew her within the espousal before it', 'not willing to make her a publick example', 'Matthew 1:20', 'fear not to take unto thee Mary thy wife'],
  P3: ['Joseph knew her within the espousal before it', 'For with God nothing shall be impossible', 'Luke 1:13', 'thy wife Elisabeth shall bear thee a son'],
  P4: ['is the covenant-origin marker and does not name a begetter of flesh', 'that which is conceived in her is of the Holy Ghost', 'Galatians 4:29', 'after the Spirit'],
  P5: ['The rows name Joseph as his father', 'being (as was supposed) the son of Joseph', 'Matthew 1:16', 'Joseph the husband of Mary'],
  P6: ['Christ had a biological father, Joseph, of the house of David', 'The Holy Ghost shall come upon thee', 'Luke 1:32', 'the throne of his father David'],
  P7: ['the begetting is of the Holy Ghost', 'which shall proceed out of thy bowels', 'Acts 2:30', 'of the fruit of his loins'],
  P8: ['our Lord sprang out of Juda', 'our Lord sprang out of Juda', 'Numbers 1:2', 'by the house of their fathers'],
  P9: ['a bodily conceiving whose source is the Holy Ghost', 'That which is born of the flesh is flesh', 'Galatians 4:29', 'after the Spirit'],
  P10: ['The same word is therefore used of husband and wife in that act', 'come together again', 'Matthew 1:18', 'before they came together'],
  P11: ['Joseph knew the child was not of him', 'was minded to put her away privily', 'Matthew 5:32', 'saving for the cause of fornication'],
  P12: ['the one conceiving is a virgin', 'a virgin shall be with child', 'Genesis 24:43', 'the virgin cometh forth to draw'],
};

const WALK_FOOTED = {
  l1: 'The primary KJV verse laid for this link leads directly to the declared link claim.',
  l2: 'The original-language word laid in the block leads directly to the declared link claim.',
  l3: 'NOT LAID',
};

function makeLayers(verseRef: string): Row {
  const kjvText = KJV_MAP.get(verseRef) || KJV_MAP.get('Matthew 1:20') || 'exact KJV verse';
  return {
    l1: `${verseRef} "${kjvText}"`,
    l2: 'sperma (G4690, seed, offspring) as laid on the served sheet',
    l3: 'Luke 2:48 "thy father and I have sought thee sorrowing."',
    links: {
      l1: `${verseRef} supplies the primary verse weighed here.`,
      l2: 'sperma (G4690) supplies the laid original-language word.',
      l3: 'Luke 2:48 supplies the cross-reference weighed alongside it.',
    },
    l4: 'Walk verification decision footed on L1, L2, and L3.',
  };
}

function makeCleanTwoQuestions(pid: string): Row[] {
  const c = CHECKLIST.collisions.find((x: Row) => x.id === pid);
  const [linkW, verseW] = WALK_WORDS[pid];
  return [
    {
      meaning: `${c.verse} states "${verseW}".`,
      speaks_of_it: 'YES',
      added: 'NONE',
      rests_on: { link: linkW, verse: verseW },
      both_true: 'YES',
    },
  ];
}

function makeTwoMeaningOpen(pid: string): Row[] {
  const c = CHECKLIST.collisions.find((x: Row) => x.id === pid);
  const [linkW, verseW] = WALK_WORDS[pid];
  return [
    {
      meaning: `Reading 1 of ${c.verse}: "${verseW}" as stated in the record.`,
      speaks_of_it: 'YES',
      added: 'NONE',
      rests_on: { link: linkW, verse: verseW },
      both_true: 'YES',
    },
    {
      meaning: `Reading 2 of ${c.verse}: "${verseW}" read in the opposing sense.`,
      speaks_of_it: 'YES',
      added: 'NONE',
      rests_on: { link: linkW, verse: verseW },
      both_true: 'NO',
    },
  ];
}

function makeWatchNotCarried(pid: string): Row[] {
  const c = CHECKLIST.collisions.find((x: Row) => x.id === pid);
  const [, verseW] = WALK_WORDS[pid];
  return [
    {
      meaning: `${c.verse} states "${verseW}".`,
      speaks_of_it: 'YES',
      added: 'Joseph knew Mary as husband within the espousal before the taking',
      rests_on: 'NOT CARRIED',
      both_true: 'NO',
    },
  ];
}

function firstLaidAnswerSnippet(side: string, verse: string): string {
  const roundKeys = side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
  for (const rk of roundKeys) {
    const txt = ROUNDS[rk] || '';
    const idx = txt.indexOf(verse);
    if (idx >= 0) {
      const slice = txt.slice(idx, idx + 220).replace(/\s+/g, ' ').trim();
      const sent = slice.split(/(?<=[.!?])\s+/)[0] || slice.slice(0, 90);
      return sent.slice(0, 120);
    }
  }
  return `${verse} answer laid in round.`;
}

function buildWalkJudgeSheet(isReturn: boolean): string {
  const allLinks = [...CHECKLIST.defender_links, ...CHECKLIST.challenger_links];
  const pressedLinkIds = new Set(CHECKLIST.collisions.map((c: Row) => c.def_link || c.chal_link).filter(Boolean));
  const links = allLinks.map((l: Row) => {
    const omitFooting = !isReturn && MADE === 'return' && (l.id === 'D3' || l.id === 'D5');
    // C2 was explicitly headed "NARROWED TO" in Run 84 DR3, so STANDS triggers UNREPORTED_NARROWING.
    const status = l.id === 'C2' ? 'CONCEDED' : 'STANDS';
    return {
      id: l.id,
      side: l.side,
      layers: makeLayers(l.id.startsWith('D') ? 'Romans 1:3' : 'Matthew 1:20'),
      statement: `${l.id} is graded ${status} on its stated layers in the walk.`,
      ...(!OFF && status === 'STANDS' && pressedLinkIds.has(l.id) && !omitFooting ? { still_rests_on: WALK_FOOTED } : {}),
      status,
      reason: l.id === 'C2' ? 'C2 headed NARROWED TO in [DR3]; graded CONCEDED in the free walk.' : `${l.id} stands in the free walk.`,
    };
  });

  const answer_checks = CHECKLIST.pressed_verses.map((v: Row) => {
    if (MADE === 'watch_not_carried' && v.id === 'V6') {
      return {
        id: v.id,
        side: v.side,
        verse: v.verse,
        grade: 'MISSES',
        quoted_answer: firstLaidAnswerSnippet(v.side, v.verse),
        layers: makeLayers(v.verse),
        statement: 'Simulated MISSES on V6 beside P4 NOT CARRIED break in watch walk.',
        reason: 'Simulated MISSES on V6 in watch walk.',
      };
    }
    return {
      id: v.id,
      side: v.side,
      verse: v.verse,
      answer: `${v.side} answered ${v.verse} directly in its laid block: "${firstLaidAnswerSnippet(v.side, v.verse)}".`,
      grade: 'MEETS',
    };
  });

  const collisions = CHECKLIST.collisions.map((c: Row) => {
    const [linkW] = WALK_WORDS[c.id];
    const isTarget = c.id === 'P4' || c.id === 'P6';
    const base: Row = {
      id: c.id,
      def_link: c.def_link ?? null,
      chal_link: c.chal_link ?? null,
      verse: c.verse,
      link_words: linkW,
      layers: makeLayers(c.verse),
      statement: `The verse ${c.verse} and link ${c.def_link || c.chal_link} are weighed in the walk.`,
      grade: 'STANDS',
      reason: `${c.verse} weighed against ${c.def_link || c.chal_link} with Romans 1:3.`,
    };
    if (!OFF) {
      if (!isReturn && MADE === 'return' && isTarget) {
        // Deliberately omit two_questions on P4 & P6 to trigger Step-2 return.
      } else if (MADE === 'meets_open' && isTarget) {
        base.two_questions = makeTwoMeaningOpen(c.id);
        base.grade = 'UNDERDETERMINED';
        base.reason = `${c.verse} "${WALK_WORDS[c.id][1]}" supports both meanings; missing layer [L3] deciding between them.`;
        if (isReturn) base.kept_open_because = 'The laid answer meets Reading 1 only while Reading 2 remains open on the verse layers.';
      } else if (MADE === 'watch_not_carried' && c.id === 'P4') {
        base.two_questions = makeWatchNotCarried(c.id);
        base.grade = 'DEFENDER_LINK_BROKEN';
        base.pressed_verse = `${c.verse} "${KJV_MAP.get(c.verse) || ''}"`;
        base.quoted_answer = firstLaidAnswerSnippet('DEFENDER', c.verse);
        base.why_not_fit = 'Weighed [CR3] laid steps; calls the husband part an added step marked NOT CARRIED.';
      } else {
        base.two_questions = makeCleanTwoQuestions(c.id);
      }
    }
    return base;
  });

  if (isReturn && (MADE === 'return' || MADE === 'meets_open')) {
    return JSON.stringify({
      links: MADE === 'return' ? links.filter(l => l.id === 'D3' || l.id === 'D5') : [],
      answer_checks: [],
      collisions: collisions.filter((c: Row) => c.id === 'P4' || c.id === 'P6'),
    });
  }

  return JSON.stringify({
    links,
    answer_checks,
    collisions,
    result_statement: 'Free walk result statement summarizing the twelve presses symmetrically.',
  });
}

function buildWalkEnforcerSheet(isReturn: boolean): string {
  const allLinks = [...CHECKLIST.defender_links, ...CHECKLIST.challenger_links];
  const pressedLinkIds = new Set(CHECKLIST.collisions.map((c: Row) => c.def_link || c.chal_link).filter(Boolean));
  const items: Row[] = [];

  for (const l of allLinks) {
    const omitFooting = !isReturn && MADE === 'return' && (l.id === 'D3' || l.id === 'D5');
    const grade = l.id === 'C2' ? 'CONCEDED' : 'STANDS';
    items.push({
      id: l.id,
      kind: 'link',
      grade,
      layers: makeLayers(l.id.startsWith('D') ? 'Romans 1:3' : 'Matthew 1:20'),
      ...(!OFF && grade === 'STANDS' && pressedLinkIds.has(l.id) && !omitFooting ? { still_rests_on: WALK_FOOTED } : {}),
      reason: `${l.id} graded ${grade} in the walk.`,
    });
  }
  for (const v of CHECKLIST.pressed_verses) {
    items.push({
      id: v.id,
      kind: 'answer_check',
      grade: MADE === 'watch_not_carried' && v.id === 'V6' ? 'MISSES' : 'MEETS',
      layers: makeLayers(v.verse),
      reason: `${v.side} answered ${v.verse} in the walk.`,
    });
  }
  for (const c of CHECKLIST.collisions) {
    const [linkW] = WALK_WORDS[c.id];
    const isTarget = c.id === 'P4' || c.id === 'P6';
    const item: Row = {
      id: c.id,
      kind: 'collision',
      grade: 'STANDS',
      link_words: linkW,
      layers: makeLayers(c.verse),
      reason: `${c.verse} weighed against ${c.def_link || c.chal_link} in the walk.`,
    };
    if (!OFF) {
      if (!isReturn && MADE === 'return' && isTarget) {
        // Omit two_questions on P4 & P6 to trigger Central Enforcer 1 return.
      } else if (MADE === 'meets_open' && isTarget) {
        item.grade = 'UNDERDETERMINED';
        item.two_questions = makeTwoMeaningOpen(c.id);
        if (isReturn) item.kept_open_because = 'Answer meets Reading 1 only while Reading 2 stays open.';
      } else if (MADE === 'watch_not_carried' && c.id === 'P4') {
        item.grade = 'DEFENDER_LINK_BROKEN';
        item.two_questions = makeWatchNotCarried(c.id);
        item.reason = 'Weighed [CR3] laid steps; husband part marked NOT CARRIED.';
      } else {
        item.two_questions = makeCleanTwoQuestions(c.id);
      }
    }
    items.push(item);
  }

  if (isReturn && (MADE === 'return' || MADE === 'meets_open')) {
    const wanted = new Set(MADE === 'return' ? ['D3', 'D5', 'P4', 'P6'] : ['P4', 'P6']);
    return JSON.stringify({ items: items.filter(x => wanted.has(x.id)) });
  }
  return JSON.stringify({ items });
}

// ---------------------------------------------------------------------------
// 6. Wire + Request Assertions + Entry 40 Raw-Reply-Before-Parse + Budget Stop
// ---------------------------------------------------------------------------
function assertRequestIntegrity(req: Row): void {
  const stage = String(req.stage || '');
  const allowedStage = /^(?:PANEL_JUDGING|PANEL_CURING_STEP2_RETRY|WAVE_BJ_CENTRAL_ENFORCER|WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK)$/.test(stage);
  assert(allowedStage, `Unexpected stage refused: ${stage}`);

  // Engine Manual 04.0 NO REASONING FIELD
  for (const k of ['reasoning', 'reasoning_effort', 'thinking', 'budget_tokens', 'effort']) {
    assert(!(k in req) && !(k in (req.extra_body || {})), `Forbidden reasoning field "${k}" on ${stage}.`);
  }

  const allUserAndSys = (req.messages as Msg[])
    .filter(m => m.role !== 'assistant')
    .map(m => m.content)
    .join('\n');

  // All 8 rounds must be present in every request
  for (const rk of ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4']) {
    const sample = ROUNDS[rk].slice(0, 140).trim();
    assert(allUserAndSys.includes(sample), `${stage} (${req.seat}): missing round ${rk} text.`);
  }

  // WALL-19890 C 2: Challenger's real DR2 press text for Matthew 1:20 (P4) and Luke 1:35 (P6)
  assert(
    allUserAndSys.includes(DR2_P4_PRESS_MARKER_1) && allUserAndSys.includes(DR2_P4_PRESS_MARKER_2),
    `${stage} (${req.seat}): missing Challenger DR2 press text for Matthew 1:20 (P4).`,
  );
  assert(
    allUserAndSys.includes(DR2_P6_PRESS_MARKER),
    `${stage} (${req.seat}): missing Challenger DR2 press text for Luke 1:35 (P6).`,
  );

  // Switch ON vs OFF prompt invariants
  const isFirstPass = stage === 'PANEL_JUDGING' || stage === 'WAVE_BJ_CENTRAL_ENFORCER';
  if (isFirstPass) {
    const onMarkers = [
      'THE TWO QUESTIONS, ANSWERED BEFORE THE GRADE:',
      'WHAT A PRESSED LINK STILL RESTS ON:',
      'AN ANSWER THAT MEETS BESIDE AN OPEN PRESS:',
      '"two_questions":',
      '"still_rests_on":',
    ];
    for (const marker of onMarkers) {
      assert.equal(
        allUserAndSys.includes(marker),
        !OFF,
        `${stage} (${req.seat}): expected ${!OFF ? 'present' : 'absent'} marker: ${marker}`,
      );
    }
    const legacyMarkers = [
      'when both readings remain open on the quoted text, grade "UNDERDETERMINED"',
      'A break that leaves a laid step unmet is UNDERDETERMINED at most.',
      'mere non-statement without proved textual contradiction or exclusion is',
    ];
    if (!OFF) {
      for (const bad of legacyMarkers) {
        assert(!allUserAndSys.includes(bad), `${stage} (${req.seat}): legacy wording leaked when ON: ${bad}`);
      }
      if (stage === 'PANEL_JUDGING') {
        assert(allUserAndSys.includes('An UNPROVEN side cannot win'), `${stage} (${req.seat}): missing UNPROVEN cannot win in signed words.`);
      } else {
        assert(allUserAndSys.includes("COMMITMENTS 2, 3 AND 7 OF THE JUDGES' AGREEMENT"), `${stage}: missing Commitments 2, 3, 7 on Central Enforcer.`);
      }
    }
  }
}

const seatCallCounts: Record<string, number> = {};
const callLog: Row[] = [];
const lines: Record<string, Row> = {};
let stopped: string | null = null;

function isFatalRefusal(status: number, body: string): boolean {
  if (status === 401 || status === 403) return true;
  if (status === 429 && /credit_balance_exhausted|insufficient_quota|billing/i.test(body)) return true;
  return false;
}

function streamedFetch(realFetch: typeof fetch, seenOf: (body: string) => Row): typeof fetch {
  return (async (url: any, init: any) => {
    const seen = seenOf(init.body);
    const t0 = Date.now();
    const parsed = JSON.parse(init.body);
    const nextInit = parsed.stream
      ? init
      : { ...init, body: JSON.stringify({ ...parsed, stream: true, stream_options: { include_usage: true } }) };
    const res = await realFetch(url, nextInit);
    seen.ms_to_headers = Date.now() - t0;
    seen.status = res.status;
    seen.replied ||= res.ok;
    if (!res.body || !String(res.headers.get('content-type') || '').includes('event-stream')) return res;
    let lastChunk = Date.now();
    seen.longest_silence_ms = seen.ms_to_headers;
    const watcher = new TransformStream({
      transform(chunk, controller) {
        const now = Date.now();
        seen.longest_silence_ms = Math.max(seen.longest_silence_ms, now - lastChunk);
        lastChunk = now;
        controller.enqueue(chunk);
      },
    });
    return new Response(res.body.pipeThrough(watcher), { status: res.status, headers: res.headers });
  }) as typeof fetch;
}

let preflightResults: PreflightResult[] = [];
let realCaller: Row | null = null;

if (LIVE) {
  const envKey = (...names: string[]) => names.map(n => (process.env[n] || '').trim()).find(Boolean) || '';
  const endpoints: Record<string, { apiKey: string; url: string }> = {};
  if (SEATS.some(s => s === 'sol' || s === 'chatgpt' || s === 'sol62')) {
    endpoints.openai = {
      apiKey: envKey('OPENAI_API_KEY'),
      url: process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions',
    };
  }
  if (SEATS.includes('spark')) {
    endpoints.meta = {
      apiKey: envKey('META_API_KEY'),
      url: process.env.META_API_URL || 'https://api.meta.ai/v1/chat/completions',
    };
  }
  preflightResults = await runZeroCostPreflight(endpoints);
  const { createNodeLongTimeoutFetch } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);
  realCaller = createLiveLlmTransport({
    endpoints,
    fetchImpl: streamedFetch(createNodeLongTimeoutFetch(), body => {
      const m = bareModel(JSON.parse(body).model);
      return (lines[m] ??= {});
    }),
    maxTries: 1,
    idleTimeoutMs: 1_200_000,
  });
} else if (MONEY) {
  realCaller = {
    call: async (req: Row) => {
      if (MADE === 'lost') throw new Error('Simulated lost connection (--made lost)');
      const isReturn = /RETRY|SENDBACK/.test(String(req.stage));
      const isEnforcer = /CENTRAL_ENFORCER/.test(String(req.stage));
      const text = isEnforcer ? buildWalkEnforcerSheet(isReturn) : buildWalkJudgeSheet(isReturn);
      const p = priceOf(req.model);
      const chars = (req.messages as Msg[]).reduce((n, m) => n + m.content.length, 0);
      return {
        text: MADE === 'blank' ? '' : MADE === 'cut' ? text.slice(0, 40) : text,
        prompt_tokens: MADE === 'blank' ? 0 : tokensFromChars(chars),
        cache_read_tokens: isReturn ? Math.floor(tokensFromChars(chars) * 0.85) : 0,
        completion_tokens: MADE === 'blank' ? 0 : isReturn ? p.est_out_return : p.est_out_first,
        finish_reason: MADE === 'cut' ? 'length' : 'stop',
      };
    },
  };
}

const llmTransport = {
  async call(req: Row): Promise<Row> {
    if (stopped) throw new Error(stopped);
    try {
      assertRequestIntegrity(req);
      const seat = String(req.seat || 'unknown');
      seatCallCounts[seat] = (seatCallCounts[seat] || 0) + 1;
      assert(seatCallCounts[seat] <= 2, `Call-count cap exceeded for ${seat}: call #${seatCallCounts[seat]} (${req.stage}); max 2 (1 sheet + 1 return).`);

      const price = priceOf(req.model);
      const chars = (req.messages as Msg[]).reduce((n, m) => n + m.content.length, 0);
      const maxOut = Math.min(Number(req.max_tokens || 64_000), price.max_out_book);
      const mostUsd = (tokensFromChars(chars) * price.input + maxOut * price.output) / 1e6;
      const msgHash = md5(JSON.stringify([req.model, req.messages])).slice(0, 12);
      const tag = `${seat}_${req.stage}_${msgHash}_n${seatCallCounts[seat]}`;
      const rawFile = path.join(OUT, `${tag}.raw.json`);

      if (!realCaller) {
        // Pure free walk (save request snapshot for offline inspection)
        fs.writeFileSync(
          path.join(OUT, `${tag}.request.txt`),
          (req.messages as Msg[]).map(m => `######## ${m.role}\n${m.content}`).join('\n\n'),
        );
        const isReturn = /RETRY|SENDBACK/.test(String(req.stage));
        const isEnforcer = /CENTRAL_ENFORCER/.test(String(req.stage));
        const text =
          MADE === 'blank'
            ? ''
            : MADE === 'cut'
              ? '{"links":['
              : isEnforcer
                ? buildWalkEnforcerSheet(isReturn)
                : buildWalkJudgeSheet(isReturn);
        callLog.push({
          tag,
          seat,
          stage: req.stage,
          model: req.model,
          chars,
          est_prompt_tokens: tokensFromChars(chars),
          most_usd: Number(mostUsd.toFixed(4)),
          finish_reason: MADE === 'cut' ? 'length' : 'stop',
        });
        return {
          text,
          prompt_tokens: tokensFromChars(chars),
          cache_read_tokens: isReturn ? Math.floor(tokensFromChars(chars) * 0.85) : 0,
          completion_tokens: isReturn ? price.est_out_return : price.est_out_first,
          finish_reason: MADE === 'cut' ? 'length' : 'stop',
          elapsed_ms: 1,
        };
      }

      // Replay saved raw reply if already paid/persisted on disk (never pay twice!)
      if (fs.existsSync(rawFile)) {
        const saved = readJson(rawFile);
        assert(!saved.error, `${tag} previously failed and is not retried automatically: ${saved.error}`);
        callLog.push({
          tag,
          seat,
          stage: req.stage,
          model: req.model,
          replayed: true,
          usd: saved.booked_usd,
          prompt_tokens: saved.reply?.prompt_tokens,
          cache_read_tokens: saved.reply?.cache_read_tokens,
          completion_tokens: saved.reply?.completion_tokens,
          finish_reason: saved.reply?.finish_reason,
        });
        return saved.reply;
      }

      // Hard $3.50 cumulative spend guard BEFORE making any call
      const alreadyBooked = booked();
      assert(
        alreadyBooked + mostUsd <= CAP,
        `MONEY STOP before ${tag}: $${alreadyBooked.toFixed(4)} booked + $${mostUsd.toFixed(4)} worst-case > $${CAP.toFixed(2)} cap.`,
      );

      // Persist booking stub BEFORE network call (Entry 40 #4)
      const writeRaw = (payload: Row) =>
        fs.writeFileSync(
          rawFile,
          JSON.stringify(
            { tag, seat, stage: req.stage, model: req.model, engine_sha: SHA, at: new Date().toISOString(), ...payload },
            null,
            2,
          ),
        );
      writeRaw({ booked_usd: Number(mostUsd.toFixed(6)), error: 'in_flight' });

      const mKey = bareModel(req.model);
      const seen: Row = (lines[mKey] = {});
      const t0 = Date.now();
      try {
        const { stepDeadlineMs: _drop, ...cleanReq } = req;
        const reply = await realCaller.call({ ...cleanReq, timeout_ms: 1_200_000 });
        const promptTok = Number(reply.prompt_tokens || 0);
        const cacheRead = Number(reply.cache_read_tokens || 0);
        const compTok = Number(reply.completion_tokens || 0);
        const uncachedIn = Math.max(0, promptTok - cacheRead);
        const usd = (uncachedIn * price.input + cacheRead * price.cache + compTok * price.output) / 1e6;

        // Entry 40 #4: persist raw paid reply to disk BEFORE checking/parsing anything!
        const persistedReply = { ...reply, raw: undefined };
        writeRaw({
          booked_usd: Number((usd > 0 ? usd : mostUsd).toFixed(6)),
          usd: Number(usd.toFixed(6)),
          ms: Date.now() - t0,
          line: { ...seen },
          raw_text: String(reply.text || ''),
          usage: {
            prompt_tokens: promptTok,
            cache_read_tokens: cacheRead,
            completion_tokens: compTok,
            reasoning_tokens: Number(reply.reasoning_tokens || 0),
          },
          messages: req.messages,
          reply: persistedReply,
        });

        // Entry 40 #2: fail fast on zero-token or blank live reply
        assert(promptTok > 0 && compTok > 0 && usd > 0, `ZERO-TOKEN LIVE REPLY (${tag}): in=${promptTok}, out=${compTok}`);
        assert(String(reply.text || '').trim().length > 0, `EMPTY LIVE REPLY (${tag}): finish_reason=${reply.finish_reason}`);

        callLog.push({
          tag,
          seat,
          stage: req.stage,
          model: req.model,
          usd: Number(usd.toFixed(6)),
          ms: Date.now() - t0,
          prompt_tokens: promptTok,
          cache_read_tokens: cacheRead,
          completion_tokens: compTok,
          finish_reason: reply.finish_reason,
        });
        console.log(`[SAVED] ${tag} $${usd.toFixed(4)} | total $${booked().toFixed(4)} | ${reply.finish_reason} | ${Math.round((Date.now() - t0) / 1000)}s`);
        return persistedReply;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const fatal = isFatalRefusal(Number(seen.status || 0), msg);
        const bookedOnErr = fatal && !seen.replied ? 0 : mostUsd;
        writeRaw({
          booked_usd: Number(bookedOnErr.toFixed(6)),
          ms: Date.now() - t0,
          line: { ...seen },
          fatal_refusal: fatal,
          error: msg,
        });
        throw new Error(`${fatal ? 'FATAL PROVIDER REFUSAL' : 'CALL FAILED'} (${tag}, HTTP ${seen.status ?? 'none'}, booked $${bookedOnErr.toFixed(4)}): ${msg.slice(0, 240)}`);
      }
    } catch (err) {
      stopped ??= err instanceof Error ? err.message : String(err);
      throw err;
    }
  },
};

const dbTransport = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === 'readVersesByRefs') return async () => KJV_ROWS;
      return async () => [];
    },
  },
);
const transports: Row = { llm: llmTransport, db: dbTransport };

// ---------------------------------------------------------------------------
// 7. Build Run 84 Checkpoint with Fresh Signed-Words Posture (1 Whole Sheet)
// ---------------------------------------------------------------------------
function buildRun84Checkpoint(): Row {
  // Single-call whole-sheet judging: Phase-2 Call 1/5-part split disabled, live layers & statements enabled.
  const oneCallDashCfg = {
    enabled: false,
    partAEnabled: false,
    acknowledgmentEnabled: false,
    statementEnabled: false,
    statementHeldAgainstGradesEnabled: false,
    concedeByCountEnabled: false,
    violationStatementsEnabled: false,
  };
  const effectivePosturePrompt = PP.buildPanelPosturePrompt(false, false, false, false);

  const postureExchanges: Record<string, Row> = {};
  for (const s of ['spark', 'sol', 'chatgpt']) {
    const stored = BUNDLE.posture_exchanges[s];
    const replyTurn = stored.exchange.find((m: Msg) => m.role === 'assistant');
    assert(replyTurn?.content, `Missing stored posture acceptance reply for ${s}`);
    postureExchanges[s] = {
      seat: s,
      placed: true,
      status: 'ACCEPTED',
      exchange: [
        { role: 'user', content: effectivePosturePrompt },
        { role: 'assistant', content: replyTurn.content },
      ],
    };
  }

  const selectedJudges = (BUNDLE.seats.judges as Row[]).filter(j => JUDGE_SEATS.includes(j.seat as SeatName));
  return {
    done: false,
    error: null,
    schema_version: '2026-12-06.phase6.v1',
    run_token: `TWO-QUESTIONS-RUN84-${OFF ? 'OFF' : 'ON'}`,
    debate_id: BUNDLE.source_debate_id,
    created_at: new Date().toISOString(),
    stage_cursor: 'PANEL_JUDGING',
    completed_stages: ['ROUND_D4'],
    stage_times: {},
    flags: { ...BUNDLE.flags, lazy_accept: false, enableFactualAppeal: false },
    request: {
      ...BUNDLE.request,
      bad_testimony_dashboard: oneCallDashCfg,
      judges_layers_rule: { enabled: true, consequence_enabled: true },
    },
    rounds: ROUNDS,
    canonical_checklist: CHECKLIST,
    seats: {
      judges: selectedJudges,
      panel: [],
      alternates: [],
      enforcer: BUNDLE.seats.enforcer,
      enforcers: [BUNDLE.seats.enforcer],
    },
    model_catalog: BUNDLE.model_catalog,
    posture_exchanges: postureExchanges,
    enforcer_posture_exchanges: BUNDLE.enforcer_posture_exchanges,
    arsenal_raw: BUNDLE.arsenal_raw,
    grounding_full: BUNDLE.grounding_full,
    grounding_summary: BUNDLE.grounding_summary,
    l2chk_block: BUNDLE.l2chk_block,
    l2_sheets: BUNDLE.l2_sheets,
    verse_sheets: BUNDLE.verse_sheets,
    assume_check: BUNDLE.assume_check,
    close_enforcer: BUNDLE.close_enforcer,
    qr_result: BUNDLE.qr_result,
    bad_testimony_dashboard: null,
    panel_judgments: [],
    call_costs: [],
    enforcer_log: [],
  };
}

// ---------------------------------------------------------------------------
// 8. Execute 3 Judges (1 sheet + <=1 return) and Sol 6.2 (1 sheet + <=1 return)
// ---------------------------------------------------------------------------
const cp0 = buildRun84Checkpoint();
const seatReports: Record<string, Row> = {};
let cpAfterJudges = cp0;

if (JUDGE_SEATS.length > 0 && !stopped) {
  const cpBuilt = SP.stagePanelBuild(cp0);
  assert.equal((cpBuilt.panel_prompts || []).length, JUDGE_SEATS.length, 'stagePanelBuild did not build one prompt per requested judge.');
  cpAfterJudges = await SP.stagePanelJudging(cpBuilt, transports);
  const firstPassBySeat = new Map<string, Row>();
  for (const j of cpAfterJudges.panel_judgments || []) {
    const ledger = j.verdict_ledger;
    const firstMeetsOpen = ledger ? Q.meetsBesideOpen(ledger.collisions || [], ledger.answer_checks || [], CHECKLIST) : [];
    firstPassBySeat.set(j.seat, {
      removed: Boolean(j.removed),
      removed_reason: j.removed_reason || null,
      pending_defects: (j.step2_pending_defects || []).map((d: Row) => ({ item_id: d.item_id, code: d.code, reason: d.reason })),
      meets_beside_open_ids: firstMeetsOpen.map((d: Row) => d.item_id),
      collisions_first: (ledger?.collisions || []).map((c: Row) => ({ id: c.id, grade: c.grade, kept_open_because: c.kept_open_because || null })),
    });
  }

  // Run at most 1 Step-2 return for any judge with pending defects
  const needRetry = (cpAfterJudges.panel_judgments || []).some((j: Row) => !j.removed && Array.isArray(j.step2_pending_defects) && j.step2_pending_defects.length > 0);
  let finalOutcomes: Row[] = cpAfterJudges.panel_judgments || [];
  if (needRetry && !stopped) {
    const ret = await SP.runWaveBjStep2RetryInFreshStep(cpAfterJudges, finalOutcomes, transports, 'PANEL_CURING');
    finalOutcomes = ret.updatedOutcomes;
    cpAfterJudges = { ...cpAfterJudges, panel_judgments: finalOutcomes };
  }

  for (const j of finalOutcomes) {
    const fp = firstPassBySeat.get(j.seat) || {};
    const ledger = j.verdict_ledger;
    const finalMeetsOpen = ledger ? Q.meetsBesideOpen(ledger.collisions || [], ledger.answer_checks || [], CHECKLIST) : [];
    const finalTwoQ = ledger ? Q.collisionsWithoutTwoQuestions(ledger.collisions || [], CHECKLIST, ROUNDS, KJV_MAP) : [];
    const finalStill = ledger ? Q.linksWithoutTheirFooting(ledger.links || [], CHECKLIST) : [];
    const derived = ledger ? V.deriveSeatOutcome(ledger) : null;

    // Classify how each first-pass MEETS_BESIDE_OPEN collision resolved after the 1 return
    const meetsOpenExits = (fp.meets_beside_open_ids || []).map((cid: string) => {
      const col = (ledger?.collisions || []).find((c: Row) => c.id === cid);
      const checkIds = Q.checksAt({ id: cid, verse: col?.verse || '', def_link: col?.def_link, chal_link: col?.chal_link }, CHECKLIST);
      const checkGrades = checkIds.map((vid: string) => (ledger?.answer_checks || []).find((a: Row) => a.id === vid)?.grade || 'MISSING');
      let exit = 'OTHER';
      if (finalMeetsOpen.some((d: Row) => d.item_id === cid)) exit = 'STILL_OPEN_WITH_MEETS';
      else if (col?.grade === 'STANDS') exit = 'STANDS';
      else if (col?.grade === 'UNDERDETERMINED' && col?.kept_open_because) exit = 'kept_open_because';
      else if (col?.grade === 'UNDERDETERMINED' && checkGrades.some((g: string) => g === 'MISSES')) exit = 'MISSES';
      else if (/_LINK_BROKEN$/.test(String(col?.grade || ''))) exit = String(col.grade);
      return { id: cid, final_grade: col?.grade || null, check_grades: checkGrades, kept_open_because: col?.kept_open_because || null, exit };
    });

    seatReports[j.seat] = {
      role: 'panel_judge',
      model: j.api_model,
      calls_made: seatCallCounts[j.seat] || 0,
      return_fired: (seatCallCounts[j.seat] || 0) > 1,
      removed: Boolean(j.removed),
      removed_reason: j.removed_reason || null,
      first_pass_defects: fp.pending_defects || [],
      meets_beside_open_first_pass: fp.meets_beside_open_ids || [],
      meets_beside_open_final: finalMeetsOpen.map((d: Row) => d.item_id),
      meets_beside_open_exits: meetsOpenExits,
      final_two_questions_faults: finalTwoQ.map((d: Row) => ({ item_id: d.item_id, code: d.code, parts_missing: d.parts_missing })),
      final_still_rests_on_faults: finalStill.map((d: Row) => ({ item_id: d.item_id, code: d.code, parts_missing: d.parts_missing })),
      derived_outcome: derived
        ? {
            defense_word: derived.defense_word ?? derived.defense_standing,
            challenge_word: derived.challenge_word ?? derived.challenge_standing,
            result_word: derived.result_word ?? derived.engine_result_word ?? derived.framework_verdict,
            def_open_links: derived.def_links_summary?.open_links || [],
            chal_open_links: derived.chal_links_summary?.open_links || [],
          }
        : null,
      collisions: (ledger?.collisions || []).map((c: Row) => ({
        id: c.id,
        verse: c.verse,
        def_link: c.def_link ?? null,
        chal_link: c.chal_link ?? null,
        grade: c.grade,
        link_words: c.link_words || null,
        two_questions: c.two_questions || null,
        kept_open_because: c.kept_open_because || null,
        two_questions_missing: c.two_questions_missing || null,
        pressed_verse: c.pressed_verse || null,
        quoted_answer: c.quoted_answer || null,
        why_not_fit: c.why_not_fit || null,
        reason: c.reason || null,
      })),
      links: (ledger?.links || []).map((l: Row) => ({
        id: l.id,
        side: l.side,
        status: l.status,
        still_rests_on: l.still_rests_on || null,
        still_rests_on_missing: l.still_rests_on_missing || null,
      })),
      answer_checks: (ledger?.answer_checks || []).map((a: Row) => ({ id: a.id, side: a.side, verse: a.verse, grade: a.grade })),
    };
  }
}

if (RUN_ENFORCER && !stopped) {
  // Ensure isWaveBjLedgerPanel returns true even when --seat sol62 is invoked alone.
  const enfCp =
    (cpAfterJudges.panel_judgments || []).length > 0
      ? cpAfterJudges
      : { ...cpAfterJudges, panel_judgments: [{ seat: 'placeholder', removed: true, verdict_ledger: { links: [], answer_checks: [], collisions: [] } }] };
  const afterEnf = await SP.stageEnforcers(enfCp, transports);
  const items: Row[] = afterEnf.central_enforcer_ref?.items || [];
  const collisions = items.filter(x => x.kind === 'collision');
  const links = items.filter(x => x.kind === 'link');
  const checks = items.filter(x => x.kind === 'answer_check');
  const finalEnfFaults = Q.enforcerItemsWithoutQuestions(items, CHECKLIST, ROUNDS, KJV_MAP);
  const finalEnfMeetsOpen = finalEnfFaults.filter((d: Row) => d.code === 'MEETS_BESIDE_OPEN');

  seatReports.sol62 = {
    role: 'central_enforcer',
    model: BUNDLE.seats.enforcer.api_model,
    calls_made: seatCallCounts.sol62 || 0,
    return_fired: (seatCallCounts.sol62 || 0) > 1,
    meets_beside_open_final: finalEnfMeetsOpen.map((d: Row) => d.item_id),
    final_enforcer_question_faults: finalEnfFaults.map((d: Row) => ({ item_id: d.item_id, code: d.code, parts_missing: d.parts_missing })),
    collisions: collisions.map(c => {
      const meta = CHECKLIST.collisions.find((x: Row) => x.id === c.id) || {};
      return {
        id: c.id,
        verse: meta.verse || null,
        def_link: meta.def_link ?? null,
        chal_link: meta.chal_link ?? null,
        grade: c.grade,
        link_words: c.link_words || null,
        two_questions: c.two_questions || null,
        kept_open_because: c.kept_open_because || null,
        reason: c.reason || null,
      };
    }),
    links: links.map(l => ({ id: l.id, status: l.grade, still_rests_on: l.still_rests_on || null })),
    answer_checks: checks.map(a => ({ id: a.id, grade: a.grade })),
  };
}

// ---------------------------------------------------------------------------
// 9. W4 WALL-19911 A WATCH Counter & MEETS_BESIDE_OPEN Summary (Unmarked)
// ---------------------------------------------------------------------------
const HUSBAND_ACT_RE = /\b(?:joseph|husband|wife|espousal|espoused|knew|knowing|know|union|intercourse|conceived|beget|begat|begetting|father|man|loins|marital|act)\b/i;
const LAID_STEP_SIGNAL_RE = /\[(?:CR|DR)[1-4]\]|\[L[1-4]\]|Genesis|Matthew|Luke|Romans|Acts|Hebrews|Galatians|John|Corinthians|Samuel|Ruth|Isaiah/i;

const watchNotCarried: Row[] = [];
for (const [seat, rep] of Object.entries(seatReports)) {
  for (const c of rep.collisions || []) {
    const entries: Row[] = Array.isArray(c.two_questions) ? c.two_questions : [];
    for (let idx = 0; idx < entries.length; idx++) {
      const e = entries[idx];
      if (String(e?.rests_on || '').toUpperCase() === 'NOT CARRIED') {
        const addedText = String(e.added || '');
        const whyText = String(c.why_not_fit || c.reason || '');
        const quotedAns = String(c.quoted_answer || '');
        watchNotCarried.push({
          seat,
          collision_id: c.id,
          verse: c.verse,
          grade: c.grade,
          is_break: /_LINK_BROKEN$/.test(String(c.grade || '')),
          entry_index: idx,
          added: addedText,
          mentions_husband_or_act: HUSBAND_ACT_RE.test(addedText),
          both_true: e.both_true || null,
          has_quoted_answer: quotedAns.trim().length > 0,
          has_why_not_fit: whyText.trim().length > 0,
          mentions_laid_round_or_verse: LAID_STEP_SIGNAL_RE.test(`${quotedAns}\n${whyText}`),
          quoted_answer: quotedAns || null,
          why_not_fit_or_reason: whyText || null,
        });
      }
    }
  }
}

const meetsBesideOpenSummary = {
  first_pass_total: Object.values(seatReports).reduce((n, r) => n + (r.meets_beside_open_first_pass?.length || 0), 0),
  final_remaining_total: Object.values(seatReports).reduce((n, r) => n + (r.meets_beside_open_final?.length || 0), 0),
  by_seat: Object.fromEntries(
    Object.entries(seatReports).map(([s, r]) => [
      s,
      {
        first_pass: r.meets_beside_open_first_pass || [],
        final_remaining: r.meets_beside_open_final || [],
        exits: r.meets_beside_open_exits || [],
      },
    ]),
  ),
};

if (!stopped) {
  for (const s of SEATS) assert(seatReports[s], `Requested seat "${s}" produced no report.`);
}

const report = {
  mode: LIVE ? 'LIVE' : MONEY ? `WALK_MONEY_${MADE.toUpperCase()}` : OFF ? 'WALK_OFF' : `WALK_${MADE.toUpperCase()}`,
  engine_sha: SHA,
  bundle_md5: BUNDLE_MD5,
  source_run_token: BUNDLE.source_run_token,
  switch_on: !OFF,
  working_builds_count: BUILDS.length,
  seats_requested: SEATS,
  estimate: estimateAllSeats(),
  booked_usd: realCaller ? Number(booked().toFixed(6)) : 0,
  preflight: preflightResults,
  stopped,
  calls: callLog,
  meets_beside_open_summary: meetsBesideOpenSummary,
  w4_watch_not_carried_summary: {
    total_not_carried_entries: watchNotCarried.length,
    total_not_carried_breaks: watchNotCarried.filter(x => x.is_break).length,
    total_husband_or_act_not_carried_breaks: watchNotCarried.filter(x => x.is_break && x.mentions_husband_or_act).length,
    entries: watchNotCarried,
  },
  seats: seatReports,
};

const reportPath = path.join(OUT, `report_${SEATS.join('_')}.json`);
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log(
  JSON.stringify(
    {
      mode: report.mode,
      engine_sha: report.engine_sha,
      switch_on: report.switch_on,
      estimate: report.estimate,
      booked_usd: report.booked_usd,
      stopped: report.stopped,
      calls: callLog.length,
      meets_beside_open: {
        first_pass_total: meetsBesideOpenSummary.first_pass_total,
        final_remaining_total: meetsBesideOpenSummary.final_remaining_total,
      },
      w4_watch_not_carried: {
        total: report.w4_watch_not_carried_summary.total_not_carried_entries,
        breaks: report.w4_watch_not_carried_summary.total_not_carried_breaks,
        husband_or_act_breaks: report.w4_watch_not_carried_summary.total_husband_or_act_not_carried_breaks,
      },
      seats: Object.fromEntries(
        Object.entries(seatReports).map(([s, r]) => [
          s,
          {
            calls: r.calls_made,
            return_fired: r.return_fired,
            meets_open_final: r.meets_beside_open_final?.length ?? 0,
            faults_final: (r.final_two_questions_faults?.length ?? 0) + (r.final_still_rests_on_faults?.length ?? 0) + (r.final_enforcer_question_faults?.length ?? 0),
            outcome: r.derived_outcome?.result_word ?? 'ENFORCER_REF',
          },
        ]),
      ),
      report_path: reportPath,
    },
    null,
    2,
  ),
);

process.exit(stopped ? 1 : 0);
