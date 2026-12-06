import { ContractError } from '../core/contracts.ts';
import { validateJudgmentOutput, type JudgmentOutput } from '../schemas/judgment.ts';
import {
  parsePatchEntry,
  validateReviewDecisionOutput,
  type ReviewDecisionItem,
  type ReviewDecisionOutput,
} from '../schemas/review_decision.ts';

export interface ValidateReviewDecisionInput {
  seat: string;
  expected_ids?: string[];
  decision_payload: unknown;
  judgment?: JudgmentOutput;
}

export interface B7ContradictionHit {
  side: 'DEFENDER' | 'CHALLENGER';
  premise_num: number;
  verse_ref: string;
}

export interface ValidateReviewDecisionResult {
  seat: string;
  stage: 'sendback' | 'gate';
  valid: boolean;
  errors: string[];
  applied_count: number;
  kept_count: number;
  patched_judgment: JudgmentOutput | null;
  post_apply_b7_hits: B7ContradictionHit[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function safeAssign(target: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...target };
  for (const [k, v] of Object.entries(patch)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = v;
  }
  return out;
}

function applyDecisionToJudgment(base: JudgmentOutput, decisions: ReviewDecisionItem[]): {
  patched: JudgmentOutput;
  applied: number;
  kept: number;
  applyErrors: string[];
} {
  const clone = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  let applied = 0;
  let kept = 0;
  const applyErrors: string[] = [];

  for (const d of decisions) {
    if (d.action === 'KEEP') {
      kept++;
      continue;
    }
    if (d.action !== 'CHANGE') {
      applyErrors.push(`${d.item_id}: invalid action "${String(d.action)}"`);
      continue;
    }
    const parsedPatch = parsePatchEntry(d as unknown as Record<string, unknown>);
    if (!parsedPatch.ok || !parsedPatch.obj) {
      applyErrors.push(`${d.item_id}: ${parsedPatch.error || 'invalid patch'}`);
      continue;
    }
    const arrMatch = d.target_path.match(/^(points_at_issue|answer_checks|collision_points|premises)\[(\d+)\]$/);
    if (arrMatch) {
      const key = arrMatch[1];
      const idx = Number(arrMatch[2]);
      const arr = clone[key];
      if (!Array.isArray(arr) || idx < 0 || idx >= arr.length) {
        applyErrors.push(`${d.item_id}: target_path ${d.target_path} out of range`);
        continue;
      }
      arr[idx] = safeAssign(arr[idx] as Record<string, unknown>, parsedPatch.obj);
      applied++;
      continue;
    }
    if (d.target_path === 'keystone' || d.target_path === 'standing' || d.target_path === 'result') {
      clone[d.target_path] = safeAssign(clone[d.target_path] as Record<string, unknown>, parsedPatch.obj);
      applied++;
      continue;
    }
    applyErrors.push(`${d.item_id}: unsupported target_path ${d.target_path}`);
  }

  return {
    patched: clone as unknown as JudgmentOutput,
    applied,
    kept,
    applyErrors,
  };
}

// Pure deterministic post-apply E-B7 self-contradiction check with boundary-anchored verse matching.
export function detectB7Contradictions(j: JudgmentOutput): B7ContradictionHit[] {
  const hits: B7ContradictionHit[] = [];
  const meetsBySide = new Map<string, Set<string>>();
  for (const ac of j.answer_checks || []) {
    if (ac.grade !== 'MEETS') continue;
    const key = ac.side;
    if (!meetsBySide.has(key)) meetsBySide.set(key, new Set<string>());
    const normRef = ac.verse_ref.trim().replace(/\s+/g, ' ');
    if (normRef) meetsBySide.get(key)!.add(normRef);
  }
  for (const p of j.premises || []) {
    if (p.grade !== 'UNEXHIBITED') continue;
    const refs = meetsBySide.get(p.side);
    if (!refs || !refs.size) continue;
    const hay = `${p.step_quote || ''} ${p.rows_give || ''} ${p.assumes_fact || ''}`;
    for (const vref of refs) {
      // Boundary-anchored: no preceding alphanumeric and no trailing digit (prevents John 1:1 matching John 1:12).
      const rx = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(vref)}(?![0-9])`, 'i');
      if (rx.test(hay)) {
        hits.push({ side: p.side, premise_num: p.premise_num, verse_ref: vref.toLowerCase() });
      }
    }
  }
  return hits;
}

export function runValidateReviewDecision(
  stage: 'sendback' | 'gate',
  input: ValidateReviewDecisionInput,
): ValidateReviewDecisionResult {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'input must be an object');
  }
  const seat = String(input.seat || '').trim();
  if (!seat) {
    throw new ContractError(422, 'MISSING_SEAT', 'seat is required');
  }
  const check = validateReviewDecisionOutput(input.decision_payload, stage, input.expected_ids);
  if (!check.valid) {
    return {
      seat,
      stage,
      valid: false,
      errors: check.errors,
      applied_count: 0,
      kept_count: 0,
      patched_judgment: null,
      post_apply_b7_hits: [],
    };
  }
  const payload = input.decision_payload as ReviewDecisionOutput;
  if (!input.judgment) {
    const applied_count = payload.decisions.filter(d => d.action === 'CHANGE').length;
    const kept_count = payload.decisions.filter(d => d.action === 'KEEP').length;
    return {
      seat,
      stage,
      valid: true,
      errors: [],
      applied_count,
      kept_count,
      patched_judgment: null,
      post_apply_b7_hits: [],
    };
  }
  const { patched, applied, kept, applyErrors } = applyDecisionToJudgment(input.judgment, payload.decisions);
  const postSchemaCheck = validateJudgmentOutput(patched);
  const allErrors = [...applyErrors, ...postSchemaCheck.errors.map(e => `post_patch: ${e}`)];
  if (allErrors.length > 0) {
    return {
      seat,
      stage,
      valid: false,
      errors: allErrors,
      applied_count: 0,
      kept_count: kept,
      patched_judgment: null,
      post_apply_b7_hits: [],
    };
  }
  const b7Hits = detectB7Contradictions(patched);
  return {
    seat,
    stage,
    valid: true,
    errors: [],
    applied_count: applied,
    kept_count: kept,
    patched_judgment: patched,
    post_apply_b7_hits: b7Hits,
  };
}
