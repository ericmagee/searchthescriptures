/** The one return on a "MISSES" whose ground is not shown, each seat by its own check in its own file. With no seat on, there is none. */
import { defenderMissesWithoutGround, defenderMissGroundLine, defenderMissGroundOn } from './miss_ground_defender.ts';
import { challengerMissesWithoutGround, challengerMissGroundLine, challengerMissGroundOn } from './miss_ground_challenger.ts';
import { pressesOnChallengerLinks } from './missed_press_challenger.ts';
import { pressesOnDefenderLinks } from './missed_press_defender.ts';
import { pressNotOnLink, type MissGround } from './miss_ground_field.ts';
import { standsShownOn } from './stands_shown.ts';
import type { CanonicalChecklist, LedgerAnswerCheck, LedgerSide } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
/** A "MISSES" that the judge itself says does not speak to its link fails nothing, so it is no case (b) for a press left open there. */
export const missOffItsLink = (a: { side: LedgerSide | null; grade: string; layers?: { miss_ground?: MissGround } | null }): boolean =>
  a.grade === 'MISSES' && pressNotOnLink(a.layers?.miss_ground) && ((a.side === 'DEFENDER' && defenderMissGroundOn()) || (a.side === 'CHALLENGER' && challengerMissGroundOn()));

export interface MissGroundReturn { id: string; verse: string; line: string; lacks: string[] }

/** What a lack is about, without the words quoted in it; of the verses left out, each is a lack of its own. */
const ROWS_LACK = /`rows_answered` does not name these verses.*?: (.*?)(?=\. Give this answer check once more|$)/;
const versesLeftOut = (text: string): string[] => (ROWS_LACK.exec(text)?.[1] ?? '').split(', ').filter(Boolean);
/**
 * Whether a check lacks something that no request before it named to this judge (Wall 22048 C). `asked`: every request of the engine in the
 * thread of that judge. Nothing here decides which words were withdrawn, and the condition on when a link fails is not touched.
 */
export function lacksNotNamedBefore(r: { id: string; lacks?: readonly string[] }, asked: readonly string[]): boolean {
  const lines = asked.flatMap(text => text.split(/(?=ANSWER CHECK )/)).filter(line => line.startsWith(`ANSWER CHECK ${r.id}, `) && line.includes('its ground is not shown: '));
  const verses = new Set(lines.flatMap(versesLeftOut));
  return (r.lacks || []).some(lack => {
    const rows = versesLeftOut(lack);
    if (rows.length > 0) return rows.some(v => !verses.has(v));
    const about = lack.split(/"| in ROUND /)[0];
    return !lines.some(line => line.includes(about));
  });
}

export function missGroundReturns(
  checks: readonly LedgerAnswerCheck[],
  checklist: Pick<CanonicalChecklist, 'pressed_verses'> | null | undefined,
  rounds: Rounds,
  sameVerse: (a: string, b: string) => boolean,
): MissGroundReturn[] {
  const defender = defenderMissGroundOn()
    ? defenderMissesWithoutGround(checks, pressesOnDefenderLinks(checklist), rounds, sameVerse).filter(g => !g.not_on_link).map(g => ({ id: g.id, verse: g.verse, line: defenderMissGroundLine(g.id, g.verse, g.lacks), lacks: g.lacks }))
    : [];
  const challenger = challengerMissGroundOn()
    ? challengerMissesWithoutGround(checks, pressesOnChallengerLinks(checklist), rounds, sameVerse).filter(g => !g.not_on_link).map(g => ({ id: g.id, verse: g.verse, line: challengerMissGroundLine(g.id, g.verse, g.lacks), lacks: g.lacks }))
    : [];
  return [...defender, ...challenger];
}

/**
 * A "MISSES" of the Central Enforcer by ground (c) that no judge gave is put before each judge once, where its ground is shown and `not_shown` names
 * what the side did not show (Walls 22097 D 2, 22101). The grade stays the judge's own. A seat whose words are off sends none.
 */
export function enforcerMissIsShown(
  item: { id: string; grade: string; layers?: { miss_ground?: MissGround } | null },
  checklist: Pick<CanonicalChecklist, 'pressed_verses'> | null | undefined,
  rounds: Rounds | null | undefined,
  sameVerse: (a: string, b: string) => boolean,
): boolean {
  const ground = item.layers?.miss_ground;
  if (!rounds || item.grade.trim().toUpperCase() !== 'MISSES' || ground?.case !== 'NOT FOOTED' || !ground.not_shown || pressNotOnLink(ground)) return false;
  const press = [...pressesOnDefenderLinks(checklist), ...pressesOnChallengerLinks(checklist)].find(p => p.id === item.id.trim().toUpperCase());
  if (!press || !standsShownOn(press.side)) return false;
  const check = { id: press.id, side: press.side, verse: press.verse, grade: 'MISSES', layers: { miss_ground: ground } } as unknown as LedgerAnswerCheck;
  return missGroundReturns([check], checklist, rounds, sameVerse).length === 0;
}
