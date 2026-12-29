/**
 * The page that carries a finding of Final Oversight to the judge that wrote the grade. A judge that corrects a grade there gives the
 * same ground as on its sheet, so the page holds the rule of the seat that the finding speaks of, and the fields for it. With no seat
 * on, or on a finding of the other seat, the page stays byte for byte.
 */
import { missGroundFields, missGroundLines } from './miss_ground_page.ts';
import type { LedgerSide, VerdictLedger } from './verdict_ledger.ts';

type Finding = { item_id: string; kind: string };
/** The seats whose answer checks the findings name. */
export interface FindingSides { checks: LedgerSide[] }

export function findingSides(findings: readonly Finding[], ledger: Pick<VerdictLedger, 'answer_checks'> | null | undefined): FindingSides {
  const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();
  const checks = findings.filter(f => f.kind === 'answer_check').flatMap(f => (ledger?.answer_checks || []).filter(a => up(a.id) === up(f.item_id)).map(a => a.side));
  return { checks: [...new Set(checks)] };
}

export const findingRuleLines = (s: FindingSides | undefined): string[] => (s ? missGroundLines('', true, s.checks) : []);

/** The fields stand after `why_not_fit`, which both forms of this page hold. */
export const withFindingFields = (form: string, s: FindingSides | undefined): string => {
  const fields = s ? missGroundFields(s.checks) : '';
  return fields ? form.replace(/("why_not_fit":"<[^"]*>",)/, (_, at: string) => at + fields) : form;
};
