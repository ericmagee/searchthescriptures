/**
 * THE DEFENDER'S OWN RULE. A proven press of the Challenger that the Defender leaves unanswered fails the Defender link it is
 * laid on (md_notes_rulings 372, 398, 412 item 2; Commitment 5). The judge's sheet holds the ground: "MISSES", or
 * "UNANSWERED" where no answer block exists. A link fails once, however many verses are missed on it, and one check
 * fails one link. The Challenger has its own rule in its own file: nothing here is read for a Challenger link.
 */
import type { AnswerGrade, CanonicalChecklist, LedgerSide, PressOnLink } from './verdict_ledger.ts';

export const DEFENDER_MISSED_PRESS_SWITCH = 'MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED';

type EnvMap = Record<string, string | undefined>;
export function missedPressFailsDefenderLinkEnabled(env?: EnvMap): boolean {
  const e = env ?? ((globalThis as { process?: { env?: EnvMap } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e[DEFENDER_MISSED_PRESS_SWITCH] ?? '').trim());
}

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/** The presses that can fail a Defender link. A press whose link is not known fails none. */
export function pressesOnDefenderLinks(checklist: Pick<CanonicalChecklist, 'pressed_verses'> | null | undefined): PressOnLink[] {
  const out: PressOnLink[] = [];
  for (const p of checklist?.pressed_verses || []) {
    const link = up(p.target_link);
    if (p.side !== 'DEFENDER' || !link || link.startsWith('UNLINKED')) continue;
    out.push({ id: up(p.id), side: p.side, verse: p.verse, link, ...(p.means ? { means: p.means } : {}) });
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

/** The press that a check of the Defender answers, or none. Without its own number a check is matched by its verse, and only where that verse is pressed on one link. */
export function pressOfDefenderCheck(
  a: Pick<GradedAnswer, 'id' | 'side' | 'verse'>,
  presses: readonly PressOnLink[],
  sameVerse: (a: string, b: string) => boolean,
): PressOnLink | undefined {
  if (a.side !== 'DEFENDER') return undefined;
  const own = presses.filter(p => p.side === 'DEFENDER').map(p => ({ ...p, id: up(p.id), link: up(p.link) }));
  const byId = own.find(p => p.id === up(a.id));
  const verse = String(a.verse ?? '').trim();
  if (byId && (!verse || sameVerse(byId.verse, verse))) return byId;
  const atVerse = verse ? own.filter(p => sameVerse(p.verse, verse)) : [];
  return new Set(atVerse.map(p => p.link)).size === 1 ? atVerse[0] : undefined;
}

/** The Defender links with a missed press, each with its missed verses. `sameVerse` compares two references. */
export function defenderLinksWithMissedPress(
  answers: readonly GradedAnswer[] | null | undefined,
  presses: readonly PressOnLink[] | null | undefined,
  sameVerse: (a: string, b: string) => boolean,
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const a of answers || []) {
    if (!a || a.side !== 'DEFENDER' || a.not_entered_no_layers) continue;
    if (a.grade !== 'MISSES' && a.grade !== 'UNANSWERED') continue;
    const press = pressOfDefenderCheck(a, presses || [], sameVerse);
    if (!press) continue;
    const verses = out.get(press.link) || [];
    if (!verses.some(v => sameVerse(v, press.verse))) verses.push(press.verse);
    out.set(press.link, verses);
  }
  return out;
}
