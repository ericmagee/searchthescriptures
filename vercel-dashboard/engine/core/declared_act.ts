/**
 * THE DECLARED ACT. In Round 1 each side declares, on a link of its chain other than its keystone, the one act by which its
 * answer to the topic is true ("C3: DECLARED ACT: ..."). The Central Enforcer reads it once, with the keystone. Wherever a
 * round states it, the side writes THE ACT and the number of that link before the sentence. The Dashboard admins say whether
 * the sentence states that same act; code reads the mark and the link. The same for both sides.
 * Operator, card, 19:52 CST 12-29: "Yes, build and test it". Words: W3, Wall 21338 (version 2), pins of Walls 21334 and 21335.
 */
import { declaredKeystone, footingOfLine, frozenKeystoneEnabled, keystoneClaimOf, keystoneWords } from './frozen_keystone.ts';
import type { KeystoneSide } from './frozen_keystone.ts';
import { declaredActEnabled, withoutActLabels } from './declared_act_words.ts';
import { parseDeclaredChainSection } from './verdict_ledger.ts';

export { declaredActEnabled, withoutActMark } from './declared_act_words.ts';

/** The answer of the Central Enforcer on the declared act of a side. */
export interface ActApproval {
  seat: string;
  answer: 'APPROVED' | 'NOT APPROVED' | 'NOT ASKED';
  /** The link that bears DECLARED ACT: in the Round 1 chain. */
  link: string;
  /** The declared sentence that was read. */
  line: string;
  /** The words of it that state the act. */
  quote: string;
  statement: string;
  layers?: Record<string, string>;
}

const LABEL_RE = /^[\s*_`]*DECLARED\s+ACT\s*[*_`]*\s*:\s*[*_`]*\s*/i;

/** The act a side declared: on one link, and not on its keystone. Null where it declared none, or more than one. */
export function declaredActOf(round1: string | null | undefined, side: KeystoneSide): { link: string; line: string; footing: string } | null {
  const keystone = declaredKeystone(round1, side).link;
  // The chain is often numbered twice ("3. C3: DECLARED ACT: ..."): the label is looked for behind both numbers (Wall 21393).
  const marked = parseDeclaredChainSection(String(round1 || ''), side === 'DEFENDER' ? 'D' : 'C', side).links
    .filter(l => l.id !== keystone && LABEL_RE.test(keystoneClaimOf(l.claim)));
  if (marked.length !== 1) return null;
  const line = keystoneClaimOf(marked[0].claim).replace(LABEL_RE, '').trim();
  return keystoneWords(line) ? { link: marked[0].id, line, footing: footingOfLine(round1, marked[0].claim) } : null;
}

const withStop = (s: string): string => (/[.?!]["\u201d]?$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
/** The second item of the page on which the keystone is approved. */
export const actQuestion = (line: string, footing: string): string =>
  `The same side's declared act line is: ${withStop(line)} The footing the side declared with it: ${withStop(footing || 'NONE DECLARED')} You check only that the line states an ACT by which that side's answer to the topic is true, not whether the act took place. ACT is an act by which that yes or no is true; who did it, with whom and when belong to the act. A line that states that side's yes or no itself states the answer, not an act. A line that states any other fact states no act: who a person is, of what house a person is, what a word means, what a row says. A line that names its claim as an inference, or marks it [L4], is not less an act for that. Quote the words of the line that state the act, and no other words of it, or write NONE. Write one statement that says why the line does or does not state such an act. Under \`layers\` give what the declared footing names, as the side gives it; where no footing is declared, write NONE DECLARED. The layers show what the line claims. You do not judge the footing or the claim, and you add no verse of your own.`;
export const ACT_FORM =
  '{"num":2,"answer":"APPROVED|NOT APPROVED","quote":"[the words of the line, or NONE]","statement":"[one sentence]","layers":{"l1":"...","l2":"...","l3":"...","links":"...","l4":"..."}}';

/** The words of an APPROVED quote stand in the declared line; an answer whose words do not is no answer. */
export const quoteStandsInLine = (quote: string, line: string): boolean => {
  const q = keystoneWords(quote);
  return q !== '' && ` ${keystoneWords(line)} `.includes(` ${q} `);
};

/** The approved act of a side, as the readers are shown it. */
export interface ApprovedAct { link: string; words: string }
export type ApprovedActs = Record<KeystoneSide, ApprovedAct | null>;
export function approvedActsOf(cp: { keystone_lines?: Array<{ round_key: string; act?: ActApproval }> }): ApprovedActs {
  const of = (key: string): ApprovedAct | null => {
    const act = cp.keystone_lines?.find(r => r.round_key === key)?.act;
    return act?.answer === 'APPROVED' && quoteStandsInLine(act.quote, act.line) ? { link: act.link, words: act.quote } : null;
  };
  return { DEFENDER: of('D1'), CHALLENGER: of('C1') };
}

const PLACE = '{{DECLARED_ACTS}}';
/** Before check (2) of the three checks, for the three readers and the reader of an answer. */
export const DECLARED_ACTS_RULE =
  `DECLARED ACTS. In Round 1 each side declared one act by which its answer is true, and the Central Enforcer approved it. Printed here are the words of each act line that the Central Enforcer quoted. ${PLACE} Where a side has none approved, NONE stands there.\n` +
  "Where the charged sentence bears that side's mark THE ACT (<its link>) straight before it, answer first, under `same_act`: does the sentence state that same act, the same deed by the same doer with the same person? YES or NO, with the words of the sentence that state it, and its four layers. A sentence that stands straight after DECLARED ACT: in that side's Round 1 DECLARED CHAIN, on the link the Central Enforcer approved, is asked the same question as a marked sentence: there DECLARED ACT: stands for the mark. A sentence that names the act and leaves out who did it or with whom, and names no other, states that same act. Where the charge is against another fact in the same sentence, answer NO: that fact is tested as every other step. Where YES, `kind` is ACT. Where NO, the mark gains nothing: the step is tested as every other step. A sentence that bears neither is never ACT: it is ANSWER where it is that side's yes or no to the topic itself, and otherwise FURTHER FACT.";

/** The page of a reader with the approved acts of this debate at their place. */
export function withDeclaredActs(page: string, acts: ApprovedActs): string {
  const said = (side: KeystoneSide, round: string): string => {
    const a = acts?.[side];
    return a ? `${side} [${round}] (${a.link}): "${a.words.replace(/^["\u201c\s]+|["\u201d\s]+$/g, '')}".` : `${side} [${round}]: NONE.`;
  };
  return !page.includes(PLACE) ? page : page.split(PLACE).join(`${said('DEFENDER', 'CR1')} ${said('CHALLENGER', 'DR1')}`);
}
export const withDeclaredActsIn = <T extends object>(prompts: T, acts: ApprovedActs): T =>
  Object.fromEntries(Object.entries(prompts).map(([k, v]) => [k, typeof v === 'string' ? withDeclaredActs(v, acts) : v])) as T;

/** Sections and lines in which a side sets out words that are not its sentence of this round. */
const OTHER_WORDS_HEADING_RE = /^(?:#{1,6}\s*)?(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+(?:GRANTS|CONTRADICTIONS)|(?:DEFENDER|CHALLENGER)\b.*\b(?:GRANTS|AUDIT)\b)/i;
const OTHER_WORDS_LINE_RE = /^(?:[-\u2022]\s*)?(?:>|PRESSED\s+WITH\s*:|MEANS\s*:)/i;
const plain = (s: string): string => s.replace(/[*_`]+/g, '').trim();
const inQuotation = (before: string): boolean => {
  const t = before.replace(/[\u201c\u201d]/g, '"');
  return (t.split('"').length - 1) % 2 === 1;
};
/** The sentence from here on: to its stop, or to the end of the line. A stop in a quotation or after "v." ends none. */
function sentenceFrom(text: string): string {
  let open = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === '\u201c' || c === '\u201d') {
      open = c === '"' ? !open : c === '\u201c';
      if (!open && /[.!?]/.test(text[i - 1] || '') && /^\s+[^a-z]/.test(text.slice(i + 1))) return text.slice(0, i + 1);
    } else if (!open && /[.!?]/.test(c) && /^[)\]]*(?:\s|$)/.test(text.slice(i + 1)) && !/\b(?:v|vv|ch|cf|St|Cor)$/i.test(text.slice(0, i))) {
      return text.slice(0, i + 1);
    }
  }
  return text;
}

/** The sentences of a round before which the side wrote THE ACT with the number of its own approved link. */
export function sentencesMarkedTheAct(round: string | null | undefined, link: string): string[] {
  const out: string[] = [];
  let skip = false;
  for (const raw of String(round || '').split(/\r?\n/)) {
    const line = plain(raw);
    if (OTHER_WORDS_HEADING_RE.test(line)) skip = true;
    else if (/^\s*#{1,6}\s/.test(raw)) skip = false;
    if (skip || OTHER_WORDS_LINE_RE.test(line)) continue;
    for (const m of line.matchAll(/\bTHE\s+ACT\s*\(\s*([CD]\d{1,2})\s*\)\s*:?\s*/g)) {
      if (m[1] !== link || inQuotation(line.slice(0, m.index))) continue;
      const said = sentenceFrom(line.slice(m.index + m[0].length)).trim();
      if (keystoneWords(said)) out.push(said);
    }
  }
  return out;
}

/** The sentence that stands after DECLARED ACT: in the Round 1 chain, on the approved link alone (Wall 21395). */
function declaredSentence(round1: string | null | undefined, link: string): string[] {
  const act = declaredActOf(round1, link.startsWith('D') ? 'DEFENDER' : 'CHALLENGER');
  return act?.link === link ? [sentenceFrom(act.line).trim()] : [];
}

/** A sentence under the mark; `alsoUnmarked` where the charged words stand in the round a second time without it. */
export interface MarkedSentence { sentence: string; alsoUnmarked: boolean }
const timesIn = (text: string, words: string): number => text.split(words).length - 1;

/** The marked sentence that a charge is laid on; null where the charged words stand under no such mark. */
export function markedSentenceOf(quote: string, round: string | null | undefined, act: ApprovedAct | null | undefined, isRound1 = false): MarkedSentence | null {
  if (!act || !declaredActEnabled()) return null;
  const q = ` ${keystoneWords(withoutActLabels(quote))} `;
  if (!q.trim()) return null;
  const marked = [...sentencesMarkedTheAct(round, act.link), ...(isRound1 ? declaredSentence(round, act.link) : [])];
  const words = (s: string): string => ` ${keystoneWords(s)} `;
  const sentence = marked.find(s => words(s).includes(q) || q.includes(words(s)));
  if (!sentence) return null;
  const step = q.includes(words(sentence)) ? words(sentence) : q;
  const under = marked.reduce((n, s) => n + timesIn(words(s), step), 0);
  return { sentence, alsoUnmarked: timesIn(words(String(round || '')), step) > under };
}
export const actsAreAsked = (): boolean => declaredActEnabled() && frozenKeystoneEnabled();
