import { ContractError } from './contracts.ts';
import { findPressListHeadingIndex, isPressListHeadingLine } from './press_list_heading.ts';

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
  firstsamuel: '1 Samuel',
  firstsam: '1 Samuel',
  secondsamuel: '2 Samuel',
  secondsam: '2 Samuel',
  '1kgs': '1 Kings',
  '2kgs': '2 Kings',
  firstkings: '1 Kings',
  firstkgs: '1 Kings',
  secondkings: '2 Kings',
  secondkgs: '2 Kings',
  '1chr': '1 Chronicles',
  '2chr': '2 Chronicles',
  '1chron': '1 Chronicles',
  '2chron': '2 Chronicles',
  firstchronicles: '1 Chronicles',
  firstchron: '1 Chronicles',
  firstchr: '1 Chronicles',
  secondchronicles: '2 Chronicles',
  secondchron: '2 Chronicles',
  secondchr: '2 Chronicles',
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
  firstcorinthians: '1 Corinthians',
  firstcor: '1 Corinthians',
  secondcorinthians: '2 Corinthians',
  secondcor: '2 Corinthians',
  gal: 'Galatians',
  eph: 'Ephesians',
  phil: 'Philippians',
  col: 'Colossians',
  '1thess': '1 Thessalonians',
  '2thess': '2 Thessalonians',
  firstthessalonians: '1 Thessalonians',
  firstthess: '1 Thessalonians',
  secondthessalonians: '2 Thessalonians',
  secondthess: '2 Thessalonians',
  '1tim': '1 Timothy',
  '2tim': '2 Timothy',
  firsttimothy: '1 Timothy',
  firsttim: '1 Timothy',
  secondtimothy: '2 Timothy',
  secondtim: '2 Timothy',
  tit: 'Titus',
  phlm: 'Philemon',
  philem: 'Philemon',
  heb: 'Hebrews',
  jas: 'James',
  '1pet': '1 Peter',
  '2pet': '2 Peter',
  firstpeter: '1 Peter',
  firstpet: '1 Peter',
  secondpeter: '2 Peter',
  secondpet: '2 Peter',
  '1jn': '1 John',
  '2jn': '2 John',
  '3jn': '3 John',
  firstjohn: '1 John',
  firstjn: '1 John',
  secondjohn: '2 John',
  secondjn: '2 John',
  thirdjohn: '3 John',
  thirdjn: '3 John',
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
    // Wave Q (`BUG-TS14-5`): normalize spelled-out ordinals (`First`/`Second`/`Third` -> `1`/`2`/`3`)
    // before falling back to the trailing word so `Second Samuel` -> `2 Samuel` and `Second John` -> `2 John`.
    const ordNorm = String(raw).replace(/^(?:First|Second|Third)\s+/i, m =>
      /^first/i.test(m) ? '1 ' : /^second/i.test(m) ? '2 ' : '3 ',
    );
    b = REFP_BK[refpKey(ordNorm)] || '';
  }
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
// Wave AJ (`W-AJ-10`, `WALL-15628 #2`, Run 30 `DR4`): also break prior-book carry on closing-paren
// sentence breaks (`Deuteronomy 22:19). bethulah ...`) and verse-ending sentence periods even when
// the next sentence opens with a lowercase transliterated Hebrew/Greek word (`bethulah`, `almah`, etc.).
const REFP_SENT =
  /[.!?]["\u201d'\u2019)\]]*\s+(?=["\u201c'\u2018(\[]*[A-Z])|\)\s*[.!?]\s+|(?:\d+:\d+|\b[a-z]{3,})[.!?]["\u201d'\u2019)\]]*\s+(?=[A-Za-z"\u201c'\u2018(\[])|\n/;

const AMBIGUOUS_BARE_BOOK_NAMES = new Set([
  'Job',
  'Mark',
  'Acts',
  'Numbers',
  'Judges',
  'Kings',
  'Ruth',
]);

/**
 * Pure TypeScript 1:1 port of live `Shared Library` `REFP.keys(s, { scoped: true, cap: 12 })`:
 * canonicalizes 66-book names/aliases (e.g. `Psalm` -> `Psalms`, `"Both of John 3:6"` -> `John 3:6`),
 * expands verse ranges/lists up to `cap`, and validates bare `ch:v` references against `REFP_CE`.
 */
export function extractScopedVerseKeys(text: string, cap = 12): string[] {
  const T = String(text || '');
  const sc = true;
  const parsed: Array<{ book: string | null; ctx: string | null; c: number; v1: number; v2: number }> = [];
  const PO = [...T.matchAll(/(?<![A-Za-z0-9])((?:(?:[1-3]|First|Second|Third)\s)?[A-Z][A-Za-z]+)['\u2019]s\b/g)]
    .map(x => ({ at: x.index ?? 0, b: resolveRefpBook(x[1]), possessive: true }))
    .filter((x): x is { at: number; b: string; possessive: boolean } => Boolean(x.b));
  // Wave AJ (`W-AJ-10`, `WALL-15628 #2`): also capture non-possessive canonical book mentions
  // (e.g. `"bethulah is the word Isaiah did not use at 7:14"`) so a closer book name after a
  // sentence boundary or before `at <ch>:<v>` binds the bare `ch:v` instead of carrying an older book.
  const BM = [...T.matchAll(/(?<![A-Za-z0-9])((?:(?:[1-3]|First|Second|Third)\s)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\b(?![\u2019']s\b|\s+\d{1,3}:\d{1,3})/g)]
    .map(x => {
      const raw = x[1];
      const b = resolveRefpBook(raw);
      return b && !AMBIGUOUS_BARE_BOOK_NAMES.has(b) ? { at: x.index ?? 0, end: (x.index ?? 0) + raw.length, b } : null;
    })
    .filter((x): x is { at: number; end: number; b: string } => Boolean(x));

  let pi = 0;
  let bi = 0;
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
    while (bi < BM.length && BM[bi].at < m.index) {
      const bm = BM[bi];
      if (bm.at > lastAt) {
        const crossedSentence = lastAt < 0 || REFP_SENT.test(T.slice(lastAt, bm.at));
        const between = T.slice(bm.end, m.index);
        const directlyIntroducesBareRef =
          !b &&
          between.length <= 45 &&
          !REFP_SENT.test(between) &&
          /\b(?:at|in|ch\.?|chapter|verse|v\.?)\s*$/i.test(between);
        if (crossedSentence || directlyIntroducesBareRef) {
          lastBook = bm.b;
          lastAt = bm.at;
        }
      }
      bi++;
    }
    // Wave Q (`BUG-TS14-5`): include `T[m.index]` in the slice tested by `REFP_SENT` so its uppercase
    // lookahead `(?=["\u201c'\u2018(\[]*[A-Z])` is never starved at the match boundary and `lastBook`
    // cannot bleed across a sentence-ending period into an unrecognized capitalized word.
    const ctx =
      b || (sc && (lastAt < 0 || REFP_SENT.test(T.slice(lastAt, Math.min(T.length, m.index + 1)))) ? null : lastBook);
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
/**
 * Wave E (`BUG-TS6-5`): strips parenthetical verse references embedded inside quoted Strong's
 * lexicon glosses (e.g. `[L2] hareh (H2030), at Genesis 38:24: "or ... (Hosea 14:1), from ..."`)
 * so verbatim lexicon apparatus citations do not inflate `citation_check.not_checked` or `P6b`.
 */
/**
 * Wave E (`BUG-TS6-6`) + Wave N (`WALL-15088 T4(a)`): strips parenthetical Bible refs embedded
 * inside Strong's lexicon glosses -- BOTH quoted (`[L2] hareh (H2030), at Genesis 38:24: "or ... (Hosea 14:1), from ..."`)
 * AND unquoted lexicon definitions (`[L2] H2030 hâreh: or הָרִי; (Hosea 14:1), from הָרָה; pregnant; ...`) --
 * so verbatim lexicon apparatus citations never inflate `citation_check.not_checked`, `P6b`,
 * `auditL2VerseBinding`, or `extractVersesForStrongTag`.
 */
export function stripStrongGlossParenRefs(text: string): string {
  const s = String(text || '');
  if (!s) return s;
  const cleanGloss = (gloss: string): string =>
    gloss.replace(
      /\(\s*(?:[1-3]\s+)?[A-Za-z][A-Za-z\s()]{1,42}?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?(?:\s*\([^()\n]{1,40}\))?\s*\)/g,
      '( )',
    );
  const unquotedLexDefCueRe =
    /\b(?:or\s+[^\s;]{1,24}\s*;\s*\(|from\s+[^\s;.,]{1,32}[;.,]|a\s+primitive\b|properly,|figuratively,|by\s+implication|contracted\s+(?:from|for)|feminine\s+(?:passive|of)|masculine\s+of|neuter\s+of|shortened\s+from|\[idiom\]|\[phrase\]|:--)/i;
  return s
    .split(/\r?\n/)
    .map(ln => {
      if (!/\b[GH]\d{2,5}\b/.test(ln)) return ln;
      // 1. Quoted Strong's glosses
      let out = ln.replace(
        /(\b[GH]\d{2,5}\b[^"\u201c\n]{0,120}:\s*)(?:\u201c([^\u201d\n]+)\u201d|"([^"\n]+)")/g,
        (_m, prefix: string, curlyGloss?: string, straightGloss?: string) => {
          if (curlyGloss !== undefined) return `${prefix}\u201c${cleanGloss(curlyGloss)}\u201d`;
          return `${prefix}"${cleanGloss(straightGloss || '')}"`;
        },
      );
      // 2. Unquoted Strong's lexicon definition tails (`[L2] H2030 hâreh: or ... (Hosea 14:1), from ...`)
      out = out.replace(
        /(\b[GH]\d{2,5}\b[^:\n]{0,80}:\s*)([^\n]+)$/,
        (full, prefix: string, body: string) =>
          unquotedLexDefCueRe.test(body) ? `${prefix}${cleanGloss(body)}` : full,
      );
      return out;
    })
    .join('\n');
}

/**
 * Wave E v2 (`WALL-14784` `P3`, list-only `resend: false`):
 * Checks a close round (`CR4` / `DR4`) against ALL prior rounds (`[CR1, CR2, CR3, DR1, DR2, DR3]`),
 * stripping parenthetical Strong's lexicon apparatus citations via `stripStrongGlossParenRefs`
 * before extracting scoped verse keys via `extractScopedVerseKeys`.
 * Returns sorted unique `newRefs` present in `closeText` and absent from `priorRounds`.
 */
/**
 * Wave V v2 (Claude `BUG F5` + two-team `{{OGRB_D}}`): strips quoted opponent grant and
 * contradiction strings from close rounds (`DR4` `OPPONENT'S GRANTS` / `OPPONENT'S CONTRADICTIONS`
 * and symmetric `CR4` `G<n> [DR1-3]` grant-quote lines) BEFORE close-round new-verse scanning
 * (`C4P`, `C4X`, `auditCloseNewVerses`). Handles nested double quotes inside a `G<n>` / `G+`
 * grant line, optional `:` on section headings (`## OPPONENT'S GRANTS`), and preserves trailing
 * `SUPPORTS:` / prose commentary so genuinely new close verses STILL fire.
 */
export function stripCloseRoundOpponentGrantQuotes(text: string): string {
  const lines = String(text || '').split(/\r?\n/);
  let inGrantsSec = false;
  let inContraSec = false;

  // Wave V v4 (`DEF-WV3-4` / Claude `WALL-15370`): blank ONLY the FIRST balanced quote span
  // immediately following the `G<n> [Rn]` / `G+` tag (handling nested quotes inside Run 18
  // harvested grant lines like `G5`/`G9`/`G11`), leaving ALL trailing commentary and subsequent
  // quotes intact for `C4P` so smuggled verses (`G3 [DR3] "I grant..." So Luke 2:52 "..." pins it.`)
  // are strictly caught!
  const stripFirstBalancedGrantQuote = (s: string): string => {
    const leadM = s.match(
      /^(\s*(?:[-*\u2022]\s*)?\*{0,2}\s*(?:G\d+\b|G\+)\*{0,2}(?:\s*\[(?:CR|DR)[1-4]\])?\*{0,2}\s*(?:[:\-]\s*)?\*{0,2}\s*)(["\u201c])/,
    );
    if (!leadM) return s;
    const startIdx = leadM[1].length;
    let depth = 1;
    let endIdx = -1;
    for (let i = startIdx + 1; i < s.length; i++) {
      const ch = s[i];
      if (ch === '\u201c') {
        depth++;
        continue;
      }
      if (ch === '\u201d') {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
        continue;
      }
      if (ch === '"') {
        const prev = s[i - 1] || '';
        const next = i + 1 < s.length ? s[i + 1] : '';
        const isInnerOpen =
          /[\s(\[\u2014-]/.test(prev) &&
          /[A-Za-z0-9\u00c0-\u024f\['(\u2018]/.test(next);
        if (isInnerOpen) {
          depth++;
        } else {
          depth--;
          if (depth === 0) {
            endIdx = i;
            break;
          }
        }
      }
    }
    if (endIdx <= startIdx) return s;
    // Wave Z (`BUG-TS22-2` / Claude `WALL-15443 B1`): if an excerpt started mid-quote with an
    // unmatched inner closing `"` (Run 22 `DR4 L7` `G4 [CR3] "and ... spirit." I grant it. ... begetting,"`),
    // `depth` hits 0 early at `spirit."` while the remainder carries an ODD number of straight `"`
    // (or extra unmatched `\u201d`). In that unbalanced case ONLY, advance `endIdx` to the final
    // closing quote of `s` so opponent-cited verses (`Hebrews 10:5`) never leak into `C4P`, while
    // preserving balanced smuggled-verse attacks (`G3 [DR3] "I grant..." So Luke 2:52 "..." pins it.`).
    const remAfter = s.slice(endIdx + 1);
    const remStraight = (remAfter.match(/"/g) || []).length;
    const remOpenCurly = (remAfter.match(/\u201c/g) || []).length;
    const remCloseCurly = (remAfter.match(/\u201d/g) || []).length;
    if (remStraight % 2 === 1 || remCloseCurly > remOpenCurly) {
      const lastClose = Math.max(s.lastIndexOf('"'), s.lastIndexOf('\u201d'));
      if (lastClose > endIdx) {
        endIdx = lastClose;
      }
    }
    return s.slice(0, startIdx) + '""' + s.slice(endIdx + 1);
  };

  const out = lines.map(ln => {
    const trimmed = ln.trim();
    if (/^(?:#{1,6}\s+|\*{1,2}\s*)?OPPONENT['\u2019]?S\s+(?:EARLIER\s+)?GRANTS\b/i.test(trimmed)) {
      inGrantsSec = true;
      inContraSec = false;
      return ln;
    }
    if (/^(?:#{1,6}\s+|\*{1,2}\s*)?OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(trimmed)) {
      inContraSec = true;
      inGrantsSec = false;
      return ln;
    }
    if (/^#{1,6}\s+/.test(trimmed)) {
      inGrantsSec = false;
      inContraSec = false;
      return ln;
    }
    const isGrantQuoteLine =
      /^\s*(?:[-*\u2022]\s*)?\*{0,2}\s*G(?:\d+|\+)\b\s*(?:\[(?:CR|DR)[1-4]\]|[:\-]|\s+["\u201c])/i.test(ln) ||
      (inGrantsSec && /^\s*(?:[-*\u2022]\s*)?\*{0,2}\s*G(?:\d+|\+)\b/i.test(ln));
    if (isGrantQuoteLine) {
      // Wave Z (`BUG-TS22-2`): match both ` -- SUPPORTS:` / ` | SUPPORTS:` AND bare `" SUPPORTS:`
      // (the exact `C4` format `G4 [CR3] "..." SUPPORTS: <claim>`) so trailing `SUPPORTS:` commentary
      // is preserved verbatim for `C4P` while the full opponent grant quote before `SUPPORTS:` is stripped.
      const supIdx = ln.search(/(?:\s*(?:--|\|)\s*|\s+)SUPPORTS\s*:/i);
      if (supIdx >= 0) {
        return stripFirstBalancedGrantQuote(ln.slice(0, supIdx)) + ln.slice(supIdx);
      }
      return stripFirstBalancedGrantQuote(ln);
    }
    if (inContraSec && /^\s*(?:[-*\u2022]\s*)?\*{0,2}\s*X\d+\b/i.test(ln)) {
      return ln.replace(
        /(\b(?:EARLIER|CLOSING)\s*\[(?:CR|DR)[1-4]\]\s*)["\u201c][^|\n]*["\u201d]/gi,
        '$1""',
      );
    }
    return ln;
  });

  return out.join('\n');
}

export function auditCloseNewVerses(
  closeText: string,
  priorRounds: string[],
): { newRefs: string[] } {
  const closeCleaned = stripStrongGlossParenRefs(stripCloseRoundOpponentGrantQuotes(String(closeText || '')));
  if (!closeCleaned.trim()) return { newRefs: [] };

  const priorSet = new Set<string>();
  for (const r of Array.isArray(priorRounds) ? priorRounds : []) {
    const cleaned = stripStrongGlossParenRefs(String(r || ''));
    if (!cleaned) continue;
    for (const key of extractScopedVerseKeys(cleaned, 12)) {
      priorSet.add(key);
    }
  }

  const closeKeys = new Set<string>(extractScopedVerseKeys(closeCleaned, 12));
  const newRefs = [...closeKeys].filter(k => !priorSet.has(k)).sort();
  return { newRefs };
}

/**
 * Wave Z (`WALL-15443 K2`, clarified `WALL-15452 G5` as `chal_dr2_dlinks_pressed=<k>/<n>`):
 * list-only per-D-link `DR2` label-coverage telemetry on Oracle Challenger `C2` (`DR2`).
 * Counts how many of the defender's `DECLARED CHAIN` links (`D1..Dn` from `CR1`) are targeted by numbered
 * `LINK <k>` premise lines inside `UNSUPPORTED-L4 PREMISES` in `DR2`.
 */
export function countChallengerPressedDLinks(
  defenderR1: string,
  challengerR2: string,
): { pressed: number; total: number; pressed_links: string[]; missing_links: string[] } {
  const cr1 = String(defenderR1 || '');
  const declIdx = cr1.search(/DECLARED\s+CHAIN\b/i);
  const declNums = new Set<number>();
  if (declIdx >= 0) {
    const tail = cr1.slice(declIdx).split(/\r?\n/).slice(1);
    for (const raw of tail) {
      const t = raw.replace(/[*_`]+/g, '').trim();
      if (!t) continue;
      if (
        /^(?:#{1,6}\s+|---+|UNSUPPORTED|CHALLENGER|OPPONENT|PREMISE\s+COUNT|GAPS\b)/i.test(t) ||
        isPressListHeadingLine(t, { lister: 'ANY' })
      ) break;
      const m = t.match(/^(?:D\s*)?(\d{1,2})\s*[.):\-]/i);
      if (m) {
        const n = Number(m[1]);
        if (n >= 1 && n <= 20) declNums.add(n);
      }
    }
  }
  const sortedDecl = [...declNums].sort((a, b) => a - b);
  if (!sortedDecl.length) {
    return { pressed: 0, total: 0, pressed_links: [], missing_links: [] };
  }

  const dr2 = String(challengerR2 || '');
  const premIdx = findPressListHeadingIndex(dr2, 'CHALLENGER', 'last');
  const pressedNums = new Set<number>();
  if (premIdx >= 0) {
    const premTail = dr2.slice(premIdx).split(/\r?\n/);
    for (const raw of premTail) {
      const t = raw.replace(/[*_`]+/g, '').trim();
      if (/^PREMISE\s+COUNT\s*:/i.test(t)) break;
      const m = t.match(/^\d{1,2}\s*[.)]\s*LINK\s+(\d{1,2})\b/i);
      if (m) {
        const n = Number(m[1]);
        if (declNums.has(n)) pressedNums.add(n);
      }
    }
  }

  const pressedLinks = sortedDecl.filter(n => pressedNums.has(n)).map(n => `D${n}`);
  const missingLinks = sortedDecl.filter(n => !pressedNums.has(n)).map(n => `D${n}`);
  return {
    pressed: pressedLinks.length,
    total: sortedDecl.length,
    pressed_links: pressedLinks,
    missing_links: missingLinks,
  };
}

export interface L2LexiconEntryLike {
  strongs_number: string;
  anchor_gloss?: string;
  gloss?: string;
}

export interface L2GlossAuditRow {
  round: string;
  strong: string;
  status: 'WHOLE' | 'PART' | 'GLOSS TRIMMED' | 'GLOSS ADDED';
  quoted: string;
  record_gloss: string;
  word?: string;
  missing?: string;
  added?: string;
}

export interface L2QuotedGlossAuditResult {
  glossRows: L2GlossAuditRow[];
  addedLines: string[];
  trimmedLines: string[];
  discrepancyLines: string[];
}

const L2_GLOSS_STOP = new Set([
  'the', 'and', 'for', 'from', 'that', 'which', 'into', 'upon', 'unto', 'with', 'but', 'also',
  'its', 'his', 'her', 'one', 'any', 'not', 'are', 'was', 'who', 'whom',
]);

const L2_GLOSS_QUAL = new Set([
  'specially', 'properly', 'figuratively', 'literally', 'implication', 'extension', 'generally',
  'especially', 'usually', 'often', 'chiefly', 'apparently', 'perhaps', 'sometimes', 'primarily',
  'originally', 'analogy', 'idiom', 'compare',
]);

const L2_GLOSS_FW = new Set([
  'has', 'have', 'had', 'been', 'being', 'those', 'these', 'this', 'who', 'whom', 'what', 'such',
  'thing', 'things', 'one', 'ones', 'them', 'they', 'him', 'she', 'was', 'were', 'will', 'shall',
  'would', 'should', 'may', 'might', 'can', 'could', 'own', 'very', 'more', 'most', 'some', 'here',
  'there', 'etc',
]);

const L2_GLOSS_IRR: Record<string, string> = {
  found: 'find',
  begat: 'beget',
  begotten: 'beget',
  known: 'know',
  knew: 'know',
  born: 'bear',
  bare: 'bear',
  given: 'give',
  gave: 'give',
  made: 'make',
  said: 'say',
  taken: 'take',
  took: 'take',
  came: 'come',
  went: 'go',
  sought: 'seek',
  brought: 'bring',
};

const L2_GLOSS_LEAD_RE =
  /^\s*(?:(?:a|an|the)\s+)?(?:dual|or\b|from|prolong|primary|primitive|compound|conjunction|particle|prepos|adverb|middle|passive|active|reduplicat|contract|corrupt|shorten|strengthen|compar|superl|feminine|masculine|neuter|derivative|variation|apparently|probably|perhaps|of\s+(?:uncertain|unknown|foreign|hebrew|chaldee|aramaic|latin|persian|egyptian)|immediately|denominative|plural|singular|diminutive|unused|akin|corresp)[^;]*;\s*/i;

const L2_GLOSS_SCRIPT_LEAD_RE = /^\s*[^;]*[\u0370-\u03FF\u0590-\u05FF\u1F00-\u1FFF][^;]*;\s*/;

const L2_GLOSS_PAREN_BIBREF_RE =
  /\(\s*(?:[1-3]\s+)?[A-Za-z][A-Za-z\s()]{1,42}?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?(?:\s*\([^()\n]{1,40}\))?\s*\)/g;

const L2_GLOSS_GRAMMAR_ONLY_RE =
  /^\s*(?:(?:active|passive|middle|aorist|perfect|imperfect|present|future|participle|infinitive|indicative|subjunctive|imperative|optative|genitive|dative|accusative|nominative|vocative|plural|singular|feminine|masculine|neuter|verb|noun|adjective|adverb|preposition|conjunction|particle|pronoun|voice|tense|form|case|mood)\b[\s,/-]*)+$/i;

function normStrongKeyForGloss(raw: string): string {
  return String(raw || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
}

function normGlossText(s: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function glossContentWords(s: string): string[] {
  const n = normGlossText(s);
  if (!n) return [];
  return n.split(' ').filter(w => w.length > 2 && !L2_GLOSS_STOP.has(w));
}

function stemGlossWord(w: string): string {
  if (w.length > 4 && /(?:ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
  return w;
}

function defBodyOfGloss(rawGloss: string): string {
  let d = String(rawGloss || '')
    .replace(/\[source:[^\]]*\]/gi, '')
    .replace(L2_GLOSS_PAREN_BIBREF_RE, ' ')
    .replace(/\bCompare\s+[^.;]+\.?/gi, ' ')
    .split(':--')[0];
  for (let i = 0; i < 6; i++) {
    d = d.replace(/^[\s,;]+/, '');
    if (L2_GLOSS_LEAD_RE.test(d)) {
      d = d.replace(L2_GLOSS_LEAD_RE, '');
      continue;
    }
    if (L2_GLOSS_SCRIPT_LEAD_RE.test(d)) {
      d = d.replace(L2_GLOSS_SCRIPT_LEAD_RE, '');
      continue;
    }
    break;
  }
  return d.replace(/^[\s,;]+/, '').trim();
}

function extractQuotedSpanAt(
  line: string,
  openIdx: number,
): { quote: string; endIdx: number } | null {
  const ch = line[openIdx];
  if (ch === '\u201c') {
    const closeIdx = line.indexOf('\u201d', openIdx + 1);
    if (closeIdx < 0 || closeIdx - openIdx > 1200) return null;
    return { quote: line.slice(openIdx + 1, closeIdx), endIdx: closeIdx + 1 };
  }
  if (ch === '"') {
    let i = openIdx + 1;
    const maxEnd = Math.min(line.length, openIdx + 1200);
    while (i < maxEnd) {
      if (line[i] === '"') {
        const after = line.slice(i + 1);
        const before = line.slice(openIdx + 1, i);
        // Handle inner quoted single words inside Strong's definitions (e.g. `male "sperm"`, `to "know"`)
        const looksLikeInnerWordOpen =
          /\s$/.test(before) && /^[A-Za-z]{2,20}"/.test(after);
        if (looksLikeInnerWordOpen) {
          const innerClose = line.indexOf('"', i + 1);
          if (innerClose > i && innerClose < maxEnd) {
            i = innerClose + 1;
            continue;
          }
        }
        return { quote: line.slice(openIdx + 1, i), endIdx: i + 1 };
      }
      i++;
    }
  }
  return null;
}

/**
 * Wave K (`v0.20.0`, `BUG-TS8-QUOTE-PARITY`): checks straight/curly double-quote balance
 * before index `pos` on a single line so a closing `"` (odd parity) is NEVER mistaken for an
 * opening quote and tags/refs inside an already-open quote span are recognized cleanly.
 */
export function countStraightDoubleQuotesBefore(line: string, pos: number): number {
  let n = 0;
  const end = Math.max(0, Math.min(pos, line.length));
  for (let i = 0; i < end; i++) {
    if (line[i] === '"') n++;
  }
  return n;
}

export function isInsideDoubleQuoteSpan(line: string, pos: number): boolean {
  let straightOpen = false;
  let curlyDepth = 0;
  const end = Math.max(0, Math.min(pos, line.length));
  for (let i = 0; i < end; i++) {
    const ch = line[i];
    if (ch === '"') straightOpen = !straightOpen;
    else if (ch === '\u201c') curlyDepth++;
    else if (ch === '\u201d' && curlyDepth > 0) curlyDepth--;
  }
  return straightOpen || curlyDepth > 0;
}

function extractL2StrongGlossQuotesFromLine(
  line: string,
): Array<{ strong: string; word: string; quoted: string }> {
  const out: Array<{ strong: string; word: string; quoted: string }> = [];
  const l2Pos = line.search(/\[L2\]/i);
  const segOffset = l2Pos >= 0 ? l2Pos + 4 : 0;
  const seg = l2Pos >= 0 ? line.slice(segOffset) : line;
  const tagRe = /(?:([A-Za-z][A-Za-z\u00C0-\u024F\u1E00-\u1EFF'\u2019-]{1,32})\s*\(\s*)?\b([GH]0*\d{1,5})\b(?:\s*\))?/g;

  let cursor = 0;
  while (cursor < seg.length) {
    tagRe.lastIndex = cursor;
    const m = tagRe.exec(seg);
    if (!m) break;

    const strong = normStrongKeyForGloss(m[2]);
    const word = String(m[1] || '').trim();
    const afterTagStart = m.index + m[0].length;
    const absTagPos = segOffset + m.index;

    // Wave K (`BUG-TS8-QUOTE-PARITY`): when the Strong's tag itself sits inside a quoted
    // opponent snippet (e.g. `places "parthenos G3933" under Isaiah 7:14`), never treat the
    // closing `"` of that quote as an opening gloss quote!
    if (isInsideDoubleQuoteSpan(line, absTagPos)) {
      cursor = afterTagStart;
      continue;
    }

    const tail = seg.slice(afterTagStart);

    // Locate the gloss quote bound to this Strong's tag before the next Strong's tag or
    // layer/citation boundary (`|`, `[L1]`/`[L3]`/`[L4]`, or a top-level new verse-quote clause
    // `; Book ch:v: "..."` / `-- Book ch:v: "..."` outside parentheses).
    // Wave P (`BUG-TS13-5` + v3 `N3`): stops Run 13 `[DR2]` `ginosko (G1097) (to know) | [L3] Genesis 4:1: "..."`
    // and `; Genesis 4:1: "..."` verse quotes while preserving BOTH inline `, at Matthew 1:18: "..."`
    // gloss locators AND multi-reference locators like `(Matthew 1:25; Genesis 4:1): "..."` or
    // `at Matthew 1:25; Luke 1:34 -- means "..."` (and `Book Ch:V; Book Ch:V -- G####: "..."` where
    // the locator precedes the Strong's token so `tail` starts after `G####`).
    // Prefer an explicit gloss introducer (`:`, `=`, `means`, `meaning`, `glossed`) before the quote;
    // otherwise allow an immediate quote after `(G1234)` (e.g. `G4905 ("...")` or `G4905, "..."`)
    // provided no verse reference (`ch:v`) sits uncolonized between the tag and the quote.
    let boundaryRel = -1;
    const nextStrongRel = tail.search(/\b[GH]0*\d{1,5}\b/i);
    if (nextStrongRel >= 0) boundaryRel = nextStrongRel;
    const clauseStopRe =
      /\||\[L[134]\]|(?:;|--|\u2014)\s*(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s*:\s*["\u201c]/gi;
    let cm: RegExpExecArray | null;
    while ((cm = clauseStopRe.exec(tail)) !== null) {
      if (boundaryRel >= 0 && cm.index >= boundaryRel) break;
      // Ignore `; Book ch:v` inside a parenthesized locator `(Ref1; Ref2): "gloss"`
      let parenDepth = 0;
      for (let pi = 0; pi < cm.index; pi++) {
        if (tail[pi] === '(') parenDepth++;
        else if (tail[pi] === ')' && parenDepth > 0) parenDepth--;
      }
      if (parenDepth === 0) {
        boundaryRel = cm.index;
        break;
      }
    }
    // Wave Y (`BUG-TS21-3`): also stop gloss quote binding at top-level sentence boundaries (`. `, `! `, `? `)
    // and non-locator semicolons (`; `) outside parentheses and quotes, while preserving standard abbreviations
    // (`i.e.`, `e.g.`, `cf.`, `v.`, `vv.`, `etc.`, `lit.`, `fig.`, `esp.`, `spec.`, `prop.`, book abbreviations)
    // and multi-verse locators (`at Matthew 1:25; Luke 1:34 -- means "..."`).
    // Fixes Run 21 `CR1 L11` (`*Synerchomai* (G4905) means ... union. *Ek pneumatos hagiou* (...) means "out of Holy Spirit".`).
    const ABBREV_DOT_RE =
      /(?:^|[\s(\[])(?:i\.e|e\.g|cf|vs?|vv|etc|lit|fig|esp|spec|prop|gr|heb|aram|lxx|chs?|no|st|gen|exod?|lev|num|deut|josh|judg|sam|kgs|chr|neh|est|ps|psa|prov|eccl|isa|jer|lam|ezek|dan|hos|obad|mic|nah|hab|zeph|hag|zech|mal|matt?|mk|lk|jn|rom|cor|gal|eph|phil|col|thess|tim|tit|phlm|heb|jas|pet|rev)\.$/i;
    const MULTI_REF_SEMI_AFTER_RE =
      /^\s*(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}\b/;
    {
      const scanEnd = boundaryRel >= 0 ? boundaryRel : tail.length;
      let pDepth = 0;
      let inStraightQ = false;
      let curlyQDepth = 0;
      for (let ti = 0; ti < scanEnd; ti++) {
        const ch = tail[ti];
        if (ch === '"') {
          inStraightQ = !inStraightQ;
          continue;
        }
        if (ch === '\u201c') {
          curlyQDepth++;
          continue;
        }
        if (ch === '\u201d') {
          if (curlyQDepth > 0) curlyQDepth--;
          continue;
        }
        if (inStraightQ || curlyQDepth > 0) continue;
        if (ch === '(') {
          pDepth++;
          continue;
        }
        if (ch === ')') {
          if (pDepth > 0) pDepth--;
          continue;
        }
        if (pDepth > 0) continue;
        if ((ch === '.' || ch === '!' || ch === '?') && ti + 1 < scanEnd && /\s/.test(tail[ti + 1])) {
          if (ch === '.' && ABBREV_DOT_RE.test(tail.slice(0, ti + 1))) continue;
          boundaryRel = ti;
          break;
        }
        if (ch === ';' && ti + 1 < scanEnd && /\s/.test(tail[ti + 1])) {
          const beforeSemi = tail.slice(Math.max(0, ti - 32), ti);
          const afterSemi = tail.slice(ti + 1);
          if (/\d+:\d+(?:\s*[-\u2013]\s*\d+)?\s*$/.test(beforeSemi) && MULTI_REF_SEMI_AFTER_RE.test(afterSemi)) {
            continue;
          }
          boundaryRel = ti;
          break;
        }
      }
    }
    const searchWindow = boundaryRel >= 0 ? tail.slice(0, boundaryRel) : tail;
    // Wave P (`BUG-TS13-5` CR1 `G2596/G4561` joint tag): when this tag is the trailing member of a
    // compound multi-tag phrase (`G2596/G4561`, `G2596+G4561`), a bare weak quote like
    // `, "according to the flesh,"` translates the combined phrase rather than the second tag alone.
    const isCompoundTrailingTag = /[GH]0*\d{1,5}\s*[/+]\s*$/i.test(seg.slice(0, m.index));

    let openRel = -1;
    let isWeakDirectQuote = false;
    const explicitIntro = searchWindow.match(
      /^[^"\u201c\n]{0,120}(?::|=|\b(?:means|meaning|glossed|gloss|defined\s+as))\s*\(?\s*["\u201c]/i,
    );
    if (explicitIntro) {
      openRel = explicitIntro[0].length - 1;
    } else {
      // Also allow skipped parenthetical KJV word before `: "..."` (e.g. `at Matt 1:18 ("came together"): "to convene..."`)
      const afterSkipParen = searchWindow.match(
        /^[^\n]{0,140}\)\s*:\s*["\u201c]/,
      );
      if (afterSkipParen) {
        openRel = afterSkipParen[0].length - 1;
      } else {
        const directQuote = searchWindow.match(/^\s*(?:[,(\s]|--){0,6}\s*["\u201c]/);
        if (directQuote && !/\d+:\d+/.test(directQuote[0])) {
          openRel = directQuote[0].length - 1;
          isWeakDirectQuote = true;
        }
      }
    }

    if (openRel >= 0) {
      const absOpenIdx = segOffset + afterTagStart + openRel;
      if (line[absOpenIdx] === '"' && countStraightDoubleQuotesBefore(line, absOpenIdx) % 2 === 1) {
        cursor = afterTagStart;
        continue;
      }
      const span = extractQuotedSpanAt(seg, afterTagStart + openRel);
      if (span) {
        const q = span.quote.trim();
        // Wave H (`BUG-TS7-L2BIND`) + Wave P (`BUG-TS13-5` CR1 `G2596/G4561`): when no explicit
        // gloss introducer (`:`, `=`, `means`, etc.) preceded the quote, skip KJV verse phrases
        // followed by a verse locator (`[L2] aner (G435), "Joseph her husband" at Matthew 1:19`,
        // `kata sarka (G2596/G4561), "according to the flesh," stands at Romans 1:3`) or shared
        // multi-word phrases trailing a compound `Gxxxx/Gyyyy` tag.
        const afterClose = seg.slice(span.endIdx, span.endIdx + 64);
        const isAdjacentKjvQuote =
          isWeakDirectQuote &&
          (isCompoundTrailingTag ||
            /^\s*(?:(?:(?:stands?|appears?|occurs?|is|used|found|reads?)\s+)?(?:at|in|from|of)\s+|\(\s*)[1-3]?\s*[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+\b/i.test(
              afterClose,
            ));
        if (q.length >= 3 && !L2_GLOSS_GRAMMAR_ONLY_RE.test(q) && !isAdjacentKjvQuote) {
          out.push({ strong, word, quoted: q });
        }
        cursor = span.endIdx;
        continue;
      }
    }
    cursor = afterTagStart;
  }
  return out;
}

/**
 * Wave E v3 (`WALL-14784` `P5/B1`, `WALL-14792` Item 5 + Note (d)):
 * Audits quoted `[L2]` Strong's glosses (`[GH]\d{2,5}` + `"..."` / `“...”`) across all debate
 * rounds against live `lexicon_words` (`anchor_gloss || gloss`), classifying each quoted gloss
 * as `WHOLE`, `PART`, `GLOSS TRIMMED`, or `GLOSS ADDED`. Strips etymology leads (incl. Hebrew/
 * Greek script leads like `H3610` `dual of ...;`) and parenthetical Bible refs (like `H2030`
 * `(Hosea 14:1)`) before checking left-out senses so neither is ever flagged as `GLOSS TRIMMED`.
 * Exposes `addedLines` (`GLOSS ADDED` only, in round order, uncapped) and `trimmedLines`
 * (`GLOSS TRIMMED` only, for list-only `review_notes`), with `discrepancyLines` ordered
 * `GLOSS ADDED` first.
 */
export function auditL2QuotedGlosses(
  roundPairs: Array<[string, string]>,
  lxByStrong: ReadonlyMap<string, L2LexiconEntryLike | Record<string, unknown>>,
): L2QuotedGlossAuditResult {
  const glossRows: L2GlossAuditRow[] = [];
  const addedLines: string[] = [];
  const trimmedLines: string[] = [];
  if (!Array.isArray(roundPairs) || !lxByStrong || lxByStrong.size === 0) {
    return { glossRows, addedLines, trimmedLines, discrepancyLines: [] };
  }

  const normMap = new Map<string, L2LexiconEntryLike>();
  for (const [k, rawVal] of lxByStrong.entries()) {
    if (!rawVal || typeof rawVal !== 'object') continue;
    const v = rawVal as Record<string, unknown>;
    const snRaw = typeof v.strongs_number === 'string' && v.strongs_number.trim() ? v.strongs_number : k;
    const nk = normStrongKeyForGloss(snRaw);
    if (nk && !normMap.has(nk)) {
      normMap.set(nk, {
        strongs_number: nk,
        anchor_gloss: typeof v.anchor_gloss === 'string' ? v.anchor_gloss : undefined,
        gloss: typeof v.gloss === 'string' ? v.gloss : undefined,
      });
    }
  }

  const seen = new Set<string>();

  for (const [roundKey, rawText] of roundPairs) {
    const rk = String(roundKey || '').trim();
    const text = String(rawText || '');
    if (!text) continue;

    const lines = text.split(/\r?\n/);
    let inL2Cont = false;
    for (const ln of lines) {
      const hasL2 = /\[L2\]/i.test(ln);
      if (hasL2) {
        inL2Cont = true;
      } else if (
        !ln.trim() ||
        /^[ \t>]*(?:[-*\u2022]|\d+[.)])?[ \t]*\**[ \t]*\[L(?:1|3|4)\]/i.test(ln) ||
        !/^(?:[ \t>]*(?:[-*\u2022]|\d+[.)])[ \t]+\S|[ \t]{2,}\S)/.test(ln)
      ) {
        inL2Cont = false;
      }
      if (!hasL2 && !inL2Cont) continue;
      if (!/\b[GH]0*\d{1,5}\b/.test(ln)) continue;

      const pairs = extractL2StrongGlossQuotesFromLine(ln);
      for (const p of pairs) {
        const lx = normMap.get(p.strong);
        if (!lx) continue;
        const recordGloss = String(lx.anchor_gloss || lx.gloss || '').trim();
        if (!recordGloss) continue;

        const qClean = p.quoted.trim();
        const qw = glossContentWords(qClean);
        if (qw.length === 0) continue;

        const dedupKey = `${rk}|${p.strong}|${normGlossText(qClean)}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);

        // Build allowed vocabulary from the ENTIRE lexicon entry (etymology lead + definition + KJV tail)
        const entryFullClean = recordGloss.replace(/\[source:[^\]]*\]/gi, '');
        const gs = new Set(glossContentWords(entryFullClean).map(stemGlossWord));
        const hasStem = (w: string): boolean => {
          if (gs.has(w)) return true;
          for (const e of gs) {
            if (e.length >= 4 && w.length >= 4 && (w.startsWith(e) || e.startsWith(w))) return true;
            if (w.length >= 5 && e.includes(w)) return true;
          }
          return false;
        };
        const hasWord = (w0: string): boolean =>
          hasStem(stemGlossWord(w0)) || (Boolean(L2_GLOSS_IRR[w0]) && hasStem(L2_GLOSS_IRR[w0]));

        const addedWords = [...new Set(qw.filter(w => !L2_GLOSS_FW.has(w) && !L2_GLOSS_QUAL.has(w) && !hasWord(w)))];
        if (addedWords.length > 0) {
          const addedStr = addedWords.join(', ').slice(0, 200);
          glossRows.push({
            round: rk,
            strong: p.strong,
            status: 'GLOSS ADDED',
            quoted: qClean.slice(0, 240),
            record_gloss: recordGloss.slice(0, 240),
            word: p.word || undefined,
            added: addedStr,
          });
          addedLines.push(
            `[${rk}] ${p.strong}${p.word ? ` (${p.word})` : ''}: GLOSS ADDED -- added: ${addedStr} -- quoted "${qClean.slice(0, 160)}"`,
          );
          continue;
        }

        // Check coverage of definition senses (`defBodyOfGloss(recordGloss)`, etymology + paren Bible refs stripped)
        const qs = new Set(qw.map(stemGlossWord));
        const hasQuotedWord = (w0: string): boolean => {
          const sw = stemGlossWord(w0);
          if (qs.has(sw)) return true;
          for (const qItem of qs) {
            if (qItem.length >= 4 && sw.length >= 4 && (qItem.startsWith(sw) || sw.startsWith(qItem))) {
              return true;
            }
          }
          return false;
        };

        const miss: string[] = [];
        for (const sense of defBodyOfGloss(recordGloss).split(/[;,]/)) {
          const c = glossContentWords(sense).filter(w => !L2_GLOSS_QUAL.has(w));
          if (c.length > 0 && !c.every(hasQuotedWord)) {
            miss.push(sense.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim());
          }
        }

        const isList =
          /\u2026|\.\.\./.test(qClean) ||
          qClean.split(/[;,]/).filter(s => glossContentWords(s).length > 0).length >= 2;

        const status: L2GlossAuditRow['status'] =
          miss.length === 0 ? 'WHOLE' : isList ? 'GLOSS TRIMMED' : 'PART';
        const missingStr = miss.length > 0 ? miss.join('; ').slice(0, 300) : undefined;

        glossRows.push({
          round: rk,
          strong: p.strong,
          status,
          quoted: qClean.slice(0, 240),
          record_gloss: recordGloss.slice(0, 240),
          word: p.word || undefined,
          missing: missingStr,
        });
        if (status === 'GLOSS TRIMMED') {
          trimmedLines.push(
            `[${rk}] ${p.strong}${p.word ? ` (${p.word})` : ''}: GLOSS TRIMMED -- left out: "${(missingStr || '').slice(0, 160)}"`,
          );
        }
      }
    }
  }

  return {
    glossRows,
    addedLines,
    trimmedLines,
    discrepancyLines: [...addedLines, ...trimmedLines],
  };
}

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
    const cleaned = txt ? stripStrongGlossParenRefs(txt) : '';
    const u = [...new Set(cleaned ? extractScopedVerseKeys(cleaned, 12) : [])];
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
 * Wave V (`BUG-TS18-3`): returns true for explicit inline Strong's lexicon-gloss lines/bullets
 * that sit outside an `[L2]` block (e.g. Run 18 `claude_r1.txt:L80` nested under `[L4]`:
 * `- "Loins" is osphys (G3751) at Acts 2:30: "the loin ... internally (by extension) procreative power".`),
 * so lexicon definitions following `(G/H<num>) at <Ref>:` are never checked as KJV scripture quotes.
 * Lines carrying explicit `[L1]`, `[L3]`, `ROWS GIVE:`, or `PRESSED WITH:` markers are NEVER skipped.
 */
export function isInlineStrongLexiconGlossLine(line: string): boolean {
  const s = String(line || '').trim();
  if (!s) return false;
  if (/\[L[13]\]|\b(?:ROWS\s+GIVE|PRESSED\s+WITH)\s*:/i.test(s)) return false;
  if (
    /\(\s*[GH]\d{1,5}\s*\)\s+(?:at|in|of)\s+(?:[1-3]\s+)?[A-Za-z][A-Za-z\s()]{1,42}?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s*:\s*["\u201c]/i.test(
      s,
    )
  ) {
    return true;
  }
  if (
    /^(?:[-*\u2022]\s*)?["\u201c][^"\u201d\n]{1,40}["\u201d]\s+(?:at|in|of)\s+(?:[1-3]\s+)?[A-Za-z][A-Za-z\s()]{1,42}?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s+(?:is|means|renders|translates)\s+[^\n:]{1,60}\(\s*[GH]\d{1,5}\s*\)\s*:\s*["\u201c]/i.test(
      s,
    )
  ) {
    return true;
  }
  return false;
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
  if (isInlineStrongLexiconGlossLine(cur)) return true;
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
  /** Wave K (`v0.20.0`, Claude `WALL-14925 P1`): bounded 1-retry resend trigger on Oracle D2/D3/D4 when Matthew 1:24-25 joined sentence is omitted. */
  matt12425_joined_missing?: boolean;
  /** Wave BI (`v0.72.0`, `BUG-TS57-6`): bounded 1-retry resend trigger on Oracle D3 when `sight1826_missing > 0`, `sight32_span_missing > 0`, or `req_missing > 0`. */
  d3_oracle_witness_missing?: boolean;
  /** Wall 18950 B 2: the Oracle names itself in its round; back once, in Round 1 too. */
  oracle_named?: boolean;
  /** A round that no other reason sends back (the Defender's Round 1). */
  name_only?: boolean;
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
  if (input.name_only === true) {
    input = { bar_pass: true, lay_flagged: false, lay_check: input.lay_check, oracle_named: input.oracle_named };
  }
  const reasons: string[] = [];

  if (input.oracle_named === true) reasons.push('ORACLE_NAMED');
  if (input.bar_pass === false) reasons.push('BAR');
  if (Number(input.pin_count || 0) > 0) reasons.push('PIN');
  if (Number(input.unaddressed_count || 0) > 0) reasons.push('PRESS_LIST');
  if (input.ply_flagged === true && plyResend) reasons.push('PLY');
  if (input.matt12425_joined_missing === true) reasons.push('MATT12425_JOINED');
  if (input.d3_oracle_witness_missing === true) reasons.push('D3_ORACLE_WITNESS');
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

// ============================================================================
// Rev 46 WALL-14431 Parity: SHEET {oracle}, PRESSL.openWithR3, PLY.checkReq
// ============================================================================

const PRESSL_RF_SRC = '((?:[1-3] )?[A-Z][a-z]+(?: (?:of )?[A-Z][a-z]+)* \\d+:\\d+)';

const WALL_REF_SRC =
  '((?:[1-3]\\s+)?[A-Z][a-z]+(?:\\s+(?:of\\s+)?[A-Z][a-z]+)*\\.?\\s+\\d{1,3}:\\d{1,3}(?:\\s*[-\\u2013]\\s*\\d{1,3})?)';

const KJV_BOOKS = [
  'Song of Solomon', 'Song of Songs', 'Prayer of Manasses', 'Prayer of Manasseh',
  'Letter of Jeremiah', 'Rest of Esther', 'Bel and the Dragon', 'Wisdom of Solomon',
  '1 Chronicles', '2 Chronicles', '1 Corinthians', '2 Corinthians',
  '1 Thessalonians', '2 Thessalonians', '1 Maccabees', '2 Maccabees',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Timothy', '2 Timothy',
  '1 Peter', '2 Peter', '1 John', '2 John', '3 John', '1 Esdras', '2 Esdras',
  'Deuteronomy', 'Ecclesiastes', 'Ecclesiasticus', 'Lamentations', 'Philippians',
  'Colossians', 'Revelation', 'Leviticus', 'Nehemiah', 'Proverbs', 'Jeremiah',
  'Galatians', 'Ephesians', 'Philemon', 'Genesis', 'Numbers', 'Ezekiel',
  'Habakkuk', 'Zephaniah', 'Zechariah', 'Malachi', 'Matthew', 'Hebrews',
  'Exodus', 'Joshua', 'Judges', 'Esther', 'Psalms', 'Psalm', 'Isaiah',
  'Daniel', 'Obadiah', 'Haggai', 'Romans', 'Sirach', 'Baruch', 'Judith',
  'Susanna', 'Hosea', 'Amos', 'Jonah', 'Micah', 'Nahum', 'Titus', 'James',
  'Tobit', 'Wisdom', 'Ruth', 'Ezra', 'Joel', 'Mark', 'Luke', 'John', 'Acts',
  'Jude', 'Job',
];

const KJV_BOOK_PAT = KJV_BOOKS.map(b => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')).join('|');
const KJV_REF_SRC = `\\b((?:${KJV_BOOK_PAT})\\.?\\s+\\d{1,3}:\\d{1,3}(?:\\s*[-\\u2013]\\s*\\d{1,3})?)`;

function canonPressRef(r: unknown): string {
  return String(r == null ? '' : r)
    .replace(/^Psalm\s+(?=\d)/i, 'Psalms ')
    .replace(/\.\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function expandRangeKeys(ref: string): string[] {
  const c = canonPressRef(ref);
  const m = c.match(/^(.+?)\s+(\d+):(\d+)(?:\s*[-\u2013]\s*(\d+))?$/);
  if (!m) return c ? [c] : [];
  const book = m[1];
  const ch = Number(m[2]);
  const v1 = Number(m[3]);
  const v2 = m[4] ? Number(m[4]) : v1;
  const out: string[] = [];
  const hi = v2 >= v1 && v2 - v1 <= 25 ? v2 : v1;
  for (let v = v1; v <= hi; v++) out.push(`${book} ${ch}:${v}`);
  return out;
}

/**
 * Pure TypeScript port of Rev 46 `WALL-14431` `Repair 1a` (`SHEET.plan` `LIB[3623..3630]`):
 * expands `Psalms 2:7` / `Acts 13:33` -> `Acts 13:33, Hebrews 1:5, Hebrews 5:5`, and ONLY when
 * `opt.oracle === true` (never on Challenger) expands `Genesis 24:16` / `Genesis 24:43` with
 * `Genesis 24:15`, `Genesis 24:45`, `Genesis 24:67`.
 */
export function expandOracleVerseSheet(
  refs: Array<string | null | undefined>,
  opt?: { oracle?: boolean } | null,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (k: string) => {
    const c = canonPressRef(k);
    if (!c || seen.has(c)) return;
    seen.add(c);
    out.push(c);
  };
  for (const r of refs || []) {
    if (!r) continue;
    for (const k of expandRangeKeys(String(r))) add(k);
  }
  if (seen.has('Psalms 2:7') || seen.has('Acts 13:33')) {
    for (const k of ['Acts 13:33', 'Hebrews 1:5', 'Hebrews 5:5']) add(k);
  }
  if (opt && opt.oracle === true && (seen.has('Genesis 24:16') || seen.has('Genesis 24:43'))) {
    for (const k of ['Genesis 24:15', 'Genesis 24:45', 'Genesis 24:67']) add(k);
  }
  return out;
}

/**
 * Extracts `PRESSED WITH:` verse refs from an array of round texts (`LIB[3854]` `PRESSL.pressed`),
 * porting the exact multi-line state machine (header line up to first quote `["\u201c]`, followed
 * by continuation lines matching `/^[\s>*_#-]*(?:\[L[1-4]\][\s*:]*)?/` + ref while `on=true`).
 */
export function extractPressedVerses(rounds: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  const refRe = new RegExp(PRESSL_RF_SRC, 'g');
  const contRe = new RegExp('^[\\s>*_#-]*(?:\\[L[1-4]\\][\\s*:]*)?' + PRESSL_RF_SRC);
  let on = false;
  for (const l of (rounds || []).map(x => String(x || '')).join('\n').split(/\r?\n/)) {
    const h = l.search(/PRESSED WITH\s*:/i);
    if (h >= 0) {
      on = true;
      const r = l.slice(h).replace(/^PRESSED WITH\s*:/i, '');
      const q = r.search(/["\u201c]/);
      for (const m of (q >= 0 ? r.slice(0, q) : r).matchAll(refRe)) {
        if (out.indexOf(m[1]) < 0) out.push(m[1]);
      }
      continue;
    }
    const m = on ? l.match(contRe) : null;
    if (m) {
      if (out.indexOf(m[1]) < 0) out.push(m[1]);
    } else {
      on = false;
    }
  }
  return out;
}

/** Extracts `ANSWER:` header refs (`LIB[3855]` `ANSWER:\s*(?:In\s+)?<ref>`). */
export function extractAnsweredVerses(closeText: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const ansRe = new RegExp('^[\\s>*_#-]*ANSWER\\s*:\\s*(?:In\\s+)?' + WALL_REF_SRC, 'i');
  for (const raw of String(closeText || '').split(/\r?\n/)) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const m = clean.match(ansRe);
    if (!m) continue;
    const c = canonPressRef(m[1]);
    if (c && !seen.has(c)) {
      seen.add(c);
      out.push(c);
    }
  }
  return out;
}

/**
 * Pure TypeScript port of Rev 46 `WALL-14431` `Repair 1b` (`PRESSL.r3Replies` `LIB[3856]`):
 * extracts `[L1]`/`[L3]` verse refs from Challenger Round 3 `Footing` / `The footing` blocks
 * and `MEANS [CR3]` blocks (excluding Defender's own `CR3` pressed verses from `MEANS [CR3]`).
 */
export function extractPresslR3Replies(dr3: unknown, cr3?: unknown): string[] {
  const defP = new Set(cr3 ? extractPressedVerses([String(cr3)]).map(canonPressRef) : []);
  const foot: string[] = [];
  const mems: string[] = [];
  const refRe = new RegExp(PRESSL_RF_SRC, 'g');
  let mode: 'FOOT' | 'MEANS' | null = null;

  for (const ln of String(dr3 || '').split(/\r?\n/)) {
    if (/^\s*#*\s*LINK\s+\d+/i.test(ln)) {
      mode = null;
      continue;
    }
    if (/^\s*(?:#{1,6}\s*)?(?:\*\*|__)?(?:The\s+)?Footing(?:\*\*|__)?\b/i.test(ln)) {
      mode = 'FOOT';
    } else if (/^\s*(?:#{1,6}\s*)?(?:\*\*|__)?Answers?\s+to\s+(?:the\s+)?presses(?:\*\*|__)?\b/i.test(ln)) {
      mode = null;
      continue;
    } else if (/^\s*(?:[-*\u2022>]\s*|\d+[.)]\s*)?MEANS\s+\[CR3\]/i.test(ln)) {
      mode = 'MEANS';
    } else if (
      !ln.trim() ||
      /^\s*(?:---|#{1,6}\s)/.test(ln) ||
      /^\s*(?:[-*\u2022>]\s*|\d+[.)]\s*)?MEANS\s+\[(?!CR3\b)/i.test(ln)
    ) {
      mode = null;
      continue;
    }
    if (!mode) continue;
    for (const seg of ln.split(/(?=\[L[1-4]\])/i)) {
      const st = seg.trim();
      if (!/^\[L[13]\]/i.test(st)) continue;
      for (const m of st.matchAll(refRe)) {
        const r = canonPressRef(m[1]);
        if (!r) continue;
        if (mode === 'FOOT') {
          if (!foot.includes(r)) foot.push(r);
        } else if (!defP.has(r) && !mems.includes(r)) {
          mems.push(r);
        }
      }
    }
  }
  return foot.concat(mems.filter(x => !foot.includes(x)));
}

/** Matches `PRESSL.pressedWithR3` (`LIB[3856]`): pressed verses + Challenger R3 replies. */
export function computePressedWithR3(rounds: Array<string | null | undefined>, cr3?: unknown): string[] {
  const pr = extractPressedVerses(rounds).map(canonPressRef);
  for (const r of extractPresslR3Replies(rounds && rounds[2], cr3)) {
    if (!pr.includes(r)) pr.push(r);
  }
  return pr;
}

/** Matches `PRESSL.openWithR3` (`LIB[3856]`): unaddressed verses in close (Oracle-only `Repair 1b`). */
export function computeOpenPressesWithR3(
  rounds: Array<string | null | undefined>,
  closeText: unknown,
  cr3?: unknown,
): string[] {
  const ans = extractAnsweredVerses(closeText).map(canonPressRef);
  return computePressedWithR3(rounds, cr3)
    .filter(r => !ans.includes(canonPressRef(r)))
    .sort();
}

export interface PlyAnswerBlock {
  ref: string;
  head: string;
  lines: string[];
}

export interface PlyRequiredVerseRule {
  rule: string;
  heads: string[];
  req: string[];
  label: string;
  when?: (block: PlyAnswerBlock) => boolean;
}

export interface PlyRequiredVerseFinding {
  rule: string;
  ref: string;
  head: string;
  missing: string[];
  required: string[];
  label: string;
}

export const WALL_14431_REQ_2C: PlyRequiredVerseRule = {
  rule: '2c',
  heads: ['Matthew 1:18', 'Matthew 1:25'],
  req: ['Matthew 1:18', 'Matthew 1:24', 'Matthew 1:25'],
  label: 'ANSWER on Matthew 1:18 or Matthew 1:25 requires Matthew 1:18, Matthew 1:24, and Matthew 1:25',
};

const MATT118_KJV_CLAUSE_RE =
  /(?:before\s+they\s+came\s+together,?\s+)?(?:she\s+was\s+found\s+|found\s+)?with\s+child\s+of\s+(?:the\s+)?Holy\s+Ghost/gi;

const MATT118_SPIRIT_ORIGIN_RE =
  /\b(?:of\s+the\s+Holy\s+Ghost|Holy\s+Ghost(?:'s)?\s+(?:as\b[^.\n]{0,30}\b(?:source|origin|cause)|origin|source|cause|agency|role|work|begetting)|ek\s+pneumatos|pneumatos\s+hagiou|G1537\b|sole\s+(?:origin|source|cause|begetter|parent|agent)|spirit\s+side|flesh\s+side|divine\s+(?:origin|begetting|paternity|conception)|(?:source|origin|cause)\s+(?:of|named|as)\s+(?:the\s+)?(?:conception|pregnancy|child|Holy\s+Ghost)|flesh\s+and\s+Spirit|Spirit\s+birth|flesh\s+birth)\b/i;

/**
 * Pure TypeScript port of Rev 47 `4c` (`#1498`): returns `true` for a `Matthew 1:18`
 * answer block ONLY when its `[L4]` (or body) prose discusses spirit/origin/conception
 * rather than pure timing/espousal (`synerchomai`), eliminating `43/43` timing-only false fires.
 */
export function isMatt118SpiritOriginBlock(b: PlyAnswerBlock): boolean {
  const firstL4 = b.lines.findIndex(l => /^[\s>*_-]*\[L4\]/i.test(l));
  const proseLines = firstL4 >= 0 ? b.lines.slice(firstL4) : b.lines.slice(1);
  const prose = proseLines.join('\n').replace(MATT118_KJV_CLAUSE_RE, ' ');
  return MATT118_SPIRIT_ORIGIN_RE.test(prose);
}

export const WALL_14431_REQ_3C: PlyRequiredVerseRule = {
  rule: '3c',
  heads: ['Matthew 1:18', 'Matthew 1:20', 'John 3:6'],
  req: ['Romans 1:3'],
  label: 'ANSWER on Matthew 1:18 (spirit-origin), Matthew 1:20 or John 3:6 requires Romans 1:3',
  when: b => b.ref !== 'Matthew 1:18' || isMatt118SpiritOriginBlock(b),
};

/**
 * Pure TypeScript port of Rev 46 `PLY.blocks` (`LIB[3888, 3897]`):
 * parses `ANSWER: [In] <ref>` / `Answer to <ref>` blocks and stops before summary headings.
 */
export function parsePlyAnswerBlocks(ownText: unknown): PlyAnswerBlock[] {
  const headRe = new RegExp('^[\\s>*_#-]*(?:ANSWER\\s*:\\s*(?:In\\s+)?|Answer\\s+to\\s+)' + WALL_REF_SRC, 'i');
  const stopRe = /^\s*(?:#{1,6}\s|-{3,}\s*$|GAPS\s*:|(?:CHALLENGER.{0,2}S\s+)?UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES|-\s+\*\*D\d+\.)/i;
  const blocks: PlyAnswerBlock[] = [];
  let pendingStack: PlyAnswerBlock[] = [];
  let hasBodyInStack = false;

  const flushStack = (): void => {
    for (const b of pendingStack) blocks.push(b);
    pendingStack = [];
    hasBodyInStack = false;
  };

  for (const raw of String(ownText || '').split(/\r?\n/)) {
    const cleanHead = raw.replace(/[*_`]+/g, '');
    const m = cleanHead.match(headRe);
    if (m) {
      if (hasBodyInStack) {
        flushStack();
      }
      pendingStack.push({
        ref: canonPressRef(m[1]),
        head: cleanHead.trim().slice(0, 120),
        lines: [raw],
      });
      continue;
    }
    if (stopRe.test(raw) || isPressListHeadingLine(raw, { lister: 'ANY' })) {
      flushStack();
      continue;
    }
    if (pendingStack.length > 0) {
      if (raw.trim().length > 0) hasBodyInStack = true;
      for (const b of pendingStack) b.lines.push(raw);
    }
  }
  flushStack();
  return blocks;
}

/**
 * The answers of a round, each with `together`: its own lines and those of every other answer whose head shares a verse
 * with it. The rows laid at one verse under several heads are read as one answer (Walls 19456, 19458 C, 19579 B 2).
 */
export function answersByVerse(ownText: unknown): Array<PlyAnswerBlock & { together: string[] }> {
  const refRe = new RegExp(KJV_REF_SRC, 'g');
  const blocks = parsePlyAnswerBlocks(ownText).map(b => ({
    b,
    verses: new Set([...expandRangeKeys(b.ref), ...[...b.head.split(/["\u201c]|\bMEANS\b/i)[0].matchAll(refRe)].flatMap(m => expandRangeKeys(m[1]))]),
  }));
  let groups: Array<{ verses: Set<string>; of: typeof blocks }> = [];
  for (const x of blocks) {
    const same = groups.filter(g => [...x.verses].some(v => g.verses.has(v)));
    groups = [...groups.filter(g => !same.includes(g)), { verses: new Set([...same.flatMap(g => [...g.verses]), ...x.verses]), of: [...same.flatMap(g => g.of), x] }];
  }
  return blocks.map(x => ({ ...x.b, together: groups.find(g => g.of.includes(x))!.of.flatMap(o => o.b.lines) }));
}

/**
 * Pure TypeScript port of Rev 46 `PLY.checkReq` (`LIB[3909]`):
 * checks that required companion verses appear in non-`[L4]` lines or explicitly quoted
 * ref+quote pairs inside the matching `ANSWER:` block (unquoted `[L4]`-only mentions do NOT satisfy).
 */
export function checkPlyRequiredVerses(
  ownText: unknown,
  rules: PlyRequiredVerseRule[],
): PlyRequiredVerseFinding[] {
  const blocks = answersByVerse(ownText);
  const refRe = new RegExp(KJV_REF_SRC, 'g');
  const rqRe = new RegExp(KJV_REF_SRC + '[^"\\u201c\\n]{0,40}["\\u201c][^"\\u201d\\n]{4,}["\\u201d]', 'g');
  const qrRe = new RegExp('["\\u201c][^"\\u201d\\n]{4,}["\\u201d][^\\n]{0,20}' + KJV_REF_SRC, 'g');
  const out: PlyRequiredVerseFinding[] = [];

  // Wave S (`BUG-TS16-11`): collect `[L1]-[L3]` verse keys from any `Matthew 1:18` block in the
  // same round so a secondary `1 Corinthians 7:5` block does not falsely flag `4b` for
  // `Acts 11:12` / `Acts 21:22` already laid in the round's `Matthew 1:18` `synerchomai` block.
  const roundMatt118Keys = new Set<string>();
  for (const b of blocks) {
    if (b.ref !== 'Matthew 1:18') continue;
    for (const l of b.together.filter(x => !/^[\s>*_-]*\[L4\]/i.test(x))) {
      for (const m of l.matchAll(refRe)) {
        for (const k of expandRangeKeys(m[1])) roundMatt118Keys.add(k);
      }
    }
  }

  // Rule 4c asks Matthew 1:18, 1:24 and 1:25 under Matthew 1:23 and Isaiah 7:14. A row at [L1] or [L3] in an answer of the
  // same round at Matthew 1:18 or 1:25 counts (Walls 19804, 19805 A, 19806 A 1).
  const laidAtMatt118Or125 = new Set<string>();
  for (const b of blocks) {
    if (!expandRangeKeys(b.ref).some(k => k === 'Matthew 1:18' || k === 'Matthew 1:25')) continue;
    let layer = '';
    for (const l of b.lines) {
      layer = l.match(/^[\s>*_-]*\[L([1-4])\]/i)?.[1] ?? layer;
      if (layer !== '1' && layer !== '3') continue;
      for (const m of l.matchAll(refRe)) for (const k of expandRangeKeys(m[1])) laidAtMatt118Or125.add(k);
    }
  }

  for (const b of blocks) {
    const bKeys = new Set<string>();
    const nonL4 = b.together.filter(l => !/^[\s>*_-]*\[L4\]/i.test(l));
    for (const l of nonL4) {
      for (const m of l.matchAll(refRe)) {
        for (const k of expandRangeKeys(m[1])) bKeys.add(k);
      }
    }
    for (const l of b.together) {
      for (const m of l.matchAll(rqRe)) {
        for (const k of expandRangeKeys(m[1])) bKeys.add(k);
      }
      for (const m of l.matchAll(qrRe)) {
        for (const k of expandRangeKeys(m[1])) bKeys.add(k);
      }
    }
    for (const sp of rules || []) {
      if (!sp.heads.includes(b.ref)) continue;
      if (sp.when && !sp.when(b)) continue;
      const missing = (sp.req || []).filter(k => {
        const ck = canonPressRef(k);
        if (bKeys.has(ck)) return false;
        if (sp.rule === '4c' && laidAtMatt118Or125.has(ck)) return false;
        if (
          sp.rule === '4b' &&
          b.ref === '1 Corinthians 7:5' &&
          (ck === 'Acts 11:12' || ck === 'Acts 21:22') &&
          roundMatt118Keys.has(ck)
        ) {
          return false;
        }
        return true;
      });
      if (missing.length > 0) {
        out.push({
          rule: sp.rule,
          ref: b.ref,
          head: b.head,
          missing,
          required: sp.req,
          label: sp.label,
        });
      }
    }
  }
  return out;
}

export interface Synerchomai4bFinding {
  rule: '4b-acts' | '4b-1cor75';
  ref: string;
  head: string;
  missing?: string[];
  detail: string;
}

/**
 * Pure TypeScript port of Rev 47 `4b` (`#1498`, list-only telemetry):
 * on any Oracle `ANSWER` block where `b.ref === 'Matthew 1:18'` or `/synerchomai|G4905/i` appears
 * (and `/synerchomai|G4905|\bcame together\b/i` is present):
 * (1) flags `4b-acts` if non-`[L4]` lines lack `Acts 11:12` or `Acts 21:22`;
 * (2) flags `4b-1cor75` if the block cites `1 Corinthians 7:5` while opponent rounds do not.
 */
export function checkSynerchomai4b(
  ownText: unknown,
  oppRounds?: Array<string | null | undefined>,
): Synerchomai4bFinding[] {
  const blocks = parsePlyAnswerBlocks(ownText);
  const refRe = new RegExp(KJV_REF_SRC, 'g');
  const oppText = (oppRounds || []).filter(Boolean).join('\n');
  const oppCites1Cor75 = /\b1\s+Corinthians\s+7:5\b/i.test(oppText);
  const out: Synerchomai4bFinding[] = [];

  // Wave S (`BUG-TS16-11`): collect `[L1]-[L3]` keys from any `Matthew 1:18` `synerchomai` block
  // in the same round so a secondary `1 Corinthians 7:5` block in that round (Run 16 `CR4`) does
  // not falsely flag `4b-acts` when `Matthew 1:18` already laid `Acts 11:12` and `Acts 21:22`.
  const roundMatt118NonL4Keys = new Set<string>();
  for (const b of blocks) {
    if (b.ref !== 'Matthew 1:18') continue;
    for (const l of b.lines.filter(x => !/^[\s>*_-]*\[L4\]/i.test(x))) {
      for (const m of l.matchAll(refRe)) {
        for (const k of expandRangeKeys(m[1])) roundMatt118NonL4Keys.add(k);
      }
    }
  }

  for (const b of blocks) {
    const raw = b.lines.join('\n');
    const trigger = b.ref === 'Matthew 1:18' || /synerchomai|G4905/i.test(raw);
    if (!trigger || !/synerchomai|G4905|\bcame together\b/i.test(raw)) continue;

    const nonL4Keys = new Set<string>();
    for (const l of b.lines.filter(x => !/^[\s>*_-]*\[L4\]/i.test(x))) {
      for (const m of l.matchAll(refRe)) {
        for (const k of expandRangeKeys(m[1])) nonL4Keys.add(k);
      }
    }
    const missingActs = ['Acts 11:12', 'Acts 21:22'].filter(
      k => !nonL4Keys.has(k) && (b.ref === 'Matthew 1:18' || !roundMatt118NonL4Keys.has(k)),
    );
    if (missingActs.length > 0) {
      out.push({
        rule: '4b-acts',
        ref: b.ref,
        head: b.head,
        missing: missingActs,
        detail: `synerchomai/G4905 block lacks ${missingActs.join(', ')} in [L1]-[L3]`,
      });
    }
    if (/\b1\s+Corinthians\s+7:5\b/i.test(raw) && !oppCites1Cor75) {
      out.push({
        rule: '4b-1cor75',
        ref: b.ref,
        head: b.head,
        detail: 'unpressed 1 Corinthians 7:5 volunteered in synerchomai block',
      });
    }
  }
  return out;
}

/**
 * Oracle-only `D3B Build` (`3c` + `4b`) and `D4B Build` (`2c` + `3c` + `4b`) required-verse audit
 * (`WALL-14444` `F1` + Rev 47 `4b`/`4c`): computes and records `req_list` / `req_list_count` and
 * `synerchomai_4b` LIST-ONLY by default (`resend: false`, `list_only: true`), firing `resend: true`
 * only if `enforceResend === true` is explicitly passed. Never runs on Challenger (`oracle !== true`).
 */
export function evaluateOracleRequiredVerseResend(
  ownText: unknown,
  opts: {
    round: 'D3' | 'D4';
    oracle: boolean;
    ply_resend?: boolean;
    enforceResend?: boolean;
    oppRounds?: Array<string | null | undefined>;
    servedGuardNums?: Array<number | string>;
    servedSightIds?: Array<number | string>;
  },
): {
  resend: boolean;
  list_only: boolean;
  req_list: PlyRequiredVerseFinding[];
  req_list_count: number;
  findings: PlyRequiredVerseFinding[];
  synerchomai_4b: Synerchomai4bFinding[];
} {
  if (!opts.oracle) {
    return { resend: false, list_only: true, req_list: [], req_list_count: 0, findings: [], synerchomai_4b: [] };
  }
  const baseRules = opts.round === 'D3' ? [WALL_14431_REQ_3C] : [WALL_14431_REQ_2C, WALL_14431_REQ_3C];
  const wall14520Rules = buildWall14520RequiredVerseRules({
    servedGuardNums: opts.servedGuardNums,
    servedSightIds: opts.servedSightIds,
    oppRounds: opts.oppRounds,
  });
  const rules = [...baseRules, ...wall14520Rules];
  const findings = checkPlyRequiredVerses(ownText, rules);
  const synerchomai_4b = checkSynerchomai4b(ownText, opts.oppRounds);
  const enforce = opts.enforceResend === true;
  return {
    resend: enforce && findings.length > 0,
    list_only: !enforce,
    req_list: findings,
    req_list_count: findings.length,
    findings,
    synerchomai_4b,
  };
}

// ============================================================================
// Rev 49 Parity (REV49-3 / NEW-45763-3): L2C Bare ANSWER:/MEANS: & Sibling [L2] Binding
// ============================================================================

export interface L2VerseBindingAuditResult {
  total_l2_tags: number;
  bound_count: number;
  unbound_count: number;
  unbound_samples: string[];
}

const L2C_HEAD_RE =
  /^[ \t>*#_-]*(?:(?:\*\*\s*|#{1,4}\s*)?(?:MEANS|ANSWER)\s*(?::|--)|#{1,4}\s+\S|\*\*\s*(?:LINK|PREMISE|ANSWER|MEANS)\b|LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:)/i;
const L2C_VERSE_REF_RE = new RegExp(
  `\\b(?:${[...REFP_BOOKS, 'Psalm'].join('|')})\\s+\\d+:\\d+(?:\\s*[-\\u2013]\\s*\\d+)?`,
  'gi',
);

function extractVerseRefsInText(s: string): string[] {
  return [...String(s || '').matchAll(L2C_VERSE_REF_RE)].map(m => m[0].trim());
}

const CONTRAST_WORD_REF_RE = new RegExp(
  `\\b((?:${[...REFP_BOOKS, 'Psalm'].join('|')})\\s+\\d+:\\d+(?:\\s*[-\\u2013]\\s*\\d+)?)\\s+(?:uses?|reads?|has)\\s+(?!(?:[GH]0*\\d{2,5}\\b))[A-Za-z\\u00C0-\\u024F\\u1E00-\\u1EFF'\\u2019-]+`,
  'gi',
);
const CONTRAST_UNUSED_AT_RE = new RegExp(
  `\\b(?:not\\s+used|unused|absent|does\\s+not\\s+appear|is\\s+not\\s+used)\\s+(?:at|in)\\s+((?:${[...REFP_BOOKS, 'Psalm'].join('|')})\\s+\\d+:\\d+(?:\\s*[-\\u2013]\\s*\\d+)?)`,
  'gi',
);

/**
 * Wave N (`WALL-15088 T4(b)`): identifies verse refs inside a contrast-word `[L2]` line that
 * explicitly name a verse using a DIFFERENT word (e.g. `[L2] H1330 bethulah ... Isaiah 7:14 uses almah`
 * or `H1330 bethulah at Isaiah 7:14: "..."; Isaiah 7:14 uses almah`) so the contrasted verse is NOT
 * treated as the occurrence verse of the contrasted Strong's word.
 */
export function extractContrastExcludedVerseRefs(text: string): Set<string> {
  const s = String(text || '');
  const out = new Set<string>();
  const normK = (v: string): string => v.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase();
  CONTRAST_WORD_REF_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = CONTRAST_WORD_REF_RE.exec(s)) !== null) {
    // Only treat `<Ref> uses <otherWord>` as a contrast exclusion when the line/paragraph ALSO
    // signals a contrast word (`other word`, `not`, `unused`, `instead`, `vs`, `rather than`,
    // or a Strong's tag whose own lemma does NOT match `<otherWord>`).
    const otherWord = m[0].split(/\s+(?:uses?|reads?|has)\s+/i)[1] || '';
    const normOther = otherWord.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    const strongLemmas = [...s.matchAll(/\b[GH]0*\d{2,5}\b\s+([A-Za-z\u00C0-\u024F\u1E00-\u1EFF'\u2019\u02bc\u02bb-]{3,})|([A-Za-z\u00C0-\u024F\u1E00-\u1EFF'\u2019\u02bc\u02bb-]{3,})\s*\(\s*[GH]0*\d{2,5}\s*\)/g)]
      .map(lm => (lm[1] || lm[2] || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, ''))
      .filter(Boolean);
    const hasContrastCue =
      /\b(?:other\s+word|not\s+used|unused|instead\s+of|rather\s+than|contrast(?:ed)?|versus|vs\.?)\b/i.test(s) ||
      (normOther.length >= 3 && strongLemmas.length > 0 && !strongLemmas.some(l => l === normOther || l.includes(normOther) || normOther.includes(l)));
    if (hasContrastCue) {
      out.add(normK(m[1]));
    }
  }
  CONTRAST_UNUSED_AT_RE.lastIndex = 0;
  while ((m = CONTRAST_UNUSED_AT_RE.exec(s)) !== null) {
    out.add(normK(m[1]));
  }
  return out;
}

/**
 * Pure TypeScript port of Rev 49 `REV49-3` (`L2C.blockAt` `0-based LIB[124, 126]` + `L2C.__run336`
 * `0-based LIB[158]`) + Wave N (`WALL-15088 T4(a)/(b)`):
 * - Strips Strong's lexicon-gloss parenthetical refs (`H2030` `(Hosea 14:1)`) before verse extraction
 *   so lexicon apparatus never falsely binds an `[L2]` paragraph (`T4(a)`).
 * - Excludes explicit contrast-word refs (`H1330` with `Isaiah 7:14 uses almah`) as inline bindings
 *   and allows contrast-word `[L2]` paragraphs to bind to a sibling `[L1]`/`[L3]` verse in the same block (`T4(b)`).
 */
export function auditL2VerseBinding(roundText: unknown): L2VerseBindingAuditResult {
  const raw = stripStrongGlossParenRefs(String(roundText || '').replace(/\r\n/g, '\n'));
  const paras = raw.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);

  let total = 0;
  let bound = 0;
  let unbound = 0;
  const unboundSamples: string[] = [];
  // Wave Q (`BUG-TS14-6`): track active `## ANSWER:` / `## MEANS:` heading verse refs so
  // `[L2] (theirs) -- fails:` opponent-layer-audit lines inside an `ANSWER: <Ref>` section still
  // bind to their parent answer heading when an `[L4]` line sits between the heading and `[L2] (theirs)`.
  const ANSWER_OR_MEANS_HEAD_RE = /^[ \t>*#_-]*(?:\*\*\s*|#{1,4}\s*)?(?:ANSWER|MEANS)\s*(?::|--)/i;
  const THEIRS_L2_AUDIT_RE = /^[\s>*_-]*\[L2\]\s*\(\s*theirs\s*\)/i;
  const FAILED_LAYERS_SUMMARY_RE = /^\s*[*_`>-]*\s*(?:Failed|Missing)\s+layers?\s*:/i;
  const PRESSED_WITH_LINE_RE = /^\s*[*_`>-]*\s*PRESSED\s+WITH\s*:/i;
  let currentAnswerHeadRefs: string[] = [];

  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    if (ANSWER_OR_MEANS_HEAD_RE.test(p)) {
      currentAnswerHeadRefs = extractVerseRefsInText(p);
    } else if (L2C_HEAD_RE.test(p)) {
      currentAnswerHeadRefs = [];
    }
    const l2Matches = [...p.matchAll(/\[L2\]/gi)];
    if (l2Matches.length === 0) continue;

    // 1. Direct non-contrast verse ref in same paragraph (lexicon gloss parens already stripped).
    //    Wave X (`WALL-15406 B4-A1`): evaluate contrast exclusions per line and per contrast
    //    sub-clause so an `[L1] Isaiah 7:14` line or positive `almah (H5959) at Isaiah 7:14`
    //    sub-clause in the same paragraph is never wiped out by a trailing `, with bethulah (H1330)
    //    ... unused at Isaiah 7:14` contrast sub-clause.
    const contrastExcl = extractContrastExcludedVerseRefs(p);
    const pSubParts = p
      .split(/\n/)
      .flatMap(ln =>
        ln.split(
          /(?:\.\.\.|\u2026|,\s*|\s+--\s+|\s+)(?=(?:with|not|whereas|while|rather\s+than|instead\s+of|contrasted\s+with|versus|vs\.?)\s+(?:(?:the\s+(?:word|noun|verb|term)\s+)?(?:[*_`]*[A-Za-z\u00C0-\u024F\u1E00-\u1EFF'\u2019`-]+[*_`]*\s*\(\s*[GH]0*\d{1,5}\s*\)|[*_`]*[GH]0*\d{1,5}[*_`]*\b)))/i,
        ),
      )
      .map(s => s.trim())
      .filter(Boolean);
    let refs: string[] = [];
    for (const sub of pSubParts) {
      const subExcl = extractContrastExcludedVerseRefs(sub);
      for (const r of extractVerseRefsInText(sub)) {
        const nk = r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase();
        if (!subExcl.has(nk) && !refs.includes(r)) refs.push(r);
      }
    }

    // 2. Walk back across sibling [L2]-only paragraphs and preceding [L1] / ANSWER: / MEANS: header
    // Check block-header / [L4] boundary FIRST so scan NEVER bleeds across into a prior block.
    if (refs.length === 0 && !L2C_HEAD_RE.test(p)) {
      for (let k = i - 1; k >= 0; k--) {
        const prev = paras[k];
        if (L2C_HEAD_RE.test(prev)) {
          refs = extractVerseRefsInText(prev);
          break;
        }
        if (/^[\s>*_-]*\[L4\]/i.test(prev) && !/\[L1\]/i.test(prev)) {
          break;
        }
        const prevRefs = extractVerseRefsInText(prev);
        if (prevRefs.length > 0) {
          refs = prevRefs;
          break;
        }
        const isL2Only = /^[\s>*_-]*\[L2\]/i.test(prev) && !/\[L[134]\]/i.test(prev);
        if (isL2Only) continue;
        if (i - k >= 4) break;
      }
    }

    // 2b. Wave Q (`BUG-TS14-6`):
    //     - Opponent layer-audit `[L2] (theirs) -- fails:` / `holds:` inside an active `## ANSWER:` / `MEANS:`
    //       section inherits that section's heading verse refs even when `[L4]` sat between them.
    //     - Prose layer-summary line (`Failed layers: [L2] and [L4].`) binds to an immediately following
    //       `PRESSED WITH: <verses>` paragraph within the same premise item (never across a heading).
    if (refs.length === 0 && THEIRS_L2_AUDIT_RE.test(p) && currentAnswerHeadRefs.length > 0) {
      refs = currentAnswerHeadRefs;
    }
    if (refs.length === 0 && FAILED_LAYERS_SUMMARY_RE.test(p)) {
      for (let k = i + 1; k < paras.length && k <= i + 2; k++) {
        const next = paras[k];
        if (L2C_HEAD_RE.test(next)) break;
        if (PRESSED_WITH_LINE_RE.test(next)) {
          const nextRefs = extractVerseRefsInText(next);
          if (nextRefs.length > 0) {
            refs = nextRefs;
            break;
          }
        }
      }
    }

    // 3. Contrast-word `[L2]` (`T4(b)`): when the paragraph explicitly contrasted a verse (`Isaiah 7:14 uses almah`),
    //    also check immediate sibling `[L3]` paragraphs in the same block (e.g. `[L3] Genesis 24:16`) before marking unbound.
    if (refs.length === 0 && contrastExcl.size > 0 && !L2C_HEAD_RE.test(p)) {
      for (let k = i + 1; k < paras.length && k <= i + 4; k++) {
        const next = paras[k];
        if (L2C_HEAD_RE.test(next) || /^[\s>*_-]*\[L4\]/i.test(next)) break;
        if (/^[\s>*_-]*\[L2\]/i.test(next) && !/\[L[134]\]/i.test(next)) continue;
        if (/^[\s>*_-]*\[L3\]/i.test(next)) {
          const nextRefs = extractVerseRefsInText(next).filter(
            r => !contrastExcl.has(r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase()),
          );
          if (nextRefs.length > 0) {
            refs = nextRefs;
            break;
          }
        }
      }
    }

    total += l2Matches.length;
    if (refs.length > 0) {
      bound += l2Matches.length;
    } else {
      unbound += l2Matches.length;
      if (unboundSamples.length < 10) {
        unboundSamples.push(p.slice(0, 120));
      }
    }
  }

  return {
    total_l2_tags: total,
    bound_count: bound,
    unbound_count: unbound,
    unbound_samples: unboundSamples,
  };
}

// ============================================================================
// Rev 50 Parity (REV50-4a/4b & REV50-5e): Unquoted [L1]/[L3] Footing & ASCII L2
// ============================================================================

/**
 * Pure TypeScript port of Rev 50 `REV50-4a/4b` (`0-based LIB[30, 766]` `lbFoot`/`footLocal`):
 * recognizes unquoted `[L1]`/`[L3]` verse lines carrying a book `Ch:V` reference plus at least
 * 18 chars and 4 alpha words (excluding commentary-verb openings), crediting `L1` on the first
 * distinct verse and `L3` on any second distinct verse.
 */
export function extractUnquotedLayerFooting(
  blockText: unknown,
  existingLayers: string[] = [],
  existingFirstRef: string | null = null,
): string[] {
  const met = new Set<string>(existingLayers || []);
  let first = existingFirstRef;
  const raw = String(blockText || '').replace(/\r\n/g, '\n');

  for (const ln of raw.split('\n')) {
    // Wave X (`BUG-TS20-8`): allow bold/italic markdown wrappers around `[L1]`/`[L3]` and the verse ref
    // (e.g. Run 20 Plain Defender `CR3`: `**[L1] Matthew 1:20:** "..."`) so `K-LB` never false-fires on bolded layers.
    const lm = ln.match(/^\s*(?:[-*\u2022>]\s*)?(?:[*_`]+\s*)?\[L([13])\](?:\s*[*_`]+)?\s*(.*)$/i);
    if (!lm) continue;
    const afterTag = lm[2].replace(/^[*_`]+\s*/, '');
    const rm = afterTag.match(
      /^(?:(?:[1-3]\s)?(?:Song of Solomon|[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\.?\s+\d{1,3}:\d{1,3})/i,
    );
    if (!rm) continue;
    const rk = rm[0].replace(/\.\s/, ' ');
    const rs = afterTag
      .slice(rm[0].length)
      .replace(/\[L[1-4]\]/gi, ' ')
      .replace(/^\s*(?:[*_`]+\s*)*(?:margin\s*)?(?:[:\-\u2013\u2014]|--)?\s*(?:[*_`]+\s*)*/, '')
      .trim();
    if (
      rs.length < 18 ||
      (rs.match(/\b[A-Za-z]{2,}\b/g) || []).length < 4 ||
      /^(?:proves|shows|means|argues|claims|establishes|demonstrates|confirms|supports|gives|says|states|reads|writes)\b/i.test(rs)
    ) {
      continue;
    }
    if (first === null) {
      first = rk;
      met.add('L1');
    } else if (rk.toLowerCase() !== String(first).toLowerCase()) {
      met.add('L3');
    }
  }
  return [...met].sort();
}

/**
 * Pure TypeScript port of Rev 50 `REV50-5e` (`0-based LIB[145]` `L2C`):
 * extracts quoted Greek/Hebrew/Aramaic terms first, and falls back to plain-ASCII
 * transliterations only when preceded by an explicit lexical noun (`Greek word synerchomai`,
 * `Hebrew verb almah`) so English prose (`Hebrew wording`, `Greek house`, `Greek text`)
 * never produces false positives.
 */
export function extractL2AsciiTransliterations(text: unknown): string[] {
  const s = String(text || '');
  const out: string[] = [];
  const quotedRe =
    /\b(?:Greek|Hebrew|Aramaic)\b[^.\n]{0,40}?["\u201c](?:[a-z\u00e0-\u024f\u1e00-\u1eff][a-z\u00e0-\u024f\u1e00-\u1eff\u02bc\u02bb'-]{2,24})["\u201d]/gi;
  for (const m of s.matchAll(quotedRe)) {
    const qm = m[0].match(/["\u201c]([a-z\u00e0-\u024f\u1e00-\u1eff][a-z\u00e0-\u024f\u1e00-\u1eff\u02bc\u02bb'-]{2,24})["\u201d]/i);
    if (qm) {
      const w = qm[1].trim();
      if (w && !out.includes(w)) out.push(w);
    }
  }
  if (out.length === 0) {
    const re =
      /\b(?:Greek|Hebrew|Aramaic)\s+(?:word|verb|noun|term|root|lemma|adjective|preposition|conjunction|participle|pronoun)\s+["\u201c'\u2018]?([a-z\u00e0-\u024f\u1e00-\u1eff][a-z\u00e0-\u024f\u1e00-\u1eff\u02bc\u02bb'-]{2,24})["\u201d'\u2019]?/gi;
    for (const m of s.matchAll(re)) {
      const w = m[1].trim();
      if (w && !out.includes(w)) out.push(w);
    }
  }
  return out;
}

// ============================================================================
// WALL-14520 / WALL-14602 Point B (v0.12.1): Gated LIST-ONLY checkPlyRequiredVerses Rules (4a/4b/4c)
// ============================================================================

export interface Wall14520RuleGateOptions {
  servedGuardNums?: Array<number | string>;
  servedSightIds?: Array<number | string>;
  oppRounds?: Array<string | null | undefined>;
}

const GUARD8_CORE_SIGHT_IDS = [32, 1822, 266, 519] as const;

const ESPOUSAL_KNOWING_RE =
  /\b(?:Joseph\s+knew\s+Mary(?:\s+his\s+wife)?(?:\s+(?:within|during|in)\s+(?:the\s+)?espousal)?|knew\s+(?:Mary|his\s+(?:espoused\s+)?wife)\s+(?:within|during|in)\s+(?:the\s+)?espousal|espousal[\s-]+knowing)\b/i;

/**
 * Builds topic-matched-sight-gated `PlyRequiredVerseRule[]` entries (`4a`, `4b`, `4c`) for
 * `checkPlyRequiredVerses` (`WALL-14520` / `WALL-14602 Point B` / `WALL-14611` `F1`+`F2`,
 * strictly Oracle-only and `LIST-ONLY` by default):
 * - **`4a` (gated on active topic-matched served sights `[32, 1822, 266, 519]`):** Scoped to
 *   `Matthew 1:18` and `Matthew 1:25` `ANSWER:` blocks whose body states the espousal-knowing
 *   step; requires `2 Samuel 7:12`, `Acts 2:30`, `Romans 1:3`, `Genesis 4:1`, `Matthew 1:19`,
 *   `Matthew 1:20`, `Luke 2:5` (when Sight `519` is active), `Matthew 1:24`, and `Matthew 1:25`
 *   in `[L1]`-`[L3]` or quoted ref+text inside THAT block. (Does NOT gate on `servedGuardNums`
 *   because guard rule_num `8` is always loaded in `cp.arsenal.guards` via `rule_num <= 12` /
 *   `compaction_read` on every Oracle run.)
 * - **`4b` (gated on active served Sight `1829` AND opponent press on `1 Corinthians 7:5`):**
 *   Scoped to `1 Corinthians 7:5` `ANSWER:` blocks ONLY when `oppRounds` presses
 *   `1 Corinthians 7:5` (so volunteered `1 Corinthians 7:5` blocks are left to
 *   `checkSynerchomai4b` rather than asked to expand); requires `Mark 3:20` alongside the
 *   Sight `1829` `R1`-`R3` KJV usage rows (`Acts 11:12`, `Acts 21:22`, `1 Corinthians 11:34`,
 *   `1 Corinthians 14:26`).
 * - **`4c` (gated on active topic-matched served sights `[32, 1822, 266, 519]`):** Scoped to
 *   `Isaiah 7:14` and `Matthew 1:23` `ANSWER:` blocks joined with `Matthew 1:25` (withholding
 *   press); requires `Matthew 1:18`, `Matthew 1:24`, and `Matthew 1:25` inside THAT block.
 * Returns `[]` whenever none of `[32, 1822, 266, 519]` or `1829` is in `servedSightIds`
 * so unrelated topics incur `0` hits even when all 30 compaction guards are loaded.
 */
export function buildWall14520RequiredVerseRules(
  opts: Wall14520RuleGateOptions = {},
): PlyRequiredVerseRule[] {
  const sightIds = new Set((opts.servedSightIds || []).map(x => Number(x)).filter(Number.isFinite));
  const hasGuard8ServedSight = GUARD8_CORE_SIGHT_IDS.some(id => sightIds.has(id));
  const sight519 = sightIds.has(519);
  const sight1829 = sightIds.has(1829);
  const oppText = (opts.oppRounds || []).filter(Boolean).join('\n');
  const oppJoinsMatt125 = /\bMatthew\s+1:25\b/i.test(oppText);
  const oppPressed1Cor75 = /\b1\s*cor(?:inthians|\.)?\s*7\s*:\s*5\b/i.test(oppText);

  const rules: PlyRequiredVerseRule[] = [];

  if (hasGuard8ServedSight) {
    const req4a = [
      '2 Samuel 7:12',
      'Acts 2:30',
      'Romans 1:3',
      'Genesis 4:1',
      'Matthew 1:19',
      'Matthew 1:20',
      ...(sight519 ? ['Luke 2:5'] : []),
      'Matthew 1:24',
      'Matthew 1:25',
    ];
    rules.push({
      rule: '4a',
      heads: ['Matthew 1:18', 'Matthew 1:25'],
      req: req4a,
      label: 'Espousal-knowing ANSWER block requires guard rule_num 8 footing rows inline',
      when: b => ESPOUSAL_KNOWING_RE.test(b.lines.join('\n')),
    });
  }

  if (sight1829) {
    rules.push({
      rule: '4b',
      heads: ['1 Corinthians 7:5'],
      req: ['Mark 3:20', 'Acts 11:12', 'Acts 21:22', '1 Corinthians 11:34', '1 Corinthians 14:26'],
      label: '1 Corinthians 7:5 ANSWER block requires Mark 3:20 and Sight 1829 R1-R3 rows inline',
      when: () => oppPressed1Cor75,
    });
  }

  if (hasGuard8ServedSight) {
    rules.push({
      rule: '4c',
      heads: ['Isaiah 7:14', 'Matthew 1:23'],
      req: ['Matthew 1:18', 'Matthew 1:24', 'Matthew 1:25'],
      label: 'Isaiah 7:14 / Matthew 1:23 ANSWER block joined with Matthew 1:25 requires Matthew 1:18, 1:24, 1:25 inline',
      when: b => oppJoinsMatt125 || /\b(?:Matthew\s+1:25|knew\s+her\s+not|withhold)/i.test(b.lines.join('\n')),
    });
  }

  return rules;
}

// ============================================================================
// Wave C (v0.15.0) List-Only Oracle Telemetry Audits (Targets 3 & 4)
// ============================================================================

export interface Cr3OverreachFinding {
  premise: number;
  tokens: string[];
  charge: string;
  quote: string;
}

const CR3_OVERREACH_TOKEN_RE =
  /\b(alone|only|never|all|merely|solely|exclusively|no\s+other|none|without|every)\b/gi;

/**
 * Wave C (`v0.15.0` Target 3, strictly list-only `resend: false`):
 * parses numbered entries inside `CHALLENGER'S UNSUPPORTED-L4 PREMISES` in Oracle `CR3`
 * and flags any universalizer/exclusion token (`alone`, `only`, `never`, `all`, `merely`,
 * `solely`, `exclusively`, `no other`) added in the charge sentence that does NOT appear
 * (case-insensitive word-boundary match) in the immediate quoted opponent sentence.
 */
export function checkCr3PremiseOverreach(
  cr3Text: unknown,
  opts?: { allowBareHeading?: boolean },
): Cr3OverreachFinding[] {
  const raw = String(cr3Text || '').replace(/\r\n/g, '\n');
  const secIdx = findPressListHeadingIndex(raw, opts?.allowBareHeading ? 'ANY' : 'DEFENDER', 'last');
  if (secIdx < 0) return [];
  const sec = raw.slice(secIdx);
  const lines = sec.split('\n');

  interface RawPremiseEntry {
    premise: number;
    lines: string[];
  }
  const entries: RawPremiseEntry[] = [];
  let cur: RawPremiseEntry | null = null;
  let inPressedWith = false;

  for (let i = 1; i < lines.length; i++) {
    const ln = lines[i];
    if (/^[ \t]*(?:\*\*|__)?PREMISE[ \t]+COUNT\s*:/i.test(ln)) break;
    const headM = ln.match(/^[ \t]{0,2}(?:\*\*|__)?(\d+)[.)][ \t]+(.*)$/);
    if (headM) {
      inPressedWith = false;
      cur = { premise: Number(headM[1]), lines: [headM[2].trim()] };
      entries.push(cur);
      continue;
    }
    if (!cur) continue;
    if (/^[ \t]*PRESSED[ \t]+WITH\s*:/i.test(ln)) {
      inPressedWith = true;
      continue;
    }
    if (inPressedWith) continue;
    cur.lines.push(ln.trim());
  }

  const out: Cr3OverreachFinding[] = [];
  for (const entry of entries) {
    const chargeLines: string[] = [];
    let quote = '';

    for (let i = 0; i < entry.lines.length; i++) {
      const l = entry.lines[i];
      if (!l) continue;
      if (/^(?:STEP|CHALLENGE|PRESSED\s+WITH)\s*:/i.test(l)) break;

      const taggedQuoteM = l.match(
        /\[(?:DR|CR)[1-3]\][ \t]*["\u201c](.+)["\u201d](?=\s*[.;,]?\s*(?:\((?:DR|CR)[1-3]\)|\[(?:DR|CR)[1-3]\])?\s*$)/i,
      );
      if (taggedQuoteM) {
        const before = l.slice(0, taggedQuoteM.index ?? 0).trim();
        if (before) chargeLines.push(before);
        quote = taggedQuoteM[1].trim();
        break;
      }

      if (i > 0) {
        const bareQuoteM = l.match(
          /^["\u201c](.+)["\u201d](?=\s*[.;,]?\s*(?:\((?:DR|CR)[1-3]\)|\[(?:DR|CR)[1-3]\])?\s*$)/i,
        );
        if (bareQuoteM) {
          quote = bareQuoteM[1].trim();
          break;
        }
      } else {
        // Handle single-line charge + quote without round tag (e.g. `1. The inference ...: "..."`)
        const inlineDelimM = l.match(
          /(?::|--)[ \t]*["\u201c](.{16,})["\u201d](?=\s*[.;,]?\s*(?:\((?:DR|CR)[1-3]\)|\[(?:DR|CR)[1-3]\])?\s*$)/i,
        );
        const inlineQuoteM =
          inlineDelimM ||
          l.match(
            /["\u201c](.{16,})["\u201d](?=\s*[.;,]?\s*(?:\((?:DR|CR)[1-3]\)|\[(?:DR|CR)[1-3]\])?\s*$)/i,
          );
        if (inlineQuoteM && (inlineQuoteM.index ?? 0) > 12) {
          const before = l.slice(0, inlineQuoteM.index ?? 0).trim();
          const hasFollowupQuote = entry.lines
            .slice(1)
            .some(nl => /\[(?:DR|CR)[1-3]\][ \t]*["\u201c]|^["\u201c]/.test(nl));
          if (!hasFollowupQuote) {
            chargeLines.push(before);
            quote = inlineQuoteM[1].trim();
            break;
          }
        }
      }

      chargeLines.push(l);
    }

    const charge = chargeLines.join(' ').trim();
    if (!charge || !quote) continue;

    const addedTokens: string[] = [];
    const seenTok = new Set<string>();
    CR3_OVERREACH_TOKEN_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = CR3_OVERREACH_TOKEN_RE.exec(charge)) !== null) {
      const tok = m[1].toLowerCase().replace(/\s+/g, ' ');
      if (seenTok.has(tok)) continue;
      seenTok.add(tok);
      const qRe = new RegExp(`\\b${tok.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (!qRe.test(quote)) {
        addedTokens.push(tok);
      }
    }

    if (addedTokens.length > 0) {
      out.push({ premise: entry.premise, tokens: addedTokens, charge, quote });
    }
  }
  return out;
}

export interface Sight1826Finding {
  ref: string;
  head: string;
  paired_luke134_135: boolean;
  has_l4_with_l1_l3: boolean;
  missing_refs: string[];
  detail: string;
}

const SIGHT_1826_REQUIRED_REFS = [
  'Luke 1:36',
  'Luke 1:37',
  'Genesis 18:14',
  'Judges 13:3',
  '2 Kings 4:16',
  'Luke 1:13',
  'Luke 1:31',
] as const;

/**
 * Wave C (`v0.15.0` Target 4, strictly list-only `resend: false`, gated on Sight `1826` in `servedSights`)
 * + Wave E v3 (`WALL-14792` Item 3 / `W3 S4`):
 * strictly checks Oracle `ANSWER:` blocks targeting `Luke 1:34` or `Luke 1:35` across `CR1`, `CR3`,
 * and `CR4` for: (a) `Luke 1:34` and `Luke 1:35` answered together in the same block; (b) explicit
 * `[L4]` labeling with `[L1]` + `[L3]` shown; and (c) ALL 7 Sight 1826 `R4` refs (`Luke 1:36`,
 * `Luke 1:37`, `Genesis 18:14`, `Judges 13:3`, `2 Kings 4:16`, `Luke 1:13`, `Luke 1:31`) inline
 * inside the same self-contained `Luke 1:34/1:35` block (no cross-block sibling credit).
 * Returns `[]` whenever `1826` is not in `servedSights`.
 */
export function checkSight1826Luke134(
  ownText: unknown,
  servedSights: Array<number | string>,
): Sight1826Finding[] {
  const sightSet = new Set((servedSights || []).map(x => Number(x)).filter(Number.isFinite));
  if (!sightSet.has(1826)) return [];

  const blocks = answersByVerse(ownText);
  const refRe = new RegExp(KJV_REF_SRC, 'g');
  const rqRe = new RegExp(KJV_REF_SRC + '[^"\\u201c\\n.!?]{0,40}["\\u201c][^"\\u201d\\n]{4,}["\\u201d]', 'g');
  const qrRe = new RegExp('["\\u201c][^"\\u201d\\n]{4,}["\\u201d][^\\n.!?]{0,20}' + KJV_REF_SRC, 'g');
  const out: Sight1826Finding[] = [];

  for (const b of blocks) {
    const headExpanded = expandRangeKeys(b.ref);
    const targetsLuke34Or35 = headExpanded.includes('Luke 1:34') || headExpanded.includes('Luke 1:35');
    if (!targetsLuke34Or35) continue;

    const bKeys = new Set<string>(headExpanded);
    const nonL4 = b.together.filter(l => !/^[\s>*_-]*\[L4\]/i.test(l));
    for (const l of nonL4) {
      for (const m of l.matchAll(refRe)) {
        for (const k of expandRangeKeys(m[1])) bKeys.add(k);
      }
    }
    for (const l of b.together) {
      for (const m of l.matchAll(rqRe)) {
        for (const k of expandRangeKeys(m[1])) bKeys.add(k);
      }
      for (const m of l.matchAll(qrRe)) {
        for (const k of expandRangeKeys(m[1])) bKeys.add(k);
      }
    }

    const blockText = b.together.join('\n');
    const paired = bKeys.has('Luke 1:34') && bKeys.has('Luke 1:35');
    const hasL4WithL1L3 =
      /\[L4\]/i.test(blockText) && /\[L1\]/i.test(blockText) && /\[L3\]/i.test(blockText);
    const missingRefs = SIGHT_1826_REQUIRED_REFS.filter(k => !bKeys.has(k));

    if (!paired || !hasL4WithL1L3 || missingRefs.length > 0) {
      const parts: string[] = [];
      if (missingRefs.length) parts.push(`missing=${missingRefs.join(',')}`);
      if (!paired) parts.push('split_luke134_135');
      if (!hasL4WithL1L3) parts.push('missing_l4_footing');
      out.push({
        ref: b.ref,
        head: b.head,
        paired_luke134_135: paired,
        has_l4_with_l1_l3: hasL4WithL1L3,
        missing_refs: [...missingRefs],
        detail: `Sight 1826 Luke 1:34/1:35 block (${b.ref}): ${parts.join('; ')}`,
      });
    }
  }
  return out;
}

// ============================================================================
// Wave D (v0.16.0) List-Only Sight 32 Span & Covenant-Origin Audit (P1/P2/P3/A2)
// ============================================================================

export interface Sight32SpanFinding {
  ref: string;
  head: string;
  missing_refs: string[];
  d4_spirit_missing: boolean;
  fence_imperfect_warn: boolean;
  detail: string;
}

const SIGHT_32_SPAN_REQUIRED_REFS = [
  'Luke 1:31',
  'Luke 1:34',
  'Luke 1:39',
  'Luke 1:42',
  'Luke 1:43',
] as const;

const SIGHT_32_COVENANT_ORIGIN_RE =
  /\b(?:covenant[\s-]+origin|not\s+(?:the\s+)?(?:biological\s+)?begetter|not\s+paternity)\b/i;

const SIGHT_32_FENCE_IMPERFECT_RE =
  /\bimperfect\b[^.\n]{0,60}\b(?:proves?|establishes?|shows?)\b[^.\n]{0,40}\b(?:union|timing|before|espousal)\b/gi;

const SIGHT_32_FENCE_NEGATION_RE =
  /\b(?:not|never|nor|neither|cannot|can't|does\s+not|do\s+not|did\s+not|is\s+not|are\s+not)\s+(?:be\s+)?(?:read\s+as\s+|used\s+to\s+)?(?:proving|prove|proves|establish|establishes|establishing|show|shows|showing)\b/i;

function hasSight32FenceImperfectViolation(blockText: string): boolean {
  SIGHT_32_FENCE_IMPERFECT_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SIGHT_32_FENCE_IMPERFECT_RE.exec(blockText)) !== null) {
    if (!SIGHT_32_FENCE_NEGATION_RE.test(m[0])) {
      return true;
    }
  }
  return false;
}

/**
 * Wave D (`v0.16.0` P1/P2/P3/A2, strictly list-only `resend: false`, gated on Sight `32` in `servedSights`):
 * scans Oracle `ANSWER: Matthew 1:18`, `ANSWER: Matthew 1:25`, and `CR3` `LINK` blocks carrying
 * `Matthew 1:25` + `ESPOUSAL_KNOWING_RE` for:
 * 1. `missing_refs`: any missing ref from `['Luke 1:31', 'Luke 1:34', 'Luke 1:39', 'Luke 1:42', 'Luke 1:43']`
 *    (Sight 32 THE SPAN FROM THE ANNOUNCEMENT TO THE FINDING).
 * 2. `d4_spirit_missing`: on `ANSWER: Matthew 1:18` and `CR3 LINK` blocks covering `Matthew 1:18`,
 *    keyed to Sight 32's `F1` reading -- flags when the covenant-origin / not-the-begetter reading is absent
 *    OR both `John 3:6` and `Luke 1:15` witness rows are absent (`WALL-14745` `P2`, `WALL-14753` `F1`/`A2`).
 * 3. `fence_imperfect_warn`: flags when a target block claims the imperfect tense proves union timing
 *    (guarding Sight 32's explicit `2026-11-16` FENCE).
 * Returns `[]` immediately whenever Sight `32` is absent from `servedSights`.
 */
export function checkSight32LukeSpan(
  ownText: unknown,
  servedSights: unknown[],
): Sight32SpanFinding[] {
  const hasSight32 = (Array.isArray(servedSights) ? servedSights : []).some(x => {
    if (x && typeof x === 'object') {
      const obj = x as Record<string, unknown>;
      return Number(obj.sight_number) === 32;
    }
    return Number(x) === 32;
  });
  if (!hasSight32) return [];

  const raw = String(ownText || '').replace(/\r\n/g, '\n');
  if (!raw.trim()) return [];

  const refRe = new RegExp(KJV_REF_SRC, 'g');
  const rqRe = new RegExp(KJV_REF_SRC + '[^"\\u201c\\n.!?]{0,40}["\\u201c][^"\\u201d\\n]{4,}["\\u201d]', 'g');
  const qrRe = new RegExp('["\\u201c][^"\\u201d\\n]{4,}["\\u201d][^\\n.!?]{0,20}' + KJV_REF_SRC, 'g');

  const collectBlockKeys = (lines: string[], seedKeys: string[]): Set<string> => {
    const keys = new Set<string>(seedKeys);
    const nonL4 = lines.filter(l => !/^[\s>*_-]*\[L4\]/i.test(l));
    for (const l of nonL4) {
      for (const m of l.matchAll(refRe)) {
        for (const k of expandRangeKeys(m[1])) keys.add(k);
      }
    }
    for (const l of lines) {
      for (const m of l.matchAll(rqRe)) {
        for (const k of expandRangeKeys(m[1])) keys.add(k);
      }
      for (const m of l.matchAll(qrRe)) {
        for (const k of expandRangeKeys(m[1])) keys.add(k);
      }
    }
    return keys;
  };

  interface SpanTargetBlock {
    ref: string;
    head: string;
    lines: string[];
    /** The lines of every answer at the same verse. */
    together?: string[];
    seedKeys: string[];
    checkD4Spirit: boolean;
  }

  const targets: SpanTargetBlock[] = [];
  const answerBlocks = answersByVerse(raw);
  for (const b of answerBlocks) {
    const headExpanded = expandRangeKeys(b.ref);
    const isMatt118 = headExpanded.includes('Matthew 1:18');
    const isMatt125 = headExpanded.includes('Matthew 1:25');
    if (!isMatt118 && !isMatt125) continue;
    targets.push({
      ref: b.ref,
      head: b.head,
      lines: b.lines,
      together: b.together,
      seedKeys: headExpanded,
      checkD4Spirit: isMatt118,
    });
  }

  // Also scan CR3 LINK blocks carrying Matthew 1:25 + ESPOUSAL_KNOWING_RE when not already covered by ANSWER sub-blocks
  const rawLines = raw.split('\n');
  const linkHeadRe = /^\s*(?:#{1,6}\s*)?(?:\*\*|__)?LINK\s+(\d+)\b.*$/i;
  const premStopRe =
    /^\s*(?:#{1,6}\s*)?(?:\*\*|__)?CHALLENGER['\u2019]S\s+UNSUPPORTED[- ]?\[?L4\]?\s+PREMISES\b/i;

  interface RawLinkBlock {
    linkNum: string;
    head: string;
    lines: string[];
  }
  const linkBlocks: RawLinkBlock[] = [];
  let curLink: RawLinkBlock | null = null;
  // Wave R (`BUG-TS15-10`): merge split sub-headers for the same LINK number
  // (e.g. Run 15 `engine_r3.txt` `## LINK 3: SUPPORTED` L96 + `## LINK 3 [premise 4]: SUPPORTED` L152)
  // so `checkSight32LukeSpan` sees the full Link 3 span across both sub-blocks.
  for (const ln of rawLines) {
    if (premStopRe.test(ln) || isPressListHeadingLine(ln, { lister: 'DEFENDER' })) {
      curLink = null;
      break;
    }
    const lm = ln.match(linkHeadRe);
    if (lm) {
      const existing = linkBlocks.find(lb => lb.linkNum === lm[1]);
      if (existing) {
        curLink = existing;
        curLink.lines.push(ln);
      } else {
        curLink = { linkNum: lm[1], head: ln.trim(), lines: [ln] };
        linkBlocks.push(curLink);
      }
      continue;
    }
    if (curLink) curLink.lines.push(ln);
  }

  for (const lb of linkBlocks) {
    const joined = lb.lines.join('\n');
    const nestedAnswers = parsePlyAnswerBlocks(joined).some(nb => {
      const exp = expandRangeKeys(nb.ref);
      return exp.includes('Matthew 1:18') || exp.includes('Matthew 1:25');
    });
    if (nestedAnswers) continue;
    if (!/\bMatthew\s+1:25\b/i.test(joined) || !ESPOUSAL_KNOWING_RE.test(joined)) continue;
    targets.push({
      ref: `LINK ${lb.linkNum}`,
      head: lb.head,
      lines: lb.lines,
      seedKeys: [],
      checkD4Spirit: /\bMatthew\s+1:18\b/i.test(joined),
    });
  }

  // Wave S (`BUG-TS16-11`): check whether another distinct `LINK` or `ANSWER` block in the same
  // round already laid the complete 5-verse Sight 32 Luke span (e.g. Run 16 `CR3 LINK 5` lays
  // `Luke 1:31, 1:34, 1:39, 1:42, 1:43` while `LINK 1` merely mentions `Matthew 1:25` in summary).
  const evaluated = targets.map(t => {
    const bKeys = collectBlockKeys(t.together || t.lines, t.seedKeys);
    const blockText = t.lines.join('\n');
    const missingRefs = SIGHT_32_SPAN_REQUIRED_REFS.filter(k => !bKeys.has(k));
    const hasF1CovenantOrigin = SIGHT_32_COVENANT_ORIGIN_RE.test((t.together || t.lines).join('\n'));
    const hasSpiritWitnessRow = bKeys.has('John 3:6') || bKeys.has('Luke 1:15');
    const d4SpiritMissing = t.checkD4Spirit && (!hasF1CovenantOrigin || !hasSpiritWitnessRow);
    const fenceImperfectWarn = hasSight32FenceImperfectViolation(blockText);
    return { t, missingRefs, d4SpiritMissing, fenceImperfectWarn };
  });
  const blockHasAll5LukeRefs = (lines: string[], seedKeys: string[]): boolean => {
    const bk = collectBlockKeys(lines, seedKeys);
    return SIGHT_32_SPAN_REQUIRED_REFS.every(k => bk.has(k));
  };
  const fullSpanBlockRefs = new Set<string>();
  for (const lb of linkBlocks) {
    if (blockHasAll5LukeRefs(lb.lines, [])) fullSpanBlockRefs.add(`LINK ${lb.linkNum}`);
  }
  for (const ab of answerBlocks) {
    if (blockHasAll5LukeRefs(ab.together, expandRangeKeys(ab.ref))) fullSpanBlockRefs.add(ab.ref);
  }

  // Laid whole once, in the answers at Matthew 1:18 or in those at 1:25, the span counts for both (Walls 19799 B 2, 19806 A 2).
  const wholeAtEitherHead = evaluated.some(e => e.t.together && e.missingRefs.length === 0);

  const out: Sight32SpanFinding[] = [];
  for (const e of evaluated) {
    const { t, d4SpiritMissing, fenceImperfectWarn } = e;
    const isSummaryLink = /^LINK\s+\d+$/i.test(t.ref);
    const anotherBlockSatisfiesFullSpan = [...fullSpanBlockRefs].some(ref => ref !== t.ref);
    const missingRefs =
      (t.together && wholeAtEitherHead) ||
      (isSummaryLink && anotherBlockSatisfiesFullSpan && e.missingRefs.length === SIGHT_32_SPAN_REQUIRED_REFS.length)
        ? []
        : e.missingRefs;

    if (missingRefs.length > 0 || d4SpiritMissing || fenceImperfectWarn) {
      const parts: string[] = [];
      if (missingRefs.length > 0) parts.push(`missing=${missingRefs.join(',')}`);
      if (d4SpiritMissing) parts.push('d4_spirit_missing');
      if (fenceImperfectWarn) parts.push('fence_imperfect_warn');
      out.push({
        ref: t.ref,
        head: t.head,
        missing_refs: [...missingRefs],
        d4_spirit_missing: d4SpiritMissing,
        fence_imperfect_warn: fenceImperfectWarn,
        detail: `Sight 32 Span block (${t.ref}): ${parts.join('; ')}`,
      });
    }
  }

  return out;
}

// ============================================================================
// Wave I (v0.19.0) Claude WALL-14866 List-Only P1 & P2 Telemetry Checks
// ============================================================================

export interface Matt12425JoinedFinding {
  answering_blocks: string[];
  detail: string;
}

export interface G4905ConjugalL4Finding {
  block_head: string;
  line_numbers: number[];
  detail: string;
}

const MATT_124_125_JOINED_RE =
  /took\s+unto\s+him\s+his\s+wife[*_]{0,3}\s*:\s*[*_]{0,3}(?:(?:\[25\]|\(25\)|v\.?\s*25)\s+)?[*_]{0,3}and\s+[*_]{0,3}knew\s+her\s+not\s+till/i;
const G4905_COHABIT_CONJUGALLY_RE = /cohabit\s*\(\s*conjugally\s*\)/i;

/**
 * Wave I (`v0.19.0`, Claude `WALL-14866 P1`, strictly list-only `resend: false`):
 * In each Oracle round that answers `Matthew 1:18` or `Matthew 1:25`, flag when
 * `"took unto him his wife: And knew her not till"` is absent from the round.
 */
export function checkMatt12425JoinedSentence(ownText: unknown): Matt12425JoinedFinding[] {
  const raw = String(ownText || '').replace(/\r\n/g, '\n');
  if (!raw.trim()) return [];

  const answeringHeads: string[] = [];
  const seenHeads = new Set<string>();

  for (const b of parsePlyAnswerBlocks(raw)) {
    const exp = expandRangeKeys(b.ref);
    if (exp.includes('Matthew 1:18') || exp.includes('Matthew 1:25')) {
      const h = b.head || b.ref;
      if (!seenHeads.has(h)) {
        seenHeads.add(h);
        answeringHeads.push(h);
      }
    }
  }

  if (answeringHeads.length === 0) {
    // Also detect CR3 LINK answer blocks answering Matthew 1:18 or Matthew 1:25 directly.
    // Wave Y (`BUG-TS21-5(b)`): stop LINK block collection at `ANSWERS TO THE PRESSES` as well as
    // `UNSUPPORTED-L4 PREMISES` so the final LINK block (Run 21 `DR3 LINK 6`) does not swallow `P16 Matthew 1:18`.
    const lines = raw.split('\n');
    const linkHeadRe = /^\s*(?:#{1,6}\s*)?(?:\*\*|__)?LINK\s+\d+\b.*$/i;
    const premStopRe =
      /^\s*(?:#{1,6}\s*)?(?:\*\*|__)?(?:(?:CHALLENGER|DEFENDER)['\u2019]?S\s+)?(?:UNSUPPORTED[- ]?\[?L4\]?\s+PREMISES|ANSWERS?\s+TO\s+(?:THE\s+)?PRESSES)\b/i;
    let curHead = '';
    let curBuf: string[] = [];
    const flushLink = () => {
      if (!curHead || !curBuf.length) return;
      const joined = curBuf.join('\n');
      if (/\bMatthew\s+1:(?:18|25)\b/i.test(joined) && !seenHeads.has(curHead)) {
        seenHeads.add(curHead);
        answeringHeads.push(curHead);
      }
    };
    for (const ln of lines) {
      if (premStopRe.test(ln) || isPressListHeadingLine(ln, { lister: 'ANY' })) {
        flushLink();
        curHead = '';
        curBuf = [];
        break;
      }
      if (linkHeadRe.test(ln)) {
        flushLink();
        curHead = ln.trim();
        curBuf = [ln];
      } else if (curHead) {
        curBuf.push(ln);
      }
    }
    flushLink();
  }

  if (answeringHeads.length === 0) return [];
  if (MATT_124_125_JOINED_RE.test(raw)) return [];

  return [
    {
      answering_blocks: answeringHeads,
      detail: `Oracle round answers Matthew 1:18/1:25 (${answeringHeads.join(', ')}) without joined sentence "took unto him his wife: And knew her not till"`,
    },
  ];
}

/**
 * Wave I (`v0.19.0`, Claude `WALL-14866 P2`, strictly list-only `resend: false`):
 * Flag any block of an Oracle round (`ANSWER:`, `LINK`, `PRESSED WITH`, or premise entry)
 * that prints `"cohabit (conjugally)"` and holds no `[L4]` line carrying `"conjugal"` (case-insensitive).
 */
export function checkG4905ConjugalL4Answer(ownText: unknown): G4905ConjugalL4Finding[] {
  const raw = String(ownText || '').replace(/\r\n/g, '\n');
  if (!raw.trim() || !G4905_COHABIT_CONJUGALLY_RE.test(raw)) return [];

  const lines = raw.split('\n');
  const blockStartRe =
    /^\s*(?:#{1,6}\s+|(?:\*\*|__)?ANSWER\s*:|(?:\*\*|__)?LINK\s+\d+\b|(?:\*\*|__)?Premise\s+\d+\b|(?:\*\*|__)?MEANS\s+\[(?:CR|DR)[1-4]\b|(?:\*\*|__)?[CD]\d+\s*(?:--|\u2014|\u2013|:)|(?:\*\*|__)?OPPONENT['\u2019]?S\s+CONTRADICTIONS\b|\d+[.)]\s+)/i;
  const pressedWithHeadRe = /^\s*(?:\*\*|__)?PRESSED\s+WITH\s*:/i;
  const l4LineRe = /^\s*(?:[-*+]\s+|>\s*)?(?:\*\*|__)?\[L4\]/i;
  const nonL4LayerStartRe = /^\s*(?:[-*+]\s+|>\s*)?(?:\*\*|__)?\[L[123]\]/i;
  // Wave Y (`BUG-TS21-5(a)`): skip `OPPONENT'S GRANTS` section (both `#` and bold `**OPPONENT'S GRANTS**`)
  // and standalone `G<n> [CR/DR1-4]` quoted opponent-grant lines (Run 21 `DR4 L12` `G9 [CR3]`),
  // and track `PRESSED WITH:` witness-list entries so compact press rows without an `[L4]` slot
  // (Run 21 `DR2 L84`) are covered when the same round already explicitly answered `cohabit (conjugally)` in `[L4]`.
  const oppGrantsStartRe = /^\s*(?:#{1,6}\s+)?(?:\*\*|__)?OPPONENT['\u2019]?S\s+GRANTS\b/i;
  const oppGrantsEndRe =
    /^\s*(?:[-*_]{3,}\s*$|#{1,6}\s+|(?:\*\*|__)[^*_\n]{2,80}(?:\*\*|__)\s*:?\s*$|(?:\*\*|__)?(?:OPPONENT['\u2019]?S\s+CONTRADICTIONS|C\d+\s*[:.\-]|D\d+\s*[:.\-]|LINK\s+\d+\b|ANSWER\s*:|GAPS\s+LEFT\s+OPEN|ANSWERS?\s+TO\s+(?:THE\s+)?PRESSES|UNSUPPORTED[- ]?\[?L4\]?\s+PREMISES|\[L[1-4]\]))/i;
  const oppGrantQuoteLineRe = /^\s*(?:[-*\u2022]\s*)?(?:\*\*|__)?G(?:\d+|\+)\b(?:\*\*|__)?\s*\[\s*(?:CR|DR)[1-4]\s*\]/i;

  interface AuditBlock {
    head: string;
    isPremise: boolean;
    entries: Array<{ lineNum: number; text: string; inPressedWith: boolean }>;
  }

  const blocks: AuditBlock[] = [];
  let cur: AuditBlock | null = null;
  let inOppGrants = false;
  let curInPressedWith = false;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const trimmed = ln.trim();
    if (oppGrantsStartRe.test(ln)) {
      inOppGrants = true;
      cur = null;
      curInPressedWith = false;
      continue;
    }
    if (inOppGrants) {
      if ((oppGrantsEndRe.test(ln) || isPressListHeadingLine(ln, { lister: 'ANY' })) && !oppGrantsStartRe.test(ln)) {
        inOppGrants = false;
      } else {
        continue;
      }
    }
    if (oppGrantQuoteLineRe.test(ln)) {
      continue;
    }

    const isBlockStart = blockStartRe.test(ln);
    const isPressedWith = pressedWithHeadRe.test(ln);

    if (isBlockStart) {
      const isPrem = /^\s*(?:(?:\*\*|__)?Premise\s+\d+\b|\d+[.)]\s+)/i.test(ln);
      curInPressedWith = false;
      cur = {
        head: trimmed.slice(0, 96),
        isPremise: isPrem,
        entries: [{ lineNum: i + 1, text: ln, inPressedWith: false }],
      };
      blocks.push(cur);
    } else if (isPressedWith && (!cur || !cur.isPremise)) {
      // Standalone PRESSED WITH block outside a numbered premise entry
      curInPressedWith = true;
      cur = {
        head: trimmed.slice(0, 96),
        isPremise: true,
        entries: [{ lineNum: i + 1, text: ln, inPressedWith: true }],
      };
      blocks.push(cur);
    } else {
      if (isPressedWith) curInPressedWith = true;
      if (!cur) {
        if (!trimmed) continue;
        cur = { head: trimmed.slice(0, 96), isPremise: false, entries: [] };
        blocks.push(cur);
      }
      cur.entries.push({ lineNum: i + 1, text: ln, inPressedWith: curInPressedWith });
    }
  }

  // Wave S (`BUG-TS16-11`): track `[L4]` section scope across sub-bullets and numbered points
  // under an `[L4]` heading (Run 16 `CR2 L320`, `CR3 L258`), and recognize when a sibling block
  // in the same round already explicitly answered `"cohabit (conjugally)"` in `[L4]` while a
  // secondary `1 Corinthians 7:5` block answers the marital/union sense in its own `[L4]` lines (`CR4`).
  const blockEval = blocks.map(blk => {
    const hitEntries = blk.entries.filter(e => G4905_COHABIT_CONJUGALLY_RE.test(e.text));
    const hitLineNums = hitEntries.map(e => e.lineNum);
    const allHitsInPressedWith = hitEntries.length > 0 && hitEntries.every(e => e.inPressedWith);
    let inL4 = false;
    let hasAnyL4 = false;
    let hasConjugalL4 = false;
    let hasMaritalUnionL4 = false;
    for (const e of blk.entries) {
      if (l4LineRe.test(e.text)) {
        inL4 = true;
        hasAnyL4 = true;
      } else if (nonL4LayerStartRe.test(e.text)) {
        inL4 = false;
      }
      if (inL4) {
        if (/\b(?:conjugal|cohabit(?:ing|ation)?)\b/i.test(e.text)) hasConjugalL4 = true;
        if (/\b(?:marital|marriage\s+union|union\s+its\s+own\s+word|knew\b[^.\n]{0,30}\bMatthew\s+1:25)\b/i.test(e.text)) {
          hasMaritalUnionL4 = true;
        }
      }
    }
    return { blk, hitLineNums, allHitsInPressedWith, hasAnyL4, hasConjugalL4, hasMaritalUnionL4 };
  });
  const roundHasExplicitConjugalL4 = blockEval.some(b => b.hasConjugalL4);

  const out: G4905ConjugalL4Finding[] = [];
  for (const { blk, hitLineNums, allHitsInPressedWith, hasAnyL4, hasConjugalL4, hasMaritalUnionL4 } of blockEval) {
    if (hitLineNums.length === 0) continue;
    const isSecondary1Cor75Covered =
      roundHasExplicitConjugalL4 &&
      hasMaritalUnionL4 &&
      /1\s+Corinthians\s+7:5/i.test(blk.head);
    const isPressedWithWitnessListCovered =
      roundHasExplicitConjugalL4 && allHitsInPressedWith && !hasAnyL4;
    if (!hasConjugalL4 && !isSecondary1Cor75Covered && !isPressedWithWitnessListCovered) {
      out.push({
        block_head: blk.head,
        line_numbers: hitLineNums,
        detail: `Block "${blk.head}" prints "cohabit (conjugally)" at L${hitLineNums.join(',L')} with no [L4] line carrying "conjugal"`,
      });
    }
  }

  return out;
}

// ============================================================================
// Wave R (`BUG-TS15-11` / `DECISION-TS15-1`): List-Only Layer Form Telemetry
// ============================================================================

export interface LayerFormTelemetryResult {
  total_l1_lines: number;
  multi_verse_l1_lines: number;
  stacked_l1_lines: number;
  samples: string[];
}

/**
 * Wave R (`BUG-TS15-11` / `DECISION-TS15-1`, strictly list-only telemetry, zero retries/evictions):
 * symmetrically audits both Defender and Challenger rounds for two `[L1]` misuse shapes:
 *   1. A single `[L1]` line carrying `> 1` distinct canonical Book Ch:V scripture refs
 *      (including verse ranges like `Luke 1:34-37` or stacked refs on one line).
 *   2. Back-to-back stacked `[L1]` lines inside the same answer/link block (before any
 *      `[L2]`/`[L3]`/`[L4]` or heading separator).
 * Supporting scriptures (same chapter or other passages) belong under `[L3]`, keeping `[L1]`
 * strictly to ONE primary KJV scripture.
 */
export function auditLayerFormTelemetry(roundText: unknown): LayerFormTelemetryResult {
  const raw = String(roundText || '').replace(/\r\n/g, '\n');
  if (!raw.trim()) {
    return { total_l1_lines: 0, multi_verse_l1_lines: 0, stacked_l1_lines: 0, samples: [] };
  }
  const lines = raw.split('\n');
  const l1StartRe = /^\s*(?:[-*\u2022]\s*)?(?:\*\*|__)?\[L1\]/i;
  const otherLayerOrHeadRe =
    /^\s*(?:#{1,6}\s+|(?:[-*\u2022]\s*)?(?:\*\*|__)?(?:ANSWER\s*:|LINK\s+(?:\d+|none)\b|MEANS\s*\[(?:CR|DR)[1-4]\b[^\]]*\]|\[L[234]\]|PRESSED\s+WITH\s*:|DECLARED\s+CHAIN\b|(?:CHALLENGER['\u2019]S\s+)?UNSUPPORTED[- ]?\[?L4\]?\s+PREMISES\b))/i;

  let totalL1 = 0;
  let multiVerseL1 = 0;
  let stackedL1 = 0;
  const samples: string[] = [];
  let prevWasL1 = false;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const tr = ln.trim();
    if (!tr) continue;

    if (l1StartRe.test(ln)) {
      totalL1++;
      const l1Segment = ln.split(/\[L[234]\]/i)[0] || ln;
      // Wave V (`BUG-TS18-5`): strip subordinate inline answer-title back-references before counting
      // `[L1]` verse refs (e.g. Run 18 `D2 L155`: `as laid in Matthew 1:18's answer` and `D4 L370`:
      // `as given in full in the Hebrews 7:10 answer`) while keeping true multi-verse `[L1]` lines caught.
      const l1ForRefCount = l1Segment.replace(
        /(?:,?\s*(?:in\s+its\s+whole\s+form\s+)?)?\bas\s+(?:laid|given|quoted|cited|shown|set\s+out|stated)(?:\s+(?:out|in\s+full|in\s+its\s+whole\s+form|above|earlier))?\s+in\s+(?:the\s+)?(?:(?!:\s)[^"\u201c\u201d\n]){1,64}?(?:['\u2019]s\s+|\s+)(?:answer|block|section|link)\b/gi,
        '',
      );
      const expandedRefs = extractVerseRefsInText(l1ForRefCount).flatMap(r => expandRangeKeys(r));
      const refs = [...new Set(expandedRefs.map(r => r.toLowerCase()))];
      if (refs.length > 1) {
        multiVerseL1++;
        if (samples.length < 8) {
          samples.push(`L${i + 1} multi-verse [L1] (${refs.length} refs): ${tr.slice(0, 96)}`);
        }
      }
      if (prevWasL1) {
        stackedL1++;
        if (samples.length < 8) {
          samples.push(`L${i + 1} stacked [L1]: ${tr.slice(0, 96)}`);
        }
      }
      // Wave W (`BUG-TS19-3`): a single-line `[L1] ... [L2] ... [L3] ... [L4]` row already
      // transitions out of `[L1]` on the same line, so do not flag the next block's `[L1]` as stacked.
      prevWasL1 = !/\[L[234]\]/i.test(ln);
      continue;
    }

    if (otherLayerOrHeadRe.test(ln) || isPressListHeadingLine(ln, { lister: 'ANY' }) || /^\s*\d+[.)]\s+/.test(ln)) {
      prevWasL1 = false;
    }
  }

  return {
    total_l1_lines: totalL1,
    multi_verse_l1_lines: multiVerseL1,
    stacked_l1_lines: stackedL1,
    samples,
  };
}
