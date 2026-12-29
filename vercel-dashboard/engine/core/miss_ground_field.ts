/** The fields `miss_ground` and `rows_answered` of a "MISSES", kept with its layers so that they go wherever the grade goes. Imports nothing. */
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
type EnvMap = Record<string, string | undefined>;
export const missGroundSwitchOn = (name: string, env?: EnvMap): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((env ?? ((globalThis as { process?: { env?: EnvMap } }).process?.env || {}))[name] ?? '').trim());
export const DEFENDER_MISS_GROUND_SWITCH = 'MISS_GROUND_DEFENDER_ENABLED';
export const CHALLENGER_MISS_GROUND_SWITCH = 'MISS_GROUND_CHALLENGER_ENABLED';

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function missGroundOf(item: unknown): MissGround | undefined {
  if (!item || typeof item !== 'object') return undefined;
  const it = item as Record<string, unknown>;
  const g = it.miss_ground;
  if (!g || typeof g !== 'object' || Array.isArray(g)) return undefined;
  const o = g as Record<string, unknown>;
  const rows = (Array.isArray(it.rows_answered) ? it.rows_answered : []).flatMap(e => {
    const r = (e || {}) as Record<string, unknown>;
    if (!text(r.answer)) return [];
    return (Array.isArray(r.rows) ? r.rows : [r.rows]).map(text).filter(Boolean);
  });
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
const seatsOn = (): string[] => SEATS.filter(([, own, count]) => missGroundSwitchOn(own) && missGroundSwitchOn(count) && missGroundSwitchOn('DECISION_STATEMENTS_ENABLED')).map(([side]) => side);

/** The ground goes with the layers of its item. An item of a seat whose check is off keeps none; an item that names no side keeps it where a seat's check is on. */
export function withMissGround<T>(layers: T | undefined, item: unknown): T | undefined {
  const on = seatsOn();
  const side = text((item as { side?: unknown } | null)?.side).toUpperCase();
  if (on.length === 0 || (side && !on.includes(side))) return layers;
  const miss_ground = missGroundOf(item);
  return miss_ground ? ({ ...(layers || {}), miss_ground } as T) : layers;
}

/** The judge says that the press speaks to no words of its link (W3, Wall 20932 B 3). */
export const pressNotOnLink = (g: MissGround | undefined): boolean => /^\W*NONE\W*$/i.test(g?.link_words ?? '');

/** The ground as it stands on a sheet and beside the layers of the Central Enforcer, so that each reader sees what the "MISSES" rests on. */
export function missGroundText(g: MissGround | undefined): string {
  if (!g) return '';
  const quoted = (['link_words', 'press_words', 'answer_words', 'withdrawal', 'not_shown'] as const).filter(k => g[k]).map(k => `${k.replace('_', ' ')} "${g[k]}"`);
  return `GROUND OF THE MISS: ${[g.case, ...quoted, ...(g.rows?.length ? [`rows ${g.rows.join(', ')}`] : [])].filter(Boolean).join('; ')}`;
}

/** The two fields in a reply form; they stand on a "MISSES" alone. */
export const MISS_GROUND_FORM =
  '"miss_ground":{"link_words":"...","case":"NOT TAKEN UP|WITHDRAWN|NOT FOOTED","press_words":"...","answer_words":"...","withdrawal":"...","not_shown":"..."},"rows_answered":[{"rows":["Book Ch:V","Book Ch:V"],"answer":"<one sentence>"}]';
