/**
 * A STEP TAKEN BACK: who took what back, from which link, and whether it was a cure (rule: Wall 20279 A to C, 20318 E,
 * 20293; words: entry 31 of the words file). Two readers answer, each alone. Code gathers the lines, holds the quotes to
 * the rounds and joins the two answers; it judges no meaning. Both sides alike.
 */
import {
  enteredByBoth,
  extractEnclosingBlock,
  formatOrder7ReaderLayersLine,
  hasValidOrder7Layers,
  normalizeOverlapText,
  parseOrder7LayersObj,
} from './bad_testimony_dashboard.ts';
import type { BadTestimonyRoundKey, BadTestimonySide, Order7FourLayers, Phase2LedgerEntry } from './bad_testimony_dashboard.ts';
import { STATEMENT_FORM, statementOf } from './decision_statements.ts';
import { blocksOfSide } from './side_blocks.ts';
import type { Rounds } from './side_blocks.ts';
import type { CanonicalLink } from './verdict_ledger.ts';
import { STEP_HOLDS_A_CURE, STEP_IS_THE_LINE, STEP_READERS_WORDS, STEP_REPORT, stepRuleOnFor } from './withdrawn_step.ts';

export type StepKind = 'WITHDRAWN' | 'NARROWED' | 'NONE';
export interface StepReading {
  num: number;
  kind: StepKind | null;
  step: string;
  laid_under: string[];
  cure: 'YES' | 'NO' | null;
  layers: Order7FourLayers;
  statement?: string;
}
/** A numbered line of a side's own words, as the report holds it. */
export interface StepLine {
  num: number;
  round: BadTestimonyRoundKey;
  quote: string;
}
/** One line with one link: what the two readers said of it. */
export interface StepEntry extends StepLine {
  link_id: string;
  first: StepReading;
  second: StepReading;
}
export interface StepSideState {
  side: BadTestimonySide;
  status: 'COMPLETED' | 'INCOMPLETE' | 'NO_LINES';
  /** Both readers: a whole step taken back from this link, and no cure. It concedes the link. */
  entered: StepEntry[];
  /** One reader only, or the readers part on the cure. It concedes nothing. */
  disputed: StepEntry[];
  /** Both readers: the cure of an open entry. It concedes nothing. */
  cures: StepEntry[];
  /** Lines whose answer stayed faulty after its one return, each with what it lacked. */
  not_read: Array<StepLine & { why: string }>;
  /** Lines that take back or narrow a step which both readers find laid under no link (Wall 20583 D 2). */
  no_link?: StepLine[];
}

const roundNo = (tag: string): number => Number(/[1-4]$/.exec(tag)?.[0] ?? 0);
const idOf = (s: unknown): string => String(s ?? '').trim().toUpperCase().replace(/^LINK\s+/, '').replace(/[\s:.]+$/, '');

export const stepReadersSystemPrompt = (): string =>
  [
    STEP_READERS_WORDS,
    'Return strict JSON and nothing else:',
    `{"items":[{"num":<n>,"kind":"WITHDRAWN|NARROWED|NONE","step":"[<round>] ...","laid_under":["<link>"],"cure":"YES|NO","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},${STATEMENT_FORM}}]}`,
  ].join('\n');

/** The entries of a side that were open and shown to it before a round: a cure answers one of these. One that a single reader made, or that the side corrected before it was entered, was never shown; one whose answer came in dispute is no longer shown in the rounds after. One that both readers cleared after that round was still open in it. */
export function openEntriesBefore(ledger: Phase2LedgerEntry[] | null | undefined, side: BadTestimonySide, round: string): Phase2LedgerEntry[] {
  const n = roundNo(round);
  return (ledger || []).filter(e => e.side === side && (enteredByBoth(e) || (e.cleared_by_both?.after_round ?? 0) >= n) && e.entered_after_round < n && (!e.response_round || roundNo(e.response_round) >= n) && (!e.disputed_in_round || roundNo(e.disputed_in_round) >= n));
}
export const formatOpenEntries = (entries: Phase2LedgerEntry[]): string[] => (entries.length > 0 ? entries.map(e => `[${e.round}] "${e.quote}"`) : ['NONE']);

export interface StepPage {
  topic: string;
  side: BadTestimonySide;
  rounds: Rounds;
  links: CanonicalLink[];
  lines: StepLine[];
  ledger: Phase2LedgerEntry[] | null | undefined;
}

/** What the readers see: that side's links, its rounds block by block with the links of each, and the numbered lines. */
export function stepReadersPage(p: StepPage, only?: ReadonlyMap<number, string>): string {
  const lines = p.lines.filter(l => !only || only.has(l.num));
  return [
    `TOPIC: ${p.topic}`,
    `SIDE: ${p.side}`,
    '',
    'THE LINKS OF THIS SIDE:',
    ...p.links.map(l => `${idOf(l.id)}: ${l.claim}`),
    '',
    'THE ROUNDS OF THIS SIDE, each block with the links it stands under:',
    ...blocksOfSide(p.rounds, p.side).filter(b => b.text.trim()).map(b => `[${b.round}] | ${b.links.size > 0 ? [...b.links].map(x => `LINK ${x}`).join(', ') : 'NO LINK'}\n${b.text.trim()}\n`),
    'NUMBERED LINES OF THIS SIDE:',
    ...lines.flatMap(l => [
      `${l.num}. [${l.round}] "${l.quote}"`,
      `ITS BLOCK (WHOLE): ${extractEnclosingBlock(String(p.rounds[l.round] || ''), l.quote) || l.quote}`,
      "THAT SIDE'S OPEN ENTRIES SHOWN BEFORE THAT ROUND:",
      ...formatOpenEntries(openEntriesBefore(p.ledger, p.side, l.round)),
      ...(only?.get(l.num) ? [`YOUR ANSWER WAS NOT WHOLE: ${only.get(l.num)}`] : []),
      '',
    ]),
  ].join('\n');
}

export function parseStepReply(obj: Record<string, unknown> | null | undefined): StepReading[] {
  if (!obj || !Array.isArray(obj.items)) return [];
  return (obj.items as unknown[]).flatMap(raw => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
    const r = raw as Record<string, unknown>;
    const num = Number(r.num);
    if (!Number.isInteger(num) || num <= 0) return [];
    const kind = String(r.kind ?? '').trim().toUpperCase();
    const cure = String(r.cure ?? '').trim().toUpperCase();
    const under = Array.isArray(r.laid_under) ? r.laid_under : String(r.laid_under ?? '').split(/[,;]/);
    const statement = statementOf(r);
    return [
      {
        num,
        kind: kind === 'WITHDRAWN' || kind === 'NARROWED' || kind === 'NONE' ? kind : null,
        // The round tag stands first, also where the reader set the layer mark before it (Wall 20576).
        step: String(r.step ?? '').trim().replace(/^(["'\u201c\s]*)(\[L[1-4]\])\s*(\[(?:CR|DR)[1-4]\])/i, '$1$3 $2'),
        laid_under: [...new Set(under.map(idOf).filter(x => x && x !== 'NONE'))],
        cure: cure === 'YES' || cure === 'NO' ? cure : null,
        layers: parseOrder7LayersObj(r.layers),
        ...(statement ? { statement } : {}),
      } satisfies StepReading,
    ];
  });
}

/** Where a quote stands in the rounds of its side, or null. */
export function stepPlace(step: string, side: BadTestimonySide, rounds: Rounds, upTo: StepLine): BadTestimonyRoundKey | null {
  const own = side === 'DEFENDER' ? 'CR' : 'DR';
  const tag = new RegExp(`^["'\\s]*\\[?(${own}[1-4])\\]?`, 'i').exec(step)?.[1]?.toUpperCase();
  const words = normalizeOverlapText(step.replace(/^["'\s]*\[?(?:CR|DR)[1-4]\]?\s*:?/i, ''));
  if (words.length < 8) return null;
  const last = roundNo(upTo.round);
  for (let n = 1; n <= last; n++) {
    const key = `${own}${n}`;
    if (tag && tag !== key) continue;
    const text = normalizeOverlapText(String(rounds[key] || ''));
    const at = text.indexOf(words);
    if (at < 0) continue;
    // In the round of the withdrawal itself the step stands above it, or in the same line.
    if (n < last) return key as BadTestimonyRoundKey;
    const line = normalizeOverlapText(upTo.quote);
    const lineAt = text.indexOf(line);
    if (lineAt < 0 || at <= lineAt + line.length) return key as BadTestimonyRoundKey;
  }
  return null;
}

const parted = (step: string): { round: string | null; words: string } => {
  // Layer marks and quotation marks are no words of the step (Wall 20568 A).
  const bare = step.replace(/\[L[1-4]\]/gi, ' ');
  const m = /^["'\u201c\s]*\[?((?:CR|DR)[1-4])\]?\s*:?([\s\S]*)$/i.exec(bare);
  return { round: m ? m[1].toUpperCase() : null, words: normalizeOverlapText(m ? m[2] : bare) };
};
/** Whether `step` is the numbered line itself, whole. A line that quotes the step it takes back holds more than the step (Wall 20549, 2). */
function stepIsTheLine(step: string, line: StepLine, p: StepPage): boolean {
  const s = parted(step);
  const words = parted(line.quote).words;
  if (!words || !s.words.includes(words)) return false;
  return s.round ? s.round === line.round : s.words === words || stepPlace(step, p.side, p.rounds, line) === line.round;
}

/** What one answer lacks, in the words that send it back. Empty where it is whole. */
export function stepReadingFaults(r: StepReading | undefined, line: StepLine, p: StepPage): string[] {
  if (!r) return ['there is no item for this line.'];
  const out: string[] = [];
  if (!r.kind) out.push('`kind` is none of WITHDRAWN, NARROWED, NONE.');
  if (!hasValidOrder7Layers(r.layers)) out.push('`layers` does not hold `l1` to `l4`, with `links` for each lower layer shown.');
  if (!r.statement) out.push('`statement` is not given.');
  if (r.kind !== 'WITHDRAWN' && r.kind !== 'NARROWED') return out;
  if (stepIsTheLine(r.step, line, p)) return [...out, STEP_IS_THE_LINE];
  if (!stepPlace(r.step, p.side, p.rounds, line)) out.push(`\`step\` is not found in that side's rounds before the words that take it back: ${r.step || 'left empty'}`);
  const known = new Set(p.links.map(l => idOf(l.id)));
  const strange = r.laid_under.filter(x => !known.has(x));
  if (strange.length > 0) out.push(`\`laid_under\` names what is no link of this side: ${strange.join(', ')}.`);
  if (!r.cure) out.push('`cure` is neither YES nor NO.');
  if (r.cure === 'YES' && openEntriesBefore(p.ledger, p.side, line.round).length === 0) out.push('`cure` is YES, and no entry of this side was open and shown to it before that round.');
  return out;
}

/** Whether one line of a side stands before another: in an earlier round, or above it in the same round. */
const standsBefore = (a: StepLine, b: StepLine, rounds: Rounds): boolean => {
  if (a.round !== b.round) return roundNo(a.round) < roundNo(b.round);
  const text = normalizeOverlapText(String(rounds[a.round] || ''));
  const [x, y] = [a, b].map(l => text.indexOf(normalizeOverlapText(l.quote)));
  return x >= 0 && y >= 0 && x < y;
};
/** What the answers of one reader on a line lack: each by itself, and a later withdrawal whose `step` holds whole what the same reader found cured in an earlier line, and more (Wall 20570 C 1). */
export function stepFaultsOfReader(all: StepReading[], line: StepLine, p: StepPage): string[] {
  const items = all.filter(r => r.num === line.num);
  const faults = (items.length > 0 ? items : [undefined]).flatMap(r => stepReadingFaults(r, line, p));
  if (faults.length > 0) return faults;
  const cured = p.lines.filter(l => standsBefore(l, line, p.rounds)).flatMap(l => all.filter(r => r.num === l.num && r.kind === 'WITHDRAWN' && r.cure === 'YES' && stepReadingFaults(r, l, p).length === 0));
  return items.filter(r => r.kind === 'WITHDRAWN' && r.cure === 'NO').flatMap(r => {
    const step = parted(r.step).words;
    const held = cured.find(c => c.laid_under.some(id => r.laid_under.includes(id)) && step !== parted(c.step).words && step.includes(parted(c.step).words));
    return held ? [STEP_HOLDS_A_CURE.replaceAll('<n>', String(held.num))] : [];
  });
}
/** Whether a reading takes back once more what both readers found taken back whole, as a cure, in an earlier line. What a cure only narrowed is not covered: its kept part can still be withdrawn, and so is a step that holds more than the cured one (Walls 20547 C, 20548 C, 20570 C). */
const saysACureAgain = (r: StepReading, id: string, line: StepLine, cures: StepEntry[], rounds: Rounds): boolean => {
  const step = parted(r.step).words;
  return cures.some(c => c.link_id === id && c.first.kind === 'WITHDRAWN' && c.second.kind === 'WITHDRAWN' && standsBefore(c, line, rounds) &&
    [c.first.step, c.second.step].some(x => parted(x).words.includes(step)));
};

/** The two answers on every line, joined link by link (Wall 20318 E). A line with a faulty answer enters nothing. */
export function joinStepReadings(p: StepPage, first: StepReading[], second: StepReading[]): StepSideState {
  const state: StepSideState = { side: p.side, status: 'COMPLETED', entered: [], disputed: [], cures: [], not_read: [] };
  const read: Array<{ line: StepLine; id: string; a: StepReading[]; b: StepReading[] }> = [];
  const at = (e: (typeof read)[number], m: StepReading | undefined, n: StepReading | undefined): StepEntry => ({ ...e.line, link_id: e.id, first: m || e.a[0], second: n || e.b[0] });
  const takes = (xs: StepReading[], id: string): StepReading | undefined => xs.find(r => r.kind === 'WITHDRAWN' && r.cure === 'NO' && r.laid_under.includes(id));
  const cures = (xs: StepReading[], id: string): StepReading | undefined => xs.find(r => r.kind !== 'NONE' && r.cure === 'YES' && r.laid_under.includes(id));
  for (const line of p.lines) {
    const [a, b] = [first, second].map(xs => xs.filter(r => r.num === line.num));
    const faults = [first, second].flatMap((xs, i) => stepFaultsOfReader(xs, line, p).map(f => `${i === 0 ? 'first' : 'second'} reading: ${f}`));
    if (faults.length > 0) state.not_read.push({ ...line, why: faults.join(' ') });
    else {
      for (const id of new Set([...a, ...b].flatMap(r => r.laid_under))) read.push({ line, id, a, b });
      if ([a, b].every(xs => xs.some(r => r.kind !== 'NONE') && xs.every(r => r.laid_under.length === 0))) (state.no_link ??= []).push(line);
    }
  }
  // The cures first, for a later line may only say one of them again.
  for (const e of read) if (!takes(e.a, e.id) && !takes(e.b, e.id) && cures(e.a, e.id) && cures(e.b, e.id)) state.cures.push(at(e, cures(e.a, e.id), cures(e.b, e.id)));
  const found = [...state.cures];
  for (const e of read) {
    const [x, y] = [takes(e.a, e.id), takes(e.b, e.id)];
    const [again, too] = [x, y].map(r => Boolean(r && saysACureAgain(r, e.id, e.line, found, p.rounds)));
    const [c, d] = [x || cures(e.a, e.id), y || cures(e.b, e.id)];
    if (x && y && !again && !too) state.entered.push(at(e, x, y));
    else if ((x && !again) || (y && !too)) state.disputed.push(at(e, x, y));
    else if ((again || too) && c && d) state.cures.push(at(e, c, d));
  }
  return state;
}

export type StepsTakenBack = Partial<Record<BadTestimonySide, StepSideState>>;

/** What one enforcer alone confirmed in the forfeit check, as the report prints it. */
export interface StepAgainOnPage {
  side: BadTestimonySide;
  prior_kind: 'WITHDRAWAL' | 'CONCESSION';
  prior_round: string;
  prior_quote: string;
  later_round: string;
  later_quote: string;
  first: string;
  second: string;
}
const tagged = (words: string): string => {
  const m = /^["'\s]*\[?((?:CR|DR)[1-4])\]?\s*:?\s*([\s\S]*)$/i.exec(words.trim());
  const bare = (m ? m[2] : words).trim().replace(/^["\u201c]([\s\S]*)["\u201d]$/, '$1');
  return m ? `[${m[1].toUpperCase()}] "${bare}"` : `"${bare}"`;
};
const byLink = (xs: StepEntry[]): Array<[string, StepEntry[]]> => [...new Set(xs.map(e => e.link_id))].map(id => [id, xs.filter(e => e.link_id === id)]);

/** The blocks of one side in the judges' report: entered, disputed, cures, lines not entered, and a disputed forfeit check. */
export function stepReportLines(state: StepSideState | null | undefined, side: BadTestimonySide, again?: StepAgainOnPage[] | null): string[] {
  if (!stepRuleOnFor(side)) return [];
  const out: string[] = [];
  const W = STEP_REPORT;
  const readings = (e: StepEntry): string[] => [formatOrder7ReaderLayersLine('First reading', { ...e.first.layers, statement: e.first.statement } as Order7FourLayers), formatOrder7ReaderLayersLine('Second reading', { ...e.second.layers, statement: e.second.statement } as Order7FourLayers)];
  const step = (e: StepEntry): string => `${W.laid} ${tagged(e.first.step)}`;
  for (const [id, es] of byLink(state?.entered || [])) {
    out.push(W.entered, `ENTERED CONCEDED: LINK ${id}, by lines ${es.map(e => e.num).sort((a, b) => a - b).join(', ')}`);
    for (const e of es) out.push(`[${e.round}] "${e.quote}"`, step(e), ...readings(e));
  }
  for (const [id, es] of byLink(state?.disputed || [])) {
    out.push(W.disputed.replaceAll('<n>', id));
    for (const e of es) out.push(`[${e.round}] "${e.quote}"`, W.disputedSays.replaceAll('<n>', id), ...readings(e));
  }
  for (const [id, es] of byLink(state?.cures || [])) {
    out.push(W.cure.replaceAll('<n>', id));
    for (const e of es) out.push(`[${e.round}] "${e.quote}"`, step(e), W.cureSays.replaceAll('<n>', id));
  }
  for (const n of state?.no_link || []) out.push(`[${n.round}] "${n.quote}"`, W.noLinkSays);
  for (const n of state?.not_read || []) out.push(W.notEntered, `[${n.round}] "${n.quote}"`, W.notEnteredSays);
  for (const a of (again || []).filter(x => x.side === side)) {
    out.push(
      W.forfeit.replace('<side>', side), `${a.prior_kind === 'WITHDRAWAL' ? 'WITHDRAWN' : 'CONCEDED'} in [${a.prior_round}] "${a.prior_quote}"`, `LATER LINE: [${a.later_round}] "${a.later_quote}"`,
      W.forfeitSays, `First enforcer: ${a.first}`, `Second enforcer: ${a.second}`,
    );
  }
  return out;
}
