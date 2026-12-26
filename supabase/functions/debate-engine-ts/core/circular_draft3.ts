/**
 * The circular entry rule, draft 3 (words: W3, Wall 19393 A and 19411 B; YES of W1, 19394 A, and W4, 19395 A). One
 * question is asked of the reason that a side gives for its step: is it a row, or that side's answer? It takes the place
 * of the TEST of draft 5 on every page that a reader, a judge or an approver has. Both sides alike. Off unless
 * CIRCULAR_RULE_DRAFT3_ENABLED is set; it stands inside the rule of CIRCULAR_STEP_DRAFT5_ENABLED and needs it.
 */
import {
  D4_ANSWERED,
  D4_APPROVER,
  D4_CARRIES,
  D4_CHECK_D,
  D4_CURED,
  D4_FAULT,
  D4_GROUND,
  D4_LAST,
  D4_OPEN_QUOTE,
  D4_OPEN_SHOW,
  D4_QUESTION,
  D4_RECON,
  D4_ROWS_LAID,
  D4_SIDES_ANSWER,
  keyNameDraft4,
} from './circular_draft4.ts';

const isOn = (name: string): boolean => {
  const e = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {};
  return /^(?:1|true|yes|on)$/i.test(String(e[name] ?? '').trim());
};
export const circularDraft3Enabled = (): boolean => {
  if (!isOn('CIRCULAR_RULE_DRAFT3_ENABLED') || !isOn('CIRCULAR_STEP_DRAFT5_ENABLED')) return false;
  // The three checks are drawn from the TEST that draft 3 takes away: a page with both would contradict itself.
  if (isOn('CIRCULAR_THREE_CHECKS_ENABLED')) throw new Error('CIRCULAR_RULE_DRAFT3_ENABLED and CIRCULAR_THREE_CHECKS_ENABLED are both on: only one of them may run.');
  return true;
};
/** Draft 4 changes places of draft 3 and stands on it. */
export const circularDraft4Enabled = (): boolean => circularDraft3Enabled() && isOn('CIRCULAR_RULE_DRAFT4_ENABLED');

/** Between the first paragraph of the live rule and its paragraph "Not circular". */
export const CIRCULAR_D3_MIDDLE = [
  "Read the quoted rows of the block whole, each for its meaning, and then together. Then find the reason: the words that the side gives for the step, in the same block or in a place that the block names for it. One question is asked of every step alike, whether it is that side's answer, an act by which that answer is true, or a further fact: are the words of the reason a row, or are they that side's answer?",
  'A ROW. A verse or a lexicon line laid in the record says the words, or the words say it again in short and add no fact to it; or the words name that verse or line and say what it means, what a word of it carries in context, or the order of events that the passage states. The step is then not circular. It is tested by its footing. No row has to state it, and it is not circular because the other side reads a row in another way.',
  "THAT SIDE'S ANSWER. No verse or lexicon line laid says the words, and, set beside the topic, they state its yes or its no itself, in those words or in others, and not a fact from which it would follow. The step is then circular. A row or a link named beside such words does not change this.",
  "Words that state what the step reaches are its conclusion, not its reason. A fact that no row laid names, given as the reason, is a step of that side, and the question is asked of its own reason. The same is done where the words name another link of that side for what it concludes. What a link concludes is its line in the declared chain. If that line is that side's answer, the step is circular; if not, the question is asked of the reason of that link. A link named for the rows laid under it is a naming of those rows.",
].join('\n');

const NAMED_LINK_GROUND =
  'Where the reason only names a link, `disputed_ground_used` is that name and the declared line of that link, both copied.';
/** The last paragraph, for the readers who enter; the reader of an answer has no such field. */
export const CIRCULAR_D3_LAST =
  "A CLASS 1 entry gives `disputed_ground_used`, with its round tag: the words of the reason, copied, that are that side's answer. They may be a clause of the charged line, never the whole line. " +
  NAMED_LINK_GROUND +
  ' The same reason makes one entry, however many lines or steps carry it. A line that holds two steps is entered only for the step that has such a reason. Where the side gives no reason in words, or the reason is a row, there is no CLASS 1 entry.';

/** A text of draft 3 with the places that draft 4 changes in it. */
const four = (text: string, ...edits: ReadonlyArray<readonly [string, string]>): string =>
  circularDraft4Enabled() ? edits.reduce((t, [from, to]) => put(t, from, to), text) : text;
export function circularMiddle(): string {
  if (!circularDraft4Enabled()) return CIRCULAR_D3_MIDDLE;
  return four(CIRCULAR_D3_MIDDLE, D4_QUESTION)
    .split('\n')
    .map(p => (p.startsWith('A ROW. ') ? D4_ROWS_LAID : p.startsWith("THAT SIDE'S ANSWER. ") ? D4_SIDES_ANSWER : p))
    .join('\n');
}

/** The live rule with draft 3 in its place: the first paragraph and "Not circular" stay word for word. */
export function draft3Of(rule: string): string {
  const paragraphs = rule.split('\n');
  const kept = paragraphs.filter(p => p.startsWith('Not circular: '));
  if (kept.length !== 1 || !paragraphs[paragraphs.length - 1].startsWith('A CLASS 1 entry gives')) {
    throw new Error('CIRCULAR RULE DRAFT 3: the live rule has another form than the one it was written for');
  }
  return [paragraphs[0], circularMiddle(), kept[0], four(CIRCULAR_D3_LAST, ...D4_LAST)].join('\n');
}

/** The second reader's check (d): Walls 19489 1, 19491 (the named link) and 19493 E 1 (a link named for its rows). */
export const CIRCULAR_D3_P2_CHECK_D =
  "   - (d) CLASS 1 where the reason that the side gives for the step is a row: quote that reason and name the row; or names a link whose declared line is not that side's answer and whose own reason is a row; or names a link for the rows laid under it: quote those rows. Also where the words given in `disputed_ground_used` state what the step reaches: they are its conclusion, not its reason. Also where the side gives no reason in words: say so. That the reason says that side's answer in other words is no reason to flag. That the other side reads a row in another way is no reason to flag.";

/** The ground of a judge's strike (Wall 19489, 4 c). */
export const CIRCULAR_D3_GROUND =
  "the words of the reason, copied, that are that side's answer; where the reason only names a link, that name and the declared line of that link, both copied. Where the side gives no reason in words, or the reason is a row, the step is not circular";

export const circularCheckD = (): string => four(CIRCULAR_D3_P2_CHECK_D, D4_CHECK_D);
export const circularGroundWords = (): string => four(CIRCULAR_D3_GROUND, D4_GROUND);
/** The entry cards that a model reads or fills, with the key name of draft 4. */
export const cardKeyName = (text: string): string => (circularDraft4Enabled() ? keyNameDraft4(text) : text);

const put = (text: string, from: string, to: string): string => {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`CIRCULAR RULE DRAFT 3: a place was not found once (${parts.length - 1}): ${from.slice(0, 60)}`);
  return parts[0] + to + parts[1];
};

/** The judges' weakest point (W3, Wall 19494 B 4 a). */
export const faultWordsDraft3 = (text: string): string =>
  circularDraft3Enabled()
    ? four(
        put(text, 'CIRCULAR, its [L4] is reached only by taking the matter in dispute as given;', "CIRCULAR, the reason that the side gives for the step is that side's answer to the topic, and not a row;"),
        D4_FAULT,
      )
    : text;

/** The judges' grade: the rule as the reader of an answer has it (Wall 19489, 3). `rule` is that text. */
export function gradeWordsDraft3(text: string, rule: string): string {
  if (!circularDraft3Enabled()) return text;
  const from = text.indexOf('(b) CIRCULAR FOOTING: ');
  const to = [text.indexOf('Quote the circular step in `reason`.'), text.indexOf('For a circular step, the `reason` of the strike')].filter(i => i > from).sort((a, b) => a - b)[0];
  if (from < 0 || to === undefined) throw new Error("CIRCULAR RULE DRAFT 3: the judges' rule on a circular step was not found");
  return `${text.slice(0, from)}(b) CIRCULAR FOOTING: ${rule.replace(/^- CLASS 1, circular footing: /, '')}\n${text.slice(to)}`;
}

/** The approvers' page: a counted CLASS 1 line, and the old test kept to the other classes (Walls 19489 5, 19491, 19494 B 5). */
export const approverWordsDraft3 = (text: string): string =>
  circularDraft3Enabled()
    ? four(put(
        put(
          text,
          'CLASS 1: SHOWN where, by the TEST of that rule, the step is not circular; quote the rows that carry it.',
          "CLASS 1: SHOWN where, by that rule, the reason that the side gives for the step is a row, or names a link whose declared line is not that side's answer and whose own reason is a row, or no reason is given in words; quote the reason, where one is given, and the rows that it names.",
        ),
        "or where it holds only with that side's answer to the topic taken as given.",
        "or, for CLASS 2, 3 and 4, where it holds only with that side's answer to the topic taken as given.",
      ), D4_APPROVER)
    : text;

/** The readers' rule on inference (Wall 19497 C, YES of W3 19498 3). */
export const inferenceRuleDraft3 = (text: string): string =>
  put(
    text,
    "circularity if the step borrows a ground needing that side's own final answer to be true already.)",
    "circularity where the reason that the side gives for the step is that side's answer.)",
  );

const SET_ASIDE = /for a circular line( or a marked inference)?,? (?:the layers quoted carry it )?with that side's own answer to the topic set aside/;
const toBoth = (text: string, reason: string): string => {
  const m = text.match(SET_ASIDE);
  if (!m) throw new Error('CIRCULAR RULE DRAFT 3: the words on a circular line were not found');
  const marked = m[1] ? 'and for a marked inference it quotes at least two of the lower layers, shown, with the link from each to the inference; ' : '';
  return put(text, `${/ and $/.test(text.slice(0, m.index)) ? 'and ' : ''}${m[0]}`, `${marked}${reason}`).replace(', for a circular line, instead,', '; for a circular line, instead,');
};
const ANSWERED_BY_REASON = 'for a circular line, instead, it quotes, from its own rounds before the entry, the reason that it gave for the step, and that reason is a row laid';
const CURED_BY_REASON = 'for a circular line, instead, it now gives a row as the reason for the step in place of its answer';

/** The reader of an answer (W4, Wall 19491 6; `carries`, W3, 19494 B 6). A line entered for its reason is cleared by its reason. */
export function answerWordsDraft3(text: string): string {
  if (!circularDraft3Enabled()) return text;
  const [before, answered, shown, after] = text.split(/(?=\nANSWERED: |\nLAYERS SHOWN: |\nWITHDRAWN: )/);
  if (!after) throw new Error('CIRCULAR RULE DRAFT 3: the page of the reader of an answer has another form');
  const carries = after.match(/how each of the two layers carries the line, for a circular line(?: or a marked inference)? with that side's own answer to the topic set aside;/);
  if (!carries) throw new Error('CIRCULAR RULE DRAFT 3: the field `carries` was not found');
  if (circularDraft4Enabled()) return before + toBoth(answered, D4_ANSWERED) + toBoth(shown, D4_CURED) + put(after, carries[0], D4_CARRIES);
  return (
    before + toBoth(answered, ANSWERED_BY_REASON) + toBoth(shown, CURED_BY_REASON) +
    put(
      put(after, carries[0], 'how each of the two layers carries the line; for a circular line, which row laid the reason quoted is;'),
      'response rests on two lower layers:',
      'response rests on two lower layers, or is to a circular line:',
    )
  );
}

/** CLASS 2 beside it: the book's own words on the link, and beside them that no sentence of its own is asked (W3 and W4, Walls 19494 B 11, 19495 C 1, 19498 1, 19499 B 1). */
export const CIRCULAR_D3_CLASS2 =
  '(2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or does not show the link from each of two of them to the inference;';
export const CIRCULAR_D3_LINK_NEEDS_NO_SENTENCE = 'The link need not stand in a sentence of its own.';

/** The rule on bad testimony that both sides, the judges and the enforcers read (W1, Wall 19493 E 7). */
export function sharedRuleDraft3(text: string): string {
  if (!circularDraft3Enabled()) return text;
  let out = four(
    put(text, '(1) is circular: its [L4] is reached only by taking the matter in dispute as given;', "(1) is circular: the reason for its step is that side's answer to the topic, and not a row;"),
    D4_FAULT,
  );
  const second = out.split('\n').find(l => l.startsWith('(2) '))!;
  if (/set aside/.test(second)) {
    out = put(out, second, CIRCULAR_D3_CLASS2);
    const stands = 'with the link from each to the inference, is not bad testimony for want of a verse that states it.';
    out = put(out, stands, `${stands} ${CIRCULAR_D3_LINK_NEEDS_NO_SENTENCE}`);
  }
  const [answered, cured] = circularDraft4Enabled() ? [D4_ANSWERED, D4_CURED] : [ANSWERED_BY_REASON, CURED_BY_REASON];
  return out
    .split('\n')
    .map(l => (l.startsWith('ANSWERED: ') ? toBoth(l, answered) : l.startsWith('CURED: ') ? toBoth(l, cured) : l))
    .join('\n');
}

/** The head of a side's open entries (W4, Wall 19491 9: it goes with the shared rule). */
export function openEntriesDraft3(text: string): string {
  if (!circularDraft3Enabled()) return text;
  const m = text.match(/ \(for a circular line( or a marked inference)?, layers that carry it with your own answer to the topic set aside\), quote them from your round:/);
  if (!m) throw new Error('CIRCULAR RULE DRAFT 3: the head of the open entries has another form');
  const marked = m[1] ? ' (for a marked inference, at least two of the lower layers, shown, with the link from each to the inference)' : '';
  const [quote, show] = circularDraft4Enabled()
    ? [D4_OPEN_QUOTE, D4_OPEN_SHOW]
    : ['quote from your round the reason that you gave for the step, where that reason is a row laid:', 'now give a row as the reason for the step in place of your answer:'];
  return put(
    put(text, m[0], `${marked}, quote them from your round; for a circular line, instead, ${quote}`),
    'or show now the lower layers it lacked, by the same test:',
    `or show now the lower layers it lacked, by the same test, or, for a circular line, ${show}`,
  );
}

/** The question of the CLASS 2 door (W4, Wall 19495 C 2). */
export const linkQuestionDraft3 = (text: string): string =>
  circularDraft3Enabled()
    ? put(
        text,
        "THE QUESTION, for each step: set that side's own answer to the topic aside. Do the lower layers shown, two or more together, lead to the step? Where the step is itself that answer, ask whether the layers lead to it without taking it as given.",
        'THE QUESTION, for each step: do the lower layers shown, two or more together, lead to the step?',
      )
    : text;

/** The page of Reconsideration (W4, Wall 19491 8). */
export const reconWordsDraft3 = (text: string): string =>
  circularDraft3Enabled()
    ? four(put(
        text,
        "quote the circular step, set that side's own answer to the topic aside, and say whether the quoted rows still support the step. If they do, the link is not UNFOOTED_L4.",
        'quote the circular step and the reason that the side gives for it. Where that reason is a row, or no reason is given in words, the link is not UNFOOTED_L4 on this ground.',
      ), D4_RECON)
    : text;

const flat = (s: string): string =>
  s.toLowerCase().replace(/["'\u2018\u2019\u201c\u201d`*_~()[\]{}.,;:!?]/g, ' ').replace(/\s+/g, ' ').trim();
/** The same with its capital letters kept. */
const spaced = (s: string): string => s.replace(/["'\u2018\u2019\u201c\u201d`*_~()[\]{}.,;:!?#]/g, ' ').replace(/\s+/g, ' ').trim();
/** The same without its dashes; "D1-D3" and "Links 1-4" keep their two ends as "to". */
const bare = (s: string): string =>
  flat(s.replace(/(\d)\s*[-\u2010-\u2015]+\s*(?=(?:link\s+)?[dc]?\d)/gi, '$1 to ').replace(/[-\u2010-\u2015]+/g, ' '));
const LINK_NAME = /\b(?:link )?([dc]\d+|ck)\b/g;

const OTHER_SIDE = (side: string): string => `(?:${side === 'DEFENDER' ? 'challenger' : 'defender'}|opponent|other side|your)`;
/** A number that opens the name of a book is no link: "LINK 4, 1 Kings 2". */
const NOT_A_BOOK = '(?! (?:samuel|kings|chronicles|corinthians|thessalonians|timothy|peter|john|esdras|maccabees)\\b)';
const NUMBERED = new RegExp(`\\blink(s?) (\\d+)((?: (?:(?:to|through|and|or|-) )?\\d+\\b${NOT_A_BOOK})*)`, 'g');

/** One word may stand between the side and its link, "the defender's opening Link 4"; none of these is such a word. */
const NO_NAME_BETWEEN = '(?:with|by|in|from|on|at|and|or|see|through|against|under|to|of|as|that|is|then|but|for)\\b';

/** "LINK 4", "Links 1 to 4", "Links 1, 2 and 4": the links of the side that writes, unless the words give them to the other side (W4, Wall 19514 B). */
function numberedLinks(t: string, side: string): number[] {
  const other = OTHER_SIDE(side);
  return [...t.matchAll(NUMBERED)].flatMap(m => {
    const before = t.slice(0, m.index);
    const after = t.slice(m.index! + m[0].length);
    if (new RegExp(`\\b${other}(?: s)?(?: (?!${NO_NAME_BETWEEN})[a-z]+)? $`).test(before) || new RegExp(`^ of (?:the |its |his )?${other}\\b`).test(after)) return [];
    const out = [Number(m[2])];
    for (const n of m[3].matchAll(/(?: (to|through|and|or|-))? (\d+)/g)) {
      // One link, "LINK 4", takes no bare number after it into its name.
      if (!m[1] && !/^(?:to|through|-)$/.test(n[1] || '')) break;
      const from = out[out.length - 1];
      if (/^(?:to|through|-)$/.test(n[1] || '')) for (let k = from + 1; k < Number(n[2]) && k - from < 20; k++) out.push(k);
      out.push(Number(n[2]));
    }
    return out;
  });
}

/** Every link that words name, with each one between the two ends of "C1 to C3". */
export function linksNamedIn(words: string, side: string): string[] {
  const letter = side === 'DEFENDER' ? 'd' : 'c';
  const t = flat(words.replace(/[\u2010-\u2015]/g, '-')).replace(/ ?- ?/g, ' - ');
  const ids = [...t.matchAll(LINK_NAME)].map(m => m[1]).filter(x => x.startsWith(letter));
  for (const m of t.matchAll(new RegExp(`\\b${letter}(\\d+) (?:to|through|-) (?:${letter})?(\\d+)\\b`, 'g'))) {
    for (let n = Number(m[1]); n <= Number(m[2]) && n - Number(m[1]) < 20; n++) ids.push(`${letter}${n}`);
  }
  ids.push(...numberedLinks(t, side).map(n => `${letter}${n}`));
  return [...new Set(ids)].map(x => x.toUpperCase());
}

/** The name of a link at the head of a line, "## LINK D3:", "**3. LINK 4:**", "D3 -", "CLAIM D3"; a name further on in it names no block. */
const HEAD_NAME = /^\s*(?:#+\s*)?(?:[*_`]+\s*)?(?:\d+\s*[.)]\s*)?(?:[*_`]+\s*)?(?:(?:(?:LINK|CLAIM|PREMISE)\s+)?([DC]\d+|CK)|(?:LINK|CLAIM|PREMISE)\s+(\d+))\b/i;
/** A line of a chain: the link, with a bullet or a number before it, and a mark after it. */
const ENTRY_MARK = /^\s*(?:[-\u2022]\s*)?(?:\d+\s*[.)]\s*)?(?:(?:LINK|CLAIM|PREMISE)\s+)?(?:[DC]?\d+|CK)\s*(?:\([^()]*\)\s*)?(?:[.:)]|[-\u2010-\u2015])/i;
/** Beside it the heading of an answer: "### ANSWER: Luke 1:35 -- D4 --". */
const ANSWER_NAME = /^\s*#+\s*ANSWER\s*:.*?\s(?:-{1,2}|[\u2013\u2014])\s*([DC]\d+|CK)\b/i;
/** Or a title that closes with the one link it serves: "## THE ACCOUNT (footing of D3)", "## THE UNTOLD ACT (link D4)". */
const TAIL_NAME = /^\s*#+\s.*\(\s*(?:the\s+)?((?:footing\s+(?:of|for)|links?)\b[^()]*)\)[\s*_`:.]*$/i;
function headLink(line: string, side: string): string | null {
  const m = line.match(HEAD_NAME) || line.match(ANSWER_NAME);
  if (m) return (m[1] || `${side === 'DEFENDER' ? 'D' : 'C'}${m[2]}`).toUpperCase();
  const served = linksNamedIn(line.match(TAIL_NAME)?.[1] || '', side);
  return served.length === 1 ? served[0] : null;
}
/** The words of a block without the name that it bears at its head. */
export const withoutHeadName = (block: string): string => block.replace(/^[^\n]*/, first => first.replace(HEAD_NAME, ''));

/**
 * A ground that only names a link: the name, which stands in the charged block, and the declared line of that link, both
 * copied (Wall 19411 B). `null` where the words are no such ground; the older check then judges them.
 */
export function namedLinkGround(
  ground: string,
  side: string,
  block: string,
  declared: ReadonlyMap<string, string>,
  /** The line that is charged. */
  quote = '',
): { valid: boolean; reject_code?: string } | null {
  const g = bare(ground.replace(/\[(?:CR|DR)[1-4]\]/gi, ' '));
  const inBlock = bare(block);
  // The link of the block itself; the head of a press, `LINK 4: "their words"`, is the other side's.
  const first = block.split('\n')[0];
  const own = /\bLINK\s+\d+\b[*\s]*:[*\s]*["\u201c]/i.test(first) ? null : headLink(first, side);
  // What the link claims: its line without its number and without the rows named after it.
  const lineOf = (id: string): string =>
    bare((declared.get(id) || '').replace(/\s*(?:\bFooting\s*:|[(:]?\s*\[L[1-3]\]).*$/i, '')).replace(/^(?:(?:link )?(?:[dc]?\d+|ck)\b ?){1,2}(?:keystone\b ?)?/, '');
  const quoted = [...declared.keys()].filter(id => lineOf(id).split(' ').length >= 3 && g.includes(lineOf(id)));
  if (quoted.length > 0) {
    const beside = quoted.filter(id => linksNamedIn(g.split(lineOf(id)).join(' | '), side).includes(id));
    const unnumbered = (l: string): string => bare(l).replace(/^\d+ (?=(?:link )?(?:[dc]\d+|ck)\b)/, '');
    // A line is no reason for itself: the link of this block, or the line of the chain that is charged. Another link that
    // states the side's answer is a reason, and the step drawn from it is circular.
    const charged = unnumbered(quote).replace(/^(?:l[1-4] )?(?:(?:link )?(?:[dc]?\d+|ck)\b ?){1,2}(?:keystone\b ?)?/, '');
    // A declared line is the line of the chain itself, or, in a block that bears no link, one that opens with the link and
    // a mark after it. A step in prose that opens with another link is none (AG, Wall 19551).
    const isLineOf = (l: string, id: string): boolean =>
      unnumbered(l) === unnumbered(declared.get(id) || '') || (own === null && ENTRY_MARK.test(l.replace(/[*_`#]+/g, '')) && headLink(l.replace(/^\s*[-*\u2022]\s+/, ''), side) === id);
    const chargedLine = (id: string): boolean => charged !== '' && block.split('\n').some(l => isLineOf(l, id) && bare(l).includes(charged));
    const itself = (id: string): boolean => id === own || chargedLine(id);
    const refused = { valid: false, reject_code: 'CLASS1_GROUND_EQUALS_QUOTE' };
    if (beside.length > 0 && beside.every(chargedLine)) return refused;
    // A clause of the block under its heading, copied, is what the block gives as its reason; the older check judges it.
    if (own && bare(withoutHeadName(block)).includes(g)) return null;
    if (beside.length > 0 && beside.every(itself)) return refused;
    // Words of the charged block itself are its own reason, whatever a declared line says too.
    if (inBlock.includes(g)) return null;
    if (beside.length === 0) return { valid: false, reject_code: 'CLASS1_GROUND_LINK_NOT_NAMED' };
    const named = linksNamedIn(withoutHeadName(block), side);
    return beside.some(id => !itself(id) && named.includes(id)) ? { valid: true } : { valid: false, reject_code: 'CLASS1_GROUND_LINK_NOT_IN_BLOCK' };
  }
  // A name alone shows no reason, of whichever side the link is.
  const left = g
    .replace(LINK_NAME, ' ')
    .replace(NUMBERED, ' ')
    .replace(/\b(?:with|from|by|and|to|through|read|see|as|in|on|of|the|link|links|above|also|or|together|keystone|defender|challenger|opponent|other side|your|my|our|own|s)\b|-/g, ' ')
    .trim();
  return left === '' && /\b(?:link )?(?:[dc]\d+|ck)\b|\blinks? \d+\b/.test(g) ? { valid: false, reject_code: 'CLASS1_GROUND_LINK_NAME_ALONE' } : null;
}

/** The declared line of each link of a side, by the latest of these rounds that declares it. */
export function declaredLinesOf(roundTexts: string[], side: string): Map<string, string> {
  return new Map(roundTexts.flatMap(t => [...declaredIn(t, side)]));
}
function declaredIn(roundText: string, side: string): Map<string, string> {
  const out = new Map<string, string>();
  const letter = side === 'DEFENDER' ? 'D' : 'C';
  let open = false;
  for (const raw of String(roundText || '').split(/\r?\n/)) {
    const line = raw.replace(/[*_`#]+/g, '').trim();
    if (/^(?:\d+\s*[.)]\s*)?(?:MY\s+)?DECLARED\s+CHAIN\b/i.test(line)) open = true;
    else if (open && /^\s*#/.test(raw)) open = false;
    else if (open && line) {
      const m = line.match(new RegExp(`^(?:[-\\u2022]\\s*)?(?:\\d+\\s*[.)]\\s*(?=${letter}\\d|CK\\b))?(?:LINK\\s+)?(?:(${letter}\\d+|CK)\\b|(\\d+)\\s*[.):])`, 'i'));
      if (!m) {
        if (/^(?:LINK\b|\[L[1-4]\])/i.test(line)) open = false;
        continue;
      }
      const id = (m[1] || `${letter}${m[2]}`).toUpperCase();
      if (/^LINK\s+\S+\s*(?:\(.*\))?$/i.test(line)) open = false;
      else if (!out.has(id)) out.set(id, line);
    }
  }
  return out;
}

/** The door of CLASS 2 (W3, Wall 19393 C 3; the field, W1, 19394 B): a heading or a declared line over its own marked step. */
export const SAME_STEP_RULE = 'The same step named again in a heading or in the declared chain is not a second step.';
export const SAME_STEP_FIELD =
  '"same_step":"<for a CLASS 2 entry whose quote is a heading or a line of the declared chain: the words of the [L4] in that block that hold the step, copied, or NONE; otherwise null>"';
const NOT_A_FAULT = 'in its block is NOT a fault under CLASS 2.';
export function classTwoDoorDraft3(text: string, form: string | null): string {
  const out = put(text, NOT_A_FAULT, `${NOT_A_FAULT} ${SAME_STEP_RULE}`);
  return form ? put(out, form, `${form},${SAME_STEP_FIELD}`) : out;
}

/**
 * Whether `words`, given as the step of a heading or a declared line, stand in an [L4] with two lower layers in the block
 * of that same link. `layersOf` reads one text for one quotation. Fewer than three words show no step.
 */
export function sameStepStands(
  roundText: string,
  side: string,
  quote: string,
  words: unknown,
  layersOf: (text: string, quote: string) => { in_l4: boolean; lower: number },
): boolean {
  const said = typeof words === 'string' ? words.replace(/^\s*(?:\[(?:CR|DR)[1-4]\]\s*)?(?:\[L4\]\s*:?\s*)?["\u201c]?|["\u201d]?\s*$/gi, '').trim() : '';
  if (flat(said).split(' ').length < 3) return false;
  const lines = String(roundText || '').split(/\r?\n/);
  const level = (l: string): number => l.match(/^\s*(#{1,6})\s/)?.[1].length ?? (/^\s*(?:\*\*|__)?(?:LINK|CLAIM)\s+[A-Z0-9]+|^\s*(?:\*\*|__)(?:[DC]\d+|CK)\s*(?:\([^)]*\)\s*)?[.:]/i.test(l) ? 7 : 0);
  const q = flat(quote);
  if (!q) return false;
  const heads = lines.map(l => (level(l) > 0 ? headLink(l, side) : null));
  const starts = new Set<number>();
  for (const [i, l] of lines.entries()) if (level(l) > 0 && flat(l).includes(q)) starts.add(i);
  const declared = [...declaredLinesOf([roundText], side)].filter(([, line]) => flat(line).includes(q));
  for (const [id] of declared) for (const [i, head] of heads.entries()) if (head === id) starts.add(i);
  const endOf = (i: number): number => {
    const to = lines.findIndex((l, j) => j > i && level(l) > 0 && (level(l) <= level(lines[i]) || (heads[j] !== null && heads[j] !== heads[i])));
    return to < 0 ? lines.length : to;
  };
  // The same words in prose of another place are a step of their own, which no heading names again.
  const again = (i: number): boolean =>
    level(lines[i]) > 0 || declared.some(([, line]) => flat(line) === flat(lines[i].replace(/[*_`#]+/g, ''))) || [...starts].some(s => i > s && i < endOf(s));
  // A quotation is not a step: a grant copied from the other side, or a row. Capital letters part a title from the same words in a sentence.
  // With its own name before it, "D3: ...", it is the same link, said again.
  const ids = [...new Set([...declared.map(([id]) => id), ...[...starts].map(i => heads[i])])].filter((id): id is string => id !== null);
  const title = spaced(quote).replace(/^(?:LINK )?(?:[DC]\d+|CK) /, '');
  const own = (l: string): string => ids.reduce((o, id) => o.split(`${id} ${title}`).join(' | '), spaced(l.replace(/"[^"]*"|\u201c[^\u201d]*\u201d/g, ' | ')));
  if (lines.some((l, i) => own(l).includes(spaced(quote)) && !again(i))) return false;
  return [...starts].some(i => {
    const to = endOf(i);
    // The title of the round has every block of it below: it is the heading of none.
    const first = i === lines.findIndex(l => level(l) > 0) && !lines.some((l, j) => j > i && level(l) > 0 && level(l) <= level(lines[i]));
    if (first && lines.some((l, j) => j > i && level(l) > 0)) return false;
    // A heading may say the words too: only what stands under it is read.
    const under = lines.slice(i + 1, to).map(l => (level(l) > 0 ? l.replace(/^(\s*#+\s).*/, '$1-') : l));
    for (let n = 0; n < 12; n++) {
      // The words may run over the end of a line.
      const at = under.findIndex((l, k) => [1, 2, 3, 4].some(w => l.trim() && flat(under.slice(k, k + w).join(' ')).includes(flat(said))));
      if (at < 0) return false;
      const read = layersOf(under.join('\n'), said);
      if (read.in_l4 && read.lower >= 2) return true;
      under[at] = '';
    }
    return false;
  });
}
