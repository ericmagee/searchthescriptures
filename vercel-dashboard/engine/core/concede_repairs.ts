/**
 * Repairs of the answer to a concede: Wall 19376 B 1, B 3 and B 4, 19359 B 2 and C, 19361 B, 19363 A 2 and A 3, 19364.
 * Both sides alike. No vote is changed by anyone but the judge that gave it. One switch, off where it is not set.
 */
type Env = Record<string, string | undefined>;

export function concedeRepairsEnabled(env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.CONCEDE_REPAIRS_ENABLED ?? '').trim());
}

const AGREE_WITH_NO = 'An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.';
/** W4, Wall 19363 A 3; W1, 19364 A 3. */
export const AGREE_AFTER_A_REFUSAL =
  'After an OVERRIDE of yours was refused, an AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.';
/** The rule of the OVERRIDE as a judge or an enforcer reads it. */
export const overrideRuleNow = (text: string): string => (concedeRepairsEnabled() ? text.split(AGREE_WITH_NO).join(AGREE_AFTER_A_REFUSAL) : text);

/** NO in THE ACKNOWLEDGMENT with AGREE (19363 A 3): the two choices are W3's, Wall 19359 C. */
export const agreeWithNoLine = (id: string, nums: number[]): string =>
  `LINK ${id}: THE ACKNOWLEDGMENT answers NO on line${nums.length > 1 ? 's' : ''} ${nums.join(', ')}, and your answer to the concede is AGREE. Give your answer once more: OVERRIDE with the ground and its layers, or AGREE with the reason the entry is right.`;
