/**
 * Work that ran one after the other and waited for results it never reads runs side by side (operator, 18:41 CST
 * 12-25; list Wall 19248, guards 19262 and 19263). Each wait has its own switch. No prompt, word or grade changes.
 */
const isOn = (name: string): boolean => /^(?:1|true|yes|on)$/i.test(String((globalThis as any).process?.env?.[name] ?? '').trim());

/** The audits of the judges' statements run at one time, not one judge after the other. */
export const auditsSideBySideEnabled = (): boolean => isOn('AUDITS_SIDE_BY_SIDE_ENABLED');
/** A judge goes on with the next part of its own sheet, without waiting for the other judges. */
export const judgeGoesOnWithPartsEnabled = (): boolean => isOn('JUDGE_GOES_ON_WITH_PARTS_ENABLED');
/** No part starts later than this after the start of its step; the longest part of the stored debates took 149 s. */
export const LAST_PART_START_MS = 500_000;
/** The grants of Rounds 2 and 3 run beside the first step of the dashboard readings of the same round. */
export const grantsBesideReadingsEnabled = (): boolean => isOn('GRANTS_BESIDE_READINGS_ENABLED');

/** What `after` holds beyond `before`, where `after` began as a copy of `before`. */
export const added = <T>(before: readonly T[] | null | undefined, after: readonly T[] | null | undefined): T[] =>
  (after || []).slice((before || []).length);

const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Two pieces of work began at `base`. Gives the record as if `second` had begun where `first` ended: what only one of
 * them changed is taken from it; a list both added to holds the additions of the first, then those of the second; a
 * record both wrote in is joined the same way, field by field. A list of names holds each name once.
 */
export function joined<T extends object>(base: T, first: T, second: T, once: readonly string[] = ['enforcer_seats_used']): T {
  const out = { ...first } as Record<string, unknown>;
  const b = base as Record<string, unknown>;
  for (const [k, v] of Object.entries(second)) {
    if (v === b[k]) continue;
    const f = out[k];
    if (f === b[k] || f == null) out[k] = v;
    else if (Array.isArray(f) && Array.isArray(v)) {
      out[k] = once.includes(k) ? [...f, ...v.filter(x => !f.includes(x))] : [...f, ...added(b[k] as unknown[] | undefined, v)];
    } else if (isPlainObject(f) && isPlainObject(v)) out[k] = joined((b[k] || {}) as object, f, v, once);
    else out[k] = v;
  }
  return out as T;
}
