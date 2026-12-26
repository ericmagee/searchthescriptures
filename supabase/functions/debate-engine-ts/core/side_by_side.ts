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

/** What `after` holds beyond `before`, where `after` began as a copy of `before`. */
export const added = <T>(before: readonly T[] | null | undefined, after: readonly T[] | null | undefined): T[] =>
  (after || []).slice((before || []).length);
