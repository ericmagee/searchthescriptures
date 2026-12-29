/**
 * THE CHALLENGER'S OWN RULE. A proven press of the Defender that the Challenger leaves unanswered fails the Challenger link it is
 * laid on (md_notes_rulings 372, 398, 412 item 2; Commitment 5). The judge's sheet holds the ground: "MISSES", or
 * "UNANSWERED" where no answer block exists. A link fails once, however many verses are missed on it, and one check
 * fails one link. The Defender has its own rule in its own file: nothing here is read for a Defender link.
 */
import type { AnswerGrade, CanonicalChecklist, LedgerSide, PressOnLink } from './verdict_ledger.ts';

export const CHALLENGER_MISSED_PRESS_SWITCH = 'MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED';

type EnvMap = Record<string, string | undefined>;
export function missedPressFailsChallengerLinkEnabled(env?: EnvMap): boolean {
  const e = env ?? ((globalThis as { process?: { env?: EnvMap } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e[CHALLENGER_MISSED_PRESS_SWITCH] ?? '').trim());
}

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/** The presses that can fail a Challenger link. A press whose link is not known fails none. */
export function pressesOnChallengerLinks(checklist: Pick<CanonicalChecklist, 'pressed_verses'> | null | undefined): PressOnLink[] {
  const out: PressOnLink[] = [];
  for (const p of checklist?.pressed_verses || []) {
    const link = up(p.target_link);
    if (p.side !== 'CHALLENGER' || !link || link.startsWith('UNLINKED')) continue;
    out.push({ id: up(p.id), side: p.side, verse: p.verse, link });
  }
  return out;
}

interface GradedAnswer {
  id: string;
  side: LedgerSide;
  verse: string;
  grade: AnswerGrade;
  not_entered_no_layers?: boolean;
}

/** The Challenger links with a missed press, each with its missed verses. `sameVerse` compares two references. */
export function challengerLinksWithMissedPress(
  answers: readonly GradedAnswer[] | null | undefined,
  presses: readonly PressOnLink[] | null | undefined,
  sameVerse: (a: string, b: string) => boolean,
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const own = (presses || []).filter(p => p.side === 'CHALLENGER');
  for (const a of answers || []) {
    if (!a || a.side !== 'CHALLENGER' || a.not_entered_no_layers) continue;
    if (a.grade !== 'MISSES' && a.grade !== 'UNANSWERED') continue;
    const byId = own.find(p => p.id === up(a.id));
    // Without its own number a check is matched by its verse, and only where that verse is pressed on one link.
    const atVerse = a.verse ? own.filter(p => sameVerse(p.verse, a.verse)) : [];
    const press = byId && (!a.verse || sameVerse(byId.verse, a.verse)) ? byId : new Set(atVerse.map(p => p.link)).size === 1 ? atVerse[0] : undefined;
    if (!press) continue;
    const verses = out.get(press.link) || [];
    if (!verses.some(v => sameVerse(v, press.verse))) verses.push(press.verse);
    out.set(press.link, verses);
  }
  return out;
}
