/**
 * A marked inference whose layers do not lead to its step can be raised by the first reader, so that the question on
 * its link is asked (L6-4: AG, Wall 19729 B 4; W4, 19735 A; W1, 19739 E 2). With it: the return of that question names
 * what lacks (L6-6), and both keystone questions say that no single verse need state a step (L6-5). Both sides alike.
 * Off unless LINK_QUESTION_RAISED_ENABLED is set; it works on the question of CLASS2_LINK_QUESTION_ENABLED and needs it.
 */
const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name] ?? '').trim());
export const linkQuestionRaisedEnabled = (): boolean => isOn('LINK_QUESTION_RAISED_ENABLED') && isOn('CLASS2_LINK_QUESTION_ENABLED');

const once = (text: string, from: string, to: string): string => {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`LINK QUESTION RAISED: a place was not found once (${parts.length - 1}): ${from.slice(0, 60)}`);
  return parts[0] + to + parts[1];
};

const NOT_A_FAULT =
  'An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2.';
/** Word for word from Wall 19729 B 4. */
export const RAISED_WHERE_LAYERS_DO_NOT_LEAD =
  'An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is not a fault under CLASS 2 merely because no single verse states it; raise CLASS 2 on such an inference ONLY where the lower layers shown in its block (or in a link its block names) do not lead to the step.';
const P2_MARKED_L4_CHECK_OLD =
  '- (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., "N of M verses").';
export const P2_MARKED_L4_CHECK_NEW =
  '- (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block AND the entry was raised merely because no single verse states it or the lower layers shown in its block (or in a link its block names) do lead to the step, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., "N of M verses").';
/** The first reader and its own correction. */
export const withLinkRaised = (prompt: string): string => (linkQuestionRaisedEnabled() ? once(prompt, NOT_A_FAULT, RAISED_WHERE_LAYERS_DO_NOT_LEAD) : prompt);
/** Backup auditor (`P2`) aligned with `P1`/`P3` on marked-`[L4]` `CLASS 2` entries (including `MARKED_L4_2_LAYERS` Check 1(b)). */
export const withLinkRaisedP2 = (prompt: string): string =>
  linkQuestionRaisedEnabled() ? once(once(prompt, NOT_A_FAULT, RAISED_WHERE_LAYERS_DO_NOT_LEAD), P2_MARKED_L4_CHECK_OLD, P2_MARKED_L4_CHECK_NEW) : prompt;

const NO_SINGLE_VERSE = ' No single verse need state a step.';
/** Beside the words "no row that side quoted states it", in the sort of the facts and in the question on the keystone. */
export const withNoSingleVerse = (prompt: string): string => {
  if (!linkQuestionRaisedEnabled()) return prompt;
  const place = ['Two checks found that no row that side quoted states it.', 'which two checks found stated in no row it quoted.'].find(p => prompt.includes(p));
  if (!place) throw new Error('LINK QUESTION RAISED: the keystone question has another form');
  return once(prompt, place, place + NO_SINGLE_VERSE);
};

export interface LinkQuestionLack {
  num: number;
  reason: string | undefined;
  layersValid: boolean;
}
/** W4, Wall 19798 B 3; AG, Wall 19800 B 2: a reader that finds none is not made to invent it. */
const COPY_ONLY = 'Copy only what is there. If what you copy no longer bears out your answer, give the answer that it does bear out.';
const named = (list: LinkQuestionLack[]): string => list.map(l => `step ${l.num}`).join(', ');
/** The return, each lack by its own name. `layersReturn` is the return of the layers as it stands, for the steps that lack them. */
export function linkQuestionReturn(lacks: LinkQuestionLack[], layersReturn: (ids: string[]) => string): string {
  const of = (reason: string) => lacks.filter(l => l.reason === reason);
  const noAnswer = of('missing_or_invalid_answer');
  const unlinked = of('no_link_shown_unlinked_not_in_step');
  const few = of('leads_fewer_than_two_layers_in_block');
  const layers = lacks.filter(l => !noAnswer.includes(l) && !few.includes(l) && (!unlinked.includes(l) || !l.layersValid));
  const parts = [
    noAnswer.length > 0
      ? `These steps came without \`answer\`: ${named(noAnswer)}. Give for each \`answer\`, LEADS or NO LINK SHOWN, with its \`layers\`, and with \`unlinked\` where it is NO LINK SHOWN.`
      : '',
    unlinked.length > 0
      ? `These answers read NO LINK SHOWN, and \`unlinked\` is missing or not copied verbatim from the step: ${named(unlinked)}. \`unlinked\` holds the words of the step that no layer shown leads to, copied whole. Give \`unlinked\` for each. ${COPY_ONLY}`
      : '',
    few.length > 0
      ? `These answers read LEADS, and fewer than two of their layers, each with its link, stand in the block or in a link it names: ${named(few)}. \`layers\` holds two or more of the lower layers shown there, copied, and in \`links\` how each leads to the step. Give \`layers\` for each. ${COPY_ONLY}`
      : '',
  ].filter(Boolean);
  const asked = layers.length > 0 ? layersReturn(layers.map(l => `step ${l.num}`)) : '';
  if (parts.length === 0) return asked;
  return [asked.replace(', and nothing else', ''), ...parts, 'Return them in `items`, each by its `num`, in the same JSON form.'].filter(Boolean).join('\n');
}
