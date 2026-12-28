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
/** The keystone readings after Round 4 run beside the first dashboard readings of that round; the result waits for its place. */
export const keystoneBesideReadingsEnabled = (): boolean => isOn('KEYSTONE_BESIDE_READINGS_ENABLED');

/** The last dashboard reading begins right after the last close, beside the steps that come before the panel. */
export const lastReadingAfterCloseEnabled = (): boolean => isOn('LAST_READING_AFTER_CLOSE_ENABLED');
/** A note that a judge's statement was not audited in full stays in the record and leaves the pages the models read. */
export const auditNotesOffPagesEnabled = (): boolean => isOn('AUDIT_NOTES_OFF_PAGES_ENABLED');
/**
 * The Central Enforcer reads beside the parts of the judges' sheets; its result waits for its own step. Only where the
 * notes of the audits stay off its page: a note written after the early reading would change the page and cost a second.
 */
export const centralEnforcerReadsEarlyEnabled = (): boolean => isOn('CENTRAL_ENFORCER_READS_EARLY_ENABLED') && auditNotesOffPagesEnabled();
/** Every note that names the judge of an audit, in each form in which one is written (Walls 19340 D 1, 19344 A 1). */
const AUDIT_NOTE_RE = /^\s*P6\s+(?:\S+\s+)?AUDIT\b|\b(?:PANEL|PHASE2)_P6_AUDIT/i;
/** The notes a page shows: all but those that name the judge of an audit. */
export const notesForPage = (notes: readonly string[] | null | undefined): string[] =>
  (notes || []).filter(n => !(auditNotesOffPagesEnabled() && AUDIT_NOTE_RE.test(String(n || ''))));

/** What `after` holds beyond `before`, where `after` began as a copy of `before`. */
export const added = <T>(before: readonly T[] | null | undefined, after: readonly T[] | null | undefined): T[] =>
  (after || []).slice((before || []).length);

const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** What a piece of work changed: a field set or taken out, lines put after a list, or the same inside a record. */
export type Change = { set: unknown } | { drop: true } | { add: unknown[] } | { in: Record<string, Change> };
export type Changes = Record<string, Change>;

/** What `after` changed in `base`; `after` began as a copy of it. */
export function changesOf(base: object | null | undefined, after: object, leaveOut: readonly string[] = []): Changes {
  const b = (base || {}) as Record<string, unknown>;
  const a = after as Record<string, unknown>;
  const out: Changes = {};
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    const [was, is] = [b[k], a[k]];
    if (is === was || leaveOut.includes(k)) continue;
    if (is === undefined) out[k] = { drop: true };
    else if (Array.isArray(is) && (was == null || Array.isArray(was)) && ((was as unknown[]) || []).every((x, i) => x === is[i])) out[k] = { add: added(was as unknown[], is) };
    else if (isPlainObject(is) && (was == null || isPlainObject(was))) out[k] = { in: changesOf(was as object, is) };
    else out[k] = { set: is };
  }
  return out;
}

/** The record with these changes made in it, as if the work had begun here. A list of names holds each name once. */
export function withChanges<T extends object>(record: T, changes: Changes, once: readonly string[] = ['enforcer_seats_used']): T {
  const out = { ...record } as Record<string, unknown>;
  for (const [k, c] of Object.entries(changes)) {
    const have = out[k];
    if ('drop' in c) delete out[k];
    else if ('add' in c) {
      const list = Array.isArray(have) ? have : [];
      out[k] = [...list, ...(once.includes(k) ? c.add.filter(x => !list.includes(x)) : c.add)];
    } else if ('in' in c) out[k] = withChanges(isPlainObject(have) ? have : {}, c.in, once);
    else out[k] = c.set;
  }
  return out as T;
}

/** Two pieces of work began at `base`: the record as if `second` had begun where `first` ended. */
export const joined = <T extends object>(base: T, first: T, second: T, once?: readonly string[]): T =>
  withChanges(first, changesOf(base, second), once);
