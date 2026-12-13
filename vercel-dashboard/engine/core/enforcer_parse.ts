import { __RL } from './rl.ts';

export const ENF_RIGHT_WORDS =
  'MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|DEFENDER WINS|CHALLENGER WINS|DEFENDER|CHALLENGER|NEITHER';

export const RX_ENF = new RegExp(
  `^ENFORCER\\s*:\\s*(?:(?:ITEM|ANSWER|ID)\\s+)?([BVKYHZPRST]\\d+(?:\\.\\d+)?)(?:\\s*(?:\\(\\s*[A-Za-z][\\w.-]*\\s*\\)|,\\s*[A-Za-z][\\w.-]*))?\\s*(?:--|\\u2014|\\u2013|-)\\s*(AGREE|DISAGREE|NO ANSWER)\\s*(?:--|\\u2014|\\u2013|-)?\\s*(?:RIGHT\\s*:\\s*(${ENF_RIGHT_WORDS})\\s*(?:--|\\u2014|\\u2013|-)?)?\\s*(.*)$`,
  'i',
);

export const RX_SEAT_FIRST =
  /^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRST]\d+(?:\.\d+)?)\s*\)\s*((?:--|\u2014|\u2013|-)[\s\S]*)$/i;

export const RX_SEAT_ONLY = new RegExp(
  `^ENFORCER\\s*:\\s*(?:(?:JUDGE|SEAT)\\s+)?([A-Za-z][\\w.-]*)\\s*(?:--|\\u2014|\\u2013|-)\\s*(AGREE|DISAGREE|NO ANSWER)\\s*(?:--|\\u2014|\\u2013|-)?\\s*(?:RIGHT\\s*:\\s*(${ENF_RIGHT_WORDS})\\s*(?:--|\\u2014|\\u2013|-)?)?\\s*(.*)$`,
  'i',
);

export const RX_RR = new RegExp(
  `^ENFORCER\\s*:\\s*(?:(?:ITEM|ANSWER|ID)\\s+)?([A-Z]+\\d+\\.\\d+)(?:\\s*(?:\\(\\s*[A-Za-z][\\w.-]*\\s*\\)|,\\s*[A-Za-z][\\w.-]*))?\\s*(?:--|\\u2014|\\u2013|-)\\s*(AGREE|DISAGREE|NO ANSWER)\\s*(?:--|\\u2014|\\u2013|-)?\\s*(?:RIGHT\\s*:\\s*(${ENF_RIGHT_WORDS})\\s*(?:--|\\u2014|\\u2013|-)?)?\\s*(.*)$`,
  'i',
);

export interface EnforcerItemMeta {
  id: string;
  seat?: string | null;
  rule?: string | null;
  item?: string | null;
  grade?: string | null;
  flagged_line?: string | null;
  response_line?: string | null;
  [key: string]: unknown;
}

export interface ParsedEnforcerVerdict {
  v: string;
  right: string;
  why?: string;
}

export interface RereadParsedVerdict {
  v: string;
  right: string;
  why: string;
  line: string;
}

function ri12Conceded(line: string): ReturnType<typeof __RL.readLine> | null {
  try {
    const r = __RL.readLine(String(line == null ? '' : line).trim());
    return r && r.form === 'CONCEDED' && r.f && !r.f.restated && !r.f.why ? r : null;
  } catch {
    return null;
  }
}

export function eplSame(ids: EnforcerItemMeta[] | undefined): boolean {
  if (!Array.isArray(ids) || ids.length < 2 || ids.some(x => x.rule !== ids[0].rule)) return false;
  const a = ids.map(x => String(x.grade || '') + '|' + String(x.flagged_line || ''));
  return a.every(y => y === a[0]);
}

export function eplOk(ids: EnforcerItemMeta[] | undefined): boolean {
  if (!Array.isArray(ids) || ids.length < 2 || ids.some(x => x.rule !== ids[0].rule)) return false;
  const g = (x: EnforcerItemMeta): string | null => {
    if (x.rule === 'E-PREM') {
      const r = ri12Conceded(String(x.flagged_line || ''));
      const spared = r ? r.f.n === 0 : /CONCEDED LINKS\s*:\s*0\b/i.test(String(x.flagged_line || ''));
      return spared ? 'SPARED' : null;
    }
    return String(x.grade || '') + '|' + String(x.flagged_line || '');
  };
  const a = ids.map(g);
  return a[0] !== null && a.every(y => y === a[0]);
}

export function normalizeSeatFirstLine(rawLine: string): { line: string; flipped: boolean } {
  const cleaned = rawLine.replace(/[*_`]+/g, '').trim();
  const sf = cleaned.match(RX_SEAT_FIRST);
  if (sf && !/^[BVKYHZPRST]\d/i.test(sf[1])) {
    return { line: 'ENFORCER: ' + sf[2] + ' (' + sf[1] + ') ' + sf[3], flipped: true };
  }
  return { line: cleaned, flipped: false };
}

export function extractChoiceText(resp: unknown): string {
  const r = resp as { choices?: Array<{ message?: { content?: unknown } }> } | null | undefined;
  return String(r?.choices?.[0]?.message?.content ?? '');
}

export interface ResendV1ParseResult {
  v1: Record<string, { v: string; right: string }>;
}

/**
 * Parses first-pass Judge Enforcer replies identically to Judge_Enforcer_Resend_Build.js.
 */
export function parseResendV1Replies(
  batches: Array<{ ids?: EnforcerItemMeta[] }>,
  responses: unknown[],
): Record<string, { v: string; right: string }> {
  const V1: Record<string, { v: string; right: string }> = {};
  responses.forEach((r, i) => {
    let txt = '';
    try {
      const rr = r as { choices: Array<{ message: { content?: unknown } }> };
      txt = String(rr.choices[0].message.content || '');
    } catch {
      return;
    }
    if (!txt.trim()) return;
    const sk: RegExpMatchArray[] = [];
    for (const l of txt.split('\n')) {
      const { line: t } = normalizeSeatFirstLine(l);
      const m = t.match(RX_ENF);
      if (m && !/\./.test(m[1])) {
        const cands = ((batches[i] || {}).ids || []).filter(x =>
          String(x.id).toUpperCase().startsWith(m[1].toUpperCase() + '.'),
        );
        if (cands.length > 1 && eplSame(cands)) {
          for (const x of cands) {
            const id = String(x.id).toUpperCase();
            if (!V1[id]) V1[id] = { v: m[2].toUpperCase(), right: (m[3] || '').toUpperCase() };
          }
          continue;
        }
        if (cands.length !== 1) continue;
        m[1] = cands[0].id;
      }
      if (m) {
        V1[m[1].toUpperCase()] = { v: m[2].toUpperCase(), right: (m[3] || '').toUpperCase() };
        continue;
      }
      const s = t.match(RX_SEAT_ONLY);
      if (s && !/^[BVKYHZPRST]\d/i.test(s[1])) sk.push(s);
    }
    if (sk.length) {
      const ids = (batches[i] || {}).ids || [];
      if (
        ids.length === sk.length &&
        sk.map(s => s[1].toLowerCase()).join('|') === ids.map(x => String(x.seat || '').toLowerCase()).join('|')
      ) {
        ids.forEach((x, k) => {
          const id = String(x.id).toUpperCase();
          if (!V1[id]) {
            const s = sk[k];
            V1[id] = { v: s[2].toUpperCase(), right: (s[3] || '').toUpperCase() };
          }
        });
      }
    }
  });
  return V1;
}

export interface Es2ParseResult {
  v2: Record<string, { v: string; right: string; why: string }>;
  errAt: Record<number, string>;
  errors: string[];
}

/**
 * Parses second-sample Judge Enforcer Resend Call responses identically to
 * pkgES2 in Judge_Enforcer_Record.js (line 314).
 */
export function parseEs2Replies(
  s2Batches: Array<{ ids?: EnforcerItemMeta[] }>,
  s2Responses: unknown[],
): Es2ParseResult {
  const V2: Record<string, { v: string; right: string; why: string }> = {};
  const errAt: Record<number, string> = {};
  const errors: string[] = [];
  s2Responses.forEach((r, ci) => {
    let t = '';
    try {
      const rr = r as { choices: Array<{ message: { content?: unknown }; finish_reason?: string }> };
      t = String(rr.choices[0].message.content || '');
    } catch {
      const rr = r as { error?: { message?: unknown } | unknown; message?: unknown } | null | undefined;
      const eMsg =
        rr && rr.error
          ? ((rr.error as { message?: unknown }).message || JSON.stringify(rr.error))
          : rr && rr.message;
      const w = 's2 call ' + (ci + 1) + ': no reply (' + String(eMsg || 'empty').slice(0, 160) + ')';
      errAt[ci] = w;
      errors.push(w);
      return;
    }
    if (!t.trim()) {
      const rr = r as { choices: Array<{ finish_reason?: string }> };
      const fr = rr.choices[0].finish_reason;
      const w = 's2 call ' + (ci + 1) + ': empty content' + (fr ? ' (finish_reason ' + fr + ')' : '');
      errAt[ci] = w;
      errors.push(w);
      return;
    }
    const sk: RegExpMatchArray[] = [];
    for (const l of t.split('\n')) {
      const { line: __t } = normalizeSeatFirstLine(l);
      const m = __t.match(RX_ENF);
      if (m && !/\./.test(m[1])) {
        const __c = ((s2Batches[ci] || {}).ids || []).filter(x =>
          String(x.id).toUpperCase().startsWith(m[1].toUpperCase() + '.'),
        );
        if (__c.length > 1 && eplOk(__c)) {
          for (const x of __c) {
            const id = String(x.id).toUpperCase();
            if (!V2[id]) V2[id] = { v: m[2].toUpperCase(), right: (m[3] || '').toUpperCase(), why: m[4].trim() };
          }
          continue;
        }
        if (__c.length !== 1) continue;
        m[1] = __c[0].id;
      }
      if (m) {
        V2[m[1].toUpperCase()] = { v: m[2].toUpperCase(), right: (m[3] || '').toUpperCase(), why: m[4].trim() };
        continue;
      }
      const s = __t.match(RX_SEAT_ONLY);
      if (s && !/^[BVKYHZPRST]\d/i.test(s[1])) sk.push(s);
    }
    if (sk.length) {
      const ids = (s2Batches[ci] || {}).ids || [];
      if (
        ids.length === sk.length &&
        sk.map(s => s[1].toLowerCase()).join('|') === ids.map(x => String(x.seat || '').toLowerCase()).join('|')
      ) {
        ids.forEach((x, k) => {
          const id = String(x.id).toUpperCase();
          if (!V2[id]) {
            const s = sk[k];
            V2[id] = { v: s[2].toUpperCase(), right: (s[3] || '').toUpperCase(), why: s[4].trim() };
          }
        });
      }
    }
  });
  return { v2: V2, errAt, errors };
}

/**
 * Parses Reread Call responses identically to Reread_Record.js line 13.
 */
export function parseRereadReplyMap(txt: string): Record<string, RereadParsedVerdict> {
  const V: Record<string, RereadParsedVerdict> = {};
  for (const l0 of txt.replace(/\\n/g, '\n').split('\n')) {
    const l = l0
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-•>]\s*)?/, '')
      .trim();
    const m = l.match(RX_RR);
    if (!m) continue;
    const id = m[1].toUpperCase();
    if (V[id]) continue;
    V[id] = {
      v: m[2].toUpperCase(),
      right: (m[3] || '').toUpperCase(),
      why: (m[4] || '').trim(),
      line: l,
    };
  }
  return V;
}

// ============================================================================
// Wave L (`v0.21.0`, `BUG-TS9-ENFORCER-FOUR-LAYERS`): four-layer DISAGREE reason parsing
// ============================================================================

export interface FourLayerWhy {
  /** Text after the first `[L1]` tag (up to the next layer tag), separators trimmed. */
  l1: string | null;
  /** Every `[L2]` segment, separators trimmed. */
  l2: string[];
  /** Every `[L3]` segment, separators trimmed. */
  l3: string[];
  /** Text after the first `[L4]` tag, separators trimmed. */
  l4: string | null;
}

/**
 * Normalizes a four-layer Enforcer reason so the tags parse whatever markdown the model wrapped
 * around them: strips stray `**` / `__` / backticks around `[L1]`..`[L4]`, tolerates `[ L2 ]` and
 * `L2:` spacing variants inside brackets, and leaves `|` and `;` separators in place for
 * `parseFourLayerWhy` to trim.
 */
export function normalizeFourLayerWhy(why: unknown): string {
  return String(why == null ? '' : why)
    .replace(/(?:\*\*|__|`)+\s*(\[\s*L[1-4]\s*\])\s*(?:\*\*|__|`)*/gi, '$1')
    .replace(/(\[\s*L[1-4]\s*\])\s*(?:\*\*|__|`)+/gi, '$1')
    .replace(/\[\s*L\s*([1-4])\s*\]/gi, '[L$1]')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits a (normalized) four-layer Enforcer reason into its `[L1]`..`[L4]` segments. Segments are
 * separated by the next layer tag; a trailing `|` or `;` separator and surrounding spaces are trimmed.
 */
export function parseFourLayerWhy(why: unknown): FourLayerWhy {
  const s = normalizeFourLayerWhy(why);
  const out: FourLayerWhy = { l1: null, l2: [], l3: [], l4: null };
  const tagRe = /\[L([1-4])\]/g;
  const hits: Array<{ n: number; start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(s)) !== null) {
    hits.push({ n: Number(m[1]), start: m.index, end: m.index + m[0].length });
  }
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (h.n === 4 && out.l4 === null) {
      // Once [L4] begins, preserve inline [L1]..[L3] back-references inside [L4] instead of
      // truncating the inference sentence; only stop if another [L4] tag appears later.
      const nextL4 = hits.slice(i + 1).find(x => x.n === 4);
      const stop = nextL4 ? nextL4.start : s.length;
      out.l4 = s
        .slice(h.end, stop)
        .replace(/^[\s:|;,-]+/, '')
        .replace(/[\s|;,]+$/, '')
        .trim();
      break;
    }
    const stop = i + 1 < hits.length ? hits[i + 1].start : s.length;
    const seg = s
      .slice(h.end, stop)
      .replace(/^[\s:|;,-]+/, '')
      .replace(/[\s|;,]+$/, '')
      .trim();
    if (h.n === 1 && out.l1 === null) out.l1 = seg;
    else if (h.n === 2) out.l2.push(seg);
    else if (h.n === 3) out.l3.push(seg);
  }
  return out;
}
