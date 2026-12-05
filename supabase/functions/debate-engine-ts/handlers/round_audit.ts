import { ContractError } from '../core/contracts.ts';
import {
  auditDefenderNewVerses,
  auditHeldRecordCap,
  checkRetrievalError,
  evaluateDebaterResendGate,
  filterActiveGuards,
  formatNotCountedL2Tags,
  isL2CitationSkipLine,
  isL2LinkHead,
  parseDeclaredLinks,
  RC_CAP,
  type DebaterResendGateInput,
  type GuardRowLike,
  type L2TagAuditItem,
} from '../core/round_audit.ts';

export interface RoundAuditHandlerInput {
  operation?:
    | 'retrieval_check'
    | 'held_record_cap'
    | 'new_verses'
    | 'declared_links'
    | 'filter_guards'
    | 'l2_link_head'
    | 'l2_citation_skip'
    | 'not_counted_tags'
    | 'debater_resend_gate';
  run_token?: string | null;
  has_oracle_seat?: boolean;
  items?: Array<Record<string, unknown> | null | undefined>;
  rc_count?: number;
  rc_raw_count?: number | null;
  rc_dropped_labels?: string[];
  rc_rpc_error?: string | null;
  rounds?: { r1?: string | null; r2?: string | null; r3?: string | null; r4?: string | null };
  round1_text?: string;
  side?: 'D' | 'C';
  guards?: GuardRowLike[];
  text?: string;
  pos?: number;
  tags?: L2TagAuditItem[];
  resend_gate?: DebaterResendGateInput;
}

export function runRoundAudit(input: RoundAuditHandlerInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'round-audit input must be an object');
  }
  const op = input.operation || 'new_verses';
  if (op === 'retrieval_check') {
    if (!Array.isArray(input.items)) {
      throw new ContractError(422, 'INVALID_INPUT', 'items array is required for operation=retrieval_check');
    }
    return {
      ...checkRetrievalError({
        run_token: input.run_token,
        has_oracle_seat: input.has_oracle_seat === true,
        items: input.items,
      }),
    };
  }
  if (op === 'held_record_cap') {
    return {
      rc_cap: RC_CAP,
      ...auditHeldRecordCap({
        rc_count: Number(input.rc_count || 0),
        rc_raw_count: input.rc_raw_count,
        rc_dropped_labels: input.rc_dropped_labels,
        rc_rpc_error: input.rc_rpc_error,
      }),
    };
  }
  if (op === 'new_verses') {
    return { ...auditDefenderNewVerses(input.rounds || {}) };
  }
  if (op === 'declared_links') {
    const links = parseDeclaredLinks(String(input.round1_text || ''), input.side === 'C' ? 'C' : 'D');
    return { links, count: links.length, max_link: links.length ? Math.max(...links.map(x => x.n)) : 0 };
  }
  if (op === 'filter_guards') {
    if (!Array.isArray(input.guards)) {
      throw new ContractError(422, 'INVALID_INPUT', 'guards array is required for operation=filter_guards');
    }
    const kept = filterActiveGuards(input.guards);
    return { guards: kept, count: kept.length, rc_cap: RC_CAP };
  }
  if (op === 'l2_link_head') {
    return { matched: isL2LinkHead(String(input.text || '')) };
  }
  if (op === 'l2_citation_skip') {
    return { skip: isL2CitationSkipLine(String(input.text || ''), Number(input.pos || 0)) };
  }
  if (op === 'not_counted_tags') {
    const lines = formatNotCountedL2Tags(Array.isArray(input.tags) ? input.tags : []);
    return { count: lines.length, lines };
  }
  if (op === 'debater_resend_gate') {
    if (!input.resend_gate || typeof input.resend_gate !== 'object') {
      throw new ContractError(422, 'INVALID_INPUT', 'resend_gate object is required for operation=debater_resend_gate');
    }
    return { ...evaluateDebaterResendGate(input.resend_gate) };
  }
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported round-audit operation: ${String(op)}`);
}
