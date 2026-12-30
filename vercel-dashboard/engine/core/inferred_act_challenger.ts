/**
 * THE CHALLENGER'S OWN RETURN AND VETO LINE where ground (c) on a Challenger link rests on an inferred act (words: Walls 21748 B 2 and 21762, 2; marks of
 * W1, W3, W4 and AG: 21763, 21764). The Defender has its own words in its own file: nothing here is read for a Defender link.
 */
import { inferredActLinks } from './inferred_act.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';
import type { LedgerLinkEntry } from './verdict_ledger.ts';

export const challengerInferredActOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('INFERRED_ACT_CHALLENGER_ENABLED', env);

/** It goes alone for such a link: the return for a missing row would ask the judge to complete a ground that this one bars (Wall 21752 B). */
export const challengerInferredActReturns = (links: readonly LedgerLinkEntry[] | null | undefined): Array<{ id: string; line: string }> =>
  (challengerInferredActOn() ? inferredActLinks(links, 'CHALLENGER') : []).map(id => ({
    id,
    line: `LINK ${id} of the Challenger is graded "UNFOOTED_L4" on ground (c), and ASSUMES names an inferred act. An inferred act, such as a begetting or a knowing, is never an ASSUMES. Give this link once more, whole, or grade it again, with its layers. This return asks for no particular grade.`,
  }));

/** The page of Final Oversight. */
export const CHALLENGER_INFERRED_ACT_VETO =
  'VETO an "UNFOOTED_L4" on ground (c) of a Challenger link whose ASSUMES names only what ground (c) says is not an ASSUMES, such as an inferred act (a begetting or a knowing).';
