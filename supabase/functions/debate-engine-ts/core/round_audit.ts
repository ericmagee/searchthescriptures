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

const REFP_BOOKS =
  'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation'.split(
    '|',
  );

const refpKey = (s: string): string => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

const REFP_BK: Record<string, string> = {};
for (const b of REFP_BOOKS) REFP_BK[refpKey(b)] = b;
Object.assign(REFP_BK, {
  psalm: 'Psalms',
  song: 'Song of Solomon',
  songofsongs: 'Song of Solomon',
  canticles: 'Song of Solomon',
  revelations: 'Revelation',
  gen: 'Genesis',
  exod: 'Exodus',
  exo: 'Exodus',
  ex: 'Exodus',
  lev: 'Leviticus',
  num: 'Numbers',
  deut: 'Deuteronomy',
  dt: 'Deuteronomy',
  josh: 'Joshua',
  judg: 'Judges',
  jdg: 'Judges',
  '1sam': '1 Samuel',
  '2sam': '2 Samuel',
  '1kgs': '1 Kings',
  '2kgs': '2 Kings',
  '1chr': '1 Chronicles',
  '2chr': '2 Chronicles',
  '1chron': '1 Chronicles',
  '2chron': '2 Chronicles',
  neh: 'Nehemiah',
  esth: 'Esther',
  ps: 'Psalms',
  psa: 'Psalms',
  prov: 'Proverbs',
  eccl: 'Ecclesiastes',
  eccles: 'Ecclesiastes',
  isa: 'Isaiah',
  jer: 'Jeremiah',
  lam: 'Lamentations',
  ezek: 'Ezekiel',
  dan: 'Daniel',
  hos: 'Hosea',
  obad: 'Obadiah',
  mic: 'Micah',
  nah: 'Nahum',
  hab: 'Habakkuk',
  zeph: 'Zephaniah',
  hag: 'Haggai',
  zech: 'Zechariah',
  mal: 'Malachi',
  matt: 'Matthew',
  mt: 'Matthew',
  mk: 'Mark',
  lk: 'Luke',
  jn: 'John',
  rom: 'Romans',
  '1cor': '1 Corinthians',
  '2cor': '2 Corinthians',
  gal: 'Galatians',
  eph: 'Ephesians',
  phil: 'Philippians',
  col: 'Colossians',
  '1thess': '1 Thessalonians',
  '2thess': '2 Thessalonians',
  '1tim': '1 Timothy',
  '2tim': '2 Timothy',
  tit: 'Titus',
  phlm: 'Philemon',
  philem: 'Philemon',
  heb: 'Hebrews',
  jas: 'James',
  '1pet': '1 Peter',
  '2pet': '2 Peter',
  '1jn': '1 John',
  '2jn': '2 John',
  '3jn': '3 John',
  rev: 'Revelation',
});

const REFP_CE: Record<string, number[]> = {};
'31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,33,26;22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,36,31,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,38;17,16,17,35,19,30,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,46,34;54,34,51,49,31,27,89,26,23,36,35,16,33,45,41,50,13,32,22,29,35,41,30,25,18,65,23,31,40,16,54,42,56,29,34,13;46,37,29,49,33,25,26,20,29,22,32,32,18,29,23,22,20,22,21,20,23,30,25,22,19,19,26,68,29,20,30,52,29,12;18,24,17,24,15,27,26,35,27,43,23,24,33,15,63,10,18,28,51,9,45,34,16,33;36,23,31,24,31,40,25,35,57,18,40,15,25,20,20,31,13,31,30,48,25;22,23,18,22;28,36,21,22,12,21,17,22,27,27,15,25,23,52,35,23,58,30,24,42,15,23,29,22,44,25,12,25,11,31,13;27,32,39,12,25,23,29,18,13,19,27,31,39,33,37,23,29,33,43,26,22,51,39,25;53,46,28,34,18,38,51,66,28,29,43,33,34,31,34,34,24,46,21,43,29,53;18,25,27,44,27,33,20,29,37,36,21,21,25,29,38,20,41,37,37,21,26,20,37,20,30;54,55,24,43,26,81,40,40,44,14,47,40,14,17,29,43,27,17,19,8,30,19,32,31,31,32,34,21,30;17,18,17,22,14,42,22,18,31,19,23,16,22,15,19,14,19,34,11,37,20,12,21,27,28,23,9,27,36,27,21,33,25,33,27,23;11,70,13,24,17,22,28,36,15,44;11,20,32,23,19,19,73,18,38,39,36,47,31;22,23,15,17,14,14,10,17,32,3;22,13,26,21,27,30,21,22,35,22,20,25,28,22,35,22,16,21,29,29,34,30,17,25,6,14,23,28,25,31,40,22,33,37,16,33,24,41,30,24,34,17;6,12,8,8,12,10,17,9,20,18,7,8,6,7,5,11,15,50,14,9,13,31,6,10,22,12,14,9,11,12,24,11,22,22,28,12,40,22,13,17,13,11,5,26,17,11,9,14,20,23,19,9,6,7,23,13,11,11,17,12,8,12,11,10,13,20,7,35,36,5,24,20,28,23,10,12,20,72,13,19,16,8,18,12,13,17,7,18,52,17,16,15,5,23,11,13,12,9,9,5,8,28,22,35,45,48,43,13,31,7,10,10,9,8,18,19,2,29,176,7,8,9,4,8,5,6,5,6,8,8,3,18,3,3,21,26,9,8,24,13,10,7,12,15,21,10,20,14,9,6;33,22,35,27,23,35,27,36,18,32,31,28,25,35,33,33,28,24,29,30,31,29,35,34,28,28,27,28,27,33,31;18,26,22,16,20,12,29,17,18,20,10,14;17,17,11,16,16,13,13,14;31,22,26,6,30,13,25,22,21,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,25,13,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,12,25,24;19,37,25,31,31,30,34,22,26,25,23,17,27,22,21,21,27,23,15,18,14,30,40,10,38,24,22,17,32,24,40,44,26,22,19,32,21,28,18,16,18,22,13,30,5,28,7,47,39,46,64,34;22,22,66,22,22;28,10,27,17,17,14,27,18,11,22,25,28,23,23,8,63,24,32,14,49,32,31,49,27,17,21,36,26,21,26,18,32,33,31,15,38,28,23,29,49,26,20,27,31,25,24,23,35;21,49,30,37,31,28,28,27,27,21,45,13;11,23,5,19,15,11,16,14,17,15,12,14,16,9;20,32,21;15,16,15,13,27,14,17,14,15;21;17,10,10,11;16,13,12,13,15,16,20;15,13,19;17,20,19;18,15,20;15,23;21,13,10,14,11,15,14,23,17,12,17,14,9,21;14,17,18,6;25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,27,35,30,34,46,46,39,51,46,75,66,20;45,28,35,41,43,56,37,38,50,52,33,44,37,72,47,20;80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53;51,25,36,54,47,71,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25;26,47,26,37,42,15,60,40,43,48,30,25,52,28,41,40,34,28,41,38,40,30,35,27,27,32,44,31;32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27;31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24;24,17,18,18,21,18,16,24,15,18,33,21,14;24,21,29,31,26,18;23,22,21,32,33,24;30,30,21,23;29,23,25,18;10,20,13,18,28;12,17,18;20,15,16,16,25,21;18,26,17,22;16,15,15;25;14,18,19,16,14,20,28,13,28,39,40,29,25;27,26,18,17,20;25,25,22,19,14;21,22,18;10,29,24,21,21;13;14;25;20,29,22,11,14,17,17,13,21,11,19,17,18,20,8,21,18,24,21,15,27,21'
  .split(';')
  .forEach((s, i) => {
    REFP_CE[REFP_BOOKS[i]] = s.split(',').map(Number);
  });

function resolveRefpBook(raw: string | undefined): string | null {
  if (!raw) return null;
  let b = REFP_BK[refpKey(raw)];
  if (!b) {
    const w = String(raw).split(/\s/).pop() || '';
    b = REFP_BK[refpKey(w)] || '';
  }
  return b || null;
}

const REFP_HEAD = /(?<![A-Za-z0-9:])(?:((?:[1-3]\s)?[A-Z][A-Za-z]+(?:\s(?:of\s)?[A-Z][A-Za-z]+)?)\.?\s)?(\d{1,3}):(\d{1,3})/g;
const REFP_RNG = /^\s?[\u2013\u2014-]\s?(\d{1,3})(?!\d|:\d)/;
const REFP_FULL = /^\s?,\s?(\d{1,3}):(\d{1,3})(?!\d)/;
const REFP_BARE =
  /^\s?(?:(?:,\s?(?:and\s)?|;)(\d{1,3})(?!\d|:\d)|\s(?:and|&)\s(\d{1,3})(?!\d|:\d)(?=\s*(?:$|[,;.:()\[\]!?'\"\u201c\u201d\u2018\u2019]|[\u2013\u2014-]|and\s+\d|&\s*\d)))/;
const REFP_SENT = /[.!?]["\u201d'\u2019)\]]*\s+(?=["\u201c'\u2018(\[]*[A-Z])|\n/;

/**
 * Pure TypeScript 1:1 port of live `Shared Library` `REFP.keys(s, { scoped: true, cap: 12 })`:
 * canonicalizes 66-book names/aliases (e.g. `Psalm` -> `Psalms`, `"Both of John 3:6"` -> `John 3:6`),
 * expands verse ranges/lists up to `cap`, and validates bare `ch:v` references against `REFP_CE`.
 */
export function extractScopedVerseKeys(text: string, cap = 12): string[] {
  const T = String(text || '');
  const sc = true;
  const parsed: Array<{ book: string | null; ctx: string | null; c: number; v1: number; v2: number }> = [];
  const PO = [...T.matchAll(/(?<![A-Za-z0-9])((?:[1-3]\s)?[A-Z][A-Za-z]+)['\u2019]s\b/g)]
    .map(x => ({ at: x.index ?? 0, b: REFP_BK[refpKey(x[1])] || null }))
    .filter((x): x is { at: number; b: string } => Boolean(x.b));

  let pi = 0;
  let lastBook: string | null = null;
  let lastAt = -1;
  REFP_HEAD.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = REFP_HEAD.exec(T))) {
    const b = resolveRefpBook(m[1]);
    while (pi < PO.length && PO[pi].at < m.index) {
      if (PO[pi].at > lastAt) {
        lastBook = PO[pi].b;
        lastAt = PO[pi].at;
      }
      pi++;
    }
    const ctx = b || (sc && (lastAt < 0 || REFP_SENT.test(T.slice(lastAt, m.index))) ? null : lastBook);
    if (b) {
      lastBook = b;
      lastAt = m.index;
    }
    let c = Number(m[2]);
    const items: Array<{ book: string | null; ctx: string | null; c: number; v1: number; v2: number }> = [
      { book: b, ctx, c, v1: Number(m[3]), v2: Number(m[3]) },
    ];
    let i = m.index + m[0].length;
    for (;;) {
      const rest = T.slice(i);
      let x = rest.match(REFP_RNG);
      if (x) {
        const it = items[items.length - 1];
        const z = Number(x[1]);
        if (z > it.v2) it.v2 = z;
        i += x[0].length;
        continue;
      }
      x = rest.match(REFP_FULL);
      if (x) {
        c = Number(x[1]);
        items.push({ book: b, ctx, c, v1: Number(x[2]), v2: Number(x[2]) });
        i += x[0].length;
        continue;
      }
      x = rest.match(REFP_BARE);
      if (x) {
        const n = Number(x[1] || x[2]);
        const afterX = rest.slice(x[0].length);
        const nb = (afterX.match(/^\s+([A-Z][A-Za-z]+)/) || [])[1];
        if (
          nb &&
          (REFP_BK[refpKey(String(n) + nb)] ||
            (n <= 3 && /^\s+[A-Z][A-Za-z]+\.?\s+\d{1,3}:\d/.test(afterX)) ||
            !/^\s?[,;]/.test(x[0]))
        ) {
          break;
        }
        const nw = (afterX.match(/^\s+([a-z]+)\b/) || [])[1];
        if (
          !(
            n <= items[items.length - 1].v2 &&
            nw &&
            !/^(and|or|nor|vs|with|to|in|of|for|as|at|by|on|from|than|is|are|was|were)$/.test(nw)
          )
        ) {
          items.push({ book: b, ctx, c, v1: n, v2: n });
          i += x[0].length;
          continue;
        }
      }
      break;
    }
    REFP_HEAD.lastIndex = i;
    for (const it of items) parsed.push(it);
  }

  const out: string[] = [];
  for (const r of parsed) {
    const b = r.book || r.ctx;
    if (!b) continue;
    let v2 = r.v2;
    if (!r.book) {
      const mx = (REFP_CE[b] || [])[r.c - 1];
      if (!mx || r.v1 < 1 || r.v1 > mx) continue;
      if (v2 > mx) v2 = mx;
    }
    let z = v2;
    if (z - r.v1 > cap) z = r.v1 + cap;
    for (let v = r.v1; v <= z; v++) {
      out.push(`${b} ${r.c}:${v}`);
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

// ============================================================================
// Rev 45 Trim C: Disable pkgLAYB-only Debater Round Re-calls (7 *B Build nodes)
// ============================================================================

export interface DebaterResendGateInput {
  /** Whether the barred/forbidden check passed (`c.pass`). */
  bar_pass: boolean;
  /** Whether `LAY.check(...)` flagged a layer-hint note (`Boolean(__ln)`). */
  lay_flagged: boolean;
  /** Raw `LAY.check(...)` audit payload (always preserved in output). */
  lay_check?: unknown;
  /** Opt-in flag from `Init Seats` (`layb_resend === true`); defaults to `false` in Rev 45. */
  layb_resend?: boolean;
  /** Count of `pkgPIN` violations (`C2B Build` `__pin.length`). */
  pin_count?: number;
  /** Count of unaddressed `PRESS LIST` items (`D4B Build` `__un.length`). */
  unaddressed_count?: number;
  /** Whether `pkgPLY` flagged a press-layer issue (`D3B`/`D4B` `Boolean(__pn)`). */
  ply_flagged?: boolean;
  /** Opt-in flag from `Init Seats` (`ply_resend === true`); defaults to `false`. */
  ply_resend?: boolean;
}

export interface DebaterResendGateResult {
  resend: boolean;
  reasons: string[];
  lay_check: unknown;
  lay_only_suppressed: boolean;
  piggyback_lay_note: boolean;
}

/**
 * Pure TypeScript port of Rev 45 Trim C across all 7 `*B Build` nodes
 * (`C1B`, `D2B`, `C2B`, `D3B`, `C3B`, `D4B`, `C4B`, symmetric Defender & Challenger):
 * disables `pkgLAYB`-only debater LLM re-calls unless `layb_resend === true`, while
 * preserving `lay_check` audit logging and all `BAR` / `PIN` / `UN` / `PLY` triggers.
 */
export function evaluateDebaterResendGate(input: DebaterResendGateInput): DebaterResendGateResult {
  const layResend = input.layb_resend === true;
  const plyResend = input.ply_resend === true;
  const reasons: string[] = [];

  if (input.bar_pass === false) reasons.push('BAR');
  if (Number(input.pin_count || 0) > 0) reasons.push('PIN');
  if (Number(input.unaddressed_count || 0) > 0) reasons.push('PRESS_LIST');
  if (input.ply_flagged === true && plyResend) reasons.push('PLY');
  if (input.lay_flagged === true && layResend) reasons.push('LAYB');

  const resend = reasons.length > 0;
  return {
    resend,
    reasons,
    lay_check: input.lay_check ?? null,
    lay_only_suppressed: input.lay_flagged === true && !resend,
    piggyback_lay_note: input.lay_flagged === true && resend,
  };
}
