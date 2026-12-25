/**
 * No layer is skipped (operator, 19:13 CST 12-24: "You can't have a layer 4 without the supporting 3").
 * 1. The words of Wall 18393 B, 18394 B 4 and 18397 B, put into every request to a judge, a reader or an enforcer.
 * 2. The served sheet: the Hebrew or Greek of each verse the request names, so that `l2` is never made up. It is
 *    read from `original_words` and `kjv_word_map`; nothing of the Oracle's served corpus is on it.
 */
import { formatMorphPlain } from './morph_decoder.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';

/** The operator's own sentences, 19:13 CST 12-24 (Wall 18397 B 1). */
export const LAYERS_STRUCTURE_RULE =
  "You can't have a layer 2 without a layer 1. You can't have a layer 3 without a layer 1 and a layer 2. You can't have a layer 4 without the supporting 3. You cannot skip a step to create or establish a L4. To argue, you need to argue from 2 of those lower layers.";

const NO_VERSE_IN_LINE =
  'is the [L1] verse of the link that line belongs to, whole; where it belongs to no link, the first verse quoted in the block in which it stands, whole.';
const COLLISION_VERSE =
  'A collision takes the pressed verse as `l1`, the first where a press lays several; the others, and the verse of the other link, stand in `l3`.';

/** Each edit: [text in a request, its replacement]. The longer text stands before the shorter one it holds. */
const EDITS: ReadonlyArray<readonly [string, string]> = [
  // `l4`: his sentences before the sentence of the book.
  [`\`l4\`, your decision. ${CHAPTER2_LAYER4_RULE_VERBATIM}`, `\`l4\`, your decision. ${LAYERS_STRUCTURE_RULE} ${CHAPTER2_LAYER4_RULE_VERBATIM}`],
  // `l1`, where the line quotes no verse.
  [
    'Where the decision turns on the words of the record and on no verse, write `l1`: NO VERSE, and quote those words with their round tag. `l3` holds other words of the record, quoted with their round tag, or a supporting verse, whole. `links` holds one sentence for each. `l4` stands on both.',
    `Where the line quotes no verse, \`l1\` ${NO_VERSE_IN_LINE} ${COLLISION_VERSE}`,
  ],
  [
    'Where the decision turns on the words of the record and on no verse, write [L1] NO VERSE, and quote those words with their round tag. [L3] holds other words of the record, quoted with their round tag, or a supporting verse, whole. [L4] stands on both.',
    `Where the line quotes no verse, [L1] ${NO_VERSE_IN_LINE}`,
  ],
  [
    '[L1] <verse whole, or NO VERSE and the quoted words of the record with their round tag> | [L2] <word, or NOT LAID> | [L3] <verses whole, or other quoted words of the record with their round tag>',
    '[L1] <verse, whole> | [L2] <its Hebrew or Greek word> | [L3] <supporting verses, whole>',
  ],
  // `l2`.
  ['the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID', 'the Hebrew or Greek of that verse, as laid in the record or on the served sheet'],
  ['the Hebrew or Greek of that verse as laid in the record (or NOT LAID)', 'the Hebrew or Greek of that verse as laid in the record or on the served sheet'],
  ['the Hebrew or Greek of that verse as laid in the record, or NOT LAID', 'the Hebrew or Greek of that verse, as laid in the record or on the served sheet'],
  ['Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID.', 'Where no side laid the Hebrew or Greek of the verse, `l2` takes it from the served sheet.'],
  ['(use Hebrew or Greek from the record, or "NOT LAID" if none is laid)', '(use Hebrew or Greek from the record or the served sheet)'],
  ['Layer 2 or NOT LAID, Layer 3', 'Layer 2, Layer 3'],
  ['"... or NOT LAID"', '"..."'],
  ['<Hebrew/Greek as laid, or NOT LAID>', '<Hebrew/Greek as laid or on the served sheet>'],
  ['`l2`, the word, where your ruling rests on it;', '`l2`, the word;'],
  ['<one sentence if l2 laid>', '<one sentence>'],
  ['<one sentence if l3 laid>', '<one sentence>'],
  ['A layer marked NOT LAID has no link.\n', ''],
  ['A layer marked NOT LAID has no link. ', ''],
  [' and gloss when a word is at issue', ' and gloss'],
  [' when a word is at issue', ''],
  [' when word at issue', ''],
  [" (Strong's) when at issue", " (Strong's)"],
  [" & Strong's when at issue", " & Strong's"],
  ['Hebrew/Greek when at issue', 'Hebrew/Greek'],
  ['Hebrew/Greek word when at issue', 'Hebrew/Greek word'],
  // `links`: from the layers the decision is argued from.
  ['`links`, for each lower layer shown, one sentence', '`links`, one sentence for each lower layer the decision is argued from, at least two'],
  [
    'with the link from each lower layer shown to the inference, one sentence for each',
    'with the link from each lower layer the inference is argued from, at least two, one sentence for each',
  ],
  ['the link from each lower layer shown to the inference, one sentence for each', 'the link from each lower layer the inference is argued from, at least two, one sentence for each'],
  ['A line that lacks the link from a lower layer it shows is sent back once.', 'A line that shows links from fewer than two lower layers is sent back once.'],
  ['`links`, the link from each layer shown to your ruling;', '`links`, the link from each layer you argue from to your ruling, at least two;'],
];

/** The words of a request with no layer left to skip. */
export function fourLayersWords(text: string): string {
  let out = String(text ?? '');
  for (const [from, to] of EDITS) if (out.includes(from)) out = out.split(from).join(to);
  return out;
}

export const SERVED_WORDS_HEADER =
  'THE SERVED SHEET: THE HEBREW AND GREEK OF THE VERSES NAMED ABOVE.\nFirst each verse: the number of each word, the word, and its form in that verse.';
export const SERVED_RENDERINGS_HEADER =
  'Then each word: every rendering the King James text gives it, with the count of each, the most frequent first, at most 30. A rendering of two words is counted word by word.';

export const strongNo = (raw: unknown): string => String(raw || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
const verseKey = (r: Record<string, unknown>): string => `${r.book} ${r.chapter}:${r.verse}`;

/** Articles, conjunctions, prepositions, pronouns and particles; a word that says "not" is always served. */
function isFunctionWord(morph: unknown): boolean {
  const m = String(morph || '').trim();
  if (/^H/.test(m)) {
    const parts = m.split(' ')[0].slice(1).split('/').filter(x => x && !/^S/.test(x));
    const main = parts[parts.length - 1] || '';
    return !main || (!/^Tn/.test(main) && /^[TCRPc]/.test(main));
  }
  if (/^PRT-N\b/i.test(m)) return false;
  return /^(?:T|CONJ|COND|PREP|PRT|INJ|P|R|C|D|K|I|X|Q|F|S)$/.test(m.split(/[\s-]/)[0]);
}

const SMALL_WORDS = new Set(
  ('a an the i me my mine we us our ours ye you your yours thou thee thy thine he him his she her hers it its they them their theirs ' +
    'who whom whose which that this these those is am are was were be been being art wast wert hath have has had hast having ' +
    'shall shalt will wilt would should may might can could did do doth does dost didst let').split(' '),
);

/**
 * "together 17, come 3, ...", the most frequent first. The table sets some small words one place off, so a pronoun,
 * an article or a helping verb is left out, unless the word itself is of that class (Wall 18403 B 7).
 */
export function renderingsLine(counts: Record<string, unknown>): string {
  const all = Object.entries(counts || {})
    .map(([w, n]) => [w, Number(n)] as const)
    .filter(([w, n]) => w && n > 0)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const own = all.length > 0 && SMALL_WORDS.has(all[0][0]);
  return all.filter(([w]) => own || !SMALL_WORDS.has(w)).slice(0, 30).map(([w, n]) => `${w} ${n}`).join(', ');
}

type VerseWord = { sn: string; form: string; small: boolean };
const verses = new Map<string, VerseWord[]>();
const names = new Map<string, string>();
const renderings = new Map<string, string>();

/** What the database gave is kept for this process: the text of the KJV and its words do not change. */
export function rememberVerseWords(refs: string[], owRows: Array<Record<string, unknown>>): void {
  for (const key of refs) verses.set(key, []);
  for (const r of [...owRows].sort((a, b) => Number(a.word_position) - Number(b.word_position))) {
    const sn = strongNo(r.strongs_number);
    const list = verses.get(verseKey(r).toLowerCase());
    if (!list || !/^[GH]\d+$/.test(sn)) continue;
    const word = { sn, form: formatMorphPlain(r.morph).replace(/\s*\([^()]*\)$/, ''), small: isFunctionWord(r.morph) };
    if (!list.some(w => w.sn === word.sn && w.form === word.form)) list.push(word);
  }
}
export function rememberWords(lxRows: Array<Record<string, unknown>>, rendRows: Array<Record<string, unknown>>): void {
  for (const l of lxRows) {
    const sn = strongNo(l.strongs_number);
    if (sn && !names.get(sn)) names.set(sn, String(l.transliteration || l.original_script || '').replace(/\s+/g, ' ').trim());
  }
  for (const r of rendRows) renderings.set(strongNo(r.strongs_number), renderingsLine((r.renderings || {}) as Record<string, unknown>));
}
export const verseIsKnown = (key: string): boolean => verses.has(key.toLowerCase());
export const wordIsKnown = (sn: string): boolean => names.has(sn) && renderings.has(sn);
export const numbersOfVerse = (key: string): string[] => (verses.get(key.toLowerCase()) || []).map(w => w.sn);

const plain = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const showWord = (sn: string): string => `${sn}${names.get(sn) ? ` ${names.get(sn)}` : ''}`;

/** The numbers a text names, as G1537 or H5959. */
export function numbersNamed(text: string): string[] {
  return [...new Set([...String(text || '').matchAll(/\b([GH])0*(\d{1,4})\b/g)].map(m => `${m[1]}${m[2]}`))];
}

/** A small word is served where a side named it, by its number or by its spelling set apart, as "(ek" or "'ek'". */
function isNamed(sn: string, numbers: Set<string>, plainText: string): boolean {
  if (numbers.has(sn)) return true;
  const name = plain(names.get(sn) || '').replace(/[^a-z]/g, '');
  return name.length > 1 && new RegExp(`[("'*_\u2018\u201c]${name}[)"'*_,;\u2019\u201d]`).test(plainText);
}

/**
 * The sheet for the verses `keys` of a text. `wordsGiven` holds the numbers whose renderings an earlier message of
 * the same conversation already gave, and takes those given here.
 */
export function servedSheet(keys: string[], text: string, wordsGiven: Set<string>): string {
  const numbers = new Set(numbersNamed(text));
  const plainText = plain(text);
  const verseLines: string[] = [];
  const list: string[] = [];
  for (const key of keys) {
    const shown = (verses.get(key.toLowerCase()) || []).filter(w => !w.small || isNamed(w.sn, numbers, plainText));
    if (shown.length === 0) continue;
    verseLines.push(`${key}: ${shown.map(w => (w.form ? `${showWord(w.sn)}, ${w.form}` : showWord(w.sn))).join('; ')}`);
    for (const w of shown) if (!list.includes(w.sn)) list.push(w.sn);
  }
  for (const sn of numbers) if (!list.includes(sn)) list.push(sn);
  const wordLines = list.filter(sn => !wordsGiven.has(sn) && renderings.get(sn)).map(sn => `${showWord(sn)}: ${renderings.get(sn)}`);
  for (const sn of list) wordsGiven.add(sn);
  const parts: string[] = [];
  if (verseLines.length > 0) parts.push(SERVED_WORDS_HEADER, ...verseLines);
  if (wordLines.length > 0) parts.push(SERVED_RENDERINGS_HEADER, ...wordLines);
  return parts.join('\n');
}

/** Every word of a verse that stands on the served sheet, for the check whether an [L2] word is laid or served. */
export function servedWordsOf(key: string): string {
  return (verses.get(key.toLowerCase()) || []).map(w => `${showWord(w.sn)} ${plain(names.get(w.sn) || '')}, ${w.form}`).join('; ');
}
