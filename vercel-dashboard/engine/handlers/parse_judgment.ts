import { ContractError } from '../core/contracts.ts';
import { b7Scan, krulText, type B7ScanHit, type DebateRoundsMap } from '../core/cure.ts';
import { __RL, type ParsedLine } from '../core/rl.ts';
import { validateJudgmentOutput, type JudgmentOutput } from '../schemas/judgment.ts';
import { detectB7Contradictions, type B7ContradictionHit } from './review_decision.ts';

export interface ParseJudgmentInput {
  seat?: string;
  raw_payload: unknown;
  rounds?: DebateRoundsMap | null;
}

export interface ParsedJudgmentSummary {
  verdict_tag: string | null;
  engine_result_word: string | null;
  defense_standing: string | null;
  challenge_standing: string | null;
  conceded_links: number | null;
  challenger_conceded_links: number | null;
  counted_premises_defender: number[];
  counted_premises_challenger: number[];
  answer_check_count: number;
  collision_count: number;
  keystone_status: string | null;
}

export interface ParseJudgmentResult {
  seat: string | null;
  mode: 'structured' | 'legacy_text';
  valid: boolean;
  errors: string[];
  summary: ParsedJudgmentSummary;
  judgment: JudgmentOutput | null;
  unwrapped_text: string | null;
  json_envelope: Record<string, unknown> | null;
  lines: ParsedLine[];
  b7_structured_hits: B7ContradictionHit[];
  b7_legacy_hits: B7ScanHit[];
}

function tryParseJsonObject(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  if (!cleaned.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

function looksLikeStructuredJudgment(obj: Record<string, unknown>): boolean {
  return (
    Array.isArray(obj.points_at_issue) ||
    Array.isArray(obj.answer_checks) ||
    Array.isArray(obj.collision_points) ||
    (obj.standing !== undefined && typeof obj.standing === 'object') ||
    (obj.result !== undefined && typeof obj.result === 'object')
  );
}

function toNumArray(val: unknown): number[] {
  if (!Array.isArray(val)) return [];
  return val.map(Number).filter(n => Number.isInteger(n) && n >= 1);
}

function toNullableInt(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function extractAuditV61Word(raw: string): string | null {
  let lastWord: string | null = null;
  for (const m of String(raw || '').matchAll(
    /\[AUDIT v61:[^\]]*?\bWORD:\s*(DEFENDER WINS|CHALLENGER WINS|HELD|BROKEN|TIE|UNDERDETERMINED)\b/gi,
  )) {
    lastWord = m[1].toUpperCase();
  }
  return lastWord;
}

function lineFields(
  line: Record<string, unknown> | ParsedLine | undefined,
): Record<string, unknown> | undefined {
  if (!line || typeof line !== 'object') return undefined;
  const rec = line as unknown as { fields?: Record<string, unknown>; f?: Record<string, unknown> };
  return rec.fields ?? rec.f;
}

function extractLegacySummary(
  text: string,
  J: Record<string, unknown> | null,
  lines: Array<Record<string, unknown> | ParsedLine>,
  rawBeforeStrip?: string,
): ParsedJudgmentSummary {
  const auditV61Word = extractAuditV61Word(rawBeforeStrip || '');
  const resultFields = lineFields(lines.find(l => l.form === 'RESULT'));
  const verdictFromLine =
    (typeof resultFields?.result === 'string' && resultFields.result.toUpperCase()) ||
    text.match(/^\s*RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|HELD|BROKEN|TIE|UNDERDETERMINED)\b/im)?.[1]?.toUpperCase() ||
    null;

  // Standalone framework verdict word (Line 1 / `BROKEN.` / `BROKEN --`) or CLAUSE prefix (`BROKEN-1` -> `BROKEN`)
  const clauseFields = lineFields(lines.find(l => l.form === 'CLAUSE'));
  const clauseTag = typeof clauseFields?.tag === 'string' ? clauseFields.tag.toUpperCase() : '';
  const clauseVerdict = clauseTag.match(/^(BROKEN|PARTIAL|HELD)-\d+$/)?.[1] || null;
  const standaloneVerdict =
    text
      .replace(/[*_`]+/g, '')
      .match(/^\s*(BROKEN|PARTIAL|HELD)\b(?=\s*(?:--|\u2014|\u2013|[.:(\[]))/im)?.[1]
      ?.toUpperCase() || null;

  const defStandingFields = lineFields(
    lines.find(l => l.form === 'STANDING' && lineFields(l)?.side === 'DEFENSE'),
  );
  const chalStandingFields = lineFields(
    lines.find(l => l.form === 'STANDING' && lineFields(l)?.side === 'CHALLENGE'),
  );
  const defStandingLine = typeof defStandingFields?.standing === 'string' ? defStandingFields.standing : null;
  const chalStandingLine = typeof chalStandingFields?.standing === 'string' ? chalStandingFields.standing : null;

  const defConcFields = lineFields(
    lines.find(l => l.form === 'CONCEDED' && lineFields(l)?.side === 'DEFENDER'),
  );
  const chalConcFields = lineFields(
    lines.find(l => l.form === 'CONCEDED' && lineFields(l)?.side === 'CHALLENGER'),
  );
  const defConcLine = defConcFields?.n ?? defConcFields?.count ?? null;
  const chalConcLine = chalConcFields?.n ?? chalConcFields?.count ?? null;

  const keystoneFields = lineFields(lines.find(l => l.form === 'KEYSTONE'));
  const keystoneStatus = keystoneFields?.grade ? String(keystoneFields.grade) : null;

  // Match live Postgres judgment_result_word(): trailing [AUDIT v61: ... WORD: <word>] takes precedence over raw RESULT: line.
  // When a JSON envelope carries verdict_tag (e.g. HELD/BROKEN), preserve it in verdict_tag while exposing engine_result_word separately.
  const jsonVerdictTag = typeof J?.verdict_tag === 'string' && J.verdict_tag.trim() ? J.verdict_tag.trim() : null;
  const engine_result_word = auditV61Word || verdictFromLine;
  const verdict_tag =
    jsonVerdictTag ||
    auditV61Word ||
    standaloneVerdict ||
    clauseVerdict ||
    verdictFromLine;

  const defense_standing =
    (typeof J?.defense_standing === 'string' && J.defense_standing.trim()) ||
    defStandingLine;

  const challenge_standing =
    (typeof J?.challenge_standing === 'string' && J.challenge_standing.trim()) ||
    chalStandingLine;

  const conceded_links =
    toNullableInt(J?.conceded_links) ?? toNullableInt(defConcLine);

  const challenger_conceded_links =
    toNullableInt(J?.challenger_conceded_links) ?? toNullableInt(chalConcLine);

  return {
    verdict_tag: verdict_tag ? verdict_tag.toUpperCase() : null,
    engine_result_word: engine_result_word ? engine_result_word.toUpperCase() : null,
    defense_standing: defense_standing ? defense_standing.toUpperCase() : null,
    challenge_standing: challenge_standing ? challenge_standing.toUpperCase() : null,
    conceded_links,
    challenger_conceded_links,
    counted_premises_defender: toNumArray(J?.counted_premises_defender),
    counted_premises_challenger: toNumArray(J?.counted_premises_challenger),
    answer_check_count: lines.filter(l => l.form === 'ANSWER CHECK').length,
    collision_count: lines.filter(l => l.form === 'COLLISION').length,
    keystone_status: keystoneStatus,
  };
}

/**
 * Unified Phase 2 judgment parser handler (`parse-judgment`):
 * - Structured JSON path: validates against `JUDGMENT_OUTPUT_SCHEMA` and runs boundary-anchored
 *   `detectB7Contradictions`.
 * - Legacy text / JSON-wrapped path: unwraps with Rev 18 G2 `krulText` + `cureUnwrap`,
 *   parses structured lines via `__RL`, and scans with Rev 18 `b7Scan`.
 */
export function runParseJudgment(input: ParseJudgmentInput): ParseJudgmentResult {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'parse-judgment input must be an object');
  }
  if (input.raw_payload === undefined || input.raw_payload === null) {
    throw new ContractError(422, 'MISSING_RAW_PAYLOAD', 'raw_payload is required');
  }
  const seat = typeof input.seat === 'string' && input.seat.trim() ? input.seat.trim() : null;

  // Path 1: Structured JudgmentOutput JSON
  const candidateObj = tryParseJsonObject(input.raw_payload);
  if (candidateObj && looksLikeStructuredJudgment(candidateObj)) {
    const check = validateJudgmentOutput(candidateObj);
    if (!check.valid) {
      return {
        seat,
        mode: 'structured',
        valid: false,
        errors: check.errors,
        summary: {
          verdict_tag: null,
          engine_result_word: null,
          defense_standing: null,
          challenge_standing: null,
          conceded_links: null,
          challenger_conceded_links: null,
          counted_premises_defender: [],
          counted_premises_challenger: [],
          answer_check_count: 0,
          collision_count: 0,
          keystone_status: null,
        },
        judgment: null,
        unwrapped_text: null,
        json_envelope: candidateObj,
        lines: [],
        b7_structured_hits: [],
        b7_legacy_hits: [],
      };
    }
    const j = candidateObj as unknown as JudgmentOutput;
    const defCounted = j.premises
      .filter(p => p.side === 'DEFENDER' && (p.grade === 'UNEXHIBITED' || p.grade === 'CONCEDED'))
      .map(p => p.premise_num);
    const chalCounted = j.premises
      .filter(p => p.side === 'CHALLENGER' && (p.grade === 'UNEXHIBITED' || p.grade === 'CONCEDED'))
      .map(p => p.premise_num);
    return {
      seat,
      mode: 'structured',
      valid: true,
      errors: [],
      summary: {
        verdict_tag: j.result.verdict,
        engine_result_word: j.result.verdict,
        defense_standing: j.standing.defense,
        challenge_standing: j.standing.challenge,
        conceded_links: defCounted.length,
        challenger_conceded_links: chalCounted.length,
        counted_premises_defender: defCounted,
        counted_premises_challenger: chalCounted,
        answer_check_count: j.answer_checks.length,
        collision_count: j.collision_points.length,
        keystone_status: j.keystone.status,
      },
      judgment: j,
      unwrapped_text: null,
      json_envelope: candidateObj,
      lines: [],
      b7_structured_hits: detectB7Contradictions(j),
      b7_legacy_hits: [],
    };
  }

  // Path 2: Legacy text or JSON-wrapped reasoning text (Rev 18 G2 krulText + __RL + b7Scan)
  const rawStr = typeof input.raw_payload === 'string' ? input.raw_payload : JSON.stringify(input.raw_payload);
  const { T, J } = krulText(rawStr);
  const judgeText = __RL.judgeText(T).text;
  const lines = __RL.readLines(judgeText);
  const summary = extractLegacySummary(judgeText, J, lines, rawStr);
  const b7Legacy = b7Scan(judgeText, input.rounds || null);

  return {
    seat,
    mode: 'legacy_text',
    valid: Boolean(judgeText.trim()),
    errors: judgeText.trim() ? [] : ['empty unwrapped judgment text'],
    summary,
    judgment: null,
    unwrapped_text: judgeText,
    json_envelope: J,
    lines,
    b7_structured_hits: [],
    b7_legacy_hits: b7Legacy,
  };
}
