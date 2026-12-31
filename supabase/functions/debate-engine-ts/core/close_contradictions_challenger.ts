/**
 * THE DEBATE ORACLE AS CHALLENGER ALONE: ITS CLOSE WITHOUT AN X LINE (Walls 21932 B, 21939 (a), 21946). Where the grant lines that the system
 * reads from the Defender's rounds hold a withdrawal, a narrowing or a cure, and the Close enters no X line under OPPONENT'S CONTRADICTIONS,
 * the Close goes back in its one return, with the seat's own fixed note. Nothing here asks for a result, and no other seat reads this file.
 */
import { xLines } from './close_return_guard.ts';
import { setIn } from './debater_added_texts.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';
import { CONTRADICTIONS_CHECK } from '../prompts/oracle_challenger_added_texts.ts';

export const closeContradictionsOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('CLOSE_CONTRADICTIONS_CHALLENGER_ENABLED', env);

export interface GrantLine { round: string; text: string }
const WORD = '(?:withdr[ae]w(?:n|s|al|als|ing)?|narrow(?:s|ed|ing)?|cure[ds]?|curing)';
const CHANGE = new RegExp(`\\b${WORD}\\b`, 'i');
/** "I do not withdraw it", "I narrow none": the line says that nothing was changed. */
const DENIED = new RegExp(`\\b(?:not|never|neither|nor|without|cannot)\\s+(?:[a-z]+\\s+){0,2}${WORD}\\b|\\b${WORD}\\s+(?:none|nothing|neither|no)\\b`, 'gi');
/** Only the Defender's own words count, not a verse or an opponent's line that it quotes. */
const ownWords = (s: string): string => s.replace(/["\u201c][^"\u201c\u201d]*["\u201d]/g, ' ').replace(DENIED, ' ');

export const changesOf = (grants: readonly GrantLine[]): GrantLine[] => grants.filter(g => CHANGE.test(ownWords(g.text)));

/** The note for the return; null where the Close holds an X line or no grant line holds a change. */
export function closeContradictionsNote(close: string, grants: readonly GrantLine[]): string | null {
  const changes = xLines(close) > 0 ? [] : changesOf(grants);
  if (changes.length === 0) return null;
  return setIn(CONTRADICTIONS_CHECK, { CHANGES: changes.map(g => `wrote in [${g.round}]: "${g.text}"`).join(', and ') });
}
