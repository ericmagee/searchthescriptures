/**
 * The judges' new signed words: one finding, one grade, and an UNPROVEN side cannot win (order of Wall 19335).
 * Every sentence a model reads is taken by string from W1's page of the signed words (Commitments 7, 8, 17) and from
 * W4's list of the places that follow from it. One switch, OFF unless it is set; OFF changes no byte.
 */
const isOn = (v: unknown): boolean => /^(?:1|true|yes|on)$/i.test(String(v ?? '').trim());

/** The older break rule and Weigh First put other words in the same places: they never run beside this one. */
export function judgesNewSignedWordsEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  if (!isOn(e.JUDGES_NEW_SIGNED_WORDS_ENABLED)) return false;
  for (const other of ['BREAK_RULE_SIGNED_WORDS_ENABLED', 'JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED']) {
    if (isOn(e[other])) throw new Error(`JUDGES_NEW_SIGNED_WORDS_ENABLED and ${other} are both on: only one of them may run.`);
  }
  return true;
}

type Swap = readonly [out: string, into: string];

/** Commitment 7: how it is settled whether a link cannot agree (Wall 19540 A with 19542 B, md5 864d9659c05f7ec9e489910de241de34). */
export const TWO_QUESTIONS =
  "Whether a link cannot agree is settled by two questions, in this order, under the meaning I rule for the verse. First: does the verse speak of the one the link speaks about, and of the act or the state that the link affirms or denies of that one? A link or a verse that says no, every or only, or that gives a rule or a kind, speaks about each one that its words take in or shut out. A link that names one doer of an act is met by a verse that names another doer only where one alone can have done that act, or where the link or the verse shuts the other out. If the verse does not speak of that, it cannot break the link: the collision reads STANDS. Second, if it does: can the link and that meaning both be true? What the verse's own words and their laid grammar state, or another laid row states, a limit or an event among them, counts as it stands. A limit, a qualifier or a further event that no laid row states counts only where a side laid it in the debate as an inference that stands on at least two of the lower layers, shown, with the link from each to the inference, and those layers support it. I supply none myself (Commitment 2). If both can be true, the link agrees. If they cannot, or can only by something that does not count, it cannot agree. Wherever the collision reads STANDS, I ask also whether the link has lost a verse it stood on. In every case I quote the link's words, and the verse's words that carry the meaning. A weak answer by itself is no ground for a break. Where the verse's layers support two meanings alike, I ask both questions under each.";
const LEXICON_CUT = 'a meaning shown by cutting a lexicon line fails.';

/** Commitment 13, Draft 3 (the operator's card of 06:46 CST 12-26, file md5 c452548cd323a736fa2a90f89a39ec6f): a broken link is proved by the two questions, UNFOOTED_L4 by the count. */
export const COMMITMENT_13: Swap = [
  'Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate\'s quoted rows; bare assertions from convention ("cannot be reassigned", "cannot mean", or bare silence) without proved textual exclusion across those four layers are not grounds, for either side alike.',
  'Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must be proved across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate\'s quoted rows. For a broken link that proof is the answer to the two questions of Commitment 7: the link and the verse cannot both be true, or can only by something that does not count there. UNFOOTED_L4 is proved by the count of the lower layers that the link still has under Commitment 7 (or by circular footing), not by showing that the link is false. Bare assertions from convention ("cannot be reassigned", "cannot mean", or bare silence) without that proof are not grounds, for either side alike.',
];

/** Commitments 7, 8, 13 and 17. */
const SIGNED: readonly Swap[] = [
  [LEXICON_CUT, `${LEXICON_CUT} ${TWO_QUESTIONS}`],
  COMMITMENT_13,
  [
    'a link that agrees with all of them stands.',
    "a link that agrees with the meaning of every verse pressed there STANDS, also where the other side's link agrees with it: such a press has shown no fault in the link. I then name the meaning I ruled for each of those verses and quote the link's own words that agree with it.",
  ],
  [
    "A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with.",
    "A collision is UNDERDETERMINED only when the two shown meanings differ, the verse's own layers support each of them alike, and the pressed link agrees with one and, under the other, either cannot agree or loses the footing it showed at that verse. I then quote the words of the pressed verse that support each meaning, and I name the lower layer that is missing for a decision. Where the meaning I rule leaves the link unbroken but takes away a verse it stood on, that verse no longer counts for its [L4]. A block that loses its [L1] verse loses its [L2] and its [L3] with it, for there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2. I then count every lower layer the link still has in the record, not only those at this verse; several [L3] verses are one lower layer. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference; a link left with fewer is UNFOOTED_L4, whether it affirms or denies. The collision itself then reads STANDS: the verse does not break the link, it only no longer carries it. While the layers support the two meanings alike, the verse still counts and the collision stays open.",
  ],
  [
    'A break that leaves a laid step unmet is UNDERDETERMINED at most.',
    'A break that leaves a laid step unmet is not finished: I weigh that step, and then I grade the collision.',
  ],
  [
    'the linked argument the defender builds for the topic. Defeating',
    'the linked argument the defender builds for the topic, and keep its own chain unbroken, with no link of it left open. Defeating',
  ],
  [
    'A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links.',
    "A link fails in one of two ways: the other side shows that it cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and its own side shows no fit (Commitment 3); or its own side concedes it or leaves it without footing. Each narrowing after the second counts as one failed link. A chain breaks when its keystone is broken or conceded, or when two of its links fail, the defender's and the challenger's alike.",
  ],
  [
    'DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET',
    'DEFENSE STANDING not COLLAPSED [no more than one failed link], and no EXCLUSIVITY UNMET',
  ],
  [
    "the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).",
    "the defender's unbroken chain stands under this chain-breaking burden, and it wins when no link of it is left open; and LINK TALLY across P1..Pn records the collision-grade tally on the locked record. A chain that is not broken is not by that alone proven. The pressed link is left open when the press on it is proven and I grade the collision UNDERDETERMINED. A side that is not COLLAPSED and has a link left open is UNPROVEN. An UNPROVEN side cannot win, the defender and the challenger alike. Where neither side can win, the result is UNDERDETERMINED. I grade each collision by its verses and their layers, never to give a win or to take one away.",
  ],
  [
    'my grades and LINK TALLY FINAL line agree with it, and on an unbroken tied seat my WHICH HOLDS line is my deciding vote.',
    'my grades and LINK TALLY FINAL line agree with it. A side that is UNPROVEN is not named as the one that holds. Where neither side is proven, I say so.',
  ],
];

/** The live rule on the pages of the judges and the enforcers: its heading, ground (a), and the collisions. */
const HEADING: Swap = ['UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY', 'UNFOOTED_L4 & COLLISION BOUNDARY'];
const TAKEN_AWAY =
  ' A verse that the meaning you ruled at a pressed verse takes away does not count for it, and a block that loses its [L1] verse loses its [L2] and its [L3] with it. Count every lower layer the link still has in the record, not only those at this verse; several [L3] verses are one lower layer. Quote the words that take the verse away, and name the verse and its layer, in `reason`; your own `layers` for that grade show the ruling that takes it away, not the rows the link lost';
const COLLISIONS: Swap = [
  'Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").',
  'COLLISIONS are graded by Commitment 7. The pressed link "STANDS" when it agrees with the meaning that each pressed verse\'s own layers support; name that meaning. It is broken ("DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN") when it cannot agree with one of those meanings (settled by the two questions of Commitment 7) and each step of the answer laid there is met. That a verse does not state the link, or leaves an inferred act unstated, is no ground for a break, and no ground for "UNDERDETERMINED". Where the ruled meaning takes away a verse the link stood on, (a) is applied: rule the collisions before you grade the links, so that the link\'s grade there carries it.',
];
/** On a page asked in parts with the links first (W1, Wall 19728 C, P2-1). */
const LINKS_COME_FIRST = 'The links come first in this sheet: change the link in `changed` at the part of the collisions.';
const CHANGED_HERE = ' A link that loses a verse under (a) by a ruling of this part is changed here.';
const OVERSIGHT: Swap = [
  'that relies on mere non-statement rather than proved textual exclusion.',
  'that rests on silence alone, or whose layers do not show that the link cannot agree with the meaning ruled at the pressed verse.',
];
const ENGINE_COMPUTES: Swap = [' under the Ruling 185 symmetric matrix)', ')'];
const ALARM_NO_GROUND =
  ' The alarm is no ground for a grade: change one only by its verses and their layers, never to give a win or to take one away.';
/** The Reconsideration page says the same as the old Commitment 7; these are its new words, said to the judge. */
const RECON_STEP: Swap = [
  'A step left unmet makes the collision UNDERDETERMINED at most.',
  'A break that leaves a laid step unmet is not finished: weigh that step, and then grade the collision.',
];
/** The same page counts a layer only where its verse still stands (W1, Wall 19728 C, P2-2; the sets of a link, W4, Wall 19752 B). */
const RECON_STILL_STAND: Swap = [
  'Where two or more are shown, each with its link, ground (a) does not stand.',
  'Where two or more still stand, each with its link, ground (a) does not stand. A layer on a verse that is taken away under Commitment 7 does not stand, and a set of layers that loses its [L1] loses its [L2] and [L3] with it, and the other sets of the link stand. Where the grade rests on that, quote the words that take the verse away, and name the verse and its layer.',
];

/** At the end of the REASON RULE on the page of the judges (W4, Wall 19354 A 3 b). */
const OPEN_REASON =
  ' On an `UNDERDETERMINED` collision `reason` quotes the words of the pressed verse that support each meaning and names the missing layer. The quotes stand whole; the rest of `reason` has its 160 characters.';
const REASON_LENGTH: Swap = ['On these items `reason` field length MAX is 160 char.', 'On these items, outside any quotes required below, `reason` field length MAX is 160 char.'];

/** The opening over the grades left open, on the page of the one return (W1, Wall 19351 A 4). */
export const GRADES_LEFT_OPEN =
  'GRADES LEFT OPEN, sent back once. This is no defect of form. Rule each collision named below by Commitment 7. Its grade may change, or it may stay. Where your ruling changes the grade of a link, give that link as well, in the form required before, with its `layers`. Your other grades stay as given.';

/** Each text goes in once, at the place agreed, or the build stops: a swap that finds nothing is never passed over. */
function put(text: string, [out, into]: Swap): string {
  const parts = text.split(out);
  if (parts.length !== 2) throw new Error(`Signed words: the place was found ${parts.length - 1} times: ${out.slice(0, 80)}`);
  return parts.join(into);
}
const when = (text: string, ...swaps: readonly Swap[]): string => (judgesNewSignedWordsEnabled() ? swaps.reduce(put, text) : text);

/** `agreement` is the text the judge signs. A page that ends with it, as an enforcer's copy does, is served by the same words. */
export function signedWords(text: string, agreement: string): string {
  if (!judgesNewSignedWordsEnabled()) return text;
  if (!text.endsWith(agreement)) throw new Error('Signed words: the page does not end with the text that the judges sign.');
  return text.slice(0, text.length - agreement.length) + when(agreement, ...SIGNED);
}
export const liveRuleWords = (rule: string): string => {
  const groundB = '; or (b) CIRCULAR FOOTING:';
  const stop = /[.!?]["']?$/.test(rule.split(groundB)[0]) ? '' : '.';
  return when(rule, HEADING, [groundB, `${stop}${TAKEN_AWAY}${groundB}`], COLLISIONS);
};
export const silenceLeavesNothingOpen = (line: string, tick: '"' | '`'): string =>
  when(line, [
    `mere non-statement without proved textual contradiction or exclusion is ${tick}UNDERDETERMINED${tick}, not a break`,
    'that a verse does not state the link is no break, and by itself it leaves no collision open',
  ]);
export const oversightMeaningWords = (line: string): string => when(line, OVERSIGHT);
export const engineComputesWords = (line: string): string => when(line, ENGINE_COMPUTES);
export const reconStepWords = (page: string): string => when(page, RECON_STEP, RECON_STILL_STAND);
export const changedHereWords = (line: string): string => (judgesNewSignedWordsEnabled() ? line + CHANGED_HERE : line);
export const openReasonWords = (rule: string): string => (judgesNewSignedWordsEnabled() ? put(rule, REASON_LENGTH) + OPEN_REASON : rule);
export const linksComeFirst = (): string[] => (judgesNewSignedWordsEnabled() ? [LINKS_COME_FIRST] : []);
export const alarmWords = (line: string): string => (judgesNewSignedWordsEnabled() ? line + ALARM_NO_GROUND : line);

/**
 * A side with no failed link. Under the new words a side is UNPROVEN with one failed link too, so its count is read
 * beside the word; before them UNPROVEN always stood for none.
 */
export function noFailedLink(standing: unknown, failed?: unknown): boolean {
  const s = String(standing ?? '').trim().toUpperCase();
  return s === 'SELF-SUPPORTED' || (s === 'UNPROVEN' && !(judgesNewSignedWordsEnabled() && Number(failed) > 0));
}

/** An UNPROVEN side does not win, whatever word stands beside it. */
export const unprovenCannotWin = (standing: unknown): boolean =>
  judgesNewSignedWordsEnabled() && String(standing ?? '').trim().toUpperCase() === 'UNPROVEN';
