/**
 * The words that tell the Challenger how to narrow one entered line and not its whole link (Walls 21106 B, 21110, 21121).
 * The page of this side alone; the other side has its own file and its own setting.
 */
export const CURE_LINE_CHALLENGER =
  'To narrow an entered line, write THE ENTERED LINE, NARROWED TO: and then the line as it now stands. The heading C3: NARROWED TO: or LINK 3: NARROWED TO: narrows the whole of that link.';

export const cureLineChallengerEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CURE_LINE_CHALLENGER_ENABLED ?? '').trim());
