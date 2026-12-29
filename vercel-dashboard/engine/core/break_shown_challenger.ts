/**
 * THE CHALLENGER'S OWN RULE on a break by meaning (Commitments 3 and 7; Walls 20947, 20948, 20952, 20955 B). A judge that graded an answer
 * of the Challenger "MEETS" may still break the Challenger link at that verse, where the sheet shows that the link cannot agree with the meaning
 * pressed. A break that does not show it is asked for once; then it stands on the sheet and fails no link. The Defender has its own
 * rule in its own file: nothing here is read for a Defender link.
 */
import { breaksNotShown, type BreakNotShown } from './break_shown.ts';
import { CHALLENGER_BREAK_SHOWN_SWITCH, missGroundSwitchOn } from './miss_ground_field.ts';
import { undecidedPressesFinalEnabled } from './undecided_switch.ts';
import type { PressOnLink, VerdictLedger } from './verdict_ledger.ts';

export const challengerBreakShownOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn(CHALLENGER_BREAK_SHOWN_SWITCH, env) && undecidedPressesFinalEnabled(env);

const RULE =
  'A CHALLENGER LINK THAT CANNOT AGREE WITH A PRESSED VERSE. On a Challenger link, "contradict or exclude the link" and "textual exclusion" mean what Commitment 3 says: "If a debater\'s link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, the link fails". This holds also where the Challenger answered the verse. "MEETS" says that the answer took up the press, not that the link agrees with the verse; "UNDERDETERMINED" on another link leaves open that press, not this one. So FOOTING NON-CONTRADICTION bars no break of a Challenger link that shows this. By Commitment 7 such a break "must meet each step of the answer laid at that point": ';
const LIMITS =
  'Where the Challenger laid a meaning under which the link agrees with the verse, say from the words of a laid row why that meaning cannot stand. That the other meaning is open too is no break. You weigh only the meaning the debaters show, and add none of your own. The wording of one verse alone never decides a link. That no verse states the link, or that its lower layers do not establish it, is never a ground.';

/** What each reader reads; the judges have `why_not_fit` and `rows_answered`, the Central Enforcer has `reason`, Final Oversight only approves or vetoes. */
export const CHALLENGER_BREAK_WORDS = {
  judge: `${RULE}\`why_not_fit\` quotes the meaning that the link cannot agree with and meets each of those steps by ROWS OF A BREAK, and \`rows_answered\` names each verse that the Challenger laid in its answers to the pressed verse, and to any other [L1] verse on which the break stands. ${LIMITS}`,
  enforcer: `${RULE}\`reason\` quotes the meaning that the link cannot agree with and meets each of those steps by ROWS OF A BREAK. ${LIMITS}`,
  oversight:
    'THE BREAK OF A CHALLENGER LINK AT A VERSE THAT THE CHALLENGER ANSWERED. By Commitment 3 a link fails where it "cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers", also where the answer to that verse is graded "MEETS". By Commitment 7 the break "must meet each step of the answer laid at that point". APPROVE a break of a Challenger link whose `why_not_fit` quotes the meaning that the link cannot agree with and meets each of those steps, and says from the words of a laid row why the meaning under which the Challenger makes the link agree cannot stand. VETO one that does not, or that rests on the wording of one verse alone, on a meaning no debater showed, or on this, that no verse states the link or that its lower layers do not establish it. Neither the grade "MEETS" at that verse nor "UNDERDETERMINED" at it on another link is a ground for a VETO.',
};

export const challengerBreakNotShownLine = (b: BreakNotShown): string =>
  `COLLISION ${b.id} breaks the Challenger link ${b.link} at ${b.at}, and does not show the break: ${b.lacks.join('; ')}. Give this collision once more, whole, or grade it again by Commitment 7, with its layers. This return asks for no particular grade.`;

/** Each break of a Challenger link at a verse whose answer is graded "MEETS" that does not show what the rule above asks. */
export const challengerBreaksNotShown = (ledger: Pick<VerdictLedger, 'links' | 'answer_checks' | 'collisions'>, rounds: Record<string, string | null | undefined>, noGround?: readonly string[], presses?: readonly PressOnLink[]): BreakNotShown[] =>
  breaksNotShown(ledger, rounds, 'CHALLENGER', noGround, presses);
