/**
 * The two questions of Commitment 7 as a form (Walls 19817 A and B, 19818 A, 19820 C, 19832 A): at every collision the
 * judge answers them before the grade, and a kept pressed link shows what it still rests on. It belongs to the judges'
 * new signed words and stands under their switch. The checks read what the judge wrote and change no grade; what is
 * missing goes back once, and after the return the grade is entered as given.
 */
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import { linkBlocks } from './recon_shown.ts';
import { judgesNewSignedWordsEnabled } from './signed_words.ts';
import { findVerseTextForRef } from './verdict_ledger.ts';
import { WITHDRAWN_ANSWER_MARKS } from './withdrawn_answer.ts';
import type { CanonicalChecklist, LedgerCollisionEntry, LedgerDefect, LedgerLinkEntry } from './verdict_ledger.ts';

/** Text 1 of Wall 19817 with the three changes of Wall 19820 C. */
export const TWO_QUESTIONS_RULE = [
  "THE TWO QUESTIONS, ANSWERED BEFORE THE GRADE: every collision, whatever its grade, carries `two_questions`, before its `layers`. It holds one entry; where the verse's own layers support two meanings alike, it holds two, one under each. Each entry gives, in this order:",
  "`meaning`: the meaning you rule for the pressed verse, with the verse's words that carry it. Where this meaning holds a limit, a qualifier or a further event that the verse's words and their laid grammar do not state, show what carries it, as under `rests_on`. What cannot be shown is no part of the meaning. A limit, a qualifier or a further event that the answer adds to this meaning stands under `added`.",
  "`speaks_of_it`: YES or NO. Does the verse speak of the one the link speaks about, and of the act or the state that the link affirms or denies of that one? Where the verse's layers show that it speaks of another one, the answer is YES only where Commitment 7 lets a verse about another one meet the link. After NO the next three fields read NOT ASKED: the verse cannot break the link.",
  "`added`: NONE, where the link and that meaning are weighed as they stand, with nothing added; also where the answer brings a thing in that the link does not need. Otherwise the limit, the qualifier or the further event by which the two are held to agree, in the answer's own words where the answer brings it in. Whatever your `l4` or your `reason` uses to make the two agree is named here.",
  "`rests_on`: with NONE, the link's words and the verse's words that you weigh, each quoted. With an added thing, what carries it: either the words of the pressed verse, or its laid grammar, or the words of another laid row, that state it, quoted; or, where a side laid it as an inference, at least two of the lower layers, shown, with the link from each to the inference, and those layers support it. That a verse does not rule the added thing out is no link to it. Where neither can be shown: NOT CARRIED.",
  "`both_true`: YES or NO. Can the link and that meaning both be true? An added thing that is NOT CARRIED does not count. Before you write NO, weigh each step of the answer laid there and meet it; a break must meet each laid step.",
  'The grade follows from these answers by Commitment 7.',
].join('\n');
/** Text 2. */
export const STILL_RESTS_ON_RULE =
  'WHAT A PRESSED LINK STILL RESTS ON: every link that has a collision and that you grade "STANDS" or "NARROWED_SPARED" carries `still_rests_on`, after its `layers`: each lower layer the link still has in the record after your rulings on the verses pressed against it, by its verse or its word, with the link from it to the link\'s [L4] or claim. At least two are shown; with fewer than two the link is "UNFOOTED_L4". Where the link has several blocks, give the layers that still stand in any of them. A layer reads LOST only where no block still carries it, and NOT LAID where the side never laid it. Where the link is kept by a step that no two lower layers shown lead to, it is not kept by the layers. That the press does not establish the contrary is no layer.';
/** Text 3, with both shapes of `stated` (Wall 19832 A 1). */
export const RESTS_ON_FORMS =
  '`rests_on` is one of: {"link":"...","verse":"..."} with NONE; {"stated":"Book Ch:V \\"exact words\\""} or {"stated":"Book Ch:V [L2] \\"exact words\\""}; {"l1":"...","l2":"...","l3":"..."} with NOT LAID for a layer that is not used; "NOT CARRIED"; "NOT ASKED".';
/** Each value stands as a choice, since one form serves every grade. */
export const TWO_QUESTIONS_FORM =
  '"two_questions":[{"meaning":"...","speaks_of_it":"YES|NO","added":"...","rests_on":{...},"both_true":"YES|NO|NOT ASKED"}]';
export const STILL_RESTS_ON_FORM = '"still_rests_on":{"l1":"...","l2":"...","l3":"..."}';
export const KEPT_OPEN_BECAUSE_FORM = '"kept_open_because":"..."';

/** An answer graded MEETS beside its press left open (Walls 19878 D, 19883 B): three ways out, and code changes no grade. */
export const MEETS_BESIDE_OPEN_RULE =
  'AN ANSWER THAT MEETS BESIDE AN OPEN PRESS: where you grade the answer at a verse "MEETS" and the press at that verse "UNDERDETERMINED", name what the answer leaves unmet, and the answer is "MISSES" on its layers; or grade the press "STANDS"; or keep both and say why in `kept_open_because` on that collision.';
/** Text 4. */
const FAULT_A = '`two_questions` is missing, or a field of it is empty. Give it whole.';
const FAULT_B = '`rests_on` does not show what `added` asks. Quote the words, or show two lower layers with their links, or write NOT CARRIED.';
const FAULT_C = 'the answers under `two_questions` and the grade do not agree by Commitment 7.';
const FAULT_D = 'the link is kept, and `still_rests_on` shows fewer than two lower layers.';
const FAULT_E = 'you graded the answer at this verse "MEETS" and left the press "UNDERDETERMINED". Name what the answer leaves unmet, and the answer is "MISSES" on its layers; or grade the press "STANDS"; or keep both and say why in `kept_open_because` on this collision.';
export const QUESTIONS_CLOSING =
  'Read the verse and its layers again. If what you show no longer bears out the grade, give the grade that it does bear out, with its layers and its statement, or its `reason` where that is asked. Your other grades stay as given, except the grade of a link that rests on a grade you change here.';

const on = judgesNewSignedWordsEnabled;
const owedNote = (owed: string): string => (owed ? ` (${owed})` : '');
export const twoQuestionsRuleLines = (start = '', owed = ''): string[] => (on() ? [`${start}${TWO_QUESTIONS_RULE}${owedNote(owed)}`, RESTS_ON_FORMS] : []);
export const meetsBesideOpenRuleLines = (start = ''): string[] => (on() ? [`${start}${MEETS_BESIDE_OPEN_RULE}`] : []);
export const stillRestsOnRuleLines = (start = '', owed = ''): string[] => (on() ? [`${start}${STILL_RESTS_ON_RULE}${owedNote(owed)}`] : []);
/** The fields in a form that serves every kind of item. */
export const twoQuestionsField = (): string => (on() ? `${TWO_QUESTIONS_FORM},` : '');
export const stillRestsOnField = (): string => (on() ? `,${STILL_RESTS_ON_FORM}` : '');
/** In a sheet's form: after `link_words` of each collision, `kept_open_because` on the UNDERDETERMINED example, and after the layers of a link that stands. */
export const withTwoQuestionsInForms = (form: string): string =>
  on()
    ? form
        .replace(/"link_words":"[^"]*",/g, at => `${at}${TWO_QUESTIONS_FORM},`)
        .replace(/"grade":"UNDERDETERMINED"/g, at => `${at},${KEPT_OPEN_BECAUSE_FORM}`)
        .replace(/("side":"DEFENDER"(?:,"layers":\{"l1":[^[\]]*?"l4":"[^"]*"\})?)(,(?:"statement":"[^"]*",)?"status":"STANDS")/, (_, a: string, b: string) => `${a},${STILL_RESTS_ON_FORM}${b}`)
        .replace(/("kind":"link",(?:"grade":"[^"]*",)?"layers":\{"l1":[^[\]]*?"l4":"[^"]*"\})/, at => `${at},${STILL_RESTS_ON_FORM}`)
    : form;

export type RestsOn = 'NOT CARRIED' | 'NOT ASKED' | { link?: string; verse?: string; stated?: string; l1?: string; l2?: string; l3?: string };
export interface TwoQuestionsEntry {
  meaning?: string;
  speaks_of_it?: 'YES' | 'NO';
  added?: string;
  rests_on?: RestsOn;
  both_true?: 'YES' | 'NO' | 'NOT ASKED';
}
export interface StillRestsOn { l1?: string; l2?: string; l3?: string }

const bare = (v: unknown): string => (typeof v === 'string' ? v.trim().replace(/^["'`\s]+|["'`\s.]+$/g, '').replace(/[\s_]+/g, ' ').toUpperCase() : '');
const EMPTY = /^(?:NULL|UNDEFINED|N\/?A|[-\u2013\u2014.\s]*)$/;
/** The text of a field; a blank, "null", "n/a" or a dash is an absence, and "none" wherever NONE is no answer. */
const text = (v: unknown, noneIsAnswer = false): string | undefined =>
  typeof v === 'string' && !EMPTY.test(bare(v)) && (noneIsAnswer || bare(v) !== 'NONE') ? v.trim() : undefined;
const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const NOT_LAYERS = new Set(['LOST', 'NOT LAID', 'NONE', 'NOT CARRIED', 'NOT ASKED']);
/** A layer holds text where it is not one of these words alone. */
const holds = (v: unknown): boolean => text(v) !== undefined && !NOT_LAYERS.has(bare(v));
const lowerLayers = (r: { l1?: string; l2?: string; l3?: string } | null | undefined): number => [r?.l1, r?.l2, r?.l3].filter(holds).length;
const yesNo = (v: unknown): 'YES' | 'NO' | undefined => (v === true ? 'YES' : v === false ? 'NO' : (bare(v).match(/^(YES|NO)\b/)?.[1] as 'YES' | 'NO' | undefined));

function restsOnOf(raw: unknown): RestsOn | undefined {
  const v = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;
  if (typeof v === 'string') {
    const said = bare(v);
    if (said === 'NOT CARRIED' || said === 'NOT ASKED') return said;
    return text(v) ? { stated: v.trim() } : undefined;
  }
  if (!isRecord(v)) return undefined;
  const given = Object.fromEntries((['link', 'verse', 'stated', 'l1', 'l2', 'l3'] as const).flatMap(k => (text(v[k]) ? [[k, text(v[k])]] : []))) as Exclude<RestsOn, string>;
  const values = Object.values(given).map(bare);
  // The word alone, put inside the object, is the word.
  for (const word of ['NOT CARRIED', 'NOT ASKED'] as const) if (values.length > 0 && values.every(x => x === word)) return word;
  return values.length > 0 ? given : undefined;
}
/** The field as a reply or a stored sheet gives it. */
export function twoQuestionsOf(raw: unknown): { two_questions?: TwoQuestionsEntry[] } {
  if (!on()) return {};
  const list = (Array.isArray(raw) ? raw : [raw]).filter(isRecord);
  if (list.length === 0) return {};
  return {
    two_questions: list.map(x => {
      const speaks = yesNo(x.speaks_of_it);
      const both = bare(x.both_true) === 'NOT ASKED' ? 'NOT ASKED' : yesNo(x.both_true);
      const meaning = text(x.meaning);
      const added = text(x.added, true);
      const rests = restsOnOf(x.rests_on);
      return { ...(meaning ? { meaning } : {}), ...(speaks ? { speaks_of_it: speaks } : {}), ...(added ? { added } : {}), ...(rests ? { rests_on: rests } : {}), ...(both ? { both_true: both } : {}) };
    }),
  };
}
export function keptOpenOf(raw: unknown): { kept_open_because?: string } {
  const why = on() ? text(raw) : undefined;
  return why && words(why).includes(' ') ? { kept_open_because: why } : {};
}
export function stillRestsOnOf(raw: unknown): { still_rests_on?: StillRestsOn } {
  if (!on() || !isRecord(raw)) return {};
  const given = Object.fromEntries((['l1', 'l2', 'l3'] as const).flatMap(k => (text(raw[k]) ? [[k, text(raw[k])]] : [])));
  return Object.keys(given).length > 0 ? { still_rests_on: given } : {};
}

const id = (x: unknown): string => String(x ?? '').trim().toUpperCase();
const words = (s: string): string => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9'\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]+/g, ' ').trim();
type Rounds = Record<string, string | null | undefined>;
type Kjv = Map<string, string> | Record<string, string> | undefined;

/** The answers that stand beside a grade: those given with it, or those of the sheet while the grade is the same. */
export function answersBesideGrade<T>(was: { grade?: string; answers?: T } | null | undefined, grade: string | null | undefined, given: T | undefined): T | undefined {
  return given ?? (id(was?.grade) === id(grade) || id(was?.grade) === 'UNREADABLE' ? was?.answers : undefined);
}
export function setTwoQuestions(c: { grade: string; two_questions?: TwoQuestionsEntry[]; kept_open_because?: string }, grade: string, given: TwoQuestionsEntry[] | undefined): void {
  const said = answersBesideGrade({ grade: c.grade, answers: c.two_questions }, grade, given);
  if (said) c.two_questions = said;
  else delete c.two_questions;
  if (id(grade) !== 'UNDERDETERMINED') delete c.kept_open_because;
}
export function setStillRestsOn(l: { status: string; still_rests_on?: StillRestsOn }, grade: string, given: StillRestsOn | undefined): void {
  const said = answersBesideGrade({ grade: l.status, answers: l.still_rests_on }, grade, given);
  if (said) l.still_rests_on = said;
  else delete l.still_rests_on;
}

/** The link's text in every round: its claim, its blocks of the link round, and each part of its side's rounds that its name heads. */
function textsOfLink(rounds: Rounds, checklist: CanonicalChecklist, link: string): string[] {
  const claim = [...checklist.defender_links, ...checklist.challenger_links].find(l => id(l.id) === link)?.claim || '';
  const num = link.slice(1);
  const named = new RegExp(`\\b${link}\\b|\\blink\\s+${/^\d+$/.test(num) ? num : link}\\b`, 'i');
  const parts = [1, 2, 3, 4].flatMap(n => {
    const lines = String(rounds[`${link.startsWith('D') ? 'CR' : 'DR'}${n}`] || '').split('\n');
    const out: string[] = [];
    let level = 0;
    for (const line of lines) {
      const head = line.match(/^\s*(#{1,6})\s/)?.[1].length || (/^\s*\*{2}[^*]+\*{2}\s*$/.test(line) ? 7 : 0);
      if (head && named.test(line) && (level === 0 || head <= level)) level = head;
      else if (head && level && head <= level) level = 0;
      if (level || named.test(line)) out.push(line);
    }
    return out.length > 0 ? [out.join('\n')] : [];
  });
  return [claim, ...linkBlocks(rounds, checklist, link).map(b => b.text), ...parts].map(words).filter(Boolean);
}
/** What a value quotes: the words inside its quotation marks, or the whole of it where it has none. */
function piecesOf(said: string): string[] {
  const quoted = [...said.matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)].map(m => m[1]);
  return (quoted.length > 0 ? quoted : [said]).flatMap(q => q.split(/\[?\.\.\.\]?|\u2026/)).map(words).filter(Boolean);
}
/** Two words or more, or one of four letters: a "the" alone shows nothing. */
const shows = (p: string): boolean => p.includes(' ') || p.length >= 4;
const stand = (said: string, laid: string[]): boolean => {
  const inOne = (p: string): boolean => laid.some(t => ` ${t} `.includes(` ${p} `));
  // A text can hold quotation marks of its own, so the whole of it is looked for first.
  if (shows(words(said)) && inOne(words(said))) return true;
  const pieces = piecesOf(said);
  return pieces.some(shows) && pieces.every(inOne);
};
const refsOf = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => `${r.book} ${r.chapter}:${r.verse}`);
/** Whether the words stand in one of the verses. Null: the text of a verse is not at hand, so nothing can be said. */
function standsInVerses(said: string, verses: string[], rounds: Rounds, kjv: Kjv): boolean | null {
  const texts = verses.map(v => ({ whole: kjv ? findVerseTextForRef(v, {}, kjv) : null, laid: findVerseTextForRef(v, rounds) }));
  if (stand(said, texts.flatMap(t => [t.whole, t.laid]).filter((t): t is string => Boolean(t)).map(words))) return true;
  return texts.every(t => t.whole) ? false : null;
}
/** The laid [L2] rows of the parts of the rounds whose [L1] or heading names one of the verses (never [L3]/[L4]). */
function laidGrammar(verses: string[], rounds: Rounds): string[] {
  const keys = new Set(verses.map(id));
  return Object.values(rounds).flatMap(t =>
    String(t || '')
      .split(/\n(?=\s*(?:#{1,6}\s|\*{2}[^*\n]+\*{2}|(?:ANSWER|LINK|PRESSED WITH)\b|\[L1\]))/)
      .flatMap(part => {
        const out: string[] = [];
        const l2Re = /(?:\[L2\]|\bL2(?=[\s:]))([\s\S]*?)(?=\[L[134]\]|\bL[134](?=[\s:])|\n\s*#|$)/g;
        for (const m of part.matchAll(l2Re)) {
          const before = part.slice(0, m.index ?? 0);
          const prev = before.replace(/[\s\S]*(?:\[L[34]\]|\bL[34](?=[\s:]))[^\n]*\n?/, '');
          const afterL2 = prev.replace(/[\s\S]*(?:\[L2\]|\bL2(?=[\s:]))[^\n]*\n/, '');
          const scope = refsOf(afterL2).length > 0 ? afterL2 : prev;
          if (refsOf(`${scope}\n${m[1]}`).some(r => keys.has(id(r)))) out.push(words(m[1]));
        }
        return out;
      }),
  ).filter(Boolean);
}

const NONE_ADDED = (e: TwoQuestionsEntry): boolean => bare(e.added) === 'NONE';
function whole(list: TwoQuestionsEntry[] | undefined): list is Array<Required<TwoQuestionsEntry>> {
  return Boolean(list) && (list!.length === 1 || list!.length === 2) && list!.every(e =>
    e.speaks_of_it === 'NO'
      ? Boolean(e.meaning) && bare(e.added) === 'NOT ASKED' && e.rests_on === 'NOT ASKED' && e.both_true === 'NOT ASKED'
      : Boolean(e.meaning && e.speaks_of_it && e.added && e.rests_on && (e.both_true === 'YES' || e.both_true === 'NO')) && bare(e.added) !== 'NOT ASKED' && e.rests_on !== 'NOT ASKED');
}
function shown(e: Required<TwoQuestionsEntry>, link: string[], verses: string[], rounds: Rounds, kjv: Kjv, laid: Set<string>): boolean {
  if (e.speaks_of_it === 'NO') return true;
  const r = e.rests_on;
  if (NONE_ADDED(e)) {
    if (typeof r === 'string' || !r.link || !r.verse) return false;
    const isL2 = /\[L2\]|\bL2(?=[\s:])/.test(r.verse);
    const inVerse = isL2
      ? (stand(r.verse, laidGrammar(verses, rounds)) || standsInVerses(r.verse, verses, rounds, kjv) === true)
      : (standsInVerses(r.verse, verses, rounds, kjv) !== false || stand(r.verse, laidGrammar(verses, rounds)));
    return (link.length === 0 || stand(r.link, link)) && inVerse;
  }
  if (r === 'NOT CARRIED') return true;
  if (typeof r === 'string') return false;
  if (r.stated) {
    const named = refsOf(r.stated).filter(v => laid.has(id(v)));
    // The words are what stands after the verse and its mark; quotation marks inside the row do not hide them.
    const said = /["\u201C]/.test(r.stated) ? r.stated : '';
    const isL2 = /\[L2\]|\bL2(?=[\s:])/.test(r.stated);
    const ok = isL2
      ? (stand(said, laidGrammar(named, rounds)) || standsInVerses(said, named, rounds, kjv) === true)
      : (standsInVerses(said, named, rounds, kjv) !== false || stand(said, laidGrammar(named, rounds)));
    if (named.length > 0 && said && ok) return true;
  }
  return lowerLayers(r) >= 2;
}
/** Commitment 7 read as a table: the grades that the answers allow. */
function allowed(list: Array<Required<TwoQuestionsEntry>>): 'STANDS' | 'BREAK' | 'OPEN' | 'STANDS OR OPEN' | null {
  if (list.some(e => e.rests_on === 'NOT CARRIED' && e.both_true === 'YES')) return null;
  const can = list.map(e => e.speaks_of_it === 'NO' || e.both_true === 'YES');
  if (list.length === 1) return can[0] ? 'STANDS' : 'BREAK';
  return can.every(Boolean) ? 'STANDS OR OPEN' : can.some(Boolean) ? 'OPEN' : 'BREAK';
}
function gradeAgrees(grade: string, list: Array<Required<TwoQuestionsEntry>>): boolean {
  const g = grade === 'STANDS' ? 'STANDS' : grade === 'UNDERDETERMINED' ? 'OPEN' : /_LINK_BROKEN$/.test(grade) ? 'BREAK' : '';
  const may = allowed(list);
  return Boolean(g && may) && (may === g || (may === 'STANDS OR OPEN' && g !== 'BREAK'));
}

type Ruled = Pick<LedgerCollisionEntry, 'id' | 'verse' | 'grade' | 'def_link' | 'chal_link' | 'target_side'> & { two_questions?: TwoQuestionsEntry[] };
const KEPT = new Set(['STANDS', 'NARROWED_SPARED']);
const pressedLinkOf = (c: Pick<Ruled, 'id' | 'def_link' | 'chal_link' | 'target_side'>, checklist: CanonicalChecklist | null | undefined): string => {
  const at = checklist?.collisions?.find(x => id(x.id) === id(c.id)) ?? c;
  return id(at.target_side === 'CHALLENGER' ? at.chal_link || at.def_link : at.def_link || at.chal_link);
};

const refKeysOf = (v: string | null | undefined): string[] => {
  const r = refsOf(String(v ?? '')).map(id);
  return r.length > 0 ? r : [id(v)].filter(Boolean);
};
/** The answer checks of the pressed side at a collision's verses: a new ruling there may change them, so a return takes them too. */
export const checksAt = (c: Pick<Ruled, 'id' | 'verse' | 'def_link' | 'chal_link' | 'target_side'>, checklist: CanonicalChecklist | null | undefined): string[] => {
  const at = checklist?.collisions?.find(x => id(x.id) === id(c.id)) ?? { ...c, verses: [c.verse] };
  const side = at.target_side || (at.def_link ? 'DEFENDER' : 'CHALLENGER');
  const verses = new Set((at.verses?.length ? at.verses : [at.verse]).flatMap(refKeysOf));
  return (checklist?.pressed_verses || []).filter(p => p.side === side && refKeysOf(p.verse).some(r => verses.has(r))).map(p => id(p.id));
};
/** What the answers of one collision still lack: Text 4 (a), or (b) and (c). */
export function twoQuestionsFaults(c: Ruled, checklist: CanonicalChecklist | null | undefined, rounds: Rounds, kjv?: Kjv): string[] {
  const list = c.two_questions;
  if (!whole(list)) return [FAULT_A];
  const listed = checklist?.collisions?.find(x => id(x.id) === id(c.id));
  const link = pressedLinkOf(c, checklist);
  const verses = (listed?.verses?.length ? listed.verses : [listed?.verse || c.verse]).flatMap(refsOf);
  const laid = new Set([...Object.values(rounds).flatMap(t => refsOf(String(t || ''))), ...verses].map(id));
  const linkTexts = checklist && link ? textsOfLink(rounds, checklist, link) : [];
  return [
    ...(list.every(e => shown(e, linkTexts, verses, rounds, kjv, laid)) ? [] : [FAULT_B]),
    ...(gradeAgrees(id(c.grade), list) ? [] : [FAULT_C]),
  ];
}
/** Text 4 (d), for a kept link that has a collision. */
export function stillRestsOnFault(l: { id: string; status: string; still_rests_on?: StillRestsOn }, checklist: CanonicalChecklist | null | undefined): string | null {
  const pressed = (checklist?.collisions || []).some(c => [c.def_link, c.chal_link].some(x => x && id(x) === id(l.id)));
  return pressed && KEPT.has(id(l.status)) && lowerLayers(l.still_rests_on) < 2 ? FAULT_D : null;
}

const defect = (item: string, fault: string, besides: string[] = []): LedgerDefect => {
  const line = `${item}: ${fault}`;
  // The link and the answer checks are named here so that their grades are taken too where the ruling changes them.
  return { item_id: item, code: fault === FAULT_D ? 'STILL_RESTS_ON_NOT_SHOWN' : fault === FAULT_E ? 'MEETS_BESIDE_OPEN' : 'TWO_QUESTIONS_NOT_SHOWN', reason: besides.length > 0 ? `${line} (LINK ${besides.join(', ')})` : line, send_line: line, parts_missing: fault };
};
export const isTwoQuestionsDefect = (d: { code?: string } | null | undefined): boolean => d?.code === 'TWO_QUESTIONS_NOT_SHOWN' || d?.code === 'STILL_RESTS_ON_NOT_SHOWN' || d?.code === 'MEETS_BESIDE_OPEN';
export function collisionsWithoutTwoQuestions(collisions: LedgerCollisionEntry[], checklist: CanonicalChecklist | null | undefined, rounds: Rounds, kjv?: Kjv): LedgerDefect[] {
  if (!on()) return [];
  return (collisions || []).filter(c => c.grade !== 'UNREADABLE').flatMap(c => twoQuestionsFaults(c, checklist, rounds, kjv).map(f => defect(c.id, f, [pressedLinkOf(c, checklist), ...checksAt(c, checklist)])));
}
/** The presses left open whose answer the same sheet grades MEETS, every one at that verse, with no word why both are kept. */
export function meetsBesideOpen(collisions: LedgerCollisionEntry[], checks: Array<{ id: string; grade: string }>, checklist: CanonicalChecklist | null | undefined): LedgerDefect[] {
  if (!on()) return [];
  const grades = new Map((checks || []).map(a => [id(a.id), id(a.grade)]));
  return (collisions || []).filter(c => id(c.grade) === 'UNDERDETERMINED' && !c.kept_open_because).flatMap(c => {
    const at = checksAt(c, checklist);
    const given = at.map(v => grades.get(v)).filter(Boolean);
    return given.length > 0 && given.every(g => g === 'MEETS') ? [defect(c.id, FAULT_E, [pressedLinkOf(c, checklist), ...at])] : [];
  });
}
export function linksWithoutTheirFooting(links: Array<Pick<LedgerLinkEntry, 'id' | 'status' | 'still_rests_on'>>, checklist: CanonicalChecklist | null | undefined): LedgerDefect[] {
  if (!on()) return [];
  return (links || []).flatMap(l => {
    const fault = stillRestsOnFault(l, checklist);
    return fault ? [defect(l.id, fault)] : [];
  });
}
/** The mark on a sheet for what is still missing after the one return. */
export function stampTwoQuestions(ledger: { collisions?: LedgerCollisionEntry[]; links?: LedgerLinkEntry[] }, defects: LedgerDefect[]): void {
  const left = (item: string): string => (defects || []).filter(d => isTwoQuestionsDefect(d) && id(d.item_id) === id(item)).map(d => d.parts_missing).join(' ');
  for (const c of ledger.collisions || []) {
    if (left(c.id)) c.two_questions_missing = left(c.id);
    else delete c.two_questions_missing;
  }
  for (const l of ledger.links || []) {
    if (left(l.id)) l.still_rests_on_missing = left(l.id);
    else delete l.still_rests_on_missing;
  }
}

const formatRestsOn = (r: RestsOn | undefined): string =>
  !r ? '' : typeof r === 'string' ? r : ([['link', r.link], ['verse', r.verse], ['stated', r.stated], ['[L1]', r.l1], ['[L2]', r.l2], ['[L3]', r.l3]] as const).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join('; ');
export const formatTwoQuestions = (list: TwoQuestionsEntry[] | undefined): string =>
  (list || []).map(e => `meaning: ${e.meaning ?? ''} | speaks_of_it: ${e.speaks_of_it ?? ''} | added: ${e.added ?? ''} | rests_on: ${formatRestsOn(e.rests_on)} | both_true: ${e.both_true ?? ''}`).join(' || ');
export const formatStillRestsOn = (r: StillRestsOn | undefined): string => ([['[L1]', r?.l1], ['[L2]', r?.l2], ['[L3]', r?.l3]] as const).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' ');
/** The marks in the transcript; no model reads them. */
export const twoQuestionsMissingLines = (ledger: { collisions?: LedgerCollisionEntry[]; links?: LedgerLinkEntry[] } | null | undefined): string[] => [
  ...(ledger?.collisions || []).filter(c => c.two_questions_missing).map(c => `- Collision ${c.id} (${c.verse}): ${c.two_questions_missing}`),
  ...(ledger?.links || []).filter(l => l.still_rests_on_missing).map(l => `- Link ${l.id}: ${l.still_rests_on_missing}`),
];

/** The Central Enforcer's items that need the fields, and the taking of them from its one return. */
export function enforcerItemsWithoutQuestions(items: unknown, checklist: CanonicalChecklist | null | undefined, rounds: Rounds, kjv?: Kjv): LedgerDefect[] {
  if (!on() || !checklist) return [];
  const given = (Array.isArray(items) ? items : []).filter(isRecord);
  const checks = given.map(x => ({ id: String(x.id ?? ''), grade: String(x.grade ?? '') }));
  return given.flatMap(x => {
    const own = checklist.collisions.find(c => id(c.id) === id(x.id));
    if (own) {
      const one = [{ ...own, id: String(x.id).trim(), grade: id(x.grade), ...twoQuestionsOf(x.two_questions), ...keptOpenOf(x.kept_open_because) } as LedgerCollisionEntry];
      return [...collisionsWithoutTwoQuestions(one, checklist, rounds, kjv), ...meetsBesideOpen(one, checks, checklist)];
    }
    return linksWithoutTheirFooting([{ id: String(x.id).trim(), status: id(x.grade) as LedgerLinkEntry['status'], ...stillRestsOnOf(x.still_rests_on) }], checklist);
  });
}
/** A break beside the judge's own MEETS at its verse is refused, so the marks there may be given again in the same reply. */
export function answerMarksLine(faults: LedgerDefect[], start = ''): string {
  const at = new Set(faults.filter(d => /\(LINK [^)]*\bV\d+[^)]*\)$/.test(d.reason)).map(d => d.item_id));
  return at.size === 0 ? '' : `${start}${at.size > 1 ? WITHDRAWN_ANSWER_MARKS.replace('this collision', 'these collisions') : WITHDRAWN_ANSWER_MARKS}`;
}
export const askTwoQuestions = (faults: LedgerDefect[]): string =>
  `${faults.map((d, i) => `${i + 1}. ${d.send_line}`).join('\n')}\n${QUESTIONS_CLOSING}${answerMarksLine(faults, '\n')}\nGive each of these items again in the form required before: {"items":[...]}`;
/** Of an item sent back, what the return gives stands in place of the first; of a link or an answer check, only where a collision on it was sent back. */
export function takeEnforcerQuestions(items: unknown[], reply: Record<string, unknown> | null, faults: LedgerDefect[], checklist: CanonicalChecklist): unknown[] {
  const asked = new Set(faults.map(d => id(d.item_id)));
  const besides = new Set(checklist.collisions.filter(c => asked.has(id(c.id))).flatMap(c => [pressedLinkOf(c, checklist), ...checksAt(c, checklist)]));
  const given = (Array.isArray(reply?.items) ? reply.items : []).filter(isRecord);
  return items.map(x => {
    if (!isRecord(x) || !(asked.has(id(x.id)) || besides.has(id(x.id)))) return x;
    const again = given.filter(g => id(g.id ?? g.item_id).replace(/^(?:COLLISION|LINK)\s+/, '').replace(/[\s:]+$/, '') === id(x.id)).at(-1);
    if (!again) return x;
    const filled = Object.fromEntries(Object.entries(again).filter(([k, v]) => k !== 'id' && k !== 'item_id' && k !== 'kind' && v !== null && v !== undefined && (typeof v !== 'string' || text(v) !== undefined)));
    // With another grade nothing of the first argument is carried over.
    const other = id(filled.grade) && id(filled.grade) !== id(x.grade);
    return other ? { id: x.id, kind: x.kind, ...filled } : { ...x, ...filled };
  });
}
