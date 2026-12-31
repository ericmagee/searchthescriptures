/**
 * WHY A LINK COUNTS AS FAILED, ON THE PRINTED SHEET (BUG-TS93-6, Walls 22237 D, 22238). A link has its own grade, and it
 * can fail by another ground: a break in a collision, a concede that is entered, a press that is not answered. The sheet
 * printed such a link as STANDS without a mark, and the judge's sentence on its result said the same. Code prints each
 * ground. It changes no grade, no count and no word of the judge. No page that a model reads holds these lines.
 */
import type { LedgerSide } from './verdict_ledger.ts';

type EnvMap = Record<string, string | undefined>;
const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: EnvMap } }).process?.env?.[name] ?? '').trim());

/** Each seat has its own setting. */
export const failedLinkShownOn = (side: LedgerSide): boolean =>
  isOn(side === 'DEFENDER' ? 'FAILED_LINK_SHOWN_DEFENDER_ENABLED' : 'FAILED_LINK_SHOWN_CHALLENGER_ENABLED');
export const olderResultStatementMarkedOn = (): boolean => isOn('OLDER_RESULT_STATEMENT_MARKED_ENABLED');

/** A failed link with every ground beside its own grade. */
export interface FailedBy {
  id: string;
  /** The collisions that broke it. */
  broken_at?: string[];
  entered_conceded?: true;
  /** The verses whose press is not answered. */
  not_answered?: string[];
}

export function failedByOf(
  failedLinks: readonly string[],
  brokenAt: ReadonlyMap<string, string[]>,
  enteredConceded: ReadonlySet<string>,
  missed: ReadonlyMap<string, string[]>,
): FailedBy[] {
  return failedLinks
    .map(id => ({
      id,
      ...(brokenAt.get(id)?.length ? { broken_at: brokenAt.get(id)! } : {}),
      ...(enteredConceded.has(id) ? { entered_conceded: true as const } : {}),
      ...(missed.get(id)?.length ? { not_answered: missed.get(id)! } : {}),
    }))
    .filter(f => Object.keys(f).length > 1);
}

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();
const find = (list: readonly FailedBy[] | undefined, id: string): FailedBy | undefined => (list || []).find(f => f.id === up(id));

/** The marks beside the grade of a link. An entered concede has its own mark already. */
export function failedLinkMarks(list: readonly FailedBy[] | undefined, id: string): string {
  const f = find(list, id);
  return (
    (f?.broken_at ? ` [BROKEN AT ${f.broken_at.join(', ')}: IT COUNTS AS FAILED]` : '') +
    (f?.not_answered ? ` [PRESS NOT ANSWERED AT ${f.not_answered.join(', ')}: IT COUNTS AS FAILED]` : '')
  );
}

const STANDING_GRADES = ['STANDS', 'NARROWED_SPARED'];

/** The line before the judge's sentence, only for failed links whose own grade still stands. */
export function resultByTheCountLine(
  links: ReadonlyArray<{ side: LedgerSide; id: string; status: string; is_keystone?: boolean }> | null | undefined,
  failed: { DEFENDER?: readonly FailedBy[]; CHALLENGER?: readonly FailedBy[] },
): string | null {
  const said = (links || []).flatMap(l => {
    const f = STANDING_GRADES.includes(up(l.status)) ? find(failed[l.side], l.id) : undefined;
    if (!f) return [];
    const grounds = [
      ...(f.broken_at ? [`BROKEN AT ${f.broken_at.join(', ')}`] : []),
      ...(f.entered_conceded ? ['ENTERED CONCEDED'] : []),
      ...(f.not_answered ? [`PRESS NOT ANSWERED AT ${f.not_answered.join(', ')}`] : []),
    ];
    return [`${l.side} ${f.id}${l.is_keystone ? ' (KEYSTONE)' : ''} FAILED, ${grounds.join(' AND ')}`];
  });
  return said.length > 0 ? `BY THE COUNT: ${said.join('; ')}.` : null;
}

/** The sentence of Reconsideration is marked older once Final Oversight has brought a later one that the sheet took. */
export function olderMarkAfter(
  recon: string | undefined,
  given: string | undefined,
  onSheet: string | undefined,
): { recon_result_statement_older?: true } {
  return olderResultStatementMarkedOn() && recon && given && onSheet === given && given !== recon ? { recon_result_statement_older: true } : {};
}
