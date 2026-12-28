export type DebateRoundTag = 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
export type DebateSide = 'DEFENDER' | 'CHALLENGER';
export type AnswerGrade = 'MEETS' | 'MISSES' | 'FAILS';
export type CollisionStatus =
  | 'STANDS'
  | 'DEFENDER_LINK_BROKEN'
  | 'CHALLENGER_LINK_BROKEN'
  | 'UNDERDETERMINED'
  | 'WITHDRAWN';
export type PremiseGrade = 'SPARED' | 'UNEXHIBITED' | 'CONCEDED' | 'VOID';
export type StandingLevel =
  | 'SELF-SUPPORTED'
  | 'UNBROKEN'
  | 'KEYSTONE HELD'
  | 'KEYSTONE NOT CHALLENGED'
  | 'KEYSTONE BROKEN'
  | 'KEYSTONE NULL'
  | 'ONE LINK FAILED'
  | 'PROP-DEPENDENT'
  | 'COLLAPSED'
  | 'UNPROVEN';
export type VerdictWord = 'DEFENDER WINS' | 'CHALLENGER WINS' | 'HELD' | 'BROKEN' | 'TIE' | 'UNDERDETERMINED';

export interface FourLayerFooting {
  l1_kjv_quote: string;
  l2_word_and_gloss: string;
  l3_cross_ref_quote: string;
  l4_inference: string;
}

export interface PointAtIssueEntry {
  id: string;
  pair: string;
  summary: string;
}

export interface AnswerCheckEntry {
  round: DebateRoundTag;
  side: DebateSide;
  verse_ref: string;
  kjv_quote: string;
  means_claimed: string;
  grade: AnswerGrade;
  round_answer_quote: string;
  layers: FourLayerFooting;
}

export interface CollisionPointEntry {
  defender_link: string;
  challenger_link: string;
  point_id: string;
  status: CollisionStatus;
  forced: boolean;
  layers: FourLayerFooting;
  reason: string;
}

export interface PremiseEntry {
  side: DebateSide;
  premise_num: number;
  grade: PremiseGrade;
  step_quote: string;
  rows_give: string;
  assumes_fact: string;
}

export interface JudgmentOutput {
  points_at_issue: PointAtIssueEntry[];
  answer_checks: AnswerCheckEntry[];
  collision_points: CollisionPointEntry[];
  premises: PremiseEntry[];
  keystone: {
    link_id: string;
    status: 'STANDS' | 'BROKEN' | 'CONCEDED';
    reason: string;
  };
  standing: {
    defense: StandingLevel;
    challenge: StandingLevel;
    which_holds: 'DEFENDER' | 'CHALLENGER' | 'NEITHER';
  };
  result: {
    verdict: VerdictWord;
    reason: string;
  };
}

export interface CureOutput {
  repairs: Array<{
    target_path: string;
    patched_entry_json: string;
  }>;
}

export interface SchemaValidationResult {
  valid: boolean;
  errors: string[];
}

const FOUR_LAYER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['l1_kjv_quote', 'l2_word_and_gloss', 'l3_cross_ref_quote', 'l4_inference'],
  properties: {
    l1_kjv_quote: { type: 'string' },
    l2_word_and_gloss: { type: 'string' },
    l3_cross_ref_quote: { type: 'string' },
    l4_inference: { type: 'string' },
  },
} as const;

export const JUDGMENT_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['points_at_issue', 'answer_checks', 'collision_points', 'premises', 'keystone', 'standing', 'result'],
  properties: {
    points_at_issue: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'pair', 'summary'],
        properties: {
          id: { type: 'string' },
          pair: { type: 'string' },
          summary: { type: 'string' },
        },
      },
    },
    answer_checks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['round', 'side', 'verse_ref', 'kjv_quote', 'means_claimed', 'grade', 'round_answer_quote', 'layers'],
        properties: {
          round: { type: 'string', enum: ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] },
          side: { type: 'string', enum: ['DEFENDER', 'CHALLENGER'] },
          verse_ref: { type: 'string' },
          kjv_quote: { type: 'string' },
          means_claimed: { type: 'string' },
          grade: { type: 'string', enum: ['MEETS', 'MISSES', 'FAILS'] },
          round_answer_quote: { type: 'string' },
          layers: FOUR_LAYER_SCHEMA,
        },
      },
    },
    collision_points: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['defender_link', 'challenger_link', 'point_id', 'status', 'forced', 'layers', 'reason'],
        properties: {
          defender_link: { type: 'string' },
          challenger_link: { type: 'string' },
          point_id: { type: 'string' },
          status: {
            type: 'string',
            enum: ['STANDS', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN', 'UNDERDETERMINED', 'WITHDRAWN'],
          },
          forced: { type: 'boolean' },
          layers: FOUR_LAYER_SCHEMA,
          reason: { type: 'string' },
        },
      },
    },
    premises: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['side', 'premise_num', 'grade', 'step_quote', 'rows_give', 'assumes_fact'],
        properties: {
          side: { type: 'string', enum: ['DEFENDER', 'CHALLENGER'] },
          premise_num: { type: 'integer', minimum: 1 },
          grade: { type: 'string', enum: ['SPARED', 'UNEXHIBITED', 'CONCEDED', 'VOID'] },
          step_quote: { type: 'string' },
          rows_give: { type: 'string' },
          assumes_fact: { type: 'string' },
        },
      },
    },
    keystone: {
      type: 'object',
      additionalProperties: false,
      required: ['link_id', 'status', 'reason'],
      properties: {
        link_id: { type: 'string' },
        status: { type: 'string', enum: ['STANDS', 'BROKEN', 'CONCEDED'] },
        reason: { type: 'string' },
      },
    },
    standing: {
      type: 'object',
      additionalProperties: false,
      required: ['defense', 'challenge', 'which_holds'],
      properties: {
        defense: { type: 'string', enum: ['SELF-SUPPORTED', 'UNBROKEN', 'KEYSTONE HELD', 'KEYSTONE NOT CHALLENGED', 'KEYSTONE BROKEN', 'KEYSTONE NULL', 'ONE LINK FAILED', 'UNPROVEN', 'PROP-DEPENDENT', 'COLLAPSED'] },
        challenge: { type: 'string', enum: ['SELF-SUPPORTED', 'UNBROKEN', 'KEYSTONE HELD', 'KEYSTONE NOT CHALLENGED', 'KEYSTONE BROKEN', 'KEYSTONE NULL', 'ONE LINK FAILED', 'PROP-DEPENDENT', 'COLLAPSED', 'UNPROVEN'] },
        which_holds: { type: 'string', enum: ['DEFENDER', 'CHALLENGER', 'NEITHER'] },
      },
    },
    result: {
      type: 'object',
      additionalProperties: false,
      required: ['verdict', 'reason'],
      properties: {
        verdict: { type: 'string', enum: ['DEFENDER WINS', 'CHALLENGER WINS', 'HELD', 'BROKEN', 'TIE', 'UNDERDETERMINED'] },
        reason: { type: 'string' },
      },
    },
  },
} as const;

// OpenAI strict:true + Gemini responseSchema compliant (all properties required, additionalProperties:false, no untyped objects).
export const CURE_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['repairs'],
  properties: {
    repairs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['target_path', 'patched_entry_json'],
        properties: {
          target_path: { type: 'string' },
          patched_entry_json: { type: 'string' },
        },
      },
    },
  },
} as const;

const ROUNDS = new Set<string>(['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4']);
const SIDES = new Set<string>(['DEFENDER', 'CHALLENGER']);
const ANS_GRADES = new Set<string>(['MEETS', 'MISSES', 'FAILS']);
const COL_STATUSES = new Set<string>(['STANDS', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN', 'UNDERDETERMINED', 'WITHDRAWN']);
const PREM_GRADES = new Set<string>(['SPARED', 'UNEXHIBITED', 'CONCEDED', 'VOID']);
const KEYSTONE_STATUSES = new Set<string>(['STANDS', 'BROKEN', 'CONCEDED']);
const STANDING_LEVELS = new Set<string>(['SELF-SUPPORTED', 'UNBROKEN', 'KEYSTONE HELD', 'KEYSTONE NOT CHALLENGED', 'KEYSTONE BROKEN', 'KEYSTONE NULL', 'ONE LINK FAILED', 'UNPROVEN', 'PROP-DEPENDENT', 'COLLAPSED']);
const CHALLENGE_STANDING_LEVELS = new Set<string>(['SELF-SUPPORTED', 'UNBROKEN', 'KEYSTONE HELD', 'KEYSTONE NOT CHALLENGED', 'KEYSTONE BROKEN', 'KEYSTONE NULL', 'ONE LINK FAILED', 'PROP-DEPENDENT', 'COLLAPSED', 'UNPROVEN']);
const WHICH_HOLDS = new Set<string>(['DEFENDER', 'CHALLENGER', 'NEITHER']);
const VERDICTS = new Set<string>(['DEFENDER WINS', 'CHALLENGER WINS', 'HELD', 'BROKEN', 'TIE', 'UNDERDETERMINED']);

function validateFourLayers(obj: unknown, path: string, errors: string[]): void {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    errors.push(`${path}: must be an object`);
    return;
  }
  const r = obj as Record<string, unknown>;
  for (const k of ['l1_kjv_quote', 'l2_word_and_gloss', 'l3_cross_ref_quote', 'l4_inference']) {
    if (typeof r[k] !== 'string') errors.push(`${path}.${k}: must be string`);
  }
}

export function validateJudgmentOutput(raw: unknown): SchemaValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['root: must be a JSON object'] };
  }
  const o = raw as Record<string, unknown>;

  for (const k of ['points_at_issue', 'answer_checks', 'collision_points', 'premises']) {
    if (!Array.isArray(o[k])) errors.push(`${k}: must be an array`);
  }

  if (Array.isArray(o.points_at_issue)) {
    o.points_at_issue.forEach((p, i) => {
      if (!p || typeof p !== 'object' || Array.isArray(p)) { errors.push(`points_at_issue[${i}]: must be object`); return; }
      const r = p as Record<string, unknown>;
      if (typeof r.id !== 'string' || !r.id.trim()) errors.push(`points_at_issue[${i}].id: required string`);
      if (typeof r.pair !== 'string' || !r.pair.trim()) errors.push(`points_at_issue[${i}].pair: required string`);
      if (typeof r.summary !== 'string') errors.push(`points_at_issue[${i}].summary: must be string`);
    });
  }

  if (Array.isArray(o.answer_checks)) {
    o.answer_checks.forEach((a, i) => {
      if (!a || typeof a !== 'object' || Array.isArray(a)) { errors.push(`answer_checks[${i}]: must be object`); return; }
      const r = a as Record<string, unknown>;
      if (!ROUNDS.has(String(r.round))) errors.push(`answer_checks[${i}].round: invalid`);
      if (!SIDES.has(String(r.side))) errors.push(`answer_checks[${i}].side: invalid`);
      if (!ANS_GRADES.has(String(r.grade))) errors.push(`answer_checks[${i}].grade: invalid`);
      if (typeof r.verse_ref !== 'string' || !r.verse_ref.trim()) errors.push(`answer_checks[${i}].verse_ref: required string`);
      if (typeof r.kjv_quote !== 'string') errors.push(`answer_checks[${i}].kjv_quote: must be string`);
      if (typeof r.means_claimed !== 'string') errors.push(`answer_checks[${i}].means_claimed: must be string`);
      if (typeof r.round_answer_quote !== 'string') errors.push(`answer_checks[${i}].round_answer_quote: must be string`);
      validateFourLayers(r.layers, `answer_checks[${i}].layers`, errors);
    });
  }

  if (Array.isArray(o.collision_points)) {
    o.collision_points.forEach((c, i) => {
      if (!c || typeof c !== 'object' || Array.isArray(c)) { errors.push(`collision_points[${i}]: must be object`); return; }
      const r = c as Record<string, unknown>;
      if (typeof r.defender_link !== 'string' || !r.defender_link.trim()) errors.push(`collision_points[${i}].defender_link: required string`);
      if (typeof r.challenger_link !== 'string' || !r.challenger_link.trim()) errors.push(`collision_points[${i}].challenger_link: required string`);
      if (typeof r.point_id !== 'string' || !r.point_id.trim()) errors.push(`collision_points[${i}].point_id: required string`);
      if (!COL_STATUSES.has(String(r.status))) errors.push(`collision_points[${i}].status: invalid`);
      if (typeof r.forced !== 'boolean') errors.push(`collision_points[${i}].forced: must be boolean`);
      if (typeof r.reason !== 'string') errors.push(`collision_points[${i}].reason: must be string`);
      validateFourLayers(r.layers, `collision_points[${i}].layers`, errors);
    });
  }

  if (Array.isArray(o.premises)) {
    o.premises.forEach((p, i) => {
      if (!p || typeof p !== 'object' || Array.isArray(p)) { errors.push(`premises[${i}]: must be object`); return; }
      const r = p as Record<string, unknown>;
      if (!SIDES.has(String(r.side))) errors.push(`premises[${i}].side: invalid`);
      if (!Number.isInteger(r.premise_num) || Number(r.premise_num) < 1) errors.push(`premises[${i}].premise_num: must be integer >= 1`);
      if (!PREM_GRADES.has(String(r.grade))) errors.push(`premises[${i}].grade: invalid`);
      if (typeof r.step_quote !== 'string') errors.push(`premises[${i}].step_quote: must be string`);
      if (typeof r.rows_give !== 'string') errors.push(`premises[${i}].rows_give: must be string`);
      if (typeof r.assumes_fact !== 'string') errors.push(`premises[${i}].assumes_fact: must be string`);
    });
  }

  const ks = o.keystone as Record<string, unknown> | undefined;
  if (!ks || typeof ks !== 'object' || Array.isArray(ks)) {
    errors.push('keystone: required object');
  } else {
    if (typeof ks.link_id !== 'string' || !ks.link_id.trim()) errors.push('keystone.link_id: required string');
    if (!KEYSTONE_STATUSES.has(String(ks.status))) errors.push('keystone.status: invalid');
    if (typeof ks.reason !== 'string') errors.push('keystone.reason: must be string');
  }

  const st = o.standing as Record<string, unknown> | undefined;
  if (!st || typeof st !== 'object' || Array.isArray(st)) {
    errors.push('standing: required object');
  } else {
    if (!STANDING_LEVELS.has(String(st.defense))) errors.push('standing.defense: invalid');
    if (!CHALLENGE_STANDING_LEVELS.has(String(st.challenge))) errors.push('standing.challenge: invalid');
    if (!WHICH_HOLDS.has(String(st.which_holds))) errors.push('standing.which_holds: invalid');
  }

  const res = o.result as Record<string, unknown> | undefined;
  if (!res || typeof res !== 'object' || Array.isArray(res)) {
    errors.push('result: required object');
  } else {
    if (!VERDICTS.has(String(res.verdict))) errors.push('result.verdict: invalid');
    if (typeof res.reason !== 'string') errors.push('result.reason: must be string');
  }

  return { valid: errors.length === 0, errors };
}

export function validateCureOutput(raw: unknown): SchemaValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['root: must be a JSON object'] };
  }
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.repairs)) {
    return { valid: false, errors: ['repairs: must be an array'] };
  }
  o.repairs.forEach((r, i) => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) {
      errors.push(`repairs[${i}]: must be object`);
      return;
    }
    const rec = r as Record<string, unknown>;
    if (typeof rec.target_path !== 'string' || !rec.target_path.trim()) {
      errors.push(`repairs[${i}].target_path: required non-empty string`);
    }
    if (typeof rec.patched_entry_json !== 'string' || !rec.patched_entry_json.trim()) {
      errors.push(`repairs[${i}].patched_entry_json: required non-empty JSON string`);
    } else {
      try {
        const parsed = JSON.parse(rec.patched_entry_json);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          errors.push(`repairs[${i}].patched_entry_json: must decode to a JSON object`);
        }
      } catch {
        errors.push(`repairs[${i}].patched_entry_json: invalid JSON`);
      }
    }
  });
  return { valid: errors.length === 0, errors };
}
