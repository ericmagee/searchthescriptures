/**
 * A keystone statement that reads NO FOOTING or NONE at a verse, beside a press on that same keystone that holds that verse, graded "STANDS"
 * (Walls 21923 D, 21924 B): both entries go back once. Each seat has its own words and its own setting. After that return the grades stand as
 * cast. A press on another link, a grant line and an undecided or broken press bring no return. Nothing here changes a grade.
 */
import { challengerKeystonePressLine, challengerKeystonePressOn } from './keystone_press_challenger.ts';
import { defenderKeystonePressLine, defenderKeystonePressOn } from './keystone_press_defender.ts';
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import type { LedgerLinkEntry } from './verdict_ledger.ts';

const seatsOn = () => [
  ...(defenderKeystonePressOn() ? [{ side: 'DEFENDER', line: defenderKeystonePressLine }] : []),
  ...(challengerKeystonePressOn() ? [{ side: 'CHALLENGER', line: challengerKeystonePressLine }] : []),
];
/** `link`: the link of the side that the press is laid on. `verses`: every verse of the press, for they are read together (Wall 21930 A). */
export interface KeystonePress { id: string; side: string | null; link: string; verses: readonly string[]; grade: string }

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();
/** The entry of a grant: its line begins with the G number of the grant, or reads NO GRANT. A verse that such a line names is not the verse of the entry. */
const GRANT_LINE = /^[^a-z0-9]*(?:G\s?\d+|(?:NO\s+)?GRANT)\b/i;
const versesOf = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => `${r.book} ${r.chapter}:${r.verse}`);

export function keystonePressReturns(links: readonly LedgerLinkEntry[] | null | undefined, presses: readonly KeystonePress[]): Array<{ id: string; line: string }> {
  return seatsOn().flatMap(seat =>
    (links || []).filter(l => l?.side === seat.side && l.keystone_lines?.length).flatMap(l => {
      const lacks = new Map<string, 'NO FOOTING' | 'NONE'>();
      for (const e of l.keystone_lines || []) {
        if (GRANT_LINE.test(e.line)) continue;
        const none = /^["'\s]*NONE\b/i.test(e.words);
        if (none || !e.footing) for (const v of versesOf(e.line)) lacks.set(v, none ? 'NONE' : 'NO FOOTING');
      }
      return presses.flatMap(p => {
        if (p.side !== seat.side || up(p.link) !== up(l.id) || up(p.grade) !== 'STANDS') return [];
        const held = [...new Set(p.verses.flatMap(versesOf))].filter(v => lacks.has(v));
        const said = held.map(v => `at ${v} the keystone statement reads ${lacks.get(v)}`).join(', ');
        return said ? [{ id: up(p.id), line: seat.line(up(l.id), up(p.id), said, held.length > 1 ? 'those verses' : 'that verse') }] : [];
      });
    }),
  );
}

/** For the log after the one return: the presses where both entries stand as they were. Empty where there is none. */
export const keystonePressLeft = (defects: ReadonlyArray<{ item_id: string; code: string }> | null | undefined): string => {
  const ids = (defects || []).filter(d => d.code === 'KEYSTONE_PRESS_RETURN').map(d => d.item_id);
  return ids.length > 0 ? `; the keystone statement without footing beside "STANDS" on: ${ids.join(', ')}` : '';
};
