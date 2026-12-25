/**
 * Three small repairs of the record after the first debate of 12-24 (Wall 18565 R5 and R7, 18573 R10), both sides alike.
 */
import type { EnteredConcededLinkRef } from './verdict_ledger.ts';

const on = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(
    String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name] ?? '').trim(),
  );

/** R7: a link that is entered conceded and graded CONCEDED bears the grade the page calls for, whatever fault the judge named in it. */
export function enteredConcedeStands(
  linkId: string,
  status: string | null | undefined,
  entered: EnteredConcededLinkRef[] | null | undefined,
): boolean {
  if (!on('ENTERED_CONCEDE_SETTLES_FAULT_ENABLED') || status !== 'CONCEDED') return false;
  const id = linkId.trim().toUpperCase();
  return (entered || []).some(e => e.id.trim().toUpperCase() === id);
}
