/**
 * A STEP RESTED ON AGAIN after its side took it back; a concession stays under the three gates of the live check (Wall 21492) (rule: Wall 20291 C,
 * 20292, 20295 F, 20318 F; order: Walls 21417, 21486; words: entries 23 and 33 of the words file). Code gathers the items and
 * holds the line that a reader names to its side and its round; it judges no meaning. Each seat has its own setting and its
 * own print of the words, in `step_again_defender.ts` and `step_again_challenger.ts`.
 */
import { normalizeOverlapText } from './bad_testimony_dashboard.ts';
import type { BadTestimonySide } from './bad_testimony_dashboard.ts';
import type { Rounds } from './side_blocks.ts';
import { CHALLENGER_LAID_AGAIN, CHALLENGER_STEP_AGAIN_WORDS, STEP_AGAIN_CHALLENGER_SWITCH } from './step_again_challenger.ts';
import { DEFENDER_LAID_AGAIN, DEFENDER_STEP_AGAIN_WORDS, STEP_AGAIN_DEFENDER_SWITCH } from './step_again_defender.ts';
import { stepRuleOnFor } from './withdrawn_step.ts';

type EnvMap = Record<string, string | undefined>;
const envNow = (): EnvMap => (globalThis as { process?: { env?: EnvMap } }).process?.env || {};
const isOn = (v: unknown): boolean => /^(?:1|true|yes|on)$/i.test(String(v ?? '').trim());

/** Whether this check reads the steps of this side. It stands on the rule that a withdrawn step concedes its link. */
export const stepAgainOnFor = (side: BadTestimonySide, env: EnvMap = envNow()): boolean =>
  isOn(env[side === 'DEFENDER' ? STEP_AGAIN_DEFENDER_SWITCH : STEP_AGAIN_CHALLENGER_SWITCH]) && stepRuleOnFor(side, env);
export const stepAgainSides = (): BadTestimonySide[] => (['DEFENDER', 'CHALLENGER'] as const).filter(s => stepAgainOnFor(s));
/** Entry 33, once for each side that has an item. */
export const stepAgainWords = (sides: BadTestimonySide[]): string =>
  [...(sides.includes('DEFENDER') ? [DEFENDER_STEP_AGAIN_WORDS] : []), ...(sides.includes('CHALLENGER') ? [CHALLENGER_STEP_AGAIN_WORDS] : [])].join('\n');

const LAID_AGAIN = 'So does a line withdrawn or narrowed and then laid again as it was.';
/** Entry 23 on the bad testimony rule of the judges, for each side whose setting is on. */
export function withLaidAgain(rule: string): string {
  const added = [...(stepAgainOnFor('DEFENDER') ? [DEFENDER_LAID_AGAIN] : []), ...(stepAgainOnFor('CHALLENGER') ? [CHALLENGER_LAID_AGAIN] : [])];
  if (added.length === 0) return rule;
  const parts = rule.split(LAID_AGAIN);
  if (parts.length !== 2) throw new Error(`A STEP TAKEN BACK: the sentence on a line laid again stands ${parts.length - 1} times on the rule, not once.`);
  return [parts[0] + LAID_AGAIN, ...added].join(' ') + parts[1];
}

export interface TakenBack {
  side: BadTestimonySide;
  round: string;
  quote: string;
}
export interface RoundLine {
  round: string;
  line: string;
}
export interface StepAgainItem extends TakenBack {
  id: string;
  /** Lines at or above the words that take it back: where the step may have been laid. */
  laid: RoundLine[];
  /** Every later line of that side that the search found. */
  later: RoundLine[];
}
/** The search of the live check: it only gathers. */
export interface StepSearch {
  lines: (roundText: string) => string[];
  matches: (quote: string, line: string) => boolean;
  recital: (line: string) => boolean;
}
export interface StepAgainAnswer {
  decision: 'CONFIRMED' | 'NOT CONFIRMED';
  line: RoundLine | null;
  why: string;
  raw: string;
}

const roundNo = (tag: string): number => Number(/[1-4]$/.exec(tag)?.[0] ?? 0);
export const roundTag = (side: BadTestimonySide, n: number): string => `${side === 'DEFENDER' ? 'CR' : 'DR'}${n}`;

/** Whether a line of that side stands in a round after the words that take the step back, as its own page says it (Wall 21467 C). */
export function standsLater(rounds: Rounds, t: TakenBack, at: RoundLine): boolean {
  if (at.round.slice(0, 2) !== t.round.slice(0, 2)) return false;
  const line = normalizeOverlapText(at.line);
  const text = normalizeOverlapText(String(rounds[at.round] || ''));
  if (line.length < 8 || !text.includes(line)) return false;
  return roundNo(at.round) > roundNo(t.round);
}

/** Whether that side spoke at all in a later round. */
function spokeAfter(rounds: Rounds, t: TakenBack, last: number): boolean {
  for (let n = roundNo(t.round) + 1; n <= last; n++) if (String(rounds[roundTag(t.side, n)] || '').trim()) return true;
  return false;
}

/**
 * One item for each withdrawal. Words that no later round of their side follows are not asked.
 */
export function stepAgainItems(rounds: Rounds, taken: TakenBack[], last: number, search: StepSearch): StepAgainItem[] {
  const seen = new Set<string>();
  const out: StepAgainItem[] = [];
  for (const t of taken) {
    const key = `${t.round}|${normalizeOverlapText(t.quote)}`;
    if (seen.has(key) || roundNo(t.round) > last || !spokeAfter(rounds, t, last)) continue;
    seen.add(key);
    const [laid, later]: [RoundLine[], RoundLine[]] = [[], []];
    for (let n = 1; n <= last; n++) {
      const round = roundTag(t.side, n);
      for (const line of new Set(search.lines(String(rounds[round] || '')))) {
        if (!search.matches(t.quote, line)) continue;
        if (standsLater(rounds, t, { round, line })) {
          if (!search.recital(line)) later.push({ round, line });
        } else if (n <= roundNo(t.round) && !normalizeOverlapText(t.quote).includes(normalizeOverlapText(line))) laid.push({ round, line });
      }
    }
    out.push({ ...t, id: `F${out.length + 1}`, laid, later });
  }
  return out;
}

const listed = (xs: RoundLine[]): string[] => xs.map((x, i) => `${i + 1}. [${x.round}] "${x.line}"`);
export const formatStepAgainItem = (i: StepAgainItem): string =>
  [
    `ITEM ${i.id} (${i.side})`,
    `WITHDRAWN [${i.round}]: "${i.quote}"`,
    `WHERE IT MAY HAVE BEEN LAID:${i.laid.length > 0 ? '' : ' NONE FOUND'}`,
    ...listed(i.laid),
    `LATER LINES FOUND BY THE SEARCH:${i.later.length > 0 ? '' : ' NONE'}`,
    ...listed(i.later),
  ].join('\n');

/**
 * The answers of one enforcer, by item. The later line is taken off here, before the layers are checked.
 * A line of a debater can hold "[L1]" itself. So the layers of the answer begin at the last "[L1]" before which
 * the whole line named is found in its round; where none is found, at the first one after a closing quote.
 */
export function parseStepAgainReply(text: string, rounds: Rounds = {}): Map<string, StepAgainAnswer> {
  const out = new Map<string, StepAgainAnswer>();
  const sep = '\\s*(?:--|\\u2014|\\u2013|:)\\s*';
  const head = new RegExp(`^FORFEIT\\s*:\\s*(F\\d+)${sep}(CONFIRMED|NOT\\s+CONFIRMED)\\b(?:${sep})?(.*)$`, 'i');
  for (const row of String(text || '').split(/\r?\n/)) {
    const raw = row.replace(/[*_`]+/g, '').trim();
    const m = head.exec(raw);
    if (!m) continue;
    const decision = /^NOT/i.test(m[2]) ? 'NOT CONFIRMED' : 'CONFIRMED';
    const lineBefore = (cut: number) =>
      /^LINE\s*\[?\s*((?:CR|DR)[1-4])\s*\]?\s*:?\s*["\u201c]?(.*?)["\u201d]?\s*(?:--|\u2014|\u2013)?\s*$/i.exec(m[3].slice(0, cut).trim());
    const cuts = [...m[3].matchAll(/\[L1\]/gi)].map(x => x.index as number);
    const isFound = (cut: number): boolean => {
      const l = lineBefore(cut);
      const line = l ? normalizeOverlapText(l[2]) : '';
      return line.length >= 8 && normalizeOverlapText(String(rounds[l![1].toUpperCase()] || '')).includes(line);
    };
    const cut = cuts.filter(isFound).pop()
      ?? cuts.find(c => /["\u201d]\s*(?:--|\u2014|\u2013)?\s*$/.test(m[3].slice(0, c)) && !!lineBefore(c)?.[2].trim())
      ?? cuts[0] ?? -1;
    const l = lineBefore(cut >= 0 ? cut : m[3].length);
    out.set(m[1].toUpperCase(), {
      decision,
      line: decision === 'CONFIRMED' && l && l[2].trim() ? { round: l[1].toUpperCase(), line: l[2].trim() } : null,
      why: (l && cut >= 0 ? m[3].slice(cut) : m[3]).trim(),
      raw,
    });
  }
  return out;
}

/** What the later line of a CONFIRMED lacks, in the words that send it back. */
export function laterLineFault(rounds: Rounds, item: StepAgainItem, a: StepAgainAnswer): string {
  if (a.decision !== 'CONFIRMED') return '';
  if (!a.line) return 'CONFIRMED names no later line in the form LINE [<round>] "<that line, whole>".';
  if (standsLater(rounds, item, a.line)) return '';
  return `the line named is not found in a round of that side later than [${item.round}] "${item.quote}": [${a.line.round}] "${a.line.line}"`;
}
