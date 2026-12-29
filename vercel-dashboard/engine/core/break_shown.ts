/** What a break at a verse graded "MEETS" shows, looked up in the sheet and in the rounds. Each seat asks it in its own file; nothing here changes a grade. */
import { rowsNotNamed } from './miss_ground.ts';
import { extractVerseRefs, normVerseRef, sideAnsweredPressedVerse, type LedgerCollisionEntry, type LedgerSide, type VerdictLedger } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
type Sheet = Pick<VerdictLedger, 'links' | 'answer_checks' | 'collisions'>;
export interface BreakNotShown { id: string; side: LedgerSide; link: string; verse: string; lacks: string[] }

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/**
 * The verse graded "MEETS" on which this break rests with nothing else to carry it, or null. The same two cases as in the check of the
 * sheet (`INTERNAL_CONTRADICTION`): the pressed verse itself, or another verse quoted at [L1]. A "MISSES" at the pressed verse or at
 * another verse of the break, an unfooted link, and a press never answered carry it.
 */
export function breakAtMeets(c: LedgerCollisionEntry, side: LedgerSide, sheet: Sheet, rounds: Rounds): string | null {
  const link = up(side === 'DEFENDER' ? c.def_link : c.chal_link);
  const grades = new Map<string, string>();
  for (const a of sheet.answer_checks || []) if (a.side === side && normVerseRef(a.verse)) grades.set(normVerseRef(a.verse), a.grade);
  const pressed = String(c.pressed_verse || c.verse || '').trim();
  const pressedRef = extractVerseRefs(pressed)[0] || normVerseRef(pressed);
  const l1 = extractVerseRefs(c.layers?.l1 || '');
  if ((sheet.links || []).some(l => l.side === side && up(l.id) === link && l.status === 'UNFOOTED_L4')) return null;
  if ([...l1, ...extractVerseRefs(c.layers?.l3 || '')].some(r => r !== pressedRef && grades.get(r) === 'MISSES')) return null;
  if (grades.get(pressedRef) === 'MEETS') return pressedRef;
  if (grades.get(pressedRef) === 'MISSES') return null;
  const unanswered = grades.get(pressedRef) === 'UNANSWERED' || /\bUNANSWERED\b/i.test(`${c.why_not_fit || c.layers?.l4 || ''} ${c.quoted_answer || ''}`);
  if (unanswered && !sideAnsweredPressedVerse(rounds, side, pressed)) return null;
  return l1.find(r => grades.get(r) === 'MEETS') ?? null;
}

export function breaksNotShown(sheet: Sheet, rounds: Rounds, side: LedgerSide): BreakNotShown[] {
  const out: BreakNotShown[] = [];
  for (const c of sheet.collisions || []) {
    if (c.grade !== `${side}_LINK_BROKEN` || c.not_entered_no_layers) continue;
    if (!breakAtMeets(c, side, sheet, rounds)) continue;
    const verse = String(c.verse || c.pressed_verse || '').replace(/["\u201C].*$/s, '').trim();
    const lacks: string[] = [];
    if (!c.quoted_answer?.trim()) lacks.push('`quoted_answer` is empty');
    if (!c.why_not_fit?.trim()) lacks.push('`why_not_fit` is empty');
    const named = c.layers?.rows_answered ?? (c.rows_answered || []).filter(r => r.answer).flatMap(r => r.rows);
    const missing = rowsNotNamed(named, rounds, side, verse);
    if (missing.length > 0) lacks.push(`\`rows_answered\` does not name these verses, which that side laid in its answers to ${verse}: ${missing.join(', ')}`);
    if (lacks.length > 0) out.push({ id: c.id, side, link: up(side === 'DEFENDER' ? c.def_link : c.chal_link), verse, lacks });
  }
  return out;
}
