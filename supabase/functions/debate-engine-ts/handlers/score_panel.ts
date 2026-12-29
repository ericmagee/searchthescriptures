import { ContractError, challengerKeystoneHeld, evaluateOption1ChainSurvival } from '../core/contracts.ts';
import { hasDualSelfSupportedStanding } from '../core/panel_pipeline.ts';
import { isSeatNotCounted, parseLedgerDetailLine } from '../core/verdict_ledger.ts';

export interface PanelSeatScoreInput {
  seat: string;
  framework_verdict: string;
  defense_standing: string;
  challenge_standing: string;
  conceded_links: number;
  challenger_conceded_links: number;
  /**
   * Authoritative per-seat Step 1 `[AUDIT v61] WORD` / `rd386` outcome word
   * (`DEFENDER WINS` | `CHALLENGER WINS` | `UNDERDETERMINED`).
   */
  engine_result_word?: string | null;
  /** Optional raw judgment text carrying `[AUDIT v61: ENGINE RESULT ... BROKEN LINES ...]` & `KEYSTONE:`. */
  raw_text?: string | null;
  removed?: boolean;
  /** True when the seat was removed specifically for unlayered rulings after second judging (`WALL-17653 #2(f)`). */
  not_counted_missing_layers?: boolean;
  /** True when the seat was removed because items of its sheet had no grade after the one further ask (`WALL-18227`). */
  not_counted_unfinished_sheet?: boolean;
}

export interface ScorePanelInput {
  run_token?: string;
  judgments: PanelSeatScoreInput[];
  /** Optional expected number of panel seats (default: `Math.min(3, judgments.length)`). */
  expected_panel_size?: number;
  /** Optional explicit count of seats not counted due to missing layers (`WALL-17653 #2(f)`). */
  uncounted_missing_layers_seats?: number;
  /** Optional confirmed closing contradiction / conceded-ground forfeit sides (`pkgCFO`: `'DEFENDER' | 'CHALLENGER'`). */
  cfo_sides?: string[] | null;
  /** Optional KJV citation check payload (`{ unavailable?: boolean, items?: Array<{ side?, load_bearing?, status? }> }`). */
  citation_check?: Record<string, unknown> | null;
}

export interface SeatConsistencyFlag {
  seat: string;
  issue: string;
}

export interface ScorePanelResult {
  run_token: string | null;
  seated_count: number;
  removed_count: number;
  verdict_counts: Record<string, number>;
  panel_verdict: 'HELD' | 'PARTIAL' | 'BROKEN' | 'CONTESTED' | 'SPLIT' | 'UNGRADED' | 'NO VERDICT';
  outcome:
    | 'DEFENDER PREVAILS'
    | 'CHALLENGER PREVAILS'
    | 'UNDERDETERMINED'
    | 'UNGRADED \u2014 REVIEW'
    | 'SPLIT'
    | 'NO VERDICT';
  panel_split: string | null;
  defender_conceded_total: number;
  challenger_conceded_total: number;
  consistency_flags: SeatConsistencyFlag[];
}

/**
 * Live n8n `Panel Check` / `LIB[2299]` closed verdict_tag set: `['HELD', 'PARTIAL', 'BROKEN']`.
 */
function normVerdict(raw: string): 'HELD' | 'PARTIAL' | 'BROKEN' | 'OTHER' {
  const v = String(raw || '').trim().toUpperCase();
  if (v === 'HELD' || v === 'DEFENDER WINS' || v === 'DEFENDER PREVAILS') return 'HELD';
  if (v === 'BROKEN' || v === 'CHALLENGER WINS' || v === 'CHALLENGER PREVAILS') return 'BROKEN';
  if (v === 'PARTIAL' || /^PARTIAL(?:[-_\s]\d+)?$/.test(v)) return 'PARTIAL';
  return 'OTHER';
}

function normEngineWord(raw: unknown): 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s) return null;
  if (s === 'DEFENDER WINS' || s === 'DEFENDER PREVAILS') return 'DEFENDER WINS';
  if (s === 'CHALLENGER WINS' || s === 'CHALLENGER PREVAILS') return 'CHALLENGER WINS';
  if (s === 'UNDERDETERMINED' || s === 'TIE') return 'UNDERDETERMINED';
  return null;
}

function extractLastAuditV61BrokenLines(rawText: string | null | undefined, seat: string): string {
  const txt = String(rawText || '');
  if (!txt) return '';
  let lastBl = '';
  for (const m of txt.matchAll(/\[AUDIT v61: ENGINE RESULT -- SEAT: ([^;\]]*); ([^\]]*)\]/g)) {
    if (seat && m[1].trim() !== seat.trim()) continue;
    const blM = m[2].match(/BROKEN LINES ([^;]*)/);
    if (blM) lastBl = blM[1];
  }
  return lastBl;
}

function unwrapReasoningText(rawText: string | null | undefined): string {
  const s = String(rawText || '');
  if (!s) return '';
  if (s.trim().startsWith('{') || /"reasoning"\s*:\s*"/.test(s)) {
    const m = s.match(/"reasoning"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (m) {
      try {
        const parsed = JSON.parse(`"${m[1]}"`);
        if (typeof parsed === 'string' && parsed.trim()) return parsed;
      } catch {
        // fall through to raw string
      }
    }
  }
  return s;
}

function extractKeystoneStateFromRaw(rawText: string | null | undefined): string | null {
  const txt = unwrapReasoningText(rawText).replace(/[*_`]+/g, '');
  if (!txt) return null;
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/^[\s\-\u2022>#]+/, '').trim();
    const m = line.match(
      /^KEYSTONE\s*:\s*D\d+(?:\s+vs\.?\s+C\d+)?(?:\s*\([^)]*\))?\s*(?:(?:--|\u2014|\u2013|-|:)\s*|\s+)(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|UNDERDETERMINED)\b/i,
    );
    if (m) {
      const tok = m[1].toUpperCase().replace(/\s+/g, ' ');
      return tok === 'HELD' || tok === 'NOT CHALLENGED' || tok === 'CHALLENGED, NOT BROKEN' ? 'STANDS' : tok;
    }
  }
  return null;
}

function extractRawCollisionBrokenCounts(
  rawText: string | null | undefined,
  seat: string,
): { defBroken: number; chalBroken: number } {
  const txt = String(rawText || '');
  if (!txt) return { defBroken: 0, chalBroken: 0 };
  const hasV61 = /\[AUDIT v61: ENGINE RESULT -- SEAT:/i.test(txt);
  if (hasV61) {
    const bl = extractLastAuditV61BrokenLines(txt, seat);
    return {
      defBroken: bl.includes('DEFENDER LINK BROKEN') ? 1 : 0,
      chalBroken: bl.includes('CHALLENGER LINK BROKEN') ? 1 : 0,
    };
  }
  // WALL-15857 N1: track the LAST grade per normalized (D<n>, C<m>) pair so a later
  // regrade or retraction replaces an earlier broken grade instead of double-counting.
  const pairGrade = new Map<string, 'def' | 'chal' | 'other'>();
  for (const rawLine of unwrapReasoningText(txt).replace(/[*_`]+/g, '').split(/\r?\n/)) {
    const line = rawLine.replace(/^[\s\-\u2022>#]+/, '').trim();
    const m = line.match(/^(?:P\d+\s*[:.)-]\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b([^\n]*)/i);
    if (!m) continue;
    const pairKey = `${m[1].toUpperCase()} vs ${m[2].toUpperCase()}`;
    const gradeTail = (m[3] || '').replace(/^\s*\([^)]*\)/, '').trim();
    if (/^:\s*DEFENDER\s+LINK\s+BROKEN\b/i.test(gradeTail)) {
      pairGrade.set(pairKey, 'def');
    } else if (/^:\s*CHALLENGER\s+LINK\s+BROKEN\b/i.test(gradeTail)) {
      pairGrade.set(pairKey, 'chal');
    } else if (/^(?::\s*)?(?:UNDERDETERMINED|STANDS|RETRACTED|SUPERSEDED|SPARED|NO\s+BREAK)\b/i.test(gradeTail)) {
      pairGrade.set(pairKey, 'other');
    }
  }
  let defBroken = 0;
  let chalBroken = 0;
  for (const g of pairGrade.values()) {
    if (g === 'def') defBroken++;
    else if (g === 'chal') chalBroken++;
  }
  return { defBroken, chalBroken };
}

/**
 * Wave AT (`v0.56.0`, `Ruling 122` Option 1, `WALL-15831/15835/15841 G1 & G2`, `WALL-15849 C1(a)`, `WALL-15857 F1/N1/N2`):
 * Step 1 per-seat outcome word via shared tag-agnostic `evaluateOption1ChainSurvival`.
 * - Uses `evaluateOption1ChainSurvival` for BOTH the `engine_result_word` (`ew`) guard and fallback
 *   across `HELD`/`PARTIAL`/`BROKEN` (zero verdict-tag branching).
 * - `R3`: passes raw numeric counts through without null-to-0 coercion (`null`/`undefined` -> `null`).
 * - `C1(a)` + `WALL-15857 F1`: missing (`undefined`), `null`, or empty/whitespace `raw_text` ALL fail
 *   closed to `UNDERDETERMINED` in TS (never coercing `keyState` from `verdict_tag`).
 * - `WALL-15857 N2` SQL parity: parity on NEW Wave AT runs rests on the `[AUDIT v61 ... WORD: ...]`
 *   line written by the Wave AT engine (`public.judgment_result_word` reads that stored v61 word, so
 *   historical pre-Wave-AT rows keep their old stored v61 words, while new runs match TS/SQL 1:1 on
 *   all non-empty seats and empty/missing raw returns `UNDERDETERMINED` in TS vs `NULL` uncounted in SQL).
 * - `R2`: non-empty `raw_text` with missing `KEYSTONE:` line (`keyState = null`): returns
 *   `CHALLENGER WINS` when Defender is `COLLAPSED` and Challenger survives, else `UNDERDETERMINED`.
 */
function seatStep1ResultWord(j: PanelSeatScoreInput): 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' {
  const v = normVerdict(j.framework_verdict);
  if (v === 'OTHER') return 'UNDERDETERMINED';

  // Wave BJ (`v0.73.0`, `Rulings 184 & 185`, `L1`): authoritative [LEDGER DETAIL] 3-line matrix.
  const ledgerDetail = parseLedgerDetailLine(j.raw_text);
  if (ledgerDetail) {
    const defStands =
      ledgerDetail.def_standing !== 'COLLAPSED' &&
      ledgerDetail.def_standing !== 'KEYSTONE BROKEN' &&
      ledgerDetail.def_standing !== 'KEYSTONE NULL' &&
      ledgerDetail.keystone !== 'BROKEN' &&
      ledgerDetail.keystone !== 'NULL';
    const chalStands =
      ledgerDetail.chal_standing !== 'COLLAPSED' &&
      ledgerDetail.chal_standing !== 'KEYSTONE BROKEN' &&
      ledgerDetail.chal_standing !== 'KEYSTONE NULL' &&
      ledgerDetail.chal_keystone !== 'BROKEN' &&
      ledgerDetail.chal_keystone !== 'NULL' &&
      // Over a Defender that falls by its NULL keystone alone, only a keystone that was pressed and held wins.
      (ledgerDetail.def_standing !== 'KEYSTONE NULL' || ledgerDetail.chal_keystone === 'HELD');
    const bjWord: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' = defStands
      ? 'DEFENDER WINS'
      : chalStands
        ? 'CHALLENGER WINS'
        : 'UNDERDETERMINED';
    const ewBj = normEngineWord(j.engine_result_word);
    if (ewBj === null) return bjWord;
    if (ewBj === 'UNDERDETERMINED') return 'UNDERDETERMINED';
    return bjWord === ewBj ? ewBj : 'UNDERDETERMINED';
  }

  // WALL-15857 F1: treat missing (`undefined`), `null`, and empty/whitespace `raw_text` identically
  // as emptyRawText=true (never coerce keyState from verdict_tag).
  const rawStr = String(j.raw_text ?? '');
  const hasNonEmptyRaw = Boolean(rawStr.trim());
  const emptyRawText = !hasNonEmptyRaw;

  // R3: never coerce null/undefined conceded counts to 0
  const dc =
    typeof j.conceded_links === 'number' && Number.isFinite(j.conceded_links)
      ? j.conceded_links
      : null;
  const cc =
    typeof j.challenger_conceded_links === 'number' && Number.isFinite(j.challenger_conceded_links)
      ? j.challenger_conceded_links
      : null;

  const { defBroken, chalBroken } = extractRawCollisionBrokenCounts(j.raw_text, j.seat);
  const keyState = hasNonEmptyRaw ? extractKeystoneStateFromRaw(j.raw_text) : null;

  const derived = evaluateOption1ChainSurvival({
    verdict: v,
    defenseStanding: j.defense_standing,
    challengeStanding: j.challenge_standing,
    defenderConceded: dc,
    challengerConceded: cc,
    defenderBrokenLinks: defBroken,
    challengerBrokenLinks: chalBroken,
    keyState,
    emptyRawText,
    challengerKeystoneHeld: challengerKeystoneHeld(j.raw_text),
  });

  const ew = normEngineWord(j.engine_result_word);
  if (ew === null) {
    return derived.word ?? 'UNDERDETERMINED';
  }
  if (ew === 'UNDERDETERMINED') {
    return 'UNDERDETERMINED';
  }
  // Authoritative `ew` (`DEFENDER WINS` or `CHALLENGER WINS`) must agree with tag-agnostic Option 1 chain survival.
  return derived.word === ew ? ew : 'UNDERDETERMINED';
}

function citationRuleBlocksSide(
  citationCheck: Record<string, unknown> | null | undefined,
  prevailingSide: 'DEFENDER' | 'CHALLENGER',
): boolean {
  if (!citationCheck || typeof citationCheck !== 'object') return false;
  if (citationCheck.unavailable === true) return true;
  const items = Array.isArray(citationCheck.items) ? citationCheck.items : [];
  return items.some(it => {
    if (!it || typeof it !== 'object') return false;
    const rec = it as Record<string, unknown>;
    const side = String(rec.side || '').trim().toUpperCase();
    const status = String(rec.status || '').trim().toUpperCase();
    return (
      side === prevailingSide &&
      rec.load_bearing === true &&
      (status.startsWith('WORDING NOT FOUND IN ') || status === 'CITED VERSE DOES NOT EXIST')
    );
  });
}

export function runScorePanel(input: ScorePanelInput): ScorePanelResult {
  if (!input || !Array.isArray(input.judgments)) {
    throw new ContractError(422, 'INVALID_INPUT', 'judgments array is required');
  }

  const seated = input.judgments.filter(j => j && j.removed !== true);
  const removedCount = input.judgments.length - seated.length;
  // Wave AX: count unseated/uncounted panel seats (e.g. 2 of 3 seated -> 1 not counted),
  // never raw failed alternate-attempt counts (6 failed attempts on 3-seat panel -> 1 not counted;
  // 3 of 3 seated via alternate substitution -> 0 not counted, no suffix).
  const expectedPanelSize =
    typeof input.expected_panel_size === 'number' &&
    Number.isFinite(input.expected_panel_size) &&
    input.expected_panel_size > 0
      ? Math.floor(input.expected_panel_size)
      : Math.min(3, input.judgments.length);
  const uncountedPanelSeats =
    removedCount > 0 ? Math.max(0, expectedPanelSize - seated.length) : 0;
  const uncountedMissingLayersSeats = Math.max(
    typeof input.uncounted_missing_layers_seats === 'number' && Number.isFinite(input.uncounted_missing_layers_seats)
      ? Math.max(0, Math.floor(input.uncounted_missing_layers_seats))
      : 0,
    input.judgments.filter(j => isSeatNotCounted(j)).length,
  );
  const counts: Record<string, number> = { HELD: 0, PARTIAL: 0, BROKEN: 0, OTHER: 0 };
  const flags: SeatConsistencyFlag[] = [];
  let defConceded = 0;
  let chalConceded = 0;

  for (const j of seated) {
    const v = normVerdict(j.framework_verdict);
    counts[v] = (counts[v] || 0) + 1;
    const ds = String(j.defense_standing || '').trim().toUpperCase();
    const cs = String(j.challenge_standing || '').trim().toUpperCase();
    const dc = Number(j.conceded_links || 0);
    const cc = Number(j.challenger_conceded_links || 0);
    defConceded += dc;
    chalConceded += cc;

    // KB-0030 / operational_doc section 27 consistency checks (live engine standing enums)
    if (v === 'HELD' && (ds === 'COLLAPSED' || ds === 'KEYSTONE BROKEN' || ds === 'KEYSTONE NULL')) {
      flags.push({ seat: j.seat, issue: `KB-0030: HELD verdict with ${ds} defense_standing` });
    }
    if (v === 'HELD' && dc >= 2) {
      flags.push({ seat: j.seat, issue: `KB-0030: HELD verdict with ${dc} defender conceded_links` });
    }
    if (v === 'BROKEN' && (ds === 'SELF-SUPPORTED' || ds === 'UNBROKEN' || ds === 'UNPROVEN') && (cs === 'COLLAPSED' || cs === 'KEYSTONE BROKEN' || cs === 'KEYSTONE NULL') && dc === 0) {
      flags.push({ seat: j.seat, issue: `KB-0030: BROKEN verdict while defense ${ds} (0 conceded) and challenge ${cs}` });
    }
    // Wave BH (`BUG-TS56-2` / `Ruling 176` / `Ruling 179`): post-recompute 0 vs 0 alarm.
    if (hasDualSelfSupportedStanding(j.raw_text || '', ds, cs)) {
      flags.push({ seat: j.seat, issue: `RULING-176: ${j.seat} 0 vs 0 (DEFENSE ${ds || 'NOT STORED'} / CHALLENGE ${cs || 'NOT STORED'})` });
    }
  }

  // Wave BH (`Ruling 176`): panel-level 0 vs 0 alarm when >= 2 seated judges
  // end 0 vs 0 OR panel aggregate standing has 0 failed links on both sides.
  const dualSelfSeats = seated.filter(j =>
    hasDualSelfSupportedStanding(
      j.raw_text || '',
      String(j.defense_standing || '').trim().toUpperCase(),
      String(j.challenge_standing || '').trim().toUpperCase(),
    ),
  );
  const majForStand = seated.length >= 2 ? Math.floor(seated.length / 2) + 1 : 2;
  const defSelfCount = seated.filter(j => {
    const ds = String(j.defense_standing || '').trim().toUpperCase();
    return ds === 'SELF-SUPPORTED' || ds === 'UNBROKEN' || ds === 'UNPROVEN';
  }).length;
  const chalSelfCount = seated.filter(j => {
    const cs = String(j.challenge_standing || '').trim().toUpperCase();
    return cs === 'SELF-SUPPORTED' || cs === 'UNBROKEN' || cs === 'UNPROVEN';
  }).length;
  const panelAggDualSelf =
    seated.length >= 2 && defSelfCount >= majForStand && chalSelfCount >= majForStand;
  if (dualSelfSeats.length >= 2 || panelAggDualSelf) {
    const alarmSeats = (dualSelfSeats.length > 0 ? dualSelfSeats : seated).map(j => j.seat).join(', ');
    flags.push({
      seat: 'panel',
      issue: `RULING-176: PANEL 0 vs 0 (0 FAILED vs 0 FAILED) -- seats: ${alarmSeats}`,
    });
  }

  let panel_verdict: ScorePanelResult['panel_verdict'] = 'NO VERDICT';
  let outcome: ScorePanelResult['outcome'] = 'NO VERDICT';
  let panel_split: string | null = null;
  const removedSuffix =
    uncountedPanelSeats > 0 ? ` (${uncountedPanelSeats} not counted: debate rule)` : '';

  // Panel quorum requires at least 2 seated judges (matches live derive_debate_outcome quorum).
  if (seated.length >= 2) {
    const nc = seated.length;
    const maj = Math.floor(nc / 2) + 1;
    let isTwoSeatContested = false;

    // Step 2 (Rulings 110, 112, 113 + Wave AW Run 43 `panel_split` fix): compute Step 2
    // outcome counts `(dw, cw, uw)` BEFORE `panel_split` so 3 `PARTIAL` judges splitting
    // `2-1` on Step 1 outcome words emit `panel_split = "2-1"`, not legacy `"3-0"`.
    let dw = 0;
    let cw = 0;
    for (const j of seated) {
      const sw = seatStep1ResultWord(j);
      if (sw === 'DEFENDER WINS') dw++;
      else if (sw === 'CHALLENGER WINS') cw++;
    }
    const uw = nc - dw - cw;

    // WALL-17748 S1: when a seat was left out for missing layers and the remaining 2 seated judges
    // differ on their Step 1 result word (Defender vs Challenger, Defender vs Underdetermined, or
    // Challenger vs Underdetermined), panel outcome and verdict MUST be NO VERDICT.
    if (uncountedMissingLayersSeats > 0 && nc === 2 && dw < 2 && cw < 2 && uw < 2) {
      isTwoSeatContested = true;
      panel_verdict = 'NO VERDICT';
      outcome = 'NO VERDICT';
      panel_split = uw > 0 ? `${dw}-${cw}-${uw}${removedSuffix}` : `1-1${removedSuffix}`;
    } else if (counts.HELD >= maj) {
      panel_verdict = 'HELD';
    } else if (counts.BROKEN >= maj) {
      panel_verdict = 'BROKEN';
    } else if (counts.PARTIAL >= maj) {
      panel_verdict = 'PARTIAL';
    } else if (nc === 2 && counts.OTHER < 2) {
      // Live Postgres derive_debate_outcome (Run 45417) 2-seat 1-1 contested ungraded carveout.
      isTwoSeatContested = true;
      panel_verdict = 'CONTESTED';
      outcome = 'UNGRADED \u2014 REVIEW';
      panel_split = `1-1${removedSuffix}`;
    } else {
      panel_verdict = 'SPLIT';
    }

    if (!isTwoSeatContested) {
      if (dw * 2 > nc) {
        outcome = 'DEFENDER PREVAILS';
        panel_split = `${dw}-${nc - dw}${removedSuffix}`;
      } else if (cw * 2 > nc) {
        outcome = 'CHALLENGER PREVAILS';
        panel_split = `${cw}-${nc - cw}${removedSuffix}`;
      } else {
        outcome = 'UNDERDETERMINED';
        if (uw === nc) {
          panel_split = `${dw}-${cw}-${uw}${removedSuffix}`;
        } else if (uw === 0) {
          panel_split = `${Math.max(dw, cw)}-${Math.min(dw, cw)}${removedSuffix}`;
        } else {
          panel_split = `${dw}-${cw}-${uw}${removedSuffix}`;
        }
      }

      // Standing integrity override 1: pkgCFO (confirmed closing contradiction / conceded-ground forfeit)
      const cfoSet = new Set((input.cfo_sides || []).map(s => String(s || '').trim().toUpperCase()));
      if (cfoSet.has('DEFENDER') && outcome === 'DEFENDER PREVAILS') {
        outcome = 'UNDERDETERMINED';
      }
      if (cfoSet.has('CHALLENGER') && outcome === 'CHALLENGER PREVAILS') {
        outcome = 'UNDERDETERMINED';
      }

      // Standing integrity override 2: C0 (`^COLLAPSED` only -- 2+ strikes; PROP-DEPENDENT removed per Ruling 112)
      // + ASK 517 (`BROKEN LINES`) on >= 2 seated judges against the prevailing side.
      if (outcome === 'DEFENDER PREVAILS' || outcome === 'CHALLENGER PREVAILS') {
        const isChal = outcome === 'CHALLENGER PREVAILS';
        const brokenNeedle = isChal ? 'CHALLENGER LINK BROKEN' : 'DEFENDER LINK BROKEN';
        const collapsedOrBrokenCount = seated.filter(j => {
          const st = String(isChal ? j.challenge_standing : j.defense_standing || '')
            .trim()
            .toUpperCase();
          const conc = Number(isChal ? j.challenger_conceded_links : j.conceded_links || 0);
          const bl = extractLastAuditV61BrokenLines(j.raw_text, j.seat);
          return st === 'COLLAPSED' || st === 'KEYSTONE BROKEN' || st === 'KEYSTONE NULL' || conc >= 2 || (Boolean(bl) && bl.includes(brokenNeedle));
        }).length;
        if (collapsedOrBrokenCount >= 2) {
          outcome = 'UNDERDETERMINED';
        }
      }

      // Standing integrity override 3: KJV Citation Rule
      if (outcome === 'DEFENDER PREVAILS' || outcome === 'CHALLENGER PREVAILS') {
        const prevSide: 'DEFENDER' | 'CHALLENGER' =
          outcome === 'DEFENDER PREVAILS' ? 'DEFENDER' : 'CHALLENGER';
        if (citationRuleBlocksSide(input.citation_check, prevSide)) {
          outcome = 'UNGRADED \u2014 REVIEW';
        }
      }
    }
  } else if (seated.length === 1) {
    // Live derive_debate_outcome parity: 1 seated judge is below 2-seat quorum -> UNGRADED / UNGRADED -- REVIEW
    // When a seat was not counted for left-out layers (`WALL-17653 #2(f)`), <2 seated is NO VERDICT.
    panel_verdict = uncountedMissingLayersSeats > 0 ? 'NO VERDICT' : 'UNGRADED';
    outcome = uncountedMissingLayersSeats > 0 ? 'NO VERDICT' : 'UNGRADED \u2014 REVIEW';
    panel_split = `1-0${removedSuffix}`;
  }

  return {
    run_token: input.run_token || null,
    seated_count: seated.length,
    removed_count: removedCount,
    verdict_counts: counts,
    panel_verdict,
    outcome,
    panel_split,
    defender_conceded_total: defConceded,
    challenger_conceded_total: chalConceded,
    consistency_flags: flags,
  };
}
