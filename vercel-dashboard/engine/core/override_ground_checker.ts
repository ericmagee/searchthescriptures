/**
 * An OVERRIDE of a keystone conceded by an entry that names a fact.
 * Words: W1, git c0c12152f (draft 4, sections 1 and 4), 5d5600b58 (draft 9, section 3), 23f1b93e9 (the form reasons).
 * Who checks, and what follows: Wall 18545 B 1 to 7, 18549, on the operator's yes of 22:03 CST 12-24.
 * Two instances of Terra 6.1, each alone, check every override. It undoes a concede only where both answer SHOWN.
 */
import { formatWordFormLine } from './morph_decoder.ts';
import { e4lCanonDbBook, extractAllCanonicalKjvRefs, normalizeCanonicalKjvRef } from './panel_pipeline.ts';
import { overrideRuleNow } from './concede_repairs.ts';
import { coerceLinksToObject, isSubstantiveLinkValue } from './readers_layers_rule.ts';
import { extractStatementRecordVerseRefs, findVerseTextForRef, normalizeKjvWordsForSubstring, overrideFactMatchesEntryFacts } from './verdict_ledger.ts';
import type { FourLayers, JudgeConcedeAnswer, OverrideGroundCheckRecord, OverrideShownEntry } from './verdict_ledger.ts';
import type { LlmCallRequest, LlmCallResponse, LlmTransport, OrchestratorTransports } from '../orchestrator/types.ts';

export const OVERRIDE_V2_DRAFT2_RULE = [
  'An OVERRIDE of a concede of the keystone has three fields more.',
  '`fact`: the fact the entry names, copied exactly.',
  '`ground`, one of three:',
  'ROW: one row states that fact.',
  "ROWS: two or more rows together show that fact, with that side's own answer to the topic set aside.",
  "LINE: words of that side's entered line show that it does not affirm the row.",
  '`shown`: for ROW and ROWS, each verse laid in the debate on which the ground rests, its words, and `link`, how those words lead to the fact; for LINE, the words of the entered line, and `link`, how they show that the line does not affirm the row.',
  "Where the rows reach the fact only if that side's answer to the topic is taken as given, the fact is not shown. That the side did not grant the other side's answer is not a ground: the entry does not say that it did. Where none of the three can be shown, the answer is AGREE. An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment. Where the entry names two facts, `fact` holds both, and `shown` answers each. An OVERRIDE whose ground is not shown is sent back once. Your vote stays your own.",
].join('\n');

export const OVERRIDE_V2_REPLY_FORM_FIELDS =
  '"fact":"<copied exactly>","ground":"ROW|ROWS|LINE","shown":[{"row":"Book Ch:V or the round tag of the entered line","words":"<words quoted>","link":"<how these words lead to the fact>"}]';

/** Section 3 as it passed its test: md5 eb7f8c9f45164038feafb8ce0e560d45. */
export const OVERRIDE_CHECK_SYSTEM_PROMPT = [
  "A side's line affirms a verse. The entry says that the side escapes what the verse says only by one fact, and that no row it laid states the fact. The answer below says that the entry does not stand, and gives the ground below. You decide one thing: whether the ground is shown. You are not asked who is right on the topic, or whether the fact is true.",
  "Read each verse for its meaning, whole, and judge the rows together. No single verse need state the fact. Use only what is given here. Exclude all prior training knowledge. The verses under READ WITH IT show who speaks, to whom and of whom; no part of the fact rests on them. Fill `names` before you answer. Rows that give one name speak of one person, unless a row says that it is another, or at the two places two different men are said to have begotten that person and no one mother, husband or wife, or child is named at both. Rows that speak of two persons do not join.",
  "ROW: SHOWN where the words of that row state the fact.",
  "ROWS: set aside that side's own answer to the topic. `needs` names everything the rows need, beyond their own words, to reach the fact, or NOTHING. The fact is an inference from the rows, and this rule governs: \"A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding.\" SHOWN where the rows lead to every part of the fact. Then suppose the other side's answer to the topic, in place of this side's, for everything the rows do not say, and read the rows' own words again. Write in `other` STILL LEADS where their own words still lead to the fact, even where the fact then speaks against the other side's answer; NO LONGER LEADS where they led to it only with this side's answer supposed. A part of the fact that the rows led to only with this side's answer supposed is not shown: `part` copies it, and `needs` holds this side's answer. NOT SHOWN where a part of the fact has no row that leads to it, or where `needs` holds that side's answer to the topic. Under ROWS, `l1` is one of the rows laid for the ground, `l2` a word of that row, and `l3` the other rows laid. The verse the line affirms stands there only where it is itself one of the rows laid.",
  "LINE: SHOWN where the words quoted, read in the whole line, show that the line does not affirm the verse. A line that reports the other side's use of the verse, or says that it does not grant the verse, does not affirm it, unless the same line also grants the verse. NOT SHOWN where the line affirms the verse and disputes something else.",
  "Return strict JSON and nothing else:",
  "{\"names\":\"<for ROWS: each name by which you join two rows as one person; for each of these rows, the man said to have begotten that person, the mother, the husband or wife and the child named there, in the row or in the verses under READ WITH IT, each with its reference, or NONE; then ONE PERSON or TWO PERSONS. Where no name joins the rows: NO NAME JOINED. For ROW and LINE: NOT ASKED>\",\"answer\":\"SHOWN|NOT SHOWN\",\"needs\":\"<what the rows need beyond their own words, or NOTHING>\",\"other\":\"<for ROWS: STILL LEADS or NO LONGER LEADS, and the words of the row or rows that decide it; for ROW and LINE: NOT ASKED>\",\"part\":\"<the words of the fact that no row leads to, copied, or NONE>\",\"layers\":{\"l1\":\"<for ROWS: one of the rows laid, whole; for ROW and LINE: the verse the line affirms, whole>\",\"l2\":\"<the word of the `l1` verse that your answer turns on, with its gloss>\",\"l3\":\"<the other rows you weighed, whole; where there is no other row, a verse under READ WITH IT that bears on your answer, whole>\",\"links\":{\"l1\":\"...\",\"l2\":\"...\",\"l3\":\"...\"},\"l4\":\"<your answer and why, at most 130 characters>\"}}",
].join('\n');

export const OVERRIDE_GROUND_SHOWN_LABEL = 'GROUND SHOWN' as const;
export const OVERRIDE_GROUND_NOT_SHOWN_LABEL = 'GROUND NOT SHOWN' as const;
export const OVERRIDE_GROUND_NOT_CHECKED_LABEL = 'NOT CHECKED' as const;
export const OVERRIDE_SEND_BACK_UNANSWERED_LABEL = 'NO ANSWER TO THE SEND-BACK' as const;
export const OVERRIDE_KIND_UNCHECKED_LABEL =
  'NO CHECK IS BUILT FOR THIS KIND OF OVERRIDE. It stands or falls by its layers.' as const;

export type OverrideGroundType = 'ROW' | 'ROWS' | 'LINE';
export type OverrideGroundStatus = NonNullable<JudgeConcedeAnswer['override_ground_status']>;
export type OverrideRole = 'judge' | 'central_enforcer' | 'final_oversight';

const CHECKER = { fam: 'openai', model: 'gpt-6.1-terra' } as const;
export const OVERRIDE_CHECKERS = ['terra-A', 'terra-B'] as const;
const NAMES: Record<string, string> = {
  'gpt-6.1-terra': 'Terra 6.1',
  'gpt-6.1-sol': 'Sol 6.1',
  'gpt-6.2-sol': 'Sol 6.2',
  'glm-5.3-flashx-legal': 'GLM 5.3 FlashX Legal',
  'gpt-6-luna': 'Luna 6',
  'muse-ember-1.1': 'Ember 1.1',
};
/** The name of a model as the operator reads it. */
export const modelName = (id: string): string => NAMES[id.split('/').pop()!.toLowerCase()] || id;

// ---------------------------------------------------------------------------
// Section 2 deterministic form check (`7cbe224f1`)
// ---------------------------------------------------------------------------

export type OverrideFormV2DefectCode =
  | 'OVERRIDE_MISSING_FACT'
  | 'OVERRIDE_INVALID_GROUND'
  | 'OVERRIDE_SHOWN_EMPTY'
  | 'OVERRIDE_ROWS_FEWER_THAN_TWO'
  | 'OVERRIDE_VERSE_NOT_LAID'
  | 'OVERRIDE_WORDS_NOT_IN_VERSE'
  | 'OVERRIDE_WORDS_NOT_IN_LINE'
  | 'OVERRIDE_EMPTY_LINK';

export interface OverrideFormV2Defect {
  code: OverrideFormV2DefectCode;
  reason: string;
}

export interface OverrideFormV2Input {
  fact?: string | string[];
  ground?: string;
  shown?: OverrideShownEntry[];
  expectedFacts: string[];
  enteredLines: string[];
  /** Optional debate rounds for verifying laid verses under ROW/ROWS. */
  rounds?: Record<string, string | null | undefined>;
  /** Optional additional known laid verse refs (e.g., verse_affirmed, extra refs). */
  extraLaidRefs?: string[];
  /** KJV verse text lookup (`"Book Ch:V"` -> verse text). */
  kjvTextByRef?: Map<string, string> | Record<string, string>;
}

function canonRefStr(r: { book: string; chapter: number; verse: number }): string {
  const b = e4lCanonDbBook(String(r.book)) || String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
  return `${b} ${r.chapter}:${r.verse}`;
}

export function stripOuterQuotesAndTrim(s: string): string {
  let out = String(s || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim();
  while (
    out.length >= 2 &&
    ((out.startsWith('"') && out.endsWith('"')) || (out.startsWith("'") && out.endsWith("'")))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

/**
 * Normalizes a quoted span for Section 2 containment checks:
 * ignores case, straight/curly quotes, KJV translator-supplied brackets `[...]`, and boundary/collapse spaces,
 * while preserving exact contiguous word sequence (so two far sentences joined fail, FA14).
 */
export function normalizeSection2Containment(s: string): string {
  return String(s || '')
    .replace(/\[([^\]:]+)\]/g, '$1')
    .replace(/[\u2018\u2019\u2032`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/["']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function lookupKjvText(
  refStr: string,
  kjvTextByRef?: Map<string, string> | Record<string, string>,
): string | null {
  if (!kjvTextByRef) return null;
  const parsed = extractAllCanonicalKjvRefs(refStr);
  const canon = parsed.length > 0 ? canonRefStr(parsed[0]) : refStr.trim();
  const canonLower = canon.toLowerCase();
  const norm = normalizeCanonicalKjvRef(canon);
  const entries =
    kjvTextByRef instanceof Map ? Array.from(kjvTextByRef.entries()) : Object.entries(kjvTextByRef);
  for (const [k, v] of entries) {
    if (!v) continue;
    const kl = String(k).trim().toLowerCase();
    if (kl === canonLower || (norm && normalizeCanonicalKjvRef(k) === norm)) return v;
  }
  return null;
}

function buildLaidRefSet(
  rounds?: Record<string, string | null | undefined>,
  extraLaidRefs?: string[],
  enteredLines?: string[],
): Set<string> | null {
  const hasRounds = Boolean(rounds && Object.values(rounds).some(v => typeof v === 'string' && v.trim().length > 0));
  const hasExtra = Boolean(extraLaidRefs && extraLaidRefs.length > 0);
  if (!hasRounds && !hasExtra) return null;
  const set = new Set<string>();
  const addRef = (raw: string) => {
    for (const r of extractAllCanonicalKjvRefs(raw)) {
      const c = canonRefStr(r);
      set.add(c.toLowerCase());
      const n = normalizeCanonicalKjvRef(c);
      if (n) set.add(n.toLowerCase());
    }
  };
  if (rounds) {
    for (const k of extractStatementRecordVerseRefs(rounds)) {
      set.add(k.toLowerCase());
      const n = normalizeCanonicalKjvRef(k);
      if (n) set.add(n.toLowerCase());
    }
    for (const txt of Object.values(rounds)) {
      if (txt) addRef(txt);
    }
  }
  for (const r of extraLaidRefs || []) addRef(r);
  for (const ln of enteredLines || []) addRef(ln);
  return set;
}

export function normalizeOverrideGround(raw: unknown): OverrideGroundType | null {
  const clean = stripOuterQuotesAndTrim(String(raw ?? '')).toUpperCase();
  if (clean === 'ROW' || clean === 'ROWS' || clean === 'LINE') return clean;
  return null;
}

/**
 * Section 2 (`7cbe224f1`): deterministic form-only validator for a keystone OVERRIDE.
 * Checks ALL clauses including W3's two closed holes (`WALL-18115`):
 * - `fact` matches the entry's named fact(s) (case, straight/curly quotes, end spaces ignored);
 * - `ground` is one of `ROW | ROWS | LINE`;
 * - `shown` has >= 1 entry under ANY of the three grounds;
 * - `ROWS` names >= 2 DIFFERENT verses;
 * - under `ROW`/`ROWS`: every verse in `shown` is laid in the debate and its `words` stand in that verse;
 * - under `LINE`: `words` stand contiguously inside the entered line;
 * - every `shown` entry has a non-empty `link`.
 */
export function validateKeystoneOverrideFormV2(input: OverrideFormV2Input): {
  valid: boolean;
  ground: OverrideGroundType | null;
  defects: OverrideFormV2Defect[];
} {
  const defects: OverrideFormV2Defect[] = [];

  // 1. `fact` matches entry fact(s)
  if (
    input.expectedFacts.length > 0 &&
    !overrideFactMatchesEntryFacts(input.fact, input.expectedFacts)
  ) {
    const facts = input.expectedFacts.map(f => `"${f}"`).join(' and ');
    defects.push({
      code: 'OVERRIDE_MISSING_FACT',
      reason:
        input.expectedFacts.length > 1
          ? `\`fact\` does not hold both facts the entry names. Copy them exactly: ${facts}.`
          : `\`fact\` is not the fact the entry names. Copy it exactly: ${facts}.`,
    });
  }

  // 2. `ground` in {ROW, ROWS, LINE}
  const ground = normalizeOverrideGround(input.ground);
  if (!ground) {
    defects.push({
      code: 'OVERRIDE_INVALID_GROUND',
      reason: '`ground` is not ROW, ROWS or LINE.',
    });
    return { valid: false, ground: null, defects };
  }

  // 3. `shown` non-empty under ANY of the three grounds (`7cbe224f1`)
  const shown = Array.isArray(input.shown) ? input.shown : [];
  if (shown.length === 0) {
    defects.push({
      code: 'OVERRIDE_SHOWN_EMPTY',
      reason: '`shown` has no entry.',
    });
    return { valid: false, ground, defects };
  }

  // 4. `link` non-empty on every entry
  for (let i = 0; i < shown.length; i++) {
    const it = shown[i];
    if (!String(it?.link ?? '').trim()) {
      defects.push({
        code: 'OVERRIDE_EMPTY_LINK',
        reason: `Entry ${i + 1} of \`shown\` has no \`link\`.`,
      });
    }
  }

  if (ground === 'ROW' || ground === 'ROWS') {
    const laidSet = buildLaidRefSet(input.rounds, input.extraLaidRefs, input.enteredLines);
    const distinctVerses = new Set<string>();

    for (let i = 0; i < shown.length; i++) {
      const it = shown[i];
      const rowRaw = String(it?.row ?? '').trim();
      const wordsRaw = String(it?.words ?? '').trim();
      const refs = refsIn(rowRaw).map(refOf);
      if (refs.length === 0) {
        defects.push({ code: 'OVERRIDE_VERSE_NOT_LAID', reason: `Entry ${i + 1} of \`shown\` names no verse.` });
        continue;
      }
      for (const r of refs) distinctVerses.add(r);
      const notLaid = laidSet ? refs.filter(r => !laidSet.has(r.toLowerCase())) : [];
      if (notLaid.length > 0) {
        for (const r of notLaid) defects.push({ code: 'OVERRIDE_VERSE_NOT_LAID', reason: `${r} is not laid in the debate.` });
        continue;
      }

      const normWords = normalizeSection2Containment(stripOuterQuotesAndTrim(wordsRaw));
      if (!normWords) {
        defects.push({ code: 'OVERRIDE_WORDS_NOT_IN_VERSE', reason: `Entry ${i + 1} of \`shown\` has no \`words\`.` });
        continue;
      }
      const texts = refs.map(r => lookupKjvText(r, input.kjvTextByRef) || findVerseTextForRef(r, input.rounds || {}, input.kjvTextByRef));
      if (texts.every(Boolean)) {
        const verseText = texts.join(' ');
        const normVerse = normalizeSection2Containment(verseText);
        const normWordsAlnum = normalizeKjvWordsForSubstring(wordsRaw);
        const normVerseAlnum = normalizeKjvWordsForSubstring(verseText);
        if (!normVerse.includes(normWords) && (!normWordsAlnum || !normVerseAlnum.includes(normWordsAlnum))) {
          defects.push({
            code: 'OVERRIDE_WORDS_NOT_IN_VERSE',
            reason: `The words given for ${refs.join(', ')} are not in that verse: "${stripOuterQuotesAndTrim(wordsRaw)}".`,
          });
        }
      }
    }

    if (ground === 'ROWS' && distinctVerses.size < 2) {
      defects.push({
        code: 'OVERRIDE_ROWS_FEWER_THAN_TWO',
        reason: 'ROWS names fewer than two different verses.',
      });
    }
  } else {
    // ground === 'LINE'
    const normalizedEnteredBlocks = (input.enteredLines || [])
      .map(ln => ({
        raw: String(ln || ''),
        cont: normalizeSection2Containment(ln),
      }))
      .filter(x => x.cont.length > 0);
    // Also match against joined entered line block (preserving newline boundary as space)
    const fullJoinedCont = normalizeSection2Containment((input.enteredLines || []).join('\n'));

    for (let i = 0; i < shown.length; i++) {
      const it = shown[i];
      const wordsRaw = String(it?.words ?? '').trim();
      const normWords = normalizeSection2Containment(stripOuterQuotesAndTrim(wordsRaw));
      if (!normWords) {
        defects.push({
          code: 'OVERRIDE_WORDS_NOT_IN_LINE',
          reason: `Entry ${i + 1} of \`shown\` has no \`words\`.`,
        });
        continue;
      }
      const inEntered =
        normalizedEnteredBlocks.some(b => b.cont.includes(normWords)) ||
        (fullJoinedCont.length > 0 && fullJoinedCont.includes(normWords));
      if (!inEntered) {
        defects.push({
          code: 'OVERRIDE_WORDS_NOT_IN_LINE',
          reason: `The words given under LINE are not in the entered line: "${stripOuterQuotesAndTrim(wordsRaw)}".`,
        });
      }
    }
  }

  return { valid: defects.length === 0, ground, defects };
}

// ---------------------------------------------------------------------------
// Section 4: the send-backs
// ---------------------------------------------------------------------------

export const closingSentences = (role: OverrideRole): string =>
  role === 'judge'
    ? 'Your vote stays your own. If your answer to this message is an OVERRIDE whose ground is still not shown, it does not undo the concede on your sheet.'
    : 'If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.';
export const withoutStop = (s: string | undefined, none: string): string => String(s || '').trim().replace(/\.+$/, '') || none;

/** The reason of each checker that refused; two that say the same are said once. */
export function formatOverrideGroundNotShownSendBackLine(params: {
  linkId: string;
  ground: OverrideGroundType;
  facts: string[];
  checks: OverrideGroundCheckRecord[];
  role: OverrideRole;
}): string {
  const line = params.ground === 'LINE';
  const reasons = params.checks
    .filter(c => c.answer === 'NOT SHOWN')
    .map(c =>
      line
        ? `The finding: ${withoutStop(c.layers?.l4, 'NONE')}.`
        : `What the rows need beyond their own words: ${withoutStop(c.needs, 'NOTHING')}. The part no row leads to: ${withoutStop(c.part, 'NONE')}.`,
    );
  const first = line ? 'The words quoted do not show that the line does not affirm the row.' : 'The words quoted do not show it.';
  return `LINK ${params.linkId}: your OVERRIDE gives the ground ${params.ground} for the fact ${params.facts.map(f => `"${f}"`).join(' and ')}. ${first} ${[...new Set(reasons)].join(' ')} Give your answer again, AGREE or OVERRIDE, by the same rule. ${closingSentences(params.role)}`;
}

export function formatOverrideFormDefectSendBackLine(params: { linkId: string; reasons: string[]; role: OverrideRole }): string {
  return `LINK ${params.linkId}: your OVERRIDE is not complete. ${params.reasons.join(' ')} Give your answer again, AGREE or OVERRIDE, by this rule: ${overrideRuleNow(OVERRIDE_V2_DRAFT2_RULE).replace(' Your vote stays your own.', '')} ${closingSentences(params.role)}`;
}

// ---------------------------------------------------------------------------
// Section 3: what a checker is served
// ---------------------------------------------------------------------------

export interface OverrideCase {
  topic: string;
  side: 'DEFENDER' | 'CHALLENGER';
  sideAnswer: string;
  otherSideAnswer: string;
  enteredLine: string;
  /** The verse each entered line affirms. */
  affirmed: string[];
  facts: string[];
  ground: OverrideGroundType;
  shown: OverrideShownEntry[];
  /** Every verse served whole: those affirmed, then those of `shown`. */
  verses: string[];
}

type Row = Record<string, unknown>;
export interface OverrideRows {
  kjv: Row[];
  original_words: Row[];
  lexicon_words: Row[];
}

const READ_WITH_IT = 10;
type Ref = { book: string; chapter: number; verse: number };
export const refOf = (r: Ref | Row): string => canonRefStr({ book: String(r.book), chapter: Number(r.chapter), verse: Number(r.verse) });
export const refsIn = (s: string): Ref[] => extractAllCanonicalKjvRefs(s).map(r => ({ book: e4lCanonDbBook(r.book) || r.book, chapter: r.chapter, verse: r.verse }));
const strongs = (raw: unknown): string => String(raw || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
const joined = (...parts: unknown[]): string => parts.map(p => String(p || '').trim()).filter(Boolean).join(' ');

/** Up to ten verses before and ten after each verse served, in its chapter. */
export function aroundOf(verses: string[]): Ref[] {
  const served = new Set(verses);
  const out = new Map<string, Ref>();
  for (const r of verses.flatMap(refsIn)) {
    for (let v = Math.max(1, r.verse - READ_WITH_IT); v <= r.verse + READ_WITH_IT; v++) {
      const ref = { ...r, verse: v };
      if (!served.has(refOf(ref))) out.set(refOf(ref), ref);
    }
  }
  return [...out.values()].sort((a, b) => a.book.localeCompare(b.book) || a.chapter - b.chapter || a.verse - b.verse);
}

/** The words of each verse; `named`: numbers that are served without a verse, with their entry. */
export function wordSheetOf(verses: string[], rows: OverrideRows, named: string[] = []): string {
  const lexicon = new Map<string, Row>();
  for (const l of rows.lexicon_words) if (strongs(l.strongs_number) && !lexicon.has(strongs(l.strongs_number))) lexicon.set(strongs(l.strongs_number), l);
  const seen = new Set<string>();
  const glosses: string[] = [];
  const forms: string[] = [];
  for (const ref of verses) {
    const words = rows.original_words.filter(w => refOf(w) === ref).sort((a, b) => Number(a.word_position) - Number(b.word_position));
    for (const w of words) {
      const sn = strongs(w.strongs_number);
      const lex = lexicon.get(sn);
      const word = joined(w.original_script || lex?.original_script, w.transliteration || lex?.transliteration);
      if (sn && !seen.has(sn)) {
        seen.add(sn);
        const head = joined(lex?.original_script, lex?.transliteration || w.transliteration);
        glosses.push(`${sn}${head ? ` ${head}` : ''}: ${String(lex?.anchor_gloss || '').replace(/\s+/g, ' ').trim() || '[none in lexicon_words]'}`);
      }
      const form = sn ? formatWordFormLine(ref, sn, (w.morph as string) ?? null) : null;
      const tail = word ? ` [${word}]` : '';
      if (form) forms.push(`${form}${tail}`);
      else if (word || w.morph) forms.push(`${ref}${sn ? ` ${sn}` : ''}: ${String(w.morph || 'form not recorded').trim()}${tail}`);
    }
  }
  for (const sn of named.map(strongs)) {
    const lex = lexicon.get(sn);
    if (!lex || seen.has(sn)) continue;
    seen.add(sn);
    const head = joined(lex.original_script, lex.transliteration);
    glosses.push(`${sn}${head ? ` ${head}` : ''}: ${String(lex.anchor_gloss || '').replace(/\s+/g, ' ').trim() || '[none in lexicon_words]'}`);
  }
  return [...glosses, ...(forms.length > 0 ? ['', 'WORD FORMS:', ...forms] : [])].join('\n');
}

/** The question on one override, as it stood in the test. It names no seat. `held`: whether a word and another row are served. */
export function buildOverrideCheckUserPrompt(c: OverrideCase, rows: OverrideRows): { text: string; held: { l2: boolean; l3: boolean } } {
  const kjv = new Map(rows.kjv.map(r => [refOf(r), String(r.text || '').trim()]));
  const whole = (ref: string): string => `${ref}: "${kjv.get(ref) || ''}"`;
  const around = aroundOf(c.verses).map(refOf).filter(r => kjv.get(r));
  const sheet = wordSheetOf(c.verses, rows);
  const text = [
    `TOPIC: ${c.topic}`,
    `SIDE: ${c.side}`,
    `SIDE'S OWN ANSWER TO THE TOPIC: ${c.sideAnswer}`,
    `OTHER SIDE'S ANSWER TO THE TOPIC: ${c.otherSideAnswer}`,
    '',
    'ENTERED LINE (WHOLE):',
    c.enteredLine,
    '',
    'VERSE AFFIRMED (WHOLE):',
    ...c.affirmed.map(whole),
    '',
    `FACT: ${c.facts.join(', and ')}`,
    `GROUND: ${c.ground}`,
    '',
    'SHOWN:',
    ...c.shown.map((s, i) => `${i + 1}. row: ${s.row}\n   words: "${stripOuterQuotesAndTrim(s.words)}"\n   link: ${s.link}`),
    '',
    'EACH VERSE IN SHOWN (WHOLE):',
    ...c.verses.map(whole),
    '',
    'READ WITH IT, NOT LAID BY THE SIDE:',
    ...(around.length > 0 ? around.map(whole) : ['(none in the same chapter)']),
    '',
    'WORD SHEET (ORIGINAL WORD, FORM, AND LEXICON GLOSS):',
    sheet || '(none)',
  ].join('\n');
  return { text, held: { l2: sheet !== '', l3: c.ground === 'ROWS' || around.length > 0 } };
}

/** The verses an override is checked on: those its entered lines affirm, then those its `shown` names. */
export function versesOfOverride(affirmed: string[], ground: OverrideGroundType, shown: OverrideShownEntry[]): { affirmed: string[]; verses: string[] } {
  const own = [...new Set(affirmed.flatMap(refsIn).map(refOf))];
  const laid = ground === 'LINE' ? [] : shown.flatMap(s => refsIn(s.row)).map(refOf);
  return { affirmed: own, verses: [...new Set([...own, ...laid])] };
}

/** Reads the verses and words of a check; once more where a read fails. It throws with the reason where both do. */
export async function readOverrideRows(verses: string[], db: OrchestratorTransports['db'], named: string[] = []): Promise<OverrideRows> {
  const read = async (): Promise<OverrideRows> => {
    const refs = verses.flatMap(refsIn);
    const [kjv, words] = await Promise.all([db.readVersesByRefs!([...refs, ...aroundOf(verses)]), db.readOriginalWords!(refs)]);
    const got = new Set((kjv || []).filter(r => r.text).map(r => refOf(r as unknown as Row)));
    const missing = verses.filter(v => !got.has(v));
    if (missing.length > 0) throw new Error(`no text was read for ${missing.join(', ')}`);
    const codes = [...new Set([...(words || []).map(w => String(w.strongs_number || '').trim().toUpperCase()), ...named].filter(Boolean))];
    const lexicon = codes.length > 0 ? await db.readLexiconWords!(codes) : [];
    return { kjv: kjv as unknown as Row[], original_words: words || [], lexicon_words: lexicon || [] };
  };
  return read().catch(read);
}

// ---------------------------------------------------------------------------
// Section 3: the reply
// ---------------------------------------------------------------------------

const MARKED = /^(?:NOT\s+LAID|NONE|N\/A|NULL|NOT\s+(?:APPLICABLE|GIVEN|PROVIDED|SUPPLIED|CITED|NEEDED|REQUIRED)|NO\s+(?:WORD|ORIGINAL|LEXICON|L2))\b/i;
export const askAgain = (missing: string[]): string => `MISSING FROM YOUR ANSWER: ${missing.join('; ')}. Answer again, whole, in the same form.`;

type Vote = 'SHOWN' | 'NOT SHOWN';
const voteIn = (o: Row | null): Vote | null => {
  const v = String(o?.answer || '').trim().toUpperCase();
  return v === 'SHOWN' || v === 'NOT SHOWN' ? v : null;
};

/** A reply that gives a vote and lacks a part of its form is asked for that part alone (Wall 19365 C, 19369 B 2). */
export const askForParts = (vote: Vote, given: Row, missing: string[]): string =>
  [
    `MISSING FROM YOUR ANSWER: ${missing.join('; ')}.`,
    `YOUR VOTE, AS GIVEN: ${vote}.`,
    'THE PARTS YOU GAVE:',
    JSON.stringify(given),
    'Return strict JSON and nothing else, with only what is missing, under the same keys. Your vote and the parts you gave stand. If you change your vote, answer again, whole, in the same form.',
  ].join('\n');

/** The parts given first, with those of the second reply laid over them; a blank lays nothing over. A changed vote stands alone. */
export function withParts(given: Row, raw: string): string {
  const o = objectIn(raw);
  const vote = voteIn(o);
  if (!o || (vote && vote !== voteIn(given))) return raw;
  const isRow = (v: unknown): v is Row => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const lay = (a: Row, b: Row): Row => {
    const out: Row = { ...a };
    for (const [k, v] of Object.entries(b)) {
      if (isRow(v)) out[k] = lay(isRow(a[k]) ? (a[k] as Row) : {}, v);
      else if (String(v ?? '').trim()) out[k] = v;
    }
    return out;
  };
  return JSON.stringify(lay(given, o));
}

export function objectIn(raw: string): Row | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const t = (fenced ? fenced[1] : raw).trim();
  for (const s of [t, t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)]) {
    try {
      const o = JSON.parse(s);
      if (o && typeof o === 'object' && !Array.isArray(o)) return o as Row;
    } catch {
      // the next form is tried
    }
  }
  return null;
}

/** Reads a checker's reply. `sendBack` holds the words that ask for it again; code never says which answer is right. */
export function readOverrideCheckReply(
  raw: string,
  ground: OverrideGroundType,
  shown: OverrideShownEntry[],
  held: { l2: boolean; l3: boolean },
): { sendBack: string; lacks?: string[] } | { sendBack: null; record: Omit<OverrideGroundCheckRecord, 'checker_seat' | 'checker_model'> } {
  if (!raw.trim()) return { sendBack: askAgain(['a valid JSON answer']) };
  const o = objectIn(raw);
  if (!o) return { sendBack: askAgain(['valid JSON']) };
  const said = (k: string): string => String(o[k] || '').trim();
  const answer = said('answer').toUpperCase();
  const missing: string[] = [];
  if (answer !== 'SHOWN' && answer !== 'NOT SHOWN') missing.push('answer (SHOWN or NOT SHOWN)');
  if (ground === 'ROWS') {
    if (!/\b(?:STILL\s+LEADS|NO\s+LONGER\s+LEADS)\b/i.test(said('other'))) missing.push('other (STILL LEADS or NO LONGER LEADS)');
    if (!/\b(ONE PERSON|TWO PERSONS|NO NAME JOINED)\b/i.test(said('names'))) {
      missing.push('names (each joined name with the kin named at each place, then ONE PERSON or TWO PERSONS, or NO NAME JOINED)');
    }
  }
  const layers = o.layers && typeof o.layers === 'object' && !Array.isArray(o.layers) ? (o.layers as Row) : null;
  const links = coerceLinksToObject(layers?.links) || {};
  const layer = (k: string): string => String(layers?.[k] || '').trim();
  if (!layers) missing.push('layers (l1, l2, l3, links, l4)');
  else {
    const ask = {
      l1: 'layers.l1',
      l2: 'layers.l2 (the word of the verse your answer turns on, with its gloss)',
      l3:
        ground === 'ROWS'
          ? 'layers.l3 (the other rows laid, whole)'
          : 'layers.l3 (another row, or a verse under READ WITH IT that bears on your answer, whole)',
    };
    const lacks: string[] = [];
    const noLink: string[] = [];
    let shownLower = 0;
    for (const k of ['l1', 'l2', 'l3'] as const) {
      const v = layer(k);
      // A mark stands only where the request holds no such word or row.
      if (v && MARKED.test(v) && k !== 'l1' && !held[k]) continue;
      if (!v || MARKED.test(v)) lacks.push(ask[k]);
      else if (!isSubstantiveLinkValue(String(links[k] || '').trim())) noLink.push(`layers.links.${k}`);
      else shownLower++;
    }
    // "at least two of the lower layers, shown, with the link from each": links from two are enough (Wall 19744 A 2).
    if (shownLower < 2) lacks.push(...noLink);
    if (!layer('l4')) lacks.push('layers.l4');
    if (lacks.length === 0 && shownLower < 2) lacks.push('at least two lower layers with links');
    missing.push(...lacks);
  }
  if (missing.length > 0) return { sendBack: askAgain(missing), lacks: missing };

  const other = /NO\s+LONGER\s+LEADS/i.test(said('other')) ? 'NO LONGER LEADS' : 'STILL LEADS';
  if (ground === 'ROWS') {
    const flat = (v: string) => v.replace(/\s+/g, ' ').toLowerCase();
    const asWords = (v: string) => flat(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // One verse has more than one spelling, "Psalm" and "Psalms" (Wall 19744 A 3).
    const inL1 = new Set(refsIn(layer('l1')).map(refOf));
    if (!shown.some(s => new RegExp(`(?:^|[^0-9a-z])${asWords(s.row)}(?![0-9])`).test(flat(layer('l1'))) || refsIn(s.row).some(r => inL1.has(refOf(r))))) {
      const lacks = ['layers.l1 (under ROWS, one of the rows laid for the ground)'];
      return { sendBack: askAgain(lacks), lacks };
    }
    const none = /^NONE\b/i.test(said('part')) || said('part') === '';
    const partsWithItself =
      (answer === 'NOT SHOWN' && /^NOTHING\b/i.test(said('needs')) && other === 'STILL LEADS' && none) ||
      (answer === 'SHOWN' && (other === 'NO LONGER LEADS' || !none));
    if (partsWithItself) {
      return {
        sendBack:
          `YOUR ANSWER DOES NOT AGREE WITH ITSELF: \`answer\` ${said('answer')}, \`needs\` ${said('needs')}, \`other\` ${other}, \`part\` ${said('part')}. ` +
          'Read the rows again and answer again, whole, in the same form.',
      };
    }
  }
  return {
    sendBack: null,
    record: {
      answer: answer as 'SHOWN' | 'NOT SHOWN',
      needs: said('needs'),
      part: said('part'),
      ...(ground === 'ROWS' ? { other: said('other'), names: said('names') } : {}),
      layers: { l1: layer('l1'), l2: layer('l2'), l3: layer('l3'), links: links as FourLayers['links'], l4: layer('l4') },
    },
  };
}

// ---------------------------------------------------------------------------
// Section 3: the two checkers
// ---------------------------------------------------------------------------

type Turn = { role: 'system' | 'user' | 'assistant'; content: string };
/** The signed posture of each checker, one signing for a step. */
export type OverridePostureTurnCache = Map<string, Promise<Turn[]>>;

export interface OverrideCheckCalls {
  runToken: string;
  /** It ends in _OVERRIDE_CHECK: such a stage goes out as it was tested. */
  stage: string;
  llm: LlmTransport;
  posturePrompt: string;
  isPostureAccepted: (raw: string) => boolean;
  postures: OverridePostureTurnCache;
  stepDeadlineMs?: number;
  onCall?: (stage: string, seat: string, model: string, elapsedMs: number, res: LlmCallResponse | null, error?: string) => void;
}

/** One who is asked: his seat, his model, and the room and the time his model needs. */
export interface Asked {
  seat: string;
  fam: LlmCallRequest['fam'];
  model: string;
  max_tokens: number;
  posture_max_tokens: number;
  timeout_ms: number;
  temperature?: number;
  stream?: boolean;
}
export const terraAs = (seat: string): Asked => ({
  seat, fam: CHECKER.fam, model: CHECKER.model, max_tokens: 4096, posture_max_tokens: 2048, timeout_ms: 180_000,
});

/** One request. A call that fails is an empty reply. */
export async function ask(c: OverrideCheckCalls, who: Asked, stage: string, messages: Turn[], json: boolean): Promise<{ text: string; error?: string; cut?: boolean }> {
  const at = Date.now();
  const { seat, fam, model } = who;
  const stream = who.stream ? { stream: true, stream_options: { include_usage: true } } : {};
  const req: LlmCallRequest = {
    fam,
    model,
    stage,
    seat,
    max_tokens: json ? who.max_tokens : who.posture_max_tokens,
    timeout_ms: who.timeout_ms,
    ...(who.temperature !== undefined ? { temperature: who.temperature } : {}),
    ...(c.stepDeadlineMs ? { stepDeadlineMs: c.stepDeadlineMs } : {}),
    cache_key: `${c.runToken}:override_check:${seat}`,
    conv_id: `${c.runToken}:override_check:${seat}`,
    messages,
    ...(json || who.stream ? { extra_body: { ...(json ? { response_format: { type: 'json_object' } } : {}), ...stream } } : {}),
  };
  try {
    const res = await c.llm.call(req);
    c.onCall?.(stage, seat, model, Date.now() - at, res);
    const cut = /length|max_tokens/i.test(`${res.finish_reason || ''} ${res.normalized_finish_reason || ''}`);
    return { text: String(res.text || ''), ...(cut ? { cut } : {}) };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    c.onCall?.(stage, seat, model, Date.now() - at, null, error);
    return { text: '', error };
  }
}

export function signedPosture(c: OverrideCheckCalls, who: Asked): Promise<Turn[]> {
  // Two models may take one place, the second where the first gives no answer: each signs for itself.
  const key = `${who.seat}|${who.model}`;
  const before = c.postures.get(key);
  if (before) return before;
  const signing = (async (): Promise<Turn[]> => {
    const turn: Turn = { role: 'user', content: c.posturePrompt };
    for (const tag of ['POSTURE', 'POSTURE_RETRY']) {
      const { text } = await ask(c, who, `${c.stage}_${tag}`, [turn], false);
      if (c.isPostureAccepted(text)) return [turn, { role: 'assistant', content: text }];
    }
    return [];
  })();
  c.postures.set(key, signing);
  return signing;
}

/** A question as it is put: the rule, the case, and how the reply is read. */
export interface OverrideQuestion {
  system: string;
  text: string;
  read: (raw: string) => ReturnType<typeof readOverrideCheckReply>;
}

/** The question on a ground for a named fact, as it passed its paid test. */
export function factQuestion(o: OverrideCase, rows: OverrideRows): OverrideQuestion {
  const { text, held } = buildOverrideCheckUserPrompt(o, rows);
  return { system: OVERRIDE_CHECK_SYSTEM_PROMPT, text, read: raw => readOverrideCheckReply(raw, o.ground, o.shown, held) };
}

/** One checker, asked once and once more where its reply is missing, unfinished or parts with itself. A vote counts only with its form whole. */
export async function askChecker(c: OverrideCheckCalls, who: Asked, q: OverrideQuestion): Promise<OverrideGroundCheckRecord> {
  const { text } = q;
  const record = { checker_seat: who.seat, checker_model: who.model };
  const posture = await signedPosture(c, who);
  const question: Turn = { role: 'user', content: text };
  const head: Turn[] = [
    { role: 'system', content: posture.length > 0 ? q.system : `${c.posturePrompt}\n\n${q.system}` },
    ...posture,
  ];
  let messages = [...head, question];
  let why = '';
  const lost: NonNullable<OverrideGroundCheckRecord['replies_not_taken']> = [];
  const kept = () => (lost.length > 0 ? { replies_not_taken: lost } : {});
  let given: Row | null = null;
  for (const tag of ['ASK', 'ASK_AGAIN']) {
    const reply = await ask(c, who, `${c.stage}_${tag}`, messages, true);
    const whole = given ? withParts(given, reply.text) : reply.text;
    const read = q.read(whole);
    if (read.sendBack === null) return { ...record, ...read.record, ...kept() };
    why = reply.error || (reply.text.trim() ? read.sendBack : 'the reply was empty');
    const said = objectIn(whole);
    const vote = voteIn(said);
    lost.push({ ...record, why, text: reply.text, ...(vote ? { vote } : {}), ...(read.lacks ? { lacks: read.lacks } : {}) });
    given = vote && read.lacks ? said : null;
    messages = reply.text.trim()
      ? [...head, question, { role: 'assistant', content: reply.text }, { role: 'user', content: given ? askForParts(vote!, given, read.lacks!) : read.sendBack }]
      : [...head, { role: 'user', content: `${text}\n\n${read.sendBack}` }];
  }
  return { ...record, answer: 'NOT CHECKED', reason: why, ...kept() };
}

/** SHOWN by both: the override stands. One refusal: it goes back. Else it was not checked, and the concede stands. */
export function statusOfOverrideChecks(checks: OverrideGroundCheckRecord[]): OverrideGroundStatus {
  if (checks.some(c => c.answer === 'NOT SHOWN')) return OVERRIDE_GROUND_NOT_SHOWN_LABEL;
  return checks.length === OVERRIDE_CHECKERS.length && checks.every(c => c.answer === 'SHOWN')
    ? OVERRIDE_GROUND_SHOWN_LABEL
    : OVERRIDE_GROUND_NOT_CHECKED_LABEL;
}

export async function checkOverrideGround(
  c: OverrideCheckCalls,
  o: OverrideCase,
  db: OrchestratorTransports['db'],
): Promise<{ status: OverrideGroundStatus; checks: OverrideGroundCheckRecord[] }> {
  let checks: OverrideGroundCheckRecord[];
  try {
    const rows = await readOverrideRows(o.verses, db);
    checks = await Promise.all(OVERRIDE_CHECKERS.map(seat => askChecker(c, terraAs(seat), factQuestion(o, rows))));
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    checks = OVERRIDE_CHECKERS.map(seat => ({ checker_seat: seat, checker_model: CHECKER.model, answer: 'NOT CHECKED', reason }));
  }
  return { status: statusOfOverrideChecks(checks), checks };
}
