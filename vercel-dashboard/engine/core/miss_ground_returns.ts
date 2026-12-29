/** The one return on a "MISSES" whose ground is not shown, each seat by its own check in its own file. With no seat on, there is none. */
import { defenderMissesWithoutGround, defenderMissGroundLine, defenderMissGroundOn } from './miss_ground_defender.ts';
import { pressesOnDefenderLinks } from './missed_press_defender.ts';
import type { CanonicalChecklist, LedgerAnswerCheck } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
export interface MissGroundReturn { id: string; verse: string; line: string }

export function missGroundReturns(
  checks: readonly LedgerAnswerCheck[],
  checklist: Pick<CanonicalChecklist, 'pressed_verses'> | null | undefined,
  rounds: Rounds,
  sameVerse: (a: string, b: string) => boolean,
): MissGroundReturn[] {
  return defenderMissGroundOn()
    ? defenderMissesWithoutGround(checks, pressesOnDefenderLinks(checklist), rounds, sameVerse).filter(g => !g.not_on_link).map(g => ({ id: g.id, verse: g.verse, line: defenderMissGroundLine(g.id, g.verse, g.lacks) }))
    : [];
}
