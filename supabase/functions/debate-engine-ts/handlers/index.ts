import {
  assertExecuteEnvelope,
  canonicalJson,
  ContractError,
  SCHEMA_VERSION,
  SERVICE_VERSION,
  sha256Hex,
  SUPPORTED_HANDLERS,
  type ExecuteResponse,
  type HandlerName,
} from '../core/contracts.ts';
import { runAssumeCheckBuild, type AssumeCheckBuildInput } from './assume_check_build.ts';
import { runCallCostsCollect, type CallCostsCollectInput } from './call_costs.ts';
import {
  runEs2Adjudicate,
  runResendBuild,
  type Es2AdjudicateInput,
  type ResendBuildInput,
} from './enforcer_resend.ts';
import { runPanelCheck, type PanelCheckInput } from './panel_check.ts';
import { runPanelEmptyRetry, type PanelEmptyRetryHandlerInput } from './panel_empty_retry.ts';
import { runParseJudgment, type ParseJudgmentInput } from './parse_judgment.ts';
import { runPartialJudgmentsCollect, type PartialJudgmentsCollectInput } from './partial_judgments.ts';
import {
  runCureUnwrapHandler,
  runGateEvaluateHandler,
  runSendBackApplyHandler,
  type CureUnwrapHandlerInput,
  type GateEvaluateHandlerInput,
  type SendBackApplyHandlerInput,
} from './phase3_routes.ts';
import { runPromptRules, type PromptRulesHandlerInput } from './prompt_rules.ts';
import { runProviderRoute, type ProviderRouteHandlerInput } from './provider_route.ts';
import { runRereadBuild, runRereadRecord, type RereadBuildInput, type RereadRecordInput } from './reread.ts';
import { runValidateReviewDecision, type ValidateReviewDecisionInput } from './review_decision.ts';
import { runRoundAudit, type RoundAuditHandlerInput } from './round_audit.ts';
import { runScorePanel, type ScorePanelInput } from './score_panel.ts';
import { runSendbackExtract, type SendBackExtractInput } from './sendback_extract.ts';

export type HandlerFn = (input: Record<string, unknown>) => unknown;

export const HANDLERS: Record<HandlerName, HandlerFn> = {
  'panel-check': input => runPanelCheck(input as unknown as PanelCheckInput),
  'assume-check-build': input => runAssumeCheckBuild(input as unknown as AssumeCheckBuildInput),
  'reread-build': input => runRereadBuild(input as unknown as RereadBuildInput),
  'reread-record': input => runRereadRecord(input as unknown as RereadRecordInput),
  'resend-build': input => runResendBuild(input as unknown as ResendBuildInput),
  'es2-adjudicate': input => runEs2Adjudicate(input as unknown as Es2AdjudicateInput),
  'sendback-extract': input => runSendbackExtract(input as unknown as SendBackExtractInput),
  'validate-sendback-decision': input => runValidateReviewDecision('sendback', input as unknown as ValidateReviewDecisionInput),
  'validate-gate-decision': input => runValidateReviewDecision('gate', input as unknown as ValidateReviewDecisionInput),
  'score-panel': input => runScorePanel(input as unknown as ScorePanelInput),
  'parse-judgment': input => runParseJudgment(input as unknown as ParseJudgmentInput),
  'cure-unwrap': input => runCureUnwrapHandler(input as unknown as CureUnwrapHandlerInput),
  'sendback-apply': input => runSendBackApplyHandler(input as unknown as SendBackApplyHandlerInput),
  'gate-evaluate': input => runGateEvaluateHandler(input as unknown as GateEvaluateHandlerInput),
  'provider-route': input => runProviderRoute(input as unknown as ProviderRouteHandlerInput),
  'round-audit': input => runRoundAudit(input as unknown as RoundAuditHandlerInput),
  'partial-judgments-collect': input => runPartialJudgmentsCollect(input as unknown as PartialJudgmentsCollectInput),
  'call-costs-collect': input => runCallCostsCollect(input as unknown as CallCostsCollectInput),
  'panel-empty-retry': input => runPanelEmptyRetry(input as unknown as PanelEmptyRetryHandlerInput),
  'prompt-rules': input => runPromptRules(input as unknown as PromptRulesHandlerInput),
};

export function isSupportedHandler(name: string): name is HandlerName {
  return (SUPPORTED_HANDLERS as readonly string[]).includes(name);
}

export async function executeHandler(handlerName: string, requestBody: unknown): Promise<ExecuteResponse> {
  if (!isSupportedHandler(handlerName)) {
    throw new ContractError(404, 'UNKNOWN_HANDLER', `unknown engine handler: ${handlerName}`);
  }
  const req = assertExecuteEnvelope(requestBody);
  const data = HANDLERS[handlerName](req.input);
  const output_sha256 = await sha256Hex(canonicalJson(data));
  return {
    ok: true,
    handler: handlerName,
    schema_version: SCHEMA_VERSION,
    service_version: SERVICE_VERSION,
    output_sha256,
    data,
  };
}
