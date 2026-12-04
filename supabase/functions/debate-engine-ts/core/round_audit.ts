import { ContractError } from './contracts.ts';

/**
 * Live Rev 41 held-record cap (`Init with Guards` `RC_CAP = 49`).
 */
export const RC_CAP = 49;

export interface RetrievalCheckInput {
  run_token?: string | null;
  has_oracle_seat: boolean;
  items: Array<Record<string, unknown> | null | undefined>;
}

export interface RetrievalCheckResult {
  run_token: string | null;
  retrieval_error: string | null;
  rows: number;
}

/**
 * Matches live Rev 41 `Retrieval Check`: treats `(x.message !== undefined && x.id === undefined)`
 * and `(x.code !== undefined && x.id === undefined)` as retrieval errors alongside `x.error !== undefined`.
 * Fails closed when `has_oracle_seat === true`.
 */
export function checkRetrievalError(input: RetrievalCheckInput): RetrievalCheckResult {
  const tok = input.run_token ? String(input.run_token) : null;
  const items = Array.isArray(input.items) ? input.items : [];
  const er = items.find(
    x =>
      x &&
      (x.error !== undefined ||
        (x.message !== undefined && x.id === undefined) ||
        (x.code !== undefined && x.id === undefined)),
  );
  let msg: string | null = null;
  if (er) {
    const e = er.error !== undefined ? er.error : er;
    if (e && typeof e === 'object' && ('message' in e || 'description' in e)) {
      const rec = e as { message?: unknown; description?: unknown };
      const prefix = er.error === undefined && er.code ? `${String(er.code)}: ` : '';
      msg = (prefix + String(rec.message || rec.description || '')).slice(0, 300);
    } else if (typeof e === 'string') {
      msg = (e || 'empty error').slice(0, 300);
    } else {
      msg = JSON.stringify(e).slice(0, 300);
    }
  }
  if (er && input.has_oracle_seat) {
    throw new ContractError(
      422,
      'RETRIEVAL_ERROR',
      `held-conclusion retrieval failed on a run with an Oracle seat; stopped before any engine call. ${msg}${tok ? ` run_token=${tok}` : ''}`,
    );
  }
  return {
    run_token: tok,
    retrieval_error: msg,
    rows: items.filter(x => x && x.id !== undefined).length,
  };
}

export interface GuardRowLike {
  active?: boolean;
  compaction_read?: boolean;
  [key: string]: unknown;
}

/**
 * Matches live Rev 41 `Fetch Drift Guards` + `Resolve Seats` L30:
 * includes rows where `active === true || compaction_read === true`.
 */
export function filterActiveGuards<T extends GuardRowLike>(rows: T[]): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter(x => Boolean(x && (x.active === true || x.compaction_read === true)));
}

export interface HeldRecordCapAuditResult {
  raw_count: number;
  kept_count: number;
  dropped_labels: string[];
  rpc_error: string | null;
  audit_lines: string[];
}

/**
 * Matches live Rev 41 `Build Save Body` L288: emits `[AUDIT: HELD RECORD CAP ...]`
 * when `raw_count > kept_count` and `[AUDIT: HELD RECORD EMPTY/ERROR ...]` when
 * `rpc_error` is present or `raw_count === 0`.
 */
export function auditHeldRecordCap(input: {
  rc_count: number;
  rc_raw_count?: number | null;
  rc_dropped_labels?: string[];
  rc_rpc_error?: string | null;
}): HeldRecordCapAuditResult {
  const kept = Number(input.rc_count || 0);
  const raw = input.rc_raw_count != null ? Number(input.rc_raw_count) : kept;
  const dropped = Array.isArray(input.rc_dropped_labels) ? input.rc_dropped_labels.map(String) : [];
  const rpcErr = input.rc_rpc_error
    ? String(input.rc_rpc_error).replace(/[\[\]\r\n]+/g, ' ').slice(0, 200)
    : null;
  const audit_lines: string[] = [];
  if (raw > kept) {
    audit_lines.push(
      `[AUDIT: HELD RECORD CAP (record-only) -- RAW: ${raw}; KEPT: ${kept}; DROPPED (${dropped.length}): ${dropped.length ? dropped.join(', ') : 'none'}]`,
    );
  }
  if (rpcErr || raw === 0) {
    audit_lines.push(
      `[AUDIT: HELD RECORD EMPTY/ERROR (record-only) -- ${rpcErr ? `RPC ERROR: ${rpcErr}` : '0 ROWS RETURNED (fought without held record)'}; RAW: ${raw}; KEPT: ${kept}]`,
    );
  }
  return { raw_count: raw, kept_count: kept, dropped_labels: dropped, rpc_error: rpcErr, audit_lines };
}

const VERSE_REF_RX =
  /\b((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\s+(\d{1,3}):(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?/g;

/**
 * Extracts canonical verse keys (`Book ch:v`), expanding ranges up to `cap` verses per range
 * (matching live `REFP.keys(s, { scoped: true, cap: 12 })`).
 */
export function extractScopedVerseKeys(text: string, cap = 12): string[] {
  const out: string[] = [];
  const s = String(text || '');
  for (const m of s.matchAll(VERSE_REF_RX)) {
    const book = m[1].replace(/\s+/g, ' ').trim();
    const ch = Number(m[2]);
    const v1 = Number(m[3]);
    const v2Raw = m[4] ? Number(m[4]) : v1;
    const v2 = v2Raw >= v1 ? Math.min(v2Raw, v1 + Math.max(1, cap) - 1) : v1;
    for (let v = v1; v <= v2; v++) {
      out.push(`${book} ${ch}:${v}`);
    }
  }
  return out;
}

export interface RoundNewVersesEntry {
  new_count: number;
  total_count: number;
  new_verses: string[];
}

export interface DefenderNewVersesAudit {
  rounds: Record<'R1' | 'R2' | 'R3' | 'R4', RoundNewVersesEntry>;
  unique_total: number;
  audit_line: string;
}

/**
 * Matches live Rev 41 `Build Save Body` L287 (`__P6B`): tracks new vs total unique verse
 * citations across defender rounds R1..R4 and emits `[AUDIT: DEFENDER NEW VERSES (P6b, record-only) ...]`.
 */
export function auditDefenderNewVerses(rounds: {
  r1?: string | null;
  r2?: string | null;
  r3?: string | null;
  r4?: string | null;
}): DefenderNewVersesAudit {
  const seq: Array<['R1' | 'R2' | 'R3' | 'R4', string]> = [
    ['R1', String(rounds.r1 || '')],
    ['R2', String(rounds.r2 || '')],
    ['R3', String(rounds.r3 || '')],
    ['R4', String(rounds.r4 || '')],
  ];
  const seen = new Set<string>();
  const parts: string[] = [];
  const by = {} as Record<'R1' | 'R2' | 'R3' | 'R4', RoundNewVersesEntry>;
  let uniqueTotal = 0;

  for (const [k, txt] of seq) {
    const u = [...new Set(txt ? extractScopedVerseKeys(txt, 12) : [])];
    const nw = u.filter(v => !seen.has(v));
    nw.forEach(v => seen.add(v));
    uniqueTotal += nw.length;
    by[k] = { new_count: nw.length, total_count: u.length, new_verses: nw };
    parts.push(`${k}: ${nw.length} new (${u.length} total)`);
  }

  return {
    rounds: by,
    unique_total: uniqueTotal,
    audit_line: `[AUDIT: DEFENDER NEW VERSES (P6b, record-only) -- ${parts.join('; ')}; UNIQUE: ${uniqueTotal}]`,
  };
}

export interface DeclaredLinkEntry {
  n: number;
  text: string;
}

/**
 * Matches live Rev 41 `C4P.dlinks` (`LIB[3763..3770]`): parses numbered links inside the
 * `DECLARED CHAIN` section of R1 (defender `cr1` uses `D?`, challenger `gr1` uses `C?`).
 */
export function parseDeclaredLinks(round1Text: string, side: 'D' | 'C' = 'D'): DeclaredLinkEntry[] {
  const t = String(round1Text || '');
  const i = t.search(/DECLARED CHAIN\b/i);
  if (i < 0) return [];
  const lines = t.slice(i).split('\n').slice(1);
  const pfx = side === 'C' ? 'C' : 'D';
  const headRe = new RegExp(`^\\s*(?:#+\\s*)?[*_]*\\s*${pfx}?([0-9]+)[*_]*(?:[.:)](?![0-9])|\\s*(?:--|[-\\u2014\\u2013]))\\s*(.*)$`);
  const out: DeclaredLinkEntry[] = [];
  let cur: DeclaredLinkEntry | null = null;
  let started = false;

  for (const l of lines) {
    const m = l.match(headRe);
    if (m) {
      started = true;
      cur = { n: Number(m[1]), text: m[2].trim() };
      out.push(cur);
      continue;
    }
    if (!started) {
      if (l.trim() && /^\s*#{1,3}\s+[A-Z]/.test(l)) break;
      continue;
    }
    if (!l.trim() || /^\s+\S/.test(l) || /^\s*[-*\u2022]\s/.test(l) || /^\s*[*_]*\[L[1-4]\]/i.test(l)) {
      if (cur && l.trim()) cur.text += ` ${l.trim()}`;
      continue;
    }
    break;
  }
  return out;
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-4` (`WALL-14289` Option B, unified
 * across BOTH `LIB[126]` and `LIB[3574]`):
 * - Keeps `/i` for `LINK <n|none>` and numbered list items (`1.`).
 * - Requires CASE-SENSITIVE uppercase `MEANS` or `ANSWER` prefixed by `**` or `#{1,4}`
 *   and followed by `:` or `--`, rejecting prose headings like `## Answer to D2...`,
 *   `### ANSWERS UNDER D4`, and bare plain `ANSWER:`.
 */
export function isL2LinkHead(slice: string): boolean {
  const s = String(slice || '').slice(0, 40);
  return (
    /^[ \t>*#_-]*(?:LINK\s+(?:\d+|none)\b|\**\s*\d+[.)]\s)/i.test(s) ||
    /^[ \t>_-]*(?:\*\*\s*|#{1,4}\s*)(?:MEANS|ANSWER)\s*(?::|--)/.test(s)
  );
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-6` / `WALL-14265 2a, 5b`
 * (`Citation Scan` `isL2Line(t, pos)`): returns true when `pos` sits on an `[L2]` header line
 * OR on a contiguous bullet/indented continuation line beneath an `[L2]` header (stopping at
 * blank lines, `[L1]`/`[L3]`/`[L4]` lines, or non-indented prose).
 */
export function isL2CitationSkipLine(text: string, pos: number): boolean {
  const t = String(text || '');
  const idx = Math.max(0, Math.min(pos, t.length));
  const ls = t.lastIndexOf('\n', idx) + 1;
  if (/^[ \t>]*(?:[-*\u2022]|\d+[.)])?[ \t]*\**[ \t]*\[L2\]/.test(t.slice(ls, idx))) return true;
  let le = t.indexOf('\n', ls);
  if (le < 0) le = t.length;
  const cur = t.slice(ls, le);
  if (/^[ \t>]*(?:[-*\u2022]|\d+[.)])?[ \t]*\**[ \t]*\[L(?:1|3|4)\]/i.test(cur)) return false;
  const isCont = (s: string): boolean =>
    /^[ \t>]*(?:[-*\u2022]|\d+[.)])[ \t]+\S/.test(s) || /^[ \t]{2,}\S/.test(s);
  if (!isCont(cur)) return false;
  let p = ls - 1;
  while (p > 0) {
    const pls = t.lastIndexOf('\n', p - 1) + 1;
    const pl = t.slice(pls, p);
    if (!pl.trim() || /^[ \t>]*(?:[-*\u2022]|\d+[.)])?[ \t]*\**[ \t]*\[L(?:1|3|4)\]/i.test(pl)) {
      return false;
    }
    if (/^[ \t>]*(?:[-*\u2022]|\d+[.)])?[ \t]*\**[ \t]*\[L2\]/.test(pl)) return true;
    if (!isCont(pl)) return false;
    p = pls - 1;
  }
  return false;
}

export interface L2TagAuditItem {
  round?: string;
  status?: string;
  words?: Array<{ w?: string; ok?: boolean }>;
  verses?: string[];
  reason?: string;
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-4` (`Build Save Body` L150):
 * removes the `.slice(0, 12)` cap so ALL `NOT COUNTED` `[L2]` tags are emitted.
 */
export function formatNotCountedL2Tags(tags: L2TagAuditItem[]): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .filter(t => t && t.status === 'NOT COUNTED')
    .map(t => {
      const rd = String(t.round || '?');
      const ws = Array.isArray(t.words) ? t.words.map(w => String(w?.w || '')).filter(Boolean).join(',') : '';
      const vs = Array.isArray(t.verses) ? t.verses.join(', ') : '';
      return `${rd}: ${ws}${vs ? ` (${vs})` : ''}${t.reason ? ` -- ${t.reason}` : ''}`;
    });
}
