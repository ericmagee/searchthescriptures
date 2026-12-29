/**
 * What a seat's own record of count rules holds. Each seat has its record in its own file (`count_rules_defender.ts`,
 * `count_rules_challenger.ts`), written out whole. The count and the link summary read the record of the seat they count,
 * and no rule for one seat is read from the record of the other (operator, 12-29: Walls 20904 C, 20924 2, 20926 B 2).
 */
import type { LedgerCollisionEntry, LedgerSide } from './verdict_ledger.ts';

export interface SeatCountRules {
  readonly side: LedgerSide;
  /** The grade of a collision that breaks a link of this seat, and the link of this seat that a collision names. */
  readonly brokenGrade: string;
  readonly linkOf: (c: Pick<LedgerCollisionEntry, 'def_link' | 'chal_link'>) => string | null | undefined;
  /** What each status of a link counts as. A status that is not named here counts as nothing. */
  readonly countsAs: Readonly<Record<string, 'unfooted' | 'conceded' | 'narrowed'>>;
  /** Links narrowed and spared at no cost; each one more counts as a failed link. */
  readonly narrowingsAllowed: number;
  /** The number of failed links that fails the chain. */
  readonly failedLinksThatFailTheChain: number;
  /** Grades that leave a press undecided, and grades that leave the sheet unfinished ('' is no grade at all). */
  readonly undecidedGrades: readonly string[];
  readonly unfinishedGrades: readonly string[];
  /** Whether a keystone on its own line (CK) that repeats a failed numbered link is counted once with it. */
  readonly ownKeystoneLineCountsOnce: boolean;
}

const token = (g: unknown): string => String(g || '').trim().toUpperCase().replace(/\s+/g, '_');
export const isUnfinishedGrade = (rules: SeatCountRules, g: unknown): boolean => rules.unfinishedGrades.includes(token(g));
export const isOpenGrade = (rules: SeatCountRules, g: unknown, notEnteredNoLayers?: boolean): boolean =>
  notEnteredNoLayers === true || rules.undecidedGrades.includes(token(g)) || isUnfinishedGrade(rules, g);
