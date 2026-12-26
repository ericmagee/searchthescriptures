/**
 * The break rule in the words the judges signed (Draft 2: Wall 18632 by Worker_E, marked YES by W1, W3 and W4 at
 * 18636 and 18637; the reason of an open collision and its send-back: 18637 A and B, 18638 B). Every sentence a model
 * reads is taken from those posts by string. One switch, OFF unless it is set; OFF changes no byte.
 */
import { judgesNewSignedWordsEnabled } from './signed_words.ts';
import type { CanonicalChecklist, LedgerCollisionEntry, LedgerDefect } from './verdict_ledger.ts';

const isOn = (v: unknown): boolean => /^(?:1|true|yes|on)$/i.test(String(v ?? '').trim());

/** Weigh First puts its own rule in the place that Text 1 takes: the two never run together. */
export function breakRuleSignedWordsEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  if (!isOn(e.BREAK_RULE_SIGNED_WORDS_ENABLED)) return false;
  if (isOn(e.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED)) {
    throw new Error('BREAK_RULE_SIGNED_WORDS_ENABLED and JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED are both on: only one of them may run.');
  }
  return true;
}

/** Two of these texts hold under the judges' new signed words as well (Wall 19890 B): Commitment 7 has their words there too. */
export const pressWeighedAlone = (): boolean => breakRuleSignedWordsEnabled() || judgesNewSignedWordsEnabled();

type Swap = readonly [out: string, into: string];

/** Text 1: the collision. */
const COLLISION: Swap = [
  'Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").',
  'COLLISIONS are graded by Commitment 7 of the Judges\' Agreement: "At each collision point I decide which link the pressed verses agree with. I read the meaning each side showed for each verse pressed there, set both links against those verses, and rule: a link that cannot agree with a pressed verse\'s meaning fails (Commitment 3); a link that agrees with all of them stands. Where the sides show different meanings for one verse, I rule which shown meaning the verse\'s own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them; a meaning shown by cutting a lexicon line fails. A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse\'s meaning, and I then quote the words of the verse each link agrees with. A LINK BROKEN (Defender or Challenger) must meet each step of the answer laid at that point. A break that leaves a laid step unmet is UNDERDETERMINED at most." The checklist names the link that is pressed. The other link is the one of the pressing side that rests on the meaning it showed; name it by its number. Two links that can both be true, each read by its whole [L4], do not collide: a pressed link that agrees with every pressed verse then stands. UNDERDETERMINED is for two links that cannot both be true, where each still agrees with every pressed verse. Whether a step has ground is graded at the link, by (a) and (b) above, and never by leaving a collision open.',
];
/** Text 2: MEETS. It is added at the end of a line. */
const MEETS =
  ' By Commitment 7: "That a side answered is not a ground; an answer is weighed for whether it shows the fit, not counted because it was given." Rule the meaning of the pressed verse before you grade the answer: "MEETS" is given only where the answer shows the fit.';
/** Text 3: silence. */
const SILENCE = 'by Commitment 3, "no verse states it", "the text nowhere narrates it" and "no witness\'s own words state it" are never a ground, for either side';
/** Text 4: Final Oversight. */
const OVERSIGHT: Swap = [
  'that relies on mere non-statement rather than proved textual exclusion.',
  'whose only ground is that no verse states the link. Never VETO a break merely because the point is disputed.',
];
/** Text 6: reconsideration (a, b) and the finding of Final Oversight (c). */
const ACCEPT: Swap = [
  'with full 4-layer grounding (`layers.l1`..`layers.l4`).',
  'ONLY by directly refuting the `[L1]-[L3]` rows of your own grade across all four layers (`layers.l1`..`layers.l4`).',
];
const NO_GROUND = '- That the Enforcer graded otherwise is never a ground.';
const FINDING_AT = 'on at least two of the lower layers shown.';
const FINDING = ' To correct it, refute the rows of your own grade from the words of the record.';
/** Wall 18637 A: where the parts of an open collision stand in the reply. */
const OTHER_LINK =
  ' On an `UNDERDETERMINED` collision `reason` also names the other link by its number, and quotes nothing: the words that each link agrees with stand in `layers`, those of the pressed verse in `layers.l1`, those of any other verse in `layers.l3`.';
/** Wall 18667 A: on a link the layers are joined to the side's own inference (Follow the Precepts, Chapter 2). */
const LINK_GRADE =
  ' On a link entry, `links` shows for each lower layer "the link from each to the inference": the inference is that side\'s own [L4], and not your grade. Where nothing that side wrote in the block, its [L4] included, joins a layer to that inference, say so in that sentence; a layer without its link does not count toward "at least two of the lower layers".';

/** Each text goes in once, at the place agreed, or the build stops: a swap that finds nothing is never passed over. */
function put(text: string, [out, into]: Swap, on = breakRuleSignedWordsEnabled()): string {
  if (!on) return text;
  const parts = text.split(out);
  if (parts.length !== 2) throw new Error(`Break rule: its place was found ${parts.length - 1} times: ${out.slice(0, 80)}`);
  return parts.join(into);
}
const add = (text: string, more: string, on = breakRuleSignedWordsEnabled()): string => (on ? text + more : text);

export const collisionWords = (footingRule: string): string => put(footingRule, COLLISION);
export const meetsWords = (line: string): string => add(line, MEETS, pressWeighedAlone());
export const silenceWords = (line: string, tick: '"' | '`'): string =>
  put(line, [`mere non-statement without proved textual contradiction or exclusion is ${tick}UNDERDETERMINED${tick}, not a break`, SILENCE]);
export const oversightVetoWords = (line: string): string => put(line, OVERSIGHT);
export const otherCollisionWords = (line: string, tick: '"' | '`'): string =>
  put(line, [`graded ${tick}MEETS${tick} or ${tick}UNDERDETERMINED${tick} for that side`, `graded ${tick}MEETS${tick} for that side`], pressWeighedAlone());
export const acceptWords = (line: string): string => put(line, ACCEPT);
export const enforcerIsNoGround = (): string[] => (breakRuleSignedWordsEnabled() ? [NO_GROUND] : []);
export const findingWords = (prompt: string): string => put(prompt, [FINDING_AT, FINDING_AT + FINDING]);
/** `stop` ends a line that has no full stop of its own. */
export const otherLinkWords = (line: string, stop = ''): string => add(line, stop + OTHER_LINK);
export const linkGradeWords = (line: string, stop = ''): string => add(line, stop + LINK_GRADE);

export const NO_OTHER_LINK_NAMED = 'NO OTHER LINK NAMED' as const;

/**
 * An open collision names a link of the pressing side in its `reason`. One that names none, or NONE, goes back once,
 * both sides alike; after that the sheet stands as given. A link named at random is not caught here: no code can.
 */
export function openCollisionsWithoutOtherLink(
  collisions: LedgerCollisionEntry[],
  checklist?: CanonicalChecklist | null,
): LedgerDefect[] {
  if (!breakRuleSignedWordsEnabled()) return [];
  const id = (x: unknown): string => String(x ?? '').trim().toUpperCase();
  return (collisions || []).flatMap(c => {
    if (c.grade !== 'UNDERDETERMINED') return [];
    const listed = checklist?.collisions?.find(x => id(x.id) === id(c.id));
    const pressed = listed?.target_side ?? c.target_side ?? (c.def_link && !c.chal_link ? 'DEFENDER' : c.chal_link && !c.def_link ? 'CHALLENGER' : null);
    if (!pressed) return [];
    const [side, letter, links] =
      pressed === 'DEFENDER'
        ? (['Challenger', 'C', checklist?.challenger_links] as const)
        : (['Defender', 'D', checklist?.defender_links] as const);
    const named = String(c.reason || '').toUpperCase().match(new RegExp(`\\b${letter}(?:\\d+|K)\\b`, 'g')) || [];
    if (named.some(n => !links?.length || links.some(l => id(l.id) === n))) return [];
    const line = `COLLISION ${c.id}: you left it UNDERDETERMINED, and \`reason\` names no link of the ${side}. Name by its number the link of that side that rests on the meaning it showed at this verse. If you find none, write NONE, and give your grade again, changed or not.`;
    return [{ item_id: c.id, code: 'OTHER_LINK_NOT_NAMED' as const, reason: line, send_line: line }];
  });
}
