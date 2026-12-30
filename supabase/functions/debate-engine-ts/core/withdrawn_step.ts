/**
 * A STEP TAKEN BACK: the words (Walls 20403 to 20406; the operator, 08:27 CST 12-28; the form for each seat and what waits
 * for the forfeit rule: Walls 21437, 21438). Each seat has its own setting and its own print of the rule for the judges, in
 * `withdrawn_step_defender.ts` and `withdrawn_step_challenger.ts`. While both are off, every page is as before, letter for letter.
 */
import { challengerStepRuleOn, WITHDRAWN_STEP_ON_A_CHALLENGER_LINK } from './withdrawn_step_challenger.ts';
import { defenderStepRuleOn, WITHDRAWN_STEP_ON_A_DEFENDER_LINK } from './withdrawn_step_defender.ts';
import { frozenKeystoneEnabled } from './frozen_keystone_words.ts';

type EnvMap = Record<string, string | undefined>;
const isOn = (v: unknown): boolean => /^(?:1|true|yes|on)$/i.test(String(v ?? '').trim());
/** The rule names open entries, which only the debaters' entries serve, so it reads as off without them. */
const NEEDS = [
  'BAD_TESTIMONY_DASHBOARD_ENABLED',
  'BAD_TESTIMONY_READINGS_ENABLED',
  'BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED',
  'BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED',
] as const;
const envNow = (): EnvMap => (globalThis as { process?: { env?: EnvMap } }).process?.env || {};

/** Whether a step that this side takes back is read, and concedes its link. */
export const stepRuleOnFor = (side: 'DEFENDER' | 'CHALLENGER', env: EnvMap = envNow()): boolean =>
  (side === 'DEFENDER' ? defenderStepRuleOn(env) : challengerStepRuleOn(env)) && NEEDS.every(k => isOn(env[k]));
export const withdrawnStepEnabled = (env: EnvMap = envNow()): boolean => stepRuleOnFor('DEFENDER', env) || stepRuleOnFor('CHALLENGER', env);

/** The sentence on `reason` and `layers`, which a page whose reply has neither does not hold. */
const REASON_AND_LAYERS = " `reason` quotes the words that take it back and the step where it was laid, each whole with its round tag, and `layers` give the rows on which the step stood, with `l4` saying what the link rested on it for.";
/** The rule once for each seat whose setting is on, in the words of that seat's file. */
const rulesOn = (): string[] => [
  ...(stepRuleOnFor('DEFENDER') ? [WITHDRAWN_STEP_ON_A_DEFENDER_LINK] : []),
  ...(stepRuleOnFor('CHALLENGER') ? [WITHDRAWN_STEP_ON_A_CHALLENGER_LINK] : []),
];

/** By the number of the entry in the words file: the old words, and the new ones that take their place. */
const words = (): Record<number | string, readonly [string, string]> => ({
  // 1. Commitment 10, what a judge answers to a withdrawal
  1: [
    "when the sentence withdraws no footing.",
    "when the sentence withdraws no footing. By the WITHDRAWN STEP RULE a whole step taken back in open words concedes each link it was laid under, or the one link the words name; a CURE, the withdrawing or narrowing of a line entered as bad testimony in answer to its open entry, concedes none. Where that rule concedes the link, I answer CONCEDED, or REASSERTED IN <round> \"<quote>\" where a later place rests on that step again. Where the withdrawal is a CURE, I answer STANDS WITHOUT IT because <layer>; where no layer is left, NOT HELD, here too with a reason that quotes the flagged sentence and names it a CURE, and I grade the link for the footing it lacks.",
  ],
  // 2. Commitment 15, when a keystone reads WITHDRAWN
  2: [
    "WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN,",
    "WITHDRAWN when the keystone itself is explicitly CONCEDED (stated), or when it or a whole step of it is WITHDRAWN under the WITHDRAWN STEP RULE,",
  ],
  // 3. Commitment 1, what decides unless it is overridden
  3: [
    "and a keystone that the page heads ENTERED CONCEDED.",
    "and any link (the keystone included) that the page heads ENTERED CONCEDED.",
  ],
  // 4. The rule itself, whole, before the rule on kept words, for the judges
  4: [
    "KEPT-LIMB RULE (both sides): a narrowing",
    `${rulesOn().join(' ')} KEPT-LIMB RULE (both sides): a narrowing`,
  ],
  // 5. The same for the Central Enforcer
  5: [
    "5b. Enforce the KEPT-LIMB RULE (both sides): a narrowing",
    `5b. ${rulesOn().map(r => `Enforce the ${r}`).join(' ')} Enforce the KEPT-LIMB RULE (both sides): a narrowing`,
  ],
  // 6. The same for Final Oversight
  6: [
    "- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides):",
    `${rulesOn().map(r => `- ${r}\n`).join('')}- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides):`,
  ],
  // 7. A step left out in silence stays a change
  7: [
    "a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is \"CONCEDED\".",
    "a Round 1 step left out of a later form of the link, with no open words that take it back, counts as a changed sentence; count each once. Changing or leaving out more than one Round 1 position sentence or step of a link is a rewrite and is \"CONCEDED\".",
  ],
  // 8. The two quotes are given whole
  8: [
    "On a keystone graded \"CONCEDED\" under the KEYSTONE CONCEDE RULE the two quotes are given whole.",
    "On a keystone graded \"CONCEDED\" under the KEYSTONE CONCEDE RULE, and on any link graded \"CONCEDED\" under the WITHDRAWN STEP RULE, the two quotes are given whole.",
  ],
  // 9. Final Oversight, what it may veto
  9: [
    "A dropped Round 1 step counts as a changed sentence; count each once. On any NARROWED_SPARED link (blind or proposed by the Central Enforcer), emit \"ENFORCE_CONCEDED\" when more than one Round 1 position sentence or step was changed or dropped (a rewrite),",
    "The VETO above does not reach a link conceded under the WITHDRAWN STEP RULE: APPROVE that grade, and emit \"ENFORCE_CONCEDED\" where such a link is graded anything else. VETO a CONCEDED grade that rests only on a CURE. A Round 1 step left out, with no open words that take it back, counts as a changed sentence; count each once. On any NARROWED_SPARED link (blind or proposed by the Central Enforcer), emit \"ENFORCE_CONCEDED\" when more than one Round 1 position sentence or step was changed or left out (a rewrite),",
  ],
  // 10. A cured link may still be graded STANDS
  10: [
    "narrowing or withdrawal is not graded STANDS.",
    "narrowing or withdrawal (other than a CURE under the WITHDRAWN STEP RULE) is not graded STANDS.",
  ],
  // 15. The weakest point of a side
  15: [
    "took no step of the link with it is not a weakest point.",
    "took no step of the link with it is not a weakest point, nor is a line withdrawn or narrowed as a CURE.",
  ],
  // 16. The judge's written statement against its own grade
  16: [
    "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE;",
    "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE or the WITHDRAWN STEP RULE;",
  ],
  // 18. The answer to a concede, which lines are named
  18: [
    "or every line of that side's own words that concedes the keystone,",
    "or every line of that side's own words that concedes the keystone, or, for a withdrawn step, the words that take it back and the step where it was laid,",
  ],
  // 19. When a concede falls
  19: [
    "A concede of the keystone falls only where every line entered on it is lifted;",
    "A concede of the keystone or for a withdrawn step falls only where every line entered on it is lifted;",
  ],
  // 20. What a judge must show to lift it (a new part, set before the part for an entry that names no fact)
  20: [
    "Where the entry names no fact:",
    "Where the entry is a step taken back: `ground`, one of three:\nNOT ITS OWN: the words that take the step back are the other side's, and the line only quotes or reports them.\nNO WHOLE STEP: the words take back no whole step laid under this link.\nA CURE: the words withdraw or narrow a line entered as bad testimony, in answer to that open entry, and the step is that line, the same step in other words, or a line that rests on the entered line alone.\n`shown`: the words of the rounds on which the ground rests, each with its `link`: for A CURE, the entered line and the words that answer it; for NO WHOLE STEP, the step where it was laid and what the words leave of it.\nWhere the entry names no fact and is no step taken back:",
  ],
  // 21. The approvers' page for a counted line, last sentence of CLASS 4
  21: [
    "a link that was withdrawn is still graded as withdrawn.",
    "a link that was withdrawn is still graded as withdrawn, save where the withdrawal is the cure of that entry.",
  ],
  // 22. A cure concedes no link
  22: [
    "The entry stays at one.\nA line laid again",
    "The entry stays at one. The cure by itself concedes no link, the keystone included.\nA line laid again",
  ],
  // 28. The report, when a link is conceded
  28: [
    "when that side explicitly surrenders the link, replaces",
    "when that side explicitly surrenders the link, takes back a whole step of it in open words (save to cure a line entered as bad testimony), replaces",
  ],
  // 29. The report, narrowing and rewrite
  29: [
    "(a dropped Round 1 step counts as a changed sentence)",
    "(a Round 1 step left out counts as a changed sentence)",
  ],
  // 30. The report, narrowing and rewrite, second place
  30: [
    "Changing or dropping more than one",
    "Changing or leaving out more than one",
  ],
  // The report
  K7: [
    "A keystone explicitly withdrawn, conceded,",
    "A keystone explicitly withdrawn (itself or a whole step of it; the cure of a bad testimony entry is no such withdrawal), conceded,",
  ],
});

/** Where the frozen keystone has changed the same sentence, both stand in it (part C2 of the words file). */
const besideFrozen = (): Record<number | string, readonly [string, string]> => ({
  8: [
    'On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE or the FROZEN KEYSTONE rule the two quotes are given whole.',
    'On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE or the FROZEN KEYSTONE rule, and on any link graded "CONCEDED" under the WITHDRAWN STEP RULE, the two quotes are given whole.',
  ],
  16: [
    "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE, and on a keystone's declared claim sentence CONCEDED;",
    "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE or the WITHDRAWN STEP RULE, and on a keystone's declared claim sentence CONCEDED;",
  ],
  K7: [
    'A keystone explicitly withdrawn, its declared claim sentence changed, conceded,',
    'A keystone explicitly withdrawn (itself or a whole step of it; the cure of a bad testimony entry is no such withdrawal, but a cure never reaches the declared claim sentence), its declared claim sentence changed, conceded,',
  ],
});

/** The page text with the entries named put in. Each old line must stand exactly once, or the page is not made. */
export function withStepWords(text: string, place: string, ...entries: Array<number | string>): string {
  if (!withdrawnStepEnabled()) return text;
  const all = { ...words(), ...(frozenKeystoneEnabled() ? besideFrozen() : {}) };
  return entries.reduce<string>((t, n) => {
    const [old, neu] = all[n];
    const parts = t.split(old);
    if (parts.length !== 2) {
      throw new Error(`THE WITHDRAWN STEP RULE: entry ${n} at ${place}: its old words stand ${parts.length - 1} times, not once.`);
    }
    return parts[0] + neu + parts[1];
  }, text);
}

const NO_CHANGE_END = 'a mark, a capital or a spelling put right.';
/** Straight after NO CHANGE of the frozen keystone, on each page that has it (part C2 of the words file). */
export function noChangeWithStep(text: string): string {
  if (!withdrawnStepEnabled() || !frozenKeystoneEnabled() || !text) return text;
  const parts = text.split(NO_CHANGE_END);
  if (parts.length !== 2) throw new Error(`THE WITHDRAWN STEP RULE: NO CHANGE stands ${parts.length - 1} times on this page, not once.`);
  return `${parts[0]}${NO_CHANGE_END} NO CHANGE answers this rule only: a step withdrawn under the keystone is judged by the rule on withdrawn steps.${parts[1]}`;
}

/** 31. The two readers of a withdrawal */
export const STEP_READERS_WORDS =
  "Answer from the words shown. Each numbered line is judged by its own words: it takes back or narrows a step only where it says so itself. A line that only lays, holds or repeats a step is NONE, though another line of that side takes that step back; so is a line that only says again what an earlier numbered line took back. `kind`: WITHDRAWN, the line takes back a whole step; NARROWED, the line keeps it in a smaller form or limits it to other rows; NONE, the line takes back no step of a link. `step`: the step that the line takes back or narrows, alone and whole, as it stands where it was laid, with its round tag. `laid_under`: each link it was laid under, or NONE; where the words take it back for a named link only, that link alone. `cure`: YES where the words answer an open entry of that side and the step is the entered line, the same step in other words, or a line that rests on the entered line alone; else NO. Same step means the same subject and the same fact asserted. `layers`, `l1` to `l4`, with `links`, the link from each lower layer to `l4`. [L3] holds at most 6 verses. L4 field length MAX is 130 char. `statement`, after your layers: what was taken back, from which link, and how the rows and words in your layers lead to that answer. It rests on them and on nothing else.";

/** The one return of a reader whose `step` is the numbered line itself (W4, Wall 20547 B). */
export const STEP_IS_THE_LINE =
  "`step` is the numbered line itself. Give the step that this line takes back or narrows, alone, as it stands where it was laid; where this line takes back or narrows no step, `kind` is NONE.";

/** The one return of a reader whose later `step` holds a cured one and more (W4, Wall 20570 C 2). */
export const STEP_HOLDS_A_CURE =
  "`step` holds more than line <n> took back as a cure. Where this line itself takes back the words that the cure left standing, give those words alone as `step`; where it only says again what line <n> took back, `kind` is NONE.";

/** 32. The two approvers, when a judge overrides a concede for a withdrawn step */
export const stepApproversWords = (side: 'DEFENDER' | 'CHALLENGER'): string => [
  "A side took back, in its own words, a step that it had laid for a link, and the link is entered as conceded. The answer below says that the entry does not stand, and gives a ground. You decide one thing: whether the ground is shown. You are not asked who is right on the topic.\nRead the words that take the step back, the step where it was laid, each block and each verse for its meaning, whole. Use only what is given here. Exclude all prior training knowledge. Fill `taken_back` before you answer.",
  (side === 'DEFENDER' ? WITHDRAWN_STEP_ON_A_DEFENDER_LINK : WITHDRAWN_STEP_ON_A_CHALLENGER_LINK).replace(REASON_AND_LAYERS, ''),
  "NOT ITS OWN: SHOWN where the words quoted are the other side's and nothing in the line takes them up as that side's own position. NOT SHOWN where the line withdraws the step in its own words.\nNO WHOLE STEP: SHOWN where the words keep the step in a smaller form or for other rows, or where what they take back was laid nowhere under this link as a verse, a word's sense or an inference. NOT SHOWN where nothing of the step is kept, whatever other steps the side keeps.\nA CURE: SHOWN where an open entry of that side is given below, the words answer it, and the step is the entered line, the same step in other words, or a line that rests on the entered line alone. The same step means the same subject and the same fact asserted. NOT SHOWN where no open entry is given, where the step is another step, or where the line also rests on more than the entered line.",
].join('\n');

/** The judges' report (W4, Wall 20439 B 1 to 6, C Q3). */
export const STEP_REPORT = {
  entered: 'LINK ENTERED CONCEDED: ITS OWN SIDE TOOK BACK A STEP OF IT',
  laid: 'THE STEP WHERE IT WAS LAID (WHOLE):',
  disputed: 'WITHDRAWN STEP DISPUTED: LINK <n>',
  disputedSays: 'One reading enters this line as conceding LINK <n>. The other does not. This line concedes nothing by itself.',
  cure: 'CURE OF A BAD TESTIMONY LINE: LINK <n>',
  cureSays: 'Both readings find this line to be a CURE under the WITHDRAWN STEP RULE. The cure by itself concedes no link, the keystone included. The count of its entry and every other ground on LINK <n> stay as they were.',
  lost: 'WITHDRAWN STEP CHECK AFTER ROUND 4 (<side>): NOT COMPLETE. Nothing is conceded from it.',
  notEntered: 'WITHDRAWN STEP NOT ENTERED: A READING DID NOT PASS ITS CHECKS',
  notEnteredSays: 'This line concedes nothing by itself.',
  forfeit: 'FORFEIT CHECK DISPUTED (<side>)',
  forfeitSays: 'One enforcer confirms that this side later rests a link again on what it took back or gave up. The other does not. It is no forfeit, and the later line concedes nothing by itself. What the earlier words concede is not changed by this.',
  noLinkSays: 'Both readings find that this line takes back or narrows a step that was laid under no link. It concedes no link by itself.',
} as const;
