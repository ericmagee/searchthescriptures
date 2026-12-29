/**
 * THE CHALLENGER'S OWN RULE on ground (a) of "UNFOOTED_L4" (Chapter 2; W3, Walls 20916 D 2 and 20968 B, C; W4, Wall 20921 B; 20969 A). The reason names
 * the lower layers whose link to the inference is shown and those whose link is not. A grade that does not, or that names two or more
 * as shown, is asked for once; then it stands on the sheet and fails no link. Ground (b), a circular step, is not touched. The
 * Defender has its own rule in its own file: nothing here is read for a Defender link.
 */
import { footingsNotShown, type FootingNotShown } from './footing_shown.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';
import type { LedgerLinkEntry } from './verdict_ledger.ts';

export const challengerFootingLinkOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('FOOTING_LINK_CHALLENGER_ENABLED', env);

const RULE =
  'THE LINK FROM A LAYER TO THE INFERENCE, ON A CHALLENGER LINK. Ground (a) of "UNFOOTED_L4" is this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4." A link from a layer to the inference is shown when the Challenger shows it once, in the link itself or in any later answer on it. That the lower layers do not establish the inference is never the reason, for Layer 4 is inference. The reason is that the link from a named layer to the inference is not shown. ';
const LIMIT = 'A link that is shown and disputed is no ground here: the dispute is weighed at the COLLISION of the verse pressed against it.';

/** The judges and the Central Enforcer grade with `reason`; Final Oversight only approves or vetoes. */
export const CHALLENGER_FOOTING_LINK_WORDS = {
  grade: `${RULE}\`reason\` begins "SHOWN: <the lower layers whose link to the inference is shown, or none>; NOT SHOWN: <the lower layers whose link is not shown>". Then it quotes the sentence of the Challenger where each missing link should stand, or says that there is none. With two or more layers under SHOWN the link is footed. ${LIMIT} The 160 characters for \`reason\` do not count the two lists and these quotes.`,
  oversight: `${RULE}APPROVE an "UNFOOTED_L4" of ground (a) on a Challenger link whose reason names fewer than two layers under SHOWN, rightly. VETO one with two or more under SHOWN, or where two or more lower layers with their links are shown (even if disputed), and one whose reason is that the lower layers do not establish the inference. ${LIMIT}`,
};

export const challengerFootingNotShownLine = (f: FootingNotShown): string =>
  `LINK ${f.id} of the Challenger is graded "UNFOOTED_L4" on ground (a), and ${f.lacks}. Give this link once more, whole, with both lists, or grade it again by the rule of Chapter 2, with its layers. This return asks for no particular grade.`;

/** Each Challenger link graded "UNFOOTED_L4" on ground (a) whose reason does not show that ground. */
export const challengerFootingsNotShown = (links: readonly LedgerLinkEntry[] | null | undefined): FootingNotShown[] => footingsNotShown(links, 'CHALLENGER');
