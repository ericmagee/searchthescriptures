/**
 * The page that carries a finding of Final Oversight to the judge that wrote the grade. A judge that corrects a grade there gives the
 * same ground as on its sheet, so the page holds the rule of the seat that the finding speaks of, and the fields for it. With no seat
 * on, or on a finding of the other seat, the page stays byte for byte.
 */
import { breakRowsFields, breakShownLines } from './break_shown_page.ts';
import { footingLinkLines } from './footing_link_page.ts';
import { missGroundFields, missGroundLines } from './miss_ground_page.ts';
import { collisionSideForCheck } from './undecided_presses.ts';
import type { CanonicalChecklist, LedgerSide, VerdictLedger } from './verdict_ledger.ts';

type Finding = { item_id: string; kind: string };
/** The seats whose answer checks, whose links at a collision, and whose links themselves the findings name. */
export interface FindingSides { checks: LedgerSide[]; collisions: LedgerSide[]; links?: LedgerSide[] }

export function findingSides(findings: readonly Finding[], ledger: Pick<VerdictLedger, 'answer_checks' | 'collisions'> & Partial<Pick<VerdictLedger, 'links'>> | null | undefined, checklist?: CanonicalChecklist | null): FindingSides {
  const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();
  const checks = findings.filter(f => f.kind === 'answer_check').flatMap(f => (ledger?.answer_checks || []).filter(a => up(a.id) === up(f.item_id)).map(a => a.side));
  const collisions = findings.filter(f => f.kind === 'collision').flatMap(f => {
    const side = collisionSideForCheck((ledger?.collisions || []).find(c => up(c.id) === up(f.item_id)) ?? { id: f.item_id }, checklist);
    return side ? [side] : [];
  });
  const links = findings.filter(f => f.kind === 'link').flatMap(f => (ledger?.links || []).filter(l => up(l.id) === up(f.item_id)).map(l => l.side));
  return { checks: [...new Set(checks)], collisions: [...new Set(collisions)], ...(links.length > 0 ? { links: [...new Set(links)] } : {}) };
}

/** On this page the reason of a grade stands in the field `words`. */
export const findingRuleLines = (s: FindingSides | undefined): string[] => (s ? [...missGroundLines('', true, s.checks), ...footingLinkLines('', 'grade', s.links ?? []).map(l => l.replaceAll('`reason`', '`words`')), ...breakShownLines('', 'judge', s.collisions)] : []);

/** The fields stand after `why_not_fit`, which both forms of this page hold. */
export const withFindingFields = (form: string, s: FindingSides | undefined): string => {
  const fields = s ? missGroundFields(s.checks) || breakRowsFields(s.collisions) : '';
  return fields ? form.replace(/("why_not_fit":"<[^"]*>",)/, (_, at: string) => at + fields) : form;
};
