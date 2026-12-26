/**
 * A Dashboard admin that refuses a side's answer names the layer that fails (Walls 19587, 19598 D, 19604 A, 19612 B,
 * 19618 D, 19625 F, 19626 B). The form is read, not the prose: no word search decides anything. Both sides alike.
 * That a row does not state the step is no reason: "The meaning is assembled across passages, not extracted from one."
 */
import { replyToEntry } from './entry_reply.ts';
import { extractNormalizedVerseRefs } from './panel_artifacts.ts';

export function refusedAnswerNamesLayerEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.REFUSED_ANSWER_NAMES_LAYER_ENABLED ?? '').trim());
}

/** Wall 19598 D, with the addition of W3 for the side's own answer. The sentence in quotation marks is Chapter 2, Layer 3. */
export const REFUSED_ANSWER_RULE =
  "Where the side quoted lower layers for a step marked as inference and `response` is NONE, `why` names the quoted layer whose link to the step does not hold, and says what in its words is against that link; or it names which of two lower layers is not shown; or it copies the words of the step's reason that are the side's own answer and stand in no quoted layer. The rows are read together: \"The meaning is assembled across passages, not extracted from one.\" That a row, or each row alone, does not state the step is no reason.";
/** Wall 19611 E 3, with the pin of 19622 on NOT SHOWN. */
export const FAILS_FIELD_RULE =
  "`fails` gives the same by form: `layer`, the verse or Strong's number of that quoted layer, or NOT SHOWN, or OWN ANSWER; and `words`, the words copied from it. With NOT SHOWN, `words` copies the step that lacks the layer. Otherwise `fails` is null.";
const FAILS_FORM = '"fails":{"layer":"<verse, Strong\'s number, NOT SHOWN or OWN ANSWER>","words":"<words copied>"}';

/** The page of the admins that read an answer, with the rule before its form and the field at the end of the form. */
export function withRefusedAnswerRule(prompt: string): string {
  if (!prompt || !refusedAnswerNamesLayerEnabled()) return prompt;
  const at = prompt.lastIndexOf('Return strict JSON and nothing else: {"items":[{"num":<n>');
  const end = prompt.lastIndexOf('}]}');
  if (at < 0 || end < at) {
    console.warn('[debate-engine-ts] REFUSED ANSWER: the form of the page was not found; the rule is not added.');
    return prompt;
  }
  return `${prompt.slice(0, at)}${REFUSED_ANSWER_RULE}\n${FAILS_FIELD_RULE}\n${prompt.slice(at, end)},${FAILS_FORM} or null${prompt.slice(end)}`;
}

export interface RefusedEntry {
  /** The charged line, with each other place where it was laid. */
  quotes: string[];
  class: string;
  /** The round that is read; then, where an earlier refusal named no layer, the rounds before it: the newest reply is the one refused. */
  reply_rounds: string[];
  /** All rounds of that side up to that round. */
  side_rounds: string[];
}
export type RefusalForm = 'NOT NEEDED' | 'GIVEN' | 'MISSING' | 'TWO LAYERS SHOWN';

/** Letters and figures only, marks off the letters; with the words that the KJV sets in brackets, or without them. */
const plain = (s: string, brackets: boolean): string => {
  const text = brackets ? s : s.replace(/\[[^\]\n]*\]/g, ' ');
  const bare = text.normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').toLowerCase().replace(/['\u2018\u2019`]/g, '');
  return bare.replace(/[^a-z0-9\u0370-\u03ff\u0590-\u05ff]+/g, ' ').trim();
};
const partsOf = (words: string): string[] => words.split(/\.\s?\.\s?\.|\u2026/).filter(p => plain(p, true) !== '');
const countOf = (words: string): number => plain(words, true).split(' ').filter(Boolean).length;
const standsIn = (words: string, texts: string[]): boolean => {
  const parts = partsOf(words);
  return parts.length > 0 && parts.every(p => texts.some(t => [true, false].some(b => plain(p, b) !== '' && ` ${plain(t, b)} `.includes(` ${plain(p, b)} `))));
};

const STRONGS = /\b[GH]\d{1,5}\b/gi;
/** The lower layers that a text quotes: the kind, and what stands in it. A layer that quotes nothing is none. */
const layersIn = (text: string): Array<{ kind: string; row: string }> =>
  [...text.matchAll(/\[L([1-3])\][\s*_:>-]*([^\n]*?)(?=\[L[1-4]\]|\n|$)/g)]
    .map(m => ({ kind: m[1], row: m[2] }))
    .filter(l => /["\u201c][^"\u201d\n]{3,}/.test(l.row) || l.row.search(STRONGS) >= 0);

const NOTHING = /^\W*(?:none|null|n\/?a|nil|not laid|omitted)?\W*$/i;
const textOf = (v: unknown): string => (Array.isArray(v) ? v.filter(x => typeof x === 'string').join(' ... ') : typeof v === 'string' ? v : '').trim();

/** The form of one refusal. Callers ask only for a response that comes to NONE. */
export function refusalForm(fails: unknown, e: RefusedEntry): RefusalForm {
  if (e.class !== 'CLASS 1' && e.class !== 'CLASS 2') return 'NOT NEEDED';
  const reply = e.reply_rounds.map(r => replyToEntry(e.quotes, r.replace(/\r\n/g, '\n'))).find(Boolean) || '';
  const shown = layersIn(reply);
  if (shown.length === 0 || !/\[L4\]|\binfer/i.test([...e.quotes, reply].join('\n'))) return 'NOT NEEDED';
  let form: RefusalForm = 'MISSING';
  for (const one of Array.isArray(fails) ? fails : [fails]) {
    const f = one && typeof one === 'object' ? (one as Record<string, unknown>) : {};
    const [layer, given] = [textOf(f.layer), textOf(f.words)];
    if (NOTHING.test(layer) || NOTHING.test(given)) continue;
    // Words given together with their verse: the part in quotation marks is enough.
    const inner = [...given.matchAll(/["\u201c]([^"\u201d]+)["\u201d]/g)].map(m => m[1]).join(' ... ');
    const stands = (least: number, texts: string[]): boolean => [given, inner].some(w => countOf(w) >= least && standsIn(w, texts));
    if (/^\W*NOT\s+SHOWN\b/i.test(layer)) {
      if (!stands(2, [...e.quotes, ...e.side_rounds])) continue;
      if (new Set(shown.map(l => l.kind)).size < 2) return 'GIVEN';
      form = 'TWO LAYERS SHOWN';
      continue;
    }
    const lines = e.side_rounds.flatMap(r => r.split(/\r?\n/));
    if (/^\W*OWN\s+ANSWER\b/i.test(layer)) {
      const rows = e.side_rounds.flatMap(r => layersIn(r).map(l => l.row));
      if (stands(2, lines) && !stands(2, rows)) return 'GIVEN';
      continue;
    }
    const verses = new Set(extractNormalizedVerseRefs(layer).flatMap(v => v.keys));
    const numbers = (layer.match(STRONGS) || []).map(n => n.toUpperCase());
    const kinds: string[] = [...layer.matchAll(/\bL([1-3])\b/gi)].map(m => m[1]);
    const named =
      verses.size > 0 || numbers.length > 0
        ? lines.filter(l => (l.toUpperCase().match(STRONGS) || []).some(n => numbers.includes(n)) || (verses.size > 0 && extractNormalizedVerseRefs(l).some(v => v.keys.some(k => verses.has(k)))))
        : shown.filter(l => kinds.includes(l.kind)).map(l => l.row);
    if (stands(numbers.length > 0 ? 1 : 2, named)) return 'GIVEN';
  }
  return form;
}

export interface RefusalSentBack { num: number; form: RefusalForm }

/** The one return: each refusal without its form is given again whole; the admin may keep its response or change it. */
export function refusalSendBackText(items: RefusalSentBack[]): string {
  const two = items.filter(i => i.form === 'TWO LAYERS SHOWN').map(i => i.num);
  return [
    `These items came with \`response\` NONE, or with a response that is NOT CARRIED, and without \`fails\` in its form: ${items.map(i => i.num).join(', ')}.`,
    REFUSED_ANSWER_RULE,
    FAILS_FIELD_RULE,
    ...(two.length > 0 ? [`The reply to ${two.join(', ')} quotes at least two lower layers; NOT SHOWN is not the form for it.`] : []),
    `Give each of these items again, whole, by its \`num\` and with its \`layers\`: {"items":[{"num":<n>, ... ,${FAILS_FORM}}]}. You may keep your \`response\` or change it.`,
  ].join(' ');
}

const has = (v: unknown): boolean => v !== null && v !== undefined && (typeof v !== 'string' || v.trim() !== '');
const RESPONSES = /^(?:ANSWERED|LAYERS SHOWN|WITHDRAWN|NARROWED|NOT CIRCULAR|NONE)$/i;

/** Puts each item given again in the place of the first; a field that the return leaves blank stays as it was. */
export function withItemsGivenAgain(
  first: Record<string, unknown>,
  again: Record<string, unknown>,
  nums: number[],
  layersAreWhole: (layers: unknown, num: number) => boolean,
): Record<string, unknown> {
  const items = Array.isArray(first.items) ? (first.items as unknown[]) : [];
  const rec = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  const list = (Array.isArray(again.items) ? again.items : [again]).map(rec);
  const taken = new Set<number>();
  return {
    ...first,
    items: items.map((raw, i) => {
      const old = rec(raw);
      const num = Number(old?.num);
      if (!old || !nums.includes(num) || taken.has(num)) return raw;
      taken.add(num);
      const now = list.find(x => x && has(x.num) && Number(x.num) === num) ?? list.find(x => x && x.id === `items[${i}]`) ?? rec(again[`items[${i}]`]) ?? rec(again[String(num)]);
      if (!now) return raw;
      const out: Record<string, unknown> = { ...old };
      for (const [k, v] of Object.entries(now)) {
        if (!has(v) || k === 'num' || k === 'id') continue;
        if (k === 'response' && !RESPONSES.test(String(v).trim())) continue;
        if (k === 'laid_again' && !/^(?:YES|NO)$/i.test(String(v).trim())) continue;
        out[k] = v;
      }
      const same = String(out.response ?? '').trim().toUpperCase() === String(old.response ?? '').trim().toUpperCase();
      // Layers belong to the decision they were given for: another decision needs its own.
      if (!layersAreWhole(now.layers, num)) {
        if (same) out.layers = old.layers;
        else delete out.layers;
      }
      return out;
    }),
  };
}
