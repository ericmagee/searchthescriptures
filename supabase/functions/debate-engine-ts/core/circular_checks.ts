import { DECLARED_ACTS_RULE, type MarkedSentence } from './declared_act.ts';
import { declaredActEnabled, withoutActLabels } from './declared_act_words.ts';
import { quotationsOf, underTags } from './side_blocks.ts';

/**
 * Three checks before a step is entered as circular, the answer NOT CIRCULAR, and one step counted once until its side
 * has been shown the entry. Words: W1, Wall 18570 part C, the end of check (2) as in Wall 18575 part C. The same for
 * both sides and both readers. Check (3) asks two answers, and code draws its YES or NO from them (Wall 18674 C, 18680 A). Operator, 00:47 CST 12-25: "Yes, this once, then run".
 */
const on = (name: string, env?: Record<string, string | undefined>): boolean => {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e[name] ?? '').trim());
};
export const circularChecksEnabled = (env?: Record<string, string | undefined>): boolean => on('CIRCULAR_THREE_CHECKS_ENABLED', env);
export const oneStepCountsOnceEnabled = (env?: Record<string, string | undefined>): boolean => on('ONE_STEP_COUNTS_ONCE_ENABLED', env);
export const DEFENDER_CIRCULAR_LIST_MARKERS_SWITCH = 'CIRCULAR_LIST_MARKERS_DEFENDER_ENABLED';
export const CHALLENGER_CIRCULAR_LIST_MARKERS_SWITCH = 'CIRCULAR_LIST_MARKERS_CHALLENGER_ENABLED';
export type CircularSide = 'DEFENDER' | 'CHALLENGER';
export function circularListMarkersOnFor(side: CircularSide | null | undefined, env?: Record<string, string | undefined>): boolean {
  if (side === 'DEFENDER') return on(DEFENDER_CIRCULAR_LIST_MARKERS_SWITCH, env);
  if (side === 'CHALLENGER') return on(CHALLENGER_CIRCULAR_LIST_MARKERS_SWITCH, env);
  return false;
}

/** C 1, first and second question, and the send-back: stands before "A CLASS 1 entry gives". */
export const THREE_CHECKS_RULE =
  'THREE CHECKS, filled in before any CLASS 1 entry. The step is circular only where all three are YES. One NO, and there is no entry. Each answer shows its four layers.\n' +
  '(1) REASON QUOTED. The words that the side gives as the reason for the step are copied, with the round tag.\n' +
  "(2) KIND OF STEP. ANSWER is that side's yes or no to the topic. ACT is an act by which that yes or no is true; who did it, with whom and when belong to the act. FURTHER FACT is any other fact. For a FURTHER FACT, YES. For an ANSWER or an ACT, YES only where the quoted reason is that yes or no itself, and `answer_words` copies those words from the reason. Where the reason is a row, or a reading of a row, NO. Where the reason gives a row, or a reading of a row, as well, set the answer's words aside and judge by the row: NO.\n" +
  "(3) THE ROWS FALL SHORT. Two answers. `topic_open`: with the topic left open, do the rows laid, read together, lead to the step? `answer_settled`: with that side's yes or no added to those rows as settled, do they lead to it? The check is YES only where the first answer is NO and the second is YES. None of these is by itself a reason for NO at the first: that no row states the step in so many words; that the other side reads the rows otherwise; that the rows tell like cases and not this one.";

/** C 2, the send-back. */
export const MISSED_CLASS1_RULE =
  'A FLAG_MISSED_CLASS1 item is ACCEPTED only with the three checks filled in by you from the round, never copied from the flag. Where your own reading had cleared the step, `changed_because` copies the words of the round that you now read otherwise. Without them, REJECT.';

/** C 3, the question after the entry was shown. */
export const NOT_CIRCULAR_RESPONSE =
  'NOT CIRCULAR, for a circular line only: put the three checks to the line again, with what the side wrote in the round after the entry. Where one is NO, the charge was wrong when it was made. Name the check and show its four layers.';
export const LAID_AGAIN_ADD = 'Words written to answer the entry are not the line laid again. Nor is that side\'s final yes or no to the topic, said again as its conclusion.';

const SMALL_WORDS = new Set('a an and as by did do for from had has have he her him his i in is it its my of on or she so that the their then this through to was were which who whom with'.split(' '));

/**
 * Code for the last sentence (Wall 18592 C): the quote is one sentence that opens with that side's yes or no and adds no
 * word that its own declared conclusion in Round 1 does not hold. With any other word the reader's answer stands, so
 * that a sentence which opens with the answer and then lays the charged step again counts.
 */
export function onlyTheFinalAnswer(quote: string | null | undefined, sideRound1: string | null | undefined): boolean {
  if (!oneStepCountsOnceEnabled()) return false;
  const words = (t: string): string[] => t.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').split(/\s+/).filter(Boolean);
  const said = String(quote || '').replace(/\[L4\]/gi, ' ').replace(/^[\s*#>-]*(?:link\s+)?[cd]?\d+\s*[.:]\s*/i, '').trim();
  const q = words(said);
  if (!/^(?:yes|no)$/.test(q[0] ?? '') || q.length < 6 || /[.!?]["*\s]+[^"*\s]/.test(said)) return false;
  const opening = ` ${q.slice(0, 6).join(' ')} `;
  // The conclusion is the last line of Round 1 that opens so; its layers, from [L1] on, are no part of it.
  const conclusion = String(sideRound1 || '').split('\n').map(l => words(l.split('[L1]')[0])).filter(l => ` ${l.join(' ')} `.includes(opening)).pop();
  return Boolean(conclusion) && q.every(w => SMALL_WORDS.has(w) || conclusion!.includes(w));
}

/** What the ledger says of a circular line that the first reader alone entered, the second having been shown it (Wall 18674 B 1, 18682 E). */
export const secondShownItEnabled = (env?: Record<string, string | undefined>): boolean => on('SECOND_READER_SHOWN_LINE_ENABLED', env);
export const SECOND_LET_IT_STAND = 'Found by the first reader. The second, shown it, let it stand. Not counted: a circular step needs both readers to find it.';
export const SECOND_OBJECTED = 'Found by the first reader. The second, shown it, objected. Not counted.';

/** C 4. */
export const REPEATS_FIELD = 'the number of the earlier entry of that side whose step this is, or NONE';

export const LAYERS_FORM = '{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}';
const SAME_ACT_FORM = `"same_act":{"answer":"YES|NO|NO MARK","words":"<verbatim with round tag, or null>","layers":${LAYERS_FORM}},`;
const checksForm = (): string =>
  '"circular_checks":<null, or for CLASS 1 ' +
  `{"reason_quoted":{"answer":"YES|NO","words":"<verbatim with round tag>","layers":${LAYERS_FORM}},${declaredActEnabled() ? SAME_ACT_FORM : ''}` +
  `"kind_of_step":{"kind":"ANSWER|ACT|FURTHER FACT","answer":"YES|NO","answer_words":"<verbatim, or null>","layers":${LAYERS_FORM}},` +
  `"rows_fall_short":{"topic_open":"YES|NO","answer_settled":"YES|NO","layers":${LAYERS_FORM}}}>`;

export const CHECK_KEYS = ['reason_quoted', 'kind_of_step', 'rows_fall_short'] as const;
export type CheckKey = (typeof CHECK_KEYS)[number];
export const CHECK_NAMES: Record<CheckKey, string> = {
  reason_quoted: 'REASON QUOTED',
  kind_of_step: 'KIND OF STEP',
  rows_fall_short: 'THE ROWS FALL SHORT',
};

const put = (text: string, from: string, to: string): string => {
  const parts = text.split(from);
  if (parts.length === 2) return parts[0] + to + parts[1];
  console.warn(`[debate-engine-ts] CIRCULAR CHECKS: a place was not found once (${parts.length - 1}): ${from.slice(0, 60)}`);
  return text;
};

const RULE_PLACE = '\nA CLASS 1 entry gives `disputed_ground_used`';

/** The three checks; where each side has declared its act, the rule on it stands before check (2). */
const threeChecks = (): string => (declaredActEnabled() ? put(THREE_CHECKS_RULE, '\n(2) KIND OF STEP.', `\n${DECLARED_ACTS_RULE}\n(2) KIND OF STEP.`) : THREE_CHECKS_RULE);
/** The rule for a circular line with the three checks before its last paragraph. */
export const withThreeChecks = (rule: string): string => put(rule, RULE_PLACE, `\n${threeChecks()}${RULE_PLACE}`);

export function readerPromptWithChecks(prompt: string, role: 'P1' | 'P2' | 'P3'): string {
  if (!prompt) return prompt;
  let out = prompt;
  const checks = circularChecksEnabled();
  if (checks) out = withThreeChecks(out);
  if (role === 'P1') {
    const add = [...(checks ? [checksForm()] : []), ...(oneStepCountsOnceEnabled() ? [`"num":<n>,"repeats":"<${REPEATS_FIELD}>"`] : [])];
    if (add.length > 0) out = put(out, '"reason":"<brief 1-sentence summary>"', `"reason":"<brief 1-sentence summary>",${add.join(',')}`);
  }
  if (role === 'P3' && checks) {
    out = put(out, '"reason":"<...>"}}],"missed_class1_decisions"', `"reason":"<...>",${checksForm()}}}],"missed_class1_decisions"`);
    out = put(out, '\n- Copy every "quote" and non-null "curing_quote" VERBATIM from the rounds below.', `\n- ${MISSED_CLASS1_RULE}\n- Copy every "quote" and non-null "curing_quote" VERBATIM from the rounds below.`);
    out = put(out, '"rationale":"<1-2 factual sentences>","accepted_entry"', '"rationale":"<1-2 factual sentences>","changed_because":"<verbatim with round tag, or null>","accepted_entry"');
  }
  return out;
}

/** `answerRule`: the rule without its last paragraph, which orders a field that this reader does not have (Wall 19729, L6-9 c). */
export function responsePromptWithChecks(prompt: string, answerRule: string): string {
  if (!prompt) return prompt;
  let out = prompt;
  // Part of the count, so it stands also where the three checks do not work.
  if (oneStepCountsOnceEnabled()) {
    out = put(out, '\n`response`, from the words of the round after the entry:', ` ${LAID_AGAIN_ADD}\n\`response\`, from the words of the round after the entry:`);
  }
  if (!circularChecksEnabled()) return out;
  out = put(out, '\nNONE: none of these.', `\n${NOT_CIRCULAR_RESPONSE}\n${answerRule}\n${threeChecks()}\nNONE: none of these.`);
  out = put(out, 'WITHDRAWN|NARROWED|NONE"', 'WITHDRAWN|NARROWED|NOT CIRCULAR|NONE"');
  return put(out, '"why":"<one sentence from the words of the round>"', `${declaredActEnabled() ? SAME_ACT_FORM : ''}"check":"<${Object.values(CHECK_NAMES).join('|')}, or null>","why":"<one sentence from the words of the round>"`);
}

export interface CircularChecks {
  reason_quoted: { answer: string; words: string; layers?: unknown };
  /** Whether the charged sentence states the act its side declared; asked where the mark THE ACT stands before it. */
  same_act?: { answer: string; words: string; layers?: unknown };
  kind_of_step: { kind: string; answer: string; answer_words: string | null; layers?: unknown };
  /** `answer` is drawn by code from the two answers of the reader; empty where one of them is not given. */
  rows_fall_short: { answer: string; topic_open: string; answer_settled: string; layers?: unknown };
}

const rec = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const text = (v: unknown): string => {
  const s = String(v ?? '').trim();
  return /^(?:null|none|n\/a)$/i.test(s) ? '' : s;
};
const upper = (v: unknown): string => String(v ?? '').trim().toUpperCase();

export function parseCircularChecks(raw: unknown): CircularChecks | null {
  const r = rec(raw);
  const a = rec(r?.reason_quoted);
  const b = rec(r?.kind_of_step);
  const c = rec(r?.rows_fall_short);
  const act = declaredActEnabled() ? rec(r?.same_act) : null;
  if (!a || !b || !c) return null;
  const open = upper(c.topic_open);
  const settled = upper(c.answer_settled);
  const given = [open, settled].every(x => x === 'YES' || x === 'NO');
  return {
    reason_quoted: { answer: upper(a.answer), words: text(a.words), ...(a.layers ? { layers: a.layers } : {}) },
    ...(act ? { same_act: { answer: upper(act.answer), words: text(act.words), ...(act.layers ? { layers: act.layers } : {}) } } : {}),
    kind_of_step: { kind: upper(b.kind).replace(/[_-]/g, ' '), answer: upper(b.answer), answer_words: text(b.answer_words) || null, ...(b.layers ? { layers: b.layers } : {}) },
    rows_fall_short: { answer: !given ? '' : open === 'NO' && settled === 'YES' ? 'YES' : 'NO', topic_open: open, answer_settled: settled, ...(c.layers ? { layers: c.layers } : {}) },
  };
}

/** The checks of the CLASS 1 entries of a reply whose layers are missing, by place, e.g. "entries[2].kind_of_step". */
export function checksWithoutLayers(place: string, item: Record<string, unknown>, layersAreValid: (layers: unknown) => boolean): string[] {
  if (!circularChecksEnabled()) return [];
  const entry = entryOf(item);
  const checks = rec(entry.circular_checks);
  if (!checks || upper(entry.class) !== 'CLASS 1') return [];
  const asked = [...CHECK_KEYS, ...(['YES', 'NO'].includes(upper(rec(checks.same_act)?.answer)) && declaredActEnabled() ? (['same_act'] as const) : [])];
  return asked.filter(k => rec(checks[k]) && !layersAreValid(rec(checks[k])!.layers)).map(k => `${place}.${k}`);
}

/** The object that carries the entry of a decision: the decision itself, its changed entry or its accepted one. */
const entryOf = (item: Record<string, unknown>): Record<string, unknown> => rec(item.updated_entry) ?? rec(item.accepted_entry) ?? item;

const CHECK_PLACE = /^([a-z0-9_]+)\[(\d+)\]\.(reason_quoted|same_act|kind_of_step|rows_fall_short)$/;

/** The check that a place of `checksWithoutLayers` names, in a copy whose parts are its own, so that it may be written to. */
export function checkAt(obj: Record<string, unknown>, place: string): Record<string, unknown> | null {
  const m = place.match(CHECK_PLACE);
  const arr = m ? obj[m[1]] : null;
  const item = m && Array.isArray(arr) ? rec(arr[Number(m[2])]) : null;
  if (!m || !item) return null;
  const holder = rec(item.updated_entry) ? 'updated_entry' : rec(item.accepted_entry) ? 'accepted_entry' : null;
  if (holder) item[holder] = { ...rec(item[holder])! };
  const entry = holder ? rec(item[holder])! : item;
  const checks = rec(entry.circular_checks);
  if (!checks || !rec(checks[m[3]])) return null;
  const own = { ...rec(checks[m[3]])! };
  entry.circular_checks = { ...checks, [m[3]]: own };
  return own;
}

/**
 * Strips line-leading list markers (hyphen, en/em dash, bullet dot, asterisk, numbered items)
 * without touching dashes or numbers inside prose, verse refs (1:20), or book names (1 Samuel).
 */
const LINE_LIST_MARK_RE = /^[ \t]*(?:\*{0,2}(?:[-\u2013\u2014\u2022*]|\(\d{1,3}\)|\d{1,3}[.)])\*{0,2})[ \t]+/gm;
const stripListMarks = (s: string): string => String(s || '').replace(LINE_LIST_MARK_RE, '');
export const DEFENDER_CIRCULAR_REASON_SENTENCES_SWITCH = 'CIRCULAR_REASON_SENTENCES_DEFENDER_ENABLED';
export const CHALLENGER_CIRCULAR_REASON_SENTENCES_SWITCH = 'CIRCULAR_REASON_SENTENCES_CHALLENGER_ENABLED';
const reasonSentencesOnFor = (side: CircularSide | null | undefined): boolean =>
  side === 'DEFENDER' ? on(DEFENDER_CIRCULAR_REASON_SENTENCES_SWITCH) : side === 'CHALLENGER' ? on(CHALLENGER_CIRCULAR_REASON_SENTENCES_SWITCH) : false;
/** The sentences of a text, each line its own, without list marks, round tags and layer tags. */
const sentencesOf = (s: string): string[] =>
  stripListMarks(s.replace(/\[L[1-4]\]/gi, '\n').replace(/\[?\b(?:CR|DR)[1-4]\b\]?\s*:?/g, ' '))
    .split(/(?<=[.!?]["'\u2019\u201D*)\]]*)\s+|\n+/)
    .map(x => plain(x))
    .filter(Boolean);
/**
 * Each sentence of the quoted reason stands whole in this one block, in whatever order the reader wrote them (Wall 22195, 1 b). A part of a
 * sentence, a changed word, or a sentence of another block is not found.
 */
const everySentenceStandsIn = (reason: string, block: string): boolean => {
  const laid = new Set(sentencesOf(block));
  const said = sentencesOf(reason);
  return said.length > 1 && said.every(x => wordsIn(x) > 2 && laid.has(x));
};
const sideFromLeadingTag = (s: string): CircularSide | null => {
  const m = /^\s*\[?\b(CR|DR)[1-4]\b\]?/i.exec(String(s || ''));
  if (!m) return null;
  return m[1].toUpperCase() === 'CR' ? 'DEFENDER' : 'CHALLENGER';
};

const plain = (s: string, stripLists = false): string =>
  (stripLists ? stripListMarks(s) : String(s || ''))
    .toLowerCase()
    .replace(/["'\u2018\u2019\u201C\u201D`*_~()[\]{}.,;:!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const untagged = (s: string, stripLists = false): string =>
  plain(String(s || '').replace(/\[?\b(?:CR|DR)[1-4]\b\]?\s*:?/g, ' '), stripLists);

const wordsIn = (s: string): number => s.split(/\s+/).filter(Boolean).length;
/** What the blocks lay as rows: the text under [L1] to [L3], and each quotation. */
const rowsIn = (blocks: string[], stripLists = false): string[] =>
  blocks.flatMap(b => [...underTags(b).filter(x => x.tag !== 'L4').map(x => x.content), ...quotationsOf(b)]).map(x => plain(x, stripLists)).filter(Boolean);

/**
 * Null where the three checks carry the entry, else why the entry is refused. `where` holds the block of the charged
 * line and the links that block names: a reason borrowed from elsewhere is not the reason for this step. `marked` is
 * the sentence that bears the side's own approved mark THE ACT, where the charge is laid on one: ACT stands there alone,
 * and only where the reader says, with words of that sentence, that it states the same act. Any other step that a reader
 * calls ACT is a further fact.
 */
export function whyChecksRefuse(
  raw: unknown,
  quote: string,
  where: string[],
  layersAreValid: (layers: unknown) => boolean,
  marked: MarkedSentence | null = null,
  side?: CircularSide,
): string | null {
  const c = parseCircularChecks(raw);
  if (!c) return 'CLASS1_CHECK_MISSING';
  const strip = circularListMarkersOnFor(side ?? sideFromLeadingTag(c.reason_quoted.words));
  if (declaredActEnabled()) {
    let same = false;
    // Words that stand in the round without the mark too: the reader says NO MARK where the charge is on those.
    if (marked && !(marked.alsoUnmarked && c.same_act?.answer === 'NO MARK')) {
      const said = c.same_act;
      if (said?.answer !== 'YES' && said?.answer !== 'NO') return 'CLASS1_SAME_ACT_MISSING';
      if (!layersAreValid(said.layers)) return 'CLASS1_CHECK_WITHOUT_LAYERS';
      same = said.answer === 'YES';
      const words = untagged(said.words, strip);
      if (same && (!words || !` ${plain(marked.sentence, strip)} `.includes(` ${words} `))) return 'CLASS1_SAME_ACT_WORDS_NOT_IN_THE_SENTENCE';
    }
    if (same) c.kind_of_step.kind = 'ACT';
    else if (c.kind_of_step.kind === 'ACT') Object.assign(c.kind_of_step, { kind: 'FURTHER FACT', answer: 'YES' });
  }
  for (const k of CHECK_KEYS) {
    if (c[k].answer === 'NO') return `CLASS1_CHECK_NO: ${CHECK_NAMES[k]}`;
    if (c[k].answer !== 'YES') return 'CLASS1_CHECK_MISSING';
  }
  if (!['ANSWER', 'ACT', 'FURTHER FACT'].includes(c.kind_of_step.kind)) return 'CLASS1_CHECK_MISSING';
  if (CHECK_KEYS.some(k => !layersAreValid(c[k].layers))) return 'CLASS1_CHECK_WITHOUT_LAYERS';
  const reason = untagged(withoutActLabels(c.reason_quoted.words), strip);
  const rawReason = strip ? untagged(withoutActLabels(c.reason_quoted.words), false) : reason;
  const inOneRun = where.some(
    w =>
      plain(withoutActLabels(w), strip).includes(reason) ||
      (strip && Boolean(rawReason) && plain(withoutActLabels(w), false).includes(rawReason)),
  );
  const said = withoutActLabels(c.reason_quoted.words);
  const inSentences = reason && !inOneRun && reasonSentencesOnFor(side ?? sideFromLeadingTag(c.reason_quoted.words)) ? where.filter(w => everySentenceStandsIn(said, withoutActLabels(w))) : [];
  if (!reason || (!inOneRun && inSentences.length === 0)) return 'CLASS1_REASON_NOT_FOUND';
  // A piece of three words or fewer is no reason, unless it is a whole sentence of that block (Wall 22209, 4).
  if (inOneRun && wordsIn(reason) < 4 && reasonSentencesOnFor(side ?? sideFromLeadingTag(c.reason_quoted.words)) && !where.some(w => sentencesOf(withoutActLabels(w)).includes(sentencesOf(said).join(' ')))) return 'CLASS1_REASON_NOT_FOUND';
  const line = plain(withoutActLabels(quote), strip);
  // The charged line with a word or two beside it is still that line (Wall 21266 B, pin 2 b).
  if (reason === line || (declaredActEnabled() && wordsIn(` ${reason} `.replace(` ${line} `, ' ')) < 3)) return 'CLASS1_REASON_IS_THE_LINE';
  if (inSentences.length > 0) {
    // The charged line is taken out sentence by sentence before the rest is measured, so that its own sentences in another order are still that line (Wall 22200, 2).
    const own = new Set(sentencesOf(withoutActLabels(quote)));
    const rest = sentencesOf(said).filter(x => !own.has(x) && !` ${line} `.includes(` ${x} `)).join(' ');
    if (wordsIn(` ${rest} `.replace(` ${line} `, ' ')) < 3) return 'CLASS1_REASON_IS_THE_LINE';
  }
  if (c.kind_of_step.kind !== 'FURTHER FACT') {
    const words = untagged(c.kind_of_step.answer_words || '', strip);
    if (!words || !` ${reason} `.includes(` ${words} `)) return 'CLASS1_ANSWER_WORDS_NOT_IN_REASON';
    // Where the sentences stand in another order, words that run from one into the next were never laid so.
    if (inSentences.length > 0 && !inSentences.some(w => ` ${plain(withoutActLabels(w), strip)} `.includes(` ${words} `))) return 'CLASS1_ANSWER_WORDS_NOT_IN_REASON';
    // That side's yes or no is a sentence of its own, never a word of a row or what stands under [L1] to [L3] (pin 2 c).
    if (declaredActEnabled() && (wordsIn(words) < 3 || rowsIn(where, strip).some(r => ` ${r} `.includes(` ${words} `)))) return 'CLASS1_ANSWER_WORDS_ARE_NO_ANSWER';
  }
  return null;
}

/** C 2 in code: the words now read otherwise stand in a round of the side charged. Asked where the reader had read that side's links. */
export function changedBecauseStands(words: unknown, sideRounds: string[], side?: CircularSide): boolean {
  const strip = circularListMarkersOnFor(side ?? sideFromLeadingTag(text(words)));
  const w = untagged(text(words), strip);
  const rawW = strip ? untagged(text(words), false) : w;
  return w.length >= 12 && sideRounds.some(r => plain(r, strip).includes(w) || (strip && rawW.length >= 12 && plain(r, false).includes(rawW)));
}

export function checkNamed(raw: unknown): string | null {
  const s = upper(raw).replace(/^\(?[123]\)?[.:]?\s*/, '');
  return Object.values(CHECK_NAMES).find(n => s.startsWith(n)) ?? null;
}

const formOf = (l: unknown): string => {
  const r = rec(l);
  if (!r) return 'MISSING';
  const links = rec(r.links);
  return (['l1', 'l2', 'l3'] as const).map(k => `[${k.toUpperCase()}] ${text(r[k]) || 'MISSING'}`).join(' ') +
    (links ? ` [LINKS] ${Object.entries(links).map(([k, v]) => `${k.toUpperCase()}: ${String(v)}`).join(' ')}` : '') +
    ` [L4] ${text(r.l4) || 'MISSING'}`;
};

/** The three checks of an entry, one line each, for the record. */
export function circularCheckLines(c: CircularChecks): string[] {
  const same = c.same_act && c.same_act.answer !== 'NO MARK'
    ? [`SAME ACT: ${c.same_act.answer}${c.same_act.words ? ` "${c.same_act.words}"` : ''} | ${formOf(c.same_act.layers)}`] : [];
  return CHECK_KEYS.flatMap((k, i) => {
    const said = k === 'reason_quoted' ? `"${c.reason_quoted.words}"`
      : k === 'kind_of_step' ? `${c.kind_of_step.kind}${c.kind_of_step.answer_words ? `, "${c.kind_of_step.answer_words}"` : ''}`
      : `topic open ${c.rows_fall_short.topic_open}, answer settled ${c.rows_fall_short.answer_settled}`;
    const line = `(${i + 1}) ${CHECK_NAMES[k]}: ${c[k].answer}${said ? ` ${said}` : ''} | ${formOf(c[k].layers)}`;
    return k === 'kind_of_step' ? [...same, line] : [line];
  });
}

/** The entry number of a reader's reply; anything else is NONE. */
export function numberOf(raw: unknown): number | null {
  const m = String(raw ?? '').trim().match(/^#?(\d{1,3})$/);
  return m ? Number(m[1]) : null;
}

/** What the readers are shown before the rounds, so that `repeats` can name an entry of an earlier reading. */
export function earlierEntriesBlock(entries: Array<{ num: number; side: string; round: string; class: string; quote: string }>, lastNum: number): string[] {
  if (!oneStepCountsOnceEnabled()) return [];
  return [
    ...(entries.length > 0 ? ['ENTRIES OF EARLIER READINGS'] : []),
    ...entries.map(e => `${e.num}. ${e.side} [${e.round}] ${e.class}: "${e.quote}"`),
    `The first new entry is number ${lastNum + 1}.`,
    '',
  ];
}
