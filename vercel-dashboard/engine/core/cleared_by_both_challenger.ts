/**
 * THE CHALLENGER'S OWN CLEARED-BY-BOTH RULE (`WALL-20828 D` / `WALL-20829 C` / `WALL-20830 B` /
 * `WALL-20836 A` / `WALL-20838 #1` / `WALL-20840` / `WALL-20860 B` / `WALL-20889 A` / Ruling 326).
 * When BOTH Dashboard readers clear an already-entered Challenger line in the SAME reading
 * (backup P2 `FLAG_FALSE_POSITIVE` AND admin P3 `WITHDRAW` on the same `step1_idx`), with valid
 * multi-word statements and valid layers on both clearing answers, and no card standing in
 * `adminStep2Kept` of the same side and class lies on any line of the entry:
 * - The Challenger entry stays in the ledger as `CLEARED_BY_BOTH_DASHBOARD_ADMINS` with `count: 0`,
 *   storing both statements and both layers.
 * - Cured entries (`WITHDRAWN`, `NARROWED`, `LAYERS_SHOWN`, `CORRECTED_BY_SIDE`), `ANSWERED`,
 *   `NOT_SHOWN`, `CLEARED_BY_BOTH_DASHBOARD_ADMINS`, and `ENTRY_MISMATCH` rows are never touched.
 * - One reader alone, missing statement, or missing/invalid layers clears nothing.
 * Nothing here touches any Defender entry or line.
 */
import { statementOf, statementText } from './decision_statements.ts';
import { hasValidDecisionLayers } from './readers_layers_rule.ts';
import { layerLinksText, type FourLayers } from './verdict_ledger.ts';
import {
  entriesOverlapSameLine,
  type BadTestimonyBackupAuditFlag,
  type BadTestimonyClass,
  type BadTestimonySendBackDecision,
  type BadTestimonyValidatedEntry,
  type Phase2ClearedByBothRecord,
  type Phase2LedgerEntry,
} from './bad_testimony_dashboard.ts';

export function isChallengerClearedByBoth(e: Pick<Phase2LedgerEntry, 'side' | 'status'>): boolean {
  return e.side === 'CHALLENGER' && e.status === 'CLEARED_BY_BOTH_DASHBOARD_ADMINS';
}

/**
 * Exact word-for-word line normalization for matching an already-entered Challenger ledger line when
 * both Dashboard readers clear it in the same reading (`WALL-20829 C`, `WALL-20836 A`).
 * For `CLASS 1`, strips a leading `[L4]` prefix before comparing word for word.
 */
export function normalizeChallengerLineForExactClearMatch(quote: unknown, cls?: string | null): string {
  let s = String(quote || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (String(cls || '').toUpperCase().trim() === 'CLASS 1') {
    s = s.replace(/^\[L4\][\s*:\-]*/i, '').trim();
  }
  return s.toLowerCase();
}

export function applyChallengerClearedByBothReaders(params: {
  ledger: Phase2LedgerEntry[];
  adminStep1Kept: BadTestimonyValidatedEntry[];
  adminStep2Kept?: BadTestimonyValidatedEntry[];
  p2Flags: BadTestimonyBackupAuditFlag[];
  p3Decisions: BadTestimonySendBackDecision[];
  afterRound: 2 | 3 | 4;
}): {
  ledger: Phase2LedgerEntry[];
  clearedNums: number[];
} {
  const { ledger, adminStep1Kept, adminStep2Kept, p2Flags, p3Decisions, afterRound } = params;
  if (!ledger.length || !adminStep1Kept.length || !p2Flags.length || !p3Decisions.length) {
    return { ledger, clearedNums: [] };
  }

  const adminByIdx = new Map<number, BadTestimonyValidatedEntry>();
  for (const e of adminStep1Kept) {
    if (e.side !== 'CHALLENGER') continue;
    adminByIdx.set(e.step1_idx, e);
  }
  if (adminByIdx.size === 0) {
    return { ledger, clearedNums: [] };
  }

  const p2ClearByIdx = new Map<number, BadTestimonyBackupAuditFlag>();
  for (const f of p2Flags) {
    if (f.flag_type !== 'FLAG_FALSE_POSITIVE') continue;
    if (f.evidence_verified === false) continue;
    if (!p2ClearByIdx.has(f.step1_idx)) {
      p2ClearByIdx.set(f.step1_idx, f);
    }
  }
  if (p2ClearByIdx.size === 0) {
    return { ledger, clearedNums: [] };
  }

  interface ClearCandidate {
    cls: BadTestimonyClass;
    normLine: string;
    record: Phase2ClearedByBothRecord;
  }
  const candidates: ClearCandidate[] = [];
  for (const dec of p3Decisions) {
    if (dec.action !== 'WITHDRAW') continue;
    const flag = p2ClearByIdx.get(dec.step1_idx);
    if (!flag) continue;
    const orig = adminByIdx.get(dec.step1_idx);
    if (!orig || orig.side !== 'CHALLENGER') continue;

    const backupStmt = statementText(flag.explanation) ?? statementOf(flag);
    const adminStmt = statementText(dec.rationale) ?? statementOf(dec);
    if (!backupStmt || !adminStmt) continue;

    const noVerseAllowed = orig.class !== 'CLASS 1';
    if (!hasValidDecisionLayers(flag.layers, noVerseAllowed)) continue;
    if (!hasValidDecisionLayers(dec.layers, noVerseAllowed)) continue;

    const normLine = normalizeChallengerLineForExactClearMatch(orig.quote, orig.class);
    if (!normLine) continue;

    candidates.push({
      cls: orig.class,
      normLine,
      record: {
        after_round: afterRound,
        reason_code: flag.reason_code || 'NOT_A_FAULT',
        backup_statement: backupStmt,
        admin_statement: adminStmt,
        backup_layers: flag.layers as FourLayers,
        admin_layers: dec.layers as FourLayers,
      },
    });
  }

  if (candidates.length === 0) {
    return { ledger, clearedNums: [] };
  }

  const clearedNums: number[] = [];
  const nextLedger = ledger.map(ex => {
    if (ex.side !== 'CHALLENGER') return ex;
    const isEligible =
      ex.status === 'OPEN' ||
      (ex.status === 'DISPUTED' && ex.dispute_kind === 'ANSWER_DISPUTED');
    if (!isEligible) return ex;
    const exNorm = normalizeChallengerLineForExactClearMatch(ex.quote, ex.class);
    if (!exNorm) return ex;
    const hit = candidates.find(c => c.cls === ex.class && c.normLine === exNorm);
    if (!hit) return ex;
    if (Array.isArray(adminStep2Kept) && adminStep2Kept.length > 0) {
      const entryLines = [ex.quote, ...(ex.laid_quotes || [])].filter(Boolean);
      const stillHeld = adminStep2Kept.some(
        k =>
          k.side === 'CHALLENGER' &&
          k.class === ex.class &&
          Boolean(k.quote) &&
          entriesOverlapSameLine(k.quote, entryLines),
      );
      if (stillHeld) return ex;
    }
    clearedNums.push(ex.num);
    return {
      ...ex,
      status: 'CLEARED_BY_BOTH_DASHBOARD_ADMINS' as const,
      dispute_kind: null,
      dispute_note: null,
      count: 0,
      cleared_by_both: hit.record,
    };
  });

  return { ledger: nextLedger, clearedNums };
}

export function challengerClearedByBothEntries(
  ledger: readonly Phase2LedgerEntry[] | null | undefined,
): Phase2LedgerEntry[] {
  return (ledger || []).filter(isChallengerClearedByBoth);
}

export function formatChallengerClearedByBothPageLines(entries: readonly Phase2LedgerEntry[]): string[] {
  const lines: string[] = [];
  for (const e of entries) {
    if (!isChallengerClearedByBoth(e)) continue;
    const laidStr = (e.laid_in_rounds || [e.round]).map(r => `[${r}]`).join(', ');
    const linkLabel = e.link_id ? `LINK ${e.link_id}` : 'NO LINK';
    lines.push(
      `[${e.round}] "${e.quote}" | ${e.class} | ${linkLabel} | laid in ${laidStr} | CLEARED BY BOTH DASHBOARD ADMINS | counts 0`,
    );
    if (e.cleared_by_both?.admin_statement) {
      lines.push(`First Dashboard admin: ${e.cleared_by_both.admin_statement}`);
    }
    if (e.cleared_by_both?.backup_statement) {
      lines.push(`Second Dashboard admin: ${e.cleared_by_both.backup_statement}`);
    }
  }
  return lines;
}

function normalizeChallengerClearedLayerLinks(ly: FourLayers): FourLayers {
  if (!ly.links || typeof ly.links === 'string') return ly;
  const text = layerLinksText(ly.links);
  return { ...ly, links: text || undefined };
}

export function formatChallengerClearedByBothTranscriptLines(
  e: Phase2LedgerEntry,
  formatLayers: (ly: FourLayers) => string,
): string[] {
  if (!isChallengerClearedByBoth(e)) return [];
  const lines: string[] = ['  - **Status note:** CLEARED BY BOTH DASHBOARD ADMINS (counts 0)'];
  if (e.cleared_by_both?.admin_statement) {
    lines.push(`  - **First Dashboard admin:** ${e.cleared_by_both.admin_statement}`);
  }
  if (e.cleared_by_both?.backup_statement) {
    lines.push(`  - **Second Dashboard admin:** ${e.cleared_by_both.backup_statement}`);
  }
  if (e.cleared_by_both?.admin_layers) {
    lines.push(
      `  - **First Dashboard admin clearing layers:** ${formatLayers(normalizeChallengerClearedLayerLinks(e.cleared_by_both.admin_layers))}`,
    );
  }
  if (e.cleared_by_both?.backup_layers) {
    lines.push(
      `  - **Second Dashboard admin clearing layers:** ${formatLayers(normalizeChallengerClearedLayerLinks(e.cleared_by_both.backup_layers))}`,
    );
  }
  return lines;
}

export function challengerClearedStudentSecondLine(e: Phase2LedgerEntry): string {
  const stmts = [
    e.cleared_by_both?.admin_statement ? `First Dashboard admin: ${e.cleared_by_both.admin_statement}` : '',
    e.cleared_by_both?.backup_statement ? `Second Dashboard admin: ${e.cleared_by_both.backup_statement}` : '',
  ].filter(Boolean);
  return stmts.length > 0
    ? `CLEARED BY BOTH DASHBOARD ADMINS. ${stmts.join(' ')}`
    : 'CLEARED BY BOTH DASHBOARD ADMINS';
}
