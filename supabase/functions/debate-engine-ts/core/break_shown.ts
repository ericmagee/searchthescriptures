/** What a break at a verse that the judge's own sheet locks shows, looked up in the sheet and in the rounds. Each seat asks it in its own file; nothing here changes a grade. */
import { footingsNotShownNow } from './footing_link_page.ts';
import { rowsNotNamed } from './miss_ground.ts';
import { missOffItsLink } from './miss_ground_returns.ts';
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import { collisionSideForCheck } from './undecided_presses.ts';
import { extractVerseRefs, normVerseRef, sideAnsweredPressedVerse, type LedgerCollisionEntry, type LedgerSide, type PressOnLink, type VerdictLedger } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
type Sheet = Pick<VerdictLedger, 'links' | 'answer_checks' | 'collisions'>;
/** `at`: each verse that is locked, with the grade that locks it, in words for the judge. */
export interface BreakNotShown { id: string; side: LedgerSide; link: string; verse: string; at: string; lacks: string[] }
type LockedBy = 'MEETS' | 'UNDERDETERMINED' | 'NO GROUND';
interface Lock { verse: string; by: LockedBy }
const BY: Record<LockedBy, string> = {
  MEETS: 'the answer "MEETS"',
  UNDERDETERMINED: 'the press on another link "UNDERDETERMINED"',
  'NO GROUND': 'the answer "MISSES" with no ground that fails the link',
};

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();
const linkOf = (c: LedgerCollisionEntry, side: LedgerSide): string => up(side === 'DEFENDER' ? c.def_link : c.chal_link);
const pressedOf = (c: LedgerCollisionEntry): string => String(c.pressed_verse || c.verse || '').replace(/["\u201C].*$/s, '').trim();

/**
 * The verses that lock this break with nothing else to carry it: the pressed verse, or another verse quoted at [L1], graded "MEETS", or
 * left "UNDERDETERMINED" on another link of that side. The same cases as in the check of the sheet (`INTERNAL_CONTRADICTION`). A "MISSES"
 * at the pressed verse or at another verse of the break, an unfooted or conceded link, and a press never answered carry it. An entry
 * that is not entered (a check, a link, a collision) neither locks nor carries. A "MISSES" whose ground is not shown (`noGround`, the ids of those checks), or whose judge says
 * that the press does not speak to the link, fails no link by itself: it carries no break and asks for the same showing. Where one verse has
 * several checks, the one on the press of this link is read (`presses`); with none on it, one that locks comes before one that carries.
 */
function breakLocks(c: LedgerCollisionEntry, side: LedgerSide, sheet: Sheet, rounds: Rounds, noGround: readonly string[] = [], presses: readonly PressOnLink[] = []): Lock[] {
  const link = linkOf(c, side);
  const grades = new Map<string, string>(), rank = new Map<string, number>();
  for (const a of sheet.answer_checks || []) {
    if (a.side === side && normVerseRef(a.verse) && !a.not_entered_no_layers) {
      const ref = normVerseRef(a.verse), grade = missOffItsLink(a) || noGround.some(id => up(id) === up(a.id)) ? 'NO GROUND' : a.grade;
      const own = presses.some(p => p.side === side && up(p.id) === up(a.id) && up(p.link) === link);
      const its = (own ? 2 : 0) + (grade === 'MEETS' || grade === 'NO GROUND' ? 1 : 0);
      if (its < (rank.get(ref) ?? 0)) continue;
      grades.set(ref, grade);
      rank.set(ref, its);
    }
  }
  const pressed = pressedOf(c), pressedRef = normVerseRef(pressed);
  const l1 = extractVerseRefs(c.layers?.l1 || '');
  // A link that fails for want of footing or by a concede is not asked; one whose want of footing is not shown is held as any other.
  const failed = (sheet.links || []).find(l => l.side === side && !l.not_entered_no_layers && up(l.id) === link && ['UNFOOTED_L4', 'CONCEDED'].includes(l.status));
  if (failed && !(failed.status === 'UNFOOTED_L4' && footingsNotShownNow(sheet.links).some(f => f.id === link))) return [];
  if ([...l1, ...extractVerseRefs(c.layers?.l3 || '')].some(r => r !== pressedRef && grades.get(r) === 'MISSES')) return [];
  if (grades.get(pressedRef) === 'MISSES') return [];
  const unanswered = grades.get(pressedRef) === 'UNANSWERED' || /\bUNANSWERED\b/i.test(`${c.why_not_fit || c.layers?.l4 || ''} ${c.quoted_answer || ''}`);
  if (unanswered && grades.get(pressedRef) !== 'MEETS' && !sideAnsweredPressedVerse(rounds, side, pressed)) return [];
  const open = new Set(
    (sheet.collisions || [])
      .filter(o => o.grade === 'UNDERDETERMINED' && !o.not_entered_no_layers && up(o.id) !== up(c.id) && [side, null].includes(collisionSideForCheck(o)))
      .map(o => normVerseRef(pressedOf(o))),
  );
  const names = new Map(extractAllCanonicalKjvRefs(`${pressed} ; ${c.layers?.l1 || ''}`).map(r => [normVerseRef(`${r.book} ${r.chapter}:${r.verse}`), `${r.book} ${r.chapter}:${r.verse}`]));
  return [...new Set([pressedRef, ...l1])].filter(Boolean).flatMap((r): Lock[] => {
    const g = grades.get(r);
    const by = g === 'MEETS' || g === 'NO GROUND' ? g : open.has(r) ? 'UNDERDETERMINED' : null;
    return by ? [{ verse: r === pressedRef ? pressed : names.get(r) ?? r, by }] : [];
  });
}

export function breaksNotShown(sheet: Sheet, rounds: Rounds, side: LedgerSide, noGround: readonly string[] = [], presses: readonly PressOnLink[] = []): BreakNotShown[] {
  const out: BreakNotShown[] = [];
  for (const c of sheet.collisions || []) {
    if (c.grade !== `${side}_LINK_BROKEN` || c.not_entered_no_layers) continue;
    const locks = breakLocks(c, side, sheet, rounds, noGround, presses);
    if (locks.length === 0) continue;
    const lacks: string[] = [];
    if (!c.quoted_answer?.trim()) lacks.push('`quoted_answer` is empty');
    if (!c.why_not_fit?.trim()) lacks.push('`why_not_fit` is empty');
    const named = c.layers?.rows_answered ?? (c.rows_answered || []).filter(r => r.answer?.trim()).flatMap(r => r.rows);
    for (const verse of new Set([pressedOf(c), ...locks.map(l => l.verse)])) {
      const missing = rowsNotNamed(named, rounds, side, verse);
      if (missing.length > 0) lacks.push(`\`rows_answered\` does not name these verses, which that side laid in its answers to ${verse}: ${missing.join(', ')}`);
    }
    const at = locks.map(l => `${l.verse}, where you graded ${BY[l.by]}`).join(', and at ');
    if (lacks.length > 0) out.push({ id: c.id, side, link: linkOf(c, side), verse: pressedOf(c), at, lacks });
  }
  return out;
}
