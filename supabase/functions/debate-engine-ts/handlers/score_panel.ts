import { ContractError } from '../core/contracts.ts';

export interface PanelSeatScoreInput {
  seat: string;
  framework_verdict: string;
  defense_standing: string;
  challenge_standing: string;
  conceded_links: number;
  challenger_conceded_links: number;
  /**
   * Optional per-seat `[AUDIT v61] WORD` / `rd386` derived outcome word.
   * Callers should supply `engine_result_word` from `parse_judgment` so `HELD` KB-0030
   * ties (e.g. `0v0` `SELF-SUPPORTED` vs `SELF-SUPPORTED`) derive `UNDERDETERMINED` accurately.
   */
  engine_result_word?: string | null;
  removed?: boolean;
}

export interface ScorePanelInput {
  run_token?: string;
  judgments: PanelSeatScoreInput[];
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

/**
 * Live `LIB[1286]` `rd386` / `ASK 404` (ruling 494) per-seat outcome word for BROKEN seats:
 * `BROKEN` yields `CHALLENGER WINS` only when `challenge_standing === 'SELF-SUPPORTED'`
 * (and not overridden to `UNDERDETERMINED` by `engine_result_word`); otherwise `UNDERDETERMINED`.
 */
function seatBrokenYieldsChallengerWin(j: PanelSeatScoreInput): boolean {
  const ew = normEngineWord(j.engine_result_word);
  if (ew !== null) return ew === 'CHALLENGER WINS';
  const cs = String(j.challenge_standing || '').trim().toUpperCase();
  return cs === 'SELF-SUPPORTED';
}

/**
 * Live `LIB[1286]` `rd386` + Wave M Part B (`WALL-15080 3b & 4(i)` Option A) per-seat outcome word
 * for HELD seats:
 * - When `engine_result_word` is supplied (authoritative `ert386`/`rd386` output), requires
 *   `'DEFENDER WINS'` (so Option A `c > d` Commitment 17 mismatches, `BAR` overrides, and
 *   missing `WHICH HOLDS: DEFENDER` seats stay `UNDERDETERMINED`; `HELD` seats never yield
 *   `CHALLENGER WINS`, preserving `ASK 586` Keystone Lock & `ASK 488`).
 * - When `engine_result_word` is omitted, an unbroken `0v0` `SELF-SUPPORTED` vs `SELF-SUPPORTED`
 *   `HELD` seat yields `DEFENDER WINS` (`true`), while `ds !== 'SELF-SUPPORTED'` or `dc > 0 && dc >= cc`
 *   (e.g. `1v1` `PROP-DEPENDENT` tie) still yields `UNDERDETERMINED` (`false`).
 */
function seatHeldYieldsDefenderWin(j: PanelSeatScoreInput): boolean {
  const ew = normEngineWord(j.engine_result_word);
  if (ew !== null) return ew === 'DEFENDER WINS';
  const ds = String(j.defense_standing || '').trim().toUpperCase();
  const cs = String(j.challenge_standing || '').trim().toUpperCase();
  const dc = Number(j.conceded_links || 0);
  const cc = Number(j.challenger_conceded_links || 0);
  if (ds && ds !== 'SELF-SUPPORTED') return false;
  if (dc > 0 && dc >= cc) return false;
  // Unbroken 0v0 HELD (SELF-SUPPORTED vs SELF-SUPPORTED) yields DEFENDER WINS under Wave M Part B
  // Option A + Commitment 8 chain-breaking burden (WALL-15080 3b & 4(i)); non-SELF-SUPPORTED or
  // dc > 0 symmetric ties remain UNDERDETERMINED above.
  if (ds === 'SELF-SUPPORTED' && cs === 'SELF-SUPPORTED' && dc === 0 && cc === 0) return true;
  return true;
}

export function runScorePanel(input: ScorePanelInput): ScorePanelResult {
  if (!input || !Array.isArray(input.judgments)) {
    throw new ContractError(422, 'INVALID_INPUT', 'judgments array is required');
  }

  const seated = input.judgments.filter(j => j && j.removed !== true);
  const removedCount = input.judgments.length - seated.length;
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
    if (v === 'HELD' && ds === 'COLLAPSED') {
      flags.push({ seat: j.seat, issue: 'KB-0030: HELD verdict with COLLAPSED defense_standing' });
    }
    if (v === 'HELD' && dc >= 2) {
      flags.push({ seat: j.seat, issue: `KB-0030: HELD verdict with ${dc} defender conceded_links` });
    }
    if (v === 'BROKEN' && ds === 'SELF-SUPPORTED' && cs === 'COLLAPSED' && dc === 0) {
      flags.push({ seat: j.seat, issue: 'KB-0030: BROKEN verdict while defense SELF-SUPPORTED (0 conceded) and challenge COLLAPSED' });
    }
  }

  let panel_verdict: ScorePanelResult['panel_verdict'] = 'NO VERDICT';
  let outcome: ScorePanelResult['outcome'] = 'NO VERDICT';
  let panel_split: string | null = null;
  const removedSuffix = removedCount > 0 ? ` (${removedCount} not counted: debate rule)` : '';

  // Panel quorum requires at least 2 seated judges (matches live derive_debate_outcome quorum).
  if (seated.length >= 2) {
    const maj = Math.floor(seated.length / 2) + 1;
    if (counts.HELD >= maj) {
      panel_verdict = 'HELD';
      const defWins = seated.filter(
        j => normVerdict(j.framework_verdict) === 'HELD' && seatHeldYieldsDefenderWin(j),
      ).length;
      outcome = defWins >= maj ? 'DEFENDER PREVAILS' : 'UNDERDETERMINED';
      panel_split = `${counts.HELD}-${seated.length - counts.HELD}${removedSuffix}`;
    } else if (counts.BROKEN >= maj) {
      panel_verdict = 'BROKEN';
      const chalWins = seated.filter(
        j => normVerdict(j.framework_verdict) === 'BROKEN' && seatBrokenYieldsChallengerWin(j),
      ).length;
      outcome = chalWins >= maj ? 'CHALLENGER PREVAILS' : 'UNDERDETERMINED';
      panel_split = `${counts.BROKEN}-${seated.length - counts.BROKEN}${removedSuffix}`;
    } else if (counts.PARTIAL >= maj) {
      panel_verdict = 'PARTIAL';
      const defWins = seated.filter(j => normEngineWord(j.engine_result_word) === 'DEFENDER WINS').length;
      const chalWins = seated.filter(j => normEngineWord(j.engine_result_word) === 'CHALLENGER WINS').length;
      outcome = defWins >= maj ? 'DEFENDER PREVAILS' : chalWins >= maj ? 'CHALLENGER PREVAILS' : 'UNDERDETERMINED';
      panel_split = `${counts.PARTIAL}-${seated.length - counts.PARTIAL}${removedSuffix}`;
    } else if (seated.length === 2 && counts.OTHER < 2) {
      // Live Postgres derive_debate_outcome (Run 45417): any 2-seat 1-1 disagreement across the
      // closed set ['HELD', 'PARTIAL', 'BROKEN'] yields CONTESTED / UNGRADED -- REVIEW / 1-1.
      panel_verdict = 'CONTESTED';
      outcome = 'UNGRADED \u2014 REVIEW';
      panel_split = `1-1${removedSuffix}`;
    } else {
      panel_verdict = 'SPLIT';
      outcome = 'SPLIT';
      panel_split = `${counts.HELD}-${counts.BROKEN}-${counts.PARTIAL + counts.OTHER}${removedSuffix}`;
    }
  } else if (seated.length === 1) {
    // Live derive_debate_outcome parity: 1 seated judge is below 2-seat quorum -> UNGRADED / UNGRADED -- REVIEW
    panel_verdict = 'UNGRADED';
    outcome = 'UNGRADED \u2014 REVIEW';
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
