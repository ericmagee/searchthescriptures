import { ContractError } from '../core/contracts.ts';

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
}

export interface ScorePanelInput {
  run_token?: string;
  judgments: PanelSeatScoreInput[];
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

function extractKeystoneStateFromRaw(rawText: string | null | undefined): string | null {
  const txt = String(rawText || '').replace(/[*_`]+/g, '');
  if (!txt) return null;
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/^[\s\-\u2022>#]+/, '').trim();
    const m = line.match(
      /^KEYSTONE\s*:\s*D\d+(?:\s+vs\.?\s+C\d+)?(?:\s*\([^)]*\))?\s*(?:(?:--|\u2014|\u2013|-|:)\s*|\s+)(STANDS|BROKEN|WITHDRAWN|UNDERDETERMINED)\b/i,
    );
    if (m) return m[1].toUpperCase();
  }
  return null;
}

/**
 * Wave AR (`Rulings 110, 112, 113`) + Wave AS (`Ruling 118`, `WALL-15813/15814`): Step 1 per-seat outcome word.
 * Uses authoritative `engine_result_word` when supplied; otherwise falls back to exact Step 1
 * link-survival rules (`HELD` or `PARTIAL` + positive `KEYSTONE: STANDS` when raw present + Defender not
 * collapsed + 0 defender broken -> `DEFENDER WINS`; `BROKEN` + positive keystone
 * `BROKEN`/`WITHDRAWN` when raw present + Challenger not collapsed + 0 challenger broken ->
 * `CHALLENGER WINS`; else `UNDERDETERMINED`). Fail-safe on NULL `challenge_standing` + NULL
 * `challenger_conceded_links` (never fabricates `CHALLENGER WINS`).
 */
function seatStep1ResultWord(j: PanelSeatScoreInput): 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' {
  const v = normVerdict(j.framework_verdict);
  const ew = normEngineWord(j.engine_result_word);
  if (ew !== null) {
    if (ew === 'CHALLENGER WINS' && v !== 'BROKEN') return 'UNDERDETERMINED';
    if (ew === 'DEFENDER WINS' && v !== 'HELD' && v !== 'PARTIAL') return 'UNDERDETERMINED';
    return ew;
  }
  const ds = String(j.defense_standing || '').trim().toUpperCase();
  const cs = String(j.challenge_standing || '').trim().toUpperCase();
  const dc = Number(j.conceded_links || 0);
  const cc = Number(j.challenger_conceded_links || 0);
  const bl = extractLastAuditV61BrokenLines(j.raw_text, j.seat);
  const hasDefBroken = bl.includes('DEFENDER LINK BROKEN');
  const hasChalBroken = bl.includes('CHALLENGER LINK BROKEN');
  const hasRaw = Boolean(String(j.raw_text || '').trim());
  const keyState = extractKeystoneStateFromRaw(j.raw_text);

  if (v === 'HELD' || v === 'PARTIAL') {
    const defCollapsed = ds === 'COLLAPSED' || dc >= 2;
    const keyOk = hasRaw ? keyState === 'STANDS' : true;
    return !defCollapsed && !hasDefBroken && keyOk ? 'DEFENDER WINS' : 'UNDERDETERMINED';
  }
  if (v === 'BROKEN') {
    const hasChallengeInfo =
      Boolean(cs) || (typeof j.challenger_conceded_links === 'number' && Number.isFinite(j.challenger_conceded_links));
    if (!hasChallengeInfo) return 'UNDERDETERMINED';
    const chalCollapsed = cs === 'COLLAPSED' || cc >= 2;
    const keyFailedPositively = hasRaw
      ? keyState === 'BROKEN' || keyState === 'WITHDRAWN'
      : true;
    return !chalCollapsed && !hasChalBroken && keyFailedPositively ? 'CHALLENGER WINS' : 'UNDERDETERMINED';
  }
  return 'UNDERDETERMINED';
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
    const nc = seated.length;
    const maj = Math.floor(nc / 2) + 1;
    let isTwoSeatContested = false;

    if (counts.HELD >= maj) {
      panel_verdict = 'HELD';
      panel_split = `${counts.HELD}-${nc - counts.HELD}${removedSuffix}`;
    } else if (counts.BROKEN >= maj) {
      panel_verdict = 'BROKEN';
      panel_split = `${counts.BROKEN}-${nc - counts.BROKEN}${removedSuffix}`;
    } else if (counts.PARTIAL >= maj) {
      panel_verdict = 'PARTIAL';
      panel_split = `${counts.PARTIAL}-${nc - counts.PARTIAL}${removedSuffix}`;
    } else if (nc === 2 && counts.OTHER < 2) {
      // Live Postgres derive_debate_outcome (Run 45417) 2-seat 1-1 contested ungraded carveout.
      isTwoSeatContested = true;
      panel_verdict = 'CONTESTED';
      outcome = 'UNGRADED \u2014 REVIEW';
      panel_split = `1-1${removedSuffix}`;
    } else {
      panel_verdict = 'SPLIT';
      panel_split = `${counts.HELD}-${counts.BROKEN}-${counts.PARTIAL + counts.OTHER}${removedSuffix}`;
    }

    if (!isTwoSeatContested) {
      // Step 2 (Rulings 110, 112, 113): uniform strict majority (> 50%, e.g. 2-of-3) across
      // ALL seated judges' Step 1 outcome words (`dw * 2 > nc`, `cw * 2 > nc`).
      let dw = 0;
      let cw = 0;
      for (const j of seated) {
        const sw = seatStep1ResultWord(j);
        if (sw === 'DEFENDER WINS') dw++;
        else if (sw === 'CHALLENGER WINS') cw++;
      }
      if (dw * 2 > nc) {
        outcome = 'DEFENDER PREVAILS';
      } else if (cw * 2 > nc) {
        outcome = 'CHALLENGER PREVAILS';
      } else {
        outcome = 'UNDERDETERMINED';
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
          return st === 'COLLAPSED' || conc >= 2 || (Boolean(bl) && bl.includes(brokenNeedle));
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
