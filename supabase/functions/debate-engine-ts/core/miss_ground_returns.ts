/** The one return on a "MISSES" whose ground is not shown, each seat by its own check in its own file. With no seat on, there is none. */
import { defenderMissesWithoutGround, defenderMissGroundLine, defenderMissGroundOn } from './miss_ground_defender.ts';
import { challengerMissesWithoutGround, challengerMissGroundLine, challengerMissGroundOn } from './miss_ground_challenger.ts';
import { pressesOnChallengerLinks } from './missed_press_challenger.ts';
import { pressesOnDefenderLinks } from './missed_press_defender.ts';
import { pressNotOnLink, type MissGround } from './miss_ground_field.ts';
import type { CanonicalChecklist, LedgerAnswerCheck, LedgerSide } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
/** A "MISSES" that the judge itself says does not speak to its link fails nothing, so it is no case (b) for a press left open there. */
export const missOffItsLink = (a: { side: LedgerSide | null; grade: string; layers?: { miss_ground?: MissGround } | null }): boolean =>
  a.grade === 'MISSES' && pressNotOnLink(a.layers?.miss_ground) && ((a.side === 'DEFENDER' && defenderMissGroundOn()) || (a.side === 'CHALLENGER' && challengerMissGroundOn()));

export interface MissGroundReturn { id: string; verse: string; line: string }

export function missGroundReturns(
  checks: readonly LedgerAnswerCheck[],
  checklist: Pick<CanonicalChecklist, 'pressed_verses'> | null | undefined,
  rounds: Rounds,
  sameVerse: (a: string, b: string) => boolean,
): MissGroundReturn[] {
  const defender = defenderMissGroundOn()
    ? defenderMissesWithoutGround(checks, pressesOnDefenderLinks(checklist), rounds, sameVerse).filter(g => !g.not_on_link).map(g => ({ id: g.id, verse: g.verse, line: defenderMissGroundLine(g.id, g.verse, g.lacks) }))
    : [];
  const challenger = challengerMissGroundOn()
    ? challengerMissesWithoutGround(checks, pressesOnChallengerLinks(checklist), rounds, sameVerse).filter(g => !g.not_on_link).map(g => ({ id: g.id, verse: g.verse, line: challengerMissGroundLine(g.id, g.verse, g.lacks) }))
    : [];
  return [...defender, ...challenger];
}
