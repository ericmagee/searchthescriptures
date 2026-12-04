import { ContractError } from '../core/contracts.ts';
import {
  auditDefenderNewVerses,
  auditHeldRecordCap,
  checkRetrievalError,
  filterActiveGuards,
  parseDeclaredLinks,
  RC_CAP,
  type GuardRowLike,
} from '../core/round_audit.ts';

export interface RoundAuditHandlerInput {
  operation?: 'retrieval_check' | 'held_record_cap' | 'new_verses' | 'declared_links' | 'filter_guards';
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
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported round-audit operation: ${String(op)}`);
}
