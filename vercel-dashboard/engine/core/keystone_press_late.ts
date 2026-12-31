/**
 * The question of `keystone_press.ts` for a press that came to "STANDS" after the second call (Wall 21949 A): a judge that takes back its own
 * break, at the reconsideration or in its answers to Final Oversight, is asked at the end of its answers, on its finished sheet, in the same
 * words. Each seat has its own setting. A press is asked for once in a whole debate: one that this judge was asked for before is left out.
 */
import { keystonePressReturns, type KeystonePress } from './keystone_press.ts';
import { challengerKeystonePressLateOn } from './keystone_press_challenger.ts';
import { defenderKeystonePressLateOn } from './keystone_press_defender.ts';
import type { LedgerDefect, LedgerLinkEntry } from './verdict_ledger.ts';

interface AskedRow { seat?: string; cure_status?: string | null; cure_reason?: string | null }

export function lateKeystonePressDefects(
  seat: string,
  links: readonly LedgerLinkEntry[] | null | undefined,
  presses: readonly KeystonePress[],
  log: ReadonlyArray<AskedRow> | null | undefined,
): LedgerDefect[] {
  const open = presses.filter(p => (p.side === 'DEFENDER' ? defenderKeystonePressLateOn() : p.side === 'CHALLENGER' && challengerKeystonePressLateOn()));
  const asked = (id: string): boolean =>
    (log || []).some(e => e.seat === seat && e.cure_status === 'RETRY_PENDING' && String(e.cure_reason || '').includes(`COLLISION ${id}, a press on this keystone that holds`));
  return keystonePressReturns(links, open)
    .filter(k => !asked(k.id))
    .map(k => ({ item_id: k.id, code: 'KEYSTONE_PRESS_RETURN', reason: k.line, send_line: k.line }));
}

/** Whether a judge waits for this question: nothing else is pending on its sheet at that step. */
export const waitsForLateKeystonePress = (j: { removed?: boolean; step2_pending_defects?: ReadonlyArray<{ code: string }> | null }): boolean =>
  !j.removed && Boolean(j.step2_pending_defects?.length) && j.step2_pending_defects!.every(d => d.code === 'KEYSTONE_PRESS_RETURN');
