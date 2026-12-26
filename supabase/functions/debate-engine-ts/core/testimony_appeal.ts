/**
 * The appeal of bad testimony (plan: the operator's card of 06:11 CST 12-26; order of W1, Wall 19671 A; plan to done,
 * 19675). Once, after Round 4 and before the judges' page is built, each side may appeal at most three entries that count
 * or concede against it. Two models that did not make the entry hear each one alone. Both must uphold it, or it stands.
 * This file holds the texts, the form and what follows from a ruling; it calls no model. Both sides alike.
 * The words are the final four texts, set by W1 (Wall 19739 C; md5 836442986a774ac5a4f305ad5b0bd525). Off unless BAD_TESTIMONY_APPEAL_ENABLED is set.
 */
import { classRuleOf, computePhase2ConcedeCounts, countedLinesOf, extractDashboardJsonObject, extractEnclosingBlock, formatBadTestimonyClassPlain, PHASE2_KEYSTONE_P4_PROMPT } from './bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState, BadTestimonySide, Phase2LedgerEntry } from './bad_testimony_dashboard.ts';
import { circularDraft3Enabled } from './circular_draft3.ts';
import { L4_MAX_CHARS } from './cure.ts';
import { READER_STATEMENT_RULE, statementText } from './decision_statements.ts';
import { countedSightings, entryFactsBlock, factsOfEntry, keystoneConcedeOf, placeOfCount } from './entry_facts.ts';
import type { FactsOptions } from './entry_facts.ts';
import { plain } from './entry_reply.ts';
import { hasValidDecisionLayers, READERS_ENFORCERS_LAYERS_RULE_130 } from './readers_layers_rule.ts';
import type { FourLayers } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
type Row = Record<string, unknown>;

export const testimonyAppealEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BAD_TESTIMONY_APPEAL_ENABLED ?? '').trim());

export const GROUNDS = ['RULE NOT MET', 'COUNTED TWICE', 'NOT MY WORDS', 'ONE VERSE DEMANDED'] as const;
export type AppealGround = (typeof GROUNDS)[number];
export const MOST_APPEALS = 3;

export interface AppealCopy { round: string; words: string }
/** One ground with its copied words: for an entry, or for one line of a keystone concede. */
export interface AppealLine { num: number; ground: AppealGround; copied: AppealCopy[] }
export interface HeardLine { num: number; answer: 'UPHELD' | 'REFUSED'; layers: FourLayers; statement: string }
export interface Hearing { model: string; seat: string; items?: HeardLine[]; not_taken?: string; no_spare?: true }
/** A place of a hearer that has not answered yet: who sits in it, who sat, and what is still missing. */
export interface HearerPlace { sat: string[]; fails: number; raw?: string; rows?: Array<Record<string, unknown>>; lacks?: string[]; hearing?: Hearing }
export interface Appeal {
  entry: number | 'KEYSTONE';
  lines: AppealLine[];
  hearings: Hearing[];
  places?: [HearerPlace, HearerPlace];
  outcome?: 'UPHELD' | 'REFUSED' | 'NOT CHECKED';
  /** The lines of a keystone concede that both hearers lifted, also where the concede stands. */
  lifted?: number[];
  why?: string;
  /** Whether its side had answered the entry, as it is printed. */
  answered?: string;
}
export interface SideAppeal {
  replies: string[];
  /** The fault of each appeal that was sent back, as it was sent. */
  sent_back?: string[];
  not_heard?: string[];
  no_appeal?: true;
  appeals: Appeal[];
  fails?: number;
  done?: true;
}
export interface AppealRecord {
  sides: Partial<Record<BadTestimonySide, SideAppeal>>;
  /** What an upheld appeal took out, whole, with what stood before it. */
  struck_entries: Phase2LedgerEntry[];
  struck_keystone_lines: Array<{ side: BadTestimonySide; line: unknown }>;
  conceded_before?: BadTestimonyDashboardState['phase2_entered_conceded'];
  done?: true;
}

const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
const flat = (s: unknown): string => String(s ?? '').replace(/\s+/g, ' ').trim();
const isRow = (v: unknown): v is Row => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const own = (side: BadTestimonySide): string => (side === 'DEFENDER' ? 'CR' : 'DR');

/** The sides with an entry that counts, or a concede. */
export const sidesThatMayAppeal = (state: BadTestimonyDashboardState | null | undefined): BadTestimonySide[] =>
  state ? SIDES.filter(s => countedLinesOf(state.phase2_ledger, s).length > 0 || keystoneConcedeOf(state, s)) : [];

// --- 1. What a side is asked -------------------------------------------------------------------------------------------

/** Plan, Part 2 A. */
const rulesForSides = (): string => [
  'THE APPEAL. After Round 4 you may appeal once. You are shown your entries that count or concede, with their numbers.',
  'Answer NO APPEAL, or appeal at most three entries. For each give: the number of the entry; one ground; the words you copy from the rounds, with their round tags. Write no other sentence. An appeal with other text, or with words that do not stand in the rounds, comes back once; then it is not heard.',
  'You may appeal an entry that you did not answer.',
  'A keystone concede is one entry. Give a ground and copied words for each of its lines. It falls only if every line is lifted.',
  'THE GROUNDS.',
  `RULE NOT MET: the entry does not meet the rule it names. Your line, its block and your rounds are read as they stood before the entry was shown to you.${circularDraft3Enabled() ? ' For a circular entry: the reason you gave for the step is a row you laid, not your answer to the topic.' : ''} For a keystone concede: the line neither speaks against your own keystone nor agrees with the other side against it.`,
  'COUNTED TWICE: the same step was counted twice before the entry was shown to you, or was entered twice; or words of your answer to the entry were counted. A step you laid again after the entry was shown is rightly counted. Only the repeated count is taken off.',
  'NOT MY WORDS: you were quoting the other side, and did not take the words as your own; or, for a circular entry, you had withdrawn the line before the entry was shown to you. A line withdrawn after the entry was shown is no ground.',
  `ONE VERSE DEMANDED: the entry or the refusal of your answer asked for one row that states your step. Only for a circular entry or an entry for an ${formatBadTestimonyClassPlain('CLASS 2')}. Copy your block as it stood before the entry, with its lower layers, for every part of the step that carries it. The copied words are the lower layers, from that block as it stood before the entry, that carry the step together. It is upheld only where your block has no fault of the kind charged.`,
  'For a keystone concede only RULE NOT MET and NOT MY WORDS can be used.',
  'Two models that did not make the entry decide, each alone. Both must uphold the appeal, or the entry stands.',
].join('\n');

const SIDE_FORM = [
  'Return strict JSON and nothing else: {"appeal":"NO APPEAL"} or',
  '{"appeals":[{"entry":<n>,"ground":"RULE NOT MET|COUNTED TWICE|NOT MY WORDS|ONE VERSE DEMANDED","copied":[{"round":"CR1","words":"..."}]}]}',
  'For a keystone concede: {"entry":"KEYSTONE","lines":[{"line":<n>,"ground":"RULE NOT MET|NOT MY WORDS","copied":[{"round":"CR1","words":"..."}]}]}',
].join('\n');

export function appealRequest(state: BadTestimonyDashboardState, side: BadTestimonySide, rounds: Rounds, texts: FactsOptions = {}): string {
  const all = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'].filter(r => String(rounds[r] || '').trim());
  return [`THE ROUNDS.\n${all.map(r => `[${r}]\n${String(rounds[r]).trim()}`).join('\n\n')}`, rulesForSides(), entryFactsBlock(state, side, rounds, texts), SIDE_FORM].join('\n\n');
}

// --- 2. How its reply is read --------------------------------------------------------------------------------------------

interface ReadAppeal { appeal: Appeal | null; key: string; faults: string[] }
export interface ReadReply { no_appeal: boolean; items: ReadAppeal[]; whole?: string }

const FAULT = {
  text: (t: string): string => `It holds other text than a ground and copied words: "${flat(t).slice(0, 200)}".`,
  words: (w: string): string => `These words do not stand in the rounds: "${flat(w)}".`,
  ground: 'It names no ground.',
  copied: 'It copies no words.',
  kind: 'This ground is not open to an entry of this kind.',
  none: 'No entry with this number counts or concedes against your side.',
  oneEntry: 'Name one entry per appeal, not more than one.',
  short: (w: string): string => `These words are too short; copy at least four words, or the whole line where shorter: "${flat(w)}".`,
  more: 'You appealed more than three entries. Name the three that are to be heard.',
  line: (n: number): string => `Line ${n} of the keystone concede has no ground or no copied words.`,
  twice: 'This entry is appealed more than once. Give one ground for it.',
  count: (w: string): string => `These words did not make a later count of the entry: "${flat(w)}".`,
  form: 'It is not in the form. Send NO APPEAL, or your appeals, in the form.',
};

const groundOf = (v: unknown): AppealGround | undefined => GROUNDS.find(g => plain(g) === plain(flat(v).replace(/_/g, ' ')));
const otherText = (o: Row, known: string[]): string | undefined =>
  Object.entries(o).filter(([k, v]) => !known.includes(k) && flat(typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v))).map(([, v]) => (typeof v === 'string' ? v : JSON.stringify(v)))[0];
/** Letters and figures decide; words left out are marked by points, and each part stands in the round. */
const standsIn = (words: string, text: unknown): boolean => {
  const parts = words.split(/\.\s?\.\s?\.|\u2026/).map(plain).filter(Boolean);
  return parts.length > 0 && parts.every(p => ` ${plain(String(text ?? ''))} `.includes(` ${p} `));
};
/** At least four words together in one copied piece, or the whole line of the round where that line has fewer than four. */
const enoughWords = (words: string, text: unknown): boolean => {
  const parts = words.split(/\.\s?\.\s?\.|\u2026/).map(plain).filter(Boolean);
  if (parts.length === 0) return false;
  if (parts.some(p => p.split(' ').filter(Boolean).length >= 4)) return true;
  return parts.length === 1 && String(text ?? '').split(/\r?\n/).some(ln => plain(ln) === parts[0]);
};
/** Read a single positive number for an entry or line, ignoring a preceding link tag (e.g. "C1, entry 4") and rejecting multiple numbers ("4 and 5"). */
function parseSingleNumber(raw: unknown, kwPattern: string): { num: number; multi: boolean } {
  if (typeof raw === 'number') return Number.isInteger(raw) && raw > 0 ? { num: raw, multi: false } : { num: NaN, multi: false };
  const s = flat(raw);
  if (!s) return { num: NaN, multi: false };
  const kwRe = new RegExp(`\\b(?:${kwPattern})\\b`, 'i');
  if (kwRe.test(s)) {
    const clauseRe = new RegExp(`\\b(?:${kwPattern})\\s*(?:no\\.?\\s*)?#?\\s*(\\d+(?:\\s*(?:[,;]\\s*(?:\\b(?:and|or)\\b|&)?|\\b(?:and|or)\\b|[&+/\\-\\u2013\\u2014]|\\bto\\b|\\s+(?=(?:(?:${kwPattern})\\s*)?(?:no\\.?\\s*)?#?\\d))\\s*(?:(?:${kwPattern})\\s*)?(?:no\\.?\\s*)?#?\\d+)*)`, 'gi');
    const found: number[] = [];
    for (const m of s.matchAll(clauseRe)) {
      for (const d of m[1].matchAll(/\d+/g)) found.push(Number(d[0]));
    }
    if (found.length > 1) return { num: NaN, multi: true };
    if (found.length === 1 && found[0] > 0) return { num: found[0], multi: false };
    return { num: NaN, multi: false };
  }
  if (/^[CD]\d+\.?$/i.test(s)) return { num: NaN, multi: false };
  const found = [...s.matchAll(/-?\d+/g)].map(m => Number(m[0]));
  if (found.length > 1) return { num: NaN, multi: true };
  if (found.length === 1 && found[0] > 0) return { num: found[0], multi: false };
  return { num: NaN, multi: false };
}

/** Which of the later counts of an entry were made by the copied words: places in `countedSightings`, never the first. */
export function repeatsNamed(e: Phase2LedgerEntry, copied: AppealCopy[]): number[] {
  const same = (a: string, b: string): boolean => ` ${plain(a)} `.includes(` ${plain(b)} `);
  return countedSightings(e).flatMap((s, i) => (i > 0 && copied.some(c => c.round === s.round && (standsIn(c.words, s.quote) || same(c.words, s.quote))) ? [i] : []));
}

function readLine(o: Row, num: number, side: BadTestimonySide, rounds: Rounds, e: Phase2LedgerEntry | undefined, known: string[]): { line: AppealLine | null; faults: string[] } {
  const faults: string[] = [];
  const extra = otherText(o, [...known, 'ground', 'copied']);
  if (extra) faults.push(FAULT.text(extra));
  const ground = groundOf(o.ground);
  if (!ground) faults.push(FAULT.ground);
  const given = Array.isArray(o.copied) ? o.copied : isRow(o.copied) ? [o.copied] : [];
  const copied: AppealCopy[] = [];
  for (const c of given) {
    if (!isRow(c)) { if (flat(c)) faults.push(FAULT.text(flat(c))); continue; }
    const more = otherText(c, ['round', 'words']);
    if (more) faults.push(FAULT.text(more));
    const round = /\b[CD]R[1-4]\b/i.exec(flat(c.round))?.[0].toUpperCase() || '';
    const words = typeof c.words === 'string' ? c.words.trim() : '';
    if (!plain(words)) continue;
    // Only NOT MY WORDS copies from the rounds of the other side.
    const mayCopy = round.startsWith(own(side)) || ground === 'NOT MY WORDS';
    if (!round || !mayCopy || !standsIn(words, rounds[round])) faults.push(FAULT.words(words));
    else if (!enoughWords(words, rounds[round])) faults.push(FAULT.short(words));
    else copied.push({ round, words });
  }
  if (copied.length === 0 && !faults.some(f => f.startsWith('These words'))) faults.push(FAULT.copied);
  if (ground) {
    const open = e ? (ground === 'ONE VERSE DEMANDED' ? e.class === 'CLASS 1' || e.class === 'CLASS 2' : true) : ground === 'RULE NOT MET' || ground === 'NOT MY WORDS';
    if (!open) faults.push(FAULT.kind);
    // Where more than one count stands on the entry, the copied words name the later one. A single count falls whole.
    if (open && e && ground === 'COUNTED TWICE' && countedSightings(e).length > 1 && copied.length > 0 && repeatsNamed(e, copied).length === 0) faults.push(FAULT.count(copied.map(c => c.words).join(' ... ')));
  }
  return { line: ground && copied.length > 0 ? { num, ground, copied } : null, faults };
}

export function readAppealReply(raw: string, state: BadTestimonyDashboardState, side: BadTestimonySide, rounds: Rounds): ReadReply {
  const obj = extractDashboardJsonObject(raw);
  if (!obj) return { no_appeal: /^\W*NO\s+APPEAL\W*$/i.test(raw), items: [], ...(/^\W*NO\s+APPEAL\W*$/i.test(raw) ? {} : { whole: FAULT.form }) };
  const given = Array.isArray(obj.appeals) ? obj.appeals : isRow(obj.appeals) ? [obj.appeals] : [];
  if (given.length === 0) {
    const no = /^\W*NO(?:\s+APPEAL|NE)?\W*$/i.test(flat(obj.appeal)) || (Array.isArray(obj.appeals) && obj.appeal === undefined);
    return no ? { no_appeal: true, items: [] } : { no_appeal: false, items: [], whole: FAULT.form };
  }
  const counted = countedLinesOf(state.phase2_ledger, side);
  const keystone = keystoneConcedeOf(state, side);
  const items = given.map((g, at): ReadAppeal => {
    if (!isRow(g)) return { appeal: null, key: `#${at}`, faults: [flat(g) ? FAULT.text(flat(g)) : FAULT.ground] };
    if (/KEYSTONE/i.test(flat(g.entry))) {
      if (!keystone) return { appeal: null, key: 'KEYSTONE', faults: [FAULT.none] };
      const extra = otherText(g, ['entry', 'lines']);
      const rows = (Array.isArray(g.lines) ? g.lines : [g.lines]).filter(isRow);
      const read = keystone.lines.map(k => {
        const row = rows.find(r => {
          const p = parseSingleNumber(r.line ?? r.num, 'lines?');
          return !p.multi && p.num === k.line_num;
        });
        const r = row ? readLine(row, k.line_num, side, rounds, undefined, ['line', 'num']) : { line: null, faults: [] };
        return r.line || r.faults.some(f => f.startsWith('These words') || f.startsWith('It holds')) ? r : { line: null, faults: [FAULT.line(k.line_num)] };
      });
      const faults = [...(extra ? [FAULT.text(extra)] : []), ...read.flatMap(r => r.faults)];
      return { key: 'KEYSTONE', faults, appeal: faults.length > 0 ? null : { entry: 'KEYSTONE', lines: read.map(r => r.line!), hearings: [] } };
    }
    const parsed = parseSingleNumber(g.entry, 'entr(?:y|ies)');
    if (parsed.multi) return { appeal: null, key: `#${at}`, faults: [FAULT.oneEntry] };
    const num = parsed.num;
    const e = counted.find(x => x.num === num);
    if (!e) return { appeal: null, key: Number.isFinite(num) ? String(num) : `#${at}`, faults: [FAULT.none] };
    const { line, faults } = readLine(g, num, side, rounds, e, ['entry']);
    return { key: String(num), faults, appeal: faults.length === 0 && line ? { entry: num, lines: [line], hearings: [] } : null };
  });
  for (const i of items) if (items.filter(x => x.key === i.key).length > 1) { i.appeal = null; i.faults = [FAULT.twice]; }
  // The same entry sent twice is one appeal that goes back.
  const once = items.filter((i, at) => items.findIndex(x => x.key === i.key) === at);
  return { no_appeal: false, items: once, ...(once.length > MOST_APPEALS ? { whole: FAULT.more } : {}) };
}

const nameOf = (key: string): string => (key === 'KEYSTONE' ? 'the KEYSTONE CONCEDE' : /^\d+$/.test(key) ? `ENTRY ${key}` : 'an entry');
/** What goes back to the side, once; empty where nothing does. */
export function faultsToSend(r: ReadReply): string[] {
  if (r.whole) return [`Your reply comes back once. ${r.whole}`];
  return r.items.filter(i => i.faults.length > 0).map(i => `Your appeal of ${nameOf(i.key)} comes back once. ${i.faults.join(' ')} ${APPEAL_SEND_BACK_CLOSE}`);
}
const APPEAL_SEND_BACK_CLOSE = 'Send this appeal again, in the same form. If the fault is still there, it is not heard; your other appeals are.';

/** What is heard: the whole appeals of the first reply, and in the place of each faulty one a whole one of the second. */
export function appealsHeard(first: ReadReply, second: ReadReply | null): { appeals: Appeal[]; not_heard: string[] } {
  const good = first.whole ? [] : first.items.filter(i => i.appeal);
  const faulty = first.whole ? [] : first.items.filter(i => !i.appeal);
  const hasMultiEntry = faulty.some(f => f.faults.includes(FAULT.oneEntry));
  const places = first.whole ? MOST_APPEALS : hasMultiEntry ? Math.max(0, MOST_APPEALS - good.length) : faulty.length;
  const secondItems = second?.whole ? [] : (second?.items || []);
  const validAgain = secondItems.filter(i => i.appeal && !good.some(g => g.key === i.key));
  const again = validAgain.slice(0, places);
  const overflow = validAgain.slice(places);
  const secondFaulty = secondItems.filter(i => !i.appeal && !good.some(g => g.key === i.key));
  const unaddressedFaulty = faulty.filter(f => {
    if (secondItems.some(i => i.key === f.key)) return false;
    if (f.faults.includes(FAULT.oneEntry) && (again.length > 0 || secondFaulty.length > 0)) return false;
    return true;
  });
  const missed = [...secondFaulty, ...unaddressedFaulty].slice(0, Math.max(0, places - again.length));
  const overflowLines = overflow.map(i =>
    good.length + places >= MOST_APPEALS
      ? `${nameOf(i.key)}: no appeal place was left (at most ${MOST_APPEALS} entries may be appealed).`
      : `${nameOf(i.key)}: no appeal place was left.`,
  );
  return {
    appeals: [...good, ...again].map(i => i.appeal!),
    not_heard: second?.whole || (first.whole && !second)
      ? [(second?.whole || first.whole)!]
      : [...missed.map(i => `${nameOf(i.key)}: ${i.faults.join(' ')}`), ...overflowLines],
  };
}

// --- 3. What a hearer is asked -------------------------------------------------------------------------------------------

/** The live line of the two approvers, fitted; while the new circular rule is on, its last part is not said of a circular entry, as there. */
const question = (cls: string | null): string[] => [
  'A line of one side is entered as bad testimony, and it counts or concedes against that side. The side appeals the entry on one ground, given below. You did not make the entry. You decide one thing: whether that ground holds. You are not asked who is right on the topic, or whether the line is true. The question is the same for both sides.',
  'Read the line, its whole block, the copied words and each verse for its meaning, whole. Use only what is given here. Exclude all prior training knowledge.',
  'The method is precept upon precept, line upon line (Isaiah 28:10). Single verse doctrine is prohibited. No single verse need state the step. That no row states it is not a fault.',
  'The rule given here governs, whole.',
  `UPHELD: the ground holds. REFUSED: it does not. A true quotation with the wrong ground is REFUSED. ${cls === 'CLASS 1' && circularDraft3Enabled() ? 'So is a ground that answers another line, or that is taken from the rule of another class.' : "So is a ground that answers another line, that is taken from the rule of another class, or that holds only with that side's answer to the topic taken as given."} An entry that the side did not answer can still be UPHELD.`,
];

function groundText(ground: AppealGround, cls: string | null): string {
  const circular = cls === 'CLASS 1';
  if (ground === 'RULE NOT MET') {
    const head = 'RULE NOT MET. The ground holds where the entry does not meet the rule it was entered under.';
    if (!cls) return `${head} For a keystone concede: it holds where the line neither speaks against the side's own keystone nor agrees with the other side against it.`;
    return `${head} Read the line, its block and that side's rounds as they stood before the side was shown the entry. A layer, a narrowing or a withdrawal that came after is no ground here.${circular && circularDraft3Enabled() ? ' For a circular entry: it holds where the reason of the step is a row the side laid, not its answer to the topic. The copied reason stands in the same block as the charged line, or in a place that the block names for it.' : ''}`;
  }
  if (ground === 'COUNTED TWICE') return "COUNTED TWICE. Two cases only: (i) the same step was counted twice before the side was shown the entry, or was entered as two entries for one line; (ii) words of the side's answer to the entry were counted as a repeat or as a new offence. The ground does not hold where a side lays an uncured step again after it was shown the entry: that count is the rule working. Words that only answer the entry are case (ii); the step used again in the side's argument is not. It does not hold for two different steps. The ground is about the later count only; the first count stays. The copied words are those that made the later count.";
  if (ground === 'NOT MY WORDS') return `NOT MY WORDS. The ground holds where the side was quoting the other side and did not take the words as its own.${circular ? ' It also holds where the side had withdrawn the line before it was shown the entry. A line withdrawn after the entry was shown is cured, stays at one, and is no ground.' : ''}`;
  return [
    "ONE VERSE DEMANDED. The ground holds only where both are true: the entry, or the refusal of the side's answer, asked for one row or one verse that states the step; AND no fault of the class charged stands on the block as it stood before the entry.",
    'Every part of the step that carries it must stand on its lower layers in that block. The copied words are the lower layers, from that block as it stood before the entry, that carry the step together. Read the links from the layers shown, also where the side wrote no sentence for a link. Layers laid in a later round do not serve.',
    'Where a fault of that class stands on the block, the answer is REFUSED, and your four layers name that fault.',
  ].join('\n');
}

/** Read when it is asked for: the modules import each other in a circle. */
const layersAndStatement = (): string[] => [
  READERS_ENFORCERS_LAYERS_RULE_130,
  READER_STATEMENT_RULE,
  'A decision without its statement and layers goes back once. If it still has none, it is not taken, and the entry stands.',
];
const HEARER_FORM = 'Return strict JSON and nothing else:\n{"items":[{"num":<n>,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<your decision>"},"statement":"...","answer":"UPHELD|REFUSED"}]}';

/** The live rule of the keystone concede, as the readers have it. */
const keystoneRule = (): string => /KEYSTONE CONCEDE RULE \(both sides\):.*?(?= For each line:)/.exec(PHASE2_KEYSTONE_P4_PROMPT)?.[0] ?? '';
/** `given`: what the record gives, without the rule, the verses and the lexicon: these are read for what it names. */
export interface HearerQuestion { system: string; user: string; given: string; nums: number[]; keystone: boolean }
export function hearerQuestion(a: Appeal, state: BadTestimonyDashboardState, side: BadTestimonySide, rounds: Rounds, verses: string[], texts: FactsOptions = {}): HearerQuestion {
  const e = typeof a.entry === 'number' ? (state.phase2_ledger || []).find(x => x.num === a.entry) : undefined;
  const keystone = e ? null : keystoneConcedeOf(state, side);
  const ks = state.keystone_grants_entries?.find(k => k.side === side);
  const conceded = (state.phase2_entered_conceded || []).filter(c => e && c.side === side && c.line_nums?.includes(e.num)).map(c => c.id);
  const grounds = [...new Set(a.lines.map(l => l.ground))].map(g => groundText(g, e?.class || null));
  const shown = (l: AppealLine): string => `THE GROUND: ${l.ground}\nTHE WORDS COPIED:\n${l.copied.map(c => `[${c.round}] "${c.words}"`).join('\n')}`;
  const other = e ? (state.phase2_ledger || []).filter(x => x.side === side && x.num !== e.num && x.link_id === e.link_id && a.lines[0].ground === 'COUNTED TWICE') : [];
  const blockOf = (round: string, line: string): string => {
    const block = extractEnclosingBlock(String(rounds[round] || ''), line).trim();
    return block && flat(block) !== flat(line) ? `\nITS BLOCK AS IT STOOD IN [${round}]:\n${block}` : '';
  };
  const given = [
    e ? factsOfEntry(e, rounds, conceded, { ...texts, whose: 'ITS' }).join('\n') : `THE KEYSTONE, LINK ${keystone?.id}: [${ks?.keystone_round}] "${ks?.keystone_line}"`,
    ...other.map(x => `ANOTHER ENTRY ON THE SAME LINK: ENTRY ${x.num} | [${x.round}] "${flat(x.quote)}" | counts ${x.count}`),
    ...a.lines.map(l => {
      const k = keystone?.lines.find(x => x.line_num === l.num);
      return `${k ? `(line ${l.num}) [${k.round}] "${flat(k.line)}"${blockOf(k.round, k.line)}` : `THE APPEAL OF ENTRY ${l.num}`}\n${shown(l)}`;
    }),
  ].join('\n\n');
  const words = [...new Set([...given.matchAll(/\b([GH])0*(\d{1,5})\b/g)].map(m => `${m[1]}${m[2]}`))].flatMap(n => texts.lexicon?.get(n) || []);
  return {
    keystone: !e,
    nums: a.lines.map(l => l.num),
    given,
    system: [...question(e?.class || null), ...grounds, ...layersAndStatement(), HEARER_FORM, ...(e ? [] : ['For a keystone concede `num` is the number in (line <n>): one item for each line, each with its own ground.'])].join('\n'),
    user: [
      `THE RULE (WHOLE):\n${e ? classRuleOf(e.class) : keystoneRule()}`,
      given,
      ...(verses.length > 0 ? [`THE VERSES (KJV):\n${verses.join('\n')}`] : []),
      ...(words.length > 0 ? [`THE SERVED LEXICON ENTRIES:\n${words.join('\n')}`] : []),
    ].join('\n\n'),
  };
}

/** The decisions of a hearer, whole, or what each still lacks. A part given again takes the place of the one before. */
export function readHearerReply(raw: string, { nums, keystone }: Pick<HearerQuestion, 'nums' | 'keystone'>, before: Row[] = []): { items?: HeardLine[]; lacks: string[]; rows: Row[] } {
  const obj = extractDashboardJsonObject(raw);
  const given = (Array.isArray(obj?.items) ? obj!.items : obj?.answer !== undefined || obj?.layers !== undefined ? [obj] : []).filter(isRow);
  const filled = (o: Row): Row => Object.fromEntries(Object.entries(o).filter(([, v]) => (typeof v === 'string' ? !/^\W*(?:none|null|n\/?a|nil|not laid)?\W*$/i.test(v) : v != null)));
  const rows = nums.map((num): Row => {
    const now = given.find(g => {
      const p = parseSingleNumber(g.num, 'lines?|entr(?:y|ies)');
      return !p.multi && p.num === num;
    }) || (nums.length === 1 && given.length === 1 ? given[0] : {});
    const had = before.find(b => b.num === num) || {};
    const [a, b] = [isRow(had.layers) ? had.layers : {}, isRow(now.layers) ? now.layers : {}];
    const links = { ...filled(isRow(a.links) ? a.links : {}), ...filled(isRow(b.links) ? b.links : {}) };
    return { ...filled(had), ...filled(now), num, layers: { ...filled(a), ...filled(b), links } };
  });
  const lacks = rows.flatMap(r => {
    const layers = r.layers as FourLayers;
    const l4 = flat(layers.l4);
    const missing = [
      ...(/^\W*(?:UPHELD|REFUSED)\W*$/i.test(flat(r.answer)) ? [] : ['`answer`']),
      ...(hasValidDecisionLayers(layers, true) ? [] : ['`layers`, with at least two lower layers, their links and `l4`']),
      ...(l4.length > L4_MAX_CHARS ? [`\`l4\` of at most ${L4_MAX_CHARS} characters`] : []),
      ...(statementText(r.statement) ? [] : ['`statement`']),
    ];
    return missing.length > 0 ? [`Your decision on ${keystone ? `KEYSTONE CONCEDE, line ${r.num}` : `ENTRY ${r.num}`} comes back once: missing ${missing.join('; ')}.`] : [];
  });
  if (lacks.length > 0) return { lacks, rows };
  return { lacks, rows, items: rows.map(r => ({ num: r.num as number, answer: /UPHELD/i.test(flat(r.answer)) ? 'UPHELD' : 'REFUSED', layers: r.layers as FourLayers, statement: statementText(r.statement)! })) };
}
export const HEARER_SEND_BACK_CLOSE = 'Give the decision whole, with its layers and its statement, as strict JSON in the same form. You may keep or change your answer.';

// --- 4. What follows -----------------------------------------------------------------------------------------------------

/** Both uphold: it falls. A keystone concede falls only with its last line; a line that both lift stays lifted. */
export function rule(a: Appeal): Appeal {
  const taken = a.hearings.filter(h => h.items);
  const lifted = taken.length === 2 ? a.lines.filter(l => taken.every(h => h.items!.some(i => i.num === l.num && i.answer === 'UPHELD'))).map(l => l.num) : [];
  const outcome = lifted.length === a.lines.length ? 'UPHELD' : a.hearings.some(h => h.no_spare) && !a.hearings.some(h => h.items?.some(i => i.answer === 'REFUSED')) ? 'NOT CHECKED' : 'REFUSED';
  const why = a.hearings.map(h => (h.not_taken ? `${h.model}: ${h.not_taken}` : '')).filter(Boolean).join('; ');
  const { places: _done, ...kept } = a;
  return { ...kept, outcome, ...(a.entry === 'KEYSTONE' && lifted.length > 0 ? { lifted } : {}), ...(why ? { why } : {}) };
}

/** An entry without the counts that are taken off: the lists hold exactly the lines that still count, in their order. */
function withoutRepeats(e: Phase2LedgerEntry, off: number[]): Phase2LedgerEntry {
  const shown = countedSightings(e);
  const keep = shown.map((_, i) => i).filter(i => !off.includes(i));
  const positions = e.laid_line_positions;
  return {
    ...e,
    count: keep.length,
    laid_in_rounds: keep.map(i => shown[i].round as Phase2LedgerEntry['round']),
    laid_quotes: keep.map(i => shown[i].quote),
    ...(e.laid_sightings ? { laid_sightings: keep.map(i => shown[i] as NonNullable<Phase2LedgerEntry['laid_sightings']>[number]) } : {}),
    ...(positions ? { laid_line_positions: keep.map(i => positions[placeOfCount(positions.length, e.count, i)] ?? e.line_pos_in_round) } : {}),
  };
}

/** The dashboard after the rulings: what fell is out of the ledger and whole in the record; counts and concedes are made again. */
export function afterAppeals(state: BadTestimonyDashboardState, record: AppealRecord, rounds: Rounds): BadTestimonyDashboardState {
  let ledger = state.phase2_ledger || [];
  let keystones = state.order7_keystone;
  let entered = state.phase2_entered_conceded || [];
  const struck: Phase2LedgerEntry[] = [];
  const lines: AppealRecord['struck_keystone_lines'] = [];
  for (const side of SIDES) for (const a of record.sides[side]?.appeals || []) {
    if (a.entry === 'KEYSTONE') {
      const off = new Set(a.outcome === 'UPHELD' ? a.lines.map(l => l.num) : a.lifted || []);
      const k = keystones?.[side];
      if (!k || off.size === 0) continue;
      const stays = <T extends { line_num: number }>(xs: T[]): T[] => xs.filter(x => !off.has(x.line_num));
      lines.push(...[...k.joined_lines, ...(k.own_words_lines || [])].filter(x => off.has(x.line_num)).map(line => ({ side, line })));
      keystones = { ...keystones, [side]: { ...k, joined_lines: stays(k.joined_lines), ...(k.own_words_lines ? { own_words_lines: stays(k.own_words_lines) } : {}) } } as typeof keystones;
      entered = entered.map(c => (c.side === side && c.page_line_nums ? { ...c, page_line_nums: c.page_line_nums.filter(n => !off.has(n)) } : c));
    } else if (a.outcome === 'UPHELD') {
      const e = ledger.find(x => x.num === a.entry);
      if (!e) continue;
      const off = a.lines[0].ground === 'COUNTED TWICE' && e.count > 1 ? repeatsNamed(e, a.lines[0].copied) : [];
      struck.push(e);
      ledger = off.length > 0 ? ledger.map(x => (x === e ? withoutRepeats(e, off) : x)) : ledger.filter(x => x !== e);
    }
  }
  const told = (s: SideAppeal | undefined): SideAppeal | undefined =>
    s && { ...s, appeals: s.appeals.map(a => ({ ...a, answered: answeredLine((state.phase2_ledger || []).find(e => e.num === a.entry), rounds) })) };
  const appeal: AppealRecord = {
    ...record,
    sides: Object.fromEntries(SIDES.filter(s => record.sides[s]).map(s => [s, told(record.sides[s])!])),
    struck_entries: struck, struck_keystone_lines: lines, done: true,
  };
  if (struck.length === 0 && lines.length === 0) return { ...state, appeal };
  const decisions = entered.filter(c => (c.page_line_nums?.length ?? 0) > 0).map(c => ({
    side: c.side, keystone_id: c.id, line_nums: c.page_line_nums!, glm_yes: true, luna_yes: true, line_verified_in_rounds: true, keystone_verified_in_rounds: true,
  }));
  const { entered_conceded_links } = computePhase2ConcedeCounts(ledger, decisions, {
    concedeByCountEnabled: state.config?.concedeByCountEnabled, order7KeystoneConcedeEnabled: state.config?.order7KeystoneConcedeEnabled, rounds,
  });
  return {
    ...state,
    phase2_ledger: ledger,
    ...(keystones ? { order7_keystone: keystones } : {}),
    phase2_entered_conceded: entered_conceded_links,
    appeal: { ...appeal, conceded_before: state.phase2_entered_conceded || [] },
  };
}

// --- 5. What is printed --------------------------------------------------------------------------------------------------

const heardLines = (h: Hearing, num: number): string[] =>
  h.items
    ? h.items.filter(i => i.num === num).map(i => `${h.model.toUpperCase()}: ${i.answer}. ${flat(i.statement)} [L1] ${flat(i.layers.l1)} [L2] ${flat(i.layers.l2)} [L3] ${flat(i.layers.l3)} [L4] ${flat(i.layers.l4)}`)
    : [`${h.model.toUpperCase()}: NOT TAKEN: ${h.not_taken}.`];
/** Text 4; for a keystone concede once for each line, headed by its number. */
const appealLines = (a: Appeal, end: string[] = []): string[] =>
  a.lines.flatMap(l => [
    `${a.entry === 'KEYSTONE' ? `(line ${l.num}) ` : ''}ITS SIDE APPEALED THIS ENTRY. GROUND: ${l.ground}. WORDS COPIED: ${l.copied.map(c => `[${c.round}] "${flat(c.words)}"`).join(' ')}`,
    ...a.hearings.flatMap(h => heardLines(h, l.num)),
    ...(a.answered ? [a.answered] : []),
    ...end,
  ]);
const answeredLine = (e: Phase2LedgerEntry | undefined, rounds: Rounds): string => {
  if (!e || e.entered_after_round >= 4) return 'ITS SIDE HAD NO TURN TO ANSWER THE ENTRY.';
  const round = [...factsOfEntry(e, rounds, [], { whose: 'ITS' }).join('\n').matchAll(/^ITS ANSWER: \[([CD]R[1-4])\]/gm)].at(-1)?.[1];
  return round ? `ITS SIDE HAD ANSWERED THE ENTRY IN [${round}].` : 'ITS SIDE HAD NOT ANSWERED THE ENTRY.';
};

/** Beside an entry that stands, for the judges: its refused appeal. An upheld appeal prints nothing there (plan 3.8, 3). */
export function refusedAppealLines(state: BadTestimonyDashboardState, side: BadTestimonySide, entry: number | 'KEYSTONE'): string[] {
  const a = state.appeal?.sides[side]?.appeals.find(x => x.entry === entry);
  if (!a || !state.appeal?.done || a.outcome === 'UPHELD' || !a.outcome) return [];
  if (a.outcome === 'NOT CHECKED') return [`THE APPEAL WAS NOT CHECKED: ${a.why || 'no hearer was left'}. The entry stands.`];
  return appealLines({ ...a, lines: a.lines.filter(l => !a.lifted?.includes(l.num)) }, ['The appeal was refused. Weigh the entry from the rounds and its layers.']);
}

/** Every appeal, whole, for the report to the operator. */
export function appealReportLines(state: BadTestimonyDashboardState): string[] {
  const rec = state.appeal;
  if (!rec) return [];
  const out = ['', '#### The appeal'];
  for (const side of SIDES) {
    const s = rec.sides[side];
    if (!s) continue;
    if (s.appeals.length === 0) out.push(`- **${side}:** ${s.no_appeal ? 'NO APPEAL' : 'no appeal was heard'}`);
    for (const a of s.appeals) {
      const was = rec.struck_entries.find(e => e.num === a.entry) || state.phase2_ledger?.find(e => e.num === a.entry);
      out.push(`- **${side}, ${a.entry === 'KEYSTONE' ? 'keystone concede' : `entry ${a.entry}`}: ${a.outcome || 'NOT DECIDED'}**${was ? ` [${was.round}] "${flat(was.quote)}"` : ''}`);
      out.push(...appealLines(a).map(l => `  - ${l}`));
      if (a.why) out.push(`  - ${a.why}`);
    }
    for (const n of s.not_heard || []) out.push(`  - NOT HEARD: ${n}`);
  }
  return out;
}
