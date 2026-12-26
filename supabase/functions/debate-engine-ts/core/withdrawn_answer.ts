/**
 * The withdrawn answer at the collision (Wall 18906 A 6, 18909, 18911, plan 18990). Where a side withdrew, in quoted
 * words, the answer it had laid under a verse pressed at a collision, each judge is asked again at that collision
 * before its vote is final. One rule for both sides. Code finds the case and prints it; it gives and changes no grade.
 */
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import { TAKES_BACK_VERB, withoutListMark } from './entry_reply.ts';
import { sideAnsweredPressedVerse, type CanonicalChecklist, type LedgerSide } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;

export function withdrawnAnswerEnabled(): boolean {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return /^(?:1|true|yes|on)$/i.test(String(env?.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED ?? '').trim());
}

export interface WithdrawnAnswerItem {
  item_id: string;
  side: LedgerSide;
  link: string | null;
  /** The press lines of the checklist at this collision. `answered`: an answer block stands there, so UNANSWERED cannot be entered. */
  presses: Array<{ id: string; verse: string; means: string; answered: boolean }>;
  /** The side's last block that held the withdrawn words, whole. */
  answer: { round: string; text: string };
  /** The withdrawal with the rest of its section: what the side says still stands is read beside it. */
  withdrawal: { round: string; text: string };
  /** What the side lays on the same verse in the round of the withdrawal (Wall 18993, W4). */
  new_answers: string[];
}

/** The item as one judge gets it, with that judge's own grade and its marks on the answers pressed there, by ID. */
export type AskedWithdrawnAnswer = WithdrawnAnswerItem & { judge_grade: string; own_marks: Record<string, string> };

/** The sentence on the judge's marks, word for word (Wall 19015 A). */
export const WITHDRAWN_ANSWER_MARKS =
  'Your marks on the answers pressed at this collision are your own to grade again too, in the same reply.';

/** The sentence on the reply, word for word (Wall 18996 A, final at 18997 A). */
export const WITHDRAWN_ANSWER_REPLY =
  'This item is your own to grade. Under WITHDRAWN stand the words in which this side takes back a part or the whole of the answer under THE LAST ANSWER. Weigh this collision again by Commitment 7, with that withdrawal in the record, and give in `new_grade` your own grade for it, the same as on your sheet or another. `reason` (your statement), `layers.l1` to `layers.l4`, and their links are filled in alike for either.';

const QUOTE = /["\u201C]([^"\u201C\u201D]+)["\u201D]/g;
const plain = (s: string): string =>
  s.replace(/\[[CD]R[1-4]\]/gi, ' ').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
const refsOf = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => r.key).filter(Boolean);
const WITHDRAWS = new RegExp(`^(?:(?:CURED|WITHDRAWN|and|so|therefore)[:,]?\\s+)?I\\s+(?:also\\s+|now\\s+|therefore\\s+)?${TAKES_BACK_VERB}\\b`, 'i');
const WITHDRAWS_IT = new RegExp(`\\b${TAKES_BACK_VERB}\\s+(?:it|this|that|them)\\b`, 'i');
const REFUSED = /\b(?:nothing|not|never|refuse[ds]?|cannot|none)\b|n['\u2019]t\b/i;

/** A line that is only a quotation, its round tag and the mark of its list allowed. */
const ONLY_QUOTED = /^[\s>*\u2022\u2013-]*(?:\d+[.)]\s+)?(?:\[[CD]R[1-4]\]:?\s*)?\u0001\d+\u0002[.,;]?(?:\s+and)?\s*$/;
/** The list that follows a closing colon: its lines up to the first that is not only a quotation (W4, Wall 19757 A 2; AG, Wall 19758 A 2). */
const listAfter = (lines: string[]): string => {
  const end = lines.findIndex(l => l.trim() && !ONLY_QUOTED.test(l));
  return lines.slice(0, end < 0 ? undefined : end).join('\n');
};

/** Whether a paragraph is one quotation and nothing else. */
const isOnlyQuoted = (paragraph: string): boolean =>
  ONLY_QUOTED.test(paragraph.trim().replace(/\*+/g, '').replace(QUOTE, () => '\u00010\u0002'));

/**
 * The words that a paragraph withdraws: the quotes in the sentence that withdraws, the quote that is the whole sentence
 * before "I withdraw it", the paragraph before it too where that one is only a quotation (AG, Wall 19832, BUG-R84-WA1),
 * and the list after a closing colon. A sentence that denies withdraws nothing.
 */
export function wordsWithdrawn(paragraph: string, next = '', previous = ''): string[] {
  const quotes: string[] = [];
  const mask = (t: string): string => t.replace(/\*+/g, '').replace(QUOTE, (_m, q: string) => `\u0001${quotes.push(q) - 1}\u0002${/[.?!]\s*$/.test(q) ? '.' : ''}`);
  const masked = mask(paragraph);
  const sentences = masked.split(/(?<=[.?!])\s+(?=[A-Z[\u0001])|\n+/).map(withoutListMark).filter(Boolean);
  const inside = (x: string): string[] => [...x.matchAll(/\u0001(\d+)\u0002/g)].map(m => quotes[Number(m[1])]);
  const out = sentences.flatMap((x, i) => {
    if (!WITHDRAWS.test(x) || REFUSED.test(x)) return [];
    const own = inside(x);
    const before = sentences[i - 1] ?? (isOnlyQuoted(previous) ? withoutListMark(mask(previous).trim()) : '');
    if (WITHDRAWS_IT.test(x) && /^(?:\[[CD]R[1-4]\]\s*)?\u0001\d+\u0002\.?$/.test(before)) own.push(...inside(before));
    if (/:$/.test(x)) {
      const lines = masked.split('\n');
      const below = lines.slice(lines.findIndex(l => l.trim().endsWith(x)) + 1);
      own.push(...inside(listAfter(below)));
      if (i === sentences.length - 1) {
        const all = mask(next).split('\n');
        own.push(...inside(/^\s*(?:[-*\u2022]\s|\d+[.)]\s)/.test(next) ? listAfter(all) : all.every(l => !l.trim() || ONLY_QUOTED.test(l)) ? all.join('\n') : ''));
      }
    }
    return own;
  });
  return out.filter(q => plain(q).split(' ').length >= 5);
}

const BLOCK_START = /\n(?=\s*(?:#{1,6}\s|[*_]*ANSWER\s*:|[-*_\u2022\s]*MEANS\b|[-*\s_]*\[L1\]))/i;

const MEANS_LINE = /^[-*_\u2022\s]*MEANS\b/i;
const FIRST_LAYER = /^[-*\s_]*\[L1\]/i;
/** A rule line, or nothing: it ends no answer. */
export const isRuleLine = (piece: string): boolean => /^[-*_\s]*$/.test(piece);
/** Whether further sets of layers belong to this block: its head names a verse, or is a MEANS line that quotes the press (Walls 19438 C, 19443 A). */
export function headBindsSets(block: string): boolean {
  const lines = block.trim().split('\n');
  const first = lines.findIndex(l => FIRST_LAYER.test(l));
  return lines.slice(0, first < 0 ? undefined : first).some(l =>
    (/^\s*#{1,6}\s|^\W*ANSWER\s*:|^\W*(?:\d+[.)]\s*)?Answers?\s+to\s/i.test(l) && refsOf(l).length > 0) || (MEANS_LINE.test(l) && /["\u201C]/.test(l)));
}
/** The head line of a block. A title without a verse above the head of the answer is not that head (Wall 19462, LOW 1). */
const headLine = (block: string): string => {
  const lines = block.trim().split('\n').filter(l => l.trim());
  const first = lines.findIndex(l => FIRST_LAYER.test(l));
  // A sentence that leads to the head is not the head (Wall 19663 B 1).
  const head = lines.slice(0, first < 0 ? undefined : first).find(l => !MEANS_LINE.test(l) && (headBindsSets(l) || (/^\W*ANSWERED\b/i.test(l) && refsOf(l).length > 0)));
  if (head) return head;
  return lines.find(l => !/^\s*#{1,6}\s/.test(l) || refsOf(l).length > 0) ?? lines[0];
};
/** Whether a piece of a round belongs to the block before it: a set of layers under its head, or a MEANS line under the head of an answer (Walls 19448 B 2, 19449 WA-1, RR-8a). */
export function belongsTo(piece: string, before: string | undefined): boolean {
  if (!before?.trim()) return false;
  if (FIRST_LAYER.test(piece)) return headBindsSets(before);
  const head = headLine(before);
  return MEANS_LINE.test(piece) && !MEANS_LINE.test(head) && headBindsSets(head);
}

/** The blocks of a round: every set of layers under such a head stands in the block of that head. */
const blocksOf = (text: string): string[] =>
  text.split(BLOCK_START).filter(x => !isRuleLine(x)).reduce<string[]>((out, piece) => {
    if (belongsTo(piece, out[out.length - 1])) out[out.length - 1] += `\n${piece}`;
    else out.push(piece);
    return out;
  }, []);

/** The verses a block takes up: those of its head line and of its [L1]. */
const headVerses = (block: string): string[] => {
  const lines = block.trim().split('\n');
  // The head is the line that `belongsTo` reads as the head (Wall 19618 C 3).
  const head = headLine(block);
  return refsOf([headBindsSets(head) || /^\W*ANSWERED\b/i.test(head) ? head : lines[0], ...lines.slice(1).filter(l => /\[L1\]/i.test(l))].join('\n'));
};

/** The verses that a block lays at [L3]. */
const furtherVerses = (block: string): string[] => refsOf(block.split('\n').filter(l => /\[L3\]/i.test(l)).join('\n'));

/** One item for each collision, the latest withdrawal first. Quoted words of the other side are not a side's own. */
export function withdrawnAnswerItems(rounds: Rounds, checklist: CanonicalChecklist | null | undefined): WithdrawnAnswerItem[] {
  if (!withdrawnAnswerEnabled() || !checklist) return [];
  const items: WithdrawnAnswerItem[] = [];
  const found = (['DEFENDER', 'CHALLENGER'] as const).flatMap(side => {
    const tag = side === 'DEFENDER' ? 'CR' : 'DR';
    return [4, 3, 2].flatMap(n => {
      const paras = String(rounds[`${tag}${n}`] || '').split(/\n\s*\n/);
      return paras.flatMap((para, i) => {
        const words = wordsWithdrawn(para, paras[i + 1], paras[i - 1]);
        if (words.length === 0) return [];
        const rest = paras.slice(i + 1);
        const end = rest.findIndex(p => /^\s*(?:#{1,6}\s|-{3,}\s*$)/.test(p));
        return [{ side, tag, n, words, text: [...(WITHDRAWS_IT.test(para.trim().split(/(?<=[.?!])/)[0]) && isOnlyQuoted(paras[i - 1] || '') ? [paras[i - 1]] : []), para, ...(end < 0 ? rest : rest.slice(0, end))].join('\n\n').trim() }];
      });
    });
  });
  /** The last block before round `n` that holds withdrawn words and takes up one of the verses. */
  const blockOf = (w: (typeof found)[number], words: string[], verses: string[], taken: (b: string) => string[]): { round: string; text: string } | null => {
    for (let k = w.n - 1; k >= 1; k--) {
      const at = blocksOf(String(rounds[`${w.tag}${k}`] || ''))
        .filter(b => taken(b).some(r => verses.includes(r)) && words.some(q => ` ${plain(b)} `.includes(` ${plain(q)} `)));
      if (at.length > 0) return { round: `${w.tag}${k}`, text: at[at.length - 1].trim() };
    }
    return null;
  };
  const versesOf = (c: { verse: string; verses?: string[] }): string[] => (c.verses?.length ? c.verses : [c.verse]).flatMap(refsOf);
  // Withdrawn words whose block takes up no pressed verse at its head or [L1] are looked for at the verses of its [L3] (AG, Wall 19832, BUG-R84-WA2).
  const further = new Map(found.map(w => [w, w.words.filter(q => !(checklist.collisions || []).some(c => c.target_side === w.side && blockOf(w, [q], versesOf(c), headVerses)))]));
  for (const c of checklist.collisions || []) {
    const verses = versesOf(c);
    for (const w of found) {
      if (w.side !== c.target_side || items.some(x => x.item_id === c.id)) continue;
      const own = blockOf(w, w.words, verses, headVerses);
      const taken = own ? headVerses : furtherVerses;
      const answer = own ?? blockOf(w, further.get(w)!, verses, furtherVerses);
      if (!answer) continue;
      const under = taken(answer.text).filter(r => verses.includes(r));
      items.push({
        item_id: c.id,
        side: c.target_side,
        link: c.target_side === 'DEFENDER' ? c.def_link : c.chal_link,
        presses: (checklist.pressed_verses || [])
          .filter(v => v.side === c.target_side && refsOf(v.verse).some(r => verses.includes(r)))
          .map(v => ({ id: v.id, verse: v.verse, means: v.means, answered: sideAnsweredPressedVerse(rounds, v.side, v.verse) })),
        answer,
        withdrawal: { round: `${w.tag}${w.n}`, text: w.text },
        new_answers: blocksOf(String(rounds[`${w.tag}${w.n}`] || ''))
          .filter(b => b.trim().includes('\n') && headVerses(b).some(r => under.includes(r)) && !b.includes(w.text))
          .map(b => b.trim()),
      });
    }
  }
  return items;
}
