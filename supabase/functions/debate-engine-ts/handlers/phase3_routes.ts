import { ContractError } from '../core/contracts.ts';
import {
  b7Cure,
  b7Diff,
  b7Scan,
  buildCloseEnforcerSkippedRecord,
  buildCureEnvelope,
  cureUnwrap,
  enfLive,
  enfStatus,
  evaluateCloseEnforcerGate,
  filterCurePromptItems,
  krulText,
  type B7CureAnswer,
  type B7Metadata,
  type B7OtherChange,
  type CureEnvelopeInput,
  type CureRuleItemLike,
  type DebateRoundsMap,
} from '../core/cure.ts';
import {
  eclCheckL1,
  eclGround,
  gateCheckPostSendBack,
  gateEvaluateReply,
  gateForcedCheck,
  gateRead,
  type GateForcedItem,
  type GateItemSpec,
  type KjvVerseRow,
} from '../core/gate.ts';
import {
  evaluateResultDiffersKeep,
  parseSendBackReply,
  sbApply,
  type ResultTrailerSyncSpec,
  type SendBackItemSpec,
} from '../core/sendback.ts';

export interface CureUnwrapHandlerInput {
  operation?:
    | 'unwrap'
    | 'krul'
    | 'envelope'
    | 'b7_scan'
    | 'b7_diff'
    | 'b7_cure'
    | 'filter_cure_items'
    | 'enf_status'
    | 'close_enforcer_gate';
  raw_text?: unknown;
  t0?: string;
  t1?: string;
  rounds?: DebateRoundsMap | null;
  envelope?: CureEnvelopeInput;
  b7_item?: { sid?: string; gid?: string; b7?: Partial<B7Metadata> };
  b7_answer?: B7CureAnswer | null;
  b7_others?: B7OtherChange[];
  items?: CureRuleItemLike[];
  cure_trial_resend?: boolean;
  rule?: string;
  init_seats?: { close_enforcer_llm?: boolean; run_token?: unknown } | null;
}

export interface SendBackApplyHandlerInput {
  operation?: 'parse' | 'apply' | 'parse_and_apply' | 'ruling_428';
  raw_reply?: unknown;
  raw_judgment?: string;
  items?: SendBackItemSpec[];
  expected_result_word?: string | null;
  trailer_sync?: ResultTrailerSyncSpec | null;
  item_kind?: string;
  answer?: { ans?: string } | null;
}

export interface GateEvaluateHandlerInput {
  operation?: 'read' | 'forced_check' | 'ecl_check' | 'post_sendback' | 'evaluate_reply';
  raw_reply?: unknown;
  forced_item?: GateForcedItem;
  forced_answer?: { ans?: 'KEEP' | 'CHANGE'; to?: string; why?: string; fz?: string; line?: string };
  line?: string;
  kjv_rows?: KjvVerseRow[];
  raw_judgment?: string;
  sb_changes?: SendBackItemSpec[];
  base_text_t1?: string;
  gate_items?: GateItemSpec[];
  rounds?: DebateRoundsMap;
}

function assertOptionalArray<T>(val: unknown, field: string): T[] {
  if (val === undefined) return [];
  if (!Array.isArray(val)) {
    throw new ContractError(422, 'INVALID_INPUT', `${field} must be an array`);
  }
  return val as T[];
}

export function runCureUnwrapHandler(input: CureUnwrapHandlerInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'cure-unwrap input must be an object');
  }
  const op = input.operation || 'krul';
  if (op === 'unwrap') {
    return { unwrapped: cureUnwrap(input.raw_text) };
  }
  if (op === 'krul') {
    return { ...krulText(input.raw_text) };
  }
  if (op === 'envelope') {
    if (!input.envelope || typeof input.envelope !== 'object') {
      throw new ContractError(422, 'MISSING_ENVELOPE', 'envelope is required for operation=envelope');
    }
    return { ...buildCureEnvelope(input.envelope) };
  }
  if (op === 'b7_scan') {
    const text = typeof input.raw_text === 'string' ? krulText(input.raw_text).T : String(input.raw_text ?? '');
    const hits = b7Scan(text, input.rounds || null);
    return { hits, count: hits.length };
  }
  if (op === 'b7_diff') {
    const items = b7Diff(String(input.t0 || ''), String(input.t1 || ''), input.rounds || null);
    return { items, count: items.length };
  }
  if (op === 'b7_cure') {
    if (!input.b7_item || typeof input.b7_item !== 'object') {
      throw new ContractError(422, 'MISSING_B7_ITEM', 'b7_item is required for operation=b7_cure');
    }
    const others = assertOptionalArray<B7OtherChange>(input.b7_others, 'b7_others');
    return { ...b7Cure(input.b7_item, input.b7_answer, others) };
  }
  if (op === 'filter_cure_items') {
    const items = assertOptionalArray<CureRuleItemLike>(input.items, 'items');
    return { ...filterCurePromptItems(items, input.cure_trial_resend === true) };
  }
  if (op === 'enf_status') {
    return { rule: String(input.rule || ''), status: enfStatus(input.rule), live: enfLive({ rule: input.rule }) };
  }
  if (op === 'close_enforcer_gate') {
    const gate = evaluateCloseEnforcerGate(input.init_seats || null);
    return gate.cec_skip
      ? { ...gate, skipped_record: buildCloseEnforcerSkippedRecord(gate.run_token, gate.why) }
      : { ...gate, skipped_record: null };
  }
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported cure-unwrap operation: ${String(op)}`);
}

export function runSendBackApplyHandler(input: SendBackApplyHandlerInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'sendback-apply input must be an object');
  }
  const op = input.operation || 'parse_and_apply';
  if (op === 'parse') {
    const items = assertOptionalArray<SendBackItemSpec>(input.items, 'items');
    const parsed = parseSendBackReply(input.raw_reply, items);
    return { parsed, count: Object.keys(parsed).length };
  }
  if (op === 'apply') {
    if (typeof input.raw_judgment !== 'string') {
      throw new ContractError(422, 'MISSING_RAW_JUDGMENT', 'raw_judgment string is required for operation=apply');
    }
    const items = assertOptionalArray<SendBackItemSpec>(input.items, 'items');
    return { ...sbApply(input.raw_judgment, items, input.expected_result_word, input.trailer_sync) };
  }
  if (op === 'ruling_428') {
    return { ...evaluateResultDiffersKeep(String(input.item_kind || ''), input.answer) };
  }
  if (op === 'parse_and_apply') {
    const items = assertOptionalArray<SendBackItemSpec>(input.items, 'items');
    const parsed = parseSendBackReply(input.raw_reply, items);
    const merged: SendBackItemSpec[] = items.map(it => {
      const p = parsed[String(it.sid || '').toUpperCase()];
      return p
        ? { ...it, ans: p.ans, to: p.to, why: p.why }
        : it;
    });
    const applied =
      typeof input.raw_judgment === 'string'
        ? sbApply(input.raw_judgment, merged, input.expected_result_word, input.trailer_sync)
        : null;
    return { parsed, count: Object.keys(parsed).length, applied };
  }
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported sendback-apply operation: ${String(op)}`);
}

export function runGateEvaluateHandler(input: GateEvaluateHandlerInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'gate-evaluate input must be an object');
  }
  const op = input.operation || 'evaluate_reply';
  if (op === 'read') {
    const parsed = gateRead(input.raw_reply);
    return { parsed, count: Object.keys(parsed).length };
  }
  if (op === 'forced_check') {
    if (!input.forced_item || typeof input.forced_item !== 'object') {
      throw new ContractError(422, 'MISSING_FORCED_ITEM', 'forced_item is required for operation=forced_check');
    }
    const result = gateForcedCheck(input.forced_item, input.forced_answer || null, input.rounds || {});
    return { matched: result !== null, result };
  }
  if (op === 'ecl_check') {
    const line = String(input.line || '');
    const kjvRows = assertOptionalArray<KjvVerseRow>(input.kjv_rows, 'kjv_rows');
    return {
      ground: eclGround(line),
      l1_check: eclCheckL1(line, kjvRows),
    };
  }
  if (op === 'post_sendback') {
    if (typeof input.raw_judgment !== 'string') {
      throw new ContractError(422, 'MISSING_RAW_JUDGMENT', 'raw_judgment string is required for operation=post_sendback');
    }
    const sbChanges = assertOptionalArray<SendBackItemSpec>(input.sb_changes, 'sb_changes');
    return { ...gateCheckPostSendBack(input.raw_judgment, sbChanges, input.rounds || {}) };
  }
  if (op === 'evaluate_reply') {
    if (typeof input.base_text_t1 !== 'string') {
      throw new ContractError(422, 'MISSING_BASE_TEXT', 'base_text_t1 string is required for operation=evaluate_reply');
    }
    const gateItems = assertOptionalArray<GateItemSpec>(input.gate_items, 'gate_items');
    return {
      ...gateEvaluateReply(
        input.base_text_t1,
        gateItems,
        String(input.raw_reply || ''),
        input.rounds || {},
      ),
    };
  }
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported gate-evaluate operation: ${String(op)}`);
}
