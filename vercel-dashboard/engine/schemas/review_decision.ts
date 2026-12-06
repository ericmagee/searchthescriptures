import type { SchemaValidationResult } from './judgment.ts';

export type ReviewAction = 'CHANGE' | 'KEEP';

export interface ReviewDecisionItem {
  item_id: string;
  action: ReviewAction;
  target_path: string;
  updated_entry_json: string;
  keep_justification: string;
}

export interface ReviewDecisionOutput {
  decisions: ReviewDecisionItem[];
}

// OpenAI strict:true + Gemini responseSchema compliant:
// Every object has additionalProperties:false, non-empty properties, and 100% of properties listed in required.
export const SENDBACK_DECISION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['decisions'],
  properties: {
    decisions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['item_id', 'action', 'target_path', 'updated_entry_json', 'keep_justification'],
        properties: {
          item_id: { type: 'string' },
          action: { type: 'string', enum: ['CHANGE', 'KEEP'] },
          target_path: { type: 'string' },
          updated_entry_json: { type: 'string' },
          keep_justification: { type: 'string' },
        },
      },
    },
  },
} as const;

export const GATE_DECISION_SCHEMA = SENDBACK_DECISION_SCHEMA;

const VALID_TARGET_PATH = /^(?:points_at_issue|answer_checks|collision_points|premises)\[\d+\]$|^(?:keystone|standing|result)$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function parsePatchEntry(rawItem: Record<string, unknown>): { ok: boolean; obj?: Record<string, unknown>; error?: string } {
  let obj: unknown;
  if (typeof rawItem.updated_entry_json === 'string' && rawItem.updated_entry_json.trim()) {
    try {
      obj = JSON.parse(rawItem.updated_entry_json);
    } catch {
      return { ok: false, error: 'updated_entry_json is not valid JSON' };
    }
  } else if (rawItem.updated_entry && typeof rawItem.updated_entry === 'object' && !Array.isArray(rawItem.updated_entry)) {
    obj = rawItem.updated_entry;
  } else {
    return { ok: false, error: 'updated_entry_json (non-empty JSON object string) is required when action=CHANGE' };
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, error: 'updated_entry_json must decode to a JSON object' };
  }
  const rec = obj as Record<string, unknown>;
  for (const k of Object.keys(rec)) {
    if (FORBIDDEN_KEYS.has(k)) {
      return { ok: false, error: `forbidden property key "${k}" in patch object` };
    }
  }
  return { ok: true, obj: rec };
}

export function validateReviewDecisionOutput(
  raw: unknown,
  stage: 'sendback' | 'gate',
  expectedIds?: readonly string[],
): SchemaValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: [`${stage}: root must be a JSON object`] };
  }
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.decisions)) {
    return { valid: false, errors: [`${stage}: decisions must be an array`] };
  }
  const idRx = stage === 'sendback' ? /^S\d+$/ : /^G\d+$/;
  const seen = new Set<string>();

  o.decisions.forEach((d, i) => {
    if (!d || typeof d !== 'object' || Array.isArray(d)) {
      errors.push(`decisions[${i}]: must be an object`);
      return;
    }
    const r = d as Record<string, unknown>;
    const id = typeof r.item_id === 'string' ? r.item_id.trim() : '';
    if (!idRx.test(id)) errors.push(`decisions[${i}].item_id: expected ${stage === 'sendback' ? 'S<n>' : 'G<n>'}, got "${id}"`);
    if (seen.has(id)) errors.push(`decisions[${i}].item_id: duplicate ${id}`);
    seen.add(id);

    // Strict case-sensitive enum check (rejects lowercase 'keep' / 'change')
    const act = r.action;
    if (act !== 'CHANGE' && act !== 'KEEP') {
      errors.push(`decisions[${i}].action: must be exact uppercase CHANGE or KEEP`);
    }
    const tp = typeof r.target_path === 'string' ? r.target_path.trim() : '';
    if (!VALID_TARGET_PATH.test(tp)) {
      errors.push(`decisions[${i}].target_path: invalid path "${tp}"`);
    }
    if (act === 'CHANGE') {
      const parsed = parsePatchEntry(r);
      if (!parsed.ok) errors.push(`decisions[${i}]: ${parsed.error}`);
    } else if (act === 'KEEP') {
      if (typeof r.keep_justification !== 'string' || r.keep_justification.trim().length < 10) {
        errors.push(`decisions[${i}].keep_justification: required (>=10 chars) when action=KEEP`);
      }
    }
  });

  if (Array.isArray(expectedIds)) {
    for (const reqId of expectedIds) {
      const k = String(reqId).trim();
      if (!seen.has(k)) errors.push(`missing required decision for ${k}`);
    }
  }

  return { valid: errors.length === 0, errors };
}
