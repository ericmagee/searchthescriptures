import { ContractError } from '../core/contracts.ts';
import {
  auditForwardQuotedAbove,
  buildChallengerR3RoleAnchor,
  extractDeclaredChainBlock,
  REV42_CHALLENGER_PROMPT_RULES,
  REV43_ORACLE_PROMPT_RULES,
} from '../core/prompt_rules.ts';

export interface PromptRulesHandlerInput {
  operation?: 'oracle_rules' | 'challenger_rules' | 'c3_anchor' | 'audit_quoted_above';
  cpos?: string | null;
  dpos?: string | null;
  c1_raw?: string | null;
  round_text?: string | null;
}

export function runPromptRules(input: PromptRulesHandlerInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'prompt-rules input must be an object');
  }
  const op = input.operation || 'c3_anchor';
  if (op === 'oracle_rules') {
    return { scope: 'oracle_only', rules: { ...REV43_ORACLE_PROMPT_RULES } };
  }
  if (op === 'challenger_rules') {
    return { scope: 'non_oracle', rules: { ...REV42_CHALLENGER_PROMPT_RULES } };
  }
  if (op === 'c3_anchor') {
    const declared_chain = extractDeclaredChainBlock(String(input.c1_raw || ''));
    const role_anchor = buildChallengerR3RoleAnchor(input.cpos, input.dpos, input.c1_raw);
    return { declared_chain, role_anchor };
  }
  if (op === 'audit_quoted_above') {
    return { ...auditForwardQuotedAbove(String(input.round_text || '')) };
  }
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported prompt-rules operation: ${String(op)}`);
}
