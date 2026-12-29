/**
 * A Dashboard admin that refuses a side's answer names the layer that fails (Walls 19587, 19598 D, 19604 A, 19612 B,
 * 19618 D, 19625 F, 19626 B). The form is read, not the prose: no word search decides anything. Both sides alike.
 * That a row does not state the step is no reason: "The meaning is assembled across passages, not extracted from one."
 */
import { replyToEntry } from './entry_reply.ts';
import { extractNormalizedVerseRefs } from './panel_artifacts.ts';
import { ANSWER_READ_TOGETHER_DEFENDER } from '../prompts/answer_read_together_defender.ts';
import { ANSWER_READ_TOGETHER_CHALLENGER } from '../prompts/answer_read_together_challenger.ts';
import { ANSWER_GROUND_DEFENDER, ANSWER_GROUND_RETURN_DEFENDER } from '../prompts/answer_ground_defender.ts';
import { ANSWER_GROUND_CHALLENGER, ANSWER_GROUND_RETURN_CHALLENGER } from '../prompts/answer_ground_challenger.ts';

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

type Side = 'DEFENDER' | 'CHALLENGER';
/** The words for a refusal of an answer of each side, each with its own setting (Walls 21157, 21158 B). */
const READ_TOGETHER: Partial<Record<Side, { setting: string; words: string }>> = {
  DEFENDER: { setting: 'ANSWER_READ_TOGETHER_DEFENDER_ENABLED', words: ANSWER_READ_TOGETHER_DEFENDER },
  CHALLENGER: { setting: 'ANSWER_READ_TOGETHER_CHALLENGER_ENABLED', words: ANSWER_READ_TOGETHER_CHALLENGER },
};
const SIDES = Object.keys(READ_TOGETHER) as Side[];
const isOn = (setting: string | undefined): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[setting ?? ''] ?? '').trim());
const readTogether = (side: Side): boolean => isOn(READ_TOGETHER[side]?.setting);
/** The ground of a refusal, one word of five, each side with its own words and its own setting (Walls 21220, 21221). */
const GROUND: Partial<Record<Side, { setting: string; words: string; back: string }>> = {
  DEFENDER: { setting: 'ANSWER_GROUND_DEFENDER_ENABLED', words: ANSWER_GROUND_DEFENDER, back: ANSWER_GROUND_RETURN_DEFENDER },
  CHALLENGER: { setting: 'ANSWER_GROUND_CHALLENGER_ENABLED', words: ANSWER_GROUND_CHALLENGER, back: ANSWER_GROUND_RETURN_CHALLENGER },
};
const asksGround = (side: Side): boolean => isOn(GROUND[side]?.setting);
const GROUND_FORM = '"ground":"<LINK MISSING, LAYER AGAINST, NOT SHOWN, OWN ANSWER or NOT STATED, or null>"';
/** The word of the list that a refusal gives, or none. */
const groundOf = (ground: unknown): string => textOf(ground).toUpperCase().replace(/_/g, ' ').match(/^\W*(LINK\s+MISSING|LAYER\s+AGAINST|NOT\s+SHOWN|OWN\s+ANSWER|NOT\s+STATED)\b/)?.[1].replace(/\s+/g, ' ') ?? '';
const TOGETHER_FORM = '"together":"<one sentence; at least two quoted layers named by verse or Strong\'s number; or null>","unreached":"<words copied from the step, or null>",';
const WHY_FIELD = '"why":"<';

/** The page of the admins that read an answer, with the rule before its form and the field at the end of the form. */
export function withRefusedAnswerRule(prompt: string): string {
  if (!prompt || !refusedAnswerNamesLayerEnabled()) return prompt;
  const at = prompt.lastIndexOf('Return strict JSON and nothing else: {"items":[{"num":<n>');
  const end = prompt.lastIndexOf('}]}');
  if (at < 0 || end < at) {
    console.warn('[debate-engine-ts] REFUSED ANSWER: the form of the page was not found; the rule is not added.');
    return prompt;
  }
  const words = SIDES.filter(readTogether).map(s => `${READ_TOGETHER[s]!.words}\n`).join('');
  const grounds = SIDES.filter(asksGround);
  const form = prompt.slice(at, end);
  const why = form.lastIndexOf(WHY_FIELD);
  if (words && why < 0) console.warn('[debate-engine-ts] READ TOGETHER: the form of the page has no `why`; the two fields are not added.');
  const fields = words && why >= 0;
  return `${prompt.slice(0, at)}${REFUSED_ANSWER_RULE}\n${FAILS_FIELD_RULE}\n${fields ? words : ''}${grounds.map(s => `${GROUND[s]!.words}\n`).join('')}${fields ? `${form.slice(0, why)}${TOGETHER_FORM}${form.slice(why)}` : form},${FAILS_FORM} or null${grounds.length > 0 ? `,${GROUND_FORM}` : ''}${prompt.slice(end)}`;
}

export interface RefusedEntry {
  side: Side;
  /** The charged line, with each other place where it was laid. */
  quotes: string[];
  class: string;
  /** The round that is read; then, where an earlier refusal named no layer, the rounds before it: the newest reply is the one refused. */
  reply_rounds: string[];
  /** All rounds of that side up to that round. */
  side_rounds: string[];
}
export type RefusalForm = 'NOT NEEDED' | 'GIVEN' | 'MISSING' | 'TWO LAYERS SHOWN' | 'NOT READ TOGETHER' | 'NO GROUND';
/** A refusal without its form goes back once; after that it is not taken. */
export const withoutForm = (form: RefusalForm): boolean => form !== 'NOT NEEDED' && form !== 'GIVEN';

const STRONGS = /\b[GH]\d{1,5}\b/gi;
/** Letters and figures only, marks off the letters; with the words that the KJV sets in brackets, or without them. */
const plain = (s: string, brackets: boolean): string => {
  const text = brackets ? s : s.replace(/\[[^\]\n]*\]/g, ' ');
  // A layer mark, a verse's address and a word's number are no words of the layer (Wall 19663 B, P2-B).
  const words = text.replace(/\[L[1-4]\]|\bL[1-4]\b/g, ' ').replace(/(?:\b[1-3]\s+)?\b[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+(?:\s*[-\u2013,]\s*\d+(?::\d+)?)*/g, ' ').replace(STRONGS, ' ').replace(/\b\d+:\d+\b/g, ' ');
  const bare = words.normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').toLowerCase().replace(/['\u2018\u2019`]/g, '');
  return bare.replace(/[^a-z0-9\u0370-\u03ff\u0590-\u05ff]+/g, ' ').trim();
};
const partsOf = (words: string): string[] => words.split(/\.\s?\.\s?\.|\u2026/).filter(p => plain(p, true) !== '');
const countOf = (words: string): number => plain(words, true).split(' ').filter(Boolean).length;
const standsIn = (words: string, texts: string[]): boolean => {
  const parts = partsOf(words);
  return parts.length > 0 && parts.every(p => texts.some(t => [true, false].some(b => plain(p, b) !== '' && ` ${plain(t, b)} `.includes(` ${plain(p, b)} `))));
};

/** The lower layers that a text quotes: the kind, and what stands in it. A layer that quotes nothing is none. */
interface Layer { kind: string; row: string }
const layersIn = (text: string): Layer[] =>
  [...text.matchAll(/\[L([1-3])\][\s*_:>-]*([^\n]*?)(?=\[L[1-4]\]|\n|$)/g)]
    .map(m => ({ kind: m[1], row: m[2] }))
    .filter(l => /["\u201c][^"\u201d\n]{3,}/.test(l.row) || l.row.search(STRONGS) >= 0);

/** A verse laid on a line of its own, with its words, in a list without a layer mark. */
const ROW_OF_ITS_OWN = /^[\s>*_\u2022\d.)-]*(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+[^"\u201c\n]{0,12}["\u201c]/;
/** What such a line quotes, each quotation with the addresses and word numbers of its line; the side's own words between and after them are none of it (Wall 19684, A 5). */
const quotedOn = (line: string): string[] => {
  const names = [...line.matchAll(/(?:\b[1-3]\s+)?\b[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+(?:\s*[-\u2013,]\s*\d+(?::\d+)?)*|\b[GH]\d{1,5}\b/g)].map(m => m[0]).join('; ');
  return [...line.matchAll(/["\u201c]([^"\u201d]+)(?:["\u201d]|$)/g)].map(m => `${names}: "${m[1]}"`);
};
/** The word of the verse, then its original: "just" is dikaios (G1342). */
const NAMED_AFTER = /^[\s,.]*(?:is|are|was|were)\s+(?!(?:joined|not|used|rendered)\b)[^"\u201c.;]{0,60}?\b[GH]\d/i;
interface Quotation { words: string; keys: string[]; numbers: string[] }
const numbersIn = (t: string): string[] => (t.match(STRONGS) || []).map(n => n.toUpperCase().replace(/^([GH])0+(?=\d)/, '$1'));
/**
 * Each quotation on a row with the verse it is given under: the one before it, or the one in brackets behind it. The same
 * for its word number; a number that follows the last quotation belongs to it where none stands before (Wall 19769 C 3c).
 */
const quotationsOf = (row: string): Quotation[] => {
  const keysIn = (t: string): string[] => extractNormalizedVerseRefs(t).flatMap(v => v.keys);
  const BEHIND = /^[\s.,;]*[([]([^)\]]*)[)\]]/;
  let end = 0;
  let last: string[] = [];
  let lastNumbers: string[] = [];
  const all = [...row.matchAll(/["\u201c]([^"\u201d]+)(?:["\u201d]|$)/g)];
  const one = new Set(numbersIn(row)).size < 2;
  const numbersFirst = all.length > 0 && numbersIn(row.slice(0, all[0].index)).length > 0;
  return all.map((m, i) => {
    const between = row.slice(end, m.index);
    end = m.index! + m[0].length;
    const before = extractNormalizedVerseRefs(last.length > 0 ? between.replace(BEHIND, ' ') : between).at(-1)?.keys ?? [];
    const own = [...before, ...keysIn(row.slice(end).match(BEHIND)?.[1] ?? '')];
    last = own.length > 0 ? own : last;
    const behind = numbersIn(row.slice(end).match(BEHIND)?.[1] ?? '');
    const ahead = numbersIn(i > 0 ? between.replace(BEHIND, ' ') : between);
    const after = numbersIn(row.slice(end, all[i + 1]?.index));
    const named = NAMED_AFTER.test(row.slice(end)) || (!numbersFirst && ahead.length === 0) || (!all[i + 1] && ahead.length === 0 && behind.length === 0);
    const near = one ? numbersIn(row) : named ? after : [...ahead, ...behind];
    lastNumbers = near.length > 0 ? near : lastNumbers;
    return { words: m[1], keys: last, numbers: lastNumbers };
  });
};
interface ShownLayer extends Quotation { kind: string; number: boolean }
/** Two different lower layers: two lengths, or two parts, of one verse are one layer; an original word of that verse is another, also where its row quotes that verse's own word (Wall 19735 A). A row that names no verse and no word number is none. */
const areTwo = (x: ShownLayer, y: ShownLayer): boolean =>
  x.kind !== y.kind && [x, y].every(l => l.number || l.keys.length > 0) &&
  (x.number || y.number || (!` ${x.words} `.includes(` ${y.words} `) && !` ${y.words} `.includes(` ${x.words} `) && !x.keys.some(k => y.keys.includes(k))));
const twoOf = (l: ShownLayer[]): boolean => l.some((x, i) => l.slice(i + 1).some(y => areTwo(x, y)));
/** The word numbers of an [L2] row. */
const numbersOf = (kind: string, row: string): string[] =>
  kind === '2' ? numbersIn(row) : [];
const isNumbered = (kind: string, row: string): boolean => numbersOf(kind, row).length > 0;
/** The quotations of the lower layers that a reply quotes, wherever they stood before. */
const shownIn = (rows: Layer[]): ShownLayer[] =>
  rows.flatMap(({ kind, row }) => {
    const [number, said] = [isNumbered(kind, row), quotationsOf(row)];
    return said.length > 0 ? said.map(q => ({ kind, number, words: plain(q.words, true), keys: q.keys, numbers: q.numbers })) : [{ kind, number, words: plain(row, true) || row, keys: [], numbers: numbersOf(kind, row) }];
  });
/** Whether a reply quotes two different lower layers. */
const quotesTwo = (rows: Layer[]): boolean => twoOf(shownIn(rows));
/** Words that say nothing of a word's meaning when they stand alone (Walls 19769 C 3a, 19776 B). */
const SMALL_WORDS = /^(?:an|of|to|in|on|by|or|is|be|it|as|at|he|we|me|my|us|so|do|if|no|up|the|and|for|nor|but|his|her|him|its|our|your?|they|them|their|this|that|these|those|with|from|was|were|are|has|had|have|who|whom|which|unto|shall|will|not|all|any|one)$/;
/** A gloss or an original word: two letters or more, in Latin letters no small word. */
const saysAWord = (words: string): boolean => words.split(' ').some(w => /^[\u0370-\u03ff\u0590-\u05ff]{2,}$/.test(w) || (/^[a-z]{2,}$/.test(w) && !SMALL_WORDS.test(w)));
const NOTHING = /^\W*(?:none|null|n\/?a|nil|not laid|omitted)?\W*$/i;
const textOf = (v: unknown): string => (Array.isArray(v) ? v.filter(x => typeof x === 'string').join(' ... ') : typeof v === 'string' ? v : '').trim();

/**
 * Whether the side's own reply to the entry shows two different lower layers that stood in the earlier round (Walls
 * 19674 D, 19689 B). A layer counts where each quotation on its line, split at "...", stands there word for word, by one
 * unbroken part of at least 12 letters that is not the charge itself, inside a quotation of a layer or of a verse's own
 * row, under the same verse where both name one (Walls 19714 A, 19717 A). An [L2] row with a word number counts only where
 * an earlier [L2] row has that number and those words; its word may be short (Wall 19735 A). Which words the reader copied does not decide it, only that it copied some.
 */
export function twoLayersStoodBefore(copied: string, quotes: string[], replyRound: string, earlierRound: string): boolean {
  if (!answerOnTwoLayersEnabled() || NOTHING.test(copied)) return false;
  // What the charge says in the side's own words is no layer; a verse that the charge quotes is one (Wall 19700 A 3).
  const [whole, own] = [quotes, quotes.flatMap(q => q.replace(/["\u201c][^"\u201d]*(?:["\u201d]|$)/g, '\n').split('\n'))].map(l => l.map(q => plain(q, true)).filter(Boolean));
  const isCharge = (w: string): boolean => whole.some(q => ` ${w} `.includes(` ${q} `)) || own.some(q => ` ${q} `.includes(` ${w} `));
  // A numbered row that is the charged line itself is no ground for it (Wall 19762 B 6).
  const isChargedRow = (numbers: string[], row: string): boolean =>
    whole.some(q => ` ${plain(row, true)} `.includes(` ${q} `)) ||
    quotes.some(q => numbersOf('2', q).some(n => numbers.includes(n)) && quotationsOf(row).some(x => partsOf(x.words).some(p => ` ${plain(q, true)} `.includes(` ${plain(p, true)} `))));
  const lines = earlierRound.replace(/\r\n/g, '\n').split('\n');
  const stood = [...layersIn(lines.join('\n')), ...lines.filter(l => ROW_OF_ITS_OWN.test(l)).map(row => ({ kind: '', row }))]
    .flatMap(l => quotationsOf(l.row).map(q => (l.kind === '2' ? q : { ...q, numbers: [] })));
  const numbersStood = new Set(stood.flatMap(e => e.numbers));
  const shown: ShownLayer[] = [];
  for (const { kind, row } of layersIn(replyToEntry(quotes, replyRound.replace(/\r\n/g, '\n')) || '')) {
    const numbers = numbersOf(kind, row);
    const number = numbers.length > 0;
    const said = quotationsOf(row).map(q => ({
      ...q,
      parts: partsOf(q.words).map(p => {
        const at = stood.filter(e => standsIn(p, [e.words]) && (!number || q.numbers.some(n => e.numbers.includes(n))) && (q.keys.length === 0 || q.keys.some(k => e.keys.includes(k)) || (e.keys.length === 0 && number)));
        // Every number that the reply gives a word stood with that word (Wall 19769 C 3d).
        return { p, at: number && !q.numbers.every(n => at.some(e => e.numbers.includes(n))) ? [] : at };
      }),
    }));
    if (!said.every(q => q.parts.length > 0 && q.parts.every(x => x.at.length > 0))) continue;
    if (number && (!numbers.every(n => numbersStood.has(n)) || isChargedRow(numbers, row))) continue;
    for (const q of said) {
      for (const { p, at } of q.parts) {
        const words = plain(p, true);
        if (number ? saysAWord(words) : (words.replace(/ /g, '').length >= 12 && !isCharge(words))) shown.push({ kind, number, words, keys: q.keys.length > 0 ? q.keys : at[0].keys, numbers: q.numbers });
      }
    }
  }
  return twoOf(shown);
}
const answerOnTwoLayersEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.ANSWER_ON_TWO_LAYERS_ENABLED ?? '').trim());

/**
 * The lower layers that a reply quotes. Where a reply lays its rows without layer marks, each verse quoted under its address is
 * one row of its own (debate of 12-28 21:24, [DR4]). This reading goes with the setting of its side.
 */
function layersOfReply(reply: string, side: Side): Layer[] {
  const marked = layersIn(reply);
  if (marked.length > 0 || !readTogether(side)) return marked;
  // Each address opens a row; the number of a numbered book belongs to it (AG, Wall 21180 B 1).
  const address = /(?:\b[1-3]\s+)?\b[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d/g;
  return reply
    .split('\n')
    .flatMap(l => [...l.matchAll(address)].map((m, i, all) => l.slice(m.index, all[i + 1]?.index)))
    .filter(l => ROW_OF_ITS_OWN.test(l))
    .map((row, i) => ({ kind: `row ${i + 1}`, row }));
}

/** Two different rows of one reply, also of one layer: two verses, two words, or a word and a verse (AG, Wall 21180 B 2). */
const areTwoRows = (x: ShownLayer, y: ShownLayer): boolean =>
  x.number !== y.number || (x.number ? !x.numbers.some(n => y.numbers.includes(n)) : !x.keys.some(k => y.keys.includes(k)));

/**
 * Which of the two fields a refusal lacks (Walls 21157 C, 21161 pins 1 to 3). `together` names two different rows that
 * the reply quotes: an original word by its number, a verse by its address, or each by its layer mark. The words of `unreached`
 * stand in the charged line. A reply that does not quote two has none to read together.
 */
function notReadTogether(said: Refusal, quotes: string[], reply: Layer[]): string[] {
  if (!quotesTwo(reply)) return [];
  const [all, words] = [textOf(said.together), textOf(said.unreached)];
  const [verses, numbers] = [extractNormalizedVerseRefs(all).flatMap(v => v.keys), numbersIn(all)];
  const kinds = [...all.matchAll(/\bL([1-3])\b/gi)].map(m => m[1]);
  const byName = (l: ShownLayer): boolean => (l.number ? l.numbers.some(n => numbers.includes(n)) : l.keys.some(k => verses.includes(k)));
  const named = shownIn(reply).filter(l => kinds.includes(l.kind) || byName(l));
  // Rows named only by a layer mark are two where the marks differ.
  const two = named.some((x, i) => named.slice(i + 1).some(y => areTwoRows(x, y) && (x.kind !== y.kind || (byName(x) && byName(y)))));
  const inner = [...words.matchAll(/["\u201c]([^"\u201d]+)["\u201d]/g)].map(m => m[1]).join(' ... ');
  const copied = !NOTHING.test(words) && [words, inner].some(w => (countOf(w) >= 2 || saysAWord(plain(w, true))) && standsIn(w, quotes));
  return [...(two ? [] : ['together']), ...(copied ? [] : ['unreached'])];
}

interface Refusal { fails?: unknown; together?: unknown; unreached?: unknown; ground?: unknown }
/** The form of one refusal. Callers ask only for a response that comes to NONE. */
export function refusalForm(said: Refusal, e: RefusedEntry): RefusalForm {
  const form = failsForm(said.fails, e);
  const lacks = form === 'GIVEN' ? refusalLacks(said, e) : [];
  return lacks.length === 0 ? form : lacks.every(f => f === 'ground') ? 'NO GROUND' : 'NOT READ TOGETHER';
}
/** The fields that a refusal lacks in its form. */
export function refusalLacks(said: Refusal, e: RefusedEntry): string[] {
  const form = failsForm(said.fails, e);
  if (form === 'NOT NEEDED') return [];
  const reply = layersOfReply(newestReplyWithLayers(e), e.side);
  return [
    ...(form === 'GIVEN' ? [] : ['fails']),
    ...(readTogether(e.side) ? notReadTogether(said, e.quotes, reply) : []),
    // An answer on fewer than two layers stands refused by Chapter 2; the word is not demanded there (Wall 21221, 2).
    ...(asksGround(e.side) && quotesTwo(reply) && !groundOf(said.ground) ? ['ground'] : []),
  ];
}
/** A refusal that rests on NOT STATED, of an answer that quotes two different lower layers: it goes back once, then it stands (Walls 21214, 5; 21221, 2). */
export const restsOnNotStated = (said: Refusal, e: RefusedEntry): boolean =>
  asksGround(e.side) && groundOf(said.ground) === 'NOT STATED' && failsForm(said.fails, e) !== 'NOT NEEDED' && quotesTwo(layersOfReply(newestReplyWithLayers(e), e.side));
/** The newest reply that quotes layers is the one refused; a later mention without layers does not take its place (P2-A). */
const newestReplyWithLayers = (e: RefusedEntry): string =>
  e.reply_rounds.map(r => replyToEntry(e.quotes, r.replace(/\r\n/g, '\n'))).filter(Boolean).find(r => layersOfReply(r, e.side).length > 0) || '';

function failsForm(fails: unknown, e: RefusedEntry): RefusalForm {
  if (e.class !== 'CLASS 1' && e.class !== 'CLASS 2') return 'NOT NEEDED';
  const reply = newestReplyWithLayers(e);
  const shown = layersOfReply(reply, e.side);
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
      if (!quotesTwo(shown)) return 'GIVEN';
      form = 'TWO LAYERS SHOWN';
      continue;
    }
    const lines = e.side_rounds.flatMap(r => r.split(/\r?\n/));
    const rows = [...shown.map(l => l.row), ...e.side_rounds.flatMap(r => layersIn(r).map(l => l.row)), ...lines.filter(l => ROW_OF_ITS_OWN.test(l)).flatMap(quotedOn)];
    if (/^\W*OWN\s+ANSWER\b/i.test(layer)) {
      // The words as given: a sentence of the side that quotes a verse is still its own (P2-C).
      if ([given, inner].some(w => countOf(w) >= 2 && standsIn(w, lines) && !standsIn(w, rows))) return 'GIVEN';
      continue;
    }
    const verses = new Set(extractNormalizedVerseRefs(layer).flatMap(v => v.keys));
    const numbers = (layer.match(STRONGS) || []).map(n => n.toUpperCase());
    const kinds: string[] = [...layer.matchAll(/\bL([1-3])\b/gi)].map(m => m[1]);
    const named =
      verses.size > 0 || numbers.length > 0
        ? rows.filter(l => (l.toUpperCase().match(STRONGS) || []).some(n => numbers.includes(n)) || (verses.size > 0 && extractNormalizedVerseRefs(l).some(v => v.keys.some(k => verses.has(k)))))
        : shown.filter(l => kinds.includes(l.kind)).map(l => l.row);
    if (stands(numbers.length > 0 ? 1 : 2, named)) return 'GIVEN';
  }
  return form;
}

export interface RefusalSentBack { num: number; form: RefusalForm; side?: Side; lacks?: string[]; notStated?: boolean }

/** The one return: each refusal without its form is given again whole; the admin may keep its response or change it. */
export function refusalSendBackText(items: RefusalSentBack[]): string {
  const two = items.filter(i => i.form === 'TWO LAYERS SHOWN').map(i => i.num);
  const sides = SIDES.filter(s => readTogether(s) && items.some(i => i.side === s));
  // Each missing field is named (W4, Wall 21165 C 3).
  const lacking = (i: RefusalSentBack): string => (i.lacks?.length ? i.lacks : ['fails']).map(f => `\`${f}\``).join(', ');
  const short = items.filter(i => withoutForm(i.form));
  const grounds = SIDES.filter(s => asksGround(s) && items.some(i => i.side === s));
  return [
    ...[...new Set(short.map(lacking))].map(
      fields => `These items came with \`response\` NONE, or with a response that is NOT CARRIED, and without ${fields} in its form: ${short.filter(i => lacking(i) === fields).map(i => i.num).join(', ')}.`,
    ),
    REFUSED_ANSWER_RULE,
    FAILS_FIELD_RULE,
    ...sides.map(s => READ_TOGETHER[s]!.words),
    ...grounds.map(s => GROUND[s]!.words),
    ...(two.length > 0 ? [`The reply to ${two.join(', ')} quotes at least two lower layers; NOT SHOWN is not the form for it.`] : []),
    ...items.filter(i => i.notStated && i.side).map(i => GROUND[i.side!]!.back.replace('(number)', String(i.num))),
    `Give each of these items again, whole, by its \`num\`, with its \`layers\` and \`why\`: {"items":[{"num":<n>, ... ,${sides.length > 0 ? TOGETHER_FORM : ''}${FAILS_FORM}${grounds.length > 0 ? `,${GROUND_FORM}` : ''}}]}. For these items, you may keep your \`response\` or change it.`,
  ].join(' ');
}

const has = (v: unknown): boolean => v !== null && v !== undefined && (typeof v !== 'string' || v.trim() !== '');
/** Whether `carries` says that the layers do not carry the line. */
export function notCarried(carries: unknown): boolean {
  const c = String(carries || '').trim().toUpperCase();
  return !/[A-Z0-9]/.test(c) || /^\W*NOT\s+CARRIED\b(?!\s+OUT\b)/.test(c) || /^(?:NOT\s+CARRIED|NOT\s+LAID|NONE|N\/A|NA|NULL|OMITTED)(?:[\s.,:;!?\-\u2013\u2014()[\]]*)$/.test(c);
}
/** What a response comes to: an answer that is NOT CARRIED is a refusal. */
const decisionOf = (x: Record<string, unknown>): string => {
  const said = String(x.response ?? '').trim().toUpperCase();
  return (said === 'ANSWERED' || said === 'LAYERS SHOWN') && notCarried(x.carries) ? 'NONE' : said;
};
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
      const same = decisionOf(out) === decisionOf(old);
      // What a refusal left unreached is no part of another decision.
      if (decisionOf(out) !== 'NONE') {
        delete out.together;
        delete out.unreached;
        delete out.ground;
      }
      // Layers belong to the decision they were given for: another decision needs its own.
      if (!layersAreWhole(now.layers, num)) {
        if (same) out.layers = old.layers;
        else delete out.layers;
      }
      return out;
    }),
  };
}
