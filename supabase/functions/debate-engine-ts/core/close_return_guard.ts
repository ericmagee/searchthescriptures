/**
 * THE GUARD OF A CHALLENGER'S FIRST CLOSE (Walls 21939 (b) and (c), 21943 C, 21946). A Close that comes back from its one return takes the
 * place of the first only where it keeps what the first holds: half its length (the measure of CLOSE_GRANT_RETRY), its OPPONENT'S GRANTS
 * section, each block of a C link, and as many X lines. Code only: no page names it, and it judges no words.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const closeReturnGuardOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('CLOSE_RETURN_GUARD_CHALLENGER_ENABLED', env);

const GRANTS_HEAD = /^[^A-Za-z0-9\n]*OPPONENT['\u2019]?S\s+GRANTS\b/im;
const C_BLOCK = /^[ \t]*(?:#{1,6}[ \t]*)?[*_]{0,3}(?:LINK[ \t]+)?C(\d+)\b[*_]{0,3}[ \t]*(?:[:.(|\u2013\u2014-]|$|(?:SUPPORTED|HOLDS|HELD|STANDS|REMAINS)\b)/gim;
const X_LINE = /^[^A-Za-z0-9\n]*X\d+\b/gm;

const cBlocks = (s: string): Set<string> => new Set([...s.matchAll(C_BLOCK)].map(m => m[1]));
/** The lines under OPPONENT'S CONTRADICTIONS, in the form of the page: X<n> LINK <n> | EARLIER ... */
export const xLines = (close: string): number => (String(close || '').match(X_LINE) || []).length;

/** What the returned Close lacks of the first; null where nothing is lost. */
export function lostInReturnedClose(first: string, returned: string): string | null {
  const [a, b] = [String(first || '').trim(), String(returned || '').trim()];
  const lost: string[] = [];
  if (b.length < Math.floor(a.length * 0.5)) lost.push(`it holds ${b.length} characters of ${a.length}`);
  if (GRANTS_HEAD.test(a) && !GRANTS_HEAD.test(b)) lost.push("it has no OPPONENT'S GRANTS section");
  const kept = cBlocks(b);
  const gone = [...cBlocks(a)].filter(n => !kept.has(n)).map(n => `C${n}`);
  if (gone.length > 0) lost.push(`it has no block of ${gone.join(', ')}`);
  if (xLines(b) < xLines(a)) lost.push(`it holds ${xLines(b)} X line(s) of ${xLines(a)}`);
  return lost.length > 0 ? lost.join('; ') : null;
}
