/**
 * Work that ran one after the other and waited for results it never reads runs side by side (operator, 18:41 CST
 * 12-25; list Wall 19248, guards 19262 and 19263). Each wait has its own switch. No prompt, word or grade changes.
 */
const isOn = (name: string): boolean => /^(?:1|true|yes|on)$/i.test(String((globalThis as any).process?.env?.[name] ?? '').trim());

/** The audits of the judges' statements run at one time, not one judge after the other. */
export const auditsSideBySideEnabled = (): boolean => isOn('AUDITS_SIDE_BY_SIDE_ENABLED');

/** What `after` holds beyond `before`, where `after` began as a copy of `before`. */
export const added = <T>(before: readonly T[] | null | undefined, after: readonly T[] | null | undefined): T[] =>
  (after || []).slice((before || []).length);
