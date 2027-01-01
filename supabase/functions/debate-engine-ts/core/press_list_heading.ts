/**
 * ONE shared shape-based press-list heading reader (BUG-TS94-1, Wall 22319).
 *
 * A press-list heading is read by its shape, not by one spelling: a line of its own
 * carrying a word near UNSUPPORTED, then L4, then PREMISES. Challenger ([DR2], pressing
 * Defender links) and Defender ([CR3], pressing Challenger links) keep their own paths
 * and their own switches in vercel-dashboard/lib/working_builds.ts.
 */

type EnvMap = Record<string, string | undefined>;
const isOn = (name: string, env?: EnvMap): boolean =>
  /^(?:1|true|yes|on)$/i.test(
    String((env ?? (globalThis as { process?: { env?: EnvMap } }).process?.env)?.[name] ?? '').trim(),
  );

/** Side that writes the press list: CHALLENGER writes [DR2], DEFENDER writes [CR3]. */
export type PressListLister = 'CHALLENGER' | 'DEFENDER';

export const pressListHeadingOn = (lister: PressListLister, env?: EnvMap): boolean =>
  isOn(
    lister === 'DEFENDER' ? 'PRESS_HEADING_SHAPE_DEFENDER_ENABLED' : 'PRESS_HEADING_SHAPE_CHALLENGER_ENABLED',
    env,
  );

/** Optimal string alignment (Damerau-Levenshtein) distance for short single words. */
function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = best;
    }
  }
  return dp[m][n];
}

/** True when `word` is UNSUPPORTED or a typo within Damerau-Levenshtein distance <= 2 starting with U. */
export function isNearUnsupportedWord(word: string): boolean {
  const w = String(word || '').trim().toUpperCase();
  if (w === 'UNSUPPORTED') return true;
  if (!w.startsWith('U') || w.length < 8 || w.length > 14) return false;
  return damerauLevenshtein(w, 'UNSUPPORTED') <= 2;
}

const LEGACY_DR2_RE = /UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi;
const LEGACY_CR3_RE = /CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi;
const LEGACY_ANY_RE = /(?:CHALLENGER.{0,2}S\s+)?UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi;

const HEADING_SHAPE_RE =
  /^(?:THE\s+)?(?:(CHALLENGER|DEFENDER|OPPONENT)(?:\s*['\u2019]?\s*S)?\s+)?([A-Za-z]+)[-\s\u2013\u2014]*\[?L4\]?[-\s\u2013\u2014]+PREMISES(?:\s*(?:[:.\-\u2013\u2014]+)?\s*(?:\([^)\n]{1,40}\))?)?\s*$/i;

function cleanHeadingCandidate(line: string): string {
  return String(line || '')
    .trim()
    .replace(/^#{1,6}\s*/, '')
    .replace(/^[>*_-]+\s*/, '')
    .replace(/[*_`]+/g, '')
    .replace(/^\[(?:DR|CR)[1-4]\]\s*/i, '')
    .trim();
}

export interface PressHeadingLineOptions {
  lister?: PressListLister | 'ANY';
  env?: EnvMap;
}

/**
 * True when `line` is a standalone press-list heading line matching the shape:
 * [owner prefix] <word near UNSUPPORTED> [sep] [L4] <sep> PREMISES [optional punctuation / short parenthetical].
 * Respects each seat's switch (OFF requires exact spelling UNSUPPORTED).
 */
export function isPressListHeadingLine(line: string, opts?: PressHeadingLineOptions): boolean {
  const lister = opts?.lister ?? 'ANY';
  const clean = cleanHeadingCandidate(line);
  if (!clean) return false;
  const m = clean.match(HEADING_SHAPE_RE);
  if (!m) return false;
  const owner = (m[1] || '').toUpperCase();
  const word = (m[2] || '').toUpperCase();

  if (lister === 'DEFENDER') {
    if (owner !== 'CHALLENGER') return false;
    return pressListHeadingOn('DEFENDER', opts?.env) ? isNearUnsupportedWord(word) : word === 'UNSUPPORTED';
  }
  if (lister === 'CHALLENGER') {
    if (owner === 'CHALLENGER') return false;
    return pressListHeadingOn('CHALLENGER', opts?.env) ? isNearUnsupportedWord(word) : word === 'UNSUPPORTED';
  }
  // lister === 'ANY': use Defender's switch on CHALLENGER'S headings, Challenger's switch otherwise.
  const effectiveLister: PressListLister = owner === 'CHALLENGER' ? 'DEFENDER' : 'CHALLENGER';
  return pressListHeadingOn(effectiveLister, opts?.env) ? isNearUnsupportedWord(word) : word === 'UNSUPPORTED';
}

function legacyFindIndex(text: string, re: RegExp, mode: 'first' | 'last'): number {
  let idx = -1;
  for (const m of text.matchAll(re)) {
    if (m.index != null) {
      idx = m.index;
      if (mode === 'first') break;
    }
  }
  return idx;
}

/**
 * Finds the character offset of the first or last press-list heading in `text`.
 * When the seat's shape switch is ON, matches only a standalone heading line by shape.
 * When OFF, preserves the exact legacy literal regex behavior.
 */
export function findPressListHeadingIndex(
  text: string | null | undefined,
  lister: PressListLister | 'ANY',
  mode: 'first' | 'last' = 'last',
  env?: EnvMap,
): number {
  const s = String(text || '');
  if (!s) return -1;

  if (lister === 'DEFENDER' && !pressListHeadingOn('DEFENDER', env)) {
    return legacyFindIndex(s, LEGACY_CR3_RE, mode);
  }
  if (lister === 'CHALLENGER' && !pressListHeadingOn('CHALLENGER', env)) {
    return legacyFindIndex(s, LEGACY_DR2_RE, mode);
  }
  if (lister === 'ANY' && !pressListHeadingOn('CHALLENGER', env) && !pressListHeadingOn('DEFENDER', env)) {
    return legacyFindIndex(s, LEGACY_ANY_RE, mode);
  }

  let found = -1;
  let offset = 0;
  const lines = s.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    if (isPressListHeadingLine(rawLine, { lister, env })) {
      found = offset;
      if (mode === 'first') return found;
    }
    offset += rawLine.length + 1;
  }
  if (found >= 0) return found;
  // WALL-22322 A 3 / WALL-22324 #1: where the shape finds no heading on that side, ask today's live
  // reader on the same text for that side so nothing live reads today can ever be lost.
  const fallbackRe = lister === 'DEFENDER' ? LEGACY_CR3_RE : lister === 'CHALLENGER' ? LEGACY_DR2_RE : LEGACY_ANY_RE;
  return legacyFindIndex(s, fallbackRe, mode);
}

/** Returns `text` sliced from the press-list heading onward, or `''` if absent. */
export function slicePressListSection(
  text: string | null | undefined,
  lister: PressListLister | 'ANY',
  mode: 'first' | 'last' = 'last',
  env?: EnvMap,
): string {
  const s = String(text || '');
  const idx = findPressListHeadingIndex(s, lister, mode, env);
  return idx < 0 ? '' : s.slice(idx);
}

const PRESSED_WITH_IN_LINE_RE = /\bPRESSED[ \t]+WITH(?:\*\*|__)?[ \t]*:(.*)$/i;
const NONE_ONLY_RE = /^[\s*_`]*none\b/i;

/**
 * True when a round carries at least one `PRESSED WITH:` block whose body is not `none`.
 * Ignores prose mentions inside quotation marks and ignores `PRESSED WITH: none`.
 */
export function hasPressedWithEntries(text: string | null | undefined): boolean {
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const unquoted = lines[i].replace(/["\u201c][^"\u201c\u201d]*["\u201d]/g, ' ');
    const m = unquoted.match(PRESSED_WITH_IN_LINE_RE);
    if (!m) continue;
    const rest = m[1].trim();
    if (rest) {
      if (!NONE_ONLY_RE.test(rest)) return true;
      continue;
    }
    for (let j = i + 1; j < lines.length && j <= i + 3; j++) {
      const nxt = lines[j].trim();
      if (!nxt) continue;
      if (!NONE_ONLY_RE.test(nxt)) return true;
      break;
    }
  }
  return false;
}

export const pressListRequiredHeading = (lister: PressListLister): string =>
  lister === 'DEFENDER' ? "CHALLENGER'S UNSUPPORTED-L4 PREMISES" : 'UNSUPPORTED-L4 PREMISES';

export function pressListUnreadReturnNote(lister: PressListLister): string {
  const heading = pressListRequiredHeading(lister);
  return (
    `PRESS LIST HEADING UNREAD: your round holds PRESSED WITH entries, but the press-list reader found no press under the heading ${heading}. ` +
    `Place ${heading} on its own line directly above your numbered premise list and PRESSED WITH entries.`
  );
}

export function pressListUnreadStopMessage(lister: PressListLister): string {
  const round = lister === 'DEFENDER' ? 'CR3' : 'DR2';
  const heading = pressListRequiredHeading(lister);
  return (
    `PRESS_LIST_UNREAD: [${round}] holds PRESSED WITH entries while the press-list reader found 0 presses under ${heading}; ` +
    'stopping the debate before the judges so it is never judged as NOT CHALLENGED.'
  );
}
