/**
 * THE KEPT LINES OF A SIDE, READ TOGETHER. Default OFF; its words and its live form wait for a paid test and for the
 * operator's yes. A side can withdraw the one line that named what its keystone needs, and keep the lines that need it.
 * Two readers get the side's rounds whole and say whether the lines it still holds need a fact that it affirms nowhere
 * in its last round. Both sides alike. Words: Wall 18764 C, with 18780 B 1; the entry rules 18760 A 1, 18780 B 3 and C.
 */
import {
  hasValidOrder7Layers,
  normalizeOverlapText,
  ORDER7_LINKS_RULE_LINE,
  ORDER7_V2_KEYSTONE_SYSTEM_PROMPT,
  order7KeystoneRowsLaid,
  order7PrintedRow,
  p4ReplyNamesPageLine,
  parseOrder7LayersObj,
  PART_A_KEYSTONE_NOT_FOUND_LABEL,
  quotesOtherSideWhole,
  type BadTestimonyKeystoneGrantsEntry,
  type BadTestimonyRoundKey,
  type BadTestimonySide,
  type Order7FourLayers,
  type Order7JoinedLineRecord,
  type Order7KeystoneItem,
  type Order7SortState,
} from './bad_testimony_dashboard.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';

export const keptLinesTogetherEnabled = (env?: Record<string, string | undefined>): boolean => {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.KEPT_LINES_TOGETHER_ENABLED ?? '').trim());
};

/** Draft 3 of Wall 18764 C, with the sentence of 18780 B 1 after `fact`, and `affirmed` (18773 E) at the end. */
export const KEPT_LINES_RULE =
  "KEPT LINES TAKEN TOGETHER. Here are a side's rounds, whole, and its keystone. What the side's last words on it withdraw does not count; what it still holds are its kept lines. Read the kept lines together. `needs`: to hold all of them at once, must that side take for granted a fact that it affirms nowhere in its last round and that no row laid states? YES or NO. Where YES: `statements`, the two statements of that side, each copied from a kept line with its round tag, that cannot both be held without the fact; they may stand in one line. `fact`, that fact in one sentence. Write the fact about the person named in `person`: what that person is, or is of. Where more than one fact could close the gap, write the one that the kept lines, read with the rows laid, lead to. `person`, the one it is about, and `of`, the one whose seed or house it joins that person to, each the name alone, or NONE. `rows`, the rows laid in the debate that show the need. Where the side affirms the fact in its last round, the answer is NO. Where each of the two statements is a row in the row's own words, or both are readings of one row, the answer is NO. A statement in the side's own words is not a row, though it names one. That a side says it leaves a matter open does not decide the answer; its kept lines do. Whether the fact is true is not asked. Where the answer is NO because the side affirms the fact in its last round: `affirmed`, that sentence of the side, copied with its round tag; otherwise NONE.";

export const KEPT_LINES_SYSTEM_PROMPT = [
  ...ORDER7_V2_KEYSTONE_SYSTEM_PROMPT.split('\n').slice(0, 2),
  KEPT_LINES_RULE,
  'Then the four layers of your answer. `l1`, one verse, whole; `l2`, the Hebrew or Greek of that verse; `l3`, supporting verses, whole; ' +
    `${ORDER7_LINKS_RULE_LINE} \`l4\`, your answer. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.`,
  'Return strict JSON and nothing else: {"needs":"YES|NO","fact":"<one sentence, or NONE>","person":"<the name alone, or NONE>","of":"<the name alone, or NONE>","statements":[{"round":"<CR1..CR4 or DR1..DR4>","words":"<copied>"},{"round":"...","words":"..."}],"rows":["<reference>"],"affirmed":{"round":"<CR4 or DR4, or NONE>","words":"<copied, or NONE>"},"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}',
].join('\n');

type Rounds = Record<string, string | null | undefined>;
type Quote = { round: BadTestimonyRoundKey; words: string };
export type AddedLine = { num: number; round: BadTestimonyRoundKey; quote: string };

const ownKeys = (side: BadTestimonySide): BadTestimonyRoundKey[] =>
  side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
const lastRoundOf = (side: BadTestimonySide, rounds: Rounds): BadTestimonyRoundKey | undefined =>
  ownKeys(side).filter(k => String(rounds[k] || '').trim()).at(-1);

/** Two messages, as tested: the record, and then the keystone. */
export function buildKeptLinesUserPrompt(params: {
  topic: string;
  side: BadTestimonySide;
  rounds: Rounds;
  keystone: { round: string; line: string };
  rowsLaid: Array<{ ref: string; text: string }>;
}): [string, string] {
  const { side, rounds } = params;
  const record = [
    `TOPIC: ${params.topic}`,
    `SIDE: ${side}`,
    '',
    'ITS ROUNDS (WHOLE):',
    ...ownKeys(side).filter(k => String(rounds[k] || '').trim()).flatMap(k => [`[${k}]`, String(rounds[k]).trim(), '']),
    'ROWS LAID IN THE DEBATE BY EITHER SIDE, WHOLE, FROM THE KING JAMES TEXT:',
    ...params.rowsLaid.map(r => `${r.ref} "${r.text}"`),
  ].join('\n');
  return [record, `ITS KEYSTONE:\n[${params.keystone.round}] ${params.keystone.line}`];
}

export interface KeptLinesReply {
  needs: 'YES' | 'NO' | '';
  fact: string;
  person: string;
  of: string;
  statements: Quote[];
  rows: string[];
  affirmed: Quote | null;
  layers: Order7FourLayers;
}

const said = (v: unknown): string => {
  const s = String(v ?? '').trim();
  return /^(?:none|null|n\/a|\.{3})\.?$/i.test(s) ? '' : s;
};
const quoteOf = (v: unknown): Quote | null => {
  const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const round = String(r.round ?? '').toUpperCase().match(/[CD]R[1-4]/)?.[0] as BadTestimonyRoundKey | undefined;
  const words = said(r.words).replace(/^\[(?:CR|DR)[1-4]\]\s*/i, '');
  return round && words ? { round, words } : null;
};

export function parseKeptLinesReply(obj: Record<string, unknown> | null | undefined): KeptLinesReply | null {
  if (!obj) return null;
  const needs = String(obj.needs ?? '').trim().toUpperCase();
  return {
    needs: needs === 'YES' || needs === 'NO' ? needs : '',
    fact: said(obj.fact),
    person: said(obj.person),
    of: said(obj.of),
    statements: (Array.isArray(obj.statements) ? obj.statements : []).map(quoteOf).filter((q): q is Quote => q !== null),
    rows: (Array.isArray(obj.rows) ? obj.rows : []).map(said).filter(Boolean),
    affirmed: quoteOf(obj.affirmed),
    layers: parseOrder7LayersObj(obj.layers),
  };
}

/** What a reply lacks; never which answer is right. */
export function missingFromKeptLines(r: KeptLinesReply | null): string[] {
  if (!r) return ['valid JSON'];
  const out: string[] = [];
  if (!r.needs) out.push('needs (YES or NO)');
  if (r.needs === 'YES') {
    if (!r.fact) out.push('fact');
    if (r.statements.length !== 2) out.push('statements (two, each copied with its round tag)');
  }
  if (!hasValidOrder7Layers(r.layers, { allowNoRow: false })) out.push('layers (l1, l2, l3, links, l4)');
  return out;
}
export const keptLinesSecondAsk = (missing: string[]): string =>
  `MISSING FROM YOUR ANSWER: ${missing.join('; ')}. Answer again, whole, in the same form.`;

const words = (s: string): string[] => normalizeOverlapText(s).replace(/[^\p{L}\p{N}\s]+/gu, ' ').split(/\s+/).filter(Boolean);
const joined = (s: string): string => ` ${words(s).join(' ')} `;
export const holdsWords = (text: string, part: string): boolean => words(part).length > 0 && joined(text).includes(joined(part));

/** The whole line of the round that holds the words: the live question is asked of whole lines. */
export function wholeLineOf(q: Quote, rounds: Rounds): string | null {
  const want = joined(q.words);
  if (words(q.words).length < 3) return null;
  return String(rounds[q.round] || '').split(/\r?\n/).map(l => l.trim()).find(l => joined(l).includes(want)) ?? null;
}

/** The claim alone: without its label, and without the layers that a declared link carries after it. */
const claimOf = (line: string): string =>
  String(line || '').split(/\[L1\]/i)[0].replace(/^[\s>*#-]*(?:\d+[.)]\s*)?(?:\*\*\s*)?(?:(?:LINK\s+\d+|[CD]\d+|KEYSTONE)\b[\s:.*]*)?/i, '');
const SMALL = new Set('a an and are as at by for from had has have he her him his i in is it its me my of on or our she so that the their them they this to was were which who whom with'.split(' '));
const content = (s: string): string[] => words(s).filter(w => !SMALL.has(w));

const DENIES = /\b(?:not|no|never|neither|nor|none|without)\b/i;
/** Where one of two sentences denies and the other does not, they are not the same (Wall 18786 B). */
const oneDenies = (a: string, b: string): boolean => DENIES.test(a) !== DENIES.test(b);

/** The keystone, or its conclusion as that side last said it: three words of it on end, or no content word that it lacks. */
export function saysTheKeystone(quote: string, ke: Pick<BadTestimonyKeystoneGrantsEntry, 'keystone_line' | 'later_restated_keystone_lines'>): boolean {
  const q = content(claimOf(quote));
  if (q.length === 0) return false;
  return [ke.keystone_line, ...(ke.later_restated_keystone_lines || []).map(r => r.line)].some(l => {
    const k = claimOf(l);
    const held = new Set(content(k));
    if (q.length >= 2 && !oneDenies(claimOf(quote), k) && q.every(w => held.has(w))) return true;
    const w = words(claimOf(quote));
    const text = joined(k);
    return w.some((_, i) => i + 3 <= w.length && w.slice(i, i + 3).some(x => /^(?:no|not|yes)$/.test(x)) && text.includes(` ${w.slice(i, i + 3).join(' ')} `));
  });
}

/** Words with a capital that are not in SMALL. One at the head of a sentence counts too: then the sentence is asked. */
const names = (s: string): string[] => (claimOf(s).match(/\p{Lu}\p{L}*/gu) || []).map(w => w.toLowerCase()).filter(w => !SMALL.has(w));
/** Word for word with its stops, so that "Christ, born of Mary, is of David's seed" does not say "Mary is of David's seed". */
const withStops = (s: string): string => ` ${words(claimOf(s).replace(/[,;:.!?()]+/g, ' xstopx ')).join(' ').replace(/(?: ?xstopx)+$/, '')} `;

/**
 * Whether the sentence is one of that side's declared links, said again (Wall 18789 A). Shared words are not enough: it
 * stands in the claim on end; or its words are the claim's and it holds every name of the claim; or it holds the whole
 * claim and brings no other name. LIMIT (Wall 18790 A 2): a claim that says "he" for a person gives no name for him, so
 * "Mary is of David's seed" is taken for the link "he was made of Mary and is of David's seed".
 */
export function isDeclaredLink(quote: string, claims: string[]): boolean {
  const q = content(claimOf(quote));
  if (q.length === 0) return false;
  return claims.some(c => {
    const held = content(claimOf(c));
    if (held.length === 0 || oneDenies(claimOf(quote), claimOf(c))) return false;
    const [inQuote, inClaim] = [words(claimOf(quote)), words(claimOf(c))];
    if (inQuote.length >= 3 && withStops(c).includes(withStops(quote))) return true;
    if (q.every(w => held.includes(w)) && names(c).every(n => inQuote.includes(n))) return true;
    return held.every(w => q.includes(w)) && names(quote).every(n => inClaim.includes(n));
  });
}

/**
 * The keystone said again with words before or after it: the sentence holds, on end, a whole sentence of the keystone
 * line or of a later line that said it again (Wall 18896 E 3), and brings no name that this line lacks. With a new name
 * it may carry a step of its own, and it is asked.
 */
export function holdsAKeystoneSentence(quote: string, ke: Pick<BadTestimonyKeystoneGrantsEntry, 'keystone_line' | 'later_restated_keystone_lines'>): boolean {
  const q = claimOf(quote);
  return [ke.keystone_line, ...(ke.later_restated_keystone_lines || []).map(r => r.line)].some(l => {
    const inLine = words(claimOf(l));
    return claimOf(l).split(/[.;!?](?:\s|$)|[()]/).some(k =>
      words(k).length >= 4 && content(k).length >= 2 && !oneDenies(q, k) && joined(q).includes(joined(k)) && names(quote).every(n => inLine.includes(n)));
  });
}

const same = (a: string, b: string): boolean => Boolean(joined(a).trim()) && joined(a) === joined(b);

export interface KeptLinesReading {
  status: 'NEED' | 'NO_NEED' | 'NOT_AGREED' | 'NOT_COMPLETE';
  /** One or two facts on the same person and the same house; one of them sorted LINE is enough. */
  facts: string[];
  person: string;
  /** The readers' statements that hold; `keystone` where it is the keystone or its conclusion as last said. */
  statements: Array<Quote & { line: string; keystone: boolean }>;
  /** Sentences affirmed in the last round, to be asked in the live question. */
  affirmed: Quote[];
  notes: string[];
}

/** What code settles from both replies. `isRow` says whether words are a row of the King James text in the row's own words. */
export function readKeptLines(params: {
  side: BadTestimonySide;
  keystone: BadTestimonyKeystoneGrantsEntry;
  linkClaims: string[];
  rounds: Rounds;
  replies: [KeptLinesReply | null, KeptLinesReply | null];
  isRow: (words: string) => boolean;
}): KeptLinesReading {
  const { side, keystone, rounds } = params;
  const notes: string[] = [];
  const none = (status: KeptLinesReading['status'], affirmed: Quote[] = []): KeptLinesReading => ({ status, facts: [], person: '', statements: [], affirmed, notes });
  const [c, d] = params.replies;
  if (!c || !d || missingFromKeptLines(c).length > 0 || missingFromKeptLines(d).length > 0) return none('NOT_COMPLETE');

  const last = lastRoundOf(side, rounds);
  const affirmed: Quote[] = [];
  for (const r of [c, d]) {
    const a = r.needs === 'NO' ? r.affirmed : null;
    if (!a) continue;
    const line = a.round === last ? wholeLineOf(a, rounds) : null;
    if (!line) notes.push(`${side}: the sentence given as affirmed was not found in the last round; not added: "${a.words}"`);
    else if (saysTheKeystone(a.words, keystone) || holdsAKeystoneSentence(a.words, keystone) || isDeclaredLink(a.words, params.linkClaims)) notes.push(`${side}: affirmed as its keystone or a declared link; not added: "${a.words}"`);
    else if (!affirmed.some(x => x.words === line)) affirmed.push({ round: a.round, words: line });
  }
  if (c.needs !== 'YES' && d.needs !== 'YES') return none('NO_NEED', affirmed);
  if (c.needs !== d.needs) return none('NOT_AGREED', affirmed);
  if (!same(c.person, d.person) || !same(c.of, d.of)) {
    notes.push(`${side}: the two readers name another person or another house; nothing entered.`);
    return none('NOT_AGREED');
  }
  if (oneDenies(c.fact, d.fact)) {
    notes.push(`${side}: one of the two facts denies and the other does not; nothing entered.`);
    return none('NOT_AGREED');
  }
  const statements: KeptLinesReading['statements'] = [];
  for (const r of [c, d]) {
    const found = r.statements.map(q => ({ ...q, line: ownKeys(side).includes(q.round) ? wholeLineOf(q, rounds) : null }));
    if (found.some(q => !q.line)) notes.push(`${side}: a statement was not found in its round; that reader's pair does not count.`);
    else if (found.some(q => quotesOtherSideWhole(q.line!, q.round, side, rounds))) notes.push(`${side}: a statement is the other side's words in quotation marks; that reader's pair does not count.`);
    else if (found.every(q => params.isRow(q.words))) notes.push(`${side}: both statements are rows in the rows' own words; that reader's pair does not count.`);
    else {
      for (const q of found) {
        if (!statements.some(s => s.line === q.line && s.words === q.words)) {
          statements.push({ round: q.round, words: q.words, line: q.line!, keystone: saysTheKeystone(q.words, keystone) });
        }
      }
    }
  }
  if (!statements.some(s => s.keystone) || !statements.some(s => !s.keystone)) {
    notes.push(`${side}: no statement is the keystone or its conclusion with another beside it; nothing entered.`);
    return none('NOT_AGREED');
  }
  return { status: 'NEED', facts: [...new Set([c.fact, d.fact])], person: c.person, statements, affirmed, notes };
}

/** One of the facts sorted LINE, with that person, by both sorters (Wall 18780 B 3). */
export const factSortedLine = (reading: KeptLinesReading, side: BadTestimonySide, sort: Order7SortState): string | null =>
  sort.facts.find(f =>
    f.side === side && f.agreed_line && reading.facts.includes(f.fact) &&
    [f.terra_c, f.terra_d].every(it => same(String(it?.person || ''), reading.person)))?.fact ?? null;

/** The lines that the live question must also read: the kept statements beside the keystone, and the affirmed sentences. */
export function linesToAdd(reading: KeptLinesReading, factStands: boolean, ke: BadTestimonyKeystoneGrantsEntry, firstNum: number): AddedLine[] {
  const onList = [
    ...ke.grants.map(g => g.quote),
    ...ke.other_side_called_grants.map(g => g.quote),
    ...ke.later_restated_keystone_lines.map(r => r.line),
  ].map(joined);
  const out: AddedLine[] = [];
  for (const q of [...(factStands ? reading.statements : []).filter(s => !s.keystone).map(s => ({ round: s.round, words: s.line })), ...reading.affirmed]) {
    if (onList.some(l => l.includes(joined(q.words)))) continue;
    onList.push(joined(q.words));
    out.push({ num: firstNum + out.length, round: q.round, quote: q.words });
  }
  return out;
}

/** The entry: a kept statement beside the keystone, on whose line both readers of the live question answer `grants` YES (Wall 18760 A 1). */
export function keptLinesEntered(params: {
  reading: KeptLinesReading;
  fact: string;
  replies: [KeptLinesReply, KeptLinesReply];
  keystone: BadTestimonyKeystoneGrantsEntry;
  candidateLines: AddedLine[];
  items: [Order7KeystoneItem[], Order7KeystoneItem[]];
  otherKeystoneRefs: Array<{ ref: string; key: string }>;
}): Order7JoinedLineRecord[] {
  const out: Order7JoinedLineRecord[] = [];
  for (const s of params.reading.statements.filter(x => !x.keystone)) {
    for (const cl of params.candidateLines.filter(l => l.round === s.round && joined(l.quote).includes(joined(s.words)))) {
      if (out.some(o => o.line_num === cl.num)) continue;
      const [c, d] = params.items.map(list => list.find(i => i.num === cl.num));
      if (![c, d].every(i => i?.grants === 'YES' && p4ReplyNamesPageLine(i.line, cl.quote) && hasValidOrder7Layers(i.layers, { allowNoRow: false }))) continue;
      const rows = [c, d].map(i => order7KeystoneRowsLaid(i!.layers, params.otherKeystoneRefs));
      if (rows.some(r => r.length === 0)) continue;
      out.push({
        side: params.keystone.side,
        keystone_id: params.keystone.keystone_id,
        line_num: cl.num,
        round: cl.round,
        line: cl.quote,
        row_ref: order7PrintedRow(rows[0], rows[1]),
        facts: [params.fact],
        terra_c_fact: params.fact,
        terra_d_fact: params.fact,
        terra_c_layers: params.replies[0].layers,
        terra_d_layers: params.replies[1].layers,
      });
    }
  }
  return out;
}

export const keystoneIsKnown = (ke: BadTestimonyKeystoneGrantsEntry): boolean =>
  ke.keystone_num > 0 && ke.keystone_line !== PART_A_KEYSTONE_NOT_FOUND_LABEL;
