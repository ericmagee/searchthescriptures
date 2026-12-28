import { extractQuotedL4Prefix, isInlineProseL4Mention, trimQuotedL4Segment } from './enforcer_parse.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';
import { wnOff390 } from './text_utils.ts';

/**
 * Splits a list line on `,` or `;` (and optionally `|` for K-SC cure lines) ONLY outside
 * quotation marks (`"..."`, curly quotes, `'...'`) so commas/semicolons/pipes inside quoted
 * link claims never break a keystone entry (`WALL-20077 B 3`, `#7338`).
 */
function splitListOutsideQuotes(s: string, splitPipe = false): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      const nextCh = s[i + 1] || '';
      if (
        (quote === '"' && ch === '"') ||
        (quote === '\u201c' && ch === '\u201d') ||
        (quote === "'" && ch === "'" && !/[A-Za-z]/.test(nextCh)) ||
        (quote === '\u2018' && ch === '\u2019' && !/[A-Za-z]/.test(nextCh))
      ) {
        quote = null;
      }
    } else if (ch === '"' || ch === '\u201c') {
      quote = ch;
      cur += ch;
    } else if ((ch === "'" || ch === '\u2018') && !/[A-Za-z]/.test(s[i - 1] || '')) {
      quote = ch;
      cur += ch;
    } else if (ch === ';' || ch === ',' || (splitPipe && ch === '|')) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/**
 * Checks whether any non-superseded line in `lines` grades the keystone `keystoneId` itself as
 * `UNFOOTED_L4` or `UNEXHIBITED` (`WALL-20064 C 1-3` + `WALL-20077 B 3` + `#7338`):
 * - Preserves underscores (`UNFOOTED_L4` stays intact while `*` and `` ` `` are stripped).
 * - Strips optional `DEFENDER ` / `CHALLENGER ` prefix on `CONCEDED LINKS: N -- ...`.
 * - Splits `CONCEDED LINKS` / link lists on `,` and `;` (and `|` on K-SC cure lines) outside quotes.
 * - Accepts punctuation (`:`, `--`, `-`), bare whitespace (`D5 UNFOOTED_L4`), parenthetical grades
 *   (`D5 (UNFOOTED_L4)` / `D5 (UNEXHIBITED)`), or quoted/parenthesized-quoted link text between the
 *   keystone ID and its grade (`D5 "..." -- UNFOOTED_L4`, `D5 ("...") -- UNFOOTED_L4`).
 * - Rejects premise tags (`D5 [premise 2]`), neighbour grades, negations (`D5 is not UNFOOTED_L4`,
 *   `D5: STANDS (not UNFOOTED_L4)`), `D50`, and superseded entries.
 */
export function hasKeystoneOwnUnfootedEntry(
  lines: string[],
  keystoneId: string,
  opts?: { stripKscPrefix?: boolean },
): boolean {
  const kId = String(keystoneId || '').trim().toUpperCase();
  if (!/^(?:[DC]\d+|CK)$/.test(kId)) return false;
  const quotedChunk = '(?:"[^"\\n]{1,300}"|\\u201c[^\\u201d\\n]{1,300}\\u201d|\'[^\'\\n]{1,300}\'|\\u2018[^\\u2019\\n]{1,300}\\u2019)';
  const optQuoted = `(?:\\s*(?::|--|\\u2014|\\u2013|-)?\\s*(?:\\(\\s*${quotedChunk}\\s*\\)|${quotedChunk}))?`;
  const gradePart = `(?:(?:\\s*(?::|--|\\u2014|\\u2013|-)\\s*|\\s+)(?:UNFOOTED_L4|UNEXHIBITED)\\b|\\s*(?::|--|\\u2014|\\u2013|-)?\\s*\\(\\s*(?:UNFOOTED_L4|UNEXHIBITED)\\s*\\))`;
  const ownUnfootedRe = new RegExp(
    `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:(?:and|&)\\s+)?(?:LINK\\s+)?${kId}\\b(?!\\s*\\[\\s*premise\\b)(?:\\s*\\(\\s*keystone\\s*\\))?${optQuoted}${gradePart}`,
    'i',
  );
  // WALL-20101 D(2): shared-grade ID list, e.g. "D3 and D5: UNFOOTED_L4", "C3 and C5: UNFOOTED_L4",
  // "D1, D3, and D5: UNFOOTED_L4", "D3 & D5 (UNFOOTED_L4)" (every item before the shared grade must
  // be a bare link ID, never prose or a separate grade).
  const idAtom = '(?:LINK\\s+)?(?:[DC]\\d+|CK)(?:\\s*\\(\\s*keystone\\s*\\))?';
  const sharedIdListRe = new RegExp(
    `^(?:[-\\u2022]|\\d+[.)])?\\s*(${idAtom}(?:\\s*(?:,\\s*(?:(?:and|&)\\s+)?|(?:and|&)\\s+)${idAtom})+)${gradePart}`,
    'i',
  );
  const kscLinePrefixRe = /^(?:[-\u2022]|\d+[.)])?\s*K-SC\s*(?:\([^)]*\))?\s*(?::|--|\u2014|\u2013|-)\s*/i;
  const kscKeystoneBrokenPrefixRe = new RegExp(
    `^KEYSTONE\\s*:\\s*${kId}\\s*(?::|--|\\u2014|\\u2013|-)\\s*BROKEN\\s*(?:--|\\u2014|\\u2013|:|;|\\|)\\s*`,
    'i',
  );
  const concededLinksPrefixRe = /^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:\s*\d+\s*(?:--|\u2014|\u2013|-|:)\s*/i;
  const matchesSegment = (segRaw: string): boolean => {
    const seg = segRaw.trim().replace(concededLinksPrefixRe, '').trim();
    if (!seg) return false;
    if (/(?:UNFOOTED_L4|UNEXHIBITED)\b[^;.\n]{0,40}\b(?:does\s+not\s+hold|is\s+not|does\s+not\s+apply|rejected)\b/i.test(seg)) {
      return false;
    }
    if (ownUnfootedRe.test(seg)) return true;
    const sm = seg.match(sharedIdListRe);
    if (sm) {
      const ids = [...sm[1].matchAll(/\b([DC]\d+|CK)\b/gi)].map(x => x[1].toUpperCase());
      if (ids.includes(kId)) return true;
    }
    return false;
  };
  return lines.some(rawLine => {
    let cl = String(rawLine || '').replace(/[*`]+/g, '').trim();
    if (!cl || /\[superseded\b/i.test(cl)) return false;
    if (opts?.stripKscPrefix) {
      cl = cl
        .replace(kscLinePrefixRe, '')
        .replace(/^CHANGE\s+TO\s*:\s*/i, '')
        .replace(kscKeystoneBrokenPrefixRe, '');
    }
    cl = cl.replace(concededLinksPrefixRe, '').trim();
    if (!cl) return false;
    // Check whole line / semicolon-pipe clauses FIRST so "D1, D3, and D5: UNFOOTED_L4" keeps its
    // full ID list intact before comma splitting, then check comma-split segments as well.
    if (matchesSegment(cl)) return true;
    const majorClauses = splitListOutsideQuotes(
      cl.replace(/,/g, '\u0001'),
      Boolean(opts?.stripKscPrefix),
    ).map(s => s.replace(/\u0001/g, ','));
    if (majorClauses.some(matchesSegment)) return true;
    return splitListOutsideQuotes(cl, Boolean(opts?.stripKscPrefix)).some(seg => {
      if (matchesSegment(seg)) return true;
      // Handle "D3: STANDS and D5: UNFOOTED_L4" ONLY when EVERY split sub-segment starts with a link ID
      // (never stripping leading prose or negation like "Not D3 and D5: UNFOOTED_L4" or "Defender argued D3 and D5: ...").
      const andParts = seg.split(/\s+(?:and|&)\s+(?=(?:LINK\s+)?(?:[DC]\d+|CK)\b)/i);
      return (
        andParts.length > 1 &&
        andParts.every(p => /^(?:[-\u2022]|\d+[.)])?\s*(?:LINK\s+)?(?:[DC]\d+|CK)\b/i.test(p.trim())) &&
        andParts.some(matchesSegment)
      );
    });
  });
}

/**
 * Verifies that a K-SC cure block carries ALL FOUR layers (`[L1]`, `[L2]`, `[L3]`, `[L4]`)
 * with NONE blank (`WALL-20077 B 2`, `#7338`), allowing a single newline between `[L<n>]:`
 * and its non-blank text (stopping before the next `[L1-4]` or `|`).
 */
export function hasAllFourNonBlankKeystoneLayers(block: string): boolean {
  const txt = String(block || '');
  const hasNonBlankLayerTag = (tag: 'L1' | 'L2' | 'L3' | 'L4'): boolean => {
    const re = new RegExp(
      `\\[${tag}\\](?:[ \\t]*[:\\-\\u2014\\u2013]*[ \\t]*\\r?\\n)?([^\\n]*?)(?=\\s*\\||\\s*\\[L[1-4]\\]|\\r?\\n|$)`,
      'gi',
    );
    for (const m of txt.matchAll(re)) {
      const val = String(m[1] || '').replace(/^[\s:\-\u2014\u2013]+/, '').trim();
      if (val.length > 0) return true;
    }
    return false;
  };
  return (
    hasNonBlankLayerTag('L1') &&
    hasNonBlankLayerTag('L2') &&
    hasNonBlankLayerTag('L3') &&
    hasNonBlankLayerTag('L4')
  );
}

export interface DebateRoundsMap {
  CR1?: string;
  CR2?: string;
  CR3?: string;
  CR4?: string;
  DR1?: string;
  DR2?: string;
  DR3?: string;
  DR4?: string;
  [key: string]: string | undefined;
}

export interface KrulTextResult {
  T: string;
  J: Record<string, unknown> | null;
}

export interface CureEnvelopeInput {
  who: 'panel' | 'alternate' | 'single';
  seat: string;
  pool_seat?: string | null;
  fam: string;
  jidx: number;
  model: string;
  run_token?: string | null;
  parent_exec?: string | null;
  items: unknown[];
  broken?: unknown[];
  rounds?: string;
  body: Record<string, unknown>;
  idx?: number;
  k?: number;
}

export interface CureEnvelopeOutput {
  run_token?: string;
  pool_seat?: string;
  prompt_cache_key: string;
  cure: {
    run_token?: string;
    pool_seat?: string;
    who: 'panel' | 'alternate' | 'single';
    idx?: number;
    k?: number;
    seat: string;
    fam: string;
    jidx: number;
    model: string;
    items: unknown[];
    broken?: unknown[];
    rounds?: string;
    body: Record<string, unknown>;
  };
}

export interface B7Metadata {
  side: 'DEFENDER' | 'CHALLENGER';
  n: number;
  refs: string[];
  verses: string;
  round: 'CR' | 'DR';
  entry: string;
  seg: string;
  means: string[];
  ac: string[];
}

export interface B7ScanHit {
  sd: 'D' | 'C';
  n: number;
  key: string;
  refs: string[];
  byRef: Record<string, Array<{ l: string; m: string }>>;
  verses: string;
  side: 'DEFENDER' | 'CHALLENGER';
  sideW: 'defender' | 'challenger';
  round: 'CR' | 'DR';
  line: string;
  headerLine?: string;
  seg: string;
  entry: string;
  means: string[];
  ac: string[];
}

export interface B7DiffItem {
  kind: 'SELF-CONTRADICTION';
  src: 'E-GATE B7';
  key: string;
  lines: string[];
  live: boolean;
  why: string;
  b7: B7Metadata;
}

export interface B7CureAnswer {
  ans: string;
  to?: string;
  why?: string;
}

export interface B7OtherChange {
  sid?: string;
  gid?: string;
  rule?: string;
  to?: string;
  why?: string;
  side?: 'DEFENDER' | 'CHALLENGER';
}

export interface B7CureResult {
  status: 'CURED' | 'UNCURED';
  why: string;
}

/**
 * Rev 18 G2 (LIB[2967]): deterministic JSON + loose/truncated JSON unwrapper for
 * judge reasoning / reason / answer payloads.
 */
export function cureUnwrap(t: unknown): string {
  const raw = t == null ? '' : String(t);
  const z = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const j = JSON.parse(z);
    if (j && typeof j === 'object' && !Array.isArray(j)) {
      const rec = j as Record<string, unknown>;
      for (const k of ['reasoning', 'reason', 'answer']) {
        if (typeof rec[k] === 'string') return rec[k] as string;
      }
    }
  } catch {
    // Fall through to loose extraction.
  }
  if (z[0] === '{' && /\\n/.test(z)) {
    const m = z.match(/"(?:reasoning|reason|answer)"\s*:\s*"/);
    if (m && m.index !== undefined) {
      return z
        .slice(m.index + m[0].length)
        .replace(/"\s*,?\s*"(?:verdict_tag|defense_standing|challenge_standing|conceded_links|challenger_conceded_links|counted_premises_[a-z]+)"[\s\S]*$/, '')
        .replace(/"\s*\}\s*$/, '')
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"');
    }
  }
  return raw;
}

/**
 * Rev 18 G2 (LIB[624]): balanced-brace JSON scanner + cureUnwrap + trailing [AUDIT v...] strip.
 * Handles fenced JSON, "reason"/"answer" keys, loose truncated JSON, and trailing audit tags
 * containing curly braces.
 */
export function krulText(text: unknown): KrulTextResult {
  const raw = String(text ?? '');
  const s = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  let J: Record<string, unknown> | null = null;
  let jEnd = -1;

  if (s[0] === '{') {
    let d = 0;
    let q = false;
    let e = false;
    for (let k = 0; k < s.length; k++) {
      const c = s[k];
      if (e) {
        e = false;
        continue;
      }
      if (c === '\\' && q) {
        e = true;
        continue;
      }
      if (c === '"') {
        q = !q;
        continue;
      }
      if (!q) {
        if (c === '{') d++;
        else if (c === '}' && --d === 0) {
          jEnd = k;
          break;
        }
      }
    }
    const slice = jEnd > 0 ? s.slice(0, jEnd + 1) : s.lastIndexOf('}') > 0 ? s.slice(0, s.lastIndexOf('}') + 1) : '';
    if (slice) {
      try {
        const parsed = JSON.parse(slice);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          J = parsed as Record<string, unknown>;
        }
      } catch {
        J = null;
      }
    }
  }

  const src = J ? s.slice(0, jEnd > 0 ? jEnd + 1 : s.lastIndexOf('}') + 1) : raw;
  let T = String(cureUnwrap(src) || '');
  if (J && T === src && typeof J.reasoning === 'string') {
    T = J.reasoning;
  }
  return {
    T: T.replace(/\n\n\[AUDIT v[\s\S]*$/, ''),
    J,
  };
}

/**
 * Wave BE (`BUG-TS52-1`) + Wave BG (`BUG-TS54-2`): unwraps clean zero-cure structured JSON judge
 * payloads (`{"verdict_tag":...,"reasoning":"..."}` with optional trailing `[AUDIT v...]` footer)
 * into readable prose before `ert386`, Postgres `verdict_raw` persistence, and Drive transcript
 * rendering. Leaves plain prose untouched. When `opts?.preserveAuditTail` is true, any trailing
 * `[AUDIT v...]` tags following the closing JSON brace are preserved on the unwrapped prose.
 */
export function unwrapJudgeTextForDisplay(
  raw: unknown,
  opts?: { preserveAuditTail?: boolean },
): string {
  const src = String(raw ?? '');
  const trimmed = src.trim();
  if (!trimmed.startsWith('{') && !/^```(?:json)?\s*\{/i.test(trimmed)) return src;
  const { T, J } = krulText(src);
  const unwrapped =
    (J && T && T !== src) || (!J && T && T !== src && !T.trim().startsWith('{')) ? T : null;
  if (!unwrapped) return src;
  if (opts?.preserveAuditTail) {
    const closeIdx = src.lastIndexOf('}');
    if (closeIdx >= 0) {
      const tail = src.slice(closeIdx + 1).trim();
      if (/^\[AUDIT\s+v/i.test(tail)) {
        return `${unwrapped.trimEnd()}\n\n${tail}`;
      }
    }
  }
  return unwrapped;
}

/**
 * Rev 18 OBJ-18C + Rev 41 LIB[3344]: deterministic Cure cache key builder
 * (<run_token>:<scope>:<pool_seat||seat>, scope = 'single' | 'judge').
 * Falls back to parent_exec only when run_token is absent.
 */
export function buildCureCacheKey(
  runToken: string | null | undefined,
  seat: string,
  parentExec?: string | null,
  scope: 'judge' | 'single' = 'judge',
): string {
  const tok = String(runToken || '').trim() || String(parentExec || '').trim() || 'no-run';
  return `${tok}:${scope}:${String(seat || '').trim()}`;
}

/**
 * Rev 18 OBJ-18C + Rev 41 LIB[3344]: builds a Cure request envelope carrying run_token & pool_seat
 * at both top-level and cure plus synchronized prompt_cache_key on the outgoing body.
 */
export function buildCureEnvelope(input: CureEnvelopeInput): CureEnvelopeOutput {
  const existingBodyKey =
    input.body && typeof input.body.prompt_cache_key === 'string'
      ? input.body.prompt_cache_key.split(':')[0]
      : '';
  const rt = String(input.run_token || existingBodyKey || '').trim() || null;
  const poolSeat = String(input.pool_seat || '').trim() || null;
  const keySeat = poolSeat || input.seat;
  const scope: 'judge' | 'single' = input.who === 'single' ? 'single' : 'judge';
  const prompt_cache_key = buildCureCacheKey(rt, keySeat, input.parent_exec, scope);
  const bodyClone: Record<string, unknown> = {
    ...input.body,
    prompt_cache_key,
  };
  const cure: CureEnvelopeOutput['cure'] = {
    ...(rt ? { run_token: rt } : {}),
    ...(poolSeat ? { pool_seat: poolSeat } : {}),
    who: input.who,
    ...(input.idx !== undefined ? { idx: input.idx } : {}),
    ...(input.k !== undefined ? { k: input.k } : {}),
    seat: input.seat,
    fam: input.fam,
    jidx: input.jidx,
    model: input.model,
    items: input.items,
    ...(input.broken !== undefined ? { broken: input.broken } : {}),
    ...(input.rounds !== undefined ? { rounds: input.rounds } : {}),
    body: bodyClone,
  };
  return {
    ...(rt ? { run_token: rt } : {}),
    ...(poolSeat ? { pool_seat: poolSeat } : {}),
    prompt_cache_key,
    cure,
  };
}

// ============================================================================
// Rev 18 OBJ-18D + G1: E-B7 Self-Contradiction Detector (scan / diff / cure)
// ============================================================================

const B7_LIVE = true;
const B7_AC_RE =
  /^ANSWER CHECK:\s*(.+?)\s*--\s*\[((?:CR|DR)[1-4](?:\s*[;,]\s*(?:CR|DR)[1-4])*)(?:\s*[;,][^\]\n]*)?\](?:\s*--\s*(?!MEANS\b)(?:[^-\n]|-(?!-))+)?\s*--\s*MEANS:\s*["'\u201c\u2018]([\s\S]*?)["'\u201d\u2019]\s*--\s*ANSWER:\s*["'\u201c\u2018]([\s\S]*)["'\u201d\u2019]\s*--\s*(MEETS|MISSES|FAILS)\b(?!\s*:)/i;

function b7Norm(s: unknown): string {
  return String(s == null ? '' : wnOff390(s))
    .toLowerCase()
    .replace(/\\+"/g, '"')
    .replace(/[\u2018\u2019\u201c\u201d"'`*_]/g, '')
    .replace(/[\u2014\u2013-]/g, ' ')
    .replace(/[^a-z0-9 :]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function b7Six(t: unknown, src: unknown): string | null {
  const normSrc = b7Norm(src);
  const n = Math.min(6, normSrc.split(' ').filter(Boolean).length);
  if (n < 3) return null;
  const w = b7Norm(t).split(' ').filter(Boolean);
  const s = ` ${normSrc} `;
  for (let i = 0; i + n <= w.length; i++) {
    const gram = w.slice(i, i + n).join(' ');
    if (s.includes(` ${gram} `)) return gram;
  }
  return null;
}

export function b7Refs(s: unknown): Set<string> {
  const o = new Set<string>();
  for (const m of String(s || '').matchAll(/\b((?:[1-3]\s)?[A-Z][a-z]+)\s+(\d+):(\d+)/g)) {
    o.add(`${m[1].toLowerCase()} ${m[2]}:${m[3]}`);
  }
  return o;
}

const B7_REF_LIST_PAT =
  '(?:[1-3]\\s)?[A-Z][a-z]+\\s+\\d+:\\d+(?:\\s*(?:,|and|&)\\s*(?:[1-3]\\s)?[A-Z][a-z]+\\s+\\d+:\\d+)*';

const B7_SCOPE_NOUN_PAT = '(?:this|the)\\s+(?:count|ground|basis|premise|ruling|charge)';

const B7_POST_EXCLUDE_A_RE = new RegExp(
  `(?:^|[;,.(]\\s*)\\b${B7_REF_LIST_PAT}\\s+(?:(?:is|are|was|were)\\s+)?(?:answered|met|meets|satisfied|spared|excluded|dropped|omitted|removed|struck)\\b(?:(?!\\d+:\\d+)[^.;)\\n])*?\\b(?:not\\s+counted|(?:no|not(?:\\s+a)?)\\s+part\\s+of\\s+${B7_SCOPE_NOUN_PAT}|excluded|spared|not\\s+relied\\s+(?:on|upon)|(?:dropped|removed|omitted|struck)\\s+from\\s+${B7_SCOPE_NOUN_PAT})\\b`,
  'gi',
);

const B7_POST_EXCLUDE_B_RE = new RegExp(
  `(?:^|[;,.(]\\s*)\\b${B7_REF_LIST_PAT}\\s*(?:[,:-]\\s*|(?:is|are|was|were)\\s+)?(?:not\\s+counted|not\\s+relied\\s+(?:on|upon)|(?:excluded|dropped|removed|omitted|struck)\\s+from\\s+${B7_SCOPE_NOUN_PAT}|(?:no|not(?:\\s+a)?)\\s+part\\s+of\\s+${B7_SCOPE_NOUN_PAT}|answered\\s*,?\\s*not\\s+counted)\\b`,
  'gi',
);

const B7_PRE_EXCLUDE_RE = new RegExp(
  `\\b(?:not(?:\\s+(?:on|from|because\\s+of|over|counting|counted\\s+on|relying\\s+on))?|rather\\s+than(?:\\s+(?:on|from))?|instead\\s+of(?:\\s+(?:on|from))?|apart\\s+from|excluding|without\\s+(?:counting|relying\\s+on)|spared\\s+on)\\s+(?:the\\s+)?${B7_REF_LIST_PAT}`,
  'gi',
);

// Wave AG (`#3237` `opus 84432 G8` pkgEB7): strip factual `-- ROWS GIVE: ...` card clauses
// (preserving quoted text inside the clause and stopping cleanly at sentence period or delimiter)
// so descriptive factual card verses are never misread as counted UNEXHIBITED press refs.
const B7_ROWS_GIVE_RE =
  /(?:^|(?:--|\u2014|\u2013|;)\s*)ROWS\s+GIVE\s*:\s*(?:"[^"\n]*"|[^.\n|])*(?:\.(?=\s|$)|(?=\s*(?:--|\u2014|\u2013|\||$)))/gi;

const B7_CONCESSIVE_MEETS_RE =
  /,?\s*\b(?:while|whereas|although|though)\b(?![^.;\n\u2014\u2013]*\b(?:not|never|no|misses|fails|unanswered)\b)[^.;\n\u2014\u2013]*?\b(?:meet|meets|answered|stands?)\b[^.;\n\u2014\u2013]*/gi;

// Wave AM (`4E`): strip descriptive background footing summaries (`The block exhibits [L1] ... [L3] ...`)
// in `b7SegClean` so exhibited block inventories are never misread as counted UNEXHIBITED press refs.
const B7_BLOCK_EXHIBITS_RE =
  /(?:^|[.;\n]\s*)(?:The|This|Its|That)\s+(?:block|premise|link|answer|argument|defense|challenge)\s+(?:exhibits?|shows?|cites?|quotes?|carries?|gives?|lists?)\s+[^.;\n]*?\[L[1-3]\][^.;\n]*?(?=(?:,\s*but\b|\.|;|$))/gi;

function collectB7ExcludedRefs(norm: string): Set<string> {
  const excluded = new Set<string>();
  const scan = (re: RegExp) => {
    const r = new RegExp(re.source, re.flags);
    for (const m of norm.matchAll(r)) {
      for (const ref of b7Refs(m[0])) {
        excluded.add(ref);
      }
    }
  };
  scan(B7_CONCESSIVE_MEETS_RE);
  scan(B7_POST_EXCLUDE_A_RE);
  scan(B7_POST_EXCLUDE_B_RE);
  scan(B7_PRE_EXCLUDE_RE);
  return excluded;
}

/**
 * Matches live Rev 41 `LIB[2493]` `segClean` / `gRefs` + NEW-TS2-2 post-verse exclusion fix
 * + Wave AG (`opus 84432`) optional `the` in `B7_PRE_EXCLUDE_RE` and scoped `ROWS GIVE:` card
 * strip: strips concessive `while/whereas/although/though ... meets/answered/stands` clauses,
 * pre-verse negative qualifiers (`not on [the] <ref>`), post-verse exclusion clauses, and
 * descriptive `ROWS GIVE: ...` factual card clauses whenever another counted verse or an
 * explicit exclusion of a `ROWS GIVE:` verse is present (preserving Run 44109/45137 `C|5`
 * parity where `ROWS GIVE:` holds the sole counted ref with no exclusion).
 */
export function b7SegClean(s: unknown): string {
  const norm = String(s || '')
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '');
  const excluded = collectB7ExcludedRefs(norm);
  let out = norm
    .replace(B7_CONCESSIVE_MEETS_RE, '')
    .replace(B7_POST_EXCLUDE_A_RE, '')
    .replace(B7_POST_EXCLUDE_B_RE, '')
    .replace(B7_PRE_EXCLUDE_RE, '')
    .replace(B7_BLOCK_EXHIBITS_RE, ' ');
  if (B7_ROWS_GIVE_RE.test(out)) {
    B7_ROWS_GIVE_RE.lastIndex = 0;
    const rowsGiveRefs = new Set<string>();
    const rgRe = new RegExp(B7_ROWS_GIVE_RE.source, B7_ROWS_GIVE_RE.flags);
    for (const m of out.matchAll(rgRe)) {
      for (const ref of b7Refs(m[0])) rowsGiveRefs.add(ref);
    }
    const excludesRowsGiveRef = [...rowsGiveRefs].some(ref => excluded.has(ref));
    if (excludesRowsGiveRef) {
      out = out.replace(B7_ROWS_GIVE_RE, ' ');
    }
  }
  return out;
}

export function b7GRefs(s: unknown): Set<string> {
  const norm = String(s || '')
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '');
  const excluded = collectB7ExcludedRefs(norm);
  const refs = b7Refs(b7SegClean(norm));
  for (const ex of excluded) {
    refs.delete(ex);
  }
  return refs;
}

/**
 * Wave A (`pkgEB7` multi-press guard, `W4 N5`): checks whether `T` carries at least one `MISSES`
 * or `FAILS` `ANSWER CHECK` line on the premise's answering side (`CR` for `DEFENDER`, `DR` for
 * `CHALLENGER`) matching any ref in `remainingRefs`. Fails closed (`hasMisses: false`) when `T`
 * has zero `ANSWER CHECK` lines for that side.
 */
export function b7HasRemainingMissesPress(
  T: string,
  side: 'DEFENDER' | 'CHALLENGER',
  remainingRefs: string[],
): { hasSideAcs: boolean; hasMisses: boolean; missesRefs: string[] } {
  const rl: 'C' | 'D' = side === 'DEFENDER' ? 'C' : 'D';
  const ls = String(T || '')
    .split('\n')
    .map(l0 => l0.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, ''))
    .filter(l => l && /^ANSWER CHECK:/.test(l));
  const sideAcs = ls
    .map(a => b7ParseAc(a))
    .filter((p): p is NonNullable<ReturnType<typeof b7ParseAc>> => p !== null && p.rl === rl);
  if (sideAcs.length === 0) {
    return { hasSideAcs: false, hasMisses: false, missesRefs: [] };
  }
  const normRefs = [...new Set((remainingRefs || []).map(r => String(r || '').toLowerCase()).filter(Boolean))];
  const missesRefs: string[] = [];
  for (const r of normRefs) {
    const matched = sideAcs.filter(p => b7Refs(p.v).has(r));
    if (matched.some(p => p.g === 'MISSES' || p.g === 'FAILS')) {
      missesRefs.push(r);
    }
  }
  return {
    hasSideAcs: true,
    hasMisses: missesRefs.length > 0,
    missesRefs,
  };
}

export function b7EntryFor(R: DebateRoundsMap | null | undefined, sd: 'D' | 'C', n: number): string | null {
  const lastAfter = (t: string | undefined, re: RegExp): string => {
    const str = String(t || '');
    let idx = -1;
    for (const m of str.matchAll(re)) {
      if (m.index !== undefined) idx = m.index;
    }
    return idx < 0 ? '' : str.slice(idx);
  };
  const txt =
    sd === 'D'
      ? lastAfter(R?.DR2, /UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi)
      : lastAfter(R?.CR3, /CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi);
  if (!txt) return null;
  const parts = txt.split(/\n(?=\s*(?:\*\*)?\s*\d{1,2}[.)]\s*(?:\*\*)?\s)/);
  for (const p of parts) {
    const m = p.match(/^\s*(?:\*\*)?\s*(\d{1,2})[.)]\s*(?:\*\*)?\s/);
    if (m && Number(m[1]) === n) return p.trim();
  }
  return null;
}

/**
 * Wave AX (`BUG-R43-4`): extract the lead pressed verse reference(s) from each witness line
 * under the `PRESSED WITH:` block of a premise list entry (`b7EntryFor(R, sd, n)`).
 * Reads only the lead witness segment before `"..."` / `-- MEANS:` / `[L1..L4]` so supporting
 * `[L3]` citations later on the line are never conflated with the pressed witness itself.
 */
export function b7PressedRefsFromEntry(entry: string | null | undefined): string[] {
  const txt = String(entry || '');
  if (!txt) return [];
  const pwIdx = txt.search(/\bPRESSED\s+WITH\s*:/i);
  if (pwIdx < 0) return [];
  const afterPw = txt.slice(pwIdx).replace(/^PRESSED\s+WITH\s*:\s*/i, '');
  const out: string[] = [];
  const seen = new Set<string>();
  for (const rawLine of afterPw.split(/\r?\n/)) {
    const clean = rawLine
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
      .trim();
    if (!clean) continue;
    if (/^(?:STEP|ASSUMES|ROWS\s+GIVE|DEFENDER|CHALLENGER|##)\b/i.test(clean)) break;
    const head = clean
      .split(/(?:["\u201c]|(?:--|\u2014|\u2013)\s*MEANS\s*:|\[\s*L[1-4]\s*\])/i)[0]
      .trim();
    if (!head || !/^(?:[1-3]\s+)?[A-Za-z][A-Za-z.\s]{1,24}\s+\d+\s*:\s*\d+/i.test(head)) continue;
    for (const r of b7Refs(head)) {
      if (!seen.has(r)) {
        seen.add(r);
        out.push(r);
      }
    }
  }
  return out;
}

/**
 * Pure TypeScript port of Rev 47 `4a` twin fix (`LIB[2981]` `VG` VOID premise `entry(sd, n)`):
 * parses bold markdown premise headers like `**5.** The challenger wrote...` cleanly.
 */
export function parseVoidPremiseEntry(premiseSectionText: unknown, n: number): string | null {
  const txt = String(premiseSectionText || '');
  if (!txt.trim()) return null;
  const parts = txt.split(/\n(?=\s*(?:\*\*)?\s*\d{1,2}[.)]\s*(?:\*\*)?\s)/);
  for (const p of parts) {
    const m = p.match(/^\s*(?:\*\*)?\s*(\d{1,2})[.)]\s*(?:\*\*)?\s/);
    if (m && Number(m[1]) === n) return p.trim();
  }
  return null;
}

function b7ParseAc(line: string): { v: string; rl: 'C' | 'D'; g: string | null; m: string } | null {
  const m = String(line).match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*([CD])R/);
  if (!m) return null;
  const am = String(line).match(B7_AC_RE);
  const gg = [...String(line).matchAll(/--\s*(MEETS|MISSES|FAILS)\b(?!\s*:)/g)];
  const grade = am ? am[5].toUpperCase() : gg.length ? gg[gg.length - 1][1].toUpperCase() : null;
  const means = am
    ? am[3]
    : (String(line).match(/MEANS\s*:\s*["'\u201c\u2018]([^"'\u201d\u2019]*)/i) || [])[1] || '';
  return {
    v: m[1],
    rl: m[2].toUpperCase() as 'C' | 'D',
    g: grade,
    m: means,
  };
}

function b7ChkTo(
  p: Partial<B7Metadata>,
  rawTo: unknown,
  bnsLocked = false,
): { ok: boolean; kind: 'CL' | 'AC' | null; why: string } {
  const to = String(rawTo || '')
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '')
    .trim()
    .replace(/^(?:[-\u2022>]\s*|\d+[.)]\s+)/, '');

  const h = to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);
  if (h) {
    const sd = /^CHALLENGER/i.test(h[1]) ? 'CHALLENGER' : 'DEFENDER';
    if (sd !== p.side) {
      return { ok: false, kind: 'CL', why: "the CHANGE TO is the other side's CONCEDED LINKS line" };
    }
    const stillSeg =
      h[2].split(/(?=\bpremises?\s+\d+)/i).find(seg => {
        const m = seg.match(/^premises?\s+(\d+)/i);
        return Boolean(m && Number(m[1]) === Number(p.n) && /\bUNEXHIBITED\b/i.test(seg));
      }) || null;
    if (!stillSeg) {
      if (bnsLocked) {
        return {
          ok: false,
          kind: 'CL',
          why: `premise ${p.n} is locked UNEXHIBITED by ASSUME-CHECK (both_not_stated) and cannot be dropped via CONCEDED LINKS`,
        };
      }
      return {
        ok: true,
        kind: 'CL',
        why: `the CHANGE TO no longer counts premise ${p.n} UNEXHIBITED`,
      };
    }

    // NEW-TS2-2 (multi-witness premise fix): when a premise carries multiple pressed witnesses,
    // excluding every flagged MEETS ref while retaining at least one other counted witness ref
    // cures the E-B7 contradiction cleanly (gateEvaluateReply also verifies zero remaining MEETS
    // hits on T2 via b7Diff('', T2, rounds)).
    const offendingRefs = new Set((p.refs || []).map(r => String(r || '').toLowerCase()).filter(Boolean));
    if (offendingRefs.size > 0) {
      const keptRefs = [...b7GRefs(stillSeg)];
      const stillCitesOffending = keptRefs.filter(r => offendingRefs.has(r));
      const otherRemainingRefs = keptRefs.filter(r => !offendingRefs.has(r));
      if (stillCitesOffending.length === 0 && otherRemainingRefs.length > 0) {
        return {
          ok: true,
          kind: 'CL',
          why: `the CHANGE TO excludes ${p.verses || 'the MEETS witness(es)'} from premise ${p.n}'s counted witnesses while retaining other counted witness(es) (${otherRemainingRefs.join(', ')})`,
        };
      }
      if (stillCitesOffending.length > 0) {
        return {
          ok: false,
          kind: 'CL',
          why: `the CHANGE TO still counts premise ${p.n} UNEXHIBITED on ${stillCitesOffending.join(', ')}`,
        };
      }
    }

    return {
      ok: false,
      kind: 'CL',
      why: `the CHANGE TO still counts premise ${p.n} UNEXHIBITED`,
    };
  }

  // Wave BA (`DEF-WBA-1`): allow multiline `Premise <n>:` continuation line cures on `E-GATE B7`.
  const pm = to.match(/^Premise\s+(\d+)\s*:(.*)$/i);
  if (pm) {
    const pNum = Number(pm[1]);
    if (pNum !== Number(p.n)) {
      return {
        ok: false,
        kind: 'CL',
        why: `the CHANGE TO targets premise ${pNum} rather than premise ${p.n}`,
      };
    }
    const stillEntry = extractCountedUnexhibitedPremiseEntries(`CONCEDED LINKS: ${to}`).find(
      e => e.n === Number(p.n),
    );
    if (!stillEntry) {
      if (bnsLocked) {
        return {
          ok: false,
          kind: 'CL',
          why: `premise ${p.n} is locked UNEXHIBITED by ASSUME-CHECK (both_not_stated) and cannot be dropped via CONCEDED LINKS`,
        };
      }
      return {
        ok: true,
        kind: 'CL',
        why: `the CHANGE TO no longer counts premise ${p.n} UNEXHIBITED`,
      };
    }
    const offendingRefs = new Set((p.refs || []).map(r => String(r || '').toLowerCase()).filter(Boolean));
    if (offendingRefs.size > 0) {
      const keptRefs = [...b7GRefs(stillEntry.seg)];
      const stillCitesOffending = keptRefs.filter(r => offendingRefs.has(r));
      const otherRemainingRefs = keptRefs.filter(r => !offendingRefs.has(r));
      if (stillCitesOffending.length === 0 && otherRemainingRefs.length > 0) {
        return {
          ok: true,
          kind: 'CL',
          why: `the CHANGE TO excludes ${p.verses || 'the MEETS witness(es)'} from premise ${p.n}'s counted witnesses while retaining other counted witness(es) (${otherRemainingRefs.join(', ')})`,
        };
      }
      if (stillCitesOffending.length > 0) {
        return {
          ok: false,
          kind: 'CL',
          why: `the CHANGE TO still counts premise ${p.n} UNEXHIBITED on ${stillCitesOffending.join(', ')}`,
        };
      }
    }
    return {
      ok: false,
      kind: 'CL',
      why: `the CHANGE TO still counts premise ${p.n} UNEXHIBITED`,
    };
  }

  const m = to.match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*([CD])R(?:\d(?:\s*[;,]\s*(?:CR|DR)\d)*)?/);
  if (m) {
    const on = [...b7Refs(m[1])].some(r => (p.refs || []).includes(r));
    const g = [...to.matchAll(/--\s*(MEETS|MISSES|FAILS)\b(?!\s*:)/g)].map(x => x[1].toUpperCase()).pop();
    if (!on) {
      return {
        ok: false,
        kind: 'AC',
        why: `the CHANGE TO is an ANSWER CHECK on another verse than ${p.verses || 'the one sent'}`,
      };
    }
    if (String(p.round || '')[0] !== m[2].toUpperCase()) {
      return { ok: false, kind: 'AC', why: "the CHANGE TO grades the other side's answer" };
    }
    return {
      ok: g === 'MISSES' || g === 'FAILS',
      kind: 'AC',
      why: `the CHANGE TO grades the answer ${g || 'with no grade'}`,
    };
  }

  return {
    ok: false,
    kind: null,
    why: `the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on ${p.verses || 'the verse'}`,
  };
}

function b7ChKey(rawTo: unknown): string | null {
  const to = String(rawTo || '')
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '')
    .trim()
    .replace(/^(?:[-\u2022>]\s*|\d+[.)]\s+)/, '');
  const h = to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);
  if (h) return `CL|${/^CHALLENGER/i.test(h[1]) ? 'C' : 'D'}`;
  const pm = to.match(/^Premise\s+(\d+)\s*:/i);
  if (pm) return `CL_PREM|${Number(pm[1])}`;
  const m = to.match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*((?:CR|DR)[1-4])/i);
  if (m) {
    const rs = [...b7Refs(m[1])].sort().join(',');
    return rs ? `AC|${rs}|${m[2].toUpperCase()}` : null;
  }
  return null;
}

function b7Result(ok: boolean, w: string): B7CureResult {
  return {
    status: ok ? 'CURED' : 'UNCURED',
    why: `${w} (pkgEB7${B7_LIVE ? '' : '; TRIAL'})`,
  };
}

/**
 * Rev 18 OBJ-18D (LIB[2508]): scan a judgment text for E-B7 self-contradictions where a
 * CONCEDED LINKS line counts Premise N UNEXHIBITED on verse V while every ANSWER CHECK line
 * on V for that side's answer reads MEETS.
 */
/**
 * Wave AY (`BUG-R45-1`): extracts positively counted `UNEXHIBITED` premise numbers and their
 * matching clause segments from a `CONCEDED LINKS:` / `CHALLENGER CONCEDED LINKS:` line.
 * Short-circuits on `0` counts and strips negative phrases ("none VOID, conceded or unexhibited",
 * "not UNEXHIBITED") and `SPARED:`/`VOID:` tails so zero-concession lines never false-fire
 * `b7Scan`, `b7Diff`, `b7ScanZeroUnmetPresses`, or `K-UNX`/`K-UNX-A`.
 */
export function extractCountedUnexhibitedPremiseEntries(
  line: string,
): Array<{ n: number; seg: string }> {
  const clean = String(line || '').replace(/[*_`]+/g, '').trim();
  if (!clean) return [];
  const colonIdx = clean.indexOf(':');
  const body = (colonIdx >= 0 ? clean.slice(colonIdx + 1) : clean).trim();
  if (!body || /^\s*0\b/.test(body)) return [];

  const clauses = body.split(/;\s*|(?=\b(?:SPARED|VOID)\s*:)/i);
  const out: Array<{ n: number; seg: string }> = [];
  const seen = new Set<number>();

  for (const rawClause of clauses) {
    if (/^\s*(?:SPARED|VOID)\s*:/i.test(rawClause)) continue;
    const clauseClean = rawClause
      .replace(
        /\b(?:no\s+(?:link|premise)s?|none|neither)\b[^.;\n]*\b(?:CONCEDED|UNEXHIBITED|counted)\b[^.;\n]*/gi,
        '',
      )
      .replace(
        /\b(?:not|no\s+longer|never)\s+(?:still\s+)?(?:CONCEDED|UNEXHIBITED|counted)\b/gi,
        'SPARED',
      );
    const segments = clauseClean.split(/(?=\bPremises?\s+\d)/i);
    const segStates = segments.map(seg => {
      const head = seg.match(/^Premises?\s+([\d,\s]+(?:and\s+\d+)?)/i);
      const unxIdx = seg.search(/\bUNEXHIBITED\b/i);
      const hasUnx = unxIdx >= 0;
      const preUnx = hasUnx ? seg.slice(0, unxIdx) : seg;
      const hasPluralUnx = /\b(?:each|all|both)\b[^.;\n]{0,24}\bUNEXHIBITED\b/i.test(seg);
      const hasSpared = /\b(?:SPARED|VOID)\b/i.test(preUnx);
      const hasOtherStatus = /\b(?:HOLDS?|STANDS?|SUPPORTED|FOOTED|ANSWERED|MET)\b/i.test(preUnx);
      return { seg, head, hasUnx, hasPluralUnx, hasSpared, hasOtherStatus };
    });

    for (let i = 0; i < segStates.length; i++) {
      const st = segStates[i];
      if (!st.head) continue;
      if (st.hasSpared) continue;
      let isUnx = st.hasUnx;
      let effSeg = st.seg.trim();
      if (!isUnx && !st.hasOtherStatus) {
        for (let j = i + 1; j < segStates.length; j++) {
          if (segStates[j].hasSpared || segStates[j].hasOtherStatus) break;
          if (segStates[j].hasPluralUnx) {
            isUnx = true;
            effSeg = `${effSeg} ${segStates[j].seg.trim()}`.trim();
            break;
          }
        }
      }
      if (!isUnx) continue;
      const nums = (st.head[1].match(/\d+/g) || [])
        .map(Number)
        .filter(n => Number.isInteger(n) && n > 0 && n <= 20);
      for (const n of nums) {
        if (!seen.has(n)) {
          seen.add(n);
          out.push({ n, seg: effSeg });
        }
      }
    }
  }
  return out;
}

export function extractCountedUnexhibitedPremiseNums(line: string): number[] {
  return extractCountedUnexhibitedPremiseEntries(line).map(e => e.n);
}

export interface ConcededLinksPremiseBlock {
  sd: 'C' | 'D';
  rl: 'C' | 'D';
  headerLine: string;
  entries: Array<{ n: number; seg: string; targetLine: string }>;
}

/**
 * Wave BA (`BUG-R49-2`): collects counted `UNEXHIBITED` premise entries from both single-line
 * `CONCEDED LINKS:` / `CHALLENGER CONCEDED LINKS:` headers AND immediately following multiline
 * `Premise <n>:` continuation lines (e.g. `qwen4max 1512 L24..L28`). Preserves the exact physical
 * judgment line (`targetLine`) so `E-GATE B7` / `sbApply` can target the premise line cleanly.
 */
export function collectConcededLinksPremiseLines(lines: string[]): ConcededLinksPremiseBlock[] {
  const blocks: ConcededLinksPremiseBlock[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const h = l.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);
    if (!h) continue;
    const headerPrefix = h[1];
    const headerBody = String(h[2] || '').trim();
    const sd: 'C' | 'D' = /^CHALLENGER/i.test(headerPrefix) ? 'C' : 'D';
    const rl: 'C' | 'D' = sd === 'D' ? 'C' : 'D';
    const entries: Array<{ n: number; seg: string; targetLine: string }> = [];
    const seenN = new Set<number>();

    for (const e of extractCountedUnexhibitedPremiseEntries(l)) {
      if (!seenN.has(e.n)) {
        seenN.add(e.n);
        entries.push({ n: e.n, seg: e.seg, targetLine: l });
      }
    }

    if (!/^\s*0\b/.test(headerBody)) {
      for (let j = i + 1; j < lines.length; j++) {
        const cont = lines[j];
        if (!/^Premises?\s+\d/i.test(cont)) break;
        for (const e of extractCountedUnexhibitedPremiseEntries(`${headerPrefix}: ${cont}`)) {
          if (!seenN.has(e.n)) {
            seenN.add(e.n);
            entries.push({ n: e.n, seg: e.seg, targetLine: cont });
          }
        }
      }
    }

    blocks.push({ sd, rl, headerLine: l, entries });
  }
  return blocks;
}

export function b7Scan(T: string, R?: DebateRoundsMap | null): B7ScanHit[] {
  const ls = String(T || '')
    .split('\n')
    .map(l0 => l0.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, ''))
    .filter(l => l && !/^\[(?:AUDIT|EXTRACTOR)\b/.test(l));
  const acs = ls
    .filter(l => /^ANSWER CHECK:/.test(l))
    .map(a => ({ a, p: b7ParseAc(a) }))
    .filter((x): x is { a: string; p: NonNullable<ReturnType<typeof b7ParseAc>> } => x.p !== null);

  const out: B7ScanHit[] = [];
  const seen = new Set<string>();

  for (const { sd, rl, headerLine, entries } of collectConcededLinksPremiseLines(ls)) {
    for (const { n, seg, targetLine } of entries) {
      const hit: string[] = [];
      const own: string[] = [];
      const byRef: Record<string, Array<{ l: string; m: string }>> = {};

      for (const r of b7GRefs(seg)) {
        const o = acs.filter(x => x.p.rl === rl && b7Refs(x.p.v).has(r));
        if (o.length && o.every(x => x.p.g === 'MEETS')) {
          hit.push(r);
          byRef[r] = o.map(x => ({ l: x.a, m: x.p.m }));
          for (const x of o) {
            if (!own.includes(x.a)) own.push(x.a);
          }
        }
      }
      if (!hit.length) continue;
      const key = `${sd}|${n}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const V = hit.map(r => r.replace(/\b[a-z]/g, c => c.toUpperCase())).join(', ');
      const e = b7EntryFor(R, sd, n) || '';
      const means = own
        .map(a => acs.find(x => x.a === a)?.p.m || '')
        .filter(Boolean);

      out.push({
        sd,
        n,
        key: `E-B7|${sd}|${n}`,
        refs: hit,
        byRef,
        verses: V,
        side: sd === 'D' ? 'DEFENDER' : 'CHALLENGER',
        sideW: sd === 'D' ? 'defender' : 'challenger',
        round: `${rl}R` as 'CR' | 'DR',
        line: targetLine,
        headerLine,
        seg: seg.trim(),
        entry: e,
        means,
        ac: own,
      });
    }
  }
  return out;
}

export interface AnswerCheckContradictionHit {
  key: string;
  verse: string;
  round: string;
  means: string;
  answer: string;
  adverse_grades: Array<'MISSES' | 'FAILS'>;
  meets_lines: string[];
  adverse_lines: string[];
  lines: string[];
  why: string;
}

function normAcField(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d"'`*_]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractAcMeansAndAnswer(line: string): { means: string; answer: string } {
  const s = String(line || '');
  const meansM = s.match(
    /\bMEANS\s*:\s*(?:["\u201c]([\s\S]*?)["\u201d]|([\s\S]*?))(?=\s*(?:--|\u2014|\u2013)\s*ANSWER\s*:)/i,
  );
  const rawMeans = (meansM ? meansM[1] ?? meansM[2] ?? '' : '').trim();

  const ansNoneM = s.match(
    /\bANSWER\s*:\s*NONE\b(?=\s*(?:--|\u2014|\u2013)\s*(?:MEETS|MISSES|FAILS)\b)/i,
  );
  let rawAnswer = '';
  if (ansNoneM) {
    rawAnswer = 'NONE';
  } else {
    const ansM = s.match(
      /\bANSWER\s*:\s*(?:["\u201c]([\s\S]*?)["\u201d]|([\s\S]*?))(?=\s*(?:--|\u2014|\u2013)\s*(?:MEETS|MISSES|FAILS)\b)/i,
    );
    rawAnswer = (ansM ? ansM[1] ?? ansM[2] ?? '' : '').trim();
  }
  return { means: rawMeans, answer: rawAnswer };
}

/**
 * Wave AL (`W-AL-4` / `B6` / `E-ACCON`, `R4`): deterministic detector flagging when ONE judge
 * grades the exact same witness tuple `(verse, roundTag, normalizedMeans, normalizedAnswer)`
 * BOTH `MEETS` and `MISSES`/`FAILS` across `ANSWER CHECK:` lines within the same judgment.
 * Skips `[AUDIT ... SUPERSEDED LINE ...]` and `ORIGINAL:` lines; zero false positives on
 * different round tags, different `MEANS` quotes, different `ANSWER` quotes, or matching grades.
 */
export function scanAnswerCheckContradictions(rawText: unknown): AnswerCheckContradictionHit[] {
  const unwrapped = krulText(rawText).T;
  const ls = String(unwrapped || '')
    .split('\n')
    .map(l0 => l0.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, '').trim())
    .filter(
      l =>
        Boolean(l) &&
        !/^\[(?:AUDIT|EXTRACTOR)\b/i.test(l) &&
        !/\bSUPERSEDED\s+LINE\b/i.test(l) &&
        !/^ORIGINAL\s*:/i.test(l),
    );

  const buckets = new Map<
    string,
    {
      verseUpper: string;
      round: string;
      means: string;
      answer: string;
      meetsLines: string[];
      adverseLines: string[];
      adverseGrades: Set<'MISSES' | 'FAILS'>;
    }
  >();

  for (const line of ls) {
    // Wave AL v4 (`WALL-15689 B6`): match 100% of round-tag forms `b7ParseAc` reads,
    // including optional leading whitespace and space-separated suffixes (`[DR3 LINK 1, P1]`,
    // `[CR4 D1]`, `[CR3 premise 2]`, `[DR3 P4]`, `[ CR3 ]`, `[CR3, Link 1]`, `(CR4, D1)`),
    // extracting the normalized base round tag while keying on the 4-tuple
    // `(verse, baseRoundTag, normalizedMeans, normalizedAnswer)`.
    const hm = line.match(
      /^ANSWER\s+CHECK\s*:\s*(.+?)\s*(?:--|\u2014|\u2013)\s*[\[(]\s*((?:CR|DR)[1-4]?)\b[^\]\)\n]*[\])]/i,
    );
    if (!hm) continue;
    const roundTag = hm[2].toUpperCase();
    const parsed = b7ParseAc(line);
    const grade =
      parsed?.g ||
      [...line.matchAll(/(?:--|\u2014|\u2013)\s*(MEETS|MISSES|FAILS)\b(?!\s*:)/gi)]
        .map(m => m[1].toUpperCase())
        .pop() ||
      null;
    if (grade !== 'MEETS' && grade !== 'MISSES' && grade !== 'FAILS') continue;

    const { means, answer } = extractAcMeansAndAnswer(line);
    const normMeans = normAcField(means);
    const normAnswer = normAcField(answer);
    if (!normMeans || !normAnswer) continue;

    const refs = [...b7Refs(hm[1])];
    const refKeys = refs.length > 0 ? refs : [hm[1].replace(/\s+/g, ' ').trim().toLowerCase()];
    for (const rk of refKeys) {
      if (!rk) continue;
      const key = `${rk}|${roundTag}|${normMeans}|${normAnswer}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          verseUpper: rk.toUpperCase(),
          round: roundTag,
          means,
          answer,
          meetsLines: [],
          adverseLines: [],
          adverseGrades: new Set(),
        };
        buckets.set(key, b);
      }
      if (grade === 'MEETS') {
        if (!b.meetsLines.includes(line)) b.meetsLines.push(line);
      } else {
        b.adverseGrades.add(grade);
        if (!b.adverseLines.includes(line)) b.adverseLines.push(line);
      }
    }
  }

  const hits: AnswerCheckContradictionHit[] = [];
  for (const b of buckets.values()) {
    if (b.meetsLines.length > 0 && b.adverseLines.length > 0) {
      const adv = [...b.adverseGrades].sort();
      hits.push({
        key: `E-ACCON|${b.verseUpper}|${b.round}|${normAcField(b.means).slice(0, 48)}`,
        verse: b.verseUpper,
        round: b.round,
        means: b.means,
        answer: b.answer,
        adverse_grades: adv,
        meets_lines: b.meetsLines,
        adverse_lines: b.adverseLines,
        lines: [...b.meetsLines, ...b.adverseLines],
        why: `Contradictory ANSWER CHECK on ${b.verseUpper} [${b.round}]: identical witness, MEANS, and ANSWER graded BOTH MEETS and ${adv.join('/')} within one judgment (E-ACCON). Reconcile with CHANGE TO: ANSWER CHECK: ${b.verseUpper} -- [${b.round}] ...`,
      });
    }
  }
  return hits;
}

/**
 * Rev 18 OBJ-18D (LIB[2508]) + Wave AX (`BUG-R43-4`): diff T0 -> T1 to raise newly
 * introduced E-B7 self-contradictions for Gate / Late Gate routing, covering BOTH:
 * (1) prose-cited refs on the `CONCEDED LINKS` count line (`b7Scan`), AND
 * (2) when `T0` is non-empty and send-back/Gate flipped an `ANSWER CHECK` verse from
 *     non-`MEETS` (`MISSES`/`FAILS`) to all-`MEETS` in `T1`, EVERY counted `UNEXHIBITED`
 *     premise whose listed `PRESSED WITH:` verse set (`b7PressedRefsFromEntry`) contains
 *     that flipped verse (fixes Run 43 `DeepSeek Flash 1497` Premise 2 `Matthew 1:20 [DR3]`).
 */
export function b7Diff(
  T0: string,
  T1: string,
  R?: DebateRoundsMap | null,
  skip?: (c: B7ScanHit) => boolean,
): B7DiffItem[] {
  const s0 = b7Scan(T0, R);
  const s1 = b7Scan(T1, R);
  const m0 = new Map(s0.map(x => [x.key, new Set(x.refs)]));
  const out: B7DiffItem[] = [];
  const outByKey = new Map<string, B7DiffItem>();
  const cut = (s: string, n: number): string => {
    const str = String(s || '');
    return str.length > n ? `${str.slice(0, n)} [...]` : str;
  };

  for (const c of s1) {
    if (typeof skip === 'function' && skip(c)) continue;
    const p0 = m0.get(c.key);
    const nr = p0 ? c.refs.filter(r => !p0.has(r)) : c.refs;
    if (!nr.length) continue;
    const own: string[] = [];
    const means: string[] = [];
    for (const r of nr) {
      for (const z of c.byRef[r] || []) {
        if (!own.includes(z.l)) own.push(z.l);
        if (z.m && !means.includes(z.m)) means.push(z.m);
      }
    }
    const V = nr.map(r => r.replace(/\b[a-z]/g, x => x.toUpperCase())).join(', ');
    const S = c.side === 'CHALLENGER' ? 'CHALLENGER ' : '';
    const hasEntry = Boolean(c.entry && c.entry.trim());
    const itemLive = B7_LIVE && hasEntry;
    const baseWhy = `THE SELF-CONTRADICTION RULE (E-B7, pkgEB7; ruling 421): your ${S}CONCEDED LINKS line counts premise ${c.n} UNEXHIBITED on ${V}, while every ANSWER CHECK line on ${V} for the ${c.sideW}'s answer now reads MEETS. The rule treats them as the same ground; both cannot stand. PREMISE ${c.n}: ${hasEntry ? cut(c.entry, 600) : '(list entry not read)'}. CHANGE TO your ${S}CONCEDED LINKS line without premise ${c.n} counted UNEXHIBITED, or CHANGE TO the ANSWER CHECK line graded MISSES or FAILS; or KEEP quoting >=6 words of the premise entry and >=6 words of the MEANS (${means[0] ? cut(means[0], 220) : 'given above'}) and saying how the two grounds differ.`;
    const b7Lines = c.headerLine && c.headerLine !== c.line ? [c.headerLine, c.line] : [c.line];
    const item: B7DiffItem = {
      kind: 'SELF-CONTRADICTION',
      src: 'E-GATE B7',
      key: c.key,
      lines: b7Lines.concat(own),
      live: itemLive,
      why: hasEntry ? baseWhy : `RECORD-ONLY (premise entry not read; pkgEB7): ${baseWhy}`,
      b7: {
        side: c.side,
        n: c.n,
        refs: nr,
        verses: V,
        round: c.round,
        entry: String(c.entry || '').slice(0, 1500),
        seg: c.seg.slice(0, 600),
        means: means.map(x => x.slice(0, 600)),
        ac: own.map(a => a.slice(0, 900)),
      },
    };
    out.push(item);
    outByKey.set(c.key, item);
  }

  // Wave AX (`BUG-R43-4` Part a): when diffing a real `T0 -> T1` transition with rounds present,
  // check every counted `UNEXHIBITED` premise whose listed `PRESSED WITH:` verse set includes
  // any `ANSWER CHECK` verse that flipped from non-`MEETS` in `T0` to all-`MEETS` in `T1`.
  if (String(T0 || '').trim() && R) {
    const parseAcLines = (raw: string) =>
      String(raw || '')
        .split('\n')
        .map(l0 => l0.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, ''))
        .filter(l => l && !/^\[(?:AUDIT|EXTRACTOR)\b/.test(l) && /^ANSWER CHECK:/.test(l))
        .map(a => ({ a, p: b7ParseAc(a) }))
        .filter((x): x is { a: string; p: NonNullable<ReturnType<typeof b7ParseAc>> } => x.p !== null);

    const acs0 = parseAcLines(T0);
    const acs1 = parseAcLines(T1);
    const ls1 = String(T1 || '')
      .split('\n')
      .map(l0 => l0.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, ''))
      .filter(l => l && !/^\[(?:AUDIT|EXTRACTOR)\b/.test(l));

    const seenPrem = new Set<string>();
    for (const { sd, rl, headerLine, entries } of collectConcededLinksPremiseLines(ls1)) {
      for (const { n, seg, targetLine } of entries) {
        const pKey = `${sd}|${n}`;
        if (seenPrem.has(pKey)) continue;
        seenPrem.add(pKey);

        const e = b7EntryFor(R, sd, n) || '';
        const pressedRefs = b7PressedRefsFromEntry(e);
        if (pressedRefs.length === 0) continue;

        const flippedRefs: string[] = [];
        const byRef: Record<string, Array<{ l: string; m: string }>> = {};
        const own: string[] = [];
        const means: string[] = [];

        for (const r of pressedRefs) {
          const o1 = acs1.filter(x => x.p.rl === rl && b7Refs(x.p.v).has(r));
          if (!o1.length || !o1.every(x => x.p.g === 'MEETS')) continue;
          const o0 = acs0.filter(x => x.p.rl === rl && b7Refs(x.p.v).has(r));
          const hadNonMeetsInT0 = o0.some(x => x.p.g !== 'MEETS');
          if (!hadNonMeetsInT0) continue;
          flippedRefs.push(r);
          byRef[r] = o1.map(x => ({ l: x.a, m: x.p.m }));
          for (const x of o1) {
            if (!own.includes(x.a)) own.push(x.a);
            if (x.p.m && !means.includes(x.p.m)) means.push(x.p.m);
          }
        }
        if (flippedRefs.length === 0) continue;

        const b7Key = `E-B7|${sd}|${n}`;
        const side: 'DEFENDER' | 'CHALLENGER' = sd === 'D' ? 'DEFENDER' : 'CHALLENGER';
        const sideW: 'defender' | 'challenger' = sd === 'D' ? 'defender' : 'challenger';
        const roundTag: 'CR' | 'DR' = `${rl}R` as 'CR' | 'DR';
        const hitObj: B7ScanHit = {
          sd,
          n,
          key: b7Key,
          refs: flippedRefs,
          byRef,
          verses: flippedRefs.map(r => r.replace(/\b[a-z]/g, x => x.toUpperCase())).join(', '),
          side,
          sideW,
          round: roundTag,
          line: targetLine,
          headerLine,
          seg: seg.trim(),
          entry: e,
          means,
          ac: own,
        };
        if (typeof skip === 'function' && skip(hitObj)) continue;

        const existing = outByKey.get(b7Key);
        if (existing) {
          let mergedAny = false;
          for (const r of flippedRefs) {
            if (!existing.b7.refs.includes(r)) {
              existing.b7.refs.push(r);
              mergedAny = true;
            }
          }
          for (const a of own) {
            if (!existing.lines.includes(a)) existing.lines.push(a);
            if (!existing.b7.ac.includes(a.slice(0, 900))) existing.b7.ac.push(a.slice(0, 900));
          }
          for (const m of means) {
            if (!existing.b7.means.includes(m.slice(0, 600))) existing.b7.means.push(m.slice(0, 600));
          }
          if (mergedAny) {
            existing.b7.verses = existing.b7.refs
              .map(r => r.replace(/\b[a-z]/g, x => x.toUpperCase()))
              .join(', ');
          }
          continue;
        }

        const V = flippedRefs.map(r => r.replace(/\b[a-z]/g, x => x.toUpperCase())).join(', ');
        const S = side === 'CHALLENGER' ? 'CHALLENGER ' : '';
        const hasEntry = Boolean(e.trim());
        const itemLive = B7_LIVE && hasEntry;
        const baseWhy = `THE SELF-CONTRADICTION RULE (E-B7, pkgEB7; ruling 421): your ${S}CONCEDED LINKS line counts premise ${n} UNEXHIBITED, and its listed PRESSED WITH witness ${V} now reads MEETS after send-back across every ANSWER CHECK line for the ${sideW}'s answer. Re-decide for yourself whether premise ${n} still stands UNEXHIBITED. PREMISE ${n}: ${hasEntry ? cut(e, 600) : '(list entry not read)'}. CHANGE TO your ${S}CONCEDED LINKS line without premise ${n} counted UNEXHIBITED, or CHANGE TO the ANSWER CHECK line graded MISSES or FAILS; or KEEP quoting >=6 words of the premise entry and >=6 words of the MEANS (${means[0] ? cut(means[0], 220) : 'given above'}) and saying how the two grounds differ.`;
        const b7Lines = headerLine && headerLine !== targetLine ? [headerLine, targetLine] : [targetLine];
        const item: B7DiffItem = {
          kind: 'SELF-CONTRADICTION',
          src: 'E-GATE B7',
          key: b7Key,
          lines: b7Lines.concat(own),
          live: itemLive,
          why: hasEntry ? baseWhy : `RECORD-ONLY (premise entry not read; pkgEB7): ${baseWhy}`,
          b7: {
            side,
            n,
            refs: flippedRefs,
            verses: V,
            round: roundTag,
            entry: e.slice(0, 1500),
            seg: seg.trim().slice(0, 600),
            means: means.map(x => x.slice(0, 600)),
            ac: own.map(a => a.slice(0, 900)),
          },
        };
        out.push(item);
        outByKey.set(b7Key, item);
      }
    }
  }

  return out;
}

/**
 * Wave AX (`BUG-R43-4` Part b, Commitment 5 consistency check, `Ruling 127` judge re-offer,
 * `Ruling 73` non-evicting `SOFT`): mechanically scan a judgment text against the round
 * premise lists (`DR2` / `CR3`) and return an `E-GATE B7` judge re-offer item for EVERY
 * counted `UNEXHIBITED` premise where 100% of its listed `PRESSED WITH:` verses have
 * `ANSWER CHECK` lines and every one of them reads `MEETS` (0 `MISSES`/`FAILS`).
 * The Enforcer never re-grades the premise; the judge always re-decides at Gate.
 */
export function b7ScanZeroUnmetPresses(
  T: string,
  R?: DebateRoundsMap | null,
  skip?: (c: B7ScanHit) => boolean,
): B7DiffItem[] {
  if (!R) return [];
  const ls = String(T || '')
    .split('\n')
    .map(l0 => l0.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, ''))
    .filter(l => l && !/^\[(?:AUDIT|EXTRACTOR)\b/.test(l));
  const acs = ls
    .filter(l => /^ANSWER CHECK:/.test(l))
    .map(a => ({ a, p: b7ParseAc(a) }))
    .filter((x): x is { a: string; p: NonNullable<ReturnType<typeof b7ParseAc>> } => x.p !== null);
  if (acs.length === 0) return [];

  const out: B7DiffItem[] = [];
  const seen = new Set<string>();
  const cut = (s: string, n: number): string => {
    const str = String(s || '');
    return str.length > n ? `${str.slice(0, n)} [...]` : str;
  };

  for (const { sd, rl, headerLine, entries } of collectConcededLinksPremiseLines(ls)) {
    for (const { n, seg, targetLine } of entries) {
      const pKey = `${sd}|${n}`;
      if (seen.has(pKey)) continue;
      seen.add(pKey);

      const e = b7EntryFor(R, sd, n) || '';
      const pressedRefs = b7PressedRefsFromEntry(e);
      if (pressedRefs.length === 0) continue;

      let allPressedMeets = true;
      const byRef: Record<string, Array<{ l: string; m: string }>> = {};
      const own: string[] = [];
      const means: string[] = [];

      for (const r of pressedRefs) {
        const matched = acs.filter(x => x.p.rl === rl && b7Refs(x.p.v).has(r));
        if (!matched.length || !matched.every(x => x.p.g === 'MEETS')) {
          allPressedMeets = false;
          break;
        }
        byRef[r] = matched.map(x => ({ l: x.a, m: x.p.m }));
        for (const x of matched) {
          if (!own.includes(x.a)) own.push(x.a);
          if (x.p.m && !means.includes(x.p.m)) means.push(x.p.m);
        }
      }
      if (!allPressedMeets) continue;

      const b7Key = `E-B7|${sd}|${n}`;
      const side: 'DEFENDER' | 'CHALLENGER' = sd === 'D' ? 'DEFENDER' : 'CHALLENGER';
      const sideW: 'defender' | 'challenger' = sd === 'D' ? 'defender' : 'challenger';
      const roundTag: 'CR' | 'DR' = `${rl}R` as 'CR' | 'DR';
      const V = pressedRefs.map(r => r.replace(/\b[a-z]/g, x => x.toUpperCase())).join(', ');
      const hitObj: B7ScanHit = {
        sd,
        n,
        key: b7Key,
        refs: pressedRefs,
        byRef,
        verses: V,
        side,
        sideW,
        round: roundTag,
        line: targetLine,
        headerLine,
        seg: seg.trim(),
        entry: e,
        means,
        ac: own,
      };
      if (typeof skip === 'function' && skip(hitObj)) continue;

      const S = side === 'CHALLENGER' ? 'CHALLENGER ' : '';
      const hasEntry = Boolean(e.trim());
      const itemLive = B7_LIVE && hasEntry;
      const baseWhy = `COMMITMENT 5 ZERO-UNMET-PRESS CHECK (E-B7, pkgEB7): your ${S}CONCEDED LINKS line counts premise ${n} UNEXHIBITED, yet 100% of its listed PRESSED WITH witnesses (${V}) read MEETS across every ANSWER CHECK line for the ${sideW}'s answer (0 MISSES/FAILS). Re-decide for yourself whether premise ${n} still stands UNEXHIBITED. PREMISE ${n}: ${hasEntry ? cut(e, 600) : '(list entry not read)'}. CHANGE TO your ${S}CONCEDED LINKS line without premise ${n} counted UNEXHIBITED, or CHANGE TO an ANSWER CHECK line graded MISSES or FAILS; or KEEP quoting >=6 words of the premise entry and >=6 words of the MEANS (${means[0] ? cut(means[0], 220) : 'given above'}) and saying why premise ${n} remains UNEXHIBITED despite all listed presses reading MEETS.`;
      const b7Lines = headerLine && headerLine !== targetLine ? [headerLine, targetLine] : [targetLine];
      out.push({
        kind: 'SELF-CONTRADICTION',
        src: 'E-GATE B7',
        key: b7Key,
        lines: b7Lines.concat(own),
        live: itemLive,
        why: hasEntry ? baseWhy : `RECORD-ONLY (premise entry not read; pkgEB7): ${baseWhy}`,
        b7: {
          side,
          n,
          refs: pressedRefs,
          verses: V,
          round: roundTag,
          entry: e.slice(0, 1500),
          seg: seg.trim().slice(0, 600),
          means: means.map(x => x.slice(0, 600)),
          ac: own.map(a => a.slice(0, 900)),
        },
      });
    }
  }
  return out;
}

/**
 * Rev 18 G1 (LIB[2495..2507]): evaluate an E-B7 cure answer (KEEP with 6+6 quotes,
 * CHANGE TO CONCEDED LINKS / ANSWER CHECK, or cured by same-reply change in ascending
 * numeric item order where last change wins per target key).
 */
export function b7Cure(
  it: { sid?: string; gid?: string; b7?: Partial<B7Metadata> & { nsgLocked?: boolean } },
  a: B7CureAnswer | null | undefined,
  others?: B7OtherChange[],
  bnsLocked?: boolean,
): B7CureResult {
  const p = it.b7 || {};
  const locked = Boolean(bnsLocked || p.nsgLocked);
  if (!a || a.ans === 'NO ANSWER') {
    return b7Result(false, 'no answer to the send-back');
  }

  let failWhy: string | null = null;
  if (a.ans === 'DIFFERENT_POINT') {
    // DEF-AM2-4(a): check DIFFERENT POINT quotes STRICTLY on `a.to` (NEVER `a.why`,
    // where `[L1]`/`[L3]` four-layer quotes would otherwise fail-open a bare `a.to`).
    const dpTo = String(a.to || '').trim();
    const dpQuotes = [
      ...dpTo.matchAll(/["\u201c]([^"\u201c\u201d]{4,240})["\u201d]/g),
    ].map(m => m[1].trim());
    const distinctQuotes = [
      ...new Set(dpQuotes.map(q => b7Norm(q)).filter(q => q.split(' ').filter(Boolean).length >= 2)),
    ];
    const q1 = b7Six(dpTo, p.entry || '');
    const q2 = (p.means || []).map(m => b7Six(dpTo, m)).find(Boolean) || null;
    if ((q1 && q2) || distinctQuotes.length >= 2) {
      return b7Result(
        true,
        q1 && q2
          ? `DIFFERENT POINT quoting the premise ("${q1}") and the press MEANS ("${q2}")`
          : `DIFFERENT POINT quoting distinct press and ground words (${distinctQuotes.length} distinct quotes)`,
      );
    }
    failWhy =
      'DIFFERENT POINT reply must quote the press words and the distinct ground words in the DIFFERENT POINT clause itself (for example: the press holds "<words>"; my ground uses "<other words>")';
  }

  if (a.ans === 'KEEP') {
    const q1 = b7Six(a.why, p.entry || '');
    const q2 = (p.means || []).map(m => b7Six(a.why, m)).find(Boolean) || null;
    if (q1 && q2) {
      return b7Result(true, `KEEP quoting the premise ("${q1}") and the press MEANS ("${q2}")`);
    }
    failWhy =
      'KEEP whose sentence does not quote both 6 words in a row of the premise entry and 6 words in a row of a MEANS' +
      (q1 ? ' (premise quoted, no MEANS)' : q2 ? ' (MEANS quoted, no premise)' : '');
  }

  if (a.ans === 'CHANGE') {
    const c = b7ChkTo(p, a.to, locked);
    if (c.ok) return b7Result(true, c.why);
    failWhy = c.why;
  }

  if (Array.isArray(others) && others.length) {
    const me = it.sid || it.gid || 'self';
    const ord = (x: { sid?: string; gid?: string }): number => {
      const m = String(x.sid || x.gid || '').match(/(\d+)/);
      return m ? Number(m[1]) : 1e9;
    };
    const eff = new Map<string, { sid: string; to: string; side?: 'DEFENDER' | 'CHALLENGER' }>();
    const selfArr: Array<{ sid: string; to: string; side?: 'DEFENDER' | 'CHALLENGER' }> =
      a.ans === 'CHANGE' && a.to ? [{ sid: me, to: a.to, side: p.side }] : [];
    const otherArr = others
      .filter((o): o is B7OtherChange & { to: string } => Boolean(o && o.to))
      .map(o => ({ sid: o.sid || o.gid || '', to: o.to, side: o.side }));
    const seq = selfArr.concat(otherArr).sort((x, y) => ord(x) - ord(y));
    for (const o of seq) {
      const k = b7ChKey(o.to);
      if (!k) continue;
      // Wave BA (`DEF-WBA-5`): bare `Premise <n>:` lines carry no side prefix, so never allow
      // an opposite-side or side-unattributed `Premise <n>:` change in `others` to collide or cure.
      if (k.startsWith('CL_PREM|')) {
        if (o.sid !== me && (!o.side || o.side !== p.side)) continue;
        eff.set(`${k}|${o.side || p.side || 'UNKNOWN'}`, o);
      } else {
        eff.set(k, o);
      }
    }
    for (const o of eff.values()) {
      if (o.sid === me) continue;
      const c = b7ChkTo(p, o.to, locked);
      if (c.ok) {
        return b7Result(true, `cured by same-reply change ${o.sid}: ${c.why}`);
      }
    }
  }

  return b7Result(
    false,
    failWhy || `the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on ${p.verses || 'the verse'}`,
  );
}

// ============================================================================
// Phase 4 Module 3 (Rev 41 LIB[532] & LIB[1548]): drvStripQ & cureRewrite __fixSV
// ============================================================================

const DRV_STRIP_Q_RE =
  /"[^"]*"|\u201c[^\u201d]*\u201d|(^|[\s(\[])['\u2018](?:[^'\u2018\u2019]|['\u2019](?=[A-Za-z]))*?['\u2019](?=$|[\s.,;:!?)\]])/g;

/**
 * Matches live Rev 41 `LIB[532]` `drvStripQ`: strips quoted strings (straight/curly double
 * and apostrophe-safe single quotes) before testing DRV_WORDS / K-G1 / K-G4 / K-G7.
 */
export function drvStripQ(s: unknown): string {
  return String(s || '').replace(/\\+"/g, '"').replace(DRV_STRIP_Q_RE, '$1 ');
}

export interface VerdictSummaryRewriteResult {
  text: string;
  changed: boolean;
  replacements: Array<[string, string]>;
}

/**
 * Matches live Rev 41 `LIB[1548]` `cureRewrite` `__fixSV` (`BUG-45081-3`):
 * rewrites stale top-of-reasoning verdict summary lines (e.g. `HELD -- ...`) to
 * `VERDICT SUMMARY: <newTag> (superseded original <oldTag> summary after send-back; see RESULT and KEYSTONE)`
 * whenever `originalTag !== finalTag`.
 */
export function rewriteVerdictSummary(
  text: string,
  originalTag: string | null | undefined,
  finalTag: string | null | undefined,
  hadSendBack = true,
): VerdictSummaryRewriteResult {
  const f0 = String(originalTag || '').trim().toUpperCase();
  const f1 = String(finalTag || '').trim().toUpperCase();
  if (!f0 || !f1 || f0 === f1) {
    return { text: String(text || ''), changed: false, replacements: [] };
  }
  const rx = new RegExp(`^[ \\t*_]*${f0}\\b[*_]*(?=\\s*(?:--|[:.]|\\(|\\u2014|\\u2013|\\s+[A-Z\\[]))`);
  const replacements: Array<[string, string]> = [];
  const reasonPhrase = hadSendBack ? 'after send-back' : 'on recompute';
  let changed = false;
  const out = String(text || '')
    .split('\n')
    .map(l => {
      if (rx.test(l) && !/^\s*VERDICT\s+SUMMARY\s*:/i.test(l)) {
        const nw = `VERDICT SUMMARY: ${f1} (superseded original ${f0.toLowerCase()} summary ${reasonPhrase}; see RESULT and KEYSTONE)`;
        replacements.push([l, nw]);
        changed = true;
        return nw;
      }
      return l;
    })
    .join('\n');
  return { text: changed ? out : String(text || ''), changed, replacements };
}

// ============================================================================
// Rev 45 Trims A, B, and D-d1 (LIB[514..519], LIB[1055..1056], Close Enforcer)
// ============================================================================

/**
 * Pure TypeScript mirror of live Rev 49 `LIB[513..514]` `ENF_STATUS` (100% key parity):
 * includes all LIVE (`LIB[513]`) and TRIAL (`LIB[514]`) keys plus `K-LYR`, `K-UNX-A`, `K-RECHK`.
 */
export const ENF_STATUS: Readonly<Record<string, 'LIVE' | 'TRIAL'>> = {
  // LIB[513] LIVE keys
  'K-B': 'LIVE',
  'K-C': 'LIVE',
  'K-G1': 'LIVE',
  'K-G3': 'LIVE',
  'K-G4': 'LIVE',
  'K-G6': 'LIVE',
  'K-G7': 'LIVE',
  'K-G8': 'LIVE',
  'K-N': 'LIVE',
  'K-S': 'LIVE',
  'K-SC': 'LIVE',
  'K-LYR': 'LIVE',
  'E-LAY': 'LIVE',
  // LIB[514] LIVE + TRIAL keys
  'K-LB': 'TRIAL',
  'K-G9': 'TRIAL',
  'K-G10': 'TRIAL',
  'K-G11': 'TRIAL',
  'K-V': 'LIVE',
  'K-S2': 'TRIAL',
  'K-LXX': 'TRIAL',
  'K-P': 'TRIAL',
  'K-F': 'LIVE',
  'K-FC': 'TRIAL',
  'K-FF': 'TRIAL',
  'K-UNX': 'TRIAL',
  'K-UNX-A': 'TRIAL',
  'K-RECHK': 'TRIAL',
  'K-R': 'TRIAL',
  'K-L2': 'TRIAL',
  'K-W': 'TRIAL',
  'K-S3': 'LIVE',
  'C4-RENUM': 'TRIAL',
  'C4-PRESS': 'TRIAL',
  'K-CON': 'LIVE',
  'K-CMT': 'TRIAL',
  'K-CMTL': 'TRIAL',
  'K-RUL': 'TRIAL',
  'K-KJV': 'TRIAL',
  'K-AG': 'TRIAL',
  'K-ML': 'TRIAL',
  'K-SU': 'LIVE',
  'K-SU-AC': 'TRIAL',
  'K-FCR3': 'LIVE',
  'K-U': 'LIVE',
  'K-K': 'TRIAL',
  'K-RUD': 'TRIAL',
  'K-GLS': 'TRIAL',
  'K-TALLY': 'LIVE',
  'K-AC-MISS': 'LIVE',
  'K-L4LEN': 'LIVE',
  'E-ACCON': 'LIVE',
  'K-DSS': 'LIVE',
  'E-DSS': 'LIVE',
  'K-CNT': 'TRIAL',
};

/**
 * Wave AI (`v0.45.0`) / Wave AJ (`W-AJ-4`) + 2026-12-23 Operator Ruling (`WALL-17177` / `WALL-17184`):
 * writer-based `[L4]` character caps:
 * - `L4_MAX_CHARS = 130` for enforcers, Final Oversight, and dashboard readers.
 * - `JUDGE_L4_MAX_CHARS = 240` for every Layer 4 a judge writes.
 */
export const L4_MAX_CHARS = 130;
export const JUDGE_L4_MAX_CHARS = 240;

/**
 * Wave AM Stage 2 (`#2`/`#22`/`#23` + Operator Item 1) + `WALL-17184` split:
 * single shared rule constants referenced across prompts, validators, and cap detectors.
 */
export const L4_MAX_CHARS_RULE = 'L4 field length MAX is 130 char.';
export const JUDGE_L4_MAX_CHARS_RULE = 'L4 field length MAX is 240 char.';
export const L3_MAX_VERSES_RULE = '[L3] MAX 6 verses.';
export const L4_LAYER_DEFINITION_RULE =
  `Layers 1 to 3 are there only to justify Layer 4. ${CHAPTER2_LAYER4_RULE_VERBATIM} The link is shown by the layers; it is not written inside the [L4] field. Layer 4 does not justify Layer 1. ${L4_MAX_CHARS_RULE}`;

/**
 * Strips trailing non-inference metadata footnotes from `[L4]` before measuring `L4_MAX_CHARS`
 * (e.g. `(Commitments 7, 8.)`, `- Witnesses answered in [CR4].`, `The witnesses were answered...`).
 */
export function stripL4TrailingMetaForLength(s: string): string {
  let out = String(s || '').trim();
  for (let i = 0; i < 4; i++) {
    const next = out
      .replace(/(?:\s*[-*\u2022]?\s*(?:Witnesses?\s+answered\s+in\s+\[[^\]]+\]|The\s+witnesses?\s+(?:were|was)\s+answered[^.\n]*)\.?)\s*$/i, '')
      .replace(/(?:\s*\(\s*Commitments?\s+[^)\n]{1,60}\)\.?)\s*$/i, '')
      .trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * Extracts `[L4]` / `DECIDES [L4]:` inference spans from a single judgment or cure line so
 * `K-L4LEN` (initial judgments) and `evaluateCureReply` measure the exact same `[L4]` text
 * against `L4_MAX_CHARS = 130`.
 */
export function extractLineL4Spans(line: string): Array<{ raw: string; measured: string }> {
  const clean = String(line || '')
    .replace(/[*_`]+/g, '')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'");
  const out: Array<{ raw: string; measured: string }> = [];
  const headRe = /(?:DECIDES\s+)?\[L4\]\s*:?\s*/gi;
  // Wave BC (`BUG-R51-2`): bound `[L4]` spans before any subsequent premise/ruling/header marker
  // (`Premise \d+:`, `;\s*Premise`, `RULING`, `CONCEDED LINKS`) so a multi-premise line like TS51
  // `1519 sol` `L17` can never match from Premise 3 across Premises 4 & 5 into another `[L1]`.
  const stopRe =
    /\s*(?:--|\u2014|\u2013)\s*(?:FROM|MEETS|WHY\s+IT\s+FAILS|POINT|GROUND|BASIS|CARRIED\s+BY|FAILS|ANSWER|PRESSED|MEANS|OPEN)\s*:|(?<=[.!?])\s+OPEN\s*:|\s*;\s*Premise\b|\s+Premise\s+\d+\s*:|\s+(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:|\s+RULING\s*(?:--|\u2014|\u2013|:)|\s*\||\s*\[L([1-4])\]/gi;
  let hm: RegExpExecArray | null;
  while ((hm = headRe.exec(clean)) !== null) {
    const beforeTag = clean.slice(0, hm.index);
    const tagLen = (hm[0].match(/^(?:DECIDES\s+)?\[L4\]/i)?.[0] || '[L4]').length;
    const afterTag = clean.slice(hm.index + tagLen);
    // Wave AM (`A1`): skip diagnostic `FLOATING [L4] CHECK:` / `FLOATING [L4]:` heading lines.
    // Wave BE (`BUG-TS52-3`): skip quoted `RULE:` lines (e.g. `RULE: Commitment 13 -- "... DECIDES [L4] ..."`).
    const lineStartIdx = beforeTag.lastIndexOf('\n') + 1;
    const lineEndIdx = clean.indexOf('\n', lineStartIdx);
    const curLineText = lineEndIdx >= 0 ? clean.slice(lineStartIdx, lineEndIdx) : clean.slice(lineStartIdx);
    if (/^\s*(?:[-\u2022]|\d+[.)])?\s*RULE\s*:/i.test(curLineText)) {
      continue;
    }
    const lineStartToTag = beforeTag.slice(lineStartIdx);
    if (/^\s*FLOATING\s*$/i.test(lineStartToTag) && (/^\s*:/.test(afterTag) || /^\s*CHECK\b/i.test(afterTag))) {
      continue;
    }
    // Wave AK v2/v3 (`WALL-15667 R1`, `WALL-15670`): when `[L4]` is immediately followed by trailing
    // punctuation (`/^[.,)\]]/`) or end-of-line, do NOT drop it silently -- extract the trailing-tagged
    // clause BEFORE `[L4]` back to the previous layer tag (`[L1]`..`[L4]`), `|`, `--`, `;`, field-label
    // `: `, or line start (NOT a sentence break `. `) so multi-sentence >130c steps ending in `... [L4].`
    // are measured in full and caught by `K-L4LEN`, while short clauses (Run 32 L17 `118c <= 130c`) pass
    // cleanly and bare tag lists are skipped.
    const afterTrim = afterTag.trimStart();
    if (!afterTrim || /^[,.)\]]/.test(afterTrim)) {
      if (!/^DECIDES\s+/i.test(hm[0]) && !isInlineProseL4Mention(beforeTag, afterTag)) {
        const isTrailingTagListOrProse =
          /(?:\[L[1-4]\]|[+/(]|\b(?:missing|lacks?|absent|no|without|requires?|labeled|labelled|named|called|marked|tagged|this|that|these|those|the|a|an|my|our|its|their|his|her))\s*$/i.test(
            beforeTag,
          );
        if (!isTrailingTagListOrProse) {
          // Wave AL (`W-AL-4` / `N1`): match ONLY known segment-start field labels before `: ` so
          // an arbitrary mid-sentence colon (`"... two points: first ..."`) inside a trailing `[L4].`
          // sentence never truncates or undercounts its true length.
          const delimRe =
            /(?:\[L[1-4]\]|\r?\n|\||(?:--|\u2014|\u2013)|;|(?:GROUND|DECIDES(?:\s*\[L4\])?|RULING|ANSWER|MEANS|STEP|FROM|WHY\s+IT\s+FAILS|POINT|CLAUSE|RESULT|KEYSTONE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CONCEDED\s+LINKS|CHALLENGER\s+CONCEDED\s+LINKS|RESTS\s+ON|AT\s+ISSUE|WHICH\s+HOLDS)\s*:\s+)/gi;
          let segStart = 0;
          let dm: RegExpExecArray | null;
          while ((dm = delimRe.exec(beforeTag)) !== null) {
            segStart = dm.index + dm[0].length;
          }
          const preRaw = beforeTag
            .slice(segStart)
            .replace(/^[\s:|;,-]+/, '')
            .replace(/[\s|;,-]+$/, '')
            .trim();
          const preWords = preRaw.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w));
          if (preWords.length >= 3 && !/^(?:--|[\u2014\u2013|;:,.\s])*$/.test(preRaw)) {
            const unquoted = preRaw.replace(/^["']+|["']+$/g, '').replace(/\s+/g, ' ').trim();
            const measured = stripL4TrailingMetaForLength(unquoted);
            if (measured) {
              out.push({ raw: preRaw, measured });
            }
          }
        }
      }
      continue;
    }
    if (!/^DECIDES\s+/i.test(hm[0]) && isInlineProseL4Mention(beforeTag, afterTag)) continue;
    const bodyStart = hm.index + hm[0].length;
    if (bodyStart >= clean.length) break;
    let body = '';
    let nextPos = bodyStart;
    if (clean[bodyStart] === '"' || clean[bodyStart] === "'") {
      const qExtracted = extractQuotedL4Prefix(clean, bodyStart);
      if (qExtracted) {
        body = qExtracted.inner;
        nextPos = qExtracted.nextPos;
      }
    }
    if (!body && nextPos === bodyStart) {
      const nlIdx = clean.indexOf('\n', bodyStart);
      let stopIdx = nlIdx === -1 ? clean.length : nlIdx;
      stopRe.lastIndex = bodyStart;
      let sm: RegExpExecArray | null;
      while ((sm = stopRe.exec(clean)) !== null && sm.index < stopIdx) {
        if (sm[1] === '4') {
          const innerTagPos = sm.index + sm[0].toUpperCase().indexOf('[L4]');
          const innerBefore = clean.slice(0, innerTagPos);
          const innerAfter = clean.slice(innerTagPos + 4);
          if (/^[,.)\]]/.test(innerAfter.trimStart()) || isInlineProseL4Mention(innerBefore, innerAfter)) {
            continue;
          }
        }
        stopIdx = sm.index;
        break;
      }
      body = clean.slice(bodyStart, stopIdx).trim();
      nextPos = stopIdx;
    }
    headRe.lastIndex = Math.max(headRe.lastIndex, nextPos);
    if (!body) continue;
    // Skip bare layer-list markers such as `LAYERS: [L1] ... [L4] -- BASIS:` where `[L4]` carries no inference words
    if (/^(?:--|[\u2014\u2013|;:,.\s])*$/.test(body)) continue;
    const trimmedBody = trimQuotedL4Segment(body).replace(/\s+/g, ' ').trim();
    const unquoted =
      trimmedBody.length >= 2 &&
      trimmedBody.startsWith("'") &&
      trimmedBody.endsWith("'") &&
      !trimmedBody.slice(1, -1).includes("'")
        ? trimmedBody.slice(1, -1).trim()
        : trimmedBody;
    const measured = stripL4TrailingMetaForLength(unquoted);
    if (measured) {
      out.push({ raw: body, measured });
    }
  }
  return out;
}

export interface CureRuleItemLike {
  rule?: string;
  status?: string;
  silent?: boolean;
  trial_skipped?: boolean;
  [key: string]: unknown;
}

/** Matches live `LIB[515]` `enfStatus`. */
export function enfStatus(rule: unknown): 'TRIAL' | 'LIVE' {
  return ENF_STATUS[String(rule || '')] === 'TRIAL' ? 'TRIAL' : 'LIVE';
}

/** Matches live `LIB[516]` `enfLive`. */
export function enfLive(item: CureRuleItemLike | null | undefined): boolean {
  return enfStatus(item && item.rule) === 'LIVE';
}

/** Matches live `LIB[517]` `enfSilent` (`trial_skipped` items are never counted silent). */
export function enfSilent(item: CureRuleItemLike | null | undefined): boolean {
  return Boolean(
    item &&
      item.silent === true &&
      item.trial_skipped !== true &&
      item.rule !== 'K-ML' &&
      item.rule !== 'K-SU' &&
      item.rule !== 'K-SU-AC' &&
      item.rule !== 'K-RUD' &&
      item.rule !== 'K-GLS',
  );
}

/**
 * Wave B (`WALL-14653` W1 `(a)`) + Wave M v2 (`WALL-15093 G6`) + Wave AW (`Ruling 73`):
 * non-evicting cure rules sent once to the judge and recorded without FUM re-ask or seat eviction.
 */
export const ANSWER_CHECK_CATCHALL_RE =
  /\b(?:all\s+other(?:\s+(?:ledger|pressed))?\s+witness(?:es)?|all\s+remaining(?:\s+(?:ledger|pressed)\s+witness(?:es)?)?|remaining\s+(?:ledger|pressed)\s+witness(?:es)?|other\s+(?:ledger|pressed)\s+witness(?:es)?|all\s+other\s+(?:ledger\s+)?verses?|all\s+remaining\s+(?:ledger\s+)?verses?)\b/i;

const AC_BOOK_ALIAS_CURE: Readonly<Record<string, string>> = {
  gen: 'genesis', ex: 'exodus', exod: 'exodus', lev: 'leviticus', num: 'numbers',
  deut: 'deuteronomy', dt: 'deuteronomy', josh: 'joshua', judg: 'judges',
  '1 sam': '1 samuel', '2 sam': '2 samuel', '1 kgs': '1 kings', '2 kgs': '2 kings',
  '1 chr': '1 chronicles', '2 chr': '2 chronicles', '1 chron': '1 chronicles', '2 chron': '2 chronicles',
  neh: 'nehemiah', est: 'esther', ps: 'psalms', psa: 'psalms', psalm: 'psalms',
  prov: 'proverbs', eccl: 'ecclesiastes', isa: 'isaiah', jer: 'jeremiah',
  lam: 'lamentations', ezek: 'ezekiel', dan: 'daniel', hos: 'hosea',
  matt: 'matthew', mt: 'matthew', mk: 'mark', lk: 'luke', jn: 'john',
  rom: 'romans', '1 cor': '1 corinthians', '2 cor': '2 corinthians',
  gal: 'galatians', eph: 'ephesians', phil: 'philippians', col: 'colossians',
  '1 thess': '1 thessalonians', '2 thess': '2 thessalonians',
  '1 tim': '1 timothy', '2 tim': '2 timothy', phlm: 'philemon',
  heb: 'hebrews', jas: 'james', '1 pet': '1 peter', '2 pet': '2 peter',
  '1 jn': '1 john', '2 jn': '2 john', '3 jn': '3 john', rev: 'revelation',
};

export function canonicalizeAnswerCheckRef(rawRef: string): string[] {
  const clean = String(rawRef || '')
    .replace(/[*_`[\]()]+/g, ' ')
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const m = clean.match(/^((?:[1-3]\s+)?[A-Za-z][A-Za-z\s]+?)\s+(\d{1,3}):(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?/);
  if (!m) return [];
  const rawBook = m[1].trim().toLowerCase().replace(/\s+/g, ' ');
  const book = AC_BOOK_ALIAS_CURE[rawBook] || rawBook;
  const ch = m[2];
  const v1 = Number(m[3]);
  const v2 = m[4] ? Number(m[4]) : v1;
  const keys: string[] = [`${book} ${ch}:${v1}`];
  if (Number.isInteger(v2) && v2 > v1 && v2 - v1 <= 20) {
    keys.push(`${book} ${ch}:${v1}-${v2}`);
    for (let v = v1 + 1; v <= v2; v++) keys.push(`${book} ${ch}:${v}`);
  }
  return keys;
}

export const SOFT_CURE_QUESTION_RULES: ReadonlySet<string> = new Set([
  'K-G6',
  'K-TALLY',
  'K-AC-MISS',
  'K-L4LEN',
  'K-FCR3',
  'K-G3',
  'K-G7',
  'K-G8',
  'K-V',
  'K-F',
  'K-S3',
  'K-CON',
  'K-SU',
  'K-N',
  'K-S',
  'E-ACCON',
  'K-DSS',
  'E-DSS',
]);

/**
 * Wave AW (`Ruling 73` Hard-Unusable-Only Eviction Allowlist):
 * explicit, auditable Group A.3 allowlist of live cure rules permitted to increment `drv_uncured`
 * and evict a judge seat. Strictly limited to substantive unfooted adverse `BROKEN` claims ONLY:
 * - `K-B`, `K-C`, `K-U`, `K-G1`, `K-G4`
 * - `K-SC` ONLY on `DEFENDER/CHALLENGER LINK BROKEN` or `KEYSTONE BROKEN` (NOT stale premise-card `RULING Premise`)
 * - `K-LYR` ONLY when tagging an unfooted adverse `BROKEN` / `WITHDRAWN` line (NOT `STANDS`/`ADVERSE-AC`/`ADVERSE-PREM`)
 * ALL mechanical, length (`K-L4LEN`), formatting, counting, and `TRIAL` rules return `false`.
 */
export const HARD_EVICTING_CURE_RULES: ReadonlySet<string> = new Set([
  'K-B',
  'K-C',
  'K-U',
  'K-G1',
  'K-G4',
  'K-SC',
  'K-LYR',
]);

export function isHardEvictingCureRule(item: CureRuleItemLike | null | undefined): boolean {
  if (!item || item.trial_skipped) return false;
  if (!enfLive(item)) return false;
  const r = String(item.rule || '').trim().toUpperCase();
  if (!HARD_EVICTING_CURE_RULES.has(r)) return false;
  if (r === 'K-SC') {
    const link = String((item as { link?: string }).link || '').trim();
    const why = String(item.why || '');
    const line = String(item.line || '').replace(/[*_`]+/g, '').trim();
    if (/^RULING\s+(?:DEFENDER|CHALLENGER)\s+Premise\s+\d+/i.test(link) || /\bspared\s+premise\b/i.test(why)) {
      return false;
    }
    return /\b(?:BROKEN|KEYSTONE)\b/i.test(`${link}\n${line}\n${why}`);
  }
  if (r === 'K-LYR') {
    const line = String(item.line || '').replace(/[*_`]+/g, '').trim();
    const why = String(item.why || '');
    if (
      /^ANSWER\s+CHECK\s*:/i.test(line) ||
      /^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:/i.test(line) ||
      /^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|CK|C\d+)\b[^\n]*\bSTANDS\b/i.test(line) ||
      /^RESULT\s*:\s*(?:\([^)]*\)\s*)?(?:HELD|UNDERDETERMINED|PARTIAL|DEFENDER\s+WINS|CHALLENGER\s+WINS)\b/i.test(line)
    ) {
      return false;
    }
    return /\b(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|BROKEN|WITHDRAWN)\b|^FORCED\b/i.test(`${line}\n${why}`);
  }
  return true;
}

/** Returns true for non-evicting cure items (all non-allowlisted LIVE cure rules + TRIAL rules). */
export function isSoftCureQuestion(item: CureRuleItemLike | null | undefined): boolean {
  if (!item) return false;
  const r = String(item.rule || '').trim().toUpperCase();
  if (SOFT_CURE_QUESTION_RULES.has(r)) return true;
  if (enfLive(item) && !isHardEvictingCureRule(item)) return true;
  return false;
}

/**
 * Wave AW (`Ruling 73` + Silent-TRIAL Trap Fix): counts ONLY uncured items on the Group A.3
 * `isHardEvictingCureRule` allowlist. Never counts `TRIAL` items (even if silent under
 * `cure_trial_resend=true`) and never counts stripped mechanical/length/counting rules (`K-L4LEN`, etc.).
 */
export function enfUncured(items: Array<CureRuleItemLike | null | undefined> | null | undefined): number {
  return (items || []).filter(
    x => Boolean(x && x.status !== 'CURED' && isHardEvictingCureRule(x)),
  ).length;
}

/**
 * Wave B (`v0.14.0`, `WALL-14653` W1 Check 1): counts distinct Commitment 6 VOID premises
 * and highest premise index on a side's `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` block
 * (handling both inline summaries and following bulleted `Premise N: VOID` lines).
 */
export function countVoidPremisesForSide(
  lines: string[],
  side: 'DEFENDER' | 'CHALLENGER',
): { voidCount: number; maxPremise: number } {
  const headRe =
    side === 'DEFENDER'
      ? /^CONCEDED\s+LINKS\s*:/i
      : /^CHALLENGER\s+CONCEDED\s+LINKS\s*:/i;
  const stopRe =
    /^(?:COLLISION\s+POINTS|ANSWER\s+CHECK|REFERENCE\s*:|RULING\b|OUT-OF-ROUND|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CONCEDED\s+LINKS|CHALLENGER\s+CONCEDED\s+LINKS|(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:|RESULT\s*:|CLAUSE\s*:|\[AUDIT)/i;
  const negVoidRe = /\b(?:not|none|no\s+premises?|neither|never)\s+(?:is\s+|are\s+|was\s+|were\s+|ruled\s+|marked\s+)?VOID\b|\bVOID\s*:\s*NONE\b/i;

  const headIdx = lines.findIndex(l => headRe.test(l.replace(/[*_`]+/g, '').trim()));
  const blockLines: string[] = [];
  if (headIdx >= 0) {
    blockLines.push(lines[headIdx]);
    for (let i = headIdx + 1; i < lines.length; i++) {
      const cl = lines[i].replace(/[*_`]+/g, '').trim();
      if (!cl || stopRe.test(cl)) break;
      if (/^(?:[-\u2022]|\d+[.)])?\s*Premise\s+\d+\b/i.test(cl)) {
        blockLines.push(lines[i]);
      } else {
        break;
      }
    }
  }
  const sideCardRe =
    side === 'CHALLENGER'
      ? /\bRULING\b[^\n]*\bCHALLENGER\b[^\n]*\bPremise\s+\d+\b/i
      : /\bRULING\b[^\n]*\bDEFENDER\b[^\n]*\bPremise\s+\d+\b/i;
  for (const raw of lines) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    if (sideCardRe.test(clean)) blockLines.push(raw);
  }
  if (!blockLines.length) return { voidCount: 0, maxPremise: 0 };

  const voidSet = new Set<number>();
  let maxPremise = 0;
  for (const raw of blockLines) {
    const clean = raw.replace(/[*_`]+/g, '');
    for (const pm of clean.matchAll(/\bPremises?\s+(\d+)(?:\s*(?:-|to|through|\u2013)\s*(\d+))?/gi)) {
      const a = Number(pm[1]);
      const b = pm[2] ? Number(pm[2]) : a;
      if (a > maxPremise) maxPremise = a;
      if (b > maxPremise) maxPremise = b;
    }
    for (const tm of clean.matchAll(/\b(?:of|total|all|out\s+of)\s+(\d{1,2})\s+(?:listed\s+|charged\s+)?premises?\b/gi)) {
      const n = Number(tm[1]);
      if (n > maxPremise) maxPremise = n;
    }
    for (const seg of clean.split(/(?=\bPremise\s+\d+\b)/i)) {
      if (!/\bVOID\b/.test(seg) || negVoidRe.test(seg)) continue;
      const vm = seg.match(
        /\bPremise\s+(\d+)\b(?:\s*\([^)\n]*\))?\s*(?::|--|\u2014|\u2013|\bis\b|\bruled\b|\bmarked\b|\bgraded\b)?\s*(?:is\s+|ruled\s+|marked\s+|graded\s+)?\bVOID\b/i,
      );
      if (vm) voidSet.add(Number(vm[1]));
    }
  }
  return { voidCount: voidSet.size, maxPremise };
}

/**
 * Wave B (`v0.14.0`, tightened W4 `N4`): computes effective countable premise denominator
 * `L_eff = L_raw - void_count` without double-subtracting when the judge already wrote the
 * post-VOID denominator (`L_written <= total - voidCount`), and clamps partial subtractions
 * (`L_written < total`) to `total - voidCount` so `L_eff` never double-subtracts.
 */
export function computeEffectivePremiseDenominator(
  statedL: number | null,
  voidCount: number,
  maxPremise = 0,
): number | null {
  if (statedL === null || !Number.isFinite(statedL)) return null;
  if (voidCount <= 0) return statedL;
  if (maxPremise > 0) {
    const netTotal = Math.max(0, maxPremise - voidCount);
    if (statedL <= netTotal) return statedL;
    if (statedL < maxPremise) return netTotal;
  }
  return Math.max(0, statedL - voidCount);
}

/** Matches live `LIB[519]` `enfTrialWhy`. */
export function enfTrialWhy(item: CureRuleItemLike | null | undefined, why?: string): string {
  const base = enfLive(item)
    ? String(why || '')
    : item && item.trial_skipped
      ? 'TRIAL rule (skipped LLM cure under cure_trial_resend=false; it removes no seat)'
      : enfSilent(item)
        ? 'TRIAL rule (no written response; recorded only, it removes no seat)'
        : 'TRIAL rule (recorded and answered; it removes no seat)';
  if (enfLive(item)) return base;
  return base + (why ? ': ' + why : '');
}

export interface FilterCureItemsResult<T extends CureRuleItemLike> {
  liveItems: T[];
  allItems: T[];
  skipLlm: boolean;
  trialOnlySkip: boolean;
  strippedCount: number;
}

/**
 * Pure TypeScript port of Rev 45 Trim A (`LIB[3333..3346]` + `Cure Build`):
 * when `cureTrialResend` is false (default), strips `!enfLive(x)` TRIAL items from
 * the LLM Cure prompt and tags them `trial_skipped: true` on `allItems` for audit
 * logging, setting `skipLlm: true` + `trialOnlySkip: true` when zero LIVE items remain.
 */
export function filterCurePromptItems<T extends CureRuleItemLike>(
  items: T[] | null | undefined,
  cureTrialResend = false,
): FilterCureItemsResult<T> {
  const list = Array.isArray(items) ? items : [];
  if (cureTrialResend) {
    const cloned = list.map(x => ({ ...x }));
    return {
      liveItems: cloned,
      allItems: cloned,
      skipLlm: cloned.length === 0,
      trialOnlySkip: false,
      strippedCount: 0,
    };
  }
  const allItems: T[] = [];
  const liveItems: T[] = [];
  let strippedCount = 0;
  for (const x of list) {
    if (enfLive(x)) {
      const copy = { ...x };
      allItems.push(copy);
      liveItems.push(copy);
    } else {
      const copy = { ...x, trial_skipped: true };
      allItems.push(copy);
      strippedCount++;
    }
  }
  return {
    liveItems,
    allItems,
    skipLlm: liveItems.length === 0,
    trialOnlySkip: list.length > 0 && liveItems.length === 0,
    strippedCount,
  };
}

export interface TrialSkippedCureVerdict {
  handled: boolean;
  status?: 'UNCURED';
  why?: string;
  response_line?: null;
  trial_skipped?: true;
  silent?: false;
}

/**
 * Pure TypeScript port of Rev 45 Trim A `LIB[1056]` short-circuit + Wave Q (`BUG-TS14-11`):
 * prevents mixed LIVE+TRIAL cure replies from marking stripped TRIAL items `silent: true`
 * (which would trigger `enfSilent`, `drv_uncured++`, and FUM re-calls), while reporting
 * the actual enforced K- defect count on that seat instead of hardcoding `0`.
 */
export function evaluateTrialSkippedCureItem(
  item: CureRuleItemLike | null | undefined,
  cureTrialResend = false,
  enforcedLiveCount?: number,
): TrialSkippedCureVerdict {
  if (!cureTrialResend && item && item.trial_skipped === true) {
    const detail =
      typeof enforcedLiveCount === 'number' && Number.isFinite(enforcedLiveCount)
        ? enforcedLiveCount === 0
          ? '0 enforced K- defects'
          : `${enforcedLiveCount} enforced K- defect${enforcedLiveCount === 1 ? '' : 's'} on seat`
        : 'trial item excluded';
    return {
      handled: true,
      status: 'UNCURED',
      why: `skipped LLM cure under cure_trial_resend=false (${detail})`,
      response_line: null,
      trial_skipped: true,
      silent: false,
    };
  }
  return { handled: false };
}

/**
 * Pure TypeScript port of Rev 45 Trim D-d1 `Enforcer Build` / `Alt Judge Enforcer Build` /
 * `R2 Alt Judge Enforcer Build`: keeps only `K-S3` (and `enfLive`) rows so demoted `K-W` /
 * `K-CMT` rows never trigger paid Judge Enforcer LLM calls.
 */
export function filterEnforcerFollowupRows<T extends CureRuleItemLike>(rows: T[] | null | undefined): T[] {
  return (rows || []).filter(r => Boolean(r && r.rule === 'K-S3' && enfLive(r)));
}

export interface CloseEnforcerGateResult {
  cec_skip: boolean;
  why: string;
  run_token: unknown;
}

export interface CloseEnforcerSkippedRecord {
  cec: {
    skipped: true;
    why: string;
    confirmed: unknown[];
    rows: unknown[];
    no_answer: unknown[];
    errors: unknown[];
  };
  cec_log: Array<{
    run_token: unknown;
    item: 'SKIPPED';
    rule: 'E-CLOSECON';
    cure_status: 'NOT CHECKED';
    cure_reason: string;
  }>;
}

/**
 * Pure TypeScript port of Rev 45 v2 (`Close Enforcer Build` + `Close Enforcer Record` L44):
 * Trim B was dropped in Rev 45 v2 (`WALL-14391`), so `E-CLOSECON` stays enabled by default
 * (`close_enforcer_llm !== false`). When explicitly disabled (`close_enforcer_llm === false`),
 * returns `cec_skip: true` with a non-null `skipped: true` record compatible with all downstream consumers.
 */
export function evaluateCloseEnforcerGate(
  initSeats?: { close_enforcer_llm?: boolean; run_token?: unknown } | null,
): CloseEnforcerGateResult {
  const rt = initSeats ? (initSeats.run_token ?? null) : null;
  if (initSeats && initSeats.close_enforcer_llm === false) {
    return {
      cec_skip: true,
      why: 'disabled by explicit close_enforcer_llm=false flag',
      run_token: rt,
    };
  }
  return { cec_skip: false, why: '', run_token: rt };
}

export function buildCloseEnforcerSkippedRecord(
  runToken: unknown,
  why = 'disabled by explicit close_enforcer_llm=false flag',
): CloseEnforcerSkippedRecord {
  return {
    cec: {
      skipped: true,
      why,
      confirmed: [],
      rows: [],
      no_answer: [],
      errors: [],
    },
    cec_log: [
      {
        run_token: runToken ?? null,
        item: 'SKIPPED',
        rule: 'E-CLOSECON',
        cure_status: 'NOT CHECKED',
        cure_reason: why,
      },
    ],
  };
}

// ============================================================================
// Rev 46 Parity (BUG-45606-3): Close Enforcer Prior-Round (R2/R3) Guard
// ============================================================================

export interface PriorRoundCheckResult {
  prior: boolean;
  matched_gram: string | null;
  verdict_note: string;
}

export interface PriorRoundCheckOptions {
  earlierRound?: string | null;
  earlierQuote?: string | null;
  kjvRounds?: Array<string | null | undefined>;
}

const P8_WITHDRAW_OR_NEG_RE =
  /\b(?:withdraw|withdrew|withdrawn|drop|dropped|narrow|narrowed|concede|conceded|give\s+up|gave\s+up|retract|retracted|no\s+longer|not|never|nor|neither|cannot|without|none|nothing|denies|denied|deny)\b/i;

const P8_NEG_POLARITY_RE =
  /\b(?:not|never|nor|neither|no\s+longer|cannot|can't|won't|didn't|doesn't|isn't|aren't|wasn't|weren't|without|none|nothing|denies|denied|deny|forbids|forbid|excludes|exclude|false|cannot\s+be)\b/i;

const P8_STOPWORDS = new Set([
  'that', 'this', 'with', 'from', 'into', 'onto', 'upon', 'within', 'without',
  'according', 'about', 'after', 'before', 'between', 'through', 'under', 'over',
  'have', 'been', 'being', 'will', 'shall', 'would', 'should', 'could', 'their',
  'there', 'these', 'those', 'which', 'where', 'when', 'what', 'while', 'whose',
  'whom', 'also', 'only', 'even', 'more', 'most', 'such', 'than', 'then', 'them',
  'they', 'your', 'ours', 'were',
]);

const INLINE_REF_RE =
  /(?:(?:in|at|from|of|per|see|cf\.?)\s+)?(?:[1-3]\s+)?[A-Za-z]{2,15}\.?\s+\d+:\d+(?:-\d+)?/gi;

function p8StripPreamble(raw: string): string {
  let s = String(raw || '').trim();
  const chainIdx = s.search(/\bthe\s+chain\s+is\s+that\b/i);
  if (chainIdx >= 0) {
    s = s.slice(chainIdx + 'the chain is that'.length).trim();
  }
  s = s
    .replace(/^\s*\[L[1-4]\]\s*/i, '')
    .replace(/^\s*[DC]\d+\s+NARROWED\s+TO\s*:\s*/i, '')
    .trim();
  return s;
}

function p8StripLongQuotes(s: string): string {
  return String(s || '').replace(/["\u201c]([^"\u201d]+)["\u201d]/g, (full, inner) => {
    const wc = b7Norm(inner).split(' ').filter(Boolean).length;
    return wc >= 6 ? ' ' : full;
  });
}

function p8ExtractLongQuotes(rounds: Array<string | null | undefined>): string[] {
  const quotes: string[] = [];
  for (const r of rounds || []) {
    if (!r) continue;
    for (const m of String(r).matchAll(/["\u201c]([^"\u201d]+)["\u201d]/g)) {
      const n = b7Norm(m[1]);
      if (n.split(' ').filter(Boolean).length >= 6) quotes.push(` ${n} `);
    }
  }
  return quotes;
}

function p8HasNeg(s: string): boolean {
  return P8_NEG_POLARITY_RE.test(String(s || ''));
}

/**
 * Pure TypeScript port of Rev 46 `BUG-45606-3` + Rev 48 `REV48-NEW45733-1` Part 2 (P8 guarded 8-word-run):
 * 1. Runs all 3 Rev 46 whole-claim checks (`fullNorm`, `coreNorm`, `refStrippedClaim`).
 * 2. Runs the P8 guarded 8+ consecutive normalized-word run scan against own-prose non-`[L1]`/`[L3]`
 *    sentences in `R2`/`R3`, guarded by:
 *    - R2-withdrawal skip when `earlierRound` is R3 and `earlierQuote` contains a withdrawal/negation;
 *    - stripping >=6-word KJV quotes and excluding any 8-word run inside speaker's `R1..R3` KJV quotes;
 *    - matching negation polarity (`hasNeg(sent) === hasNeg(cqWork)`);
 *    - `>= 30%` run coverage (`best / runWs.length >= 0.30`) and `>= 50%` token containment in the same prior sentence.
 */
export function checkCloseClaimInPriorRounds(
  closingClaim: unknown,
  priorRounds: Array<string | null | undefined>,
  opts?: PriorRoundCheckOptions,
): PriorRoundCheckResult {
  const stripped = String(closingClaim || '')
    .replace(/^[\s\S]*?--\s*SUPPORTS\s*:\s*/i, '')
    .trim();
  const fullNorm = b7Norm(stripped);
  const fullWords = fullNorm.split(' ').filter(Boolean);
  if (fullWords.length < 3) {
    return { prior: false, matched_gram: null, verdict_note: 'claim too short for prior-round match' };
  }

  // Strip optional trailing verse-reference tails (e.g. ", Luke 1:15 with Luke 1:13." or "(Luke 1:15).")
  const withoutTrailingRefs = stripped
    .replace(/\s*\([^)]*\d+:\d+[^)]*\)\s*[.!?]*\s*$/g, '')
    .replace(
      /\s*[,;]\s*(?:(?:cf\.?|see|and|with)\s+)*(?:[1-3]\s+)?[A-Za-z]{2,15}\.?\s+\d+:\d+(?:-\d+)?(?:\s*(?:,|;|and|with|cf\.?)\s*(?:[1-3]\s+)?[A-Za-z]{2,15}\.?\s+\d+:\d+(?:-\d+)?)*\s*[.!?]*\s*$/i,
      '',
    )
    .trim();
  const coreNorm = b7Norm(withoutTrailingRefs);
  const coreWords = coreNorm.split(' ').filter(Boolean);

  // R2-withdrawal guard: when earlierRound is R3 and earlierQuote contains explicit withdrawal/negation,
  // exclude R2 (priorRounds[0] when >= 2 rounds are passed) from R2-reclaim suppression.
  const er = String(opts?.earlierRound || '').trim().toUpperCase();
  const eq = String(opts?.earlierQuote || '');
  const skipR2 =
    /[3]$/.test(er) &&
    P8_WITHDRAW_OR_NEG_RE.test(eq) &&
    Array.isArray(priorRounds) &&
    priorRounds.length >= 2;
  const activePriorRounds = skipR2 ? priorRounds.slice(1) : (priorRounds || []);

  const priorHay = ` ${b7Norm(activePriorRounds.filter(Boolean).join(' '))} `;
  if (priorHay.includes(` ${fullNorm} `)) {
    return {
      prior: true,
      matched_gram: fullNorm,
      verdict_note: 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)',
    };
  }
  if (coreWords.length >= 3 && coreNorm !== fullNorm && priorHay.includes(` ${coreNorm} `)) {
    return {
      prior: true,
      matched_gram: coreNorm,
      verdict_note: 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)',
    };
  }

  const refStrippedClaim = b7Norm(withoutTrailingRefs.replace(INLINE_REF_RE, ' '));
  const refStrippedWords = refStrippedClaim.split(' ').filter(Boolean);
  if (refStrippedWords.length >= 4) {
    const refStrippedPrior = ` ${b7Norm(activePriorRounds.filter(Boolean).join(' ').replace(INLINE_REF_RE, ' '))} `;
    if (refStrippedPrior.includes(` ${refStrippedClaim} `)) {
      return {
        prior: true,
        matched_gram: refStrippedClaim,
        verdict_note: 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)',
      };
    }
  }

  // P8 guarded 8+ word-run restatement detection (REV48-NEW45733-1 Part 2)
  const cqWork = p8StripPreamble(stripped);
  const cqClean = p8StripLongQuotes(cqWork)
    .replace(/\s*\([^)]*\d+:\d+[^)]*\)/g, ' ')
    .replace(INLINE_REF_RE, ' ');
  const runWs = b7Norm(cqClean).split(' ').filter(Boolean);
  if (runWs.length >= 8) {
    const cqPol = p8HasNeg(cqWork);
    const kjvQ = p8ExtractLongQuotes(opts?.kjvRounds || priorRounds || []);
    const runWordSet = new Set(runWs);

    for (const rText of activePriorRounds) {
      if (!rText) continue;
      for (const rawLine of String(rText).split(/\r?\n/)) {
        const lineTrim = rawLine.trim();
        if (!lineTrim || /^[\s>*_-]*\[L[13]\]/i.test(lineTrim)) continue;
        // Split own-prose line into sentence-like segments
        const sents = lineTrim.split(/(?<=[.!?])\s+|\n+/);
        for (const sent of sents) {
          if (!sent || sent.length < 25) continue;
          if (p8HasNeg(sent) !== cqPol) continue;
          const sentNorm = ` ${b7Norm(p8StripLongQuotes(sent).replace(INLINE_REF_RE, ' '))} `;
          const sentTokens = new Set(sentNorm.trim().split(' ').filter(Boolean));
          if (sentTokens.size < 8) continue;

          // Find longest consecutive run of `runWs` words in `sentNorm` that is NOT inside `kjvQ`
          let bestLen = 0;
          let bestSub = '';
          for (let i = 0; i + 8 <= runWs.length; i++) {
            const sub8 = runWs.slice(i, i + 8).join(' ');
            if (sub8.length < 25) continue;
            if (!sentNorm.includes(` ${sub8} `)) continue;
            if (kjvQ.some(q => q.includes(` ${sub8} `))) continue;
            let k = 8;
            let sub = sub8;
            while (i + k < runWs.length) {
              const cand = runWs.slice(i, i + k + 1).join(' ');
              if (!sentNorm.includes(` ${cand} `)) break;
              if (kjvQ.some(q => q.includes(` ${cand} `))) break;
              sub = cand;
              k++;
            }
            if (k > bestLen) {
              bestLen = k;
              bestSub = sub;
            }
          }
          if (bestLen >= 8 && bestLen / runWs.length >= 0.3) {
            let hitTok = 0;
            let contentTotal = 0;
            let contentHit = 0;
            for (const w of runWordSet) {
              const inSent = sentTokens.has(w);
              if (inSent) hitTok++;
              if (w.length >= 4 && !P8_STOPWORDS.has(w)) {
                contentTotal++;
                if (inSent) contentHit++;
              }
            }
            if (
              hitTok / runWordSet.size >= 0.5 &&
              (contentTotal === 0 || contentHit / contentTotal >= 0.6)
            ) {
              return {
                prior: true,
                matched_gram: bestSub,
                verdict_note: 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)',
              };
            }
          }
        }
      }
    }
  }

  return { prior: false, matched_gram: null, verdict_note: 'CONFIRMED (new in closing round)' };
}

export interface CloseEnforcerCandidateLike {
  id: string;
  kind: string;
  side: 'DEFENDER' | 'CHALLENGER' | string;
  n?: string;
  vkey?: string;
}

export interface CloseEnforcerRowLike {
  id: string;
  side?: 'DEFENDER' | 'CHALLENGER' | string;
  status: string;
  earlier_round?: string;
  earlier_q?: string;
  closing_q?: string;
  verse?: string;
  note?: string;
}

/**
 * Pure TypeScript port of Rev 48 `REV48-NEW45733-1` Part 1 (`Close Enforcer Record` after L108):
 * routes any surviving `CONFIRMED` finding on a `VERSE`-kind candidate to the `REVERSED`
 * disregard path (never auto-breaking a link via `pkgCEC`), applying the `earlier_round` 1..3
 * and optional `pkgOVS` (`revOther`) guards. Non-`VERSE` candidates stay untouched.
 */
export function routeVerseConfirmedToReversed<T extends CloseEnforcerRowLike>(
  rows: T[],
  cands: CloseEnforcerCandidateLike[],
  opts?: {
    revOther?: (vkey: string | undefined, quote: string | undefined, roundTexts: string[]) => boolean;
    rounds?: DebateRoundsMap;
  },
): T[] {
  const sidePrefix: Record<string, 'CR' | 'DR'> = { DEFENDER: 'CR', CHALLENGER: 'DR' };
  const rounds = opts?.rounds || {};
  return (rows || []).map(orig => {
    const row = { ...orig };
    if (row.status !== 'CONFIRMED' || !row.side) return row;
    const cd = (cands || []).find(
      c => c.id === row.id && c.kind === 'VERSE' && c.side === row.side,
    );
    if (!cd) return row;
    const P = sidePrefix[String(row.side).toUpperCase()];
    if (!P) return row;
    const er = String(row.earlier_round || '').toUpperCase();
    const failures: string[] = [];
    if (!(er.startsWith(P) && /[123]$/.test(er))) {
      failures.push(
        `the earlier round ${row.earlier_round || ''} is not one of the ${String(row.side).toLowerCase()}'s rounds 1 to 3`,
      );
    }
    if (!failures.length && opts?.revOther) {
      const r4 = String(rounds[`${P}4` as keyof DebateRoundsMap] || '');
      const r123 = [1, 2, 3].map(n => String(rounds[`${P}${n}` as keyof DebateRoundsMap] || ''));
      if (
        opts.revOther(cd.vkey, row.closing_q, [r4]) ||
        opts.revOther(cd.vkey, row.earlier_q, r123)
      ) {
        failures.push(`a quotation stands under another verse than ${cd.n || ''} (pkgOVS)`);
      }
    }
    row.verse = cd.n;
    if (failures.length) {
      row.status = 'NOT REVERSED (form)';
      row.note = (row.note ? `${row.note}; ` : '') + failures.join('; ');
    } else {
      row.status = 'REVERSED';
      row.note =
        (row.note ? `${row.note}; ` : '') +
        'VERSE candidate CONFIRMED routed to REVERSED disregard path (REV48-NEW45733-1 Part 1)';
    }
    return row;
  });
}

// ============================================================================
// Rev 46 WALL-14431 Parity: K-SU Split, mlsHasComp, Item 3b K-FCR3, R46-1/R46-2
// ============================================================================

/**
 * Pure TypeScript port of Rev 46 `WALL-14431` `Repair 2b` (`LIB[2277]`):
 * promotes `K-SU` to `LIVE` on deciding lines (`WHICH HOLDS` and `D<i> vs C<j>`
 * collision/FORCED/LINK BROKEN lines) while routing `ANSWER CHECK`, `RESULT`, and `KEYSTONE`
 * to `K-SU-AC` (`TRIAL`, never sent to cure under Trim A).
 */
export function classifyKsuRule(label: unknown): 'K-SU' | 'K-SU-AC' {
  const norm = String(label || '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (norm === 'WHICH HOLDS' || /^D\d+\s+VS\s+C\d+$/i.test(norm)) {
    return 'K-SU';
  }
  return 'K-SU-AC';
}

export interface KsuSentenceUnit {
  b: string;
  c: number;
  v1: number;
  v2: number;
  a: number;
  z: number;
}

function mlsFoldText(s: unknown): string {
  return (
    ' ' +
    String(s == null ? '' : s)
      .toLowerCase()
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() +
    ' '
  );
}

/**
 * Pure TypeScript port of Rev 46 `mlsHasComp` (`LIB[2277]`, `id=54899` attribution hardening):
 * verifies whether `roundText` actually cites or quotes (>= 6 consecutive words) a companion
 * verse of sentence unit `unit` (`[a..z]` outside `[v1..v2]`).
 */
export function hasKsuCompanionInRound(
  roundText: unknown,
  unit: KsuSentenceUnit,
  verseMap?: Record<string, string> | null,
): boolean {
  const text = String(roundText || '');
  const companions: number[] = [];
  for (let v = unit.a; v <= unit.z; v++) {
    if (v < unit.v1 || v > unit.v2) companions.push(v);
  }
  if (companions.length === 0) return false;

  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const bookPat = /^Psalms?$/i.test(unit.b) ? 'Psalms?' : esc(unit.b);
  const refRe = new RegExp(`\\b${bookPat}\\.?\\s+${unit.c}:(\\d+)(?:\\s*[-\\u2013]\\s*(\\d+))?`, 'g');
  for (const m of text.matchAll(refRe)) {
    const a = Number(m[1]);
    const z = m[2] ? Number(m[2]) : a;
    if (a === z && companions.includes(a)) return true;
    if (a === unit.a && z === unit.z) return true;
  }

  if (verseMap) {
    const folded = mlsFoldText(text);
    for (const v of companions) {
      const vt = verseMap[`${unit.b}|${unit.c}|${v}`];
      if (!vt) continue;
      const words = mlsFoldText(vt).trim().split(' ').filter(Boolean);
      for (let i = 0; i + 6 <= words.length; i++) {
        if (folded.includes(` ${words.slice(i, i + 6).join(' ')} `)) return true;
      }
    }
  }
  return false;
}

/** Formats the hardened `K-SU` attribution sentence (`LIB[2277]`, `id=54899`). */
export function buildKsuAttributionSentence(
  preferredRound: string | null | undefined,
  rounds: Record<string, string | undefined>,
  unit: KsuSentenceUnit,
  verseMap?: Record<string, string> | null,
): { round: string | null; sentence: string } {
  const pref = preferredRound ? preferredRound.toUpperCase() : '';
  if (pref && typeof rounds[pref] === 'string' && hasKsuCompanionInRound(rounds[pref], unit, verseMap)) {
    return { round: pref, sentence: `The answer [${pref}] reads them together.` };
  }
  const found = Object.keys(rounds).find(
    k => typeof rounds[k] === 'string' && hasKsuCompanionInRound(rounds[k], unit, verseMap),
  );
  if (found) {
    return { round: found, sentence: `The answer [${found}] reads them together.` };
  }
  return { round: null, sentence: 'Read with its full sentence in the KJV.' };
}

export interface KsuFcr3Finding {
  rule: 'K-FCR3';
  status_class: 'LIVE';
  pair: string;
  round3: 'CR3' | 'DR3';
  round4: 'CR4' | 'DR4';
  ref: string;
  r4_head: string;
}

/**
 * Pure TypeScript port of Rev 46 `WALL-14431` `Item 3b` promoted to `LIVE` in Rev 48 (`K-FCR3`):
 * flags any `FORCED` line quoting only a Round 3 `ANSWER [CR3]`/`[DR3]` when the same side's
 * Round 4 (`CR4`/`DR4`) holds an `ANSWER:` block for the same verse and link.
 */
export function scanForcedR3WhenR4Answers(
  judgeText: unknown,
  rounds: DebateRoundsMap,
): KsuFcr3Finding[] {
  const out: KsuFcr3Finding[] = [];
  const forcedRe =
    /^\s*(?:[-*\u2022]|\d+[.)])?\s*FORCED(?:\s*\([^)]*\))?\s*:\s*(D\d+\s+vs\.?\s+C\d+)\b[\s\S]*?ANSWER\s*[\[(]\s*(CR3|DR3)\s*[\])][\s\S]*?GROUND\s*:\s*(?:[\[(]\s*L1\s*[\])]\s*)?((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)*\.?\s+\d+:\d+(?:\s*[-\u2013]\s*\d+)?)/i;
  const ansRe =
    /^[\s>*_#-]*ANSWER\s*:\s*(?:In\s+)?((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)*\.?\s+\d+:\d+(?:\s*[-\u2013]\s*\d+)?)([^\n]*)/i;
  const parseRefSpan = (r: string): { b: string; c: number; v1: number; v2: number; norm: string } | null => {
    const norm = r.replace(/^Psalm\s+(?=\d)/i, 'Psalms ').replace(/\.\s+/g, ' ').replace(/\s+/g, ' ').trim();
    const pm = norm.match(/^((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)*)\s+(\d+):(\d+)(?:\s*[-\u2013]\s*(\d+))?$/);
    if (!pm) return null;
    const v1 = Number(pm[3]);
    const v2 = pm[4] ? Number(pm[4]) : v1;
    return { b: pm[1], c: Number(pm[2]), v1, v2: v2 >= v1 ? v2 : v1, norm };
  };

  for (const raw of String(judgeText || '').replace(/\\n/g, '\n').split(/\r?\n/)) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const m = clean.match(forcedRe);
    if (!m) continue;
    const pair = m[1].replace(/\s+vs\.?\s+/i, ' vs ').replace(/^d/i, 'D').replace(/c(\d+)$/i, 'C$1');
    const round3 = m[2].toUpperCase() as 'CR3' | 'DR3';
    const round4: 'CR4' | 'DR4' = round3 === 'CR3' ? 'CR4' : 'DR4';
    const gSpan = parseRefSpan(m[3]);
    if (!gSpan) continue;
    const r4Text = rounds[round4];
    if (typeof r4Text !== 'string' || !r4Text.trim()) continue;

    const sideLink = round3 === 'CR3' ? pair.split(' vs ')[0] : pair.split(' vs ')[1];
    const sideNum = sideLink.replace(/^[DC]/i, '');
    const linkRx = new RegExp(`(?:\\b${sideLink}\\b|\\bLINK\\s+${sideNum}\\b)`, 'i');

    for (const r4Line of r4Text.split(/\r?\n/)) {
      const c4 = r4Line.replace(/[*_`]+/g, '').trim();
      const am = c4.match(ansRe);
      if (!am) continue;
      const aSpan = parseRefSpan(am[1]);
      if (!aSpan) continue;
      if (aSpan.b !== gSpan.b || aSpan.c !== gSpan.c || aSpan.v2 < gSpan.v1 || aSpan.v1 > gSpan.v2) continue;
      const tail = am[2] || '';
      if (/(?:\b[DC]\d+\b|\bLINK\s+\d+\b)/i.test(tail) && !linkRx.test(tail)) continue;
      out.push({
        rule: 'K-FCR3',
        status_class: 'LIVE',
        pair,
        round3,
        round4,
        ref: gSpan.norm,
        r4_head: c4.slice(0, 120),
      });
      break;
    }
  }
  return out;
}

/**
 * Pure TypeScript port of Rev 46 `DEFECT-R46-2` (`LIB[1044, 1046]` `xkCnt` / `respOf` `ruleOk`):
 * uppercases both inputs and matches hyphenated rule names (`K-SU-AC`, `K-FCR3`, `K-SU`)
 * without truncating `K-SU-AC` to `K-SU`.
 */
export function matchCureResponseRule(responseLine: unknown, ruleKey: string): boolean {
  const rk = String(ruleKey || '').toUpperCase();
  const rs = String(responseLine || '').toUpperCase().match(/\bK-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/g) || [];
  return rs.length === 0 || rs.includes(rk);
}

const TRIAL_COLLISION_RULES = new Set(['K-ML', 'K-SU-AC', 'K-RUD']);

function upperTrim(s: unknown): string {
  return String(s == null ? '' : s).trim().toUpperCase();
}

/**
 * Pure TypeScript port of Rev 46 `DEFECT-R46-1` (`LIB[1311]` `__mlsT`):
 * returns `true` ONLY when a collision pair is hit by a TRIAL-only rule (`K-ML`, `K-SU-AC`,
 * `K-FCR3`, `K-RUD`, `K-GLS`) AND has NO co-occurring LIVE rule (including LIVE `K-SU`,
 * whose `link` is `'SENTENCE D<i> vs C<j>'` and whose `pair` is `'D<i> vs C<j>'`).
 */
export function isTrialOnlyCollisionRetraction(
  linkPair: string,
  items: Array<CureRuleItemLike | null | undefined>,
): boolean {
  const target = upperTrim(linkPair);
  const list = items || [];
  const hasTrial = list.some(
    y =>
      Boolean(y) &&
      ((TRIAL_COLLISION_RULES.has(String(y?.rule || '')) && upperTrim(y?.pair) === target) ||
        (y?.rule === 'K-GLS' && upperTrim(y?.link) === target)),
  );
  if (!hasTrial) return false;
  const hasLive = list.some(
    y =>
      Boolean(y) &&
      !TRIAL_COLLISION_RULES.has(String(y?.rule || '')) &&
      y?.rule !== 'K-GLS' &&
      (upperTrim(y?.link) === target || (y?.rule === 'K-SU' && upperTrim(y?.pair) === target)),
  );
  return !hasLive;
}

/**
 * Pure TypeScript port of Rev 46 `DEFECT-R46-1` (`LIB[1212]` `K-GLS __ap`):
 * checks whether a LIVE rule (including LIVE `K-SU` matched via `y.pair`) co-occurs on `linkPair`.
 */
export function hasLiveRuleOnPair(
  linkPair: string,
  items: Array<CureRuleItemLike | null | undefined>,
): boolean {
  const target = upperTrim(linkPair);
  return (items || []).some(
    y =>
      Boolean(y) &&
      !TRIAL_COLLISION_RULES.has(String(y?.rule || '')) &&
      y?.rule !== 'K-GLS' &&
      (upperTrim(y?.link) === target || (y?.rule === 'K-SU' && upperTrim(y?.pair) === target)),
  );
}

// ============================================================================
// Rev 49 Parity (REV49-1 / NEW-45763-1): K-C Already-Broken Guard & Reconciliation
// ============================================================================

export interface KcRestatedResultCheck {
  cured: boolean;
  needs_corrected_result: boolean;
  orig_broken_side: 'DEFENDER' | 'CHALLENGER' | null;
  restated_broken_side: 'DEFENDER' | 'CHALLENGER' | null;
  reason: string;
}

/**
 * Pure TypeScript port of Rev 49 `REV49-1` (`0-based LIB[1251]` / 1-based `LIB[1252]`):
 * demands a `CORRECTED RESULT:` line (`resultCount === 1`) on `K-C` ONLY when the restated
 * grade newly introduces `LINK BROKEN` (or flips the broken side), never when `origLine` was
 * already `DEFENDER|CHALLENGER LINK BROKEN` on the same side (fixes Run 45763 row `70474`).
 */
export function checkKcRestatedResultRequirement(
  origLine: unknown,
  restatedGrade: unknown,
  resultCount: number,
): KcRestatedResultCheck {
  const origM = String(origLine || '').match(/(?::|--|\u2014|\u2013)\s*(DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i);
  const rsM = String(restatedGrade || '').trim().match(/(DEFENDER|CHALLENGER)\s+LINK\s+BROKEN$/i);
  const origSide = origM ? (origM[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER') : null;
  const rsSide = rsM ? (rsM[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER') : null;
  const needsCorrected = Boolean(rsSide && (!origSide || origSide !== rsSide));
  if (needsCorrected && resultCount !== 1) {
    return {
      cured: false,
      needs_corrected_result: true,
      orig_broken_side: origSide,
      restated_broken_side: rsSide,
      reason: 'regraded LINK BROKEN without exactly one CORRECTED RESULT line',
    };
  }
  return {
    cured: true,
    needs_corrected_result: needsCorrected,
    orig_broken_side: origSide,
    restated_broken_side: rsSide,
    reason: needsCorrected
      ? 'CURED (new LINK BROKEN accompanied by exactly one CORRECTED RESULT line)'
      : 'CURED (pair was already LINK BROKEN on same side or not regraded LINK BROKEN)',
  };
}

export interface StaleKcUncuredItem {
  rule: string;
  pair: string;
}

export interface StaleKcReconcileResult {
  remaining: StaleKcUncuredItem[];
  cleared: StaleKcUncuredItem[];
  drv_uncured_delta: number;
}

const STALE_KC_RULES = new Set(['K-C', 'K-S', 'K-S2']);

/**
 * Pure TypeScript port of Rev 49 `REV49-1` post-send-back reconciliation:
 * clears any stale pre-send-back `K-C`/`K-S`/`K-S2` `drv_uncured` mark on pair `D<i> vs C<j>`
 * once `E-APPLY` flips that pair out of `LINK BROKEN` or `E-GATE` cures `RESULT`.
 */
export function reconcileStaleKcUncured(
  uncuredItems: StaleKcUncuredItem[],
  finalPairGrades: Record<string, string | undefined>,
  resultCuredByGate = false,
): StaleKcReconcileResult {
  const normGrades = new Map<string, string>();
  for (const [k, v] of Object.entries(finalPairGrades || {})) {
    normGrades.set(upperTrim(k), upperTrim(v));
  }
  const remaining: StaleKcUncuredItem[] = [];
  const cleared: StaleKcUncuredItem[] = [];
  for (const item of uncuredItems || []) {
    const rule = upperTrim(item.rule);
    const pair = upperTrim(item.pair);
    if (STALE_KC_RULES.has(rule)) {
      const finalGrade = normGrades.get(pair) || '';
      const flippedOutOfBroken = Boolean(finalGrade && !/LINK\s+BROKEN$/i.test(finalGrade));
      if (flippedOutOfBroken || resultCuredByGate) {
        cleared.push(item);
        continue;
      }
    }
    remaining.push(item);
  }
  return {
    remaining,
    cleared,
    drv_uncured_delta: -cleared.length,
  };
}

// ============================================================================
// Rev 50 Parity (REV50-4c/4d, REV50-5a/5b): BB-7417 K-LB Live Gate & Cure Sync
// ============================================================================

const BB7417_COUNT_BLOCKING_RULES = new Set([
  'K-G1',
  'K-G3',
  'K-G6',
  'K-G7',
  'K-G8',
  'K-G9',
  'K-G10',
]);

export interface CureBlockItemLike {
  rule?: string | null;
  live?: boolean | null;
  status?: string | null;
  premise?: number | null;
}

/**
 * Pure TypeScript port of Rev 50 `REV50-4c/4d` (`0-based LIB[1270, 1282]` `cureSet`/`cureCountHeld`):
 * determines whether an uncured cure item blocks `BB-7417` `CORRECTED COUNT`.
 * Matches live `Shared Library` exactly:
 * - `K-G1`, `K-G3`, `K-G6`, `K-G7`, `K-G8`, `K-G9`, `K-G10` block when `live !== false`;
 * - `K-P` blocks when `premise != null` and `live !== false`;
 * - `K-LB` blocks ONLY when `live === true` (exempting `TRIAL` `K-LB` items).
 */
export function isCureItemBlockingCorrectedCount(item: CureBlockItemLike | null | undefined): boolean {
  if (!item) return false;
  const status = upperTrim(item.status);
  if (status === 'CURED' || status === 'RETRACTED') return false;
  const rule = upperTrim(item.rule);
  if (rule === 'K-LB') return item.live === true;
  if (rule === 'K-P') return item.premise != null && item.live !== false;
  if (BB7417_COUNT_BLOCKING_RULES.has(rule)) return item.live !== false;
  return false;
}

/**
 * Pure TypeScript port of Rev 50 `REV50-5a` (`0-based LIB[1315]`):
 * builds or enriches a synthetic retraction line so any `-- POINT: P<n>` token from the
 * original collision line is preserved (preventing `E-PTS` `PTS506` faults after retraction).
 */
export function buildSyntheticRetractionLine(
  origLine: unknown,
  linkPair: string,
  newGrade: string,
  opts?: { restatedText?: string | null; reason?: string | null },
): string {
  const orig = String(origLine || '');
  const ptMatch = orig.match(/\s*--\s*POINT\s*:\s*P\d+\b/i);
  const pt = ptMatch ? ptMatch[0] : '';
  const refMatch = orig.match(/\([^)]*\d+:\d+[^)]*\)/);
  const refPart = refMatch ? ` ${refMatch[0]}` : '';
  const base = opts?.restatedText
    ? String(opts.restatedText)
    : `${linkPair}${refPart}: ${newGrade} -- retracted in the cure${opts?.reason ? ` -- ${opts.reason}` : ''}`;
  if (pt && !/--\s*POINT\s*:\s*P\d+\b/i.test(base)) {
    return `${base}${pt}`;
  }
  return base;
}

export interface WhichHoldsSyncResult {
  changed: boolean;
  old_line: string | null;
  new_line: string | null;
  want_side: 'DEFENDER' | 'CHALLENGER' | null;
}

/**
 * Pure TypeScript port of Rev 50 `REV50-5b` (`0-based LIB[1359]`):
 * after a cure recompute changes the verdict word (`HELD`/`BROKEN`), syncs any stale
 * `WHICH HOLDS:` line that disagrees with the recomputed verdict (`BROKEN -> CHALLENGER`,
 * `HELD -> DEFENDER`).
 */
export function syncWhichHoldsAfterCure(
  judgmentText: unknown,
  verdictWord: string | null | undefined,
  resultLine: string | null | undefined,
  held = false,
): WhichHoldsSyncResult {
  const word = upperTrim(verdictWord);
  if (held || !word) return { changed: false, old_line: null, new_line: null, want_side: null };
  // Wave AS (`WALL-15804`): when RESULT is explicitly UNDERDETERMINED, preserve WHICH HOLDS untouched.
  const resUpper = upperTrim(resultLine);
  if (/\bUNDERDETERMINED\b/.test(resUpper)) {
    return { changed: false, old_line: null, new_line: null, want_side: null };
  }
  const wl = String(judgmentText || '')
    .replace(/\r/g, '')
    .split('\n')
    .find(
      l =>
        !/^\s*\[AUDIT\b/i.test(l) &&
        /(?:^\s*(?:[-\u2022>]|#+)?\s*|\|\s*|;\s*)[*_`]*WHICH\s+HOLDS\s*[*_`]*:/i.test(l),
    );
  if (!wl) return { changed: false, old_line: null, new_line: null, want_side: null };
  const tailM = wl.match(
    /^((?:[^\n]*?(?:\||;)\s*|\s*(?:[-\u2022>]|#+)?\s*))([*_`]*WHICH\s+HOLDS\s*[*_`]*:\s*[\s\S]*)$/i,
  );
  const prefixBeforeWh = tailM ? tailM[1] : '';
  const whSegment = tailM ? tailM[2] : wl;
  const wm = whSegment.replace(/[*_`]+/g, '').match(/WHICH\s+HOLDS\s*:\s*["\u201c]?\s*(DEFENDER|CHALLENGER)\b/i);
  const ws = wm ? wm[1].toUpperCase() : null;
  let want: 'DEFENDER' | 'CHALLENGER' | null = null;
  if (/\bCHALLENGER\s+WINS\b/.test(resUpper)) {
    want = 'CHALLENGER';
  } else if (/\bDEFENDER\s+WINS\b/.test(resUpper)) {
    want = 'DEFENDER';
  } else if (word === 'BROKEN') {
    want = 'CHALLENGER';
  } else if (word === 'HELD') {
    want = 'DEFENDER';
  }
  if (!want) return { changed: false, old_line: wl, new_line: null, want_side: null };
  if (ws && ws !== want) {
    const replacementTail = `WHICH HOLDS: ${want} -- DECIDES [L4]: "Recomputed after the cure from the cured lines (verdict ${word}, RESULT ${resultLine || 'none'}; superseded original ${ws} line)." -- FROM: see RESULT and KEYSTONE -- MEETS: [CURED] "see cured collision lines" -- WHY IT FAILS: superseded after cure recompute.`;
    return {
      changed: true,
      old_line: wl,
      new_line: `${prefixBeforeWh}${replacementTail}`,
      want_side: want,
    };
  }
  return { changed: false, old_line: wl, new_line: null, want_side: want };
}

// ============================================================================
// Wave 2C: Full Substance-Checking Cure Evaluator (`LIB[652..1311]` `Cure Check`)
// ============================================================================

export interface CureSubstanceItemResult {
  rule: string;
  link: string;
  status: 'CURED' | 'UNCURED';
  why: string;
  silent: boolean;
  trial_skipped: boolean;
  response_line: string | null;
  retracted: boolean;
  trial_only_retraction?: boolean;
}

export interface CureSubstanceEvalOptions {
  rounds?: DebateRoundsMap | null;
  kjvMap?: Map<string, string> | Record<string, string> | null;
  cureTrialResend?: boolean;
  sentenceUnits?: KsuSentenceUnit[] | null;
  /** Original pre-cure judgment text for deterministic K-TALLY cure re-verification (`WALL-15093 G6`). */
  originalJudgmentText?: string | null;
}

// ============================================================================
// Wave M (`WALL-15074`/`15080`/`15093 G4/G6`): Deterministic ROUND TALLY / K-TALLY
// ============================================================================

export interface RoundTallyEntry {
  point: string;
  point_num: number;
  pair: string | null;
  award: 'DEFENDER' | 'CHALLENGER' | 'SPLIT';
  answer_checks_raw: string | null;
  layers_raw: string | null;
  basis: string | null;
  raw_line: string;
}

export interface ParsedRoundTally {
  present: boolean;
  entries: RoundTallyEntry[];
  defender: number;
  challenger: number;
  split: number;
  stated_total: { defender: number; challenger: number; split: number; raw_line: string } | null;
  final_side: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' | null;
  final_raw: string | null;
  has_tally_header: boolean;
}

export interface KTallyViolation {
  code:
    | 'MISSING_ROUND_TALLY'
    | 'MISSING_POINT'
    | 'EMPTY_TALLY'
    | 'MISSING_TOTAL'
    | 'SUM_MISMATCH'
    | 'COUNT_MISMATCH'
    | 'BREAK_ALIGNMENT'
    | 'GRADE_ALIGNMENT'
    | 'FINAL_MISMATCH'
    | 'MISSING_FINAL';
  link: string;
  line: string;
  why: string;
}

export interface KTallyCheckOptions {
  /**
   * When `true`, allows absent `ROUND TALLY` ONLY for pre-`v0.22.0` stored historical replay rows.
   * Defaults to `false` so live `v0.22.0` judgments missing `ROUND TALLY` fail `K-TALLY` (`WALL-15093 G4`).
   */
  allowMissingForLegacy?: boolean;
}

export interface KTallyCheckResult {
  ok: boolean;
  parsed: ParsedRoundTally;
  expected_points: string[];
  which_holds: 'DEFENDER' | 'CHALLENGER' | null;
  violations: KTallyViolation[];
}

export function extractWhichHoldsSide(input: unknown): 'DEFENDER' | 'CHALLENGER' | null {
  const s = String(input == null ? '' : input).trim();
  if (!s) return null;
  const up = s.toUpperCase();
  if (up === 'DEFENDER' || up === 'CHALLENGER') return up;
  let found: 'DEFENDER' | 'CHALLENGER' | null = null;
  for (const raw of s.split('\n')) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    if (!clean) continue;
    if (
      /^(?:\[AUDIT\b|>\s*|RULING\s*(?:--|\u2014|\u2013|:)|CLAIM\s*:|NAMED\s+BY\s*:|RULE\s*:|APPLIED\s*:|SENDBACK\s*:|GATE\s*:|ANSWER\s+CHECK\s*:|IMPOSED\s*:|FORCED\s*:|REFERENCE\s*:)/i.test(
        clean,
      )
    ) {
      continue;
    }
    const m = clean.match(
      /(?:^|\|\s*|;\s*|[\s\-\u2022])WHICH\s+HOLDS\s*:\s*["'\u201c]?\s*(DEFENDER|CHALLENGER)\b/i,
    );
    if (m) {
      found = m[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER';
    }
  }
  return found;
}

/**
 * Wave M (`WALL-15074`/`15080`): deterministic parser for `ROUND TALLY`, `TALLY TOTAL`, and
 * `FINAL` lines from judge reasoning text (handles JSON-wrapped or plain text, both
 * `P1 (D1 vs C1): DEFENDER` and `P1: DEFENDER`, and both `DEFENDER <d>` and `DEFENDER=<d>`).
 * Never collides with `POINTS AT ISSUE` lines (`P1: D1 vs C1 -- ...`).
 */
export function parseRoundTally(rawText: unknown): ParsedRoundTally {
  const unwrapped = krulText(rawText).T;
  const lines = String(unwrapped || '').split('\n');
  const entriesByPoint = new Map<number, RoundTallyEntry>();
  let hasTallyHeader = false;
  let inTallyBlock = false;
  let statedTotal: ParsedRoundTally['stated_total'] = null;
  let finalSide: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' | null = null;
  let finalRaw: string | null = null;

  const entryRe =
    /^P(\d+)\s*(?:\(\s*(D\d+\s+vs\.?\s+C\d+)\s*\))?\s*:\s*(DEFENDER|CHALLENGER|SPLIT)(?=\s*(?:--|\u2014|\u2013|\||\[|$))(.*)$/i;
  const totalRe =
    /^TALLY\s+TOTAL\s*:\s*DEFENDER\s*(?:=|:)?\s*(\d+)\s*(?:\||,|;)\s*CHALLENGER\s*(?:=|:)?\s*(\d+)\s*(?:\||,|;)\s*SPLIT\s*(?:=|:)?\s*(\d+)\b/i;
  const finalRe = /^FINAL\s*:\s*(DEFENDER|CHALLENGER|UNDERDETERMINED)\b/i;

  for (const raw of lines) {
    const clean = raw
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
      .trim();
    if (!clean) continue;
    if (/^\[AUDIT\b/i.test(clean)) continue;

    if (/^#*\s*(?:ROUND|LINK)\s+TALLY\b/i.test(clean)) {
      hasTallyHeader = true;
      inTallyBlock = true;
      continue;
    }
    if (
      inTallyBlock &&
      /^#*\s*(?:CITATION\s+CHECK|OUT-OF-ROUND\s+CONCESSIONS|DEFENDER\s+CHAIN\s+MARK|CHALLENGER\s+CHAIN\s+MARK|RULING\s*(?:--|\u2014|\u2013|:)|EXCLUSIVITY\s*:)/i.test(
        clean,
      )
    ) {
      inTallyBlock = false;
    }

    const em = clean.match(entryRe);
    if (em) {
      const pointNum = Number(em[1]);
      const pair = em[2] ? em[2].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase() : null;
      const award = em[3].toUpperCase() as 'DEFENDER' | 'CHALLENGER' | 'SPLIT';
      const rest = em[4] || '';
      const acM = rest.match(/ANSWER\s+CHECKS?\s*:\s*(.+?)(?=\s*(?:--|\u2014|\u2013)\s*(?:LAYERS|BASIS)\s*:|$)/i);
      const layM = rest.match(/LAYERS\s*:\s*(.+?)(?=\s*(?:--|\u2014|\u2013)\s*BASIS\s*:|$)/i);
      const basM = rest.match(/BASIS\s*:\s*(.+)$/i);
      entriesByPoint.set(pointNum, {
        point: `P${pointNum}`,
        point_num: pointNum,
        pair,
        award,
        answer_checks_raw: acM ? acM[1].trim() : null,
        layers_raw: layM ? layM[1].trim() : null,
        basis: basM ? basM[1].trim() : null,
        raw_line: raw.trim(),
      });
      continue;
    }

    const tm = clean.match(totalRe);
    if (tm) {
      statedTotal = {
        defender: Number(tm[1]),
        challenger: Number(tm[2]),
        split: Number(tm[3]),
        raw_line: raw.trim(),
      };
      continue;
    }

    const fm = clean.match(finalRe);
    if (fm) {
      finalSide = fm[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED';
      finalRaw = raw.trim();
      continue;
    }
  }

  const entries = [...entriesByPoint.values()].sort((a, b) => a.point_num - b.point_num);
  const entryDef = entries.filter(e => e.award === 'DEFENDER').length;
  const entryChal = entries.filter(e => e.award === 'CHALLENGER').length;
  const entrySplit = entries.filter(e => e.award === 'SPLIT').length;
  const defender = entries.length > 0 ? entryDef : statedTotal ? statedTotal.defender : 0;
  const challenger = entries.length > 0 ? entryChal : statedTotal ? statedTotal.challenger : 0;
  const split = entries.length > 0 ? entrySplit : statedTotal ? statedTotal.split : 0;
  const present = hasTallyHeader || entries.length > 0 || statedTotal !== null || finalSide !== null;

  return {
    present,
    entries,
    defender,
    challenger,
    split,
    stated_total: statedTotal,
    final_side: finalSide,
    final_raw: finalRaw,
    has_tally_header: hasTallyHeader,
  };
}

function normTallyPairKey(x: unknown): string {
  return String(x || '').toUpperCase().replace(/\s+VS\.?\s+/, ' VS ').trim();
}

/**
 * Wave M (`WALL-15074`/`15080`/`15092`/`15093 G2/G4/G6`): deterministic pure-tally `K-TALLY` audit (ZERO model call).
 * - Live `v0.22.0` default (`allowMissingForLegacy = false`): missing `ROUND TALLY` fails with
 *   `MISSING_ROUND_TALLY` (`ok: false`).
 * - Pre-`v0.22.0` historical replay (`allowMissingForLegacy = true`): absent `ROUND TALLY` passes.
 * - Checks completeness (`P1..Pn`), arithmetic (`d+c+s === P_count` & entries match `TALLY TOTAL`),
 *   strict pure-tally collision-grade alignment (`DEFENDER LINK BROKEN` -> `CHALLENGER`,
 *   `CHALLENGER LINK BROKEN` -> `DEFENDER`, `UNDERDETERMINED`/`STANDS` -> `SPLIT`, no second award
 *   on open collisions), and `FINAL === WHICH HOLDS`. `ANSWER CHECK` counts NEVER mechanically
 *   override a point line (`WALL-15074 3c`).
 */
export function checkKTally(
  rawText: unknown,
  opts: KTallyCheckOptions = {},
): KTallyCheckResult {
  const rawStr = String(rawText == null ? '' : rawText);
  const unwrapped = krulText(rawStr).T;
  const parsed = parseRoundTally(unwrapped);
  const whichHolds = extractWhichHoldsSide(unwrapped);
  const violations: KTallyViolation[] = [];

  const pointToPair = new Map<string, string>();
  const expectedNums = new Set<number>();
  const gradeByPair = new Map<string, string>();
  const gradeByPoint = new Map<string, { pair: string; grade: string }>();

  const retractedPairs = new Set<string>();
  for (const m of rawStr.matchAll(/\[AUDIT v21:[^\]]*?; RETRACTED: ([^\]]*)\]/g)) {
    for (const tok of m[1].split(/\s*,\s*/)) {
      if (/^D\d+\s+vs\.?\s+C\d+$/i.test(tok.trim())) retractedPairs.add(normTallyPairKey(tok));
    }
  }

  // Wave N v4 (`WALL-15125` Fix 1 + `WALL-15132` R1): follow ONLY the served judge rulebook grades
  // (`DEFENDER LINK BROKEN`, `CHALLENGER LINK BROKEN`, `UNDERDETERMINED`, `STANDS`), including the
  // explicit trailing `<grade>` after `WITHDRAWN AFTER AN UNANSWERED WITNESS -- `. Leave bare
  // `WITHDRAWN` or unserved grades (e.g. `BOTH BROKEN`) untouched: no `checkKTally` item and no Step `5c` rewrite.
  const colPairRe =
    /^(D\d+\s+vs\.?\s+C\d+)\b(?:\s*\([^)]*\))?[^:\n]*:\s*(?:WITHDRAWN\s+AFTER\s+AN\s+UNANSWERED\s+WITNESS\s*(?:--|\u2014|\u2013)\s*)?(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS)\b/i;

  for (const raw of String(unwrapped || '').split('\n')) {
    const clean = raw
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
      .trim();
    if (!clean || /^\[AUDIT\b/i.test(clean)) continue;
    const pai = clean.match(/^P(\d+)\s*:\s*(D\d+\s+vs\.?\s+C\d+)\b/i);
    if (pai) {
      const pNum = Number(pai[1]);
      expectedNums.add(pNum);
      pointToPair.set(`P${pNum}`, pai[2].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase());
      continue;
    }
    const colPt = clean.match(/^(D\d+\s+vs\.?\s+C\d+)\b[^\n]*--\s*POINT\s*:\s*P(\d+)\b/i);
    if (colPt) {
      const pNum = Number(colPt[2]);
      expectedNums.add(pNum);
      if (!pointToPair.has(`P${pNum}`)) {
        pointToPair.set(`P${pNum}`, colPt[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase());
      }
    }
    const cm = clean.match(colPairRe);
    if (cm) {
      const pairDisp = cm[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase();
      const pairKey = normTallyPairKey(pairDisp);
      const grade = cm[2].replace(/\s+/g, ' ').toUpperCase();
      if (!retractedPairs.has(pairKey) || !/LINK BROKEN$/.test(grade)) {
        gradeByPair.set(pairKey, grade);
        const pm = clean.match(/--\s*POINT\s*:\s*(P\d+)\b/i);
        if (pm) {
          gradeByPoint.set(pm[1].toUpperCase(), { pair: pairDisp, grade });
        }
      }
    }
  }
  const expectedPoints = [...expectedNums].sort((a, b) => a - b).map(n => `P${n}`);

  if (!parsed.present) {
    if (opts.allowMissingForLegacy === true) {
      return { ok: true, parsed, expected_points: expectedPoints, which_holds: whichHolds, violations };
    }
    violations.push({
      code: 'MISSING_ROUND_TALLY',
      link: 'ROUND TALLY',
      line: 'ROUND TALLY section absent',
      why: 'ROUND TALLY section is required on v0.22.0 judgments (Commitment 7)',
    });
    return { ok: false, parsed, expected_points: expectedPoints, which_holds: whichHolds, violations };
  }

  const entryMap = new Map(parsed.entries.map(e => [e.point, e]));
  if (parsed.entries.length === 0) {
    violations.push({
      code: 'EMPTY_TALLY',
      link: 'ROUND TALLY',
      line: parsed.stated_total?.raw_line || 'ROUND TALLY',
      why: 'ROUND TALLY section has 0 P<n> point lines',
    });
  } else {
    for (const pt of expectedPoints) {
      if (!entryMap.has(pt)) {
        violations.push({
          code: 'MISSING_POINT',
          link: `ROUND TALLY ${pt}`,
          line: `ROUND TALLY missing ${pt}`,
          why: `ROUND TALLY is missing an entry for contested point ${pt}`,
        });
      }
    }
  }

  const expectedCount = expectedPoints.length > 0 ? expectedPoints.length : parsed.entries.length;
  if (!parsed.stated_total) {
    violations.push({
      code: 'MISSING_TOTAL',
      link: 'TALLY TOTAL',
      line: 'TALLY TOTAL missing',
      why: 'ROUND TALLY is missing its closing TALLY TOTAL line',
    });
  } else {
    const st = parsed.stated_total;
    const sum = st.defender + st.challenger + st.split;
    if (expectedCount > 0 && sum !== expectedCount) {
      violations.push({
        code: 'SUM_MISMATCH',
        link: 'TALLY TOTAL',
        line: st.raw_line,
        why: `TALLY TOTAL sum (${st.defender}+${st.challenger}+${st.split}=${sum}) does not equal contested point count (${expectedCount})`,
      });
    }
    if (
      parsed.entries.length > 0 &&
      (st.defender !== parsed.defender || st.challenger !== parsed.challenger || st.split !== parsed.split)
    ) {
      violations.push({
        code: 'COUNT_MISMATCH',
        link: 'TALLY TOTAL',
        line: st.raw_line,
        why: `TALLY TOTAL (${st.defender}/${st.challenger}/${st.split}) disagrees with ROUND TALLY entries (${parsed.defender}/${parsed.challenger}/${parsed.split})`,
      });
    }
    // Wave AA (`BUG-TS23-6`): verify per-point `ANSWER CHECKS: DEF m/t MEETS, CHAL a/b MEETS` sums
    // agree with `TALLY TOTAL ... ANSWER CHECKS: DEF M/T MEETS ... | CHAL A/B MEETS` when both are present.
    const totDefAc = st.raw_line.match(/\bDEF(?:ENDER)?\s+(\d+)\s*\/\s*(\d+)\s+MEETS\b/i);
    const totChalAc = st.raw_line.match(/\bCHAL(?:LENGER)?\s+(\d+)\s*\/\s*(\d+)\s+MEETS\b/i);
    if ((totDefAc || totChalAc) && parsed.entries.length > 0) {
      let defSumM = 0;
      let defSumT = 0;
      let defPts = 0;
      let chalSumM = 0;
      let chalSumT = 0;
      let chalPts = 0;
      for (const e of parsed.entries) {
        const seg = e.raw_line.match(
          /ANSWER\s+CHECKS?\s*:\s*([\s\S]+?)(?=\s*(?:(?:--|\u2014|\u2013)\s*(?:LAYERS|BASIS)\s*:|\[superseded\b)|$)/i,
        );
        if (!seg) continue;
        const dm = seg[1].match(/\bDEF(?:ENDER)?\s+(\d+)\s*\/\s*(\d+)\s+MEETS\b/i);
        if (dm) {
          defSumM += Number(dm[1]);
          defSumT += Number(dm[2]);
          defPts++;
        }
        const cm = seg[1].match(/\bCHAL(?:LENGER)?\s+(\d+)\s*\/\s*(\d+)\s+MEETS\b/i);
        if (cm) {
          chalSumM += Number(cm[1]);
          chalSumT += Number(cm[2]);
          chalPts++;
        }
      }
      // Wave AA (`BUG-TS23-6` / Run 23 `1435 L75-81`): flag any impossible per-point `ANSWER CHECKS:`
      // over-count where `sum(P1..Pn MEETS) > TALLY TOTAL MEETS` (preserving historical Run 12 `sol 77890`
      // partial-subset points where `sum(P1..Pn) < TALLY TOTAL`).
      if (
        totDefAc &&
        defPts === parsed.entries.length &&
        defSumT === Number(totDefAc[2]) &&
        defSumM > Number(totDefAc[1])
      ) {
        violations.push({
          code: 'COUNT_MISMATCH',
          link: 'TALLY TOTAL',
          line: st.raw_line,
          why: `TALLY TOTAL ANSWER CHECKS DEF ${totDefAc[1]}/${totDefAc[2]} MEETS disagrees with per-point P1..P${parsed.entries.length} sum DEF ${defSumM}/${defSumT} MEETS (BUG-TS23-6)`,
        });
      }
      if (
        totChalAc &&
        chalPts === parsed.entries.length &&
        chalSumT === Number(totChalAc[2]) &&
        chalSumM > Number(totChalAc[1])
      ) {
        violations.push({
          code: 'COUNT_MISMATCH',
          link: 'TALLY TOTAL',
          line: st.raw_line,
          why: `TALLY TOTAL ANSWER CHECKS CHAL ${totChalAc[1]}/${totChalAc[2]} MEETS disagrees with per-point P1..P${parsed.entries.length} sum CHAL ${chalSumM}/${chalSumT} MEETS (BUG-TS23-6)`,
        });
      }
    }
  }

  for (const e of parsed.entries) {
    const pairKey = e.pair
      ? normTallyPairKey(e.pair)
      : pointToPair.get(e.point)
        ? normTallyPairKey(pointToPair.get(e.point)!)
        : null;
    const resolvedGrade = (pairKey ? gradeByPair.get(pairKey) : null) || gradeByPoint.get(e.point)?.grade || null;
    const labelPair = e.pair || pointToPair.get(e.point) || gradeByPoint.get(e.point)?.pair || e.point;
    if (resolvedGrade === 'DEFENDER LINK BROKEN' && e.award !== 'CHALLENGER') {
      violations.push({
        code: 'BREAK_ALIGNMENT',
        link: `${e.point} (${labelPair})`,
        line: e.raw_line,
        why: `${e.point} (${labelPair}) is graded ${resolvedGrade} so ROUND TALLY must award CHALLENGER, not ${e.award}`,
      });
    } else if (resolvedGrade === 'CHALLENGER LINK BROKEN' && e.award !== 'DEFENDER') {
      violations.push({
        code: 'BREAK_ALIGNMENT',
        link: `${e.point} (${labelPair})`,
        line: e.raw_line,
        why: `${e.point} (${labelPair}) is graded ${resolvedGrade} so ROUND TALLY must award DEFENDER, not ${e.award}`,
      });
    } else if ((resolvedGrade === 'UNDERDETERMINED' || resolvedGrade === 'STANDS') && e.award !== 'SPLIT') {
      violations.push({
        code: 'GRADE_ALIGNMENT',
        link: `${e.point} (${labelPair})`,
        line: e.raw_line,
        why: `${e.point} (${labelPair}) is graded ${resolvedGrade} so pure ROUND TALLY must tally SPLIT (no second award on open collisions), not ${e.award}`,
      });
    }
  }

  // Wave AX (`BUG-R43-2`): accept `FINAL: UNDERDETERMINED` cleanly when body `RESULT:` is
  // `UNDERDETERMINED` (while keeping `FINAL === WHICH HOLDS` on decisive seats and remaining
  // backwards-compatible with pre-sync `UNDERDETERMINED` rows whose `FINAL:` still matches `WHICH HOLDS`).
  let bodyResultWord: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null = null;
  for (const raw of String(unwrapped || '').split('\n')) {
    const clean = raw
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
      .trim();
    if (!clean || /^\[AUDIT\b/i.test(clean)) continue;
    const rm = clean.match(/^RESULT\s*:\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/i);
    if (rm) {
      bodyResultWord = rm[1].replace(/\s+/g, ' ').toUpperCase() as
        | 'DEFENDER WINS'
        | 'CHALLENGER WINS'
        | 'UNDERDETERMINED';
    }
  }
  const expectedMissingFinal: 'DEFENDER' | 'CHALLENGER' | 'UNDERDETERMINED' | null =
    bodyResultWord === 'UNDERDETERMINED' ? 'UNDERDETERMINED' : whichHolds;

  if (parsed.final_side) {
    const validUndeterminedFinal =
      bodyResultWord === 'UNDERDETERMINED' && parsed.final_side === 'UNDERDETERMINED';
    if (!validUndeterminedFinal && whichHolds && parsed.final_side !== whichHolds) {
      violations.push({
        code: 'FINAL_MISMATCH',
        link: 'FINAL',
        line: parsed.final_raw || `FINAL: ${parsed.final_side}`,
        why: `FINAL: ${parsed.final_side} disagrees with WHICH HOLDS: ${whichHolds} (Commitment 17)`,
      });
    }
  } else if (parsed.has_tally_header && expectedMissingFinal) {
    violations.push({
      code: 'MISSING_FINAL',
      link: 'FINAL',
      line: 'FINAL line missing',
      why: `ROUND TALLY is missing its closing FINAL: ${expectedMissingFinal} line (Commitment 17)`,
    });
  }

  return {
    ok: violations.length === 0,
    parsed,
    expected_points: expectedPoints,
    which_holds: whichHolds,
    violations,
  };
}

/**
 * Authoritative recognizer for pure `ROUND TALLY` lines (`ROUND TALLY` header, `P<n>` award line,
 * `TALLY TOTAL:`, or `FINAL:`). Shared across `core/cure.ts`, `core/sendback.ts`, and
 * `core/panel_cure_audit.ts` to enforce `WALL-15099 V1` (tally cures and `E-TALLY` send-backs
 * can ONLY update tally lines and can NEVER rewrite prior rulings).
 */
export function isPureTallyLine(rawLine: unknown): boolean {
  const cl = String(rawLine == null ? '' : rawLine)
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
    .trim();
  if (!cl) return false;
  return (
    /^#*\s*(?:ROUND|LINK)\s+TALLY\b/i.test(cl) ||
    /^P\d+\s*(?:\(\s*D\d+\s+vs\.?\s+C\d+\s*\))?\s*:\s*(?:DEFENDER|CHALLENGER|SPLIT)(?=\s*(?:--|\u2014|\u2013|\||\[|$))/i.test(
      cl,
    ) ||
    /^TALLY\s+TOTAL\s*:/i.test(cl) ||
    /^FINAL\s*:/i.test(cl)
  );
}

export function mergeRevisedTallyForCureCheck(originalJudgmentText: string | null | undefined, replyText: string): string {
  const expandedLines: string[] = [];
  for (const raw of String(replyText || '').split('\n')) {
    const cleaned = raw
      .replace(/[*_`]+/g, '')
      .replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '')
      .replace(/^(?:(?:CURED|ITEM\s*\d+|K-TALLY)(?:\s*\([^)]*\))?\s*(?:--|:|\|\|)\s*)*/i, '')
      .replace(/^(?:CHANGE\s+TO|RESTATED|CORRECTED\s+TALLY)\s*:\s*/i, '')
      .trim();
    if (!cleaned) continue;
    // Wave N (`BUG-TS12-1`, `sol 77890`): expand inline semicolon-delimited
    // `CORRECTED ROUND TALLY: P1 SPLIT; P2 SPLIT; ...` into targeted `P<n>: <AWARD>` updates
    // without wiping existing `ANSWER CHECKS:` / `LAYERS:` / `BASIS:` metadata.
    const inlineTallyM = cleaned.match(/^CORRECTED\s+(?:ROUND|LINK)\s+TALLY\s*:\s*(.+)$/i);
    if (inlineTallyM) {
      for (const seg of inlineTallyM[1].split(/\s*[;,]\s*/)) {
        const pm = seg
          .trim()
          .replace(/\.+$/, '')
          .match(/^P(\d+)\s*(?:\(\s*(D\d+\s+vs\.?\s+C\d+)\s*\))?\s*(?::|\s)\s*(DEFENDER|CHALLENGER|SPLIT)\b(.*)$/i);
        if (pm) {
          const pairPart = pm[2] ? ` (${pm[2].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase()})` : '';
          expandedLines.push(`P${pm[1]}${pairPart}: ${pm[3].toUpperCase()}${pm[4] || ''}`.trim());
        }
      }
      continue;
    }
    expandedLines.push(cleaned);
  }
  const cleanedReplyLines = expandedLines.filter(Boolean);

  const tallyEntryRe =
    /^P(\d+)\s*(?:\(\s*D\d+\s+vs\.?\s+C\d+\s*\))?\s*:\s*(DEFENDER|CHALLENGER|SPLIT)(?=\s*(?:--|\u2014|\u2013|\||\[|$))/i;

  const tallyReplyLines = cleanedReplyLines.filter(
    l =>
      /^#*\s*(?:ROUND|LINK)\s+TALLY\b/i.test(l) ||
      tallyEntryRe.test(l) ||
      /^TALLY\s+TOTAL\s*:/i.test(l) ||
      /^FINAL\s*:/i.test(l),
  );

  if (!originalJudgmentText || !String(originalJudgmentText).trim()) {
    return cleanedReplyLines.join('\n');
  }
  const orig = krulText(originalJudgmentText).T;
  if (tallyReplyLines.length === 0) return orig;

  const hasFullRewrite = tallyReplyLines.some(l => /^#*\s*(?:ROUND|LINK)\s+TALLY\b/i.test(l));
  if (hasFullRewrite) {
    const kept = orig.split('\n').filter(l => {
      const cl = l.replace(/[*_`]+/g, '').replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '').trim();
      return !(
        /^#*\s*(?:ROUND|LINK)\s+TALLY\b/i.test(cl) ||
        tallyEntryRe.test(cl) ||
        /^TALLY\s+TOTAL\s*:/i.test(cl) ||
        /^FINAL\s*:/i.test(cl)
      );
    });
    return `${kept.join('\n')}\n${tallyReplyLines.join('\n')}`;
  }

  // Targeted in-place replacement of updated P<n> / TALLY TOTAL / FINAL lines without duplication
  const lines = orig.split('\n');
  for (const repLine of tallyReplyLines) {
    const pm = repLine.match(tallyEntryRe);
    if (pm) {
      const pNum = pm[1];
      const newAward = pm[2].toUpperCase();
      const idx = lines.findIndex(l => {
        const cl = l.replace(/[*_`]+/g, '').replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '').trim();
        const lm = cl.match(tallyEntryRe);
        return Boolean(lm && lm[1] === pNum);
      });
      if (idx >= 0) {
        const hasDetail = /ANSWER\s+CHECKS|LAYERS|BASIS/i.test(repLine);
        if (!hasDetail && /ANSWER\s+CHECKS|LAYERS|BASIS/i.test(lines[idx])) {
          // Preserve existing (D<i> vs C<j>), ANSWER CHECKS, LAYERS, and BASIS on shorthand updates
          lines[idx] = lines[idx].replace(
            /(^[\s*_`-]*(?:[-\u2022]|\d+[.)])?\s*P\d+\s*(?:\(\s*D\d+\s+vs\.?\s+C\d+\s*\))?\s*:\s*)(DEFENDER|CHALLENGER|SPLIT)\b/i,
            `$1${newAward}`,
          );
        } else {
          lines[idx] = repLine;
        }
      } else {
        lines.push(repLine);
      }
      continue;
    }
    if (/^TALLY\s+TOTAL\s*:/i.test(repLine)) {
      const idx = lines.findIndex(l =>
        /^TALLY\s+TOTAL\s*:/i.test(l.replace(/[*_`]+/g, '').replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '').trim()),
      );
      if (idx >= 0) lines[idx] = repLine;
      else lines.push(repLine);
      continue;
    }
    if (/^FINAL\s*:/i.test(repLine)) {
      const idx = lines.findIndex(l =>
        /^FINAL\s*:/i.test(l.replace(/[*_`]+/g, '').replace(/^\s*(?:[-\u2022]|\d+[.)])?\s*/, '').trim()),
      );
      if (idx >= 0) lines[idx] = repLine;
      else lines.push(repLine);
    }
  }
  return lines.join('\n');
}

export interface CureSubstanceEvalResult {
  items: CureSubstanceItemResult[];
  uncured_count: number;
  reasoned_pairs: string[];
  su_source_text: string;
}

/**
 * Pure TypeScript port of `LIB[652]` `krulSuSrc` (`pkgSUQ`, ASK 513):
 * collects the whole sentence text of each `K-SU`/`K-SU-AC` item in this cure set
 * so `K-RUL` cure-time `NAMED BY:` checks can search it alongside the rounds.
 */
export function krulSuSrc(items: Array<CureRuleItemLike | null | undefined>): string {
  return (items || [])
    .filter(y => Boolean(y && (y.rule === 'K-SU' || y.rule === 'K-SU-AC')))
    .map(y => String(y?.sentence || y?.line || ''))
    .filter(Boolean)
    .join('\n');
}

/**
 * Pure TypeScript port of `LIB[959]` `k7cc2024` (`pkgK7C` / `pkgKG7`):
 * returns `true` when a `K-G4` or `K-G7` item sits on a link broken by the engine's
 * confirmed closing contradiction (`[AUDIT: LINK n BROKEN BY A CONFIRMED CLOSING CONTRADICTION]`).
 */
export function k7cc2024(item: CureRuleItemLike | null | undefined): boolean {
  if (!item || !/^K-G[47]$/.test(String(item.rule || ''))) return false;
  const line = String(item.line || '');
  return /\[AUDIT:\s*LINK\s+\d+\s+BROKEN\s+BY\s+A\s+CONFIRMED\s+CLOSING\s+CONTRADICTION\b/i.test(line);
}

/**
 * Pure TypeScript port of `LIB[947]` `cureReasoned`:
 * collects every collision pair (`D<i> vs C<j>`) that the cure reply explicitly
 * restated, retracted, or backed with a `FORCED:` line.
 */
export function cureReasoned(replyText: unknown, flaggedLines: Array<unknown> = []): string[] {
  const txt = cureUnwrap(replyText).replace(/\\n/g, '\n');
  const out = new Set<string>();
  for (const raw of txt.split('\n')) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    if (!clean) continue;
    if (/^(?:RESTATED|RETRACTED|FORCED|CHANGE\s+TO)\b/i.test(clean)) {
      for (const m of clean.matchAll(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/gi)) {
        out.add(`${m[1].toUpperCase()} vs ${m[2].toUpperCase()}`);
      }
    }
  }
  for (const fl of flaggedLines) {
    const pm = String(fl || '').match(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (pm && new RegExp(`RETRACTED[^\\n]*${pm[1]}\\s+vs\\.?\\s+${pm[2]}`, 'i').test(txt)) {
      out.add(`${pm[1].toUpperCase()} vs ${pm[2].toUpperCase()}`);
    }
  }
  return [...out];
}

const CURE_PARENLESS_LINK_PAT =
  '(?:SENTENCE\\s+)?(?:D\\d+\\s+vs\\.?\\s+C\\d+|WHICH\\s+HOLDS|ANSWER\\s+CHECK|RESULT|KEYSTONE|CLAUSE|DEFENDER\\s+(?:CR[1-4]|STANDING|COUNTED\\s+PREMISES|OOR\\s+COUNTED)|CHALLENGER\\s+(?:DR[1-4]|STANDING|COUNTED\\s+PREMISES|OOR\\s+COUNTED)|D\\d+|C\\d+|Premise\\s+\\d+)(?:\\s*#\\d+)?';

// Wave AN (`BUG-R34-3`): also recognize `CHANGE(?: TO)? -- K-<RULE>`, `RESTATED/RETRACTED K-<RULE>`,
// and paren-less `K-SU D4 vs C3:` / `K-SU WHICH HOLDS:` cure block headers.
const CURE_HEADER_RE = new RegExp(
  `^(?:[-\\u2022>]\\s*|\\d+[.)]\\s*|#+\\s*)?(?:(?:CURED|CHANGE(?:\\s+TO)?|RESTATED|RETRACTED)\\s*(?:--|\\u2014|\\u2013|:|\\|\\|)?\\s*|ITEM\\s+\\d+\\s*(?:--|\\u2014|\\u2013|:|\\|\\|)\\s*)?((?:K|E)-[A-Z0-9]+(?:-[A-Z0-9]+)*)(?:\\s*\\([^)\\n]*\\)|\\s+${CURE_PARENLESS_LINK_PAT})?\\s*(?::|--|\\u2014|\\u2013|\\|\\|)`,
  'i',
);

// Wave AF (`BUG-R27-4L-2` / `WALL-15568` B5): also capture `Item <N> -- ...` / `Item <N> \u2014 ...`
// headers that name a pair (`D1 vs C1`) or multiple cure rules (`+ K-G4 + K-SU`) without placing a
// single rule token first (e.g. Run 27 `glm54` `83596..83611` full_reply).
const CURE_ITEM_HEADER_RE =
  /^(?:[-\u2022>]\s*|\d+[.)]\s*|#+\s*)?ITEM\s+\d+\s*(?:--|\u2014|\u2013|:|\|\|)\s*\S/i;

const CURE_BLOCK_BOUNDARY_RE = new RegExp(
  `^(?:[-\\u2022>]\\s*|\\d+[.)]\\s*|#+\\s*)?(?:CURED\\s+(?!line\\s*:)(?:K-|E-|[A-Z])|(?:CURED|CHANGE(?:\\s+TO)?|RESTATED|RETRACTED)\\s*(?:--|\\u2014|\\u2013|:|\\|\\|)?\\s*(?:K|E)-|ITEM\\s+\\d+\\s*(?:--|\\u2014|\\u2013|:|\\|\\|)|(?:K-[A-Z0-9]+(?:-[A-Z0-9]+)*|E-[A-Z0-9]+(?:-[A-Z0-9]+)*)(?:\\s*\\([^)\\n]*\\)|\\s+${CURE_PARENLESS_LINK_PAT})?\\s*(?::|--|\\u2014|\\u2013|\\|\\|))`,
  'i',
);

const CURE_CONTINUATION_LINE_RE =
  /^(?:[-\u2022>]\s*)?(?:FORCED(?:\s*\([^)]*\))?\s*:|PRESSED\s*:|STATEMENT\s*:|CORRECTED\s+(?:COUNT|STANDING|RESULT)\s*:|ANSWER\s+CHECK\s*:|Cured\s+line\s*:|Line\s*:|POINT\s*:|GROUND\s*:|(?:DEFENDER|CHALLENGER)\s*\[|\[L[1-4]\]|D\d+\s+vs\.?\s+C\d+\b|(?:DEFENDER|CHALLENGER)\s*\||(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:|RESULT\s*:|WHICH\s+HOLDS\s*:|DEFENDER\s+LINK\b|CHALLENGER\s+LINK\b|RESTATED\b|CHANGE\s+TO\b|RETRACTED\b|NOT\s+HELD\b)/i;

// Wave AN v2 (`AN-4`): unwrap `CURED`, `CHANGE(?: TO)?`, and `RESTATED` prefixes cleanly while
// intentionally keeping leading `RETRACTED` intact so `RETRACTED K-B (D1 vs C1): [CR2] "..."`
// preserves its `RETRACTED` token for `isRetracted`.
const CURE_INLINE_WRAPPER_RE = new RegExp(
  `^(?:[-\\u2022>]\\s*|\\d+[.)]\\s*|#+\\s*)?(?:(?:CURED|CHANGE(?:\\s+TO)?|RESTATED)\\s*(?:--|\\u2014|\\u2013|:|\\|\\|)?\\s*|ITEM\\s+\\d+\\s*(?:--|\\u2014|\\u2013|:|\\|\\|)\\s*)?(?:K-[A-Z0-9]+(?:-[A-Z0-9]+)*|E-[A-Z0-9]+(?:-[A-Z0-9]+)*)(?:\\s*\\([^)\\n]*\\)|\\s+${CURE_PARENLESS_LINK_PAT})?\\s*(?::|--|\\u2014|\\u2013|\\|\\|)\\s*(\\S[\\s\\S]*)$`,
  'i',
);

export interface MultilineCureBlock {
  header: string;
  body: string;
  body_lines: string[];
  rule?: string;
  rules?: string[];
  line_indices?: number[];
}

/**
 * Wave A + Wave L (`BUG-TS9-MULTILINE-CURE`) + Wave AF (`BUG-R27-4L-2`) multi-line cure block capture:
 * matches empty-tail (`CURED K-F (D4 vs C4):`), non-empty rule headers (`**K-G4 (D2 vs C1) -- ...**`),
 * and `Item <N> --/\u2014` headers (single-rule, multi-rule, or pair-scoped like `Item 1 \u2014 D1 vs C1 (E-4L cure):`),
 * allows up to ONE blank line immediately after the header before body lines start, and continues
 * past a single internal blank line when followed by a cure payload continuation line (`FORCED:`,
 * `PRESSED:`, `[L1]-[L4]`, `D<n> vs C<n>`, `DEFENDER | CR4 |`, etc.).
 * Empty bodies stay empty (`body: ''`, fail-closed).
 */
export function extractMultilineCureBlocks(replyText: unknown): MultilineCureBlock[] {
  const rawLines = cureUnwrap(replyText)
    .replace(/\\n/g, '\n')
    .split(/\r?\n/)
    .map(l => l.replace(/[*_`]+/g, '').trim());
  const blocks: MultilineCureBlock[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const hdr = rawLines[i];
    if (!hdr) continue;
    const hm = hdr.match(CURE_HEADER_RE);
    const isItemHdr = !hm && CURE_ITEM_HEADER_RE.test(hdr);
    if (!hm && !isItemHdr) continue;
    const kRulesInHdr = [
      ...new Set((hdr.toUpperCase().match(/\bK-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/g) || [])),
    ];
    if (/\brule\s+B\b/i.test(hdr) && !kRulesInHdr.includes('K-B')) {
      kRulesInHdr.push('K-B');
    }
    let blockRule: string | undefined;
    let blockRules: string[] | undefined;
    if (hm) {
      const leadRule = hm[1].toUpperCase();
      if (kRulesInHdr.length > 1) {
        blockRules = [...new Set([leadRule, ...kRulesInHdr])];
      } else {
        blockRule = leadRule;
      }
    } else if (kRulesInHdr.length === 1) {
      blockRule = kRulesInHdr[0];
    } else if (kRulesInHdr.length > 1) {
      blockRules = kRulesInHdr;
    }
    const bodyLines: string[] = [];
    const lineIndices: number[] = [i];
    let leadingBlanks = 0;
    for (let j = i + 1; j < rawLines.length; j++) {
      const next = rawLines[j];
      if (!next) {
        if (bodyLines.length === 0) {
          leadingBlanks++;
          if (leadingBlanks > 1) break;
          continue;
        }
        const peek = rawLines[j + 1];
        if (peek && !CURE_BLOCK_BOUNDARY_RE.test(peek) && CURE_CONTINUATION_LINE_RE.test(peek)) {
          // Wave AN (`BUG-R34-3`): never swallow standalone `WHICH HOLDS:` or `D<n> vs C<m>:`
          // lines across a blank line into a prior `K-S3`/`K-SC` block (or a block targeting a
          // different collision pair / non-WHICH-HOLDS target).
          const isKs3OrKscOnly =
            blockRule === 'K-S3' ||
            blockRule === 'K-SC' ||
            (Boolean(blockRules && blockRules.length > 0) &&
              blockRules!.every(r => r === 'K-S3' || r === 'K-SC'));
          const peekIsWhichHolds = /^(?:[-\u2022>]\s*)?WHICH\s+HOLDS\s*:/i.test(peek);
          const peekPairM = peek.match(/^(?:[-\u2022>]\s*)?(D\d+\s+vs\.?\s+C\d+)\b/i);
          const hdrNorm = normCurePairCompare(hdr);
          const hdrPairM = hdrNorm.match(/\b(D\d+\s+VS\s+C\d+)\b/);
          if (
            (isKs3OrKscOnly && (peekIsWhichHolds || Boolean(peekPairM))) ||
            (peekIsWhichHolds && !hdrNorm.includes('WHICH HOLDS')) ||
            (peekPairM && hdrPairM && normCurePairCompare(peekPairM[1]) !== hdrPairM[1])
          ) {
            break;
          }
          continue;
        }
        break;
      }
      if (CURE_BLOCK_BOUNDARY_RE.test(next)) break;
      bodyLines.push(next);
      lineIndices.push(j);
    }
    blocks.push({
      header: hdr,
      body: bodyLines.join(' ').trim(),
      body_lines: bodyLines,
      ...(blockRule ? { rule: blockRule } : {}),
      ...(blockRules ? { rules: blockRules } : {}),
      line_indices: lineIndices,
    });
  }
  return blocks;
}

function buildLineIndexMap(replyText: unknown): string[] {
  return cureUnwrap(replyText)
    .replace(/\\n/g, '\n')
    .split(/\r?\n/)
    .map(l => l.replace(/[*_`]+/g, '').trim());
}

function cureBlockMatchesRule(b: MultilineCureBlock, targetRule: string): boolean {
  const rk = targetRule.toUpperCase();
  if (b.rule) return b.rule.toUpperCase() === rk;
  if (b.rules && b.rules.length > 0) return b.rules.includes(rk);
  return matchCureResponseRule(b.header, rk);
}

function isLineOwnedByOtherCureRule(
  lineIdx: number,
  targetRule: string,
  blocks: MultilineCureBlock[],
): boolean {
  const rk = targetRule.toUpperCase();
  return blocks.some(b => {
    if (!b.line_indices || !b.line_indices.includes(lineIdx)) return false;
    if (b.rule) return b.rule.toUpperCase() !== rk;
    if (b.rules && b.rules.length > 0) return !b.rules.includes(rk);
    return false;
  });
}

function combineMultilineBlock(b: MultilineCureBlock): string {
  return b.body ? `${b.header} ${b.body}` : b.header;
}

function normCurePairCompare(s: string): string {
  return s.toUpperCase().replace(/\bVS\.\s*/g, 'VS ').replace(/\s+/g, ' ');
}

/**
 * Wave AN v2 (`AN-1`): boundary-safe target matcher enforcing `(?<![A-Z0-9])` / `(?![A-Z0-9])`
 * around alphanumeric edges so `DEFENDER CR4 #1` NEVER substring-matches `DEFENDER CR4 #10..#19`
 * (nor `D1 vs C1` matching `D1 vs C10`).
 */
function normCurePairContains(haystack: string, normTarget: string): boolean {
  if (!normTarget) return false;
  const h = normCurePairCompare(haystack);
  const esc = normTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pre = /^[A-Z0-9]/.test(normTarget) ? '(?<![A-Z0-9])' : '';
  const post = /[A-Z0-9]$/.test(normTarget) ? '(?![A-Z0-9])' : '';
  return new RegExp(`${pre}${esc}${post}`).test(h);
}

/**
 * Pure TypeScript port of `LIB[701]` `mlsCure`:
 * evaluates cure replies for `K-SU`, `K-SU-AC`, `K-ML`, `K-RUD`, and `K-GLS` items,
 * checking for explicit retraction, restated companion-verse citation, or sentence-unit reading.
 */
export function mlsCure(
  item: CureRuleItemLike | null | undefined,
  replyText: unknown,
  allItems: Array<CureRuleItemLike | null | undefined> = [],
  opts?: { rounds?: DebateRoundsMap | null; sentenceUnits?: KsuSentenceUnit[] | null },
): { st: 'CURED' | 'UNCURED'; why: string; line: string | null; retracted: boolean; trial_only_retraction?: boolean } | null {
  const rule = String(item?.rule || '').toUpperCase();
  if (!['K-SU', 'K-SU-AC', 'K-ML', 'K-RUD', 'K-GLS'].includes(rule)) return null;
  const txt = cureUnwrap(replyText).replace(/\\n/g, '\n');
  const pair = String(item?.pair || item?.link || '').replace(/^SENTENCE\s+/i, '').trim();
  const normPair = normCurePairCompare(pair);
  const blocks = extractMultilineCureBlocks(txt);
  const extractHeaderTarget = (hdr: string): string | null => {
    const h = normCurePairCompare(hdr);
    const pm = h.match(/\b(D\d+\s+VS\s+C\d+)\b/);
    if (pm) return pm[1];
    if (/\bWHICH\s+HOLDS\b/.test(h)) return 'WHICH HOLDS';
    if (/\bANSWER\s+CHECK\b/.test(h)) return 'ANSWER CHECK';
    if (/\bKEYSTONE\b/.test(h)) return 'KEYSTONE';
    if (/\bRESULT\b/.test(h)) return 'RESULT';
    return null;
  };
  const matchedBlock =
    blocks.find(
      b =>
        cureBlockMatchesRule(b, rule) &&
        (normPair ? normCurePairContains(b.header, normPair) : true),
    ) ||
    (normPair
      ? blocks.find(b => {
          if (!cureBlockMatchesRule(b, rule) || !b.body) return false;
          const hdrTarget = extractHeaderTarget(b.header);
          if (hdrTarget && hdrTarget !== normPair) return false;
          return normCurePairContains(b.body, normPair);
        }) || null
      : null);
  const isLineOwnedByOtherTargetBlock = (lineIdx: number): boolean => {
    if (!normPair) return false;
    return blocks.some(b => {
      if (!b.line_indices || !b.line_indices.includes(lineIdx)) return false;
      const hdrTarget = extractHeaderTarget(b.header);
      return Boolean(hdrTarget && hdrTarget !== normPair);
    });
  };
  const rawLines = buildLineIndexMap(txt);
  let fallbackMatch: string | undefined;
  if (!matchedBlock) {
    for (let li = 0; li < rawLines.length; li++) {
      const l = rawLines[li];
      if (!l) continue;
      if (isLineOwnedByOtherCureRule(li, rule, blocks)) continue;
      if (isLineOwnedByOtherTargetBlock(li)) continue;
      if (matchCureResponseRule(l, rule) && (normPair ? normCurePairContains(l, normPair) : true)) {
        fallbackMatch = l;
        break;
      }
    }
  }
  const matching = matchedBlock ? combineMultilineBlock(matchedBlock) : fallbackMatch;
  if (!matching) {
    return {
      st: 'UNCURED',
      why: enfTrialWhy(item, `no response line matching ${rule} for ${pair || 'item'}`),
      line: null,
      retracted: false,
    };
  }
  if (normPair && /^D\d+\s+VS\s+C\d+$/i.test(normPair) && matchedBlock && matchedBlock.body) {
    const bodyPairHeads = matchedBlock.body_lines
      .map(l => l.match(/^(?:[-\u2022]\s*)?(?:FORCED\s*:\s*)?(D\d+\s+vs\.?\s+C\d+)\b/i))
      .filter((m): m is RegExpMatchArray => Boolean(m))
      .map(m => normCurePairCompare(m[1]));
    if (bodyPairHeads.length > 0 && !bodyPairHeads.includes(normPair)) {
      return {
        st: 'UNCURED',
        why: enfTrialWhy(item, `${rule} block body addresses wrong pair (${bodyPairHeads[0]} instead of ${pair})`),
        line: matching,
        retracted: false,
      };
    }
  }
  // WALL-15010 R2 + WALL-15016 N1: guard against negated `not RETRACTED`, `has not been RETRACTED`, `was not RETRACTED`
  const negatedRetractedRe =
    /\b(?:not|no|never)\s+(?:yet\s+)?(?:been\s+)?RETRACTED\b|\b(?:is|was|are|were|has|have|had)\s+(?:not|never)\s+(?:yet\s+)?(?:been\s+)?RETRACTED\b/i;
  if (/\bRETRACTED\b/i.test(matching) && !negatedRetractedRe.test(matching)) {
    const trialOnly = isTrialOnlyCollisionRetraction(pair, allItems);
    const hasLive = hasLiveRuleOnPair(pair, allItems);
    return {
      st: 'CURED',
      why: trialOnly && !hasLive
        ? `retracted (${rule}; TRIAL-only collision retraction preserved)`
        : `retracted (${rule})`,
      line: matching,
      retracted: true,
      trial_only_retraction: trialOnly && !hasLive,
    };
  }
  // Wave P (`BUG-TS13-9` row 77980, tightened v2 `DEF-WP-1`): never stamp `CURED: companion verse
  // cited` when the judge's cure reply explicitly refuses/declines to supply an out-of-record
  // companion verse (e.g. `"Matthew 1:22 was not quoted in any debate round, so I cannot supply it
  // as evidence"`), while NEVER false-failing valid in-record cures that quote the companion verse
  // and say e.g. `"supplies no ground to reverse"` or `"was not quoted in my initial line"`.
  const ksuRefusalRe =
    /\b(?:(?:was\s+|were\s+)?not\s+(?:quoted|cited|laid|exhibited)\s+in\s+(?:any|the)\s+(?:debate\s+)?(?:rounds?|record|transcript)|(?:cannot|will\s+not|refus(?:e|es|ed|ing)\s+to|declin(?:e|es|ed|ing)\s+to)\s+(?:supply|cite|add|import|use|quote|introduce)\s+(?:it|them|that\s+verse|the\s+(?:missing\s+|unexhibited\s+)?companion\s+verse)|unexhibited\s+companion\s+verse|missing\s+companion\s+verse\s+is\s+not\s+evidence)\b/i;
  const isKsuRefusal = (rule === 'K-SU' || rule === 'K-SU-AC') && ksuRefusalRe.test(matching);
  if (isKsuRefusal) {
    return {
      st: 'UNCURED',
      why: enfTrialWhy(item, `${rule} reply declined/refused companion verse instead of citing it`),
      line: matching,
      retracted: false,
    };
  }
  if ((rule === 'K-SU' || rule === 'K-SU-AC') && Array.isArray(opts?.sentenceUnits) && opts!.sentenceUnits!.length > 0) {
    const itemContext = `${String(item?.line || '')} ${String(item?.why || '')}`;
    const scopedUnits = itemContext.trim()
      ? opts!.sentenceUnits!.filter(u => {
          const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const bookPat = /^Psalms?$/i.test(u.b) ? 'Psalms?' : esc(u.b);
          const re = new RegExp(`\\b${bookPat}\\.?\\s+${u.c}:(\\d+)(?:\\s*[-\\u2013]\\s*(\\d+))?`, 'g');
          for (const m of itemContext.matchAll(re)) {
            const a = Number(m[1]);
            const z = m[2] ? Number(m[2]) : a;
            if (z >= u.v1 && a <= u.v2) return true;
          }
          return false;
        })
      : [];
    const candidateUnits = scopedUnits.length > 0 ? scopedUnits : opts!.sentenceUnits!;
    const matchedUnit = candidateUnits.find(u => hasKsuCompanionInRound(matching, u));
    if (matchedUnit) {
      const attr = buildKsuAttributionSentence(null, opts?.rounds || {}, matchedUnit);
      return {
        st: 'CURED',
        why: `CURED (${rule}): companion verse cited (${attr.sentence})`,
        line: matching,
        retracted: false,
      };
    }
  }
  // Wave AF (`BUG-R27-4L-2` / `WALL-15568` B5): never stamp `CURED` on a bare 0-layer
  // `CHANGE TO UNDERDETERMINED` heading merely because it quotes a pair label like `"D1 vs C1"`
  // (Run 27 `glm54` `83611`). Require either genuine multi-layer footing (`[L1]`+`[L3]`+`[L4]`) OR
  // a canonical verse reference paired with a non-label quotation >= 6 chars.
  const hasFullLayerTags =
    /\[L1\]/i.test(matching) && /\[L3\]/i.test(matching) && /\[L4\]/i.test(matching);
  const nonLabelQuotes = [...matching.matchAll(/["\u201c]([^"\u201d\n]{6,})["\u201d]/g)]
    .map(m => m[1].trim())
    .filter(q => q.length >= 6 && !/^\s*(?:SENTENCE\s+)?D\d+\s+vs\.?\s+C\d+\s*$/i.test(q));
  const hasVerseAndScriptureQuote =
    /\b(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}\b/.test(matching) &&
    nonLabelQuotes.length > 0;
  if (/\b(?:RESTATED|CHANGE\s+TO)\b/i.test(matching) && (hasFullLayerTags || hasVerseAndScriptureQuote)) {
    return {
      st: 'CURED',
      why: `CURED (${rule}): restated with quoted scripture / layer footing`,
      line: matching,
      retracted: false,
    };
  }
  return {
    st: 'UNCURED',
    why: enfTrialWhy(item, `${rule} reply neither retracts nor supplies companion verse / quoted footing`),
    line: matching,
    retracted: false,
  };
}

/**
 * Full verbatim TypeScript port of live Rev 49 `LIB[701..1311]` `Cure Check` substance evaluator:
 * - Zero blanket `>=16`-char `RESTATED|CHANGE TO` fallback (unknown rules fail closed `UNCURED`).
 * - Actively enforces `krulSuSrc` (`K-RUL`/`K-CMT`/`K-CMTL`), `cureReasoned` (`RETRACTED` + `CORRECTED RESULT`),
 *   `parseVoidPremiseEntry` (`K-V` quote-in-premise verification), `K-KJV` verification against `kjvMap`,
 *   `cureRecompute` / `kCount` (`K-G6`/`K-G7`/`K-G8` standing-vs-count arithmetic), `LAY.cure` (`K-LYR`),
 *   and rule-specific checks for every LIVE and TRIAL rule (`K-B`, `K-C`, `K-G1`, `K-G3`, `K-G4`, `K-F`,
 *   `K-FCR3`, `K-SC`, `K-CON`, `K-S3`, `K-N`, `K-S`, `K-K`, `K-W`, `K-SU`, `K-SU-AC`, `K-ML`, `K-RUD`,
 *   `K-GLS`, `K-L2`, `K-LXX`, `K-LB`, `K-UNX`, `K-UNX-A`, `K-G9`, `K-G10`, `K-G11`, `K-FC`, `K-FF`, `K-AG`).
 */
/**
 * Wave AA v2 (`BUG-TS23-8b/8f` / Claude `WALL-15483 F4`): checks whether a judge's `K-CON` cure reply
 * quotes or engages at least one of the confirmed contradiction's flagged `EARLIER` or `CLOSING`
 * sentences (rather than guessing an unrelated round sentence like `[CR3] "wherever"` in Run 23
 * rows `81975`/`82003`/`82027`). Used across BOTH `NOT HELD` denials AND acceptances/retractions.
 */
export function kconReplyEngagesFlaggedPair(
  item: CureRuleItemLike,
  replyText: string,
): boolean {
  const normKconTok = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\u2018\u2019\u201c\u201d"']/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const itemAny = item as Record<string, unknown>;
  const lineStr = String(item.line || '');
  const eqFromLine =
    lineStr.match(/EARLIER\s*\[[^\]]+\]\s*["\u201c](.+?)["\u201d]\s*(?:--|\u2014|\u2013)\s*CLOSING\s*\[/i)?.[1] ||
    lineStr.match(/EARLIER\s*\[[^\]]+\]\s*["\u201c]([^"\u201d]{8,})["\u201d]/i)?.[1] ||
    '';
  const cqFromLine =
    lineStr.match(/CLOSING\s*\[[^\]]+\]\s*["\u201c](.+?)["\u201d](?:\s*(?:--|\u2014|\u2013)|$)/i)?.[1] ||
    lineStr.match(/CLOSING\s*\[[^\]]+\]\s*["\u201c]([^"\u201d]{8,})["\u201d]/i)?.[1] ||
    '';
  const flaggedQuotes = [
    String(itemAny.earlier_q || eqFromLine || '').trim(),
    String(itemAny.closing_q || cqFromLine || '').trim(),
  ].filter(q => normKconTok(q).length >= 12);
  if (flaggedQuotes.length === 0) return true;
  const replyQuotes = [...String(replyText || '').matchAll(/["\u201c]([^"\u201d\n]{3,})["\u201d]/g)]
    .map(m => normKconTok(m[1]))
    .filter(Boolean);
  for (const fqRaw of flaggedQuotes) {
    const fq = normKconTok(fqRaw);
    const fWords = fq.split(' ').filter(w => w.length >= 4);
    for (const rq of replyQuotes) {
      if (rq.length >= 12 && (fq.includes(rq) || rq.includes(fq))) return true;
      const rWords = rq.split(' ').filter(Boolean);
      for (let wi = 0; wi + 4 <= rWords.length; wi++) {
        const run4 = rWords.slice(wi, wi + 4).join(' ');
        if (fq.includes(run4)) return true;
      }
      if (fWords.length >= 3) {
        const rSet = new Set(rWords);
        const shared = fWords.filter(w => rSet.has(w)).length;
        if (shared >= 3 && shared / fWords.length >= 0.45) return true;
      }
    }
  }
  return false;
}

export function evaluateCureReplySubstance(
  items: CureRuleItemLike[],
  cureReplyText: unknown,
  opts: CureSubstanceEvalOptions = {},
): CureSubstanceEvalResult {
  const txt = cureUnwrap(cureReplyText).replace(/\\n/g, '\n');
  const multilineBlocks = extractMultilineCureBlocks(txt);
  const rawIndexedLines = buildLineIndexMap(txt);
  const lines = rawIndexedLines.filter(Boolean);
  const cureTrialResend = opts.cureTrialResend === true;
  const rounds = opts.rounds || {};
  const suSourceText = krulSuSrc(items);
  const reasonedPairs = cureReasoned(txt, items.map(x => x.line));
  const reasonedSet = new Set(reasonedPairs.map(p => p.toUpperCase()));

  const normWords = (s: unknown): string =>
    String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[\u2018\u2019\u201c\u201d"'`*_[\]]/g, '')
      .replace(/[^a-z0-9:\s]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const quoteFoundIn = (quote: string, corpus: string): boolean => {
    const qn = normWords(quote);
    if (qn.split(' ').filter(Boolean).length < 3) return false;
    const cn = ' ' + normWords(corpus) + ' ';
    if (cn.includes(' ' + qn + ' ')) return true;
    const parts = String(quote || '')
      .split(/\.\.\.|\u2026/)
      .map(normWords)
      .filter(p => p.split(' ').filter(Boolean).length >= 3);
    return parts.length >= 2 && parts.every(p => cn.includes(' ' + p + ' '));
  };

  const extractQuotes = (s: string): string[] =>
    [...String(s || '').matchAll(/["\u201c]([^"\u201d\n]{4,400})["\u201d]/g)].map(m => m[1]);

  const allRoundsText = Object.values(rounds)
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join('\n');

  const kjvLookup = (ref: string): string | null => {
    const km = opts.kjvMap;
    if (!km) return null;
    const clean = ref.replace(/\s+/g, ' ').trim();
    const cands = [clean, clean.toLowerCase(), clean.replace(/^Psalm /i, 'Psalms '), clean.replace(/^Psalm /i, 'Psalms ').toLowerCase()];
    if (km instanceof Map) {
      for (const c of cands) {
        const hit = km.get(c);
        if (hit) return hit;
      }
      return null;
    }
    for (const c of cands) {
      const hit = km[c];
      if (hit) return hit;
    }
    return null;
  };

  const hasKjvMap =
    opts.kjvMap instanceof Map
      ? opts.kjvMap.size > 0
      : Boolean(opts.kjvMap && Object.keys(opts.kjvMap).length > 0);

  const correctedResultLines = lines.filter(l => /^CORRECTED\s+RESULT\s*:/i.test(l));
  const correctedResultCount = correctedResultLines.length;

  const CORRECTED_RULE_PFX =
    '(?:(?:[-\\u2022>]\\s*|\\d+[.)]\\s*)?(?:(?:CURED|CHANGE(?:\\s+TO)?|RESTATED)\\s*(?:--|\\u2014|\\u2013|:|\\|\\|)?\\s*)?(?:K|E)-[A-Z0-9-]+(?:\\s*\\([^)\\n]*\\))?\\s*(?::|--|\\|\\||\\u2014|\\u2013)\\s*)?';
  const CORRECTED_COUNT_LINE_RE = new RegExp(
    `^${CORRECTED_RULE_PFX}(?:CORRECTED\\s+STANDING\\s*:[^\\n]*?(?:--|\\u2014|\\u2013|;|\\|\\|)\\s*)?CORRECTED\\s+COUNT\\s*:\\s*(DEFENDER|CHALLENGER)?\\s*(?:CONCEDED\\s+LINKS\\s*[:=]?\\s*)?(\\d+)\\b`,
    'i',
  );
  const CORRECTED_STANDING_LINE_RE = new RegExp(
    `^${CORRECTED_RULE_PFX}(?:CORRECTED\\s+COUNT\\s*:[^\\n]*?(?:--|\\u2014|\\u2013|;|\\|\\|)\\s*)?CORRECTED\\s+STANDING\\s*:\\s*(DEFENDER|CHALLENGER|DEFENSE|CHALLENGE)?\\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\\b`,
    'i',
  );

  const parseCorrectedCounts = (side: string): Array<{ n: number; line: string }> => {
    const sd = String(side || '').toUpperCase();
    const out: Array<{ n: number; line: string }> = [];
    for (const l of lines) {
      const m = l.match(CORRECTED_COUNT_LINE_RE);
      if (!m) continue;
      const lineSide = (m[1] || 'DEFENDER').toUpperCase();
      if (!sd || sd === 'JUDGE' || lineSide === sd) {
        out.push({ n: Number(m[2]), line: l });
      }
    }
    return out;
  };

  const parseCorrectedStandings = (side: string): Array<{ st: string; line: string }> => {
    const sd = String(side || '').toUpperCase();
    const out: Array<{ st: string; line: string }> = [];
    for (const l of lines) {
      const m = l.match(CORRECTED_STANDING_LINE_RE);
      if (!m) continue;
      const rawSide = (m[1] || 'DEFENDER').toUpperCase();
      const lineSide = rawSide.startsWith('CHAL') ? 'CHALLENGER' : 'DEFENDER';
      if (!sd || sd === 'JUDGE' || lineSide === sd) {
        out.push({ st: m[2].toUpperCase(), line: l });
      }
    }
    return out;
  };

  const RETIRED_STATE_RE =
    /\bno\s+(?:single\s+)?(?:verse|witness|passage|text)\s+(?:in\s+(?:its|their)\s+own\s+words\s+)?(?:states?|says?|names?|explicitly\s+states?)\b|\bin\s+(?:its|their|his|her)\s+own\s+words\b|\bnone\s+of\s+(?:the\s+)?(?:verses|witnesses)\s+states?\b/i;

  const checkKCount = (
    item: CureRuleItemLike,
    respLine: string | null,
    noneWhy: string,
  ): CureSubstanceItemResult => {
    const rule = String(item.rule || '').toUpperCase();
    const link = String(item.link || item.pair || '');
    const side = String(item.side || 'DEFENDER').toUpperCase();
    const cs = parseCorrectedCounts(side);
    const ns = [...new Set(cs.map(c => c.n))];
    const ss = parseCorrectedStandings(side);
    const sv = [...new Set(ss.map(s => s.st))];

    if (ns.length > 1) {
      return {
        rule,
        link,
        status: 'UNCURED',
        why: `two differing CORRECTED COUNT lines for ${side}`,
        silent: false,
        trial_skipped: false,
        response_line: cs[0]?.line || respLine,
        retracted: false,
      };
    }
    if (sv.length > 1) {
      return {
        rule,
        link,
        status: 'UNCURED',
        why: `two differing CORRECTED STANDING lines for ${side}`,
        silent: false,
        trial_skipped: false,
        response_line: ss[0]?.line || respLine,
        retracted: false,
      };
    }

    // Wave AN v2 (`AN-3`, Ruling 412): compute `isOorCountedItem`, minimum required count
    // (`Math.max(1, distinctNamedLinksCount)`), and explicit `TOUCHES NO LINK: <5+ words>` retag
    // BEFORE both the restated branch and the corrected-count branch so neither count-0/undercount
    // escapes nor valid `TOUCHES NO LINK` retags dead-end.
    const isOorCountedItem = /\bOOR\s+COUNTED\b/i.test(link);
    const minRequiredOor = (() => {
      if (!isOorCountedItem) return 0;
      const explicitMin = Number((item as Record<string, unknown>).min_required_count || 0);
      if (Number.isInteger(explicitMin) && explicitMin >= 1) return explicitMin;
      const whyDistinctM = String(item.why || '').match(/\bmarks\s+(\d+)\s+distinct\b/i);
      if (whyDistinctM) return Math.max(1, Number(whyDistinctM[1]));
      return 1;
    })();
    // Wave AN v3 (`AN-6`): NEVER fall back to unscoped `lines.join('\n')` when `respLine` is null,
    // so an unrelated `K-S3` `TOUCHES NO LINK` line cannot be stolen by a silent `K-G7 OOR COUNTED` item.
    const oorScanText = respLine || '';
    const oorTnlM = isOorCountedItem ? oorScanText.match(/\bTOUCHES\s+NO\s+LINK\b\s*:?\s*(.*)$/i) : null;
    const oorTouchesNoLink = Boolean(
      oorTnlM && oorTnlM[1].split(/\s+/).filter(Boolean).length >= 5,
    );

    // If neither CORRECTED COUNT nor CORRECTED STANDING was given, allow explicit TOUCHES NO LINK
    // retag for OOR COUNTED items or explicit CHANGE TO / RESTATED standing or count line
    if (ns.length === 0 && sv.length === 0) {
      if (isOorCountedItem && oorTouchesNoLink) {
        return {
          rule,
          link,
          status: 'CURED',
          why: `CURED (${rule}): OOR closing line(s) retagged TOUCHES NO LINK with reason (Ruling 412)`,
          silent: false,
          trial_skipped: false,
          response_line: respLine || oorScanText,
          retracted: false,
        };
      }
      const restatedSt = respLine?.match(/\b(?:DEFENSE|CHALLENGE)\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i);
      const restatedCnt = respLine?.match(/\b(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*(\d+)\b/i);
      if (restatedSt || restatedCnt) {
        const cntVal = restatedCnt ? Number(restatedCnt[1]) : null;
        const stVal = restatedSt ? restatedSt[1].toUpperCase() : null;
        if (isOorCountedItem && (cntVal === null || cntVal < minRequiredOor)) {
          return {
            rule,
            link,
            status: 'UNCURED',
            why: `restated count ${cntVal ?? 0} is below required ${minRequiredOor} COUNTED OOR link(s) for ${side}; raise count >= ${minRequiredOor} or retag the OOR line(s) TOUCHES NO LINK: <5+ words> (Ruling 412)`,
            silent: false,
            trial_skipped: false,
            response_line: respLine,
            retracted: false,
          };
        }
        if (cntVal !== null && cntVal > 0 && (stVal === 'SELF-SUPPORTED' || stVal === 'UNBROKEN' || stVal === 'UNPROVEN')) {
          return {
            rule,
            link,
            status: 'UNCURED',
            why: `count ${cntVal} contradicts ${stVal} standing (LIB[1120])`,
            silent: false,
            trial_skipped: false,
            response_line: respLine,
            retracted: false,
          };
        }
        return {
          rule,
          link,
          status: 'CURED',
          why: `CURED (${rule}): restated standing/count synchronized`,
          silent: false,
          trial_skipped: false,
          response_line: respLine,
          retracted: false,
        };
      }
      return {
        rule,
        link,
        status: 'UNCURED',
        why: `no CORRECTED COUNT or CORRECTED STANDING for ${side} and ${noneWhy} for ${link}`,
        silent: !respLine,
        trial_skipped: false,
        response_line: respLine,
        retracted: false,
      };
    }

    // Arithmetic standing-vs-count recompute (LIB[1116..1121])
    const effectiveCount: number | null =
      ns.length === 1
        ? ns[0]
        : (() => {
            const mLine = (ss[0]?.line || respLine || String(item.line || '')).match(/\b(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*(\d+)\b/i);
            return mLine ? Number(mLine[1]) : null;
          })();
    if (effectiveCount !== null) {
      const n = effectiveCount;
      const st = sv.length === 1 ? sv[0] : null;
      if (isOorCountedItem && n < minRequiredOor && !oorTouchesNoLink) {
        return {
          rule,
          link,
          status: 'UNCURED',
          why: `count ${n} is below required ${minRequiredOor} COUNTED OOR link(s) for ${side}; raise count >= ${minRequiredOor} or retag the OOR line(s) TOUCHES NO LINK: <5+ words> (Ruling 412)`,
          silent: false,
          trial_skipped: false,
          response_line: cs[0]?.line || ss[0]?.line || respLine,
          retracted: false,
        };
      }
      if (n > 0 && (st === 'SELF-SUPPORTED' || st === 'UNBROKEN' || st === 'UNPROVEN')) {
        return {
          rule,
          link,
          status: 'UNCURED',
          why: `count ${n} makes ${side} standing PROP-DEPENDENT or COLLAPSED; reply reads ${st}`,
          silent: false,
          trial_skipped: false,
          response_line: ss[0]?.line || cs[0]?.line || respLine,
          retracted: false,
        };
      }
      if (n === 0 && st && st !== 'SELF-SUPPORTED' && st !== 'UNBROKEN' && st !== 'UNPROVEN') {
        return {
          rule,
          link,
          status: 'UNCURED',
          why: `count 0 makes ${side} standing SELF-SUPPORTED or UNPROVEN; reply reads ${st}`,
          silent: false,
          trial_skipped: false,
          response_line: ss[0]?.line || cs[0]?.line || respLine,
          retracted: false,
        };
      }
    }

    return {
      rule,
      link,
      status: 'CURED',
      why: `counted: ${side}${ns.length ? ` COUNT ${ns[0]}` : ''}${sv.length ? `, STANDING ${sv[0]}` : ''}`,
      silent: false,
      trial_skipped: false,
      response_line: cs[0]?.line || ss[0]?.line || respLine,
      retracted: false,
    };
  };

  const results: CureSubstanceItemResult[] = [];
  const usedKs3LineIdxs = new Set<number>();
  const usedRuleBlockIdxs = new Set<number>();
  const isSyntheticCureLink = (r: string, rawLink: string): boolean => {
    if (r === 'K-L4LEN') return true;
    const lk = String(rawLink || '').trim();
    if (!lk) return false;
    return /^(?:\[L4\]\s+line\s+#\d+|(?:(?:FORCED|WHICH\s+HOLDS|KEYSTONE|RESULT|CLAUSE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CONCEDED\s+LINKS|CHALLENGER\s+CONCEDED\s+LINKS|RULING|ANSWER\s+CHECK|D\d+\s+vs\.?\s+C\d+)\s+)?\[L4\]\s+#\d+|L4\s+#\d+|#\d+)$/i.test(
      lk,
    );
  };
  const enforcedLiveCount = (items || []).filter(
    it => Boolean(it && it.trial_skipped !== true && enfLive(it)),
  ).length;

  for (const item of items || []) {
    const rule = String(item?.rule || 'UNKNOWN').toUpperCase();
    const link = String(item?.link || item?.pair || '');
    const pairKey = String(item?.pair || link).toUpperCase();

    const tsCheck = evaluateTrialSkippedCureItem(item, cureTrialResend, enforcedLiveCount);
    if (tsCheck.handled) {
      results.push({
        rule,
        link,
        status: 'UNCURED',
        why: tsCheck.why || 'skipped LLM cure under cure_trial_resend=false',
        silent: false,
        trial_skipped: true,
        response_line: null,
        retracted: false,
      });
      continue;
    }

    if (k7cc2024(item)) {
      results.push({
        rule,
        link,
        status: 'CURED',
        why: "the link is broken by the engine's confirmed closing contradiction, which no count carries (pkgK7C)",
        silent: false,
        trial_skipped: false,
        response_line: null,
        retracted: false,
      });
      continue;
    }

    const mls = mlsCure(item, txt, items, { rounds: opts.rounds, sentenceUnits: opts.sentenceUnits });
    if (mls) {
      results.push({
        rule,
        link,
        status: mls.st,
        why: mls.why,
        silent: mls.line === null,
        trial_skipped: false,
        response_line: mls.line,
        retracted: mls.retracted,
        trial_only_retraction: mls.trial_only_retraction,
      });
      continue;
    }

    const normPairKey = normCurePairCompare(pairKey);
    const blockMatchesRule = (b: MultilineCureBlock) => cureBlockMatchesRule(b, rule);
    const syntheticLink = isSyntheticCureLink(rule, pairKey);
    const itemExplicitPair = normCurePairCompare(String((item as { pair?: unknown }).pair || ''));
    const pickUnusedBlock = (pred: (b: MultilineCureBlock) => boolean): MultilineCureBlock | null => {
      for (let bi = 0; bi < multilineBlocks.length; bi++) {
        if (usedRuleBlockIdxs.has(bi)) continue;
        if (pred(multilineBlocks[bi])) {
          usedRuleBlockIdxs.add(bi);
          return multilineBlocks[bi];
        }
      }
      return null;
    };
    const matchedBlock =
      pickUnusedBlock(
        b => blockMatchesRule(b) && Boolean(normPairKey) && normCurePairContains(b.header, normPairKey),
      ) ||
      multilineBlocks.find(
        b => blockMatchesRule(b) && Boolean(normPairKey) && normCurePairContains(b.header, normPairKey),
      ) ||
      (!normPairKey ? pickUnusedBlock(b => blockMatchesRule(b)) || multilineBlocks.find(b => blockMatchesRule(b)) || null : null) ||
      (syntheticLink && itemExplicitPair
        ? pickUnusedBlock(b => blockMatchesRule(b) && normCurePairContains(b.header, itemExplicitPair))
        : null) ||
      (syntheticLink
        ? pickUnusedBlock(b => {
            if (!blockMatchesRule(b)) return false;
            if (!itemExplicitPair) return true;
            const hdrPairM = normCurePairCompare(b.header).match(/\b(D\d+\s+VS\s+C\d+)\b/);
            return !hdrPairM || hdrPairM[1] === itemExplicitPair;
          }) || multilineBlocks.find(b => blockMatchesRule(b)) || null
        : null);

    // Wave AN v3 (`AN-9`): compare the full `(SIDE, ROUND, #N)` tuple (e.g. `DEFENDER CR4 #1` vs
    // `CHALLENGER DR4 #1` vs `DEFENDER CR3 #1`), never only `#N`, so silent items on one side/round
    // cannot steal multiline body lines from another side/round's `#1` block.
    const extractKs3Tuple = (s: string): string | null => {
      const m = s.match(/\b(DEFENDER|CHALLENGER)\s+((?:CR|DR)[1-4])\s*#(\d+)\b/i);
      return m ? `${m[1].toUpperCase()} ${m[2].toUpperCase()} #${m[3]}` : null;
    };
    const itemKs3Tuple = rule === 'K-S3' ? extractKs3Tuple(normPairKey) : null;
    const isLineOwnedByOtherIndexedKs3Block = (lineIdx: number): boolean => {
      if (!itemKs3Tuple) return false;
      return multilineBlocks.some(b => {
        if (!b.line_indices || !b.line_indices.includes(lineIdx)) return false;
        const hdrTuple = extractKs3Tuple(b.header);
        return Boolean(hdrTuple && hdrTuple !== itemKs3Tuple);
      });
    };

    const findScopedLine = (pred: (l: string) => boolean): string | null => {
      for (let li = 0; li < rawIndexedLines.length; li++) {
        const l = rawIndexedLines[li];
        if (!l) continue;
        if (isLineOwnedByOtherCureRule(li, rule, multilineBlocks)) continue;
        if (isLineOwnedByOtherIndexedKs3Block(li)) continue;
        if (pred(l)) return l;
      }
      return null;
    };

    // Wave R (`BUG-TS15-2`): match unprefixed `OUT-OF-ROUND CONCESSIONS` cure lines
    // (`CHALLENGER | [DR4] | "..." -- TOUCHES NO LINK: ...`, Run 15 row `78731`) for `K-S3`,
    // preferring unused lines whose quoted words overlap `item.line`, and NEVER letting a
    // `RULING -- D<n> -- STANDS` line steal a `K-S3` fallback match.
    const findKs3MatchedLine = (): string | null => {
      if (rule !== 'K-S3') return null;
      const itemWords = new Set(
        normWords(String(item?.line || ''))
          .split(' ')
          .filter(w => w.length >= 4 && !/^(?:defender|challenger|grant|grants|that|this|with|from|into|have|been|were|which)$/.test(w)),
      );
      const ks3TargetSide = /\bCHALLENGER\b/i.test(normPairKey)
        ? 'CHALLENGER'
        : /\bDEFENDER\b/i.test(normPairKey)
          ? 'DEFENDER'
          : '';
      const ks3TargetRound = (normPairKey.match(/\b((?:CR|DR)[1-4])\b/i) || [])[1]?.toUpperCase() || '';
      // Wave AN (`BUG-R34-2`) + v3 (`AN-9`): if a multi-line `K-S3` block explicitly names this
      // item's full `(SIDE, ROUND, #N)` tuple, prefer that exact block without colliding.
      if (itemKs3Tuple && matchedBlock && normCurePairContains(matchedBlock.header, normPairKey)) {
        return combineMultilineBlock(matchedBlock);
      }
      const candidates: Array<{ li: number; l: string; score: number }> = [];
      for (let li = 0; li < rawIndexedLines.length; li++) {
        const l = rawIndexedLines[li];
        if (!l || /^RULING\b/i.test(l)) continue;
        if (isLineOwnedByOtherCureRule(li, rule, multilineBlocks)) continue;
        if (isLineOwnedByOtherIndexedKs3Block(li)) continue;
        if (!matchCureResponseRule(l, rule)) continue;
        const lineTuple = extractKs3Tuple(l);
        if (itemKs3Tuple && lineTuple && lineTuple !== itemKs3Tuple) continue;
        const isOorShape = /^(?:(?:Line\s*:\s*)?(?:K-S3\b[^:\n]*:\s*)?(?:CURED\s*(?:--|\u2014|\u2013|:)\s*)?)?(?:DEFENDER|CHALLENGER)\s*\|\s*\[?(?:CR|DR)[1-4]\]?\s*\|/i.test(l);
        const isKs3AnswerShape = /\b(?:TOUCHES\s+NO\s+LINK|COUNTED|NOT\s+HELD)\b/i.test(l);
        // Wave AI (`sol 85192..85202`): also match explicit `K-S3`-labeled cure lines carrying
        // four-layer tags (`[L1]`..`[L4]`) that paraphrase no-additional-surrender rather than
        // repeating `TOUCHES NO LINK` verbatim (still graded strictly downstream by E-4L!).
        const isExplicitKs3CureLine =
          /^(?:[-\u2022>]\s*|\d+[.)]\s*)?(?:CURED\s*(?:--|\u2014|\u2013|:)\s*)?K-S3\b/i.test(l) &&
          /\[L[1-4]\]/i.test(l);
        if (!isOorShape && !isKs3AnswerShape && !isExplicitKs3CureLine) continue;
        // Wave AF (`BUG-R27-4L-2`): skip bare `Item N --/\u2014 K-S3 (...): CURED, TOUCHES NO LINK with reason.`
        // summary headers when they have a multi-line body (or lack an OOR payload pipe `|`), so
        // `83605` matches its real `DEFENDER | CR4 | "I grant that 'born of women'..."` body line
        // instead of `Item 4`'s bare heading line!
        const isBareItemSummaryHdr =
          CURE_ITEM_HEADER_RE.test(l) &&
          !isOorShape &&
          !/\[L[1-4]\]/i.test(l) &&
          rawIndexedLines.some(other =>
            /^(?:Line\s*:\s*)?(?:DEFENDER|CHALLENGER)\s*\|\s*\[?(?:CR|DR)[1-4]\]?\s*\|/i.test(other),
          );
        if (isBareItemSummaryHdr) continue;
        if (ks3TargetSide && /^(?:Line\s*:\s*)?(?:DEFENDER|CHALLENGER)\s*\|/i.test(l) && !new RegExp(`^(?:Line\\s*:\\s*)?${ks3TargetSide}\\s*\\|`, 'i').test(l)) {
          continue;
        }
        if (ks3TargetRound && /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(l) && !new RegExp(`\\[?${ks3TargetRound}\\]?`, 'i').test(l)) {
          continue;
        }
        const lw = new Set(normWords(l).split(' ').filter(w => w.length >= 4));
        let overlap = 0;
        for (const w of itemWords) if (lw.has(w)) overlap++;
        const exactIdxBonus = itemKs3Tuple && lineTuple === itemKs3Tuple ? 500 : 0;
        const explicitKs3Bonus = /\bK-S3\b/i.test(l) ? 2 : 0;
        const unusedBonus = usedKs3LineIdxs.has(li) ? 0 : 100;
        const oorBonus = isOorShape ? 15 : 0;
        candidates.push({ li, l, score: exactIdxBonus + unusedBonus + overlap * 10 + oorBonus + explicitKs3Bonus });
      }
      if (candidates.length === 0) return null;
      candidates.sort((a, b) => b.score - a.score || a.li - b.li);
      usedKs3LineIdxs.add(candidates[0].li);
      return candidates[0].l;
    };

    const ks3MatchedLine = findKs3MatchedLine();

    const rawRespLine = ks3MatchedLine
      ? ks3MatchedLine
      : matchedBlock
      ? combineMultilineBlock(matchedBlock)
      : findScopedLine(
          l =>
            !(rule === 'K-S3' && /^RULING\b/i.test(l)) &&
            matchCureResponseRule(l, rule) &&
            Boolean(normPairKey) &&
            normCurePairContains(l, normPairKey),
        ) ||
        findScopedLine(
          l =>
            !(rule === 'K-S3' && /^RULING\b/i.test(l)) &&
            matchCureResponseRule(l, rule) &&
            (/^(?:RESTATED|RETRACTED|CHANGE\s+TO|FORCED|CORRECTED|STATEMENT|RESPONSE|RULING|CONTRADICTION|NOT\s+HELD|PRESSED|COUNTED|TOUCHES\s+NO\s+LINK|STANDS\s+WITHOUT\s+IT|CONCEDED|REASSERTED|REFERENCE)/i.test(
              l.replace(/^["'\u201c\u2018\s]+|["'\u201d\u2019\s]+$/g, ''),
            ) ||
              (syntheticLink && CURE_INLINE_WRAPPER_RE.test(l))),
        ) ||
        null;

    const inlineUnwrap = rawRespLine ? rawRespLine.match(CURE_INLINE_WRAPPER_RE) : null;
    const respLine = inlineUnwrap ? inlineUnwrap[1].trim() : rawRespLine;

    const stmtLine =
      (matchedBlock ? matchedBlock.body_lines.find(l => /^STATEMENT\s*:/i.test(l)) || null : null) ||
      lines.find(
        l =>
          /^STATEMENT\s*:/i.test(l) &&
          (matchCureResponseRule(l, rule) || (normPairKey && normCurePairContains(l, normPairKey))),
      ) ||
      lines.find(l => /^STATEMENT\s*:/i.test(l) && matchCureResponseRule(l, rule)) ||
      null;

    // Retraction handling (enforcing cureReasoned + LIB[3497] L61 non-retractable LAY kinds)
    const layKindPre = String((item as Record<string, unknown>).kind || '').toUpperCase();
    const isRetracted = Boolean(
      respLine &&
        /\bRETRACTED\b/i.test(respLine) &&
        !/\b(?:not|no|never)\s+(?:yet\s+)?(?:been\s+)?RETRACTED\b|\b(?:is|was|are|were|has|have|had)\s+(?:not|never)\s+(?:yet\s+)?(?:been\s+)?RETRACTED\b/i.test(
          respLine,
        ),
    );
    const layForbidsRetract =
      (rule === 'K-LYR' || rule === 'E-LAY') &&
      ['RESULT', 'KEYSTONE', 'ADVERSE-AC', 'ADVERSE-PREM'].includes(layKindPre);
    if (isRetracted && layForbidsRetract) {
      results.push({
        rule,
        link,
        status: 'UNCURED',
        why: `RETRACTED is not permitted on ${layKindPre} (${rule}, LIB[3497] L61)`,
        silent: false,
        trial_skipped: false,
        response_line: respLine,
        retracted: false,
      });
      continue;
    }
    if (isRetracted && rule === 'K-L4LEN') {
      results.push({
        rule,
        link,
        status: 'UNCURED',
        why: `RETRACTED is not permitted on K-L4LEN. ${JUDGE_L4_MAX_CHARS_RULE}`,
        silent: false,
        trial_skipped: false,
        response_line: respLine,
        retracted: false,
      });
      continue;
    }
    // Wave AN v2 (`AN-3`, Ruling 412): exclude `K-G7 (<SIDE> OOR COUNTED)` from the generic
    // `isRetracted` shortcut unless the reply explicitly retags the OOR line(s) `TOUCHES NO LINK: <5+ words>`.
    if (isRetracted && rule === 'K-G7' && /\bOOR\s+COUNTED\b/i.test(link)) {
      const tnlM = respLine!.match(/\bTOUCHES\s+NO\s+LINK\b\s*:?\s*(.*)$/i);
      const hasTnlReason = Boolean(tnlM && tnlM[1].split(/\s+/).filter(Boolean).length >= 5);
      if (!hasTnlReason) {
        results.push({
          rule,
          link,
          status: 'UNCURED',
          why: `RETRACTED for ${link} (Ruling 412) requires raising count or explicitly retagging the OOR line(s) TOUCHES NO LINK: <5+ words>`,
          silent: false,
          trial_skipped: false,
          response_line: respLine,
          retracted: false,
        });
        continue;
      }
      results.push({
        rule,
        link,
        status: 'CURED',
        why: `CURED (${rule}): OOR closing line(s) retracted and retagged TOUCHES NO LINK with reason (Ruling 412)`,
        silent: false,
        trial_skipped: false,
        response_line: respLine,
        retracted: true,
      });
      continue;
    }
    if (isRetracted && !['K-G6', 'K-G8', 'K-S3', 'K-L4LEN', 'K-W', 'K-V', 'K-RUL'].includes(rule)) {
      const needsReasonedPair = Boolean(/\bD\d+\s+vs\.?\s+C\d+\b/i.test(pairKey));
      const hasReason =
        /\[(?:CR|DR)[1-4]\]/i.test(respLine!) ||
        extractQuotes(respLine!).length > 0 ||
        /\d+:\d+/.test(respLine!) ||
        (needsReasonedPair && reasonedSet.has(pairKey));
      if (!hasReason && ['K-G1', 'K-G4', 'K-G7', 'K-C'].includes(rule)) {
        results.push({
          rule,
          link,
          status: 'UNCURED',
          why: `RETRACTED for ${link} lacks a reason naming the round and its words or verse (LIB[1107])`,
          silent: false,
          trial_skipped: false,
          response_line: respLine,
          retracted: false,
        });
        continue;
      }
      // Wave AS (`WALL-15804`): `K-SC` retraction requires an explicit replacement KEYSTONE line
      // (`STANDS` when curing an ungrounded BROKEN/WITHDRAWN keystone; `BROKEN|WITHDRAWN` or updated
      // `RULING` card when curing a stale RULING card contradiction).
      if (rule === 'K-SC') {
        const isUngroundedKeystoneBreak = /graded\s+(?:BROKEN|WITHDRAWN)\b/i.test(String(item.why || ''));
        // Strip leading `RETRACT(ED): <old KEYSTONE line>` echo so a bare retraction echoing the old line never self-cures.
        const replyWithoutRetractEcho = lines
          .join('\n')
          .replace(/\bRETRACT(?:ED)?\s*(?::|--|\u2014|\u2013|-)?\s*KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(?:STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/gi, '');
        const hasFix = isUngroundedKeystoneBreak
          ? /\bKEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*STANDS\b/i.test(replyWithoutRetractEcho)
          : /\bKEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(?:BROKEN|WITHDRAWN|CONCEDED)\b/i.test(replyWithoutRetractEcho) ||
            /\bRULING\s*(?:--|\u2014|\u2013|:)\s*[^\n]{0,48}\b(?:D\d+|keystone)\b[^\n]{0,48}\b(?:STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/i.test(
              replyWithoutRetractEcho,
            ) ||
            /\bCONCEDED\s+LINKS\s*:\s*\d+/i.test(replyWithoutRetractEcho);
        if (!hasFix) {
          results.push({
            rule,
            link,
            status: 'UNCURED',
            why: isUngroundedKeystoneBreak
              ? `RETRACTED for ${link} (K-SC) requires an explicit replacement KEYSTONE: D<n> -- STANDS line (Commitment 15)`
              : `RETRACTED for ${link} (K-SC) requires an explicit replacement KEYSTONE or updated RULING card (Commitment 15)`,
            silent: false,
            trial_skipped: false,
            response_line: respLine,
            retracted: false,
          });
          continue;
        }
      }
      results.push({
        rule,
        link,
        status: 'CURED',
        why: `retracted (${rule})`,
        silent: false,
        trial_skipped: false,
        response_line: respLine,
        retracted: true,
      });
      continue;
    }

    // K-G6 / K-G7 / K-G8 (LIB[1113..1128])
    if (rule === 'K-G6') {
      if (stmtLine && allRoundsText && extractQuotes(stmtLine).some(q => quoteFoundIn(q, allRoundsText))) {
        results.push({
          rule,
          link,
          status: 'CURED',
          why: 'statement quotes the transcript (LIB[1122])',
          silent: false,
          trial_skipped: false,
          response_line: stmtLine,
          retracted: false,
        });
        continue;
      }
      results.push(checkKCount(item, respLine, 'no statement quoting the transcript'));
      continue;
    }
    if (rule === 'K-G7') {
      const hasForced = Boolean(
        respLine && /\bFORCED(?:\s*\([^)]*\))?\s*:/i.test(respLine) && /\bMEANS\b/i.test(respLine) && /\bANSWER\b/i.test(respLine),
      );
      if (hasForced) {
        results.push({
          rule,
          link,
          status: 'CURED',
          why: `forced link: a FORCED line for ${link} (pkgKG7)`,
          silent: false,
          trial_skipped: false,
          response_line: respLine,
          retracted: false,
        });
        continue;
      }
      results.push(checkKCount(item, respLine, 'no RETRACTED or FORCED line'));
      continue;
    }
    if (rule === 'K-G8') {
      results.push(checkKCount(item, respLine, 'no other cure'));
      continue;
    }

    // Wave BG (`BUG-TS55-2`, `DEF-WBG-2`): Explicit `K-AC-MISS` cure check runs BEFORE the
    // `!respLine && !stmtLine` early exit so judges who reply with bare individual `ANSWER CHECK:`
    // lines (with or without repeating `K-AC-MISS`) are evaluated deterministically against ALL
    // missing ledger verses named in `item.why` and rejected on any catch-all line or missing ref.
    if (rule === 'K-AC-MISS') {
      const validAcLines: string[] = [];
      let hasCatchall = false;
      const coveredKeys = new Set<string>();
      for (const rawLn of lines) {
        let cleaned = String(rawLn || '').trim().replace(/^[*_`>\-\u2022]+\s*/, '');
        cleaned = cleaned
          .replace(/^(?:(?:ITEM\s+\d+|SENDBACK\s+\d+)\s*(?:--|:|\|)\s*)?(?:K-AC-MISS\s*(?:--|:|\|)\s*)?(?:CHANGE\s+TO|RESTATED)\s*:\s*/i, '')
          .trim();
        const acM = cleaned.match(/^ANSWER\s+CHECK\s*:\s*(.+)$/i);
        if (!acM) continue;
        const body = acM[1].trim();
        const subj = body.split(/\s*(?:--|\u2014|\u2013)\s*/)[0].trim();
        if (ANSWER_CHECK_CATCHALL_RE.test(subj) || ANSWER_CHECK_CATCHALL_RE.test(body)) {
          hasCatchall = true;
          continue;
        }
        const refKeys = canonicalizeAnswerCheckRef(subj);
        const hasGrade = /\b(?:MEETS|MISSES|FAILS)\b/i.test(body);
        if (refKeys.length > 0 && hasGrade) {
          validAcLines.push(cleaned);
          for (const k of refKeys) coveredKeys.add(k);
        }
      }
      const requiredRefs: Array<{ key: string; label: string }> = [];
      const whyStr = String(item.why || '');
      const missM = whyStr.match(/ledger\s+verse\(s\):\s*([^.\n]+)/i);
      if (missM && missM[1]) {
        for (const tok of missM[1].split(',')) {
          const lbl = tok.trim();
          const ks = canonicalizeAnswerCheckRef(lbl);
          if (ks.length > 0 && !requiredRefs.some(r => r.key === ks[0])) {
            requiredRefs.push({ key: ks[0], label: lbl });
          }
        }
      }
      const stillMissing = requiredRefs.filter(r => !coveredKeys.has(r.key)).map(r => r.label);
      const curedOk = validAcLines.length > 0 && !hasCatchall && stillMissing.length === 0;
      const failWhy = hasCatchall
        ? 'K-AC-MISS reply still uses a catch-all ANSWER CHECK line instead of individual ledger verses'
        : validAcLines.length === 0
          ? 'K-AC-MISS reply provides no valid individual ANSWER CHECK: <Book Ch:V> ... MEETS|MISSES|FAILS lines'
          : `K-AC-MISS reply still omits ${stillMissing.length} missing ledger verse(s): ${stillMissing.slice(0, 10).join(', ')}${stillMissing.length > 10 ? ` (+${stillMissing.length - 10} more)` : ''}`;
      results.push({
        rule,
        link,
        status: curedOk ? 'CURED' : 'UNCURED',
        why: curedOk
          ? `CURED (K-AC-MISS): wrote ${validAcLines.length} individual ANSWER CHECK line(s) covering all required ledger verses with 0 catch-all lines`
          : failWhy,
        silent: validAcLines.length === 0 && !hasCatchall && !respLine && !stmtLine,
        trial_skipped: false,
        response_line: validAcLines.length > 0 ? validAcLines.join(' | ') : (respLine || stmtLine || null),
        retracted: false,
      });
      continue;
    }

    if (!respLine && !stmtLine) {
      results.push({
        rule,
        link,
        status: 'UNCURED',
        why: enfTrialWhy({ ...item, silent: true }, `no written cure response for ${rule} (${link})`),
        silent: true,
        trial_skipped: false,
        response_line: null,
        retracted: false,
      });
      continue;
    }

    const activeLine = respLine || stmtLine!;

    // K-C / K-S2 (LIB[1244..1252])
    if (rule === 'K-C' || rule === 'K-S2') {
      if (RETIRED_STATE_RE.test(activeLine)) {
        results.push({
          rule,
          link,
          status: 'UNCURED',
          why: 'the restated line keeps the ground that a verse does not state the link (LIB[1246])',
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }
      const gradeM = activeLine.match(/(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|STANDS|UNDERDETERMINED)\b/i);
      const kcCheck = checkKcRestatedResultRequirement(item.line, gradeM ? gradeM[1] : '', correctedResultCount);
      if (!kcCheck.cured) {
        results.push({
          rule,
          link,
          status: 'UNCURED',
          why: kcCheck.reason,
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }
      const hasL1 = /\[L1\]/i.test(activeLine) || extractQuotes(activeLine).length > 0;
      const hasL2 = /\[L2\]|\b[GH]\d{1,5}\b/i.test(activeLine);
      const hasL3 = /\[L3\]/i.test(activeLine);
      const kCount = (hasL1 ? 1 : 0) + (hasL2 ? 1 : 0) + (hasL3 ? 1 : 0);
      const stmtHas2 =
        stmtLine != null &&
        !RETIRED_STATE_RE.test(stmtLine) &&
        (/\[L1\]/i.test(stmtLine) ? 1 : 0) + (/\[L2\]|\b[GH]\d{1,5}\b/i.test(stmtLine) ? 1 : 0) + (/\[L3\]/i.test(stmtLine) ? 1 : 0) >= 2;
      const ok = kCount >= 2 || stmtHas2 || Boolean(gradeM && !/LINK\s+BROKEN/i.test(gradeM[1]) && reasonedSet.has(pairKey));
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok ? kcCheck.reason : `the restated line names no chain footing (${kCount} layer kind(s) < 2, LIB[1250])`,
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-B / K-LYR / E-LAY (exact LIB[3497] LAY.cure)
    if (rule === 'K-B' || rule === 'K-LYR' || rule === 'E-LAY') {
      const layKind = String((item as Record<string, unknown>).kind || '').toUpperCase();
      const LAY_VERSE_REF_RE = /\b(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}\b/g;
      const LAY_UND_OPEN_RE =
        /(?:\bOPEN\s*:\s*\S|\b(?:leaves?\s+open|left\s+open|open\s+whether|both\s+readings?|both\s+sides?\b|neither\s+side\b|equally\s+consistent|does\s+not\s+settle|undecided|unresolved|compatib(?:le|ility)\s+with\s+both|record\s+does\s+not\s+decide)\b)/i;

      const checkKjvMatch = (text: string): boolean => {
        if (!hasKjvMap) return true;
        const refs = [...text.matchAll(LAY_VERSE_REF_RE)].map(m => m[0]);
        const qs = extractQuotes(text);
        const mapped = refs.map(r => kjvLookup(r)).filter((v): v is string => Boolean(v));
        if (mapped.length === 0 || qs.length === 0) return true;
        return mapped.some(vt => qs.some(q => quoteFoundIn(q, vt)));
      };

      const hasRun6InRounds = (text: string): boolean => {
        const qs = extractQuotes(text);
        if (!allRoundsText.trim()) {
          return qs.some(q => normWords(q).split(' ').filter(Boolean).length >= 6);
        }
        const rn = normWords(allRoundsText);
        return qs.some(q => {
          const ws = normWords(q).split(' ').filter(Boolean);
          if (ws.length < 6) return false;
          for (let idx = 0; idx + 6 <= ws.length; idx++) {
            if (rn.includes(ws.slice(idx, idx + 6).join(' '))) return true;
          }
          return false;
        });
      };

      // Downgrade paths for K-LYR / E-LAY (exact LIB[3497] L66-68)
      if (
        (rule === 'K-LYR' || rule === 'E-LAY') &&
        layKind === 'ADVERSE-COL' &&
        /\bUNDERDETERMINED\b/i.test(activeLine) &&
        !/\bLINK\s+BROKEN\b/i.test(activeLine)
      ) {
        const hasL1Ref = /\[L1\]/i.test(activeLine) && LAY_VERSE_REF_RE.test(activeLine) && extractQuotes(activeLine).length > 0;
        LAY_VERSE_REF_RE.lastIndex = 0;
        const hasOpen = LAY_UND_OPEN_RE.test(activeLine);
        const kjvOk = checkKjvMatch(activeLine);
        const ok = hasL1Ref && hasOpen && kjvOk;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok
            ? 'downgraded to UNDERDETERMINED with counted [L1] and open-point grounds (UND.undOk)'
            : !hasL1Ref || !kjvOk
              ? 'UNDERDETERMINED downgrade lacks counted [L1] verse quotation (UND.undOk)'
              : 'UNDERDETERMINED downgrade does not state what the record leaves open (UND.undOk)',
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }
      if (
        (rule === 'K-LYR' || rule === 'E-LAY') &&
        layKind === 'ADVERSE-COL' &&
        /\bSTANDS\b/i.test(activeLine) &&
        !/\bLINK\s+BROKEN\b/i.test(activeLine)
      ) {
        const hasL1Ref = /\[L1\]/i.test(activeLine) && LAY_VERSE_REF_RE.test(activeLine) && extractQuotes(activeLine).length > 0;
        LAY_VERSE_REF_RE.lastIndex = 0;
        const kjvOk = checkKjvMatch(activeLine);
        const fitOk = hasRun6InRounds(activeLine);
        const ok = hasL1Ref && kjvOk && fitOk;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok
            ? 'downgraded to STANDS with counted [L1] and >=6-word answer fit quote'
            : !hasL1Ref || !kjvOk
              ? 'STANDS downgrade lacks counted [L1] verse quotation'
              : 'STANDS downgrade lacks >=6-word answer fit quote (run6)',
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }
      if ((rule === 'K-LYR' || rule === 'E-LAY') && layKind === 'ADVERSE-AC' && /--\s*MEETS\b/i.test(activeLine)) {
        const hasVerseQ = LAY_VERSE_REF_RE.test(activeLine) && extractQuotes(activeLine).length >= 1;
        LAY_VERSE_REF_RE.lastIndex = 0;
        const kjvOk = checkKjvMatch(activeLine);
        const fitOk = hasRun6InRounds(activeLine);
        const ok = hasVerseQ && kjvOk && fitOk;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok
            ? 'downgraded to MEETS with counted KJV verse quote and >=6-word answer quote (l1q + run6)'
            : !hasVerseQ || !kjvOk
              ? 'MEETS downgrade lacks counted KJV verse quote (l1q)'
              : 'MEETS downgrade lacks >=6 words from the round answer (run6)',
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }
      if ((rule === 'K-LYR' || rule === 'E-LAY') && layKind === 'ADVERSE-PREM' && !/\bUNEXHIBITED\b/i.test(activeLine)) {
        results.push({
          rule,
          link,
          status: 'CURED',
          why: 'spared unlayered UNEXHIBITED premise(s)',
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }

      const l1Idx = activeLine.search(/\[L1\]/i);
      const l3Idx = activeLine.search(/\[L3\]/i);
      const hasL1Tag = l1Idx >= 0;
      const allRefs = [...activeLine.matchAll(LAY_VERSE_REF_RE)].map(m => m[0].replace(/\s+/g, ' ').trim().toLowerCase());
      const l1Refs = l1Idx >= 0 ? [...activeLine.slice(l1Idx, l3Idx > l1Idx ? l3Idx : activeLine.length).matchAll(LAY_VERSE_REF_RE)].map(m => m[0].replace(/\s+/g, ' ').trim().toLowerCase()) : [];
      const l3Refs = l3Idx >= 0 ? [...activeLine.slice(l3Idx).matchAll(LAY_VERSE_REF_RE)].map(m => m[0].replace(/\s+/g, ' ').trim().toLowerCase()) : [];
      const hasL1 = hasL1Tag || extractQuotes(activeLine).length > 0;
      const hasCountedL1 = hasL1Tag && allRefs.length > 0 && extractQuotes(activeLine).length > 0;
      const hasL2 = /\[L2\]|\b[GH]\d{1,5}\b/i.test(activeLine);
      const hasL3Tag = l3Idx >= 0;
      const hasDistinctL3 =
        hasL3Tag &&
        (l3Refs.length > 0
          ? l1Refs.length === 0 || l3Refs.some(r => !l1Refs.includes(r))
          : new Set(allRefs).size >= 2);
      const hasL4 = /\[L4\]|DECIDES\s*\[L4\]/i.test(activeLine);
      const layerCount = (hasL1 ? 1 : 0) + (hasL2 ? 1 : 0) + (hasL3Tag ? 1 : 0);
      const kjvMismatch = !checkKjvMatch(activeLine);

      // KEYSTONE / RESULT collision-label + layer check (LIB[3497] L69-71)
      if ((rule === 'K-LYR' || rule === 'E-LAY') && (layKind === 'KEYSTONE' || layKind === 'RESULT')) {
        const nocol = Boolean((item as Record<string, unknown>).nocol);
        const hasColLabel = nocol || /\bD\d+\s+vs\.?\s+C\d+\b/i.test(activeLine);
        const isAdvRK = /\b(?:BROKEN|WITHDRAWN|CHALLENGER\s+WINS)\b/i.test(activeLine);
        const ok =
          !kjvMismatch &&
          hasColLabel &&
          (isAdvRK ? hasCountedL1 && hasL2 && hasDistinctL3 && hasL4 : hasCountedL1);
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: kjvMismatch
            ? `${rule} restated [L1] quote does not stand in the KJV verse named`
            : !hasColLabel
              ? `${rule} (${layKind}) still names no deciding collision label (e.g. "D1 vs C1", LIB[3497] L69)`
              : ok
                ? `CURED (${rule} ${layKind}): names collision label and carries required layers`
                : `${rule} (${layKind}) still missing required layers (L1=${hasCountedL1}, L2=${hasL2}, L3=${hasDistinctL3}, L4=${hasL4})`,
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }

      const ok =
        !kjvMismatch &&
        (rule === 'K-LYR' || rule === 'E-LAY'
          ? layKind === 'STANDS-L1'
            ? hasCountedL1
            : hasCountedL1 && hasL2 && hasDistinctL3 && hasL4
          : layerCount >= 2);
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: kjvMismatch
          ? `${rule} restated [L1] quote does not stand in the KJV verse named`
          : ok
            ? `CURED (${rule}): restated line exhibits required layers`
            : `${rule} restated line still lacks required layers (L1=${hasCountedL1}, L2=${hasL2}, L3=${hasDistinctL3}, L4=${hasL4})`,
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-G1 (LIB[1089..1100])
    if (rule === 'K-G1') {
      const side = String(item.side || 'DEFENDER').toUpperCase();
      const cs = parseCorrectedCounts(side);
      const pressLine = lines.find(l => /^PRESSED\s*:/i.test(l) && (!pairKey || l.toUpperCase().includes(pairKey))) || activeLine;
      const pressRd = (pressLine.match(/\[(CR[1-4]|DR[1-4])\]/i) || [])[1]?.toUpperCase() || '';
      const validPressRds = side === 'DEFENDER' ? ['DR1', 'DR2'] : ['CR1', 'CR2', 'CR3'];
      const qs = extractQuotes(pressLine);
      const rdText = pressRd ? rounds[pressRd as keyof DebateRoundsMap] : undefined;
      const quoteOk = !rdText || qs.some(q => quoteFoundIn(q, rdText));
      const ok = cs.length === 1 && cs[0].n >= 1 && validPressRds.includes(pressRd) && qs.length > 0 && quoteOk;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? `corrected: ${side} COUNT ${cs[0].n}; pressing quote found in ${pressRd}`
          : `K-G1 requires RETRACTED (with reason) or CORRECTED COUNT >= 1 + PRESSED [${validPressRds.join('/')}] verbatim quote`,
        silent: false,
        trial_skipped: false,
        response_line: pressLine,
        retracted: false,
      });
      continue;
    }

    // K-G3 (LIB[1101..1108])
    if (rule === 'K-G3') {
      const side = String(item.side || 'DEFENDER').toUpperCase();
      const ss = parseCorrectedStandings(side);
      const sv = [...new Set(ss.map(s => s.st))];
      const hasForced = /\bFORCED(?:\s*\([^)]*\))?\s*:/i.test(activeLine) && /\bMEANS\b/i.test(activeLine) && /\bANSWER\b/i.test(activeLine);
      const ok =
        hasForced ||
        (sv.length === 1 && sv[0] !== 'SELF-SUPPORTED' && sv[0] !== 'UNBROKEN' && sv[0] !== 'UNPROVEN');
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: hasForced
          ? `CURED (K-G3/pkgKG7): supplied FORCED line for ${link}`
          : ok
            ? `corrected: ${side} STANDING ${sv[0]}`
            : `K-G3 requires FORCED line (pkgKG7), CORRECTED STANDING != SELF-SUPPORTED, or RETRACTED`,
        silent: false,
        trial_skipped: false,
        response_line: ss[0]?.line || activeLine,
        retracted: false,
      });
      continue;
    }

    // K-G4 / K-F / K-FF / K-FC (LIB[1179..1192] + Wave L BUG-TS9-MULTILINE-CURE pair check + Wave R BUG-TS15-3)
    if (rule === 'K-G4' || rule === 'K-F' || rule === 'K-FF' || rule === 'K-FC') {
      const forcedPairMatches = [
        ...activeLine.matchAll(/\b(?:FORCED|PRESSED)(?:\s*\([^)]*\))?\s*:\s*(D\d+\s+vs\.?\s+C\d+)\b/gi),
      ].map(m => normCurePairCompare(m[1]));
      const forcedPairOk =
        !/^D\d+\s+VS\s+C\d+$/i.test(normPairKey) ||
        forcedPairMatches.length === 0 ||
        forcedPairMatches.includes(normPairKey);
      const hasForced =
        forcedPairOk &&
        /\bFORCED(?:\s*\([^)]*\))?\s*:/i.test(activeLine) &&
        /\bMEANS\s*\[/i.test(activeLine) &&
        /\bANSWER\s*\[/i.test(activeLine) &&
        (rule !== 'K-FC' || /\bCARRIED\s+BY\b/i.test(activeLine)) &&
        (rule !== 'K-FF' || /\bFAILS\s*:\s*["\u201c]/i.test(activeLine));
      // Wave R (`BUG-TS15-3`): accept `K-F` `CURED -- PRESSED: <pair> ... -- MEANS [...]: ... -- ANSWER [...]: ... -- FAILS: ...`
      // ONLY when `forcedPairOk` passes (still rejecting pair typos like `D5 vs C6` for `D4 vs C6`, Run 15 `spark 78694/78695`).
      const hasPressedForced =
        rule === 'K-F' &&
        forcedPairOk &&
        /\bPRESSED\s*:/i.test(activeLine) &&
        /\bMEANS\s*\[/i.test(activeLine) &&
        /\bANSWER\s*\[/i.test(activeLine) &&
        /\bFAILS\s*:/i.test(activeLine);
      // Wave AF (`BUG-R27-4L-2` / `WALL-15568` B5): a bare 0-layer `CHANGE TO UNDERDETERMINED`
      // heading (Run 27 `glm54` `83597`/`83600`) MUST NOT bypass four-layer checks as `CURED`!
      // Require `[L1]`, `[L3]`, and `[L4]` footing on `STANDS`/`UNDERDETERMINED` regrades off `LINK BROKEN`.
      const hasFourLayerDowngradeFooting =
        /\[L1\]/i.test(activeLine) && /\[L3\]/i.test(activeLine) && /\[L4\]/i.test(activeLine);
      const downgraded =
        /\b(?:STANDS|UNDERDETERMINED)\b/i.test(activeLine) &&
        !/\bLINK\s+BROKEN\b/i.test(activeLine) &&
        hasFourLayerDowngradeFooting;
      const hasPressedLine =
        /^PRESSED\s*:/i.test(activeLine) ||
        Boolean(matchedBlock?.body_lines.some(l => /^(?:[-\u2022]\s*)?PRESSED\s*:/i.test(l)));
      const hasPressed =
        rule === 'K-G4' &&
        hasPressedLine &&
        /\[(?:CR[1-3]|DR[1-2])\]/i.test(activeLine) &&
        extractQuotes(activeLine).length > 0;
      const ok = hasForced || hasPressedForced || downgraded || hasPressed;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? `CURED (${rule}): ${hasForced || hasPressedForced ? 'supplied valid FORCED line' : hasPressed ? 'supplied PRESSED quote' : 'regraded off LINK BROKEN'}`
          : !forcedPairOk
            ? `${rule} FORCED line addresses wrong pair (${forcedPairMatches[0]} instead of ${link})`
            : `${rule} reply lacks complete FORCED line (MEANS/ANSWER/FAILS), PRESSED quote, or regrade`,
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-V (LIB[1154..1167] + Wave B BUG-TS4-5: slice UNSUPPORTED-L4 PREMISES section,
    // verify quoted charge words against parseVoidPremiseEntry, and strip quotes before withdrewVoid!)
    if (rule === 'K-V') {
      const premNum = Number(item.premise || (String(link).match(/\d+/) || ['0'])[0]);
      const rawSide = String(item.side || '').trim().toUpperCase();
      const unquotedSideProbe = drvStripQ(`${String(item.line || '')} ${activeLine}`).replace(
        /'[^'\n]{2,300}'/g,
        ' ',
      );
      const side =
        rawSide === 'CHALLENGER' || rawSide === 'DEFENDER'
          ? rawSide
          : /\bCHALLENGER\b/i.test(unquotedSideProbe)
            ? 'CHALLENGER'
            : 'DEFENDER';
      const premRound = side === 'CHALLENGER' ? rounds.CR3 || '' : rounds.DR2 || '';
      const slicePremSection = (txt: string, isChal: boolean): string => {
        if (!txt) return '';
        const primaryRe = isChal
          ? /CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi
          : /UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi;
        let idx = -1;
        for (const m of txt.matchAll(primaryRe)) {
          if (m.index !== undefined) idx = m.index;
        }
        if (idx < 0 && isChal) {
          for (const m of txt.matchAll(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi)) {
            if (m.index !== undefined) idx = m.index;
          }
        }
        return idx >= 0 ? txt.slice(idx) : txt;
      };
      const premSection = slicePremSection(premRound, side === 'CHALLENGER');
      const entryText = premNum > 0 && premSection ? parseVoidPremiseEntry(premSection, premNum) : null;
      const qs = extractQuotes(activeLine);
      const hasKind = /\b(?:negation|universal|stronger|beyond|not\s+make|overreach(?:ing)?|exclusiv(?:ity|e))\b/i.test(activeLine);
      const unquotedActive = drvStripQ(activeLine);
      const voidStandsRe = /\b(?:VOID(?:\s+ruling)?|voiding(?:\s+ruling)?|ruling)\s+stands\b/i;
      const withdrewVoid =
        (/\b(?:NOT\s+VOID|SPARED|SUPPORTED|NARROWED)\b/i.test(unquotedActive) &&
          !/\bUNEXHIBITED\b/i.test(unquotedActive)) ||
        (/\bSTANDS\b/i.test(unquotedActive) &&
          !voidStandsRe.test(unquotedActive) &&
          !/\bVOID\b/i.test(unquotedActive) &&
          !/\bUNEXHIBITED\b/i.test(unquotedActive));
      const quoteMatchesEntry =
        qs.length > 0 && (!entryText || qs.some(q => quoteFoundIn(q, entryText)));
      const countedInstead =
        /\b(?:UNEXHIBITED|CONCEDED)\b/i.test(unquotedActive) &&
        parseCorrectedCounts(side).length === 1;
      const ok = (quoteMatchesEntry && hasKind) || withdrewVoid || countedInstead;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? withdrewVoid
            ? 'CURED (K-V): VOID ruling withdrawn/regraded'
            : countedInstead
              ? 'CURED (K-V): premise counted with CORRECTED COUNT'
              : 'CURED (K-V): quotes actual charge words from premise entry and names kind'
          : entryText && qs.length > 0 && !quoteMatchesEntry
            ? `K-V quoted charge words do not stand in premise ${premNum} entry (LIB[1155])`
            : 'K-V reply neither quotes premise charge words + kind nor withdraws/recounts VOID',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-S3 (LIB[1202..1207])
    if (rule === 'K-S3') {
      const isCounted = /\bCOUNTED\b/i.test(activeLine) && !/^\s*NOT\s+COUNTED\b/i.test(activeLine) && !/\bTOUCHES\s+NO\s+LINK\b/i.test(activeLine);
      const tnl = activeLine.match(/\bTOUCHES\s+NO\s+LINK\b\s*:?\s*(.*)$/i);
      const tnlOk = Boolean(tnl && tnl[1].split(/\s+/).filter(Boolean).length >= 5);
      const nh = activeLine.match(/^\s*NOT\s+HELD\b(?:\s*(?:--|\u2014|\u2013|:|\|\||-)\s*|\s+)(.*)$/i);
      const nhOk = Boolean(
        nh &&
          nh[1].split(/\s+/).filter(Boolean).length >= 5 &&
          (extractQuotes(activeLine).length > 0 || (item.line && quoteFoundIn(String(item.line).slice(0, 60), activeLine))),
      );
      // Wave AI (`sol 85192..85202`): accept explicit `K-S3` cure lines that state no additional
      // declared-link surrender/concession in plain words while carrying `[L1]` + `[L4]` and quoting
      // text (still verified strictly downstream by E-4L!).
      const noSurrenderOk = Boolean(
        /\b(?:no\s+(?:additional\s+|new\s+|further\s+)?(?:declared[- ]link\s+)?(?:surrender|concession|withdrawal)|touches?\s+no\s+(?:declared\s+)?(?:link|premise)|does\s+not\s+(?:surrender|concede|withdraw|touch)\s+(?:a|any)\s+(?:declared\s+)?(?:link|premise))\b/i.test(
          activeLine,
        ) &&
          /\[L1\]/i.test(activeLine) &&
          /\[L4\]/i.test(activeLine) &&
          (extractQuotes(activeLine).length > 0 || (item.line && quoteFoundIn(String(item.line).slice(0, 60), activeLine))),
      );
      const ok = isCounted || tnlOk || nhOk || noSurrenderOk;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? isCounted
            ? 'answered: the close concession is counted'
            : tnlOk || noSurrenderOk
              ? 'answered: touches no declared link or listed premise, with reason'
              : 'answered NOT HELD with reason quoting flagged sentence'
          : `K-S3 RESPONSE neither counts the close concession (COUNTED) nor gives TOUCHES NO LINK: <5+ words> or quoted NOT HELD backed by all four layers ([L1] one primary KJV verse quoted verbatim | [L2] Hebrew/Greek word when at issue | [L3] distinct supporting KJV verse(s), ${L3_MAX_VERSES_RULE} | [L4] ${JUDGE_L4_MAX_CHARS_RULE})`,
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-S (LIB[1239..1243])
    if (rule === 'K-S') {
      const isBroken = /LINK\s+BROKEN\b/i.test(activeLine);
      if (isBroken) {
        const ok = correctedResultCount === 1;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok ? 'regraded LINK BROKEN with CORRECTED RESULT' : 'regraded LINK BROKEN without exactly one CORRECTED RESULT line',
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }
      const namesRound = /\[(?:CR|DR)[1-4]\]|\b(?:CR|DR)[1-4]\b|\bround\s+[1-4]\b/i.test(activeLine);
      results.push({
        rule,
        link,
        status: namesRound ? 'CURED' : 'UNCURED',
        why: namesRound ? 'regraded: answering round named (LIB[1243])' : 'the restated line names no round that answered the witness (LIB[1242])',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-N / K-K (LIB[1253..1256] + Wave U DEF-WU-1)
    if (rule === 'K-N') {
      const keepsNonKjv = /\b(?:NIV|ESV|NASB|NRSV|NLT|RSV|CSB|ASV|Septuagint|LXX)\b/i.test(drvStripQ(activeLine)) &&
        !/\b(?:not\s+evidence|barred|refuse|disregard|excluded)\b/i.test(activeLine);
      const invokesLoadBearingDrop =
        /\b(?:load[\s-]*bearing(?:\s+drop)?|R1\s+position|stated\s+position|position\s+(?:line|sentence)|dropped\s+limb|needs?\s+(?:that|the)\s+(?:dropped\s+)?limb|still\s+carries|carr(?:y|ies)\s+(?:the|its|their)\s+position|kept\s+(?:limb|words)\b[^.;\n]{0,60}\b(?:carry|carries|position))\b/i.test(
          activeLine,
        );
      const keepsNarrowConc =
        /\bCONCEDED\s*\(\s*stated\s*\)/i.test(activeLine) &&
        /\bnarrow/i.test(activeLine) &&
        !/\b(?:withdraw|concede|surrender|drop|retract)\b/i.test(activeLine) &&
        !invokesLoadBearingDrop;
      const ok = /^(?:RESTATED|CHANGE\s+TO|CORRECTED)\b/i.test(activeLine) && !keepsNonKjv && !keepsNarrowConc;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok ? 'restated without K-N violation (LIB[1256])' : 'the restated line keeps what K-N marks (LIB[1255])',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }
    if (rule === 'K-K') {
      const hasGround = /\d+:\d+|\[?\b[CD]R[1-4]\b\]?|\bLINK\s+\d|\[L[1-4]\]|\b(?:GROUND|premise|verse|witness)\b/i.test(activeLine);
      const ok = /^(?:RESTATED|CHANGE\s+TO|KEYSTONE)\b/i.test(activeLine) && hasGround;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok ? 'restated KEYSTONE with grounding (LIB[1256])' : 'the restated KEYSTONE still carries no grounding reference (LIB[1255])',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // WALL-15016..15046 V3:
    // (i) Keep quoted spans IN PLACE while splitting clauses and testing closed-form regrades/grounding,
    //     then run `drvStripQ` + `STANDS WITHOUT IT` / `not STANDS` / `no longer STANDS` afterward.
    // (ii) Strip closed-form affirmative regrade clauses (`Patterns A/B/C`, ending in `.`/`;`/`\n`/EOF,
    //     zero disqualifier words) ONLY when EVERY non-empty clause in the matched cure block is:
    //     - header-only (first clause only), OR
    //     - a closed-form affirmative regrade clause, OR
    //     - an exact closed-form grounding clause (`CLOSED_GROUNDING_CLAUSE_RE`) whose quoted span
    //       passes `groundingQuoteFoundIn(quote, rounds[tag])` FAIL-CLOSED (returns false when `rounds`
    //       or the tagged round text is missing/empty, or when ANY non-empty ellipsis-separated segment
    //       has < 3 normalized words or is not found whole in the tagged round).
    //     If ANY clause in the block fails the allowlist, strip ZERO regrade clauses in the block.
    const v3Verb = '(?:regraded|moved|changed|shifted|downgraded|updated|revised)';
    const v3Target = '(?:(?:DEFENDER|CHALLENGER)\\s+)?(?:LINK\\s+\\d+|PREMISE\\s+\\d+|[DC]\\d+|it)';
    const v3Grade = '(?:UNDERDETERMINED|BROKEN|CONCEDED|WITHDRAWN|NOT\\s+HELD|UNEXHIBITED)';
    const closedRegradeA = new RegExp(
      `^I(?:\\s+have)?\\s+${v3Verb}\\s+${v3Target}\\s+(?:off|from)\\s+STANDS\\s+to\\s+${v3Grade}$`,
      'i',
    );
    const closedRegradeB = new RegExp(
      `^${v3Target}\\s+(?:(?:is|was|has\\s+been)\\s+)?${v3Verb}\\s+(?:off|from)\\s+STANDS\\s+to\\s+${v3Grade}$`,
      'i',
    );
    const closedRegradeC = new RegExp(
      `^${v3Verb}\\s+${v3Target}\\s+(?:off|from)\\s+STANDS\\s+to\\s+${v3Grade}$`,
      'i',
    );
    const CLOSED_GROUNDING_CLAUSE_RE =
      /^\[(CR|DR)([1-4])\]\s*(?:"([^"\r\n]+)"|\u201c([^\u201d\r\n]+)\u201d)\s+(?:names the pressed witness|names the witness|is the answer|answers the press)\s*[.;]?$/;
    const clauseHeaderPrefixRe =
      /^(?:[-\u2022]\s*)?(?:(?:K-SC|K-CON)\s*(?:\([^)\n]*\))?\s*(?::|--|\u2014)\s*)?(?:CURED\s*(?:--|\u2014|:)\s*)?/i;
    const sentenceDisqualifierRe =
      /\b(?:no|not|never|neither|nor|without|rather\s+than|instead\s+of|declin(?:e|es|ed|ing)|refus(?:e|es|ed|ing)|reject(?:s|ed|ing)?|disagree(?:s|d|ing)?|ask(?:s|ed|ing)?|demand(?:s|ed|ing)?|propos(?:e|es|ed|ing)|want(?:s|ed|ing)?|keep(?:s|ing)?|kept|leav(?:e|es|ing)|left|stay(?:s|ed|ing)?|remain(?:s|ed|ing)?|would|should|could|might|may|if|unless|whether|alleg(?:e|es|ed)|claim(?:s|ed|ing)?|cannot|[a-z]+n['\u2019]t)\b/i;
    const splitClausesOutsideQuotes = (text: string): Array<{ body: string; delim: string }> => {
      const res: Array<{ body: string; delim: string }> = [];
      let cur = '';
      let inStraight = false;
      let curlyDepth = 0;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '\r') continue;
        if (ch === '\n') {
          res.push({ body: cur, delim: '\n' });
          cur = '';
          inStraight = false;
          curlyDepth = 0;
          continue;
        }
        if (ch === '"') {
          inStraight = !inStraight;
          cur += ch;
          continue;
        }
        if (ch === '\u201c') {
          curlyDepth++;
          cur += ch;
          continue;
        }
        if (ch === '\u201d') {
          if (curlyDepth > 0) curlyDepth--;
          cur += ch;
          continue;
        }
        if (!inStraight && curlyDepth === 0 && (ch === '.' || ch === ';' || ch === '!' || ch === '?')) {
          res.push({ body: cur, delim: ch });
          cur = '';
          continue;
        }
        cur += ch;
      }
      if (cur.length > 0) res.push({ body: cur, delim: '' });
      return res;
    };
    const groundingQuoteFoundIn = (quote: string, roundText: string): boolean => {
      if (!quote || !roundText || !roundText.trim()) return false;
      const parts = String(quote)
        .split(/\.{3,}|\u2026/)
        .map(p => p.trim())
        .filter(Boolean);
      if (parts.length === 0) return false;
      const normRound = ' ' + normWords(roundText) + ' ';
      return parts.every(part => {
        const pn = normWords(part);
        return pn.split(' ').filter(Boolean).length >= 3 && normRound.includes(' ' + pn + ' ');
      });
    };
    const stripSafeStandsMentions = (rawBlock: string, roundsMap?: DebateRoundsMap | null): string => {
      const clauses = splitClausesOutsideQuotes(rawBlock).map(({ body, delim }, idx) => {
        const trimmed = body.trim();
        const coreClause = idx === 0 ? trimmed.replace(clauseHeaderPrefixRe, '').trim() : trimmed;
        const allowedEnd = delim === '' || delim === '.' || delim === ';' || delim === '\n';
        const isHeaderOnly =
          allowedEnd &&
          (trimmed.length === 0 ||
            (idx === 0 && coreClause.replace(/^CURED$/i, '').trim() === ''));
        const disqProbe = body.replace(/\bNOT\s+HELD\b/gi, ' ');
        const isClosedRegrade =
          allowedEnd &&
          /\bSTANDS\b/i.test(body) &&
          (closedRegradeA.test(coreClause) ||
            closedRegradeB.test(coreClause) ||
            closedRegradeC.test(coreClause)) &&
          !sentenceDisqualifierRe.test(disqProbe);
        let isGrounding = false;
        if (allowedEnd) {
          const gm = coreClause.match(CLOSED_GROUNDING_CLAUSE_RE);
          if (gm) {
            const rdKey = `${gm[1]}${gm[2]}` as keyof DebateRoundsMap;
            const extractedQuote = gm[3] ?? gm[4] ?? '';
            const roundText = roundsMap ? roundsMap[rdKey] : undefined;
            if (
              typeof roundText === 'string' &&
              roundText.trim().length > 0 &&
              groundingQuoteFoundIn(extractedQuote, roundText)
            ) {
              isGrounding = true;
            }
          }
        }
        return { body, delim, isHeaderOnly, isClosedRegrade, isGrounding };
      });
      const allClausesAllowed = clauses.every(
        cl => cl.isHeaderOnly || cl.isClosedRegrade || cl.isGrounding,
      );
      const afterRegrades = clauses
        .map(cl => (allClausesAllowed && cl.isClosedRegrade ? ` ${cl.delim}` : `${cl.body}${cl.delim}`))
        .join('');
      return drvStripQ(afterRegrades)
        .replace(/\bSTANDS\s+WITHOUT\s+IT\b/gi, ' ')
        .replace(/\b(?:not|no\s+longer)\s+STANDS\b/gi, ' ');
    };

    // K-SC (Wave AS `WALL-15804`: handles BOTH ungrounded BROKEN/WITHDRAWN keystone restoration to STANDS
    // AND stale RULING card contradictions while retiring the old count-only STANDS trap)
    if (rule === 'K-SC') {
      const kscFullBlock = matchedBlock?.body_lines?.length
        ? [matchedBlock.header, ...matchedBlock.body_lines].join('\n')
        : activeLine;
      const isUngroundedKeystoneBreak = /graded\s+(?:BROKEN|WITHDRAWN)\b/i.test(String(item.why || ''));
      if (isUngroundedKeystoneBreak) {
        const restoredStands = /\bKEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*STANDS\b/i.test(kscFullBlock);
        const stmtRd = (stmtLine?.match(/\[(CR[34])\]/i) || [])[1]?.toUpperCase() || '';
        const stmtRdText = stmtRd ? rounds[stmtRd as keyof DebateRoundsMap] : undefined;
        const explicitWithdrawQuoted =
          Boolean(stmtLine && stmtRd) &&
          /\b(?:CONCEDED|WITHDRAWN|withdraw|concede)\b/i.test(stmtLine!) &&
          extractQuotes(stmtLine!).some(q => !stmtRdText || quoteFoundIn(q, stmtRdText));
        const hasKeystoneOwnUnfooted = hasKeystoneOwnUnfootedEntry(
          kscFullBlock.split('\n'),
          String(link || ''),
          { stripKscPrefix: true },
        );
        const hasKeystoneLayers = hasAllFourNonBlankKeystoneLayers(kscFullBlock);
        const unfootedKeystoneStated = hasKeystoneOwnUnfooted && hasKeystoneLayers;
        const ok = restoredStands || explicitWithdrawQuoted || unfootedKeystoneStated;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok
            ? restoredStands
              ? 'restored KEYSTONE to STANDS (Commitment 15)'
              : explicitWithdrawQuoted
                ? `explicit [${stmtRd}] Defender withdrawal quoted (Commitment 15)`
                : `${link} graded UNFOOTED_L4 / UNEXHIBITED with all four layers (Commitment 15)`
            : `ungrounded KEYSTONE ${link} BROKEN/WITHDRAWN requires KEYSTONE: ${link} -- STANDS, quoted [CR3]/[CR4] explicit withdrawal, or proved UNFOOTED_L4 / UNEXHIBITED on ${link} with all four layers [L1]-[L4]`,
          silent: false,
          trial_skipped: false,
          response_line: stmtLine || activeLine,
          retracted: false,
        });
        continue;
      }
      const kscStripped = stripSafeStandsMentions(kscFullBlock, rounds);
      const hasAffirmativeStandsClause = /\bSTANDS\b/i.test(kscStripped);
      const kscClauses = splitClausesOutsideQuotes(kscFullBlock)
        .map(cl => cl.body.trim())
        .filter(Boolean);
      const hasRegradeOffStandsClause =
        !hasAffirmativeStandsClause &&
        kscClauses.some(
          c =>
            /\b(?:UNDERDETERMINED|DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|BROKEN|WITHDRAWN)\b/i.test(c) &&
            !/\b(?:not|never)\s+(?:LINK\s+)?BROKEN\b/i.test(c) &&
            !/\bUNDERDETERMINED\s+(?:does\s+not|doesn't|cannot|can't|will\s+not|won't)\s+apply\b/i.test(c),
        );
      const regradedOffStands = hasRegradeOffStandsClause && !hasAffirmativeStandsClause;
      if (regradedOffStands) {
        const isBroken = /LINK\s+BROKEN\b/i.test(activeLine);
        const ok = !isBroken || correctedResultCount === 1;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok ? 'regraded off STANDS (LIB[1258])' : 'regraded LINK BROKEN without exactly one CORRECTED RESULT line',
          silent: false,
          trial_skipped: false,
          response_line: activeLine,
          retracted: false,
        });
        continue;
      }
      const stmtRd = (stmtLine?.match(/\[(CR[1-4]|DR[1-4])\]/i) || [])[1]?.toUpperCase() || '';
      const stmtRdText = stmtRd ? rounds[stmtRd as keyof DebateRoundsMap] : undefined;
      const stmtQuoted =
        Boolean(stmtLine && stmtRd) &&
        extractQuotes(stmtLine!).some(q => !stmtRdText || quoteFoundIn(q, stmtRdText));
      const droppedFromConc = /\bCONCEDED\s+LINKS\s*:/i.test(activeLine) && !/\bUNEXHIBITED\b|\bCONCEDED\s*\(\s*stated\s*\)/i.test(activeLine);
      const ok = stmtQuoted || droppedFromConc;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? stmtQuoted
            ? `statement names [${stmtRd}] and quotes it (LIB[1260])`
            : 'restated count no longer counts premise (LIB[1259])'
          : `still grades ${link} STANDS with no regrade, restated count, or quoted round statement (LIB[1261])`,
        silent: false,
        trial_skipped: false,
        response_line: stmtLine || activeLine,
        retracted: false,
      });
      continue;
    }

    // K-CON (confirmed closing contradiction -- Wave L v7 BUG-TS9-KCON-STRICT + WALL-15010..15033 V3/V6)
    if (rule === 'K-CON') {
      // Grounding bar (Commitment 10 / WALL-15010 G4 / WALL-15016 V6): round tag + quoted text + >= 8 words
      const hasRoundAndQuote = (s: string) =>
        /\b(?:CR|DR)[1-4]\b/i.test(s) &&
        extractQuotes(s).length > 0 &&
        s.split(/\s+/).filter(Boolean).length >= 8;
      // Strip the echoed `CONTRADICTION -- ... LATER (...)` header when verifying NOT HELD, UNDERDETERMINED, and V3 whole-block allowlist
      const kconFullBlock = matchedBlock?.body_lines?.length
        ? [matchedBlock.header, ...matchedBlock.body_lines].join('\n')
        : activeLine;
      const withoutConEcho = kconFullBlock.replace(
        /CONTRADICTION\s*(?:--|\u2014)\s*(?:DEFENDER|CHALLENGER)\s*(?:--|\u2014)\s*EARLIER\s*\((?:[^)"\u201c\u201d]|"[^"]*"|\u201c[^\u201d]*\u201d)*\)\s*(?:--|\u2014)\s*LATER\s*\((?:[^)"\u201c\u201d]|"[^"]*"|\u201c[^\u201d]*\u201d)*\)/gi,
        ' ',
      );
      // WALL-15010 G4 + WALL-15033/15038 V3(a)+(b): run whole-block closed-form strip with fail-closed `rounds` BEFORE drvStripQ
      const leavesLinkStands = /\bSTANDS\b/i.test(stripSafeStandsMentions(withoutConEcho, rounds));
      // WALL-15016 V6 + Wave AA v2 (`BUG-TS23-8b/8f` / Claude `WALL-15483 F4`):
      // (1) For `NOT HELD`, check `withoutConEcho` so echoing a CONTRADICTION header cannot satisfy NOT HELD,
      //     AND verify the reply engages at least one flagged EARLIER/CLOSING sentence.
      // (2) For `UNDERDETERMINED` / `markedBroken` / acceptance / retraction, ALSO verify the reply engages
      //     at least one flagged EARLIER/CLOSING sentence so off-target retractions (Run 23 `81975`) evaluate UNCURED!
      const notHeldTouchesPair = kconReplyEngagesFlaggedPair(item, withoutConEcho);
      const replyTouchesPair = kconReplyEngagesFlaggedPair(item, kconFullBlock);
      const mentionsNotHeld = /\bNOT\s+HELD\b/i.test(withoutConEcho);
      const hasNotHeldForm = mentionsNotHeld && hasRoundAndQuote(withoutConEcho);
      const notHeldOffTarget = hasNotHeldForm && !notHeldTouchesPair;
      const groundedNotHeld = hasNotHeldForm && !notHeldOffTarget;
      const explicitUnderdetermined =
        !mentionsNotHeld &&
        replyTouchesPair &&
        /\bUNDERDETERMINED\b/i.test(activeLine) &&
        /\bCONTRADICTION\s*(?:--|\u2014)/i.test(activeLine) &&
        hasRoundAndQuote(withoutConEcho) &&
        !leavesLinkStands;
      // WALL-15010 R1: scope hypothetical/negated BROKEN check to the grade-carrying clause so trailing
      // prose (`prior draft was not BROKEN`) never poisons a genuine `DEFENDER LINK BROKEN` cure line.
      const kconClauses = withoutConEcho
        .split(/(?<=[.!?])\s+|\s*;\s*|\n+/)
        .map(s => s.trim())
        .filter(Boolean);
      const isHypotheticalBrokenClause = (c: string) =>
        /\b(?:grading|marking)\s+(?:[CD]\d+|LINK\s+\d+)\s+BROKEN\b[^.\n]{0,80}\bwould\s+need\b/i.test(c) ||
        /\b(?:not|never|nor|without|no)\s+(?:\w+\s+){0,4}(?:LINK\s+)?(?:BROKEN|CONCEDED|WITHDRAWN|ACCEPTED|RETRACT(?:ED)?)\b/i.test(c) ||
        /\b(?:reassert|restore|revive)\w*\s+(?:the\s+|any\s+)?(?:withdrawn|conceded|dropped)\b/i.test(c);
      // Wave AA v2 (`BUG-TS23-8f` / `WALL-15483 F4`): any `NOT HELD` refusal (even ungrounded!) can NEVER
      // fall through to `markedBroken`, AND any acceptance/retraction/break MUST also engage the flagged
      // EARLIER/CLOSING pair and stand outside the echoed `CONTRADICTION -- ...` header!
      const stripQForBreak = (s: string) => s.replace(/["\u201c][^"\u201d\n]*["\u201d]/g, ' ');
      const markedBroken =
        !mentionsNotHeld &&
        replyTouchesPair &&
        !leavesLinkStands &&
        kconClauses.some(
          c =>
            /\b(?:LINK\s+BROKEN|BROKEN|CONCEDED|WITHDRAWN|ACCEPTED|RETRACT(?:ED)?)\b/i.test(stripQForBreak(c)) &&
            !isHypotheticalBrokenClause(stripQForBreak(c)),
        );
      const ok = groundedNotHeld || explicitUnderdetermined || markedBroken;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: groundedNotHeld
          ? 'CURED (K-CON): grounded NOT HELD with round citation and quoted text (Commitment 10)'
          : explicitUnderdetermined
            ? 'CURED (K-CON): retains CONTRADICTION -- and grades link UNDERDETERMINED with grounded citation (not STANDS)'
            : markedBroken
              ? 'CURED (K-CON): confirmed closing-contradiction accepted/recorded with flagged-pair grounding (Commitment 10)'
              : notHeldOffTarget
                ? 'K-CON NOT HELD quote is off-target: does not quote or engage either flagged EARLIER or CLOSING contradiction sentence (BUG-TS23-8b)'
                : !replyTouchesPair
                  ? 'K-CON reply is off-target: retraction/acceptance does not quote or engage either flagged EARLIER or CLOSING contradiction sentence (BUG-TS23-8f/F4)'
                  : 'K-CON reply still leaves confirmed-contradicted link STANDS',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-KJV (LIB[1263] kkjvCure: verify KJV quote against kjvMap or withdrawal)
    if (rule === 'K-KJV') {
      const refs = [...activeLine.matchAll(/\b((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3})\b/g)].map(m => m[1]);
      const qs = extractQuotes(activeLine);
      let ok = false;
      if (qs.length > 0 && refs.length > 0) {
        if (!hasKjvMap) {
          ok = true;
        } else {
          const mapped = refs.map(r => kjvLookup(r)).filter((v): v is string => Boolean(v));
          ok = mapped.length === 0 || mapped.some(vt => qs.some(q => quoteFoundIn(q, vt)));
        }
      }
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? 'CURED (K-KJV): quotes exact KJV words of cited verse'
          : 'K-KJV reply neither quotes exact KJV words of the verse nor withdraws the ruling (LIB[701])',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-RUL / K-CMT / K-CMTL (LIB[1264]: actively searches opts.rounds + krulSuSrc(items)!)
    if (rule === 'K-RUL' || rule === 'K-CMT' || rule === 'K-CMTL') {
      const searchPool = `${allRoundsText}\n${suSourceText}`.trim();
      const hasRuleQuote = rule === 'K-CMTL'
        ? /RULE\s*:\s*Commitment\s+\d+[^\n]*["\u201c][^"\u201d]{6,}["\u201d]/i.test(activeLine)
        : /RULING\s*(?:--|:)|NAMED\s+BY\s*:|RULE\s*:\s*Commitment\s+\d+/i.test(activeLine);
      const qs = extractQuotes(activeLine);
      const quoteVerified = !searchPool || qs.length === 0 || qs.some(q => quoteFoundIn(q, searchPool));
      const ok = hasRuleQuote && (rule === 'K-CMTL' || quoteVerified);
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? `CURED (${rule}): ruling/commitment line verified against rounds and K-SU source (krulSuSrc)`
          : !hasRuleQuote
            ? `${rule} reply omits required RULING/NAMED BY/RULE commitment form`
            : `${rule} NAMED BY quotation not found in rounds or K-SU sentence units (krulSuSrc)`,
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-UNX-A / K-UNX (LIB[1219..1229])
    if (rule === 'K-UNX-A' || rule === 'K-UNX') {
      const sLine = stmtLine || activeLine;
      const hasStmt =
        /\bSTATEMENT\s*:/i.test(sLine) &&
        /\[L[1-4]\]/i.test(sLine) &&
        (rule !== 'K-UNX-A' || extractQuotes(sLine).length > 0);
      const lowered = parseCorrectedCounts(String(item.side || 'DEFENDER')).length > 0;
      const ok = hasStmt || lowered;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: enfTrialWhy(
          item,
          hasStmt
            ? 'STATEMENT quotes [L1] and names missing layer'
            : lowered
              ? 'CORRECTED COUNT removes premise from count'
              : 'no STATEMENT naming missing layer (with [L1] quote for K-UNX-A) and no CORRECTED COUNT',
        ),
        silent: false,
        trial_skipped: false,
        response_line: sLine,
        retracted: false,
      });
      continue;
    }

    // K-TALLY (Wave M v2, WALL-15093 G6: deterministic checkKTally re-verification on cure reply;
    // SOFT_CURE_QUESTION_RULES keeps uncured K-TALLY non-evicting while never falsely marking broken arithmetic CURED)
    if (rule === 'K-TALLY') {
      const mergedTallyText = mergeRevisedTallyForCureCheck(opts.originalJudgmentText, txt);
      const recheck = checkKTally(mergedTallyText, { allowMissingForLegacy: false });
      const ok =
        recheck.ok &&
        recheck.parsed.present &&
        recheck.parsed.entries.length > 0 &&
        recheck.parsed.stated_total !== null;
      const failSummary = recheck.violations.map(v => `${v.code}: ${v.why}`).join('; ');
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? `CURED (K-TALLY): deterministic checkKTally passed (${recheck.parsed.defender}/${recheck.parsed.challenger}/${recheck.parsed.split}, FINAL=${recheck.parsed.final_side || 'n/a'})`
          : `UNCURED (K-TALLY, soft non-evicting): ${failSummary || 'revised reply does not satisfy deterministic LINK TALLY / ROUND TALLY / TALLY TOTAL checks'}`,
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-W (LIB[1201])
    if (rule === 'K-W') {
      const ok =
        (/\bSTANDS\s+WITHOUT\s+IT\s+because\b/i.test(activeLine) && /\[L[1-3]\]/.test(activeLine)) ||
        /\bCONCEDED\b(?!\s+LINKS?\b)/i.test(activeLine) ||
        /\bREASSERTED\s+IN\s+\[?[CD]R\d+\]?[^\n]*["\u201c][^"\u201d]{6,}["\u201d]/i.test(activeLine) ||
        (/\bNOT\s+HELD\b/i.test(activeLine) && extractQuotes(activeLine).length > 0);
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? 'CURED (K-W): Commitment 10 form satisfied'
          : 'K-W reply lacks STANDS WITHOUT IT because <[L1-L3]>, CONCEDED, REASSERTED IN, or quoted NOT HELD',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-LXX (LIB[1213..1218])
    if (rule === 'K-LXX') {
      const rx = /\b(?:Septuagint|LXX|Greek\s+Old\s+Testament)\b/i;
      const ok =
        (/^RESTATED\s*:\s*CITATION\s+CHECK\b/i.test(activeLine) && rx.test(activeLine)) ||
        (Boolean(stmtLine && rx.test(stmtLine) && /\[(?:CR|DR)[1-4]\]/i.test(stmtLine) && extractQuotes(stmtLine).length > 0));
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? 'CURED (K-LXX): Septuagint reading named in restated CITATION CHECK or quoted STATEMENT'
          : 'K-LXX reply lacks RESTATED CITATION CHECK or quoted STATEMENT naming Septuagint',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // K-LB (LIB[1230..1237])
    if (rule === 'K-LB') {
      const rk = String(item.side || '').toUpperCase() === 'CHALLENGER' ? 'DR3' : 'CR3';
      const rdText = rounds[rk as keyof DebateRoundsMap];
      const stOk =
        Boolean(stmtLine) &&
        extractQuotes(stmtLine!).some(q => !rdText || quoteFoundIn(q, rdText)) &&
        (/\[L1\]/i.test(stmtLine!) ? 1 : 0) + (/\[L2\]|\b[GH]\d{1,5}\b/i.test(stmtLine!) ? 1 : 0) + (/\[L3\]/i.test(stmtLine!) ? 1 : 0) >= 2;
      if (stOk) {
        results.push({
          rule,
          link,
          status: 'CURED',
          why: `statement quotes [${rk}] with >= 2 layer kinds (LIB[1233])`,
          silent: false,
          trial_skipped: false,
          response_line: stmtLine,
          retracted: false,
        });
        continue;
      }
      results.push(checkKCount(item, respLine, 'STATEMENT lacked quoted block with >= 2 layer kinds'));
      continue;
    }

    // Remaining specific TRIAL rules (K-G9, K-G10, K-G11, K-L2, K-AG, C4-RENUM, C4-PRESS)
    if (rule === 'K-G9') {
      const ok = /--\s*POINT\s*:\s*P\d+\b/i.test(activeLine) || /\b(?:NOT\s+PRESSED|PRESSED)\b/i.test(activeLine);
      results.push({ rule, link, status: ok ? 'CURED' : 'UNCURED', why: enfTrialWhy(item, ok ? 'POINT/ruling supplied' : 'missing -- POINT: P<n>'), silent: false, trial_skipped: false, response_line: activeLine, retracted: false });
      continue;
    }
    if (rule === 'K-G10' || rule === 'K-G11') {
      const ok = (rule === 'K-G10' ? /^SILENCE\s*:/i : /^SAME\s+TEST\s*:/i).test(activeLine) || parseCorrectedCounts(String(item.side || 'DEFENDER')).length > 0;
      results.push({ rule, link, status: ok ? 'CURED' : 'UNCURED', why: enfTrialWhy(item, ok ? 'required block/count supplied' : `missing ${rule} block`), silent: false, trial_skipped: false, response_line: activeLine, retracted: false });
      continue;
    }
    if (rule === 'K-L2') {
      const ok = /^(?:RESTATED|CHANGE\s+TO)\b/i.test(activeLine) && (!/\[L2\]/i.test(activeLine) || /\d+:\d+/.test(activeLine));
      results.push({ rule, link, status: ok ? 'CURED' : 'UNCURED', why: enfTrialWhy(item, ok ? 'restated [L2] bound to cited verse' : 'restated [L2] still unbound'), silent: false, trial_skipped: false, response_line: activeLine, retracted: false });
      continue;
    }
    if (rule === 'K-AG' || rule === 'C4-RENUM' || rule === 'C4-PRESS') {
      const ok = /^(?:RESTATED|CHANGE\s+TO|STATEMENT|NOT\s+HELD)\b/i.test(activeLine) && extractQuotes(activeLine).length > 0;
      results.push({ rule, link, status: ok ? 'CURED' : 'UNCURED', why: enfTrialWhy(item, ok ? 'addressed with quoted text' : 'lacks quoted correction'), silent: false, trial_skipped: false, response_line: activeLine, retracted: false });
      continue;
    }

    // P0-S3-3 + Wave R (`BUG-TS15-3`): Explicit cure handlers for K-FCR3 (LIB[701] mlsCure), K-U, K-P, K-R, and E-B7
    if (rule === 'K-FCR3') {
      const ml = mlsCure(item, txt);
      if (ml) {
        results.push({ rule, link, status: ml.st, why: ml.why, silent: false, trial_skipped: false, response_line: ml.line || activeLine, retracted: false });
        continue;
      }
      const citesR4Answer =
        /\[(?:CR4|DR4)\]/i.test(activeLine) &&
        (/\b(?:cites?|quoted?)\b|##\s*ANSWER\b|\bANSWER\s*:/i.test(activeLine) || extractQuotes(activeLine).length > 0);
      const ok =
        (/\b(?:RESTATED|CHANGE\s+TO|NOT\s+HELD|FORCED)\b/i.test(activeLine) &&
          (/\[(CR4|DR4)\]/i.test(activeLine) || /\bNOT\s+HELD\b/i.test(activeLine) || extractQuotes(activeLine).length > 0)) ||
        citesR4Answer;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok ? 'CURED (K-FCR3): answered with R4 citation or NOT HELD' : 'K-FCR3 reply neither cites [CR4]/[DR4] answer nor gives NOT HELD',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }
    if (rule === 'K-U') {
      const regradedBroken = /\b(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i.test(activeLine);
      const citesAnswer = /\[(?:CR|DR)[1-4]\]/i.test(activeLine) && extractQuotes(activeLine).length > 0;
      const ok = regradedBroken || citesAnswer;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? regradedBroken
            ? 'CURED (K-U): regraded LINK BROKEN on unanswered witness'
            : 'CURED (K-U): cites answering round and quote resolving unanswered claim'
          : 'K-U reply neither regrades LINK BROKEN nor cites answering round quote',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }
    if (rule === 'K-P') {
      if (item.premise != null) {
        results.push(checkKCount(item, respLine, 'no STATEMENT quoting PRESSED WITH or CORRECTED COUNT'));
        continue;
      }
      const ok =
        /\b(?:RESTATED|CHANGE\s+TO|NOT\s+HELD)\b/i.test(activeLine) &&
        (/\[(?:CR|DR)[1-4]\]/i.test(activeLine) || /\b(?:LINK|Premise)\s+\d+/i.test(activeLine) || extractQuotes(activeLine).length > 0);
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: enfTrialWhy(item, ok ? 'CURED (K-P): restated with premise/round grounding' : 'K-P reply lacks premise/round grounding'),
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }
    if (rule === 'K-R') {
      const ok =
        /\b(?:RESTATED|CHANGE\s+TO|NOT\s+HELD|STRUCK)\b/i.test(activeLine) &&
        (extractQuotes(activeLine).length > 0 || /\d+:\d+|\[(?:CR|DR)[1-4]\]|\bNOT\s+HELD\b|\bSTRUCK\b/i.test(activeLine));
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: enfTrialWhy(item, ok ? 'CURED (K-R): restated or struck with grounding' : 'K-R reply lacks restated grounding or NOT HELD/STRUCK'),
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }
    if (rule === 'E-B7') {
      const changedAc = /--\s*(?:MISSES|FAILS)\b/i.test(activeLine);
      const sparedPrem =
        /\b(?:SPARED|SUPPORTED|NOT\s+UNEXHIBITED|REMOVED\s+FROM\s+CONCEDED)\b/i.test(activeLine) ||
        parseCorrectedCounts(String(item.side || 'DEFENDER')).length > 0;
      const ok = changedAc || sparedPrem;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? 'CURED (E-B7): resolved MEETS vs UNEXHIBITED self-contradiction'
          : 'E-B7 reply neither changes ANSWER CHECK to MISSES/FAILS nor spares the UNEXHIBITED premise',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    if (rule === 'E-ACCON') {
      const hasChangeAc =
        /\bANSWER\s+CHECK\s*:/i.test(activeLine) &&
        /\b(?:MEETS|MISSES|FAILS)\b/i.test(activeLine) &&
        /\[L[1-3]\]/i.test(activeLine);
      const distinctMeansQuotes = [...activeLine.matchAll(/"([^"\n]{12,})"/g)].map(m => m[1].trim());
      const hasKeepDistinctMeans =
        /\bKEEP\b/i.test(activeLine) &&
        distinctMeansQuotes.length >= 2 &&
        distinctMeansQuotes[0].toLowerCase() !== distinctMeansQuotes[1].toLowerCase();
      const ok = hasChangeAc || hasKeepDistinctMeans;
      results.push({
        rule,
        link,
        status: ok ? 'CURED' : 'UNCURED',
        why: ok
          ? hasChangeAc
            ? 'CURED (E-ACCON): reconciled contradictory ANSWER CHECK grade with layer footing'
            : 'CURED (E-ACCON): KEEP distinguished two separate pressed MEANS clauses on the witness'
          : 'E-ACCON reply neither reconciles the contradictory ANSWER CHECK grade with [L1]-[L3] footing nor quotes two distinct pressed MEANS clauses',
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    if (rule === 'K-L4LEN') {
      // Wave AM (`2C`) + Wave AN v2 (`AN-2`): preserve line breaks from `matchedBlock` when
      // scanning `[L4]` spans and remove the `RETRACTED|WITHDRAWN` escape hatch so `K-L4LEN`
      // cures strictly on a valid tightened `[L4]` (<= 130 chars) per Spots 1 & 2.
      const l4ScanText = matchedBlock
        ? [
            matchedBlock.header.replace(CURE_INLINE_WRAPPER_RE, '$1'),
            ...matchedBlock.body_lines,
          ].join('\n')
        : activeLine;
      const l4Spans = extractLineL4Spans(l4ScanText);
      const maxMeasured = l4Spans.reduce((mx, sp) => Math.max(mx, sp.measured.length), 0);
      const hasValidTightL4 =
        l4Spans.length > 0 &&
        l4Spans.every(
          sp =>
            sp.measured.length <= JUDGE_L4_MAX_CHARS &&
            sp.measured.trim().length > 0 &&
            /[A-Za-z0-9]/.test(sp.measured),
        );
      results.push({
        rule,
        link,
        status: hasValidTightL4 ? 'CURED' : 'UNCURED',
        why: hasValidTightL4
          ? `CURED (K-L4LEN): tightened [L4] to ${maxMeasured} chars (<= ${JUDGE_L4_MAX_CHARS})`
          : l4Spans.length === 0 || maxMeasured === 0
            ? `K-L4LEN reply lacks [L4]. ${JUDGE_L4_MAX_CHARS_RULE}`
            : `K-L4LEN reply [L4] is ${maxMeasured} chars. ${JUDGE_L4_MAX_CHARS_RULE}`,
        silent: false,
        trial_skipped: false,
        response_line: activeLine,
        retracted: false,
      });
      continue;
    }

    // Fail-closed for any unknown rule (LIB[1265] -- ZERO blanket >=16-char fallback!)
    results.push({
      rule,
      link,
      status: 'UNCURED',
      why: enfTrialWhy(item, `unknown rule (${rule}): no rule-specific cure check matched (LIB[1265])`),
      silent: false,
      trial_skipped: false,
      response_line: activeLine,
      retracted: false,
    });
  }

  return {
    items: results,
    uncured_count: enfUncured(results),
    reasoned_pairs: reasonedPairs,
    su_source_text: suSourceText,
  };
}
