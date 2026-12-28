/**
 * Issue 8: a fact that a named person carries or brings a house, tribe, line or seed to the one the topic asks about.
 * Words of the pages: fairjudge/w3/issue8/page_lines_issue8_v3.md (git 280e94c18, md5 552ac95e29e649c3b59635801c8e36bc),
 * word for word. Yes to them: Walls 20459, 20460 D, 20483 item 1. One rule for both sides. It works only where the four
 * layers of the two readers are required.
 */
import { hasValidOrder7Layers, normalizeOverlapText, parseOrder7LayersObj, quotesOtherSideWhole } from './bad_testimony_dashboard.ts';
import type { BadTestimonyRoundKey, BadTestimonySide, Order7FourLayers, Order7KeystoneItem, Order7SortItem } from './bad_testimony_dashboard.ts';
import { statementOf } from './decision_statements.ts';
import { TAKES_BACK_VERB } from './entry_reply.ts';
import { takenBackIn } from './recon_shown.ts';

export const carrierFactsEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.KEYSTONE_CARRIER_FACTS_ENABLED ?? '').trim());

export interface MarkedFact {
  /** The fact as it is charged. */
  charged: string;
  person: string;
  of: string;
}
export interface MarkedAnswer {
  id: number;
  own_descent: 'YES' | 'NO' | null;
  lines: string[];
  layers: Order7FourLayers;
  statement?: string;
}
export interface MarkedFactRecord extends MarkedFact {
  id: number;
  read_as: string;
  terra_c: MarkedAnswer | null;
  terra_d: MarkedAnswer | null;
  /** Both readers answer YES, each with whole layers, a statement and a line of that side's own that still stands. */
  counts: boolean;
  /** Why it does not count, for each reader, in the record only. */
  why_not?: string[];
}

// A. The sort page.
export const CARRIER_WORDS =
  '`CARRIER`: the fact says that a named person carries, bears or brings a house, tribe, line or seed to the one the topic asks about, and that person is not the one whose father or line the topic asks about. Sort it CARRIER by its words alone; do not judge here whose seed it is. For a CARRIER fact answer `stated` also: does a row laid under it say that this person is of that house, tribe, line or seed? YES or NO.';
export const CARRIER_OTHER_CLAUSE = ', unless it is a CARRIER fact';
export const CARRIER_SORT_FORM =
  '"sort":"LINE|STATED|CARRIER|OTHER","person":"<the named person, or NONE>","of":"<the house, tribe, line or seed for CARRIER, or NONE>","stated":"YES|NO|null","layers":{';

/** `from` stands exactly once in the page; anything else is a page these words were not made for. */
function put(page: string, from: string, to: string): string {
  if (page.split(from).length !== 2) throw new Error(`carrier facts: the page does not hold once: ${from.slice(0, 60)}`);
  return page.replace(from, () => to);
}

export function sortPageWithCarrier(page: string): string {
  let p = put(page, '\n`OTHER`: ', `\n${CARRIER_WORDS}\n\`OTHER\`: `);
  p = put(p, 'is OTHER, whoever it passes through.', `is OTHER, whoever it passes through${CARRIER_OTHER_CLAUSE}.`);
  return put(p, '"sort":"LINE|STATED|OTHER","person":"<the named person, or NONE>","layers":{', CARRIER_SORT_FORM);
}

// B. The keystone page. Only where the side has a marked fact.
export const MARKED_HEADING = 'MARKED FACTS OF THIS SIDE:';
export const OWN_ROUNDS_HEADING = 'OWN ROUNDS OF THIS SIDE:';
export const MARKED_WORDS =
  "Marked facts of that side are also given, and that side's own rounds, whole. For each marked fact answer `own_descent`: does the side lay that house, tribe, line or seed on the named person's own descent? YES: where the side's own lines say so, or where they say that the seed came to the child through that person and also shut out every man. NO: where a line of the side names another person as the one through whom that seed came to the child. Such a line decides for NO, whatever its keystone leaves. The head of the line himself (David, where the seed is David's) is not such another. A house given only by reckoning, by name or by marriage names no source of seed. God or the Holy Ghost named in the conceiving is not such another person. Where the side does not say that the seed came through that person, or says that God gave it apart from that person's own descent, it is not shown, and the answer is NO. Quote the lines of the side you rest on, each with its round tag, or [] where NO rests on the absence of any such line. Give one statement: what the side lays on that person, in the side's words. For a numbered line, `fact` may name a marked fact as \"M<m>\" only where you answer its `own_descent` YES.";
export const MARKED_FORM =
  ',"marked":[{"id":"M<m>","own_descent":"YES|NO","lines":["[<round>] \\"<whole>\\""],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<why, resting on at least two of the lower layers shown>"},"statement":"<one sentence on what the side lays on that person, in the side\'s words>"}]';
const FACT_SENTENCE_END = 'or null where it holds the two together without any of them.';

export function keystonePageWithMarked(page: string): string {
  let p = put(page, FACT_SENTENCE_END, `${FACT_SENTENCE_END} ${MARKED_WORDS}`);
  p = put(p, '"fact":<n or null>', '"fact":<n or "M<m>" or null>');
  if (!p.endsWith('}]}')) throw new Error('carrier facts: the form of the keystone page does not end as expected');
  return `${p.slice(0, -1)}${MARKED_FORM}}`;
}

export const readAs = (m: MarkedFact): string => `that ${m.person} is of ${m.of}`;
export const markedFactWords = (m: MarkedFact): string => `"${m.charged}" -- READ AS: "${readAs(m)}"`;
const ownKeys = (side: BadTestimonySide): BadTestimonyRoundKey[] =>
  side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];

/** The two blocks that stand after the numbered facts. */
export function markedBlocks(side: BadTestimonySide, marked: MarkedFact[], rounds: Record<string, string | null | undefined>): string {
  return [
    MARKED_HEADING,
    ...marked.map((m, i) => `M${i + 1}. ${markedFactWords(m)}`),
    '',
    OWN_ROUNDS_HEADING,
    ...ownKeys(side).filter(k => String(rounds[k] || '').trim()).map(k => `[${k}]\n${String(rounds[k]).trim()}`),
  ].join('\n');
}

// The marking (A6).
const KIND = /^(?:the|a|an|and|or|of|own|his|her|house|houses|household|tribe|tribes|line|lineage|seed|family|royal|king|kings|according|to|flesh|blood|descent)$/i;
const ROOT: Record<string, string> = { davidic: 'david', judahite: 'judah', levitical: 'levi', levite: 'levi', aaronic: 'aaron', abrahamic: 'abraham' };
/** The names in a reader's words, without the words for a house or a line; where it has no name, its words. */
function namesOf(words: string, cut = true): string {
  const head = words.split(/[,;(]|\s+(?:the|his|her|who|which|that)\s+(?!(?:house|tribe|line|seed|family|royal)\b)/i)[0];
  const all = (cut ? head : words)
    .replace(/['\u2019]s?\b/g, '')
    .split(/[^A-Za-z\u00C0-\u024F-]+/)
    .filter(w => w && !KIND.test(w));
  if (all.length === 0 && cut) return namesOf(words, false);
  const names = all.filter(w => /^[A-Z\u00C0-\u00DE]/.test(w));
  return [...new Set((names.length > 0 ? names : all).map(w => ROOT[w.toLowerCase()] || w.toLowerCase()))].sort().join(' ');
}
const given = (v: string | undefined): string => (/^(?:none|null|n\/a|-)?\.?$/i.test(String(v ?? '').trim()) ? '' : String(v).trim().replace(/\.$/, ''));

/** The fact as both readers give it: CARRIER, one person, one house or seed, and no row laid says it. */
export function markedFactOf(charged: string, c: Order7SortItem | null, d: Order7SortItem | null): MarkedFact | null {
  if (!c || !d || [c, d].some(x => x.sort !== 'CARRIER' || x.not_entered_no_layers || x.stated !== 'NO' || !given(x.person) || !given(x.of))) return null;
  const same = (a = '', b = ''): boolean => namesOf(a) !== '' && namesOf(a) === namesOf(b);
  return same(c.person, d.person) && same(c.of, d.of) ? { charged, person: given(c.person), of: given(c.of) } : null;
}
/** A CARRIER fact whose `stated` is left blank goes back once. */
export const carrierLacksStated = (it: Order7SortItem): boolean => it.sort === 'CARRIER' && !it.stated;
/** (MINE, W2) The line that asks for it. */
export const statedSendBackLine = (nums: number[]): string =>
  `The following CARRIER fact(s) are missing \`stated\`: ${nums.join(', ')}. Return \`stated\` as YES or NO for those exact fact number(s) without changing your sort.`;

// The answers (B3, B4).
export function parseMarkedAnswers(obj: Record<string, unknown> | null | undefined): MarkedAnswer[] {
  const out: MarkedAnswer[] = [];
  for (const raw of Array.isArray(obj?.marked) ? obj!.marked : []) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const id = Number(String(r.id ?? '').trim().match(/^M?(\d+)$/i)?.[1]);
    if (!id || out.some(x => x.id === id)) continue;
    const word = String(r.own_descent ?? '').trim().toUpperCase();
    const statement = statementOf(r);
    out.push({
      id,
      own_descent: word === 'YES' || word === 'NO' ? word : null,
      lines: (Array.isArray(r.lines) ? r.lines : typeof r.lines === 'string' ? [r.lines] : []).map(x => String(x ?? '').trim()).filter(Boolean),
      layers: parseOrder7LayersObj(r.layers),
      ...(statement ? { statement } : {}),
    });
  }
  return out;
}

const whole = (a: MarkedAnswer | undefined): boolean =>
  Boolean(a && a.own_descent && a.statement && hasValidOrder7Layers(a.layers, { allowNoRow: false }));
export const markedNotWhole = (marked: MarkedFact[], answers: MarkedAnswer[]): number[] =>
  marked.map((_, i) => i + 1).filter(id => !whole(answers.find(a => a.id === id)));
/** (MINE, W2) The request that goes back once for the marked facts alone. */
export const markedSendBackLines = (ids: number[]): string[] => [
  `The following marked fact(s) are missing an answer, or required \`layers\`, \`links\` or \`statement\`: ${ids.map(i => `M${i}`).join(', ')}.`,
  'Return `marked` with a complete entry for those exact marked fact(s), and `items` as [].',
];
/** The answers of the send-back stand in place of those that were not whole; an answer given before keeps its YES or NO. */
export function withMarkedAnswers(before: MarkedAnswer[], ids: number[], again: MarkedAnswer[]): MarkedAnswer[] {
  const kept = before.filter(a => !ids.includes(a.id));
  const patched = ids.flatMap(id => {
    const old = before.find(a => a.id === id);
    const now = again.find(a => a.id === id);
    if (!now) return old ? [old] : [];
    return [old?.own_descent ? { ...now, own_descent: old.own_descent, lines: now.lines.length > 0 ? now.lines : old.lines } : now];
  });
  return [...kept, ...patched].sort((a, b) => a.id - b.id);
}

const POINTS_BACK = new RegExp(
  `\\bI\\s+(?:(?:also|now|therefore)\\s+)?(?:${TAKES_BACK_VERB}|take\\s+back|give\\s+up|drop)\\s+(?:it|(?:this|that|the|my)\\s+(?:entered\\s+|whole\\s+|last\\s+)?(?:line|sentence|statement|claim|step|inference|premise|words?))\\b`, 'i');
/**
 * The words are quoted in a section of a later round of that side, and the section takes "that sentence" back without
 * quoting it again (the close of the Challenger of 12-28). The last round that holds the words decides.
 */
function pointedBackAt(words: string, side: BadTestimonySide, rounds: Record<string, string | null | undefined>): boolean {
  const last = ownKeys(side).filter(k => normalizeOverlapText(String(rounds[k] || '')).includes(words)).pop();
  if (!last || last.endsWith('1')) return false;
  return String(rounds[last]).split(/\n(?=\s*#{1,6}\s)/).some(section => {
    const quotes = [...section.matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)].map(m => normalizeOverlapText(m[1]));
    return quotes.some(q => q.includes(words)) && POINTS_BACK.test(section.replace(/["\u201C][^"\u201C\u201D]*["\u201D]/g, ' "" ').replace(/\*+/g, ''));
  });
}

/** A quoted line stands in that side's own rounds, is its own words, and was not taken back in a later round (Wall 20460 D 1). */
export function lineStillLaid(given: string, side: BadTestimonySide, rounds: Record<string, string | null | undefined>): boolean {
  const bare = given.replace(/^\W*\[?\s*(?:[CD]R[1-4])\s*\]?\s*:?\s*/i, '').replace(/^["\u201C]|["\u201D]$/g, '').trim();
  const words = normalizeOverlapText(bare);
  if (words.split(/\s+/).length < 4) return false;
  const places = ownKeys(side).filter(k => normalizeOverlapText(String(rounds[k] || '')).includes(words));
  if (places.length === 0) return false;
  const own = places.some(k => {
    const at = String(rounds[k]).split(/\r?\n/).filter(l => normalizeOverlapText(l).includes(words));
    return at.length === 0 || at.some(l => !quotesOtherSideWhole(l, k, side, rounds));
  });
  return own && !pointedBackAt(words, side, rounds) && !takenBackIn(bare.replace(/["\u201C\u201D]/g, ' '), side, rounds);
}

export function markedFactRecords(
  side: BadTestimonySide,
  marked: MarkedFact[],
  c: MarkedAnswer[],
  d: MarkedAnswer[],
  rounds: Record<string, string | null | undefined>,
): MarkedFactRecord[] {
  return marked.map((m, i) => {
    const id = i + 1;
    const whyNot = ([['First reading', c], ['Second reading', d]] as const).flatMap(([label, answers]) => {
      const a = answers.find(x => x.id === id);
      if (!whole(a)) return [`${label}: no whole answer`];
      if (a!.own_descent === 'NO') return [`${label}: NO`];
      return a!.lines.some(l => lineStillLaid(l, side, rounds)) ? [] : [`${label}: no quoted line stands in that side's own rounds`];
    });
    return {
      ...m, id, read_as: readAs(m),
      terra_c: c.find(a => a.id === id) || null,
      terra_d: d.find(a => a.id === id) || null,
      counts: whyNot.length === 0,
      ...(whyNot.length > 0 ? { why_not: whyNot } : {}),
    };
  });
}

/** A line joined to "M<m>" is joined to the line fact made of it; where that marked fact does not count, to none. */
export function itemsOnLineFacts(items: Order7KeystoneItem[], records: MarkedFactRecord[], before: number): Order7KeystoneItem[] {
  const counted = records.filter(r => r.counts);
  return items.map(it => {
    if (it.marked_fact === undefined) return it;
    const at = counted.findIndex(r => r.id === it.marked_fact);
    return { ...it, fact: at < 0 ? null : before + at + 1 };
  });
}
