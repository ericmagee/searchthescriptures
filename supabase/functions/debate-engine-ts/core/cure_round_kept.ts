/**
 * A WITHDRAWAL STANDS UNDER THE ROUND IN WHICH IT WAS MADE (22199 F 1, Walls 22252 E, 22253). The two readers are asked on
 * every entry after Round 3 and again after Round 4. After Round 4 they name an answer of Round 3 once more, and the join
 * filed it under Round 4. The entry then counted as open before Round 4, and the judges read the wrong round.
 */
type EnvMap = Record<string, string | undefined>;
const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: EnvMap } }).process?.env?.[name] ?? '').trim());

/** Each seat has its own setting. */
export const cureRoundKeptOn = (side: string): boolean =>
  isOn(side === 'DEFENDER' ? 'CURE_ROUND_KEPT_DEFENDER_ENABLED' : 'CURE_ROUND_KEPT_CHALLENGER_ENABLED');

const CURED: ReadonlySet<string> = new Set(['WITHDRAWN', 'NARROWED', 'LAYERS_SHOWN']);
/** A shorter piece of text names no answer. */
const SHORTEST = 6;

/**
 * The earlier round of an entry that was cured before, where the quotation that is filed stands in it, also where the same
 * words stand in the later round too: the round is the one that holds the words filed. Words of the later round alone are a
 * new answer: null.
 */
export function earlierCureRound<R extends string>(
  before: { side: string; status: string; response_round?: R | null },
  now: R,
  filed: string | null | undefined,
  rounds: Record<string, string | null | undefined>,
  normalize: (s: string) => string,
): R | null {
  const was = before.response_round;
  if (!was || !cureRoundKeptOn(before.side) || !CURED.has(before.status) || Number(was.slice(2)) >= Number(now.slice(2))) return null;
  const plain = (t: string | null | undefined): string => normalize(String(t || '').replace(/\[(?:CR|DR)[1-4]\]/gi, ' '));
  const words = plain(filed);
  return words.length >= SHORTEST && plain(rounds[was]).includes(words) ? was : null;
}
