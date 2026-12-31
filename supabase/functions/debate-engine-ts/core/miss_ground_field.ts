/** The fields `miss_ground` and `rows_answered` of a "MISSES", kept with its layers so that they go wherever the grade goes. */
import { undecidedPressesFinalEnabled } from './undecided_switch.ts';

export interface MissGround {
  case: string;
  /** The words of the link that the press speaks to, or NONE where it speaks to none of them. */
  link_words?: string;
  press_words?: string;
  answer_words?: string;
  withdrawal?: string;
  not_shown?: string;
  /** The verses named in `rows_answered` with an answer beside them. */
  rows?: string[];
}
/** A "MISSES" that fails no link, with what its ground lacks. Read by both seats, so it stands in the file of neither. */
export interface GroundNotShown { id: string; verse: string; side: 'DEFENDER' | 'CHALLENGER'; lacks: string[]; /** The judge says that the press does not speak to this link: nothing is asked again. */ not_on_link?: boolean }
type EnvMap = Record<string, string | undefined>;
export const missGroundSwitchOn = (name: string, env?: EnvMap): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((env ?? ((globalThis as { process?: { env?: EnvMap } }).process?.env || {}))[name] ?? '').trim());
export const DEFENDER_MISS_GROUND_SWITCH = 'MISS_GROUND_DEFENDER_ENABLED';
export const CHALLENGER_MISS_GROUND_SWITCH = 'MISS_GROUND_CHALLENGER_ENABLED';

export const DEFENDER_BREAK_SHOWN_SWITCH = 'BREAK_BY_MEANING_DEFENDER_ENABLED';
export const CHALLENGER_BREAK_SHOWN_SWITCH = 'BREAK_BY_MEANING_CHALLENGER_ENABLED';

export const DEFENDER_OUTER_SINGLE_QUOTE_SWITCH = 'OUTER_SINGLE_QUOTE_STRIP_DEFENDER_ENABLED';
export const CHALLENGER_OUTER_SINGLE_QUOTE_SWITCH = 'OUTER_SINGLE_QUOTE_STRIP_CHALLENGER_ENABLED';

/** Whether leading and trailing single-quote marks are stripped from each word for that seat (Wall 22257, 2). */
export const outerSingleQuoteStripOn = (side: 'DEFENDER' | 'CHALLENGER' | undefined, env?: EnvMap): boolean =>
  side === 'DEFENDER'
    ? missGroundSwitchOn(DEFENDER_OUTER_SINGLE_QUOTE_SWITCH, env)
    : side === 'CHALLENGER'
      ? missGroundSwitchOn(CHALLENGER_OUTER_SINGLE_QUOTE_SWITCH, env)
      : false;

/**
 * Words of a text for quote matching (`core/stands_shown.ts`, `core/miss_ground.ts`). When the seat's setting is on,
 * single-quote marks come off the start and end of each word on both compared texts, never inside a word ("David's" stays).
 */
export function plainWords(s: unknown, side?: 'DEFENDER' | 'CHALLENGER'): string[] {
  const words = String(s ?? '')
    .replace(/[*_`[\]]+/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (!outerSingleQuoteStripOn(side)) return words;
  return words.map(w => w.replace(/^'+|'+$/g, '')).filter(Boolean);
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** The verses named in `rows_answered` with an answer beside them. */
const rowsAnsweredOf = (it: Record<string, unknown>): string[] =>
  (Array.isArray(it.rows_answered) ? it.rows_answered : []).flatMap(e => {
    const r = (e || {}) as Record<string, unknown>;
    if (!text(r.answer)) return [];
    return (Array.isArray(r.rows) ? r.rows : [r.rows]).map(text).filter(Boolean);
  });

/** Whether the rows of a break of that grade are read: by the switch of the seat whose link it breaks. */
export const breakRowsOn = (grade: unknown): boolean => {
  const side = /^(DEFENDER|CHALLENGER)_LINK_BROKEN$/.exec(text(grade).toUpperCase().replace(/[\s-]+/g, '_'))?.[1];
  return Boolean(side) && undecidedPressesFinalEnabled() && missGroundSwitchOn(side === 'DEFENDER' ? DEFENDER_BREAK_SHOWN_SWITCH : CHALLENGER_BREAK_SHOWN_SWITCH);
};

/** The same rows on a break, kept with its layers, where the check of the seat whose link it breaks is on (`break_shown_defender.ts`). `grade`: the one the entry ends on, named by the caller. */
export function withBreakRows<T>(layers: T | undefined, item: unknown, grade: string | null | undefined): T | undefined {
  const it = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
  if (!breakRowsOn(grade)) return layers;
  const rows_answered = rowsAnsweredOf(it);
  return rows_answered.length > 0 ? ({ ...(layers || {}), rows_answered } as T) : layers;
}

export function missGroundOf(item: unknown): MissGround | undefined {
  if (!item || typeof item !== 'object') return undefined;
  const it = item as Record<string, unknown>;
  const g = it.miss_ground;
  if (!g || typeof g !== 'object' || Array.isArray(g)) return undefined;
  const o = g as Record<string, unknown>;
  const rows = rowsAnsweredOf(it);
  const out: MissGround = { case: text(o.case).toUpperCase().replace(/^\(?[ABC]\)\s*/, '') };
  for (const k of ['link_words', 'press_words', 'answer_words', 'withdrawal', 'not_shown'] as const) if (text(o[k])) out[k] = text(o[k]);
  if (rows.length > 0) out.rows = rows;
  return out;
}

/** The seats whose check is on; each needs its own count of missed presses beside it (`missed_press_defender.ts`), and the `statement` that its words ask for. */
const SEATS: ReadonlyArray<[string, string, string]> = [
  ['DEFENDER', DEFENDER_MISS_GROUND_SWITCH, 'MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED'],
  ['CHALLENGER', CHALLENGER_MISS_GROUND_SWITCH, 'MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED'],
];
const seatsOn = (): string[] =>
  !undecidedPressesFinalEnabled() || !missGroundSwitchOn('DECISION_STATEMENTS_ENABLED') ? [] : SEATS.filter(([, own, count]) => missGroundSwitchOn(own) && missGroundSwitchOn(count)).map(([side]) => side);

/** Whether the ground of a "MISSES" is read for that seat. */
export const missGroundReadFor = (side: unknown): boolean => seatsOn().includes(text(side).toUpperCase());

/**
 * What a ground is read by, always named by the caller and never taken from the reply: the side of the press by the checklist, and the grade the entry ends on.
 * No grade means that the entry keeps the one on its sheet: what comes with it is held, and read there by the grade of the sheet.
 */
export interface EndsOn { side?: string | null; grade?: string | null }

/** The ground goes with the layers of its item. An item of a seat whose check is off, of no known side, or with another grade keeps none. */
export function withMissGround<T>(layers: T | undefined, item: unknown, on: EndsOn): T | undefined {
  const side = text(on.side).toUpperCase(), grade = text(on.grade);
  if (!side || (grade && !/^MISSES\b/i.test(grade)) || !seatsOn().includes(side)) return layers;
  const miss_ground = missGroundOf(item);
  return miss_ground ? ({ ...(layers || {}), miss_ground } as T) : layers;
}

type Kept = { miss_ground?: MissGround; rows_answered?: string[]; l1?: unknown; l2?: unknown; l3?: unknown; l4?: unknown };
/**
 * Where a judge is asked again and stays on its grade, what the return leaves out of the ground, or of the rows of a break, stands as it was given first; the
 * caller compares the grades. Every place that joins a reply to an earlier one uses this. `item`: the entry of the return, for rows given with no `miss_ground` beside them.
 */
export function groundKept<T>(was: T | null | undefined, now: T | undefined, item?: unknown): T | undefined {
  const first = (was || {}) as Kept, then = { ...(now || {}) } as Kept;
  const w = first.miss_ground, g = then.miss_ground;
  const broken = first.rows_answered || then.rows_answered;
  if (!w && !g && !broken) return now;
  const both = (a?: string[], b?: string[]): string[] => [...new Set([...(a || []), ...(b || []), ...rowsAnsweredOf((item || {}) as Record<string, unknown>)])];
  const bare = !(then.l1 || then.l2 || then.l3 || then.l4);
  if (bare) for (const k of ['l1', 'l2', 'l3', 'l4'] as const) if (first[k]) delete then[k]; // an empty layer takes no place of one given
  const kept = { ...(bare ? first : {}), ...then, ...(broken ? { rows_answered: both(first.rows_answered, then.rows_answered) } : {}) };
  if (!w && !g) return kept as T;
  const rows = both(w?.rows, g?.rows);
  const given = Object.fromEntries(Object.entries(g || {}).filter(([, v]) => v !== ''));
  const miss_ground = { case: '', ...(!g?.case || g.case === w?.case ? w : {}), ...given, ...(rows.length > 0 ? { rows } : {}) };
  return { ...kept, miss_ground } as T;
}

/** The same for an entry as the judge wrote it, before it is read into a sheet; the caller compares the grades. What it gives back is laid over the new entry. */
export function givenGroundKept(was: Record<string, unknown>, now: Record<string, unknown>): Record<string, unknown> {
  const ground = groundKept<Kept>({ miss_ground: missGroundOf(was) }, { miss_ground: missGroundOf(now) })?.miss_ground;
  const rows = new Map([was.rows_answered, now.rows_answered].flatMap(r => (Array.isArray(r) ? r : [])).map(e => [JSON.stringify(e), e]));
  return { ...(ground ? { miss_ground: ground } : {}), ...(rows.size > 0 ? { rows_answered: [...rows.values()] } : {}) };
}

/** The judge says that the press speaks to no words of its link (W3, Wall 20932 B 3). */
export const pressNotOnLink = (g: MissGround | undefined): boolean => /^\W*NONE\W*$/i.test(g?.link_words ?? '');

/** The ground as it stands on a sheet and beside the layers of the Central Enforcer, so that each reader sees what the "MISSES" rests on. */
export function missGroundText(g: MissGround | undefined): string {
  if (!g) return '';
  const quoted = (['link_words', 'press_words', 'answer_words', 'withdrawal', 'not_shown'] as const).filter(k => g[k]).map(k => `${k.replace('_', ' ')} "${g[k]}"`);
  return `GROUND OF THE MISS: ${[g.case, ...quoted, ...(g.rows?.length ? [`rows ${g.rows.join(', ')}`] : [])].filter(Boolean).join('; ')}`;
}

export const BREAK_ROWS_FORM = '"rows_answered":[{"rows":["Book Ch:V","Book Ch:V"],"answer":"<one sentence>"}]';

/** The two fields in a reply form; they stand on a "MISSES" alone. */
export const MISS_GROUND_FORM =
  '"miss_ground":{"link_words":"...","case":"NOT TAKEN UP|WITHDRAWN|NOT FOOTED","press_words":"...","answer_words":"...","withdrawal":"...","not_shown":"..."},"rows_answered":[{"rows":["Book Ch:V","Book Ch:V"],"answer":"<one sentence>"}]';
