/**
 * Phase 68 -- Wave BJ (`debate-engine-ts v0.73.0`, `WALL-15987 / 15991 / 15993 / 15994`,
 * `Rulings 171, 183, 184, 185, 382/383`, `L1`):
 *
 * Tests:
 *   1. All 9 rows of Permanent 3-Line Symmetric Matrix (`Ruling 185`) + `L1` (`HELD` / `BROKEN` only)
 *      + `Ruling 184` symmetric 2-narrowing cap + `Ruling 176` `0 vs 0` alarm + `cfo_sides`.
 *   2. Layer A Replays 1-4 via deterministic `parseStoredV072VerdictToLedger` (exact `Q3` mapping,
 *      ZERO invented quotes/layers, ZERO `inputs/` reads) on verbatim stored rows in `tests/fixtures/`:
 *      - Replay 1: TS58 seated (`1539 sol`, `1540 spark`, `1541 glm54`) -> `UNDERDETERMINED`
 *      - Replay 2: TS58 + `GPT-6.1 Terra` (`ts58_transcript.md:L2002-2109`) -> `DEFENDER PREVAILS` (2-1)
 *      - Replay 3: Run 40 (`1488 deepseek 5v1`, `1489 sol 2v0`, `1490 chatgpt 3v0`) -> `CHALLENGER PREVAILS` (3-0)
 *      - Replay 4: TS56 (`1533 sol 0v0`, `1534 chatgpt 0v0`, `1535 helium 0v2`) -> `DEFENDER PREVAILS` (3-0) + `0 vs 0` alarm
 *   3. Layer B Replays 5-6: Step 2 `validateJudgeLedger` run FIRST on verbatim-parsed TS58 stored ledgers
 *      against the ACTUAL stored Run 58 `CR1..CR4` / `DR1..DR4` rounds (`debate 97d5af59`).
 *   4. Layer C Standing Invariant: 0 `SELF-SUPPORTED` beside any failure or broken keystone.
 *   5. All WRONG-IF probes: SQL `judgment_result_word`/`derive_debate_outcome` regex parity, `runScorePanel`,
 *      `NULL`/empty fail-closed, 0-byte Plain `csys`/`dsys` diff + exact `Ruling 184` disclosure,
 *      verbatim `Ruling 171` anti-drift (`count >= 1`) across all 5 Wave BJ prompt surfaces,
 *      0 corpus/DG strings (`Rulings 382/383`), full linear 4-phase orchestrator (`E-CENTRAL-REF`,
 *      `E-RECON`, `E-OVERSIGHT-FINAL`, `B2.5`), `stages_persist.ts` Result/conceded_split, and `odv1.js`.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { extractAllCanonicalKjvRefs, normalizeCanonicalKjvRef } from '../core/panel_pipeline.ts';
import {
  aggregatePanelOutcomes,
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  parseJudgeLedgerJson,
  parseLedgerDetailLine,
  renderLedgerMarkdown,
  validateJudgeLedger,
  type EnforcerReferenceTable,
  type FourLayers,
  type PanelSeatSummary,
  type StandingLabel,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { stepDebate } from '../orchestrator/runner.ts';
import {
  buildWaveBjKjvCheckFn,
  hydrateWaveBjKjvMap,
  stageAltCure,
  stageEnforcers,
  stageJudgeContradiction,
  stagePanelBuild,
  stagePanelCuring,
  stagePanelJudging,
  stagePanelReserveSub,
  stageScorePanel,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import { buildRecordDebateRowBody, formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, LlmCallRequest, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
} from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages,
  buildVerdictLedgerRetryUserPrompt,
} from '../prompts/panel_prompts.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const FIXTURES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const REPLAY_FIXTURE = JSON.parse(
  fs.readFileSync(path.join(FIXTURES_DIR, 'wave_bj_replays_ts40_ts56_ts58.json'), 'utf8'),
) as {
  schema: string;
  ts58: {
    debate_id: string;
    run_token: string;
    rounds: Record<string, string>;
    judgments: Record<string, { id: number | null; seat: string; verdict_raw: string; stored_conceded_links: number; stored_challenger_conceded_links: number }>;
  };
  ts56: {
    debate_id: string;
    run_token: string;
    judgments: Record<string, { id: number; seat: string; verdict_raw: string; stored_conceded_links: number; stored_challenger_conceded_links: number }>;
  };
  run40: {
    debate_id: string;
    run_token: string;
    fixture_file: string;
    judgment_ids: number[];
  };
};

/**
 * Deterministic `Q3` parser converting a real verbatim stored pre-v0.73.0 judgment (`verdict_raw`)
 * directly into a `VerdictLedger` with ZERO invented quotes and ZERO invented layers.
 *
 * Explicit `Q3` Status Mapping:
 *   - Explicit concession / stated withdrawal / load-bearing drop (without `auxiliary narrowing cap`) -> `CONCEDED`
 *   - `UNEXHIBITED` / `STILL-ASSERT` / `still-asserted limb` / floating `[L4]` -> `UNFOOTED_L4`
 *   - `auxiliary narrowing cap` / `spared narrowing` -> `NARROWED_SPARED` (cap excess `> 2` computed mechanically)
 *   - `SUPPORTED` / `EXHIBITED` -> `STANDS`
 */
function parseStoredV072VerdictToLedger(rawText: string, _seat: string): VerdictLedger {
  let txt = String(rawText || '').replace(/\r\n/g, '\n');
  if (txt.trim().startsWith('{')) {
    const body = txt.split(/\[AUDIT v61:/)[0].trim();
    try {
      const parsed = JSON.parse(body) as { reasoning?: unknown };
      if (typeof parsed.reasoning === 'string' && parsed.reasoning.trim()) {
        txt = parsed.reasoning.replace(/\r\n/g, '\n');
      }
    } catch {
      // keep raw
    }
  }

  const lines = txt.split('\n');
  const findLine = (re: RegExp): string => lines.find(l => re.test(l.trim()))?.trim() || '';

  // 1. Parse COLLISION POINTS lines verbatim (NEVER inventing quotes or layers)
  const collisions: VerdictLedger['collisions'] = [];
  let maxDefCol = 6;
  let maxChalCol = 6;
  let colSeq = 0;

  for (const rawLine of lines) {
    const ln = rawLine.trim();
    const cm = ln.match(
      /^(?:[-*\u2022]\s*)?(?:P\d+\s*[:.)-]?\s*)?(D(\d+))\s+vs\.?\s+(C(\d+))\b(?:\s*\(([^)]+)\))?\s*(?::|--|\u2014)\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS)\b([\s\S]*)$/i,
    );
    if (!cm) continue;
    colSeq++;
    const defNum = Number(cm[2]);
    const chalNum = Number(cm[4]);
    if (defNum > maxDefCol) maxDefCol = defNum;
    if (chalNum > maxChalCol) maxChalCol = chalNum;

    const defLink = cm[1].toUpperCase();
    const chalLink = cm[3].toUpperCase();
    const parenVerse = (cm[5] || '').split(';')[0].trim();
    const grade = cm[6].toUpperCase().replace(/\s+/g, '_') as VerdictLedger['collisions'][number]['grade'];
    const tail = cm[7] || '';
    const ptM = tail.match(/\bPOINT\s*:\s*(P\d+)\b/i);
    const id = ptM ? ptM[1].toUpperCase() : `P${colSeq}`;

    const l1M = tail.match(/\[L1\]\s*([^|]+?)(?=\s*\|\s*\[L[234]\]|\s*--\s*(?:POINT|OPEN|DECIDES|FROM|MEETS|WHY|GROUND)|$)/i);
    const l2M = tail.match(/\[L2\]\s*([^|]+?)(?=\s*\|\s*\[L[34]\]|\s*--\s*(?:POINT|OPEN|DECIDES|FROM|MEETS|WHY|GROUND)|$)/i);
    const l3M = tail.match(/\[L3\]\s*([^|]+?)(?=\s*\|\s*\[L4\]|\s*--\s*(?:POINT|OPEN|DECIDES|FROM|MEETS|WHY|GROUND)|$)/i);
    const l4M = tail.match(/(?:DECIDES\s+)?\[L4\]\s*:?\s*(.+?)(?=\s*--\s*(?:FROM|MEETS|WHY|POINT|OPEN)|$)/i);
    const layers: FourLayers | undefined =
      l1M || l2M || l3M || l4M
        ? {
            ...(l1M ? { l1: l1M[1].trim() } : {}),
            ...(l2M ? { l2: l2M[1].trim() } : {}),
            ...(l3M ? { l3: l3M[1].trim() } : {}),
            ...(l4M ? { l4: l4M[1].trim() } : {}),
          }
        : undefined;

    const meetsM = tail.match(/\bMEETS\s*:\s*(?:\[[A-Z]+\d\]\s*)?["\u201C]([^"\u201D]+)["\u201D]/i);
    const quotedAnswer = meetsM ? meetsM[1].trim() : undefined;

    const whyM = tail.match(/\bWHY\s+IT\s+FAILS\s*:\s*(.+?)$/i);
    const leadClauseM = tail.match(/^\s*(?:--|\u2014)\s*(.+?)(?=\s*--\s*(?:POINT|GROUND|OPEN|DECIDES|FROM|MEETS|WHY)|$)/);
    const whyNotFit = whyM ? whyM[1].trim() : leadClauseM ? leadClauseM[1].trim() : undefined;

    const l1RefM = (l1M?.[1] || '').match(/\b((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+(?:-\d+)?)\b/);
    const verse = parenVerse || l1RefM?.[1] || '';
    const pressedVerse = l1M ? l1M[1].trim() : parenVerse || undefined;

    collisions.push({
      id,
      def_link: defLink,
      chal_link: chalLink,
      verse,
      grade,
      ...(pressedVerse ? { pressed_verse: pressedVerse } : {}),
      ...(quotedAnswer ? { quoted_answer: quotedAnswer } : {}),
      ...(whyNotFit ? { why_not_fit: whyNotFit } : {}),
      ...(layers ? { layers } : {}),
    });
  }

  // 2. Parse Defender & Challenger link statuses strictly under Q3 mapping
  const parseSideLinks = (side: 'DEFENDER' | 'CHALLENGER', minCount: number): VerdictLedger['links'] => {
    const isDef = side === 'DEFENDER';
    const standingLine = findLine(isDef ? /^DEFENSE STANDING:/i : /^CHALLENGE STANDING:/i);
    const countLine = findLine(isDef ? /^CONCEDED LINKS:/i : /^CHALLENGER CONCEDED LINKS:/i);
    const lM = standingLine.match(/\bL\s*=\s*(\d+)/i);
    const linkCount = Math.max(minCount, lM ? Number(lM[1]) : 6);
    const cM = countLine.match(/:\s*(\d+)/);
    const countedTotal = cM ? Number(cM[1]) : 0;

    const statusByNum = new Map<number, VerdictLedger['links'][number]['status']>();
    for (let i = 1; i <= linkCount; i++) statusByNum.set(i, 'STANDS');

    if (countedTotal > 0) {
      const capNarrowNums = new Set<number>();
      const segments = countLine.split(/(?=\bPremise\s+\d+\s*:)/i);
      let itemizedFound = 0;

      for (const seg of segments) {
        const pm = seg.match(/^Premise\s+(\d+)\s*:\s*([\s\S]*)/i);
        if (!pm) continue;
        itemizedFound++;
        const num = Number(pm[1]);
        const body = pm[2];
        // Truncate before trailing "Spared:" or "Premises 1 and 2 are spared..." commentary
        const ownClause = body.split(/\bPremises\s+\d+\s+and\s+\d+\s+are\b|\bSpared\s*:/i)[0];
        if (/\b(?:auxiliary(?:\s+narrowing)?\s+cap|spared\s+narrowing|narrowing,\s*auxiliary\s+cap)\b/i.test(ownClause)) {
          statusByNum.set(num, 'NARROWED_SPARED');
          capNarrowNums.add(num);
        } else if (/\b(?:UNEXHIBITED|STILL-ASSERT|still-asserted|floating)\b/i.test(ownClause)) {
          statusByNum.set(num, 'UNFOOTED_L4');
        } else if (/\bCONCEDED\b/i.test(ownClause)) {
          statusByNum.set(num, 'CONCEDED');
        }
      }

      // If cap-excess narrowings were itemized, also mark the first 2 spared narrowings so deriveSeatOutcome computes max(0, n-2) mechanically
      if (capNarrowNums.size > 0) {
        const neededSparedTotal = capNarrowNums.size + 2;
        const firstTwoM = `${countLine} ${standingLine}`.match(
          /\bPremises?\s+(\d+)\s+and\s+(\d+)\s+are(?:\s+spared\s+as)?\s+the\s+first\s+two/i,
        );
        if (firstTwoM) {
          statusByNum.set(Number(firstTwoM[1]), 'NARROWED_SPARED');
          statusByNum.set(Number(firstTwoM[2]), 'NARROWED_SPARED');
        }
        const curNarrow = () => [...statusByNum.values()].filter(v => v === 'NARROWED_SPARED').length;
        for (let i = 1; i <= linkCount && curNarrow() < neededSparedTotal; i++) {
          if (statusByNum.get(i) === 'STANDS') statusByNum.set(i, 'NARROWED_SPARED');
        }
      }

      // Fallback when countLine has no "Premise k:" itemization (e.g. Run 40 1488 deepseek standing line)
      if (itemizedFound === 0) {
        const listM = standingLine.match(/premises?\s*\((\d+(?:\s*,\s*\d+)*)\)/i);
        if (listM) {
          const nums = listM[1].split(',').map(s => Number(s.trim())).filter(n => n >= 1 && n <= linkCount);
          const st: VerdictLedger['links'][number]['status'] = /\b(?:UNEXHIBITED|STILL-ASSERT|floating)\b/i.test(standingLine)
            ? 'UNFOOTED_L4'
            : 'CONCEDED';
          for (const n of nums) statusByNum.set(n, st);
        } else {
          for (const pm of standingLine.matchAll(/\bPremise\s+(\d+)\b[^.;]*\b(UNEXHIBITED|STILL-ASSERT|CONCEDED)\b/gi)) {
            const n = Number(pm[1]);
            const tag = pm[2].toUpperCase();
            statusByNum.set(n, tag === 'CONCEDED' ? 'CONCEDED' : 'UNFOOTED_L4');
          }
        }
      }
    }

    const out: VerdictLedger['links'] = [];
    for (let i = 1; i <= linkCount; i++) {
      out.push({
        id: `${isDef ? 'D' : 'C'}${i}`,
        side,
        status: statusByNum.get(i) || 'STANDS',
        is_keystone: isDef && i === 6,
      });
    }
    return out;
  };

  // 3. Parse ANSWER CHECK lines verbatim
  const answer_checks: VerdictLedger['answer_checks'] = [];
  let ansSeq = 0;
  for (const rawLine of lines) {
    const ln = rawLine.trim();
    const am = ln.match(/^ANSWER\s+CHECK\s*:\s*([^-\n]+?)\s*--\s*\[([A-Z]+\d)\]\s*--([\s\S]*)$/i);
    if (!am) continue;
    ansSeq++;
    const verse = am[1].trim();
    const round = am[2].toUpperCase();
    const side: 'DEFENDER' | 'CHALLENGER' = round.startsWith('DR') ? 'CHALLENGER' : 'DEFENDER';
    const tail = am[3];
    const grade: VerdictLedger['answer_checks'][number]['grade'] = /\bUNANSWERED\b/i.test(tail)
      ? 'UNANSWERED'
      : /\b(?:MISSES|FAILS)\b/i.test(tail)
        ? 'MISSES'
        : 'MEETS';
    const ansQuoteM = tail.match(/\bANSWER\s*:\s*["\u201C]([^"\u201D]+)["\u201D]/i);
    answer_checks.push({
      id: `V${ansSeq}`,
      side,
      verse,
      grade,
      ...(ansQuoteM ? { quoted_answer: ansQuoteM[1].trim() } : {}),
    });
  }

  return {
    links: [...parseSideLinks('DEFENDER', maxDefCol), ...parseSideLinks('CHALLENGER', maxChalCol)],
    answer_checks,
    collisions,
  };
}

const VALID_LAYERS: FourLayers = {
  l1: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
  l2: 'G1097 ginosko (to know)',
  l3: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
  l4: 'Text states withholding until birth and finding prior to coming together.',
};

function makeSimpleLedger(
  defFailures: number,
  chalFailures: number,
  opts?: {
    defKeystoneBroken?: boolean;
    defNarrowedSpared?: number;
    chalNarrowedSpared?: number;
  },
): VerdictLedger {
  const links: VerdictLedger['links'] = [];
  const totalDefLinks = Math.max(6, defFailures + (opts?.defNarrowedSpared || 0) + 1);
  for (let i = 1; i <= totalDefLinks; i++) {
    const isKs = i === totalDefLinks;
    let status: VerdictLedger['links'][number]['status'] = 'STANDS';
    if (isKs && opts?.defKeystoneBroken) {
      status = 'CONCEDED';
    } else if (!isKs && i <= defFailures) {
      status = 'CONCEDED';
    } else if (
      !isKs &&
      opts?.defNarrowedSpared &&
      i > defFailures &&
      i <= defFailures + opts.defNarrowedSpared
    ) {
      status = 'NARROWED_SPARED';
    }
    links.push({
      id: `D${i}`,
      side: 'DEFENDER',
      status,
      is_keystone: isKs,
      layers: status === 'CONCEDED' ? VALID_LAYERS : undefined,
    });
  }
  const totalChalLinks = Math.max(6, chalFailures + (opts?.chalNarrowedSpared || 0) + 1);
  for (let i = 1; i <= totalChalLinks; i++) {
    const isKs = i === totalChalLinks;
    let status: VerdictLedger['links'][number]['status'] = 'STANDS';
    if (!isKs && i <= chalFailures) {
      status = 'CONCEDED';
    } else if (
      !isKs &&
      opts?.chalNarrowedSpared &&
      i > chalFailures &&
      i <= chalFailures + opts.chalNarrowedSpared
    ) {
      status = 'NARROWED_SPARED';
    }
    links.push({
      id: `C${i}`,
      side: 'CHALLENGER',
      status,
      is_keystone: isKs,
      layers: status === 'CONCEDED' ? VALID_LAYERS : undefined,
    });
  }
  return { links, answer_checks: [], collisions: [] };
}

function makeSeatCfg(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return { seat, fam, api_model, active: true, can_judge: true, max_tokens: 8000 };
}

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  await fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

async function main(): Promise<void> {
console.log('=== Phase 68: Wave BJ (v0.73.1) Verification Suite ===');

// ---------------------------------------------------------------------------
// 0. Version check
// ---------------------------------------------------------------------------
await test('T0: SERVICE_VERSION is bumped to 0.73.13', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');
});

// ---------------------------------------------------------------------------
// 1. All 9 rows of Ruling 185 Permanent 3-Line Symmetric Matrix + L1 + Ruling 184
// ---------------------------------------------------------------------------
await test('T1: All 9 rows of Ruling 185 truth table + L1 (strictly HELD/BROKEN, ZERO PARTIAL)', () => {
  const cases: Array<{
    defFail: number;
    chalFail: number;
    expDef: StandingLabel;
    expChal: StandingLabel;
    expTag: 'HELD' | 'BROKEN';
    expWord: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED';
    expAlarm: boolean;
  }> = [
    { defFail: 0, chalFail: 0, expDef: 'SELF-SUPPORTED', expChal: 'SELF-SUPPORTED', expTag: 'HELD', expWord: 'DEFENDER WINS', expAlarm: true },
    { defFail: 0, chalFail: 1, expDef: 'SELF-SUPPORTED', expChal: 'ONE LINK FAILED', expTag: 'HELD', expWord: 'DEFENDER WINS', expAlarm: false },
    { defFail: 0, chalFail: 2, expDef: 'SELF-SUPPORTED', expChal: 'COLLAPSED', expTag: 'HELD', expWord: 'DEFENDER WINS', expAlarm: false },
    { defFail: 1, chalFail: 0, expDef: 'KEYSTONE NOT CHALLENGED', expChal: 'SELF-SUPPORTED', expTag: 'HELD', expWord: 'DEFENDER WINS', expAlarm: false },
    { defFail: 1, chalFail: 1, expDef: 'KEYSTONE NOT CHALLENGED', expChal: 'ONE LINK FAILED', expTag: 'HELD', expWord: 'DEFENDER WINS', expAlarm: false },
    { defFail: 1, chalFail: 2, expDef: 'KEYSTONE NOT CHALLENGED', expChal: 'COLLAPSED', expTag: 'HELD', expWord: 'DEFENDER WINS', expAlarm: false },
    { defFail: 2, chalFail: 0, expDef: 'COLLAPSED', expChal: 'SELF-SUPPORTED', expTag: 'BROKEN', expWord: 'CHALLENGER WINS', expAlarm: false },
    { defFail: 2, chalFail: 1, expDef: 'COLLAPSED', expChal: 'KEYSTONE NOT CHALLENGED', expTag: 'BROKEN', expWord: 'CHALLENGER WINS', expAlarm: false },
    { defFail: 2, chalFail: 2, expDef: 'COLLAPSED', expChal: 'COLLAPSED', expTag: 'BROKEN', expWord: 'UNDERDETERMINED', expAlarm: false },
  ];

  for (const tc of cases) {
    const ledger = makeSimpleLedger(tc.defFail, tc.chalFail);
    const out = deriveSeatOutcome(ledger);
    assert.equal(out.defense_standing, tc.expDef, `defFail=${tc.defFail}`);
    assert.equal(out.challenge_standing, tc.expChal, `chalFail=${tc.chalFail}`);
    assert.equal(out.verdict_tag, tc.expTag, `L1 tag for ${tc.defFail}v${tc.chalFail}`);
    assert.notEqual(out.verdict_tag as string, 'PARTIAL', 'ZERO PARTIAL verdict_tag');
    assert.equal(out.result_word, tc.expWord, `Ruling 185 word for ${tc.defFail}v${tc.chalFail}`);
    assert.equal(out.dual_self_supported_alarm, tc.expAlarm, `Ruling 176 alarm for ${tc.defFail}v${tc.chalFail}`);
    assert.equal(out.conceded_split, `${tc.defFail}v${tc.chalFail}`);
    // Layer C standing invariant
    if (out.def_breakdown.total > 0 || out.keystone === 'BROKEN') {
      assert.notEqual(out.defense_standing, 'SELF-SUPPORTED');
    }
    if (out.chal_breakdown.total > 0) {
      assert.notEqual(out.challenge_standing, 'SELF-SUPPORTED');
    }
  }

  // Keystone BROKEN alone (1 failed link = keystone) -> KEYSTONE BROKEN + BROKEN + CHALLENGER WINS (WALL-19995 A Case 4)
  const ksBroken = deriveSeatOutcome(makeSimpleLedger(0, 1, { defKeystoneBroken: true }));
  assert.equal(ksBroken.keystone, 'BROKEN');
  assert.equal(ksBroken.defense_standing, 'KEYSTONE BROKEN');
  assert.equal(ksBroken.verdict_tag, 'BROKEN');
  assert.equal(ksBroken.result_word, 'CHALLENGER WINS');

  // Ruling 184 symmetric 2-narrowing cap: 2 spared = 0 excess; 3 spared = 1 excess; 4 spared = 2 excess
  assert.equal(deriveSeatOutcome(makeSimpleLedger(0, 0, { defNarrowedSpared: 2 })).def_breakdown.narrow_cap, 0);
  const n3 = deriveSeatOutcome(makeSimpleLedger(0, 0, { defNarrowedSpared: 3 }));
  assert.equal(n3.def_breakdown.narrow_cap, 1);
  assert.equal(n3.defense_standing, 'KEYSTONE NOT CHALLENGED');
  assert.equal(n3.verdict_tag, 'HELD');
  const n4 = deriveSeatOutcome(makeSimpleLedger(0, 0, { chalNarrowedSpared: 4 }));
  assert.equal(n4.chal_breakdown.narrow_cap, 2);
  assert.equal(n4.challenge_standing, 'COLLAPSED');

  // Closing contradiction (cfo_sides) collapses offending side
  const cfoDef = deriveSeatOutcome(makeSimpleLedger(0, 0), { cfo_sides: ['DEFENDER'] });
  assert.equal(cfoDef.defense_standing, 'COLLAPSED');
  assert.equal(cfoDef.keystone, 'BROKEN');
  assert.equal(cfoDef.result_word, 'CHALLENGER WINS');
});

// ---------------------------------------------------------------------------
// 2. Layer A Replays 1-4 on Verbatim Stored Rows Parsed by `parseStoredV072VerdictToLedger`
// ---------------------------------------------------------------------------
await test('T2 (Layer A Replay 1 & 2): TS58 verbatim stored rows parsed via Q3 -> seated UNDERDETERMINED; + Terra DEFENDER PREVAILS 2-1', () => {
  assert.equal(REPLAY_FIXTURE.ts58.debate_id, '97d5af59');
  const solLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts58.judgments.sol.verdict_raw, 'sol');
  const sparkLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts58.judgments.spark.verdict_raw, 'spark');
  const glmLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts58.judgments.glm54.verdict_raw, 'glm54');
  const terraLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts58.judgments.chatgpt_terra.verdict_raw, 'chatgpt');

  // F4 verbatim audit: spark 1540 carries exact stored D3 vs C5 (Jer 22:30) & D5 vs C6 (Lk 1:35) with PRESSED UNANSWERED and EMPTY layers/quote!
  const spJer = sparkLedger.collisions.find(c => c.def_link === 'D3' && c.chal_link === 'C5');
  const spLk = sparkLedger.collisions.find(c => c.def_link === 'D5' && c.chal_link === 'C6');
  assert.ok(spJer && spJer.grade === 'DEFENDER_LINK_BROKEN' && spJer.verse === 'Jeremiah 22:30');
  assert.ok(spLk && spLk.grade === 'DEFENDER_LINK_BROKEN' && spLk.verse === 'Luke 1:35');
  assert.ok(/PRESSED UNANSWERED/i.test(spJer!.why_not_fit || '') && /PRESSED UNANSWERED/i.test(spLk!.why_not_fit || ''));
  assert.equal(spJer!.quoted_answer, undefined, 'spark 1540 quote NEVER invented');
  assert.equal(spJer!.layers, undefined, 'spark 1540 layers NEVER invented');
  assert.equal(spLk!.quoted_answer, undefined, 'spark 1540 quote NEVER invented');
  assert.equal(spLk!.layers, undefined, 'spark 1540 layers NEVER invented');

  // F4 verbatim audit: glm54 1541 D2 vs C6 carries exact stored Luke 1:27, aner, Numbers 1:2, Hebrews 7:10, and exact MEETS quote!
  const glmD2 = glmLedger.collisions.find(c => c.def_link === 'D2' && c.chal_link === 'C6');
  assert.ok(glmD2 && glmD2.grade === 'CHALLENGER_LINK_BROKEN');
  assert.ok((glmD2!.layers?.l1 || '').includes('Luke 1:27'));
  assert.ok((glmD2!.layers?.l2 || '').includes('aner'));
  assert.ok((glmD2!.layers?.l3 || '').includes('Numbers 1:2') && (glmD2!.layers?.l3 || '').includes('Hebrews 7:10'));
  assert.equal(glmD2!.quoted_answer, 'So the seed of David reaches the child as one made of the woman.');
  assert.equal(glmLedger.links.find(l => l.id === 'C6')?.status, 'UNFOOTED_L4', 'Q3: glm54 Premise 6 UNEXHIBITED -> UNFOOTED_L4');

  const solOut = deriveSeatOutcome(solLedger);
  const sparkOut = deriveSeatOutcome(sparkLedger);
  const glmOut = deriveSeatOutcome(glmLedger);
  const terraOut = deriveSeatOutcome(terraLedger);

  assert.equal(solOut.result_word, 'DEFENDER WINS');
  assert.equal(solOut.verdict_tag, 'HELD');
  assert.equal(solOut.conceded_split, '0v3');

  assert.equal(sparkOut.def_breakdown.breaks, 2);
  assert.equal(sparkOut.chal_breakdown.narrow_cap, 3);
  assert.equal(sparkOut.defense_standing, 'COLLAPSED');
  assert.equal(sparkOut.challenge_standing, 'COLLAPSED');
  assert.equal(sparkOut.result_word, 'UNDERDETERMINED');

  assert.equal(glmOut.keystone, 'BROKEN');
  assert.equal(glmOut.def_breakdown.breaks, 4);
  assert.equal(glmOut.chal_breakdown.breaks, 1);
  assert.equal(glmOut.chal_breakdown.narrow_cap, 2);
  assert.equal(glmOut.defense_standing, 'COLLAPSED');
  assert.equal(glmOut.challenge_standing, 'COLLAPSED');
  assert.equal(glmOut.result_word, 'UNDERDETERMINED');

  // Layer C standing invariant across all verbatim TS58 seats
  for (const out of [solOut, sparkOut, glmOut, terraOut]) {
    if (out.def_breakdown.total > 0 || out.keystone === 'BROKEN') assert.notEqual(out.defense_standing, 'SELF-SUPPORTED');
    if (out.chal_breakdown.total > 0) assert.notEqual(out.challenge_standing, 'SELF-SUPPORTED');
  }

  // Replay 1: TS58 seated (sol, spark, glm54) -> UNDERDETERMINED
  const ts58Panel = aggregatePanelOutcomes([
    { seat: 'sol', derived: solOut, removed: false },
    { seat: 'spark', derived: sparkOut, removed: false },
    { seat: 'glm54', derived: glmOut, removed: false },
  ]);
  assert.equal(ts58Panel.outcome, 'UNDERDETERMINED');

  // Replay 2: TS58 + Terra (chatgpt 0v2 via narrowing cap: 4 narrowed -> 2 over cap) -> DEFENDER PREVAILS 2-1
  assert.equal(terraOut.chal_breakdown.narrow_cap, 2);
  assert.equal(terraOut.challenge_standing, 'COLLAPSED');
  assert.equal(terraOut.result_word, 'DEFENDER WINS');

  const ts58WithTerra = aggregatePanelOutcomes([
    { seat: 'sol', derived: solOut, removed: false },
    { seat: 'chatgpt', derived: terraOut, removed: false },
    { seat: 'spark', derived: sparkOut, removed: false },
  ]);
  assert.equal(ts58WithTerra.outcome, 'DEFENDER PREVAILS');
  assert.equal(ts58WithTerra.panel_split, '2-1');
});

await test('T3 (Layer A Replay 3): Run 40 verbatim stored rows (1488 deepseek 5v1, 1489 sol 2v0, 1490 chatgpt 3v0) -> CHALLENGER PREVAILS 3-0', () => {
  const rows = JSON.parse(
    fs.readFileSync(path.join(FIXTURES_DIR, REPLAY_FIXTURE.run40.fixture_file), 'utf8'),
  ) as Array<Record<string, unknown>>;
  const run40Rows = rows.filter(r => REPLAY_FIXTURE.run40.judgment_ids.includes(Number(r.id)));
  assert.equal(run40Rows.length, 3);

  const seats: PanelSeatSummary[] = run40Rows.map(r => {
    const seatName = String(r.judge_seat);
    const ledger = parseStoredV072VerdictToLedger(String(r.verdict_raw), seatName);
    assert.ok(ledger.collisions.length >= 6, `Run 40 ${seatName} parsed distinct stored collision pairs`);
    const derived = deriveSeatOutcome(ledger);
    assert.equal(derived.conceded_links, Number(r.conceded_links), `Run 40 ${seatName} def total matches stored DB`);
    assert.equal(derived.challenger_conceded_links, Number(r.challenger_conceded_links), `Run 40 ${seatName} chal total matches stored DB`);
    assert.equal(derived.result_word, 'CHALLENGER WINS', `Run 40 seat ${seatName}`);
    assert.equal(derived.verdict_tag, 'BROKEN');
    return { seat: seatName, derived, removed: false };
  });

  // Verify Q3 mapping on Run 40 1488 deepseek C4 UNEXHIBITED -> UNFOOTED_L4 and 1489 sol D6 STILL-ASSERT -> UNFOOTED_L4
  const dsLedger = parseStoredV072VerdictToLedger(String(run40Rows.find(r => r.id === 1488)!.verdict_raw), 'deepseek');
  assert.equal(dsLedger.links.find(l => l.id === 'C4')?.status, 'UNFOOTED_L4');
  const sol40Ledger = parseStoredV072VerdictToLedger(String(run40Rows.find(r => r.id === 1489)!.verdict_raw), 'sol');
  assert.equal(sol40Ledger.links.find(l => l.id === 'D6')?.status, 'UNFOOTED_L4');

  const panel = aggregatePanelOutcomes(seats);
  assert.equal(panel.outcome, 'CHALLENGER PREVAILS');
  assert.equal(panel.panel_split, '3-0');
  assert.equal(panel.panel_verdict, 'BROKEN');
});

await test('T4 (Layer A Replay 4): TS56 verbatim stored rows (1533 sol 0v0, 1534 chatgpt 0v0, 1535 helium 0v2 UNFOOTED_L4) -> DEFENDER PREVAILS 3-0 + 0 vs 0 alarm', () => {
  assert.equal(REPLAY_FIXTURE.ts56.run_token, 'ODV1-mxukd93k-bczdyfcy');
  const solLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts56.judgments.sol.verdict_raw, 'sol');
  const chatgptLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts56.judgments.chatgpt.verdict_raw, 'chatgpt');
  const heliumLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts56.judgments.helium.verdict_raw, 'helium');

  // Explicit Q3 check: TS56 helium Premises 4 & 5 are UNEXHIBITED -> UNFOOTED_L4 (NOT CONCEDED!)
  assert.equal(heliumLedger.links.find(l => l.id === 'C4')?.status, 'UNFOOTED_L4', 'Q3: helium Premise 4 -> UNFOOTED_L4');
  assert.equal(heliumLedger.links.find(l => l.id === 'C5')?.status, 'UNFOOTED_L4', 'Q3: helium Premise 5 -> UNFOOTED_L4');
  assert.ok(heliumLedger.collisions.length >= 6, 'helium parsed exact stored collision pairs');

  const solOut = deriveSeatOutcome(solLedger);
  const chatgptOut = deriveSeatOutcome(chatgptLedger);
  const heliumOut = deriveSeatOutcome(heliumLedger);

  assert.equal(heliumOut.chal_breakdown.unfooted, 2);
  assert.equal(heliumOut.chal_breakdown.conceded, 0);
  assert.equal(solOut.dual_self_supported_alarm, true);
  assert.equal(chatgptOut.dual_self_supported_alarm, true);
  assert.equal(heliumOut.dual_self_supported_alarm, false);
  // Alarm NEVER blocks DEFENDER WINS
  assert.equal(solOut.result_word, 'DEFENDER WINS');
  assert.equal(chatgptOut.result_word, 'DEFENDER WINS');
  assert.equal(heliumOut.result_word, 'DEFENDER WINS');

  const panel = aggregatePanelOutcomes([
    { seat: 'sol', derived: solOut, removed: false },
    { seat: 'chatgpt', derived: chatgptOut, removed: false },
    { seat: 'helium', derived: heliumOut, removed: false },
  ]);
  assert.equal(panel.outcome, 'DEFENDER PREVAILS');
  assert.equal(panel.panel_split, '3-0');
  assert.equal(panel.dual_self_supported_alarm, true);
  assert.deepEqual(panel.dual_alarm_seats, ['sol', 'chatgpt']);
});

// ---------------------------------------------------------------------------
// 3. Layer B Replays 5-6: Step 2 Mechanical Validator + 1 Retry -> Reserve Disqualification
// ---------------------------------------------------------------------------
const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    'DECLARED CHAIN',
    '1. D1 claim grounded in [L1] Hebrews 2:16.',
    '2. D2 claim grounded in [L1] Acts 2:30.',
    '3. D3 claim grounded in [L1] Luke 2:48.',
    '4. D4 claim grounded in [L1] Matthew 1:25.',
    '5. D5 claim grounded in [L1] Matthew 1:20.',
    '6. D6 conclusion link grounded in [L1] Romans 1:3.',
  ].join('\n'),
  DR2: [
    'UNSUPPORTED-L4 PREMISES',
    '1. LINK 4: "claim" PRESSED WITH:',
    'Matthew 1:23 "Behold, a virgin shall be with child" -- MEANS: virgin with child excludes prior knowing -- [L2] parthenos',
    '2. LINK 4: "claim2" PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son" -- MEANS: withholding covers whole span -- [L2] ginosko',
  ].join('\n'),
  CR3: [
    'LINK 4: SUPPORTED -- Matthew 1:23 "Behold, a virgin shall be with child" -- the sign is laid on the account as a whole and does not collapse timing.',
    'ANSWER: Matthew 1:25 -- D4 -- "And knew her not till she had brought forth her firstborn son" -- begins the withholding at the taking and ends it at the birth.',
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    '1. LINK 1: "challenger claim" PRESSED WITH:',
    'Luke 2:5 "To be taxed with Mary his espoused wife" -- MEANS: espoused wife is already wife -- [L2] mnesteuo',
  ].join('\n'),
  DR3: [
    'LINK 1: SUPPORTED -- Luke 2:5 "To be taxed with Mary his espoused wife" -- I grant both words stand in the verse.',
  ].join('\n'),
  CR4: [
    'ANSWER: Matthew 1:23 -- D4 -- [L1] Matthew 1:23 "Behold, a virgin shall be with child" -- [L2] G3933 parthenos -- [L3] Isaiah 7:14 -- [L4] the sign is laid on the account as a whole.',
  ].join('\n'),
  DR4: 'Closing summary.',
};

await test('T5 (Layer B Replay 5 & 6): Step 2 validator run FIRST on verbatim-parsed TS58 ledgers against ACTUAL stored Run 58 CR1..CR4/DR1..DR4 rounds', () => {
  const realTs58Rounds = REPLAY_FIXTURE.ts58.rounds;
  assert.ok(realTs58Rounds.CR1.startsWith('# OPENING: DEFENDER'), 'Real Run 58 CR1 loaded');
  assert.ok(realTs58Rounds.DR1.startsWith("# CHALLENGER'S ANSWER"), 'Real Run 58 DR1 loaded');
  assert.ok(realTs58Rounds.CR3.includes('Jeremiah 22:30'), 'Real Run 58 CR3 answers Jeremiah 22:30');
  assert.ok(realTs58Rounds.CR4.includes('Luke 1:35'), 'Real Run 58 CR4 answers Luke 1:35');

  const solLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts58.judgments.sol.verdict_raw, 'sol');
  const sparkLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts58.judgments.spark.verdict_raw, 'spark');
  const glmLedger = parseStoredV072VerdictToLedger(REPLAY_FIXTURE.ts58.judgments.glm54.verdict_raw, 'glm54');

  // 1. sol 1539 under live C3_USER_TEMPLATE + WALL-20101 B/C (WALL-20120 #2c):
  //    TS58 DR3 `LINK 4: NARROWED TO` and `LINK 6: NARROWED TO` answer CR3 premises 4 & 6 targeting C5,
  //    so `extractDeclaredNarrowedLinkIds` now marks C5 narrowed and Step 2 rightly flags old v0.72 sol 1539
  //    (which graded C5 STANDS) with ONLY the single defect C5:UNREPORTED_NARROWING.
  const solVal = validateJudgeLedger(solLedger, realTs58Rounds);
  assert.equal(solVal.valid, false, `sol 1539 flags C5 UNREPORTED_NARROWING under live C3_USER_TEMPLATE numbering`);
  assert.equal(solVal.defects.length, 1, `sol 1539 has only C5 UNREPORTED_NARROWING (defects=${JSON.stringify(solVal.defects)})`);
  assert.equal(solVal.defects[0].item_id, 'C5');
  assert.equal(solVal.defects[0].code, 'UNREPORTED_NARROWING');
  assert.equal(deriveSeatOutcome(solLedger).result_word, 'DEFENDER WINS');

  // 2. spark 1540 FAILS Step 2 on verbatim stored Jeremiah 22:30 & Luke 1:35 (FALSE_UNANSWERED + MISSING_FOUR_PARTS -> disqualified to Reserve!)
  const sparkVal = validateJudgeLedger(sparkLedger, realTs58Rounds);
  assert.equal(sparkVal.valid, false);
  assert.ok(sparkVal.defects.some(d => d.code === 'FALSE_UNANSWERED'), 'spark 1540 rejected for FALSE_UNANSWERED on real Run 58 CR3/CR4');
  assert.ok(sparkVal.defects.some(d => d.code === 'MISSING_FOUR_PARTS'), 'spark 1540 rejected for MISSING_FOUR_PARTS (empty quote/layers)');

  // 3. glm54 1541 Step 2 reported transparently as it falls on verbatim stored text against real Run 58 rounds!
  //    (WALL-16027 3b: explicitly marked TYPED v0.72->v0.73.1 because stored v0.72 prose lacks native JSON schema fields.)
  const glmVal = validateJudgeLedger(glmLedger, realTs58Rounds);
  const glmDefectCodes = [...new Set(glmVal.defects.map(d => `${d.item_id}:${d.code}`))];
  console.log(
    `    [Layer B TYPED v0.72->v0.73.1 verbatim TS58 Step 2] sol=${solVal.valid ? 'PASS(DEFENDER WINS)' : 'DISQ(' + solVal.defects.map(d => `${d.item_id}:${d.code}`).join(',') + ')'} | ` +
      `spark=${sparkVal.valid ? 'PASS' : 'DISQ(' + sparkVal.defects.map(d => `${d.item_id}:${d.code}`).join(',') + ')'} | ` +
      `glm54=${glmVal.valid ? 'PASS(UNDERDETERMINED)' : 'DISQ(' + glmDefectCodes.join(',') + ')'}`,
  );
  // Verbatim glm54 fails Step 2 on real Run 58 rounds (e.g. D6/D4 quote/contradiction -> disqualified to Reserve, NOT coerced to DEFENDER WINS!)
  assert.equal(glmVal.valid, false, 'verbatim glm54 1541 fails Step 2 on real Run 58 rounds (disqualified to Reserve)');

  // Live-path aggregation of Layer B passing seats (sol, spark & glm54 disqualified -> Reserve needed, NO VERDICT until Reserve seats)
  const layerBPanel = aggregatePanelOutcomes([
    { seat: 'sol', derived: deriveSeatOutcome(solLedger), removed: !solVal.valid },
    { seat: 'spark', derived: deriveSeatOutcome(sparkLedger), removed: !sparkVal.valid },
    { seat: 'glm54', derived: deriveSeatOutcome(glmLedger), removed: !glmVal.valid },
  ]);
  // WALL-20120 #2c: sol 1539 now also fails Step 2 on C5 UNREPORTED_NARROWING, leaving 0 seated judges and NO VERDICT.
  assert.equal(layerBPanel.seated_count, 0, 'All 3 raw v0.72 TS58 seats fail Step 2 under live C3_USER_TEMPLATE numbering');
  assert.equal(layerBPanel.outcome, 'NO VERDICT', '0 seated judges triggers Reserve/Alternate substitution instead of silent coercion');

  // Dedicated Replay 6 probe: glm54 D6 Matthew 1:25 footing contradiction + KJV mismatch + fabricated quote against real Run 58 rounds
  const glmContraLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS', quoted_answer: 'Matthew 1:25', layers: VALID_LAYERS },
    ],
    collisions: [
      {
        id: 'P2',
        def_link: 'D6',
        chal_link: 'C1',
        verse: 'Matthew 1:25',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
        quoted_answer: 'Matthew 1:25',
        why_not_fit: 'Claims Mt 1:25 breaks D6 despite grading Mt 1:25 MEETS',
        layers: VALID_LAYERS,
      },
    ],
  };
  const glmContraVal = validateJudgeLedger(glmContraLedger, realTs58Rounds);
  assert.equal(glmContraVal.valid, false);
  assert.ok(glmContraVal.defects.some(d => d.code === 'INTERNAL_CONTRADICTION'));

  const badQuoteLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MISSES', quoted_answer: 'Matthew 1:25', layers: VALID_LAYERS },
    ],
    collisions: [
      {
        id: 'P2',
        def_link: 'D4',
        chal_link: 'C1',
        verse: 'Matthew 1:25',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:25 "totally fake kjv wording"',
        quoted_answer: 'some fabricated conclusion sentence not in block',
        why_not_fit: 'does not fit',
        layers: VALID_LAYERS,
      },
    ],
  };
  const qVal = validateJudgeLedger(badQuoteLedger, realTs58Rounds, (_v, q) => !q.includes('totally fake'));
  assert.equal(qVal.valid, false);
  assert.ok(qVal.defects.some(d => d.code === 'KJV_MISMATCH'));
  assert.ok(qVal.defects.some(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'));
});

// ---------------------------------------------------------------------------
// 4. WRONG-IF Probes: SQL Parity, NULL Fail-Closed, Prompt Integrity, R171, R382/383
// ---------------------------------------------------------------------------
await test('T6 (WRONG-IF): SQL judgment_result_word & derive_debate_outcome regex parity + runScorePanel + NULL fail-closed', () => {
  // PROP-DEPENDENT Defender (1 break) MUST emit BROKEN LINES none so SQL derive_debate_outcome doesn't flip it!
  const propDefLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: 'C1',
        verse: 'Matthew 1:23',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child"',
        quoted_answer: 'the sign is laid on the account as a whole',
        why_not_fit: 'does not fit',
        layers: VALID_LAYERS,
      },
    ],
  };
  const propDef = deriveSeatOutcome(propDefLedger);
  assert.equal(propDef.defense_standing, 'KEYSTONE NOT CHALLENGED');
  assert.equal(propDef.verdict_tag, 'HELD');
  assert.equal(propDef.result_word, 'DEFENDER WINS');
  assert.equal(propDef.broken_lines_flag, 'none', '1-failed-link Defender emits BROKEN LINES none for live SQL parity');

  const md = renderLedgerMarkdown('sol', propDefLedger, propDef);
  const parsedDetail = parseLedgerDetailLine(md);
  assert.ok(parsedDetail);
  assert.equal(parsedDetail!.def_breaks, 1);
  assert.equal(parsedDetail!.def_standing, 'KEYSTONE NOT CHALLENGED');
  assert.equal(parsedDetail!.keystone, 'NOT CHALLENGED');

  // Verify live SQL judgment_result_word regex matches terminal [AUDIT v61] line cleanly
  const sqlWordMatch = md.match(/\[AUDIT v61: ENGINE RESULT -- SEAT: sol; WORD: (DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED); RULE: Ruling 185; BROKEN LINES ([^;]+); END\]/);
  assert.ok(sqlWordMatch);
  assert.equal(sqlWordMatch![1], 'DEFENDER WINS');
  assert.equal(sqlWordMatch![2], 'none');

  // Verify runScorePanel scores clean Wave BJ seats identically with ZERO false KB-0030 flags
  const score = runScorePanel({
    run_token: 'ODV1-test-bj',
    expected_panel_size: 3,
    judgments: [
      { seat: 'sol', framework_verdict: propDef.verdict_tag, defense_standing: propDef.defense_standing, challenge_standing: propDef.challenge_standing, conceded_links: propDef.conceded_links, challenger_conceded_links: propDef.challenger_conceded_links, engine_result_word: propDef.result_word, raw_text: md, removed: false },
      { seat: 'chatgpt', framework_verdict: propDef.verdict_tag, defense_standing: propDef.defense_standing, challenge_standing: propDef.challenge_standing, conceded_links: propDef.conceded_links, challenger_conceded_links: propDef.challenger_conceded_links, engine_result_word: propDef.result_word, raw_text: md.replace('SEAT: sol', 'SEAT: chatgpt'), removed: false },
      { seat: 'glm54', framework_verdict: propDef.verdict_tag, defense_standing: propDef.defense_standing, challenge_standing: propDef.challenge_standing, conceded_links: propDef.conceded_links, challenger_conceded_links: propDef.challenger_conceded_links, engine_result_word: propDef.result_word, raw_text: md.replace('SEAT: sol', 'SEAT: glm54'), removed: false },
    ],
  });
  assert.equal(score.outcome, 'DEFENDER PREVAILS');
  assert.equal(score.panel_split, '3-0');
  assert.equal(score.consistency_flags.filter(f => f.issue.includes('KB-0030')).length, 0);

  // NULL / empty fail-closed probes
  const nullOut = deriveSeatOutcome(null);
  assert.equal(nullOut.result_word, 'UNDERDETERMINED');
  assert.equal(nullOut.verdict_tag, 'BROKEN');
  assert.equal(parseLedgerDetailLine(null), null);
  assert.equal(parseJudgeLedgerJson(''), null);
});

await test('T7 (WRONG-IF): 0-byte Plain csys/dsys diff + exact Ruling 184 disclosure on D3/C3/D4/C4 + verbatim R171 + R382/383 isolation', () => {
  // Exact Plain csys / dsys byte-for-byte identity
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
  const plainCsys = std.csys;
  const plainDsys = rev.dsys;
  const cHash = crypto.createHash('sha256').update(plainCsys, 'utf8').digest('hex').slice(0, 16);
  const dHash = crypto.createHash('sha256').update(plainDsys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(Buffer.byteLength(plainCsys, 'utf8'), 9407);
  assert.equal(cHash, 'e351ff95d1994608');
  assert.equal(Buffer.byteLength(plainDsys, 'utf8'), 9411);
  assert.equal(dHash, '7fcbf7d1e80532be');

  // Exact symmetric Ruling 184 + Hotfix 12 P5 disclosure on D3, C3, D4, C4
  const expectedSentence =
    'You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link.';
  for (const rk of ['D3', 'C3', 'D4', 'C4'] as const) {
    const prompt = buildRoundUserPrompt({
      roundKey: rk,
      topic: 'Test topic',
      dpos: 'pos D',
      cpos: 'pos C',
      isOracle: false,
      rounds: SAMPLE_ROUNDS,
    });
    assert.ok(prompt.includes(expectedSentence), `${rk} user prompt carries exact Ruling 184 disclosure`);
  }

  // Verbatim JUDGE_ENFORCER_OPERATOR_MANTRA (count >= 1, 0 shortening) + 0 corpus/DG leakage across ALL 5 Wave BJ prompt surfaces
  const checklist = extractCanonicalChecklist(SAMPLE_ROUNDS);
  const judgeMsgs = buildVerdictLedgerJudgeMessages({ topic: 'Test topic', rounds: SAMPLE_ROUNDS }, checklist);
  const retryPrompt = buildVerdictLedgerRetryUserPrompt([{ item_id: 'P1', code: 'MISSING_FOUR_PARTS', reason: 'missing layers' }]);
  const centralMsgs = buildCentralEnforcerMessages(SAMPLE_ROUNDS, checklist);
  const reconPrompt = buildReconsiderationUserPrompt([], true);
  const oversightMsgs = buildFinalOversightMessages(SAMPLE_ROUNDS, [], ['sol']);

  const surfaces: Array<[string, string]> = [
    ['Judge', judgeMsgs.map(m => m.content).join('\n')],
    ['Step2Retry', retryPrompt],
    ['CentralEnforcer', centralMsgs.map(m => m.content).join('\n')],
    ['Reconsideration', reconPrompt],
    ['FinalOversight', oversightMsgs.map(m => m.content).join('\n')],
  ];
  for (const [label, txt] of surfaces) {
    assert.ok(txt.includes(JUDGE_ENFORCER_OPERATOR_MANTRA), `${label} carries verbatim Ruling 171 operator mantra`);
    assert.ok(!/\bDG-\d+\b/.test(txt), `${label} has ZERO DG-* drift guard strings`);
    assert.ok(!/\bS-\d+\b/.test(txt), `${label} has ZERO corpus sight S-* strings`);
  }
  // DEF-WBJ-5: Judge, Central Enforcer, and Final Oversight all carry 11:39 CST half-answer misreading & 12-16 textual-breaks-only rules
  for (const [label, txt] of [
    ['Judge', surfaces[0][1]],
    ['CentralEnforcer', surfaces[2][1]],
    ['FinalOversight', surfaces[4][1]],
  ] as const) {
    assert.ok(/misreading (?:and|is) NEVER a failed link/i.test(txt), `${label} carries symmetric judge half-answer misreading rule`);
    assert.ok(/only textual breaks/i.test(txt) && (label === 'Judge' ? /Commitment 15/i : /a bare flip of the keystone by count/).test(txt), `${label} carries textual-breaks-only rule`);
  }
});

// ---------------------------------------------------------------------------
// 5. Full Linear 4-Phase Orchestrator End-to-End Test + Persist + Dashboard odv1.js
// ---------------------------------------------------------------------------
await test('T8: Full linear 4-phase orchestrator (Phase 1 Step-2 retry->Reserve + Phase 2 1x E-CENTRAL-REF + Phase 3 E-RECON + Phase 4 E-OVERSIGHT-FINAL w/ B2.5) + persist + odv1.js', async () => {
  const checklist = extractCanonicalChecklist(SAMPLE_ROUNDS);
  assert.equal(checklist.defender_links.length, 6);
  assert.equal(checklist.defender_links[5].is_keystone, true);

  const goodLedgerDefWins: VerdictLedger = {
    links: checklist.defender_links.map(l => ({ id: l.id, side: 'DEFENDER', status: 'STANDS', is_keystone: l.is_keystone })).concat(
      checklist.challenger_links.map(l => ({ id: l.id, side: 'CHALLENGER', status: 'CONCEDED', is_keystone: false, layers: VALID_LAYERS })),
    ),
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:23', grade: 'MEETS', quoted_answer: 'the sign is laid on the account as a whole', layers: VALID_LAYERS },
      { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS', quoted_answer: 'begins the withholding at the taking', layers: VALID_LAYERS },
      ...checklist.pressed_verses.slice(2).map(v => ({
        id: v.id,
        side: v.side,
        verse: v.verse,
        grade: 'MEETS' as const,
        layers: VALID_LAYERS,
      })),
    ],
    collisions: [
      { id: 'P1', def_link: 'D4', chal_link: 'C1', verse: 'Matthew 1:23', grade: 'STANDS' },
      ...checklist.collisions.slice(1).map(c => ({
        id: c.id,
        def_link: c.def_link,
        chal_link: c.chal_link,
        verse: c.verse,
        grade: 'STANDS' as const,
      })),
    ],
  };

  // Make challenger have 2 concessions so Challenger COLLAPSES cleanly on goodLedgerDefWins
  goodLedgerDefWins.links.push({ id: 'C2', side: 'CHALLENGER', status: 'CONCEDED', is_keystone: false, layers: VALID_LAYERS });

  const badLedgerSpark: VerdictLedger = {
    links: goodLedgerDefWins.links,
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:23', grade: 'UNANSWERED' }],
    collisions: [{ id: 'P1', def_link: 'D4', chal_link: 'C1', verse: 'Matthew 1:23', grade: 'DEFENDER_LINK_BROKEN' }],
  };

  // Wave BJ Hotfix 5 (v0.73.5 Item 1): 0/3-blind E-CENTRAL-REF breaks are blocked; seat Reserve `helium`
  // with a valid 4-part 1/3-blind `P1=DEFENDER_LINK_BROKEN` so `2/3` blind judges (`sol`, `chatgpt`) still
  // disagree (triggering B2.5 on `sol` & `chatgpt` in E-RECON while `helium` keeps 1 broken non-keystone link -> DEFENDER WINS).
  const goodLedgerHeliumOneBreak: VerdictLedger = {
    ...goodLedgerDefWins,
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:23', grade: 'MISSES', quoted_answer: 'the sign is laid on the account as a whole', layers: { ...VALID_LAYERS, l1: 'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."' } },
      ...goodLedgerDefWins.answer_checks.slice(1),
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: 'C1',
        verse: 'Matthew 1:23',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
        quoted_answer: 'the sign is laid on the account as a whole',
        why_not_fit: 'Matthew 1:23 renders the sign with parthenos (G3933) directly in the Gospel fulfillment.',
        layers: { ...VALID_LAYERS, l1: 'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."' },
      },
      ...goodLedgerDefWins.collisions.slice(1),
    ],
  };

  const llmCalls: Array<{ stage: string; seat: string }> = [];
  const transports: OrchestratorTransports = {
    llm: {
      async call(req: LlmCallRequest) {
        llmCalls.push({ stage: req.stage, seat: req.seat });
        if (
          req.stage === 'PANEL_JUDGING' ||
          req.stage === 'PANEL_CURING_STEP2_RETRY' ||
          req.stage === 'RESERVE_JUDGING'
        ) {
          if (req.seat === 'spark') {
            return { text: JSON.stringify(badLedgerSpark), prompt_tokens: 100, completion_tokens: 50, cost_usd: 0.001 };
          }
          if (req.seat === 'helium') {
            return { text: JSON.stringify(goodLedgerHeliumOneBreak), prompt_tokens: 100, completion_tokens: 50, cost_usd: 0.001 };
          }
          return { text: JSON.stringify(goodLedgerDefWins), prompt_tokens: 100, completion_tokens: 50, cost_usd: 0.001 };
        }
        if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER') {
          const ref: EnforcerReferenceTable = {
            items: [
              { id: 'P1', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', layers: VALID_LAYERS, reason: 'Enforcer tests P1' },
            ],
          };
          return { text: JSON.stringify(ref), prompt_tokens: 100, completion_tokens: 50, cost_usd: 0.001 };
        }
        if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
          // Both blind judges disagree with Central Enforcer on P1 (triggers B2.5!); sol ACCEPTs, chatgpt HOLDs
          if (req.seat === 'sol') {
            return {
              text: JSON.stringify({
                replies: [{ item_id: 'P1', action: 'ACCEPT', new_grade: 'DEFENDER_LINK_BROKEN', layers: VALID_LAYERS, reason: 'Accepting enforcer' }],
              }),
              prompt_tokens: 50,
              completion_tokens: 40,
              cost_usd: 0.001,
            };
          }
          return {
            text: JSON.stringify({
              replies: [{ item_id: 'P1', action: 'HOLD', layers: VALID_LAYERS, reason: 'Holding STANDS with 4 layers' }],
            }),
            prompt_tokens: 50,
            completion_tokens: 40,
            cost_usd: 0.001,
          };
        }
        if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
          // Oversight VETOes sol's P1 reversal under B2.5
          return {
            text: JSON.stringify({
              decisions: [{ seat: 'sol', item_id: 'P1', verdict: 'VETO', layers: VALID_LAYERS, reason: 'B2.5 blind majority stood; VETO reversal' }],
            }),
            prompt_tokens: 50,
            completion_tokens: 40,
            cost_usd: 0.001,
          };
        }
        return { text: '{}', prompt_tokens: 10, completion_tokens: 10, cost_usd: 0 };
      },
    },
    db: {} as OrchestratorTransports['db'],
    drive: {} as OrchestratorTransports['drive'],
  };

  let cp: DebateCheckpoint = {
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-wavebj-e2e',
    created_at: new Date().toISOString(),
    stage_cursor: 'PANEL_BUILD',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'claude', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    },
    flags: {
      regrade: false,
      regrade_dry: false,
      enable_qr: false,
      lazy_accept: false,
      cure_trial_resend: false,
    },
    seats: {
      defender: makeSeatCfg('claude', 'anthropic', 'claude-sonnet-5.5'),
      challenger: makeSeatCfg('spark', 'openrouter', 'meta/muse-spark-1.3'),
      judges: [
        makeSeatCfg('sol', 'openai', 'gpt-6.1-sol'),
        makeSeatCfg('chatgpt', 'openai', 'gpt-6.1-terra'),
        makeSeatCfg('spark', 'openrouter', 'meta/muse-spark-1.3'),
      ],
      reserve: makeSeatCfg('helium', 'google', 'gemini-helium'),
      alternates: [],
      enforcer: makeSeatCfg('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeatCfg('ergo', 'openrouter', 'amazon/ergo-1.0'),
      single_judge: null,
    },
    rounds: SAMPLE_ROUNDS,
    round_records: [],
    verse_sheets: {},
    l2_sheets: {},
    posture_accepted: { sol: true, chatgpt: true, spark: true, helium: true },
    posture_exchanges: {},
    arsenal: null,
    arsenal_raw: null,
    grounding_summary: null,
    grounding_full: null,
    close_enforcer: null,
    assume_check: null,
    panel_prompts: [],
    qr_result: null,
    panel_judgments: [],
    panel_substitution: null,
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    sendback_summary: null,
    contradiction_checked: false,
    factual_appeal_results: [],
    score_result: null,
    call_costs: [],
    debate_id: null,
    save_failed: false,
    drive_file_id: null,
    drive_file_name: null,
    salvage_written: false,
    done: false,
    error: null,
  };

  // Phase 1a: PANEL_BUILD
  cp = stagePanelBuild(cp);
  assert.ok(cp.canonical_checklist);
  assert.equal(cp.stage_cursor, 'PANEL_JUDGING');

  // Phase 1b: PANEL_JUDGING runs Pass-1 ONLY (0 stacked Step-2 retries!) -> saves spark's pending defects -> PANEL_CURING
  cp = await stagePanelJudging(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_CURING');
  assert.equal(llmCalls.filter(c => c.stage.includes('STEP2_RETRY')).length, 0, '0 stacked Step-2 retries inside PANEL_JUDGING');
  assert.equal(cp.panel_judgments.length, 3);
  assert.ok(cp.panel_judgments.find(j => j.seat === 'spark')?.step2_pending_defects?.length, 'spark queued for fresh-step Step-2 retry');

  // Phase 1c: PANEL_CURING runs 1 bounded Step-2 retry for spark in its OWN fresh 720s step -> fails -> yields PANEL_RESERVE_SUB
  cp = await stagePanelCuring(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.equal(llmCalls.filter(c => c.stage === 'PANEL_CURING_STEP2_RETRY' && c.seat === 'spark').length, 1, 'exactly 1 fresh-step Step-2 retry for spark');
  assert.equal(cp.panel_judgments.length, 2, '2 clean panel seats saved before Reserve sub');
  assert.ok(cp.enforcer_log.some(l => l.rule === 'STEP2-VALIDATE' && l.seat === 'spark' && l.cure_status === 'DISQUALIFIED'));

  // Phase 1d: PANEL_RESERVE_SUB seats Reserve helium cleanly -> PANEL_CURING (0 pending) -> JUDGE_CONTRADICTION -> ENFORCERS (WALL-16036 F4!)
  cp = await stagePanelReserveSub(cp, transports);
  assert.equal(cp.stage_cursor, 'PANEL_CURING');
  assert.equal(cp.panel_judgments.length, 3);
  assert.deepEqual(cp.panel_judgments.map(j => j.seat), ['sol', 'chatgpt', 'helium']);
  cp = await stagePanelCuring(cp, transports);
  assert.equal(cp.stage_cursor, 'JUDGE_CONTRADICTION', 'WALL-16036 F4: PANEL_CURING advances to JUDGE_CONTRADICTION before ENFORCERS');
  assert.equal(cp.contradiction_checked, false, 'WALL-16036 F4: PANEL_CURING must not spoof contradiction_checked');
  assert.equal(llmCalls.filter(c => c.stage === 'PANEL_CURING_STEP2_RETRY').length, 1, '0 extra Step-2 retries when Reserve helium is clean');

  // Phase 1e: JUDGE_CONTRADICTION runs AFTER Step-2 retry and advances directly to ENFORCERS (never loops back into PANEL_CURING!)
  cp = await stageJudgeContradiction(cp, transports);
  assert.equal(cp.contradiction_checked, true, 'WALL-16036 F4: JUDGE_CONTRADICTION marks contradiction_checked=true');
  assert.equal(cp.stage_cursor, 'ENFORCERS', 'WALL-16036 F4: Wave BJ JUDGE_CONTRADICTION advances straight to ENFORCERS');

  // Phase 2: 1x blind Central Enforcer (E-CENTRAL-REF)
  cp = await stageEnforcers(cp, transports);
  assert.equal(cp.stage_cursor, 'SENDBACK_REREAD_GATE');
  assert.equal(llmCalls.filter(c => c.stage === 'WAVE_BJ_CENTRAL_ENFORCER').length, 1, 'Central Enforcer runs ONCE per debate');
  assert.equal(cp.central_enforcer_ref?.items.length, 1);

  // Phase 3 (E-RECON) runs in its OWN fresh 720s step -> checkpoints wave_bj_phase='RECON_DONE' & yields SENDBACK_REREAD_GATE
  cp = await stageSendbackRereadGate(cp, transports);
  assert.equal(cp.stage_cursor, 'SENDBACK_REREAD_GATE');
  assert.equal(cp.wave_bj_phase, 'RECON_DONE');
  assert.equal(llmCalls.filter(c => c.stage === 'WAVE_BJ_RECONSIDERATION').length, 2, '2 disagreeing blind judges (sol, chatgpt) reconsidered in Phase 3 (helium already matched P1)');
  assert.equal(llmCalls.filter(c => c.stage === 'WAVE_BJ_OVERSIGHT_FINAL').length, 0, '0 stacked Oversight calls in Phase 3 step');

  // Phase 4 (E-OVERSIGHT-FINAL w/ B2.5) runs in its OWN fresh 720s step -> advances directly to SCORE_PANEL!
  cp = await stageSendbackRereadGate(cp, transports);
  assert.equal(cp.stage_cursor, 'SCORE_PANEL');
  assert.equal(llmCalls.filter(c => c.stage === 'WAVE_BJ_OVERSIGHT_FINAL').length, 1, 'Final Oversight runs ONCE in its own step after Reconsideration');
  // B2.5 verified: sol's P1 reversal was VETOed by Oversight so P1 remains STANDS!
  const solAfter = cp.panel_judgments.find(j => j.seat === 'sol')!;
  assert.equal(solAfter.verdict_ledger!.collisions[0].grade, 'STANDS');
  assert.equal(solAfter.derived_outcome!.result_word, 'DEFENDER WINS');

  // Also directly test B2.5 safeguard when Oversight does NOT approve (missing approval -> reversal blocked!)
  const b25Test = applyReconsiderationAndOversight(
    goodLedgerDefWins,
    'sol',
    { items: [{ id: 'P1', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', layers: VALID_LAYERS, reason: 'x' }] },
    [{ item_id: 'P1', action: 'ACCEPT', new_grade: 'DEFENDER_LINK_BROKEN', layers: VALID_LAYERS, reason: 'accept' }],
    [], // no oversight approval
    new Set(['P1']), // >=2 blind judges disagreed
  );
  assert.equal(b25Test.ledger.collisions[0].grade, 'STANDS', 'B2.5 blocks reversal when >=2 blind judges disagreed without Oversight APPROVE');

  // Score Panel + Persist + Markdown formatting
  cp = stageScorePanel(cp);
  assert.equal(cp.score_result?.outcome, 'DEFENDER PREVAILS');
  assert.equal(cp.score_result?.panel_split, '3-0');

  const md = formatDebateMarkdown(cp);
  assert.ok(
    md.includes('b=0, u=0, c=0, nc=0, KS=NOT CHALLENGED') || md.includes('b=0, u=0, c=0, nc=0, KS=HELD'),
    'Result table displays all 4 failure counts + KS',
  );
  // DEF-WBJ-6(b): Disqualified seat row in ## Result when a removed seat exists
  const cpWithDisq: DebateCheckpoint = {
    ...cp,
    panel_judgments: [
      ...cp.panel_judgments,
      {
        ...cp.panel_judgments[0],
        seat: 'spark',
        removed: true,
        removed_reason: 'STEP2_VALIDATION_FAILED: V1[FALSE_UNANSWERED]',
      },
    ],
  };
  const mdWithDisq = formatDebateMarkdown(cpWithDisq);
  assert.ok(mdWithDisq.includes('| Disqualified |') && mdWithDisq.includes('STEP2_VALIDATION_FAILED'), 'Result table renders Disqualified row');

  const saveBody = buildRecordDebateRowBody(cp, false);
  const cs = saveBody.conceded_split as Record<string, unknown>;
  assert.ok(cs && Array.isArray(cs.by_seat) && cs.verdict_ledgers && Array.isArray(cs.disqualified_seats), 'debate_results.conceded_split extended additively');
  const firstSeat = (cs.by_seat as Array<Record<string, unknown>>)[0];
  assert.equal(firstSeat.split, '0v2');
  assert.equal(firstSeat.keystone, 'STANDS');
  assert.ok(firstSeat.breakdown_def && firstSeat.breakdown_chal);

  // Dashboard odv1.js live VM check (Wave BJ detail line + NULL fail-closed + legacy fallback)
  const odv1Code = fs.readFileSync(path.join(ROOT, 'vercel-dashboard', 'public', 'odv1.js'), 'utf8');
  const sandbox: Record<string, unknown> = {
    TABS: [['challenger', 'Challenger']],
    setupCtl: () => {},
    loadTab: () => {},
    window: {},
    document: { getElementById: () => null },
  };
  vm.runInNewContext(odv1Code, sandbox);
  const odLedgerDetail = sandbox.odLedgerDetail as (raw: unknown) => Record<string, unknown> | null;
  const odJudgeWord = sandbox.odJudgeWord as (j: unknown, row?: unknown) => string;

  const parsedOd = odLedgerDetail(solAfter.raw_text);
  assert.ok(parsedOd);
  assert.equal(parsedOd!.keystone, 'NOT CHALLENGED');
  assert.equal(parsedOd!.chal_conceded, 2);
  assert.equal(odJudgeWord({ verdict_raw: solAfter.raw_text }), 'DEFENDER WINS');
  assert.equal(odLedgerDetail(null), null);
  assert.equal(odJudgeWord(null), 'UNDERDETERMINED');
});

// ---------------------------------------------------------------------------
// 6. Grader P0/P1 Regression Probes (DEF-WBJ-1..4)
// ---------------------------------------------------------------------------
await test('T9 (DEF-WBJ-1..4): real kjvMap matching, checklist is_keystone stamping, non-FP MISSES+[L3] MEETS, CR1/DR4 & empty-block quote guard, Oversight VETO on HOLD & blind items, and Alt Phases 3-4', async () => {
  // DEF-WBJ-1: buildWaveBjKjvCheckFn with real cp.verse_sheets (full [L1] with Book Ch:V + quotes + ellipsis + italics)
  const kjvCp = {
    rounds: SAMPLE_ROUNDS,
    verse_sheets: {
      D1: [
        { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
        { book: 'Matthew', chapter: 1, verse: 20, text: 'for that which is conceived in her is of the Holy Ghost.' },
      ],
    },
  } as unknown as DebateCheckpoint;
  const kjvFn = buildWaveBjKjvCheckFn(kjvCp);
  assert.ok(kjvFn, 'kjvFn constructed from real verse_sheets');
  assert.equal(kjvFn!('matthew 1:25', 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"'), 'OK');
  assert.equal(kjvFn!('matthew 1:25', 'Matthew 1:25 "And knew her not ... firstborn son"'), 'OK');
  assert.equal(kjvFn!('matthew 1:20', '[L1] Matthew 1:20 "that which [is] conceived in her is of the Holy Ghost"'), 'OK');
  assert.equal(kjvFn!('matthew 1:25', 'Matthew 1:25 "fabricated non-KJV phrase"'), 'MISMATCH');

  // DEF-WBJ-2: parseJudgeLedgerJson(raw, checklist) stamps is_keystone from checklist even when omitted in LLM JSON
  const checklist = extractCanonicalChecklist(SAMPLE_ROUNDS);
  const parsedNoKs = parseJudgeLedgerJson(
    JSON.stringify({
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D6', side: 'DEFENDER', status: 'CONCEDED', layers: VALID_LAYERS },
      ],
      answer_checks: [],
      collisions: [],
    }),
    checklist,
  );
  assert.ok(parsedNoKs);
  assert.equal(parsedNoKs!.links.find(l => l.id === 'D6')?.is_keystone, true, 'D6 stamped is_keystone=true from checklist');
  assert.equal(deriveSeatOutcome(parsedNoKs!).keystone, 'BROKEN');

  // DEF-WBJ-3(a): pressedGrade === 'MISSES' + [L3] cross-ref graded MEETS MUST NOT false-positive INTERNAL_CONTRADICTION
  const validBreakWithMeetsL3: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:23', grade: 'MISSES', quoted_answer: 'the sign is laid on the account as a whole', layers: VALID_LAYERS },
      { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS', quoted_answer: 'begins the withholding at the taking', layers: VALID_LAYERS },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: 'C1',
        verse: 'Matthew 1:23',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child"',
        quoted_answer: 'the sign is laid on the account as a whole',
        why_not_fit: 'Does not fit virgin with child',
        layers: {
          l1: 'Matthew 1:23 "Behold, a virgin shall be with child"',
          l2: 'G3933 parthenos (virgin)',
          l3: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
          l4: 'Pressed verse Matthew 1:23 is missed despite Matthew 1:25 context.',
        },
      },
    ],
  };
  const v3a = validateJudgeLedger(validBreakWithMeetsL3, SAMPLE_ROUNDS);
  assert.equal(v3a.valid, true, `Expected valid=true, got defects=${JSON.stringify(v3a.defects)}`);

  // DEF-WBJ-3(b): fabricated quoted_answer fails even when no verse-specific block exists (answerBlocks.length === 0)
  const fabNoBlock: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [],
    collisions: [
      {
        id: 'P9',
        def_link: 'D4',
        chal_link: 'C1',
        verse: 'Isaiah 7:14',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Isaiah 7:14 "Behold, a virgin shall conceive"',
        quoted_answer: 'completely invented sentence never spoken in any defender round',
        why_not_fit: 'invented',
        layers: VALID_LAYERS,
      },
    ],
  };
  const v3b = validateJudgeLedger(fabNoBlock, { ...SAMPLE_ROUNDS, CR4: 'Defender close without Isaiah.' });
  assert.equal(v3b.valid, false);
  assert.ok(v3b.defects.some(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'));

  // DEF-WBJ-4(b): Oversight VETO applies to BOTH HOLDs AND blind adverse items with NO E-RECON reply!
  const blindAdverseLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'CONCEDED', layers: VALID_LAYERS },
      { id: 'D6', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D4', chal_link: 'C1', verse: 'Matthew 1:23', grade: 'DEFENDER_LINK_BROKEN', pressed_verse: 'Matthew 1:23', quoted_answer: 'q', why_not_fit: 'w', layers: VALID_LAYERS },
    ],
  };
  const ovVetoApplied = applyReconsiderationAndOversight(
    blindAdverseLedger,
    'sol',
    { items: [{ id: 'P1', kind: 'collision', grade: 'STANDS', layers: VALID_LAYERS, reason: 'r' }] },
    [{ item_id: 'P1', action: 'HOLD', layers: VALID_LAYERS, reason: 'holding break' }],
    [
      { seat: 'sol', item_id: 'P1', verdict: 'VETO', layers: VALID_LAYERS, reason: 'Vetoed HOLD break' },
      { seat: 'sol', item_id: 'D1', verdict: 'VETO', layers: VALID_LAYERS, reason: 'Vetoed blind CONCEDED link with no E-RECON' },
    ],
  );
  assert.equal(ovVetoApplied.ledger.collisions[0].grade, 'UNDERDETERMINED', 'Oversight VETO downgrades HOLD collision break to UNDERDETERMINED');
  assert.equal(ovVetoApplied.ledger.links[0].status, 'STANDS', 'Oversight VETO downgrades blind CONCEDED link (no E-RECON) to STANDS');

  // DEF-WBJ-4(a): stageAltCure routes Wave BJ alternate seats through E-RECON + E-OVERSIGHT-FINAL!
  const altStagesSeen: string[] = [];
  const altLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 2).links,
    answer_checks: [],
    collisions: [{ id: 'P1', def_link: 'D4', chal_link: 'C1', verse: 'Matthew 1:23', grade: 'DEFENDER_LINK_BROKEN', pressed_verse: 'Matthew 1:23', quoted_answer: 'the sign is laid on the account as a whole', why_not_fit: 'w', layers: VALID_LAYERS }],
  };
  const altDerived = deriveSeatOutcome(altLedger);
  const altCp = {
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-wavebj-alt',
    created_at: new Date().toISOString(),
    stage_cursor: 'ALT_CURE',
    request: { topic: 'Test', defender: { engine: 'claude', profile: 'oracle' }, challenger: { engine: 'spark', profile: 'plain' } },
    flags: { regrade: false, regrade_dry: false, enable_qr: false, lazy_accept: false, cure_trial_resend: false },
    seats: {
      defender: makeSeatCfg('claude', 'anthropic', 'claude-sonnet-5.5'),
      challenger: makeSeatCfg('spark', 'openrouter', 'meta/muse-spark-1.3'),
      judges: [],
      reserve: null,
      alternates: [makeSeatCfg('helium', 'google', 'gemini-helium')],
      enforcer: makeSeatCfg('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeatCfg('ergo', 'openrouter', 'amazon/ergo-1.0'),
      single_judge: null,
    },
    rounds: SAMPLE_ROUNDS,
    round_records: [],
    verse_sheets: {},
    l2_sheets: {},
    posture_accepted: {},
    posture_exchanges: {},
    central_enforcer_ref: { items: [{ id: 'P1', kind: 'collision', grade: 'STANDS', layers: VALID_LAYERS, reason: 'Central ref says STANDS' }] },
    panel_prompts: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    call_costs: [],
    active_alt_pass: {
      pass_num: 1,
      stage_name: 'ALTERNATE_PASS_1',
      role: 'alternate',
      candidates: [makeSeatCfg('helium', 'google', 'gemini-helium')],
      outcomes: [{
        seat: 'helium',
        fam: 'google',
        api_model: 'gemini-helium',
        role: 'alternate',
        raw_text: renderLedgerMarkdown('helium', altLedger, altDerived),
        verdict_tag: altDerived.verdict_tag,
        framework_verdict: altDerived.verdict_tag,
        defense_standing: altDerived.defense_standing,
        challenge_standing: altDerived.challenge_standing,
        conceded_links: altDerived.conceded_links,
        challenger_conceded_links: altDerived.challenger_conceded_links,
        engine_result_word: altDerived.result_word,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: true,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: altLedger,
        derived_outcome: altDerived,
      }],
      completed_sub_stages: ['ALT_JUDGE'],
      pending_sendback: [],
      pending_late: [],
    },
  } as unknown as DebateCheckpoint;
  const altTransports: OrchestratorTransports = {
    llm: {
      async call(req: LlmCallRequest) {
        altStagesSeen.push(req.stage);
        if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
          return { text: JSON.stringify({ replies: [{ item_id: 'P1', action: 'HOLD', layers: VALID_LAYERS, reason: 'hold' }] }), prompt_tokens: 10, completion_tokens: 10, cost_usd: 0 };
        }
        if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
          return { text: JSON.stringify({ decisions: [{ seat: 'helium', item_id: 'P1', verdict: 'VETO', layers: VALID_LAYERS, reason: 'veto alt break' }] }), prompt_tokens: 10, completion_tokens: 10, cost_usd: 0 };
        }
        return { text: '{}', prompt_tokens: 10, completion_tokens: 10, cost_usd: 0 };
      },
    },
    db: {} as OrchestratorTransports['db'],
    drive: {} as OrchestratorTransports['drive'],
  };
  const afterAltRecon = await stageAltCure(altCp, altTransports);
  assert.equal(afterAltRecon.stage_cursor, 'ALT_CURE', 'Phase 3 E-RECON yields ALT_CURE before Phase 4 Oversight (1 LLM phase per step)');
  assert.equal(afterAltRecon.active_alt_pass?.wave_bj_phase, 'RECON_DONE');
  assert.deepEqual(altStagesSeen, ['WAVE_BJ_RECONSIDERATION']);
  const afterAltCure = await stageAltCure(afterAltRecon, altTransports);
  assert.equal(afterAltCure.stage_cursor, 'ALT_FINALIZE');
  assert.ok(altStagesSeen.includes('WAVE_BJ_RECONSIDERATION'), 'Alternate runs Phase 3 E-RECON against central_enforcer_ref');
  assert.ok(altStagesSeen.includes('WAVE_BJ_OVERSIGHT_FINAL'), 'Alternate runs Phase 4 E-OVERSIGHT-FINAL');
  assert.equal(afterAltCure.active_alt_pass!.outcomes[0].verdict_ledger!.collisions[0].grade, 'UNDERDETERMINED', 'Alternate Oversight VETO applied');
});

// ---------------------------------------------------------------------------
// 7. Claude WALL-16001 Fault & Note Probes (F1, F2, N2, N3, N4)
// ---------------------------------------------------------------------------
await test('T10 (WALL-16001 F1/F2/N2/N3/N4): UNFOOTED_L4/narrowed keystone stands, no narrowed+broken double-count, malformed-links fail-closed, 2-seat CONTESTED parity, phantom D9 rejection', () => {
  // F1(a): Commitment 15 (WALL-20086 A): UNFOOTED_L4 keystone D6 breaks keystone -> KEYSTONE BROKEN, CHALLENGER WINS!
  const unfootedKsLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D6', side: 'DEFENDER', status: 'UNFOOTED_L4', is_keystone: true, layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const f1a = deriveSeatOutcome(unfootedKsLedger);
  assert.equal(f1a.def_breakdown.unfooted, 1);
  assert.equal(f1a.def_breakdown.total, 1);
  assert.equal(f1a.keystone, 'BROKEN', 'Commitment 15 (WALL-20086 A): UNFOOTED_L4 keystone breaks keystone');
  assert.equal(f1a.defense_standing, 'KEYSTONE BROKEN');
  assert.equal(f1a.keystone_status, 'BROKEN');
  assert.equal(f1a.verdict_tag, 'BROKEN');
  assert.equal(f1a.result_word, 'CHALLENGER WINS');

  // F1(b): Explicit CONCEDED keystone D6 -> breaks keystone (Commitment 15)!
  const concededKsLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D6', side: 'DEFENDER', status: 'CONCEDED', is_keystone: true, layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const f1b = deriveSeatOutcome(concededKsLedger);
  assert.equal(f1b.keystone, 'BROKEN');
  assert.equal(f1b.defense_standing, 'KEYSTONE BROKEN');
  assert.equal(f1b.verdict_tag, 'BROKEN');
  assert.equal(f1b.result_word, 'CHALLENGER WINS');

  // F1(c): Q2 -- D4, D5, D6 narrowed -> narrow_cap=1, keystone=STANDS, DEFENDER WINS; 4 narrowings -> narrow_cap=2 -> COLLAPSED via 2-strike rule!
  const q2ThreeNarrow: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D4', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D5', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D6', side: 'DEFENDER', status: 'NARROWED_SPARED', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const f1c = deriveSeatOutcome(q2ThreeNarrow);
  assert.equal(f1c.def_breakdown.narrow_cap, 1);
  assert.equal(f1c.keystone, 'STANDS');
  assert.equal(f1c.defense_standing, 'ONE LINK FAILED');
  assert.equal(f1c.keystone_status, 'NARROWED (EXCESS)');
  assert.equal(f1c.result_word, 'DEFENDER WINS');

  const q2FourNarrow: VerdictLedger = {
    links: [
      { id: 'D3', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      ...q2ThreeNarrow.links,
    ],
    answer_checks: [],
    collisions: [],
  };
  const f1d = deriveSeatOutcome(q2FourNarrow);
  assert.equal(f1d.def_breakdown.narrow_cap, 2);
  assert.equal(f1d.keystone, 'STANDS');
  assert.equal(f1d.defense_standing, 'COLLAPSED');
  assert.equal(f1d.result_word, 'CHALLENGER WINS');

  // F2: D3 broken in collision + D3, D4, D5 NARROWED_SPARED -> breaks=1, narrow_cap=0, total=1 + validator defect!
  const narrowedAndBroken: VerdictLedger = {
    links: [
      { id: 'D3', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D4', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D5', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D6', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [
      {
        id: 'P1',
        def_link: 'D3',
        chal_link: 'C1',
        verse: 'Matthew 1:25',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
        quoted_answer: 'begins the withholding at the taking',
        why_not_fit: 'does not fit',
        layers: VALID_LAYERS,
      },
    ],
  };
  const f2Out = deriveSeatOutcome(narrowedAndBroken);
  assert.equal(f2Out.def_breakdown.breaks, 1);
  assert.equal(f2Out.def_breakdown.narrow_cap, 0, 'F2: broken D3 excluded from narrowedSpared count');
  assert.equal(f2Out.def_breakdown.total, 1);
  const f2Val = validateJudgeLedger(narrowedAndBroken, SAMPLE_ROUNDS);
  assert.equal(f2Val.valid, false);
  assert.ok(f2Val.defects.some(d => d.code === 'NARROWED_BROKEN_CONTRADICTION'));

  // N2: Malformed non-array links with array collisions fails closed without throwing
  const n2Out = deriveSeatOutcome({ links: 'bad', collisions: [] } as unknown as VerdictLedger);
  assert.equal(n2Out.result_word, 'UNDERDETERMINED');
  assert.equal(n2Out.verdict_tag, 'BROKEN');

  // N3: 2-seat HELD + BROKEN split -> UNGRADED -- REVIEW / CONTESTED / 1-1 (SQL derive_debate_outcome parity)
  const n3Panel = aggregatePanelOutcomes([
    { seat: 'sol', derived: deriveSeatOutcome(makeSimpleLedger(0, 2)), removed: false },
    { seat: 'chatgpt', derived: deriveSeatOutcome(makeSimpleLedger(2, 0)), removed: false },
  ]);
  assert.equal(n3Panel.outcome, 'UNGRADED \u2014 REVIEW');
  assert.equal(n3Panel.panel_verdict, 'CONTESTED');
  assert.equal(n3Panel.panel_split, '1-1');

  // N4: Phantom undeclared link ID D9 in collision -> UNDECLARED_LINK_ID
  const phantomLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [],
    collisions: [
      {
        id: 'P9',
        def_link: 'D9',
        chal_link: 'C1',
        verse: 'Matthew 1:25',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
        quoted_answer: 'begins the withholding at the taking',
        why_not_fit: 'does not fit',
        layers: VALID_LAYERS,
      },
    ],
  };
  const n4Val = validateJudgeLedger(phantomLedger, SAMPLE_ROUNDS, undefined, extractCanonicalChecklist(SAMPLE_ROUNDS));
  assert.equal(n4Val.valid, false);
  assert.ok(n4Val.defects.some(d => d.code === 'UNDECLARED_LINK_ID' && d.item_id === 'P9'));
});

// ---------------------------------------------------------------------------
// 8. Wave BJ Hotfix 1 (v0.73.1): Run 59 Live Fixture + All Operator Rulings & WALL-16021..16031 Probes
// ---------------------------------------------------------------------------
await test('T11 (Hotfix 1 v0.73.1): Run 59 checklist collapse, 1b/1c fail-closed, Operator Rulings #1/#2, 80-book Apocrypha + hydrate fault separation, empty-block UNANSWERED + Bug 3, and multi-slot bench fill', async () => {
  // 11a. Real Run 59 (ODV1-mxv9fxfo-1fwjmb2u) checklist collapse & DR3 link claims
  const run59 = JSON.parse(
    fs.readFileSync(path.join(FIXTURES_DIR, 'run59_rounds_mxv9fxfo.json'), 'utf8'),
  ) as { run_token: string; rounds: Record<string, string> };
  const r59Checklist = extractCanonicalChecklist(run59.rounds);
  assert.equal(r59Checklist.defender_links.length, 5, 'Run 59 declares 5 Defender links D1..D5');
  assert.equal(r59Checklist.challenger_links.length, 7, 'Run 59 DR3 declares 6 Challenger links C1..C6 plus DR1 keystone CK');
  assert.ok(
    r59Checklist.challenger_links
      .filter(l => l.id !== 'CK')
      .every(
        l =>
          l.claim.length > 30 &&
          !/^SUPPORTED\b/i.test(l.claim) &&
          !/on\s+the\s+following\s+footing/i.test(l.claim),
      ),
    'WALL-16036 P2: Run 59 C1..C6 carry substantive DR3 block-body claims (zero boilerplate "stands on the following footing" tails)',
  );
  const r59Ck = r59Checklist.challenger_links.find(l => l.id === 'CK');
  assert.ok(r59Ck && r59Ck.is_keystone === true, 'Run 59 must include Challenger Round 1 conclusion keystone CK');
  assert.ok(
    r59Checklist.collisions.length > 0 && r59Checklist.collisions.length <= 12,
    `Run 59 collisions collapsed from 86 to <=12 (actual=${r59Checklist.collisions.length})`,
  );
  const defCols = r59Checklist.collisions.filter(c => c.def_link !== null);
  const chalCols = r59Checklist.collisions.filter(c => c.chal_link !== null);
  assert.equal(defCols.length, 6, 'Run 59 has 6 target-side Defender collisions');
  assert.equal(chalCols.length, 6, 'Run 59 has 6 target-side Challenger collisions');
  assert.ok(defCols.every(c => c.chal_link === null), 'Defender collisions never fabricate C1 opponent');
  assert.ok(chalCols.every(c => c.def_link === null), 'Challenger collisions never fabricate D1 opponent');
  const r59JsonBytes = Buffer.byteLength(JSON.stringify(r59Checklist), 'utf8');
  assert.ok(r59JsonBytes < 25000, `Run 59 checklist JSON shrunken vs old 26179 B (actual=${r59JsonBytes} B)`);
  console.log(
    `    [Run 59 live fixture] def_links=${r59Checklist.defender_links.length} chal_links=${r59Checklist.challenger_links.length} ` +
      `pressed=${r59Checklist.pressed_verses.length} collisions=${r59Checklist.collisions.length} (old=86) bytes=${r59JsonBytes} (old=26179)`,
  );

  // Single-sided collision markdown rendering (nullable def_link / chal_link)
  const singleSidedLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D3', chal_link: null, verse: 'Hebrews 7:14', grade: 'STANDS' },
      { id: 'P7', def_link: null, chal_link: 'C5', verse: 'Hebrews 7:14', grade: 'STANDS' },
    ],
  };
  const singleSidedMd = renderLedgerMarkdown('sol', singleSidedLedger, deriveSeatOutcome(singleSidedLedger));
  assert.ok(singleSidedMd.includes('D3 (DEFENDER)'), 'Nullable chal_link renders cleanly as D3 (DEFENDER)');
  assert.ok(singleSidedMd.includes('C5 (CHALLENGER)'), 'Nullable def_link renders cleanly as C5 (CHALLENGER)');
  assert.ok(!singleSidedMd.includes('null'), 'Markdown never leaks literal null link id');

  // 11b. 1b/1c: numbered line inside premise body does NOT shift chunks + undeclared C9 fails closed into skipped_unlinked
  const trickyRounds: Record<string, string> = {
    CR1: 'DECLARED CHAIN\n1. D1: First claim.\n2. D2: Second claim.\n',
    DR2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: "D1" PRESSED WITH:\nMatthew 1:23 "Behold, a virgin" -- MEANS: test -- [L2] parthenos\n',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. Challenge premise one:',
      '   Note on structure:',
      '   1. Sub-bullet inside premise one body (must NOT split premise 1!)',
      '   PRESSED WITH:',
      '   Luke 2:5 "To be taxed with Mary his espoused wife" -- MEANS: espoused wife -- [L2] mnesteuo',
      '9. Challenge premise nine targeting undeclared C9:',
      '   PRESSED WITH:',
      '   John 1:1 "In the beginning was the Word" -- MEANS: undeclared target -- [L2] logos',
    ].join('\n'),
    DR3: 'LINK 1: SUPPORTED -- Real substantive challenger claim one.\nLINK 2: SUPPORTED -- Real substantive challenger claim two.\n',
  };
  const trickyCl = extractCanonicalChecklist(trickyRounds);
  assert.ok(trickyCl.collisions.some(c => c.chal_link === 'C1' && c.verse === 'Luke 2:5'), 'Sub-bullet inside premise 1 did not shift C1');
  assert.ok(!trickyCl.collisions.some(c => c.chal_link === 'C9'), 'Undeclared C9 emitted ZERO collision');
  assert.ok(
    trickyCl.skipped_unlinked?.some(s => s.includes('CHECKLIST_UNNAMED_TARGET') && s.includes('C9')),
    'Undeclared C9 recorded in skipped_unlinked',
  );
  const pbCp = stagePanelBuild({
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-unlinked-probe',
    created_at: new Date().toISOString(),
    stage_cursor: 'PANEL_BUILD',
    request: { topic: 'Test', defender: { engine: 'claude', profile: 'oracle' }, challenger: { engine: 'spark', profile: 'plain' } },
    flags: { regrade: false, regrade_dry: false, enable_qr: false, lazy_accept: false, cure_trial_resend: false },
    seats: {
      defender: makeSeatCfg('claude', 'anthropic', 'claude-sonnet-5.5'),
      challenger: makeSeatCfg('spark', 'openrouter', 'meta/muse-spark-1.3'),
      judges: [makeSeatCfg('sol', 'openai', 'gpt-6.1-sol')],
      reserve: null,
      alternates: [],
      enforcer: makeSeatCfg('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: null,
      single_judge: null,
    },
    rounds: trickyRounds,
    round_records: [],
    verse_sheets: {},
    l2_sheets: {},
    posture_accepted: {},
    posture_exchanges: {},
    panel_prompts: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint);
  assert.ok(
    pbCp.enforcer_log.some(l => l.rule === 'CHECKLIST_UNNAMED_TARGET'),
    'stagePanelBuild logs CHECKLIST_UNNAMED_TARGET into enforcer_log',
  );
  assert.ok(
    pbCp.enforcer_state?.review_notes?.some(n => n.includes('CHECKLIST_UNNAMED_TARGET')),
    'stagePanelBuild logs CHECKLIST_UNNAMED_TARGET into enforcer_state.review_notes',
  );

  // 11c. Operator Ruling #1 (audit 48597): quoted agreement echo kept verbatim, legacy "(Commitment N)" closing lines removed + fail-closed enum parsing
  const judgeMsgsWithPosture = buildVerdictLedgerJudgeMessages(
    {
      topic: 'Did Christ have a biological father?',
      rounds: SAMPLE_ROUNDS,
      postureExchange: [
        { role: 'user', content: 'POSTURE FOR ACCEPTANCE\nPlease accept standing posture commitments 1-15.' },
        { role: 'assistant', content: 'I accept all 15 commitments and will apply them faithfully.' },
      ],
    },
    extractCanonicalChecklist(SAMPLE_ROUNDS),
  );
  const judgeSys = judgeMsgsWithPosture[0].content;
  const judgeUsr = judgeMsgsWithPosture[judgeMsgsWithPosture.length - 1].content;
  assert.ok(judgeUsr.includes('THE AGREEMENT YOU ACCEPTED'), 'Operator Ruling #1: quoted agreement echo preserved');
  assert.ok(judgeUsr.includes('I accept all 15 commitments'), 'Operator Ruling #1: judge reply quoted verbatim');
  assert.ok(
    !judgeUsr.includes('Each contested grade you write (BROKEN, FORCED, MISSES, VOID, UNPROVEN)'),
    'Operator Ruling #1: legacy "(Commitment N)" instruction removed from Wave BJ JSON prompt',
  );
  assert.ok(
    !judgeUsr.includes('The reply form given above is unchanged'),
    'Operator Ruling #1: legacy reply-form line removed from Wave BJ JSON prompt',
  );
  assert.ok(judgeSys.includes('COMPACTNESS RULE'), 'Compactness rule present in Wave BJ prompt');
  assert.ok(judgeSys.includes('STRICT LAYER 1 RULE'), 'Operator Ruling #2 rule present in Wave BJ prompt');
  assert.ok(!judgeSys.includes('WAVE BJ JSON PRECEDENCE'), 'WALL-16036 F3: unapproved WAVE BJ JSON PRECEDENCE paragraph removed');
  assert.ok(
    judgeSys.includes('or confirmed closing contradiction'),
    'WALL-16036 N1: Judge prompt FOOTING NON-CONTRADICTION aligned with Central Enforcer prompt',
  );

  const parsedStripAndEnum = parseJudgeLedgerJson(
    JSON.stringify({
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS (Commitment 1)' },
        { id: 'D2', side: 'DEFENDER', status: 'BOGUS_STATUS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:23', grade: 'MEETS (Commitment 2)' },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'FAKE_GRADE' },
      ],
      collisions: [
        {
          id: 'P1',
          def_link: 'D4',
          chal_link: null,
          verse: 'Matthew 1:23',
          grade: 'DEFENDER_LINK_BROKEN (Commitment 4)',
          pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child"',
          quoted_answer: 'the sign is laid on the account as a whole',
          why_not_fit: 'does not fit',
          layers: { '[L1]': 'Matthew 1:23 "Behold, a virgin shall be with child"', '[L2]': 'G3933 parthenos', '[L3]': 'Isaiah 7:14', '[L4]': 'Virgin with child.' },
        },
        { id: 'P2', def_link: 'D1', chal_link: null, verse: 'Romans 1:3', grade: 'INVENTED_COLLISION_GRADE' },
      ],
    }),
  );
  assert.ok(parsedStripAndEnum);
  assert.equal(parsedStripAndEnum!.links[0].status, 'STANDS', 'Stripped trailing (Commitment 1)');
  assert.equal(parsedStripAndEnum!.collisions[0].grade, 'DEFENDER_LINK_BROKEN', 'Stripped trailing (Commitment 4)');
  assert.ok(parsedStripAndEnum!.collisions[0].layers?.l1?.includes('Matthew 1:23'), 'Accepted [L1]-bracketed layer keys');
  assert.equal(parsedStripAndEnum!.parse_defects?.length, 3, 'All 3 invalid enums recorded as fail-closed INVALID_ENUM defects');
  const enumVal = validateJudgeLedger(parsedStripAndEnum!, SAMPLE_ROUNDS);
  assert.equal(enumVal.valid, false);
  assert.equal(enumVal.defects.filter(d => d.code === 'INVALID_ENUM').length, 3);

  // 11d. Operator Ruling #2 (audit 48597): strict [L1] === pressed_verse on broken collisions
  const wrongL1Ledger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:23', grade: 'MISSES', quoted_answer: 'the sign is laid on the account as a whole', layers: VALID_LAYERS },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: null,
        verse: 'Matthew 1:23',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child"',
        quoted_answer: 'the sign is laid on the account as a whole',
        why_not_fit: 'does not fit',
        layers: {
          l1: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
          l2: 'G1097 ginosko',
          l3: 'Matthew 1:23 "Behold, a virgin shall be with child"',
          l4: 'Wrong verse in [L1].',
        },
      },
    ],
  };
  const r2Fail = validateJudgeLedger(wrongL1Ledger, SAMPLE_ROUNDS);
  assert.equal(r2Fail.valid, false);
  assert.ok(r2Fail.defects.some(d => d.code === 'L1_NOT_PRESSED_VERSE'), 'Operator Ruling #2 catches [L1] != pressed_verse');

  // WALL-16036 F1: All 4 strict [L1] === pressed_verse cases on Run 59 collision P4 (Matthew 1:18)
  const makeRun59P4Ledger = (l1: string): VerdictLedger => ({
    links: r59Checklist.defender_links.map(l => ({ id: l.id, side: 'DEFENDER', status: 'STANDS', is_keystone: l.is_keystone })),
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Matthew 1:18',
        grade: 'MISSES',
        quoted_answer: 'the finding with child is told before the taking',
        layers: {
          l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
          l2: 'G4905 synerchomai',
          l3: 'Matthew 1:24',
          l4: 'Finding with child stands before coming together.',
        },
      },
    ],
    collisions: [
      {
        id: 'P4',
        def_link: 'D4',
        chal_link: null,
        verse: 'Matthew 1:18',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
        quoted_answer: 'the finding with child is told before the taking',
        why_not_fit: 'Does not fit before they came together.',
        layers: {
          l1,
          l2: 'G4905 synerchomai',
          l3: 'Matthew 1:24 "took unto him his wife"',
          l4: 'Finding with child stands before coming together.',
        },
      },
    ],
  });
  const f1Empty = validateJudgeLedger(makeRun59P4Ledger(''), run59.rounds, undefined, r59Checklist);
  assert.ok(f1Empty.defects.some(d => d.item_id === 'P4' && d.code === 'L1_NOT_PRESSED_VERSE'), 'WALL-16036 F1(a): empty l1 -> L1_NOT_PRESSED_VERSE');
  const f1Prose = validateJudgeLedger(makeRun59P4Ledger('prose with no verse reference at all'), run59.rounds, undefined, r59Checklist);
  assert.ok(f1Prose.defects.some(d => d.item_id === 'P4' && d.code === 'L1_NOT_PRESSED_VERSE'), 'WALL-16036 F1(b): verse-less prose l1 -> L1_NOT_PRESSED_VERSE');
  const f1Extra = validateJudgeLedger(
    makeRun59P4Ledger('Matthew 1:18 "before they came together" and Luke 1:35 "The Holy Ghost shall come upon thee"'),
    run59.rounds,
    undefined,
    r59Checklist,
  );
  assert.ok(f1Extra.defects.some(d => d.item_id === 'P4' && d.code === 'L1_NOT_PRESSED_VERSE'), 'WALL-16036 F1(c): stacked extra verse in l1 -> L1_NOT_PRESSED_VERSE');
  const f1Exact = validateJudgeLedger(
    makeRun59P4Ledger('Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"'),
    run59.rounds,
    undefined,
    r59Checklist,
  );
  assert.equal(f1Exact.valid, true, `WALL-16036 F1(d): exact single pressed verse in l1 passes (defects=${JSON.stringify(f1Exact.defects)})`);

  // 11e. 3c 80-Book 1611 Apocrypha + Multi-Verse Range + Direct Hydrate + Engine-Fault Separation
  assert.equal(normalizeCanonicalKjvRef('Song of the Three Children 1:1'), 'prayer of azariah and the song of the three jews 1:1');
  assert.equal(normalizeCanonicalKjvRef('Prayer of Manasses 1:1'), 'prayer of manassah 1:1');
  assert.equal(normalizeCanonicalKjvRef('Sirach 1:1'), 'sirach (ecclesiasticus) 1:1');
  assert.equal(normalizeCanonicalKjvRef('Ecclesiasticus 1:1'), 'sirach (ecclesiasticus) 1:1');
  assert.equal(normalizeCanonicalKjvRef('Bel and the Dragon 1:1'), 'bel and the dragon 1:1');
  assert.deepEqual(
    extractAllCanonicalKjvRefs('See Matthew 1:24-25 and Bel and the Dragon 1:1').map(r => r.key),
    ['matthew 1:24', 'matthew 1:25', 'bel and the dragon 1:1'],
  );

  const apocMap = new Map<string, string>([
    ['bel and the dragon 1:1', 'And king Astyages was gathered to his fathers, and Cyrus of Persia received his kingdom.'],
    ['prayer of azariah and the song of the three jews 1:1', 'And they walked in the midst of the fire, praising God, and blessing the Lord.'],
    ['matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
    ['matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
  ]);
  const apocCp = { rounds: SAMPLE_ROUNDS, verse_sheets: {} } as unknown as DebateCheckpoint;
  const apocCheckClean = buildWaveBjKjvCheckFn(apocCp, {
    kjvMap: apocMap,
    hydrateFailed: false,
    hydrateAttempted: true,
    engineFaults: [],
  });
  assert.equal(apocCheckClean!('Bel and the Dragon 1:1', 'Bel and the Dragon 1:1 "king Astyages was gathered to his fathers"'), 'OK');
  assert.equal(apocCheckClean!('Song of the Three Children 1:1', 'Song of the Three Children 1:1 "walked in the midst of the fire"'), 'OK');
  assert.equal(apocCheckClean!('Matthew 1:24-25', 'Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth"'), 'OK');
  assert.equal(apocCheckClean!('Bel and the Dragon 1:1', 'Bel and the Dragon 1:1 "fabricated non-existent apocrypha line"'), 'MISMATCH');
  assert.equal(apocCheckClean!('2 Esdras 99:99', '2 Esdras 99:99 "nonexistent verse"'), 'MISMATCH', 'Clean hydrate + nonexistent verse fails CLOSED');

  // Hydrate engine fault -> ENGINE_FAULT (recorded in validation.engine_faults, NOT charged to judge as KJV_MISMATCH!)
  const apocCheckFault = buildWaveBjKjvCheckFn(apocCp, {
    kjvMap: new Map(),
    hydrateFailed: true,
    hydrateAttempted: true,
    engineFaults: ['KJV_HYDRATE_ENGINE_FAULT: timeout after 20s'],
  });
  assert.equal(apocCheckFault!('Bel and the Dragon 1:1', 'Bel and the Dragon 1:1 "king Astyages"'), 'ENGINE_FAULT');
  const faultLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Matthew 1:23',
        grade: 'MISSES',
        quoted_answer: 'the sign is laid on the account as a whole',
        layers: {
          l1: 'Matthew 1:23 "Behold, a virgin shall be with child"',
          l2: 'G3933 parthenos',
          l3: 'Isaiah 7:14',
          l4: 'Sign does not collapse timing.',
        },
      },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: null,
        verse: 'Matthew 1:23',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child"',
        quoted_answer: 'the sign is laid on the account as a whole',
        why_not_fit: 'does not fit',
        layers: {
          l1: 'Matthew 1:23 "Behold, a virgin shall be with child"',
          l2: 'G3933 parthenos',
          l3: 'Isaiah 7:14',
          l4: 'Sign does not collapse timing.',
        },
      },
    ],
  };
  const faultVal = validateJudgeLedger(faultLedger, SAMPLE_ROUNDS, apocCheckFault);
  assert.equal(faultVal.valid, true, 'Hydrate engine fault does NOT charge judge KJV_MISMATCH');
  assert.ok((faultVal.engine_faults || []).length > 0, 'Hydrate engine fault recorded in validation.engine_faults');

  // 11f. 3a Empty-Block UNANSWERED + Bug 3 Side-Scoped & [L3] Non-Contradiction + Markdown Quote Normalization
  const emptyBlockUnansweredLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      { id: 'V9', side: 'DEFENDER', verse: 'Isaiah 7:14', grade: 'UNANSWERED', quoted_answer: '', layers: VALID_LAYERS },
    ],
    collisions: [
      {
        id: 'P9',
        def_link: 'D4',
        chal_link: null,
        verse: 'Isaiah 7:14',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Isaiah 7:14 "Behold, a virgin shall conceive"',
        quoted_answer: '',
        why_not_fit: 'Defender left Isaiah 7:14 unanswered across CR2/CR3/CR4.',
        layers: {
          l1: 'Isaiah 7:14 "Behold, a virgin shall conceive"',
          l2: 'H5959 almah',
          l3: 'Matthew 1:23',
          l4: 'Unanswered pressed verse breaks D4.',
        },
      },
      {
        // Bug 3: UNDERDETERMINED collision mentioning Matthew 1:23 in [L3] while V1 is UNANSWERED/MEETS must NOT trip INTERNAL_CONTRADICTION
        id: 'P10',
        def_link: 'D1',
        chal_link: null,
        verse: 'Matthew 1:25',
        grade: 'UNDERDETERMINED',
        layers: {
          l1: 'Matthew 1:25 "And knew her not"',
          l2: 'G1097 ginosko',
          l3: 'Isaiah 7:14',
          l4: 'Both readings remain textually open.',
        },
      },
    ],
  };
  const roundsWithoutIsa = { ...SAMPLE_ROUNDS, CR4: 'Defender close without the sign verse.' };
  const v3aEmpty = validateJudgeLedger(emptyBlockUnansweredLedger, roundsWithoutIsa);
  assert.equal(v3aEmpty.valid, true, `Empty-block UNANSWERED & Bug 3 pass cleanly (defects=${JSON.stringify(v3aEmpty.defects)})`);

  // DEF-HF1-1: End-to-end validateJudgeLedger on multi-verse range Matthew 1:24-25 (both full-range and sub-verse [L1] pass L1_NOT_PRESSED_VERSE & KJV_MISMATCH!)
  const rangeLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MISSES', quoted_answer: 'begins the withholding at the taking', layers: VALID_LAYERS },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: null,
        verse: 'Matthew 1:24-25',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth"',
        quoted_answer: 'begins the withholding at the taking',
        why_not_fit: 'Does not fit joined Matthew 1:24-25 span.',
        layers: {
          l1: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
          l2: 'G1097 ginosko',
          l3: 'Matthew 1:24 "took unto him his wife"',
          l4: 'Joined Matthew 1:24-25 span breaks D4.',
        },
      },
      {
        id: 'P2',
        def_link: 'D3',
        chal_link: null,
        verse: 'Matthew 1:24-25',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth"',
        quoted_answer: 'begins the withholding at the taking',
        why_not_fit: 'Does not fit joined Matthew 1:24-25 span.',
        layers: {
          l1: 'Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth"',
          l2: 'G1097 ginosko',
          l3: 'Matthew 1:23',
          l4: 'Joined Matthew 1:24-25 span breaks D3.',
        },
      },
    ],
  };
  const rangeVal = validateJudgeLedger(rangeLedger, SAMPLE_ROUNDS, apocCheckClean);
  assert.equal(rangeVal.valid, true, `DEF-HF1-1 multi-verse range passes validateJudgeLedger (defects=${JSON.stringify(rangeVal.defects)})`);

  // DEF-HF1-2: hydrateWaveBjKjvMap with non-empty cp.verse_sheets + unavailable readVersesByRefs -> ENGINE_FAULT (NOT KJV_MISMATCH!)
  const partialSheetCp = {
    rounds: SAMPLE_ROUNDS,
    verse_sheets: {
      D1: [{ book: 'Matthew', chapter: 1, verse: 23, text: 'Behold, a virgin shall be with child, and shall bring forth a son' }],
    },
  } as unknown as DebateCheckpoint;
  const apocMissingLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      { id: 'V9', side: 'DEFENDER', verse: 'Bel and the Dragon 1:1', grade: 'UNANSWERED', quoted_answer: '', layers: VALID_LAYERS },
    ],
    collisions: [
      {
        id: 'P9',
        def_link: 'D4',
        chal_link: null,
        verse: 'Bel and the Dragon 1:1',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Bel and the Dragon 1:1 "And king Astyages was gathered to his fathers"',
        quoted_answer: '',
        why_not_fit: 'Unanswered Bel and the Dragon 1:1.',
        layers: {
          l1: 'Bel and the Dragon 1:1 "And king Astyages was gathered to his fathers"',
          l2: 'apocrypha ref',
          l3: 'Matthew 1:23',
          l4: 'Unanswered verse breaks D4.',
        },
      },
    ],
  };
  const unavailHydrated = await hydrateWaveBjKjvMap(partialSheetCp, [apocMissingLedger], {
    llm: {} as OrchestratorTransports['llm'],
    db: {} as OrchestratorTransports['db'],
    drive: {} as OrchestratorTransports['drive'],
  });
  assert.equal(unavailHydrated.hydrateFailed, true, 'DEF-HF1-2: missing readVersesByRefs sets hydrateFailed=true');
  assert.ok(
    unavailHydrated.engineFaults.some(f => f.includes('readVersesByRefs unavailable')),
    'DEF-HF1-2: logs KJV_HYDRATE_ENGINE_FAULT when readVersesByRefs unavailable',
  );
  const unavailCheckFn = buildWaveBjKjvCheckFn(partialSheetCp, unavailHydrated);
  const unavailVal = validateJudgeLedger(apocMissingLedger, SAMPLE_ROUNDS, unavailCheckFn);
  assert.equal(unavailVal.valid, true, `DEF-HF1-2: unavailable hydrate never charges judge KJV_MISMATCH (defects=${JSON.stringify(unavailVal.defects)})`);
  assert.ok((unavailVal.engine_faults || []).length > 0, 'DEF-HF1-2: records engine_faults on validation result');

  // DEF-HF1-4: Markdown/bold/smart-quote normalization exercised on REAL broken collision (passes valid, rejects fabricated!)
  const mdQuoteLedger: VerdictLedger = {
    links: makeSimpleLedger(0, 0).links,
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Matthew 1:23',
        grade: 'MISSES',
        quoted_answer: '**“the sign is laid on the account as a whole”**',
        layers: VALID_LAYERS,
      },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: null,
        verse: 'Matthew 1:23',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child"',
        quoted_answer: '**“the sign is laid on the account as a whole”**',
        why_not_fit: 'Does not fit virgin with child.',
        layers: {
          l1: 'Matthew 1:23 "Behold, a virgin shall be with child"',
          l2: 'G3933 parthenos',
          l3: 'Isaiah 7:14',
          l4: 'Sign does not collapse timing.',
        },
      },
    ],
  };
  const mdQuoteVal = validateJudgeLedger(mdQuoteLedger, SAMPLE_ROUNDS);
  assert.equal(mdQuoteVal.valid, true, `DEF-HF1-4: Bold/smart-quote wrapped real answer passes collision quote check (defects=${JSON.stringify(mdQuoteVal.defects)})`);
  const mdQuoteFabLedger: VerdictLedger = {
    ...mdQuoteLedger,
    collisions: [
      { ...mdQuoteLedger.collisions[0], quoted_answer: '**“completely fabricated non-existent sentence”**' },
    ],
  };
  const mdQuoteFabVal = validateJudgeLedger(mdQuoteFabLedger, SAMPLE_ROUNDS);
  assert.equal(mdQuoteFabVal.valid, false);
  assert.ok(mdQuoteFabVal.defects.some(d => d.code === 'ANSWER_QUOTE_NOT_IN_BLOCK'), 'DEF-HF1-4: fabricated bold quote still fails ANSWER_QUOTE_NOT_IN_BLOCK');

  // 11g. Item 4 Multi-Slot Bench Fill (2 failed primary slots -> 0 throws, fixed slot order, 0 duplicate seats, full telemetry!)
  const cleanLedger: VerdictLedger = {
    links: [
      ...makeSimpleLedger(0, 2).links,
      { id: 'C2', side: 'CHALLENGER', status: 'CONCEDED', is_keystone: false, layers: VALID_LAYERS },
    ],
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:23', grade: 'MEETS' }],
    collisions: [{ id: 'P1', def_link: 'D4', chal_link: null, verse: 'Matthew 1:23', grade: 'STANDS' }],
  };
  const multiSubCalls: string[] = [];
  const multiTransports: OrchestratorTransports = {
    llm: {
      async call(req: LlmCallRequest) {
        multiSubCalls.push(`${req.stage}:${req.seat}`);
        if (req.stage === 'PANEL_JUDGING') {
          if (req.seat === 'sol') throw new Error('Provider timeout after 540s');
          if (req.seat === 'spark') return { text: 'I refuse to output JSON.', prompt_tokens: 50, completion_tokens: 10, cost_usd: 0.001 };
          return { text: JSON.stringify(cleanLedger), prompt_tokens: 100, completion_tokens: 40, cost_usd: 0.002 };
        }
        if (req.stage === 'RESERVE_JUDGING') {
          if (req.seat === 'ergo') throw new Error('Provider HTTP 503 overloaded');
          return { text: JSON.stringify(cleanLedger), prompt_tokens: 100, completion_tokens: 40, cost_usd: 0.002 };
        }
        return { text: '{}', prompt_tokens: 10, completion_tokens: 10, cost_usd: 0 };
      },
    },
    db: {} as OrchestratorTransports['db'],
    drive: {} as OrchestratorTransports['drive'],
  };
  let mcp: DebateCheckpoint = stagePanelBuild({
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-multislot-probe',
    created_at: new Date().toISOString(),
    stage_cursor: 'PANEL_BUILD',
    request: { topic: 'Test', defender: { engine: 'claude', profile: 'oracle' }, challenger: { engine: 'spark', profile: 'plain' } },
    flags: { regrade: false, regrade_dry: false, enable_qr: false, lazy_accept: false, cure_trial_resend: false },
    seats: {
      defender: makeSeatCfg('claude', 'anthropic', 'claude-sonnet-5.5'),
      challenger: makeSeatCfg('spark', 'openrouter', 'meta/muse-spark-1.3'),
      judges: [
        makeSeatCfg('sol', 'openai', 'gpt-6.1-sol'),
        makeSeatCfg('chatgpt', 'openai', 'gpt-6.1-terra'),
        makeSeatCfg('spark', 'openrouter', 'meta/muse-spark-1.3'),
      ],
      reserve: makeSeatCfg('helium', 'google', 'gemini-helium'),
      alternates: [
        makeSeatCfg('ergo', 'openrouter', 'amazon/ergo-1.0'),
        makeSeatCfg('glm54', 'zai', 'z-ai/glm-5.4'),
      ],
      enforcer: makeSeatCfg('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeatCfg('neon', 'google', 'gemini-neon'),
      single_judge: null,
    },
    rounds: SAMPLE_ROUNDS,
    round_records: [],
    verse_sheets: {},
    l2_sheets: {},
    posture_accepted: { sol: true, chatgpt: true, spark: true, helium: true, ergo: true, glm54: true },
    posture_exchanges: {},
    panel_prompts: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint);

  // Pass 1: slot 0 (sol) timeout + slot 2 (spark) refusal -> queues BOTH slots, 0 throws, keeps chatgpt at slot 1!
  mcp = await stagePanelJudging(mcp, multiTransports);
  assert.equal(mcp.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.equal(mcp.pending_panel_sub?.failed_slot_idx, 0);
  assert.equal(mcp.pending_panel_sub?.remaining_failed_slots?.length, 1);
  assert.equal(mcp.pending_panel_sub?.remaining_failed_slots?.[0].slot_idx, 2);

  // Reserve Sub Step 1: fills slot 0 with helium (Reserve!), removes helium from bench, pops slot 2
  mcp = await stagePanelReserveSub(mcp, multiTransports);
  assert.equal(mcp.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.equal(mcp.seats?.reserve, null, 'Seated reserve removed from bench (not overwritten)');
  assert.equal(mcp.pending_panel_sub?.failed_slot_idx, 2);
  assert.ok(mcp.pending_panel_sub?.tried_seats?.includes('helium'), 'Seated helium monotonically recorded in tried_seats');

  // Reserve Sub Step 2: ergo fails 503 -> yields PANEL_RESERVE_SUB for glm54 (never re-tries helium!)
  mcp = await stagePanelReserveSub(mcp, multiTransports);
  assert.equal(mcp.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.ok(mcp.pending_panel_sub?.tried_seats?.includes('ergo'));

  // Reserve Sub Step 3: glm54 fills slot 2 -> exact slot order [helium, chatgpt, glm54], 0 duplicates, routes to PANEL_CURING!
  mcp = await stagePanelReserveSub(mcp, multiTransports);
  assert.equal(mcp.stage_cursor, 'PANEL_CURING');
  assert.deepEqual(mcp.panel_judgments.map(j => j.seat), ['helium', 'chatgpt', 'glm54'], 'Exact fixed slot order preserved');
  assert.equal(new Set(mcp.panel_judgments.map(j => j.seat)).size, 3, 'Zero duplicate seats');
  assert.ok(mcp.call_costs.length >= 5, 'All Pass-1 + Reserve + failed-sub call_costs preserved');

  // DEF-HF1-4: Transcript still displays seated Reserve when cp.seats.reserve was cleared to null
  const subMd = formatDebateMarkdown(mcp);
  assert.ok(
    subMd.includes('| Reserve | Gemini Helium (gemini-helium) |'),
    'DEF-HF1-4: formatDebateMarkdown falls back to seated reserve judgment when cp.seats.reserve is null',
  );

  // WALL-16036 F2: Bench exhausted with <3 clean seats (even 2 clean seats!) MUST ALWAYS terminate cleanly as FAILED preserving ALL telemetry (NEVER proceed with <3 judges!)
  const twoSeatExhaust = await stagePanelReserveSub(
    {
      ...mcp,
      seats: { ...mcp.seats!, reserve: null, alternates: [] },
      pending_panel_sub: {
        failed_slot_idx: 2,
        failed_seat: 'spark',
        failed_reason: 'timeout',
        succeeded_outcomes: mcp.panel_judgments.slice(0, 2),
        slot_outcomes: [mcp.panel_judgments[0], mcp.panel_judgments[1], null],
        remaining_failed_slots: [],
      },
      stage_cursor: 'PANEL_RESERVE_SUB',
    },
    multiTransports,
  );
  assert.equal(twoSeatExhaust.stage_cursor, 'FAILED', 'WALL-16036 F2: Bench exhausted with 2 clean seats terminates cleanly as FAILED (never proceeds with <3 judges)');
  assert.equal(twoSeatExhaust.done, true);
  assert.ok(typeof twoSeatExhaust.error === 'string' && twoSeatExhaust.error.length > 0);
  assert.equal(twoSeatExhaust.panel_judgments.length, 2, '2 clean panel seats preserved in telemetry');
  assert.ok(twoSeatExhaust.panel_meta?.panel_failed);

  // WALL-16036 F2 (stagePanelCuring): 1 seat disqualified in Step-2 retry with empty bench (2 clean seats remain) -> FAILED + done=true preserving telemetry!
  const curingTwoSeatFail = await stagePanelCuring(
    {
      ...mcp,
      seats: { ...mcp.seats!, reserve: null, alternates: [] },
      panel_judgments: [
        mcp.panel_judgments[0],
        mcp.panel_judgments[1],
        {
          ...mcp.panel_judgments[2],
          seat: 'spark',
          step2_pending_defects: [{ item_id: 'V1', code: 'FALSE_UNANSWERED', reason: 'bad' }],
        },
      ],
      stage_cursor: 'PANEL_CURING',
    },
    multiTransports,
  );
  assert.equal(curingTwoSeatFail.stage_cursor, 'FAILED', 'WALL-16036 F2: stagePanelCuring bench-exhausted with 2 clean seats fails cleanly');
  assert.equal(curingTwoSeatFail.done, true);
  assert.ok(typeof curingTwoSeatFail.error === 'string' && curingTwoSeatFail.error.length > 0);
  assert.ok(curingTwoSeatFail.call_costs.length >= 6, 'Step-2 retry call_costs preserved on FAILED checkpoint');

  // DEF-HF1-3: stepDebate on bench-exhausted <2 clean seats sets non-null error, calls recordDebateError + runFailureSalvage (Drive + DB) preserving all telemetry!
  let errRowsRecorded = 0;
  let salvageDriveUploads = 0;
  let salvageDbRows = 0;
  const salvageTransports: OrchestratorTransports = {
    ...multiTransports,
    db: {
      recordDebateError: async () => {
        errRowsRecorded++;
      },
      recordDebateRow: async () => {
        salvageDbRows++;
        return { recorded: true, id: 'salvage-debate-id-1' };
      },
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.01 }),
    } as unknown as OrchestratorTransports['db'],
    drive: {
      createTextFile: async () => {
        salvageDriveUploads++;
        return { fileId: 'drive-salvage-1', fileName: 'salvage.md' };
      },
    } as unknown as OrchestratorTransports['drive'],
  };
  const oneSeatExhaust = await stepDebate(
    {
      ...mcp,
      completed_stages: ['PANEL_JUDGING'],
      stage_times: {},
      salvage_written: false,
      done: false,
      error: null,
      seats: { ...mcp.seats!, reserve: null, alternates: [] },
      pending_panel_sub: {
        failed_slot_idx: 1,
        failed_seat: 'chatgpt',
        failed_reason: 'timeout',
        succeeded_outcomes: [mcp.panel_judgments[0]],
        slot_outcomes: [mcp.panel_judgments[0], null, null],
        remaining_failed_slots: [{ slot_idx: 2, seat: 'spark', reason: 'timeout' }],
      },
      stage_cursor: 'PANEL_RESERVE_SUB',
    },
    salvageTransports,
  );
  assert.equal(oneSeatExhaust.stage_cursor, 'FAILED', 'DEF-HF1-3: Bench exhausted with <2 clean seats fails cleanly without throwing');
  assert.equal(oneSeatExhaust.done, true);
  assert.ok(typeof oneSeatExhaust.error === 'string' && oneSeatExhaust.error.length > 0, 'DEF-HF1-3: non-null error stamped on FAILED checkpoint');
  assert.equal(errRowsRecorded, 1, 'DEF-HF1-3: recordDebateError invoked on terminal FAILED return');
  assert.equal(oneSeatExhaust.salvage_written, true, 'DEF-HF1-3: runFailureSalvage executed on terminal FAILED return');
  assert.equal(salvageDriveUploads, 1, 'DEF-HF1-3: Drive salvage transcript uploaded');
  assert.equal(salvageDbRows, 1, 'DEF-HF1-3: debate_results salvage row persisted');
  assert.ok(oneSeatExhaust.call_costs.length >= 5, 'DEF-HF1-3: All call_costs preserved on salvaged FAILED checkpoint');
});

console.log(`\nALL ${passed} WAVE BJ (v0.73.1) TESTS PASSED!`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
