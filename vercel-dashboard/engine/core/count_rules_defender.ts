/** THE DEFENDER'S OWN COUNT RULES. Read for a Defender link only; the other seat has its own file. */
import type { SeatCountRules } from './count_rules.ts';

export const DEFENDER_COUNT_RULES: SeatCountRules = {
  side: 'DEFENDER',
  brokenGrade: 'DEFENDER_LINK_BROKEN',
  linkOf: c => c.def_link,
  countsAs: { UNFOOTED_L4: 'unfooted', CONCEDED: 'conceded', NARROWED_SPARED: 'narrowed' },
  narrowingsAllowed: 2,
  failedLinksThatFailTheChain: 2,
  undecidedGrades: ['UNDERDETERMINED'],
  unfinishedGrades: ['', 'UNREADABLE', 'NOT_ENTERED'],
  // The Defender's keystone is one of its numbered links; it has no line of its own.
  ownKeystoneLineCountsOnce: false,
};
