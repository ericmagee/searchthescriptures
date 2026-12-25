import { keystoneLines, keystoneStatementEnabled } from '../core/keystone_statement.ts';
import type { CanonicalChecklist } from '../core/verdict_ledger.ts';

/** With the keystone statement on, a made sheet carries its list: NONE at each printed verse, and NO GRANT. */
export function withKeystoneList<T extends { links?: unknown }>(sheet: T, rounds: Record<string, string>, checklist: CanonicalChecklist): T {
  if (!keystoneStatementEnabled()) return sheet;
  const none = (line: string) => ({ line, words: 'NONE', footing: 'NO FOOTING' });
  const of = new Map(keystoneLines(rounds, checklist).map(k => [k.id, [...k.verses, 'NO GRANT'].map(none)]));
  return { ...sheet, links: (sheet.links as Array<{ id: string }>).map(l => (of.has(l.id) ? { ...l, keystone_lines: of.get(l.id) } : l)) };
}
