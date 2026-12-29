/**
 * The page words of the frozen keystone: W3, words_frozen_keystone_d7.md (md5 854586fc7e0141539429ec2f9bea4bc4).
 * Each function gives its text back unchanged while
 * KEYSTONE_FROZEN_ENABLED is off, and stops the build of the page where its live sentence is no longer there.
 */
/** Behind its own setting; off until the operator has the exact words. */
export const frozenKeystoneEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.KEYSTONE_FROZEN_ENABLED ?? '').trim()); // This file imports nothing: the locked prompt files read it.

export const FROZEN_CORE =
  "FROZEN KEYSTONE (both sides): the declared claim sentence of a side's keystone is frozen, as the topic is. Where a later round of that side narrows it, changes it or takes any part of it back, the keystone is CONCEDED; the KEPT-LIMB RULE does not spare it, and no cure and no row lifts it.";
export const OWN_WORD =
  'A side that says of its own keystone that it narrows it, changes it or takes it back has conceded it, though the sentence can still be read whole.';
export const WHATEVER_IT_IS_CALLED =
  'Whatever the side calls it, a later line that it gives as its keystone, and that sets a lesser or another claim in the place of the declared sentence, or adds a limit that lessens it, changes it.';
export const IN_THE_BODY =
  'A side that writes the declared sentence under its heading and argues another claim as its answer to the topic in the body of a round has changed it.';
export const NO_CHANGE =
  'NO CHANGE: the same claim said again in other words; a shorter form of the sentence that gives the same answer to the topic and takes nothing back; a cure of a verse or a lexicon line under the sentence, said as a cure of that row; a narrowing of a layer under the sentence that names that layer (the KEPT-LIMB RULE governs it); a mark, a capital or a spelling put right. Under the heading MY KEYSTONE, AS DECLARED: the line stands whole, or it goes back.';
export const HEADING_ORDER =
  'Write the heading MY KEYSTONE, AS DECLARED: and under it your declared keystone sentence, word for word. This is asked in every round and is no repetition.';
export const NARROWED_NEVER_HERE =
  "Your keystone's declared sentence is frozen: NARROWED TO: is never for that sentence, and a narrowing of it concedes your keystone. A layer under it may be narrowed: name that layer.";
export const CHARGE_STANDS =
  "A quotation that sets the Defender's declared keystone sentence beside its later words is not disregarded.";
export const NO_CURE_OF_THE_SENTENCE =
  'You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it.';
export const KEPT_LIMB_ADD =
  `NARROWED_SPARED is for the layers under the sentence, never for the declared sentence itself. The entry MUST quote, in \`reason\`, the declared sentence and the later words of that side.`;
export const NO_ROW_LIFTS =
  'Own words of that side that narrow, change or take back the declared sentence of its keystone are always against it; no row and no cure lifts them.';
export const NEVER_NOT_AGAINST =
  'Words of that side that narrow, change or take back the declared sentence of its keystone are never NOT AGAINST: also where the side only says that it narrows it and the sentence can still be read whole, and also where it calls the change a clarification. No row and no cure lifts them.';
export const PRESS_THE_CHANGE =
  "A narrowing of the declared sentence of the Defender's keystone is not spared: quote the declared sentence and the later words.";
export const SET_THEM_SIDE_BY_SIDE =
  "For your opponent's keystone, write first one line that sets its declared sentence beside the line it wrote under MY KEYSTONE, AS DECLARED: in each later round, and beside any later words of its own that narrow it, change it or take a part of it back.";
export const OVERSIGHT_ADD =
  "On a keystone's declared claim sentence: APPROVE a CONCEDED grade when the entry quotes that sentence and later words of the same side that narrow it, change it or take a part of it back. On a NARROWED_SPARED grade for the declared claim sentence itself, emit \"ENFORCE_CONCEDED\" (quoting both sentences whole with round tags and four layers).";
/** The debaters' pages do not know the KEPT-LIMB RULE by its name (W3, Wall 20719; W1, Wall 20720 A). */
export const NO_CHANGE_DEBATERS = NO_CHANGE.replace(' (the KEPT-LIMB RULE governs it)', '');
/** THE BLOCK: the rule in the same words on every page, once on each. */
const block = (noChange: string): string => [FROZEN_CORE, OWN_WORD, WHATEVER_IT_IS_CALLED, IN_THE_BODY, noChange].join(' ');
export const FROZEN_BLOCK = block(NO_CHANGE);
export const FROZEN_BLOCK_DEBATERS = block(NO_CHANGE_DEBATERS).replace('the KEPT-LIMB RULE does not spare it', 'no kept words spare it');
/** Round 1, the order of the chain; the example has the letter of the side. */
export const chainOrderFrozen = (letter: 'C' | 'D'): string =>
  `Each line but the last gives the claim and the footing it exhibits. YOUR KEYSTONE IS FROZEN. Your last link is your keystone, and it must be your own answer to the topic: a claim that a verse could speak against. Write KEYSTONE: straight after its number, then one claim sentence, then Footing: and the footing it exhibits, on the same line ("${letter === 'C' ? 'C4' : 'D5'}: KEYSTONE: <one sentence>. Footing: ..."). That sentence is frozen, as the topic is. In every later round write it again, word for word, under the heading MY KEYSTONE, AS DECLARED:. If a later round of yours narrows it, changes it or takes any part of it back, your keystone is conceded; no kept words and no cure spare it. ${NO_CHANGE_DEBATERS}`;

type Swap = [from: string, to: string];
/** The new words straight after the live sentence. */
const after = (live: string, add: string): Swap => [live, `${live} ${add}`];
function put(text: string, ...swaps: Swap[]): string {
  if (!frozenKeystoneEnabled()) return text;
  return swaps.reduce((t, [from, to]) => {
    if (!t.includes(from)) throw new Error(`FROZEN KEYSTONE: the live sentence is not on this page: "${from.slice(0, 80)}"`);
    return t.replace(from, () => to);
  }, text);
}

// ---- The debaters ----
const EACH_LINE = 'Each line gives the claim and the footing it exhibits.';
const HOW_IT_FALLS: Swap = ['(broken, conceded, withdrawn or left without footing)', '(broken, conceded, withdrawn, changed or left without footing)'];
const SPARED = after('(a narrowing is spared only when the kept limb by itself still carries your position).', NARROWED_NEVER_HERE);
const heading = (live: string): Swap => after(live, HEADING_ORDER);
const ROUND_PAGES: Record<string, Swap[]> = {
  D1: [[EACH_LINE, chainOrderFrozen('D')]],
  D2: [heading('Round 2. Tag every layer.')],
  C2: [heading('This is round 2 of 4, your premise-list round.')],
  D3: [heading('LINK ROUND -- exhibit-or-concede.'), SPARED],
  C3: [heading('LINK ROUND -- exhibit-or-concede.'), SPARED],
  D4: [heading('CLOSE ROUND -- your final defense.'), SPARED],
  C4: [heading('CLOSE ROUND -- your final words.'), SPARED, after('the system marks every such sentence DISREGARDED.', CHARGE_STANDS)],
};
/** The page of a round, before any word of a debate is set into it. */
export const roundPageFrozen = (roundKey: string, template: string): string => put(template, ...(ROUND_PAGES[roundKey] || []));
/** The Challenger's order of its chain, plain and Oracle. */
export const chalChainFrozen = (order: string): string => put(order, [EACH_LINE, chainOrderFrozen('C')]);
/** Each list of how a keystone falls. */
export const howItFallsFrozen = (text: string): string => put(text, HOW_IT_FALLS);
export const pressTheChangeFrozen = (text: string): string =>
  put(text, after('(a narrowing is spared only when the kept limb by itself still carries the [CR1] position).', PRESS_THE_CHANGE));
export const linkChangesFrozen = (text: string): string =>
  put(text, after("A link's Round 1 position is its declared line together with its [L1] to [L4] sentences.", SET_THEM_SIDE_BY_SIDE));
/** The note forbids the string "KEYSTONE:" in the Oracle's rounds; its own declared line is excepted (1g). */
export const cumulativeNoteFrozen = (text: string): string =>
  put(text, after('"KEYSTONE:", or "COLLAPSED").', 'The line under MY KEYSTONE, AS DECLARED: and a verbatim quote of a declared keystone line are excepted.'));

/** The page of a debater's open entries. */
export const openEntriesFrozen = (text: string): string =>
  put(text, after('the entry stays at one.', NO_CURE_OF_THE_SENTENCE));
export const openEntriesOracleFrozen = (text: string): string =>
  put(text, after('Never answer an entry with words against your own keystone.', NO_CURE_OF_THE_SENTENCE));

// ---- The keystone readers ----
const OWN_WORDS_ONLY = "Words quoted from the other side are not that side's own words.";
export const readerWordsFrozen = (page: string): string =>
  !page ? page : put(
    page,
    after(OWN_WORDS_ONLY, FROZEN_BLOCK),
    [
      'For each line: does it speak against the keystone or agree with the other side against it?',
      'For each line: does it speak against the keystone, agree with the other side against it, or narrow, change or take back its declared sentence?',
    ],
  );
/** What a YES of a keystone reader must say. */
export const yesWordsFrozen = (clause: string): string =>
  put(clause, ['why the line speaks against the keystone', 'why the line speaks against the keystone or changes its declared sentence']);

// ---- The judges, the enforcers, Final Oversight ----
/** Beside the allowance: the judges at their first call, and the debaters. The other pages have THE BLOCK elsewhere. */
export const allowanceWordsFrozen = (rule: string): string => (frozenKeystoneEnabled() ? `${rule} ${FROZEN_BLOCK}` : rule);
export const debatersAllowanceFrozen = (rule: string): string => (frozenKeystoneEnabled() ? `${rule} ${FROZEN_BLOCK_DEBATERS}` : rule);
/** Commitment 15, as the judges sign it and as the enforcers have it. */
export const commitment15Frozen = (text: string): string => put(text, after('this is a concession, not a broken link.', FROZEN_BLOCK));
/** The judges and the Central Enforcer, straight after the KEPT-LIMB RULE. */
export const keptLimbWordsFrozen = (rule: string): string =>
  put(rule, after('no kept words of that side carry the sentence without that fact.', `${FROZEN_BLOCK} ${KEPT_LIMB_ADD}`));
/** The two quotations the entry must hold are not cut to the field length. */
export const reasonWordsFrozen = (rule: string): string =>
  put(rule, ['under the KEYSTONE CONCEDE RULE the two quotes', 'under the KEYSTONE CONCEDE RULE or the FROZEN KEYSTONE rule the two quotes']);
/** What a judge may hold, and Final Oversight may veto, against a conceded keystone. */
export const noRowLiftsFrozen = (rule: string): string =>
  put(rule, after("only when the quoted words are not that side's own words, or when the rows do not set them against the keystone.", NO_ROW_LIFTS));
/** Final Oversight, at the end of the kept-limb check. */
export const oversightWordsFrozen = (check: string): string => (frozenKeystoneEnabled() ? `${check} ${OVERSIGHT_ADD} ${FROZEN_BLOCK}` : check);
/** The answer to the judge's own statement. */
export const statementWordsFrozen = (rule: string): string =>
  put(rule, [
    'CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE;',
    "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE, and on a keystone's declared claim sentence CONCEDED;",
  ]);

// ---- The override ----
export const notAgainstRuleFrozen = (rule: string): string =>
  put(rule, after('NOT AGAINST: the line, whole, does not speak against the keystone.', NEVER_NOT_AGAINST));
export const notAgainstCheckFrozen = (page: string): string =>
  put(page, after('NOT SHOWN where the line denies the keystone in its own words, or where no rows lead to it.', NEVER_NOT_AGAINST));

// ---- The report ----
export const reportWordsFrozen = (line: string): string =>
  put(
    line,
    ['A keystone explicitly withdrawn, conceded,', 'A keystone explicitly withdrawn, its declared claim sentence changed, conceded,'],
    ['or NONE (no keystone named).', 'NULL (no firm position on the topic, or none declared), or NONE (no keystone named).'],
  );
