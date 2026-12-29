/**
 * A judge that changes an answer check gets back, once, its own presses that no longer agree with that check (Wall 20876).
 * On 12-28 Terra 6.1 changed its check at Luke 1:15 to MEETS and its press stayed undecided for that one miss; Spark 1.3
 * changed two checks of the other side to MISSES and its presses on those links stayed STANDS.
 */
import { extractNormalizedVerseRefs } from './panel_artifacts.ts';
import type { CanonicalChecklist, LedgerAnswerCheck, LedgerCollisionEntry, OversightPendingFinding, VerdictLedger } from './verdict_ledger.ts';

const key = (s: unknown): string => String(s ?? '').trim().toUpperCase();
const refsOf = (...texts: unknown[]): Set<string> =>
  new Set(texts.flatMap(t => extractNormalizedVerseRefs(String(t ?? ''))).flatMap(r => r.keys));

/** Whether the answer met the press; a grade that cannot be read says neither. */
const met = (grade: string): boolean | null => (grade === 'MEETS' ? true : grade === 'MISSES' || grade === 'UNANSWERED' ? false : null);

const disagrees = (press: string, checkMet: boolean): boolean => (checkMet ? press !== 'STANDS' : press === 'STANDS');

/** What the judge now says on a check: its sentence, and its layers where it gave them. */
function wordsOfCheck(a: LedgerAnswerCheck): string {
  const l = a.layers;
  const layers = l ? ([['L1', l.l1], ['L2', l.l2], ['L3', l.l3], ['L4', l.l4]] as const).filter(([, t]) => String(t || '').trim()).map(([n, t]) => `[${n}] ${t}`) : [];
  return [String(l?.statement || a.missed_half || '').trim(), layers.join(' | ')].filter(Boolean).join(' -- ');
}

export function pressesOfChangedChecks(
  seat: string,
  before: VerdictLedger,
  after: VerdictLedger,
  checklist: CanonicalChecklist | null | undefined,
  /** The items the judge answered in the same reply as the check. */
  answered: ReadonlySet<string>,
): OversightPendingFinding[] {
  const was = new Map(before.answer_checks.map(a => [key(a.id), a.grade]));
  const changed = after.answer_checks.flatMap(a => {
    const from = was.get(key(a.id));
    const now = met(a.grade);
    if (from === undefined || now === null || met(from) === null || met(from) === now) return [];
    const link = key((checklist?.pressed_verses || []).find(v => key(v.id) === key(a.id))?.target_link);
    return [{ id: a.id, side: a.side, verse: a.verse, from, to: a.grade, now, link, keys: refsOf(a.verse), words: wordsOfCheck(a) }];
  });
  if (changed.length === 0) return [];
  const conceded = new Set(after.links.filter(l => l.status === 'CONCEDED').map(l => key(l.id)));

  const restsOn = (c: LedgerCollisionEntry, side: string, link: string, check: (typeof changed)[number]): boolean => {
    if (check.side !== side || !disagrees(c.grade, check.now)) return false;
    if (check.link && check.link === link) return true;
    const named = refsOf(c.verse, c.pressed_verse, c.reason, c.why_not_fit, c.layers?.l1, c.layers?.l2, c.layers?.l3, c.layers?.l4);
    return [...check.keys].some(k => named.has(k));
  };

  return after.collisions.flatMap(c => {
    if (answered.has(key(c.id))) return [];
    const listed = (checklist?.collisions || []).find(x => key(x.id) === key(c.id));
    const side = listed?.target_side ?? (c.def_link ? 'DEFENDER' : 'CHALLENGER');
    const link = key(side === 'DEFENDER' ? c.def_link ?? listed?.def_link : c.chal_link ?? listed?.chal_link);
    if (conceded.has(link)) return [];
    const checks = changed.filter(x => restsOn(c, side, link, x));
    if (checks.length === 0) return [];
    return [{
      seat,
      item_id: c.id,
      kind: 'collision' as const,
      current_grade: c.grade,
      verdict: 'CHECK CHANGED' as const,
      reason: String(c.reason || c.why_not_fit || c.layers?.l4 || '').trim(),
      changed_checks: checks.map(({ id, verse, from, to, words }) => ({ id, verse, from, to, words })),
    }];
  });
}

export const isChangedCheckReturn = (findings: ReadonlyArray<OversightPendingFinding>): boolean =>
  findings.some(f => (f.changed_checks || []).length > 0);

/** Words of the builder (Wall 20876 E). */
export const CHANGED_CHECK_OPENING =
  'A CHECK THAT YOU CHANGED. You changed the check named beside each item. Grade each item once more with that check as it now stands. For each one, either correct the grade, or keep it and say why from the words of the record, on at least two of the lower layers shown. This return asks for no particular grade. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.';

export const changedCheckItem = (f: OversightPendingFinding): string => {
  const checks = f.changed_checks || [];
  return [
    `ITEM ${f.item_id} (${f.kind}) | YOUR GRADE: ${f.current_grade} | ${checks.map(c => `YOUR CHECK ${c.id} (${c.verse}): ${c.from}, now ${c.to}`).join(' | ')}`,
    ...(f.reason ? [`YOUR REASON: ${f.reason}`] : []),
    ...checks.filter(c => c.words).map(c => `YOUR CHECK ${checks.length > 1 ? `${c.id} ` : ''}AS IT NOW STANDS: ${c.words}`),
  ].join('\n');
};
