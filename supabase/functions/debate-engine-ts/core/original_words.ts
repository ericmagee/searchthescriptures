/**
 * No layer is skipped (operator, 19:13 CST 12-24: "You can't have a layer 4 without the supporting 3").
 * 1. The words of Wall 18393 B, 18394 B 4 and 18397 B, put into every request to a judge, a reader or an enforcer.
 * 2. The served sheet: the Hebrew or Greek of each verse the request names, so that `l2` is never made up. It is
 *    read from `original_words` and `kjv_word_map`; nothing of the Oracle's served corpus is on it.
 */
import { formatMorphPlain } from './morph_decoder.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';

/** The sentence of Follow the Precepts, Chapter 2, on the steps, as it stands in the book since 19:26 CST 12-24. */
export const LAYERS_STRUCTURE_RULE =
  'Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three.';

const NO_VERSE_IN_LINE =
  'is the [L1] verse of the link that line belongs to, whole; where it belongs to no link, the first verse quoted in the block in which it stands, whole.';
const COLLISION_VERSE =
  'A collision takes the pressed verse as `l1`, the first where a press lays several; the others, and the verse of the other link, stand in `l3`.';

/**
 * The agreement that each judge signs, the enforcers' copy of it and the enforcers' own proof (W1, git a47ee1092,
 * draft 4, parts E and F; E 5 in the order of the layers, Wall 18424 B 5). The signing passes through this table
 * too, so that what a judge signed and what is sent later read alike.
 */
const SIGNED_EDITS: ReadonlyArray<readonly [string, string]> = [
  [
    'Layers 1 to 4 with at least two lower layers and Layer 4 at most',
    'Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers and at most',
  ],
  [
    'Any inference of your own shows two lower layers, as a debater\'s must.',
    'Any inference of your own gives all three lower layers and is argued from at least two of them.',
  ],
  [
    'My rulings show two lower layers, as Commitment 2 requires.',
    'My rulings give all three lower layers and are argued from at least two of them, as Commitment 2 requires.',
  ],
  [
    '[L2] when the break turns on a word\'s meaning, the Hebrew or Greek word standing in that single [L1] verse with its Strong\'s number and gloss;',
    '[L2] the Hebrew or Greek word standing in that single [L1] verse that bears on the break, with its Strong\'s number and gloss;',
  ],
  [
    'FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference>',
    'FROM: <its [L1], [L2] and [L3], each by tag and reference, the two or more that lead to the inference named first>',
  ],
  [
    '-- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 --',
    '-- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) | [L3] Matthew 19:5 --',
  ],
  [
    '| [L2] dabaq (H1692, to cling, adhere) -- DECIDES [L4]:',
    '| [L2] dabaq (H1692, to cling, adhere) | [L3] Matthew 19:5 "shall cleave to his wife" -- DECIDES [L4]:',
  ],
  [
    '-- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) --',
    '-- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) | [L3] Matthew 19:5 --',
  ],
  [
    '[L2] the Hebrew or Greek of that [L1] verse when the grade turns on a word\'s meaning; [L3] supporting scripture(s) when relied on.',
    '[L2] the Hebrew or Greek of that [L1] verse; [L3] supporting scripture(s).',
  ],
  [
    'quote [L1] the one primary deciding verse, read together with [L3] the supporting verses those lines are graded on;',
    'quote [L1] the one primary deciding verse with [L2] its Hebrew or Greek word, read together with [L3] the supporting verses those lines are graded on;',
  ],
  [
    'names the [L1] and the [L3] it joins.',
    'names the [L1], [L2] and [L3] it joins.',
  ],
  [
    'A break with no counted [L1], or a break on a word\'s meaning with no counted [L2], is sent back to me;',
    'A break with no counted [L1], no counted [L2] or no counted [L3] is sent back to me;',
  ],
  [
    '[L2] full original-language lexicon range and grammar of that single [L1] verse where a word\'s meaning is at issue',
    '[L2] full original-language lexicon range and grammar of that single [L1] verse',
  ],
  [
    'from the record, REQUIRED whenever a Hebrew/Greek or Strong\'s word is at issue>',
    'from the record or the word sheet served, REQUIRED>',
  ],
  [
    '[L2] is REQUIRED whenever a word\'s meaning or Strong\'s number is at issue and is validated whenever given.',
    '[L2] is REQUIRED on each of them as well, and is validated.',
  ],
  [
    '(`l1`..`l4` with at least two lower layers `[L1]-[L3]` plus `[L4]`)',
    '(`l1`..`l4`, all four given, `l4` argued from at least two of the lower layers)',
  ],
  [
    '(Layers 1 to 4 with at least two lower layers',
    '(Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers',
  ],
];

/**
 * The places where a seat's OWN decision is asked: the book's sentence on the steps stands directly before its
 * sentence on Layer 4 (W1, Wall 18439 B 1). A text that tests a debater's link is not here (Wall 18439 C), nor the
 * four-layer law at the head of a request, which does not say whose layers it speaks of (W4, Wall 18448 B).
 */
const STEP_BEFORE_LAYER4: ReadonlyArray<string> = [
  '`l4`, your decision. ',
  '`l4`, your answer. ',
  '| [L4] Inference: ',
  '(6 verses MAX); [L4] Inference: ',
  'without importing any unstated scope or reading: "',
  '(`layers.l1`..`layers.l4`; ',
  'or their layers do not meet this rule: "',
  'Layers 1 to 3 are there only to justify Layer 4. ',
];
/** The assumption enforcer's two tasks test a debater's premise and press (Wall 18439 C). */
const TESTS_A_PREMISE = /You are the assumption enforcer\.|TASK 2, PRESS-CHECK\./;
/** The Central Enforcer's test of a debater's link: unchanged until the debaters' own page asks for the same. */
const TESTS_A_LINK = /^1\. Test substantive 4-layer soundness .*$/m;

/** Each edit: [text in a request, its replacement]. The longer text stands before the shorter one it holds. */
const EDITS: ReadonlyArray<readonly [string, string]> = [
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
  const whole = String(text ?? '');
  const linkTest = whole.match(TESTS_A_LINK)?.[0];
  if (linkTest) return whole.split(linkTest).map(fourLayersWords).join(linkTest);
  let out = whole;
  for (const [from, to] of [...SIGNED_EDITS, ...EDITS]) if (out.includes(from)) out = out.split(from).join(to);
  if (TESTS_A_PREMISE.test(out)) return out;
  for (const at of STEP_BEFORE_LAYER4) {
    out = out.split(`${at}${CHAPTER2_LAYER4_RULE_VERBATIM}`).join(`${at}${LAYERS_STRUCTURE_RULE} ${CHAPTER2_LAYER4_RULE_VERBATIM}`);
  }
  return out;
}

export const SERVED_WORDS_HEADER =
  'THE SERVED SHEET: THE HEBREW AND GREEK OF THE VERSES NAMED ABOVE.\nFirst each verse: the number of each word, the word, and its form in that verse. Articles, prepositions and other small words stand here only where the record names them.';
export const SERVED_RENDERINGS_HEADER =
  'Then each word: every rendering the King James text gives it, with the count of each, the most frequent first, at most 30. A rendering of two words is counted word by word. A count of 1 can belong to a neighbouring word.';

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
const spellings = new Set<string>();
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
    if (sn && !names.get(sn)) {
      names.set(sn, String(l.transliteration || l.original_script || '').replace(/\s+/g, ' ').trim());
      spellings.add(plain(names.get(sn) || '').replace(/[^a-z]/g, ''));
    }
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

/** English words that a Hebrew or Greek word of two or three letters can be taken for. */
const ENGLISH_SHORT = new Set('at in on of to by as no nor not or so if and but for see say same here one all any out own'.split(' '));

/**
 * Whether a text names a Hebrew or Greek word at all: by its number, in its own letters, or by the spelling of a word
 * that stands in one of the verses. Null where the words of none of these verses have been read.
 */
export function namesOriginalWord(text: string, keys: string[]): boolean | null {
  // Its own letters, or a spelling that marks a long vowel or an accent, as "teleiōsis".
  if (numbersNamed(text).length > 0 || /[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff\u00e0-\u00ff\u0100-\u017f]/.test(text)) return true;
  // A word of another verse is still a word: whether it is the right one is for the judge.
  // So is a changed form that is given with its meaning, as "patros (a father)".
  const [, first, meaning] = plain(text).match(/^\W*([a-z]{2,})( \(['"]?[a-z])?/) || [];
  if (first && !SMALL_WORDS.has(first) && !ENGLISH_SHORT.has(first) && (spellings.has(first) || (meaning && !/^[^(]*\([^)]*\d+:\d/.test(text)))) return true;
  const known = keys.filter(k => (verses.get(k.toLowerCase()) || []).length > 0);
  if (known.length === 0) return null;
  if (givesWordOf(text, known)) return true;
  const tokens = new Set(plain(text).split(/[^a-z]+/).filter(t => t.length >= 2 && !SMALL_WORDS.has(t) && !ENGLISH_SHORT.has(t)));
  return known.some(k => numbersOfVerse(k).some(sn => tokens.has(plain(names.get(sn) || '').replace(/[^a-z]/g, '')) && /^\W*\p{Ll}/u.test(names.get(sn) || '')));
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

/**
 * Numbers of the dictionary that the word table of the text never uses (it numbers "was" G1510, not G2258): such a
 * number cannot be set beside a verse, so it is taken as given. Read from the database 12-24.
 */
const NUMBERS_NOT_IN_TABLE = new Set([
  ...(
    '33 39 149 158 197 471 542 566 567 848 933 955 1275 1302 1400 1418 1488 1498 1499 1508 1509 1511 1526 ' +
    '1527 1536 1691 1697 1698 1700 1749 1970 2036 2067 2070 2071 2075 2076 2077 2131 2136 2208 2248 2249 2252 ' +
    '2254 2257 2258 2277 2396 2400 2444 2467 2468 2499 2534 2568 2857 2858 2926 3063 3064 3104 3165 3176 3185 ' +
    '3186 3187 3362 3363 3364 3378 3386 3387 3390 3391 3397 3415 3427 3450 3478 3505 3569 3603 3801 3818 4007 ' +
    '4054 4055 4056 4118 4119 4191 4208 4235 4236 4275 4277 4280 4387 4452 4458 4483 4565 4571 4671 4675 4706 ' +
    '4707 4966 5023 5024 5025 5026 5104 5120 5123 5124 5125 5126 5127 5128 5129 5130 5209 5210 5213 5216 5224 ' +
    '5341 5600 5607 '
  ).trim().split(' ').map(n => `G${n}`),
  ...(
    '25 58 71 156 365 381 382 415 434 527 580 704 726 799 800 808 885 897 960 1006 1023 1038 1045 1073 1089 ' +
    '1099 1123 1136 1164 1181 1184 1208 1222 1248 1349 1362 1409 1418 1428 1461 1499 1531 1632 1751 1857 1939 ' +
    '1962 2004 2072 2089 2126 2185 2316 2337 2409 2439 2454 2589 2679 2680 2699 2716 2755 2794 2958 3070 3071 ' +
    '3072 3073 3074 3108 3159 3186 3197 3212 3237 3240 3249 3264 3274 3328 3451 3482 3491 3571 3661 3762 3840 ' +
    '3889 3942 3945 4000 4059 4078 4108 4142 4154 4178 4280 4282 4319 4328 4630 4663 4704 4882 4972 4984 4988 ' +
    '5093 5134 5211 5226 5336 5372 5505 5757 5827 5886 5904 5985 5991 5993 6120 6193 6358 6359 6549 6564 6708 ' +
    '6840 6961 7035 7125 7207 7319 7361 7444 7473 7572 7584 7601 7638 7693 7721 7738 7741 7802 7864 7890 7933 ' +
    '7945 7955 8053 8073 8293 8309 8351 8445 8479 8501 8568 '
  ).trim().split(' ').map(n => `H${n}`),
]);

/**
 * Whether `l2` gives a Hebrew or Greek word of one of the verses `keys`: by its number, or by its spelling on the
 * sheet, a changed form of it included. Where the words of the verse are not known here, a number or Hebrew or Greek
 * letters are asked for. A proper name in plain English is not the word.
 */
export function givesWordOf(l2: string, keys: string[]): boolean {
  const numbers = numbersNamed(l2);
  const letters = /[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]/.test(l2);
  const words = keys.flatMap(k => verses.get(k.toLowerCase()) || []);
  if (words.length === 0) return numbers.length > 0 || letters;
  const has = new Set(words.map(w => w.sn));
  if (numbers.some(n => has.has(n) || NUMBERS_NOT_IN_TABLE.has(n) || (n === 'G1492' && has.has('G3708')))) return true;
  const text = plain(l2);
  const tokens = text.split(/[^a-z]+/).filter(t => t.length >= 4);
  for (const w of words) {
    if (isNamed(w.sn, new Set(), ` ${text} `)) return true;
    const spelling = names.get(w.sn) || '';
    const name = plain(spelling).replace(/[^a-z]/g, '');
    if (w.small || name.length < 3) continue;
    // W4, Wall 18454 A 3: a person's or a place's name in the English of the KJV (Joseph, Mary, Israel) is not the word.
    const english = new Set(/^\W*\p{Lu}/u.test(spelling) ? plain(renderings.get(w.sn) || '').split(/[^a-z]+/) : []);
    if (!english.has(name) && new RegExp(`\\b${name}\\b`).test(text)) return true;
    if (numbers.length === 0 && name.length >= 4) {
      const given = tokens.filter(t => !english.has(t));
      for (let i = 0; i + 4 <= name.length; i++) if (given.some(t => t.includes(name.slice(i, i + 4)))) return true;
    }
  }
  return numbers.length === 0 && letters;
}
