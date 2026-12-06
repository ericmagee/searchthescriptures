import { ContractError, type PassScope } from '../core/contracts.ts';
import { __RL, type ParsedLine } from '../core/rl.ts';
import { acx531G, acx531Same, acx531Seg, roleForScope, wnOff390, type AcxGradeLine } from '../core/text_utils.ts';

export type SendBackExtractOperation =
  | 'bundle'
  | 'filter_disagreements'
  | 'format_why'
  | 'read_verdict_lines'
  | 'extract_acx_items'
  | 'classify_eans_pair'
  | 'strip_working_notes';

export interface AcxFactInput {
  side: 'DEFENDER' | 'CHALLENGER';
  n: number;
  k?: number;
  fact: string;
  r2?: boolean;
  both_not_stated?: boolean;
}

export interface AcxEnvelopeInput {
  m524?: boolean;
  facts?: AcxFactInput[];
}

export interface SendBackExtractInput {
  operation?: SendBackExtractOperation;
  scope?: PassScope;
  e421_rows?: Array<Record<string, unknown>>;
  e428_rows?: Array<Record<string, unknown>>;
  cure_reason?: string;
  raw_text?: string;
  acx?: AcxEnvelopeInput | null;
  verdict_raw?: string;
  grade?: string;
  right?: string;
  working_note_text?: string;
}

export interface AcxExtractedItem {
  side: 'DEFENDER' | 'CHALLENGER';
  n: number;
  k: number;
  fact: string;
  r2: boolean;
  line: string;
}

function assertScope(scope: unknown): PassScope {
  if (scope === undefined) return 'panel';
  if (scope === 'panel' || scope === 'alternate' || scope === 'r2') return scope;
  throw new ContractError(422, 'INVALID_SCOPE', `scope must be panel | alternate | r2, got ${String(scope)}`);
}

/** Exact Send_Back_Build.js line 813 disagreement filter. */
export function filterSendBackDisagreements(
  e421Rows: Array<Record<string, unknown>> = [],
  e428Rows: Array<Record<string, unknown>> = [],
  scope: PassScope = 'panel',
): Array<Record<string, unknown>> {
  const targetRole = roleForScope(scope);
  return ([] as Array<Record<string, unknown>>)
    .concat(e421Rows, e428Rows)
    .filter(
      x =>
        Boolean(x) &&
        x.seat_role === targetRole &&
        x.rule !== 'K-W' &&
        x.rule !== 'K-CON' &&
        /^ENFORCER (?:DISAGREE|NO ANSWER)\b/.test(String(x.cure_reason || '')),
    );
}

/** Exact Send_Back_Build.js line 877 why formatter. */
export function formatSendBackWhy(cureReason: unknown): string {
  return String(cureReason || '')
    .replace(/^ENFORCER (?:DISAGREE|NO ANSWER)\s*:?\s*/, '')
    .replace(/\s*\((?:judge cure [A-Z]+; )?(?:RECORD-ONLY )?TRIAL[^)]*\)\s*$/, '')
    .trim();
}

function acxLine(raw: unknown, side: 'DEFENDER' | 'CHALLENGER'): { line: string; r: AcxGradeLine } | null {
  for (const l of String(raw == null ? '' : raw)
    .replace(/\\n/g, '\n')
    .split('\n')) {
    const r = acx531G(l);
    if (r && r.side === side) return { line: l.trim(), r };
  }
  return null;
}

function acx531R2Grade(
  raw: unknown,
  side: 'DEFENDER' | 'CHALLENGER',
  n: number,
  fact: string,
): { grade: 'COUNTED' | 'SPARED'; k: number | null; line: string } {
  const L = acxLine(raw, side);
  if (!L) return { grade: 'SPARED', k: null, line: '' };
  if (L.r.g[n] === 'COUNTED') return { grade: 'COUNTED', k: n, line: L.line };
  const k = Object.keys(L.r.g)
    .map(Number)
    .find(idx => idx !== n && L.r.g[idx] === 'COUNTED' && acx531Same(fact, acx531Seg(L.line, idx)));
  return k != null ? { grade: 'COUNTED', k, line: L.line } : { grade: 'SPARED', k: null, line: L.line };
}

/** Exact Send_Back_Build.js lines 18-21 E-ASSUME extractor. */
export function extractAcxItems(acx: AcxEnvelopeInput | null | undefined, raw: unknown): AcxExtractedItem[] {
  if (!acx || !acx.m524 || !Array.isArray(acx.facts)) return [];
  const out: AcxExtractedItem[] = [];
  for (const f of acx.facts) {
    if (!f || !f.both_not_stated || f.r2) continue;
    const L = acxLine(raw, f.side);
    if (f.r2) {
      const r = acx531R2Grade(raw, f.side, f.n, f.fact);
      if (r.grade !== 'SPARED') continue;
    } else {
      const r = L ? L.r : null;
      const g = r ? (f.n in r.g ? r.g[f.n] : !Object.keys(r.g).length && r.n === 0 ? 'SPARED' : null) : null;
      if (g !== 'SPARED') continue;
    }
    out.push({
      side: f.side,
      n: f.n,
      k: f.k || 1,
      fact: f.fact,
      r2: Boolean(f.r2),
      line: L ? L.line : '',
    });
  }
  return out;
}

/** Exact Package B 1C E-ANS bidirectional qualifier (Judge_Enforcer_Resend_Build.js lines 28-29). */
export function classifyEansDirection(grade: unknown, right: unknown): {
  grade_norm: string;
  right_norm: string;
  qualifies_1c: boolean;
} {
  const g0 = String(grade || '').toUpperCase();
  const grade_norm = g0 === 'FAILS' ? 'MISSES' : g0;
  const right_norm = String(right || '').toUpperCase();
  const qualifies_1c =
    (grade_norm === 'MEETS' && right_norm === 'MISSES') || (grade_norm === 'MISSES' && right_norm === 'MEETS');
  return { grade_norm, right_norm, qualifies_1c };
}

const ACX531_STOP = new Set([
  'the', 'and', 'for', 'that', 'with', 'from', 'this', 'have', 'was', 'were', 'are', 'not',
  'but', 'his', 'her', 'him', 'she', 'they', 'them', 'their', 'unto', 'into', 'upon', 'shall',
  'will', 'hath', 'which', 'what', 'when', 'where', 'also', 'only', 'than', 'then', 'there',
]);

/**
 * Matches live Rev 41 `Assume Check Record` / `LIB[3563]` ellipsis + same-clause name/content
 * verification (`BUG-44939-2` fix):
 * - Splits KEEP quote on `...` / `\u2026` / `[...]`, retains EVERY non-empty segment,
 *   requires TOTAL words across all segments >= 4, and verifies EVERY segment in order
 *   on word boundaries against `sourceQuotes`.
 * - For >= 2 names in `factText`, requires all names (with `-ic` stem match, e.g. `davidic` -> `david`)
 *   to co-occur inside the SAME clause (`split(/[;.!?]+/)`) without cross-clause scattering.
 */
export function verifyAcxKeepQuote(quote: string, sourceQuotes: string[], factText: string): {
  matched: boolean;
  reason: string;
} {
  const norm = (s: string): string =>
    String(s || '')
      .toLowerCase()
      .replace(/['\u2019]s\b/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const segs = String(quote || '')
    .split(/\s*(?:\[\s*\.\.\.\s*\]|\.\.\.|\u2026)\s*/)
    .map(norm)
    .filter(Boolean);

  const totalWords = segs.reduce((acc, seg) => acc + seg.split(' ').filter(Boolean).length, 0);
  if (!segs.length || totalWords < 4) {
    return { matched: false, reason: `total quote words (${totalWords}) < 4` };
  }

  const normSources = (sourceQuotes || []).map(norm).filter(Boolean);
  const segMatch = normSources.some(src => {
    const padded = ` ${src} `;
    let pos = 0;
    for (const seg of segs) {
      const needle = ` ${seg} `;
      const idx = padded.indexOf(needle, pos);
      if (idx < 0) return false;
      pos = idx + needle.length - 1;
    }
    return true;
  });
  if (!segMatch) return { matched: false, reason: 'every quote segment must match in order on word boundaries' };

  const names = [...new Set((String(factText || '').match(/\b[A-Z][a-z]{2,}\b/g) || []).map(x => x.toLowerCase()))]
    .filter(w => !ACX531_STOP.has(w));
  const stemMatch = (textNorm: string, name: string): boolean => {
    const padded = ` ${textNorm} `;
    if (padded.includes(` ${name} `)) return true;
    if (name.endsWith('ic') && name.length >= 5) {
      const root = name.slice(0, -2);
      if (padded.includes(` ${root} `)) return true;
    }
    return false;
  };

  if (names.length >= 2) {
    const clauses = String(quote || '')
      .split(/[;.!?]+/)
      .map(norm)
      .filter(Boolean);
    const sameClause = clauses.some(cl => names.every(n => stemMatch(cl, n)));
    return sameClause
      ? { matched: true, reason: `all ${names.length} names co-occur in the same clause` }
      : { matched: false, reason: 'names scattered across clauses or missing (BUG-44939-2 guard)' };
  }

  const qNorm = norm(quote);
  const content = norm(factText)
    .split(' ')
    .filter(w => w.length >= 4 && !ACX531_STOP.has(w));
  const needed = names.length === 1 ? 1 : 2;
  const hitCount = [...new Set(content)].filter(w => stemMatch(qNorm, w)).length;
  return hitCount >= needed
    ? { matched: true, reason: `content overlap ${hitCount} >= ${needed}` }
    : { matched: false, reason: `content overlap ${hitCount} < ${needed}` };
}

export function runSendbackExtract(input: SendBackExtractInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'MISSING_INPUT', 'sendback-extract input must be an object');
  }
  const op: SendBackExtractOperation = input.operation || 'bundle';
  const scope = assertScope(input.scope);

  const VALID_OPS: readonly SendBackExtractOperation[] = [
    'bundle',
    'filter_disagreements',
    'format_why',
    'read_verdict_lines',
    'extract_acx_items',
    'classify_eans_pair',
    'strip_working_notes',
  ];
  if (!VALID_OPS.includes(op)) {
    throw new ContractError(422, 'INVALID_OPERATION', `unsupported sendback-extract operation: ${String(op)}`);
  }

  if (op === 'filter_disagreements') {
    const dis = filterSendBackDisagreements(input.e421_rows || [], input.e428_rows || [], scope);
    return { dis, count: dis.length };
  }
  if (op === 'format_why') {
    return { why: formatSendBackWhy(input.cure_reason) };
  }
  if (op === 'read_verdict_lines') {
    const raw = String(input.raw_text ?? '');
    const stored = __RL.readStored(raw);
    const lines: ParsedLine[] = __RL.readLines(__RL.judgeText(raw));
    return { judge_text: __RL.judgeText(raw), stored, lines };
  }
  if (op === 'extract_acx_items') {
    return {
      items: extractAcxItems(input.acx, input.verdict_raw),
      defender_line: acxLine(input.verdict_raw, 'DEFENDER'),
      challenger_line: acxLine(input.verdict_raw, 'CHALLENGER'),
    };
  }
  if (op === 'classify_eans_pair') {
    return classifyEansDirection(input.grade, input.right);
  }
  if (op === 'strip_working_notes') {
    return { text: wnOff390(input.working_note_text) };
  }

  const res: Record<string, unknown> = { scope };
  if (input.e421_rows !== undefined || input.e428_rows !== undefined) {
    res.dis = filterSendBackDisagreements(input.e421_rows || [], input.e428_rows || [], scope);
  }
  if (input.cure_reason !== undefined) {
    res.why = formatSendBackWhy(input.cure_reason);
  }
  if (input.raw_text !== undefined) {
    const raw = String(input.raw_text);
    res.stored = __RL.readStored(raw);
    res.lines = __RL.readLines(__RL.judgeText(raw));
  }
  if (input.acx !== undefined) {
    res.acx_items = extractAcxItems(input.acx, input.verdict_raw);
  }
  if (input.grade !== undefined || input.right !== undefined) {
    res.eans = classifyEansDirection(input.grade, input.right);
  }
  if (input.working_note_text !== undefined) {
    res.clean_text = wnOff390(input.working_note_text);
  }
  return res;
}
