/**
 * THE WORD question of the press check (words W1 draft 4, git fbf793e7b,
 * `fairjudge/w1/press_word/press_word_w1_d4.md`, section 1, word for word). Both sides alike.
 * Own switch `PRESS_WORD_QUESTION_ENABLED`, default OFF. Code checks the form only and changes no mark.
 */
import { e4lFold, e4lQuoteInRecord } from './panel_pipeline.ts';

export const PRESS_WORD_RULE =
  'THE WORD. Where the MEANS rests on the sense of a word or phrase, that sense is one of the facts it needs. Quoted verse words must use that word or phrase in that sense, or state that sense. The word is the original Hebrew or Greek word where the record gives it; where it does not, the English word. A gloss is one layer; alone it does not show the sense. The verse whose word is in dispute does not show that sense itself, unless its words state it. Where no quoted verse words show the sense, the press is NOT FOOTED, and the sense is its FACT. The same holds where the MEANS says a word CAN have a sense.';
/** Stands after FOOTED, and after the FACT of NOT FOOTED, in the reply lines. */
export const PRESS_WORD_REPLY_ENTRY =
  '-- SENSE "<word>: <sense>" = <Book Ch:V> "<verse words that use or state it>", or = NONE, or SENSE NOT AT ISSUE';
export const PRESS_WORD_REPLY_NOTE =
  'One entry for each word or phrase whose sense the MEANS needs. One NONE makes the press NOT FOOTED.';

export interface PressSenseEntry {
  sense: string;
  /** Empty where the entry says NONE or names no verse with its words. */
  quotes: Array<{ ref: string; words: string }>;
  from_pressed_verse: boolean;
}

const HEAD_RE = /(?:\bSENSE\s+)?["\u201c]([^"\u201c\u201d=]+)["\u201d]\s*=|\bSENSE\s+([^"\u201c\u201d=]+?)\s*=/gi;
const VERSE_RE = /((?:[1-3]\s)?[A-Z][A-Za-z]*(?:\s(?:of|the|and|[A-Z][A-Za-z]*))*\s\d+:\d+(?:[-\u2013]\d+)?):?\s*["\u201c]([^"\u201c\u201d]+)["\u201d]/g;
const verseKey = (ref: string): string => ref.toLowerCase().replace(/\s+/g, ' ').replace(/(:\d+).*$/, '$1').trim();

/** The SENSE field stands before [L1]; the rest is the reason as the live check knows it. */
function splitSense(reason: string): { field: string; rest: string } {
  const m = reason.match(/^([\s\S]*?)\bSENSE\b([\s\S]*?)(\[L1\][\s\S]*)$/i);
  if (!m) return { field: '', rest: reason };
  return { field: `SENSE${m[2]}`, rest: m[1] + m[3] };
}

/** The reason without its SENSE field, so that a sense quote never counts for a layer. */
export const withoutPressSense = (reason: string): string => splitSense(reason).rest;

export function parsePressSense(reason: string, pressedRef: string): { entries: PressSenseEntry[]; not_at_issue: boolean } {
  const { field } = splitSense(reason);
  const heads = [...field.matchAll(HEAD_RE)];
  const entries = heads.map((h, i) => {
    const body = field.slice(h.index + h[0].length, heads[i + 1]?.index).trim();
    const quotes = /^NONE\b/i.test(body) ? [] : [...body.matchAll(VERSE_RE)].map(v => ({ ref: v[1], words: v[2] }));
    return {
      sense: (h[1] ?? h[2]).trim(),
      quotes,
      from_pressed_verse: quotes.some(q => verseKey(q.ref) === verseKey(pressedRef)),
    };
  });
  return { entries, not_at_issue: /\bSENSE\s+NOT\s+AT\s+ISSUE\b/i.test(field) };
}

/** What a FOOTED line lacks in its SENSE field. A NOT FOOTED line is not checked, and no mark is changed. */
export function pressSenseFaults(status: string, reason: string, pressedRef: string, roundsText: string): string[] {
  if (status.trim().toUpperCase() !== 'FOOTED') return [];
  const { entries, not_at_issue } = parsePressSense(reason, pressedRef);
  if (entries.length === 0) return not_at_issue ? [] : ['SENSE absent'];
  const record = e4lFold(roundsText);
  return entries.flatMap(e => {
    if (e.quotes.length === 0) return [`SENSE "${e.sense}" has no quoted verse words`];
    return e.quotes.every(q => e4lQuoteInRecord(q.words, record)) ? [] : [`SENSE "${e.sense}": quoted words do not stand in the record`];
  });
}

/** Printed beside the entry in the log, for the count. */
export function pressSenseNote(reason: string, pressedRef: string): string {
  const own = parsePressSense(reason, pressedRef).entries.filter(e => e.from_pressed_verse);
  return own.length > 0 ? ` [SENSE "${own.map(e => e.sense).join('"; "')}": from the pressed verse]` : '';
}
