/** What the reason of an "UNFOOTED_L4" shows of its ground, read in the form that each seat's own words ask for. Nothing here changes a grade. */
import type { LedgerLinkEntry, LedgerSide } from './verdict_ledger.ts';

export interface FootingNotShown { id: string; side: LedgerSide; lacks: string }

const TWO_LISTS = /^\W*SHOWN\s*:\s*([^;]*);\s*NOT SHOWN\s*:/i;

/** What the reason lacks, or null where the grade is not of ground (a) or shows it. A circular step is ground (b): its reason names itself so. */
export function footingLack(l: Pick<LedgerLinkEntry, 'status' | 'reason' | 'not_entered_no_layers'>): string | null {
  if (l.status !== 'UNFOOTED_L4' || l.not_entered_no_layers) return null;
  const reason = String(l.reason ?? '').replace(/[*_`]/g, '').trim();
  const lists = TWO_LISTS.exec(reason);
  if (!lists) return /\bcircular\b/i.test(reason) ? null : '`reason` does not begin with the two lists, SHOWN and NOT SHOWN';
  const shown = [...new Set([...lists[1].matchAll(/\bL(?:AYER )?\s*([1-3])\b/gi)].map(m => `L${m[1]}`))].sort();
  return shown.length < 2 ? null : `\`reason\` names ${shown.join(' and ')} under SHOWN, so the link is footed by that rule`;
}

export const footingsNotShown = (links: readonly LedgerLinkEntry[] | null | undefined, side: LedgerSide): FootingNotShown[] =>
  (links || []).flatMap(l => {
    const lacks = l?.side === side ? footingLack(l) : null;
    return lacks ? [{ id: l.id.trim().toUpperCase(), side, lacks }] : [];
  });
