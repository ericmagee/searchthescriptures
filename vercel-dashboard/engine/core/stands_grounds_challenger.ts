/**
 * THE CHALLENGER'S OWN WORDS for a link graded "STANDS": how it passes each ground of "UNFOOTED_L4" (words: Walls 21738, 21741, 21756 C; marks of W1, W3,
 * W4 and AG: 21757, 21759, 21764). The Defender has its own words in its own file: nothing here is read for a Defender link.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const challengerStandsGroundsOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('STANDS_GROUNDS_CHALLENGER_ENABLED', env);

const AT_C = 'On (c) it names each fact about a person, house, time or act that the link takes as given, and quotes the words laid that give that fact under (c) (a row, the grant of the Defender, or the [L4] of that side that draws it), or writes "takes none". An inferred act, such as a begetting or a knowing, is never such a fact, and neither is anything else that ground (c) says is not an ASSUMES. ';
/** `c`: ground (c) stands on the page for this side. */
export const challengerStandsGroundsWords = (c: boolean): string =>
  `On a Challenger link graded "STANDS", \`statement\`, or \`reason\` where the link gives one, says how the link passes each of the grounds ${c ? '(a), (b) and (c)' : '(a) and (b)'} of "UNFOOTED_L4", from the words and rows in \`layers\`. ${c ? AT_C : ''}The 160 characters for \`reason\` do not count these words. This asks for no particular grade.`;

export const challengerStandsGroundsLine = (id: string, unnamed: string): string =>
  `LINK ${id} of the Challenger is graded "STANDS", and ${unnamed ? `neither \`statement\` nor \`reason\` says how it passes ${unnamed} of "UNFOOTED_L4"` : 'on ground (c) it neither quotes the words that give the fact it names nor writes "takes none"'}. Give this link once more, whole, or grade it again, with its layers. This return asks for no particular grade.`;
