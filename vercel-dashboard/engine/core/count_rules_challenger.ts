/** THE CHALLENGER'S OWN COUNT RULES. Read for a Challenger link only; the other seat has its own file. */
import type { SeatCountRules } from './count_rules.ts';

export const CHALLENGER_COUNT_RULES: SeatCountRules = {
  side: 'CHALLENGER',
  brokenGrade: 'CHALLENGER_LINK_BROKEN',
  linkOf: c => c.chal_link,
  countsAs: { UNFOOTED_L4: 'unfooted', CONCEDED: 'conceded', NARROWED_SPARED: 'narrowed' },
  narrowingsAllowed: 2,
  failedLinksThatFailTheChain: 2,
  undecidedGrades: ['UNDERDETERMINED'],
  unfinishedGrades: ['', 'UNREADABLE', 'NOT_ENTERED'],
  // The Challenger's keystone may stand on its own line CK beside the numbered links (WALL-19070 B 1, WALL-19081 point 3).
  ownKeystoneLineCountsOnce: true,
};
