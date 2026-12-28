import {
  b7Cure,
  b7Diff,
  b7GRefs,
  b7HasRemainingMissesPress,
  computeEffectivePremiseDenominator,
  countVoidPremisesForSide,
  cureUnwrap,
  extractCountedUnexhibitedPremiseEntries,
  hasKeystoneOwnUnfootedEntry,
  JUDGE_L4_MAX_CHARS,
  type B7DiffItem,
  type B7Metadata,
  type DebateRoundsMap,
} from './cure.ts';
import {
  evaluateResultDiffersKeep,
  isReplyItemHeaderLine,
  normalizeDashReplyLine,
  parseStructuredReplyLine,
  sbApply,
  splitSafeSinglePipeTail,
  undOk,
  vp1Oor2024,
  type ParsedReplyEntry,
  type SendBackItemSpec,
} from './sendback.ts';
import { isInlineProseL4Mention, parseFourLayerWhy } from './enforcer_parse.ts';
import {
  checkL3VerseCap,
  checkSubstantiveL4Inference,
  expectedStandingForCount,
  isPureStatedConcessionLine,
  isSubstantiveJudgeRewriteLine,
  layAllRulCards,
  verifyL4RefBoundQuotesAgainstKjv,
} from './panel_cure_audit.ts';

export interface KjvVerseRow {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface GateForcedItem {
  kind?: string;
  src?: string;
  key?: string;
  lines?: string[];
}

export interface GateForcedResult {
  line: string;
  cured: boolean;
  why: string;
}

export interface EclL1CheckResult {
  l1: 'COUNTED' | 'NOT COUNTED' | 'NONE';
  matched_refs: string[];
  ground_text: string;
}

export interface GateItemSpec {
  gid: string;
  kind: string;
  src: string;
  key: string;
  lines: string[];
  live: boolean;
  /** Wave B (`WALL-14653` W1 `(a)-(c)`): SOFT items are sent once, recorded, and silence/uncured never evicts. */
  soft?: boolean;
  eviction_tier?: 'HARD' | 'SOFT';
  b7?: Partial<B7Metadata>;
  bns?: boolean;
  /** Wave R (`BUG-TS15-7`): preserves originating send-back rule (e.g. `'E-OOR'`) so Gate re-runs `vp1Oor2024`. */
  origRule?: string;
  /** Wave R v2 (`WALL-15214` Fix 3): links a Late Gate item (`B7` or `LATE_SCK624`) to its exact primary-Gate parent `gid`. */
  parent_gid?: string;
  lay?: { kind?: string; trial?: boolean; link?: string; nocol?: boolean };
  why?: string;
  /** Wave AC v3 (`WALL-15514` Item 2): fail-closed four-layer grounding flag (MUST be true to send to judge). */
  four_layer_ok?: boolean;
}

export interface BnsFactSpec {
  side: 'DEFENDER' | 'CHALLENGER';
  n: number;
  link?: number | null;
  fact: string;
  names?: string[];
}

export interface GateCureEvalEntry {
  gid: string;
  key: string;
  cured: boolean;
  why: string;
  /** Wave A (`BUG-E`): true when primary-Gate failure was ONLY caused by deferred post-Gate B7 sent to Late Gate. */
  deferred_to_late_gate?: boolean;
}

export interface GateCureResult {
  T1: string;
  res: GateCureEvalEntry[];
  late: Array<{ g: string; items: B7DiffItem[] }>;
}

const GATE_CAP_ONLY_RE =
  /(?:\b(?:L4\s+field\s+length\s+MAX\s+is\s+(?:130|240)\s+char|exceeds\s+(?:100|130|240|\d+)-character\s+maximum|exceeds\s+6-verse\s+maximum|6-verse\s+maximum)\b|\[L3\]\s+MAX\s+6\s+verses)/i;

function formatGateFourLayerReject(prefix: string, reason: string): string {
  const kind = GATE_CAP_ONLY_RE.test(String(reason || '')) ? 'failed cap check (E-4L)' : 'failed four-layer check (E-4L)';
  return `${prefix} ${kind}: ${reason}`;
}

const GATE_PIPE_RE =
  /^(?:(?:[-\u2022>*]\s+|\d+[.)]\s+))?(?:GATE\s*:?\s*)?(?:ITEM\s*)?#?\s*(G\s*\d+)(?:\s*\([^)\n]{1,40}\))?\s*:?\s*\|{1,2}\s*((?:KEEP|KEPT)\b[\s\S]*?|(?:CHANGE|CHANGED)(?:\s+TO\b|\s*:)\s*(?::\s*\|{1,2}|\|{1,2}\s*:?|:)?\s*([\s\S]*?)|DIFFERENT\s+POINT\s*:?\s*([\s\S]*?))\s*(?:\|\|\s*([\s\S]*))?$/i;

const FORCED_HEAD_RE = /^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i;

const KF_LINE_RE =
  /^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+\s+vs\.?\s+C\d+)\s*--\s*MEANS\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*:\s*["'\u201c]([\s\S]*?)["'\u201d]\s*--\s*ANSWER\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*:\s*["'\u201c]([\s\S]*?)["'\u201d]\s*--\s*FAILS\s*:\s*["'\u201c]([\s\S]*?)["'\u201d]/i;

const VERSE_REF_RE = /((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:[-\u2013](\d{1,3}))?/;
const L1_PAIR_RE = new RegExp(
  VERSE_REF_RE.source +
    '[^"\\u201c\\u201d\\n\\[]{0,40}?(?:["\\u201c]([^"\\u201c\\u201d]{6,400})["\\u201d]|(?<![A-Za-z])[\'\\u2018](?!s\\b|S\\b|\\s)((?:[^\'\\u2018\\u2019\\n]|[\'\\u2019](?=[A-Za-z])){6,400}?)[\'\\u2019](?![A-Za-z]))',
  'g',
);

function normWords(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\\+"/g, '"')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generic Gate reply parser (`gateRead2024` equivalent): handles JSON-wrapped, fenced,
 * loose/truncated JSON, and plain-text `GATE: G1 || KEEP/CHANGE TO: ... || ...` replies.
 */
export function gateRead(rawText: unknown): Record<string, ParsedReplyEntry> {
  const A: Record<string, ParsedReplyEntry> = {};
  const s = String(rawText == null ? '' : rawText);
  const isJsonLike = /^\s*(?:```(?:json)?\s*)?[{\[]/.test(s);
  const z = s.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  let body = s;
  let jsonLoose = false;

  if (isJsonLike) {
    let parsed = false;
    try {
      const j = JSON.parse(z);
      if (j && typeof j === 'object' && !Array.isArray(j)) {
        const rec = j as Record<string, unknown>;
        for (const k of ['reasoning', 'reason', 'answer']) {
          if (typeof rec[k] === 'string') {
            body = rec[k] as string;
            parsed = true;
            break;
          }
        }
      }
    } catch {
      parsed = false;
    }
    if (!parsed) {
      body = cureUnwrap(s);
      jsonLoose = true;
    }
  }

  body = body.replace(/\\n/g, '\n').replace(/\\"/g, '"');
  const trimTail = (v: string): string => (jsonLoose ? v.replace(/"\s*,?\s*[}\]]*\s*$/, '') : v).trim();

  const rawLines = body.split('\n').map(l => l.replace(/[*_`]+/g, '').trim());
  for (let i = 0; i < rawLines.length; i++) {
    const clean = rawLines[i];
    if (!clean) continue;
    const structured = parseStructuredReplyLine(clean, 'GATE', trimTail);
    if (structured) {
      if (A[structured.id]) continue;
      let toVal = structured.to;
      let whyVal = structured.why;
      if ((structured.ans === 'CHANGE' || structured.ans === 'DIFFERENT_POINT') && structured.needsContinuation) {
        let nextIdx = i + 1;
        if (nextIdx < rawLines.length && !rawLines[nextIdx]) nextIdx++;
        const nextLine = nextIdx < rawLines.length ? rawLines[nextIdx] : '';
        if (nextLine && !isReplyItemHeaderLine(nextLine, 'GATE')) {
          const dpIdx = nextLine.indexOf('||');
          if (dpIdx !== -1) {
            toVal = trimTail(nextLine.slice(0, dpIdx));
            if (!whyVal) whyVal = trimTail(nextLine.slice(dpIdx + 2));
          } else {
            const spNext = splitSafeSinglePipeTail(nextLine);
            toVal = trimTail(spNext.main);
            if (!whyVal && spNext.tail) whyVal = trimTail(spNext.tail);
          }
          i = nextIdx;
        }
      }
      if (structured.ans === 'CHANGE' && !toVal) continue;
      A[structured.id] = {
        ans: structured.ans,
        to: structured.ans === 'KEEP' ? '' : toVal,
        why: whyVal,
        line: clean,
        form: structured.form,
      };
      continue;
    }
    const dashNorm = normalizeDashReplyLine(clean);
    const l = dashNorm || clean;
    const pm = l.match(GATE_PIPE_RE);
    if (pm) {
      const id = pm[1].replace(/\s+/g, '').toUpperCase();
      if (A[id]) continue;
      const isKeep = /^(?:KEEP|KEPT)\b/i.test(pm[2].trim());
      const isDiffPoint = /^DIFFERENT\s+POINT\b/i.test(pm[2].trim());
      const keepExtra = isKeep
        ? pm[2]
            .trim()
            .replace(/^(?:KEEP|KEPT)\b\s*(?:--|\u2014|\u2013|:)?\s*/i, '')
            .trim()
        : '';
      const combinedWhy = isKeep
        ? [keepExtra, trimTail(pm[5] || '')].filter(Boolean).join(' || ')
        : trimTail(pm[5] || '');
      A[id] = {
        ans: isKeep ? 'KEEP' : isDiffPoint ? 'DIFFERENT_POINT' : 'CHANGE',
        to: isKeep ? '' : trimTail((isDiffPoint ? pm[4] : pm[3]) || ''),
        why: combinedWhy,
        line: clean,
        form: dashNorm ? 'DASH' : 'PIPE',
      };
    }
  }

  for (const k of Object.keys(A)) {
    const entry = A[k];
    if (entry.ans !== 'CHANGE') continue;
    const fm = entry.to.match(/^(D\d+\s+vs\.?\s+C\d+)\b([\s\S]*?)[\s;\/|-]*(FORCED[^:]{0,20}:\s*\1\b[\s\S]*)$/i);
    if (fm) {
      entry.to = `${fm[1]}${fm[2]}`.trim();
      entry.fz = fm[3].trim();
    }
  }
  return A;
}

/**
 * Live Rev 18 OBJ-18A (`LIB[1776]` / W1-1 v5+): quote-aware sentence-start (`. `) and
 * newline-start extractor for FORCED: / FORCED (Commitment N): segments. Matches live Rev 18
 * verbatim: tracks double quotes (`"`, `\u201c`/`\u201d`), apostrophe-safe single quotes
 * (`'` / `\u2018`/`\u2019`), and plural possessives (`judges'`, `Moses'`, `'the judges' View'`).
 */
export function gateForcedSegs2024(arr: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  for (const raw of arr || []) {
    const s = String(raw || '')
      .replace(/\\+"/g, '"')
      .replace(/[*_`]+/g, '')
      .trim();
    if (!s) continue;
    if (FORCED_HEAD_RE.test(s)) {
      out.push(s);
      continue;
    }
    let q = false;
    let qc = 0;
    let sq = false;
    let sc = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '\n') {
        q = false;
        qc = 0;
        sq = false;
        sc = 0;
        continue;
      }
      if (ch === '"') {
        q = !q;
      } else if (ch === '\u201c') {
        qc++;
      } else if (ch === '\u201d') {
        if (qc > 0) qc--;
      } else if (ch === "'" || ch === '\u2019') {
        const nl = s.indexOf('\n', i);
        const rest = s.slice(i + 1, nl >= 0 ? nl : s.length);
        const wordMid =
          i > 0 &&
          i + 1 < s.length &&
          /[A-Za-z0-9]/.test(s[i - 1]) &&
          /[A-Za-z0-9]/.test(s[i + 1]);
        const openSq = ch === "'" ? !sq : sc === 0;
        const pluralOpen = openSq && i > 0 && /[sS]/.test(s[i - 1]);
        let hasClose = false;
        if (!openSq && i > 0 && /[sS]/.test(s[i - 1]) && /^[ \t]+[A-Za-z]/.test(rest)) {
          let n = 0;
          let o = 0;
          for (let j = 0; j < rest.length; j++) {
            const rc = rest[j];
            if (rc === '\u2018') {
              o++;
            } else if (
              rc === ch &&
              !(
                j > 0 &&
                j + 1 < rest.length &&
                /[A-Za-z0-9]/.test(rest[j - 1]) &&
                /[A-Za-z0-9]/.test(rest[j + 1])
              )
            ) {
              n++;
            }
          }
          hasClose = ch === "'" ? n % 2 === 1 : n > o;
        }
        if (!wordMid && !pluralOpen && !hasClose) {
          if (ch === "'") sq = !sq;
          else if (sc > 0) sc--;
        }
      } else if (ch === '\u2018') {
        sc++;
      } else if (
        !q &&
        qc === 0 &&
        !sq &&
        sc === 0 &&
        (ch === 'f' || ch === 'F') &&
        i > 0 &&
        /(?:\n[ \t]*|\.[ \t]+)$/.test(s.slice(Math.max(0, i - 16), i))
      ) {
        const nl = s.indexOf('\n', i);
        const c = (nl >= 0 ? s.slice(i, nl) : s.slice(i)).trim();
        if (FORCED_HEAD_RE.test(c)) {
          out.push(c);
          if (nl < 0) break;
        }
      }
    }
  }
  return out;
}

/**
 * Rev 18 OBJ-18A: deterministic K-F check for FORCED: lines extracted via gateForcedSegs2024.
 * Verifies pair match and that MEANS / ANSWER / FAILS quotes appear verbatim in the cited rounds.
 */
export function gateForcedCheck(
  item: GateForcedItem,
  answer: Partial<ParsedReplyEntry> | null | undefined,
  rounds: DebateRoundsMap,
): GateForcedResult | null {
  if (!item || !answer) return null;
  const keyParts = String(item.key || '').split('|');
  const pairWanted = (keyParts[3] || '').replace(/\s+VS\.?\s+/i, ' VS ').toUpperCase();
  const isGateM = item.src === 'E-GATE M';

  const candidates = gateForcedSegs2024(
    (isGateM ? [answer.why, answer.fz] : [answer.to, answer.why, answer.fz]).concat(
      String(answer.line || '').split('||'),
    ),
  );

  for (const seg of [...new Set(candidates)]) {
    const m = seg.match(KF_LINE_RE);
    if (!m) continue;
    const pair = m[1].replace(/\s+vs\.?\s+/i, ' VS ').toUpperCase();
    if (pairWanted && !isGateM && pair !== pairWanted) continue;
    if (isGateM && pairWanted) {
      const pairIds = pair.split(' VS ');
      if (!pairIds.includes(pairWanted)) continue;
    }

    const meansRound = m[2].toUpperCase();
    const meansQuote = m[3];
    const ansRound = m[4].toUpperCase();
    const ansQuote = m[5];
    const failsQuote = m[6];

    const rMeans = normWords(rounds[meansRound] || '');
    const rAns = normWords(rounds[ansRound] || '');
    const qMeans = normWords(meansQuote);
    const qAns = normWords(ansQuote);
    const qFails = normWords(failsQuote);

    const issues: string[] = [];
    if (!qMeans || !rMeans.includes(qMeans)) {
      issues.push(`MEANS quote not found verbatim in ${meansRound}`);
    }
    if (!qAns || !rAns.includes(qAns)) {
      issues.push(`ANSWER quote not found verbatim in ${ansRound}`);
    }
    // Ruling 411: verify FAILS quote directly against the cited round rAns (matching live kfLines).
    if (!qFails || !rAns.includes(qFails)) {
      issues.push(`FAILS quote not found verbatim in ${ansRound}`);
    }

    if (issues.length === 0) {
      return {
        line: seg,
        cured: true,
        why: 'FORCED line passed K-F test (MEANS, ANSWER, and FAILS quotes verified in rounds)',
      };
    }
    return {
      line: seg,
      cured: false,
      why: `FORCED line failed K-F test: ${issues.join('; ')}`,
    };
  }
  return null;
}

/**
 * Rev 18 v2 OBJ-18B (`#641` F3): strips `-- MEANS [round]: ...` and `-- MEANS: ...`
 * up to the next `--` segment (plus `-- ANSWER:` and `-- DECIDES`), so adverse verse
 * refs inside MEANS never pollute `[L1]` ground checks while preserving any subsequent `--` segment.
 */
export function eclGround(line: unknown): string {
  return String(line || '')
    .replace(/\\+"/g, '"')
    .replace(/--\s*MEANS\s*\[[^\]]*\]\s*:[\s\S]*?(?=\s*--|$)/gi, ' ')
    .replace(/--\s*MEANS\s*:[\s\S]*?(?=\s*--|$)/gi, ' ')
    .replace(/--\s*ANSWER\s*\[[^\]]*\]\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi, ' ')
    .replace(/--\s*ANSWER\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi, ' ')
    .replace(/--\s*DECIDES\b[\s\S]*?(?=--\s*GROUND\s*:|$)/i, ' ');
}

/**
 * Rev 18 OBJ-18B: deterministic `[L1]` ground verification on `eclGround(line)` against KJV rows.
 */
export function eclCheckL1(line: string, kjvRows: KjvVerseRow[]): EclL1CheckResult {
  const g = eclGround(line);
  const idx = new Map<string, string>();
  for (const r of kjvRows || []) {
    if (r && r.book) {
      idx.set(`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`, normWords(r.text));
    }
  }

  const tags = [...g.matchAll(/\[L([1-4])\]/g)];
  let sawL1Pair = false;
  let allMatched = true;
  const matchedRefs: string[] = [];

  tags.forEach((m, k) => {
    if (m[1] !== '1' || m.index === undefined) return;
    const a = m.index + 4;
    const b = k + 1 < tags.length && tags[k + 1].index !== undefined ? tags[k + 1].index! : g.length;
    const pa = k > 0 && tags[k - 1].index !== undefined ? tags[k - 1].index! + 4 : 0;

    const afterSlice = g.slice(a, Math.min(b, a + 600));
    const beforeSlice = g.slice(Math.max(pa, m.index - 600), m.index);
    const pairs = [...afterSlice.matchAll(L1_PAIR_RE)];
    const chosen = pairs.length ? pairs : [...beforeSlice.matchAll(L1_PAIR_RE)].slice(-1);

    for (const p of chosen) {
      sawL1Pair = true;
      const book = p[1].toLowerCase();
      const ch = Number(p[2]);
      const v1 = Number(p[3]);
      const v2 = p[4] ? Number(p[4]) : v1;
      const quote = normWords(p[5] || p[6] || '');
      let combined = '';
      for (let v = v1; v <= v2; v++) {
        const rowText = idx.get(`${book} ${ch}:${v}`);
        if (rowText) combined = combined ? `${combined} ${rowText}` : rowText;
      }
      if (quote && combined && combined.includes(quote)) {
        matchedRefs.push(`${p[1]} ${ch}:${v1}${v2 !== v1 ? `-${v2}` : ''}`);
      } else {
        allMatched = false;
      }
    }
  });

  if (!sawL1Pair) {
    return { l1: 'NONE', matched_refs: [], ground_text: g };
  }
  return {
    l1: allMatched && matchedRefs.length > 0 ? 'COUNTED' : 'NOT COUNTED',
    matched_refs: matchedRefs,
    ground_text: g,
  };
}

/**
 * Rev 18 OBJ-18D: post-Send-Back E-B7 gate detector (T0 -> T1).
 */
export function gateCheckPostSendBack(
  rawJudgment: string,
  sbChanges: SendBackItemSpec[],
  rounds: DebateRoundsMap,
): { T0: string; T1: string; b7_items: B7DiffItem[] } {
  const applied = sbApply(rawJudgment, sbChanges);
  return {
    T0: applied.T0,
    T1: applied.T1,
    b7_items: b7Diff(applied.T0, applied.T1, rounds),
  };
}

function gateLineLabel(s: unknown): string | null {
  const u = String(s == null ? '' : s)
    .replace(/\\+/g, '')
    .replace(/[*_`]+/g, '')
    .trim()
    .replace(/^(?:[-\u2022]|\d+[.)])?\s*/, '');
  const pair = u.match(/^(?:RESTATED\s*:\s*)?(?:FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);
  if (pair) return `${pair[1].toUpperCase()} VS ${pair[2].toUpperCase()}`;
  const head = u.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS|DEFENSE STANDING|CHALLENGE STANDING|KEYSTONE|RESULT|CLAUSE)\s*:/i);
  if (head) return head[1].toUpperCase();
  const prem = u.match(/^Premise\s+(\d+)\s*:/i);
  if (prem) return `PREMISE ${Number(prem[1])}`;
  return null;
}

function gateAcKey(s: unknown): { full: string; verse: string } | null {
  const m = String(s == null ? '' : s)
    .replace(/[*_`]+/g, '')
    .trim()
    .match(/^(?:[-\u2022]|\d+[.)])?\s*ANSWER CHECK\s*:\s*(.+?)\s*(?:--|\u2014)\s*\[\s*([CD]R[1-4])\s*\]/i);
  if (!m) return null;
  const v = m[1].replace(/\s+/g, ' ').trim().toUpperCase();
  const r = m[2].toUpperCase();
  return { full: `${v}|${r}`, verse: v };
}

/**
 * Wave T (`BUG-TS17-1`): strip synthetic card-field suffixes (` | NAMED BY: ...`, ` | CLAIM: ...`, etc.)
 * from a `RULING -- ...` gate target line so `sbApply` can match the real single `RULING` line in `T1`.
 */
function stripSyntheticRulingCardSuffix(line: string): string {
  const s = String(line || '');
  if (!/^\s*[*_`]*\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\s*(?:--|\u2014|\u2013|:)/i.test(s)) return s;
  const idx = s.search(/\s*\|\s*(?:CLAIM|NAMED\s+BY|RULE|APPLIED)\s*:/i);
  return idx >= 0 ? s.slice(0, idx).trim() : s;
}

/**
 * Wave AQ (`BUG-R37-1`): when a judge's Gate `CHANGE TO:` reply on a standing-vs-count item
 * coherently emits BOTH a standing line (`DEFENSE STANDING:` / `CHALLENGE STANDING:`) AND the
 * matching conceded-links line (`CONCEDED LINKS:` / `CHALLENGER CONCEDED LINKS:`) in one reply
 * (e.g. Run 37 Gate `G1` `#89514` & `G2` `#89515`), split them into two distinct
 * single-line replacements so `sbApply` updates BOTH lines cleanly instead of pasting both onto
 * line 1 and leaving the old `CONCEDED LINKS:` line stale underneath.
 */
export function splitCompoundStandingConcededChange(
  to: unknown,
): Array<{
  label: 'DEFENSE STANDING' | 'CHALLENGE STANDING' | 'CONCEDED LINKS' | 'CHALLENGER CONCEDED LINKS';
  line: string;
}> | null {
  const raw = String(to == null ? '' : to)
    .replace(/\\+"/g, '"')
    .trim()
    .replace(/^["\u201c]+([\s\S]*?)["\u201d]+$/, '$1')
    .trim();
  if (!raw) return null;

  const pairs: ReadonlyArray<
    [
      'DEFENSE STANDING' | 'CHALLENGE STANDING',
      'CONCEDED LINKS' | 'CHALLENGER CONCEDED LINKS',
      RegExp,
      RegExp,
    ]
  > = [
    [
      'DEFENSE STANDING',
      'CONCEDED LINKS',
      /(?:^|(?:[.!?;\n]|\|\|?)\s*)([*_`]*DEFENSE\s+STANDING[*_`]*\s*:[*_`]*)/i,
      /(?:^|(?:[.!?;\n]|\|\|?)\s*)(?<!CHALLENGER\s+)([*_`]*CONCEDED\s+LINKS[*_`]*\s*:[*_`]*\s*\d+)/i,
    ],
    [
      'CHALLENGE STANDING',
      'CHALLENGER CONCEDED LINKS',
      /(?:^|(?:[.!?;\n]|\|\|?)\s*)([*_`]*CHALLENGE\s+STANDING[*_`]*\s*:[*_`]*)/i,
      /(?:^|(?:[.!?;\n]|\|\|?)\s*)([*_`]*CHALLENGER\s+CONCEDED\s+LINKS[*_`]*\s*:[*_`]*\s*\d+)/i,
    ],
  ];

  for (const [standLabel, concLabel, standRe, concRe] of pairs) {
    const sm = standRe.exec(raw);
    const cm = concRe.exec(raw);
    if (!sm || !cm) continue;
    const sIdx = sm.index + sm[0].length - sm[1].length;
    const cIdx = cm.index + cm[0].length - cm[1].length;
    if (sIdx === cIdx) continue;
    const first =
      sIdx < cIdx
        ? { label: standLabel, start: sIdx }
        : { label: concLabel, start: cIdx };
    const second =
      sIdx < cIdx
        ? { label: concLabel, start: cIdx }
        : { label: standLabel, start: sIdx };
    const part1 = raw
      .slice(first.start, second.start)
      .replace(/[\s|;]+$/, '')
      .trim();
    const part2 = raw.slice(second.start).trim();
    if (!part1 || !part2) continue;
    return [
      { label: first.label, line: part1 },
      { label: second.label, line: part2 },
    ];
  }
  return null;
}

const STANDING_OR_CONCEDED_LABELS = new Set<string>([
  'DEFENSE STANDING',
  'CHALLENGE STANDING',
  'CONCEDED LINKS',
  'CHALLENGER CONCEDED LINKS',
]);

/**
 * Wave AZ (`BUG-R48-1`): when a Gate `CHANGE TO` targeting a `CONCEDED LINKS` / `STANDING`
 * header begins with unanchored prose (`Premise 5 is spared: ... CHALLENGER CONCEDED LINKS: 1 ...`),
 * extract the embedded `${targetLab}: ...` clause so `sbApply` keeps the line anchored for
 * `__RL.readLine` and never clobbers a validly anchored line with unlabelled prose.
 */
export function extractAnchoredStandingOrConcededClause(
  to: unknown,
  targetLab: string | null,
): string | null {
  if (!targetLab || !STANDING_OR_CONCEDED_LABELS.has(targetLab)) return null;
  const raw = String(to == null ? '' : to)
    .replace(/\\+"/g, '"')
    .trim()
    .replace(/^["\u201c]+([\s\S]*?)["\u201d]+$/, '$1')
    .trim();
  if (!raw) return null;
  if (gateLineLabel(raw) === targetLab) return raw;
  const labPattern = targetLab
    .split(/\s+/)
    .map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');
  const negLookbehind = targetLab === 'CONCEDED LINKS' ? '(?<!CHALLENGER\\s+)' : '';
  const re = new RegExp(
    `(?:^|(?:[.!?;\\n]|\\|\\|?)\\s*)${negLookbehind}([*_\`]*${labPattern}[*_\`]*\\s*:[*_\`]*[\\s\\S]*)$`,
    'i',
  );
  const m = re.exec(raw);
  if (!m || !m[1]) return null;
  const extracted = m[1].trim();
  return gateLineLabel(extracted) === targetLab ? extracted : null;
}

export interface EmbeddedHeaderClause {
  label: 'RESULT' | 'KEYSTONE';
  line: string;
  keystoneLink?: string;
}

const EMBEDDED_RESULT_CLAUSE_RE =
  /(^|(?:[.!?;\n]|\|\|?)\s*)RESULT\s*:\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\b([^;\n]*?)(?=(?:\s*(?:;|CLAUSE\s*:|KEYSTONE\s*:|DEFENSE\s+STANDING\s*:|CHALLENGE\s+STANDING\s*:|CONCEDED\s+LINKS\s*:|CHALLENGER\s+CONCEDED\s+LINKS\s*:|WHICH\s+HOLDS\s*:|FINAL\s*:|\|\||$)))/gi;

const EMBEDDED_KEYSTONE_CLAUSE_RE =
  /(^|(?:[.!?;\n]|\|\|?)\s*)KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013)\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED|UNDETERMINED)\b([^;\n]*?)(?=(?:\s*(?:;|CLAUSE\s*:|RESULT\s*:|DEFENSE\s+STANDING\s*:|CHALLENGE\s+STANDING\s*:|CONCEDED\s+LINKS\s*:|CHALLENGER\s+CONCEDED\s+LINKS\s*:|WHICH\s+HOLDS\s*:|FINAL\s*:|\|\||$)))/gi;

function isInsideQuotesAt(s: string, idx: number): boolean {
  let inStraight = false;
  let curlyDepth = 0;
  for (let i = 0; i < idx && i < s.length; i++) {
    const ch = s[i];
    if (ch === '"') inStraight = !inStraight;
    else if (ch === '\u201c') curlyDepth++;
    else if (ch === '\u201d' && curlyDepth > 0) curlyDepth--;
  }
  return inStraight || curlyDepth > 0;
}

/**
 * Wave AZ (`WALL-15895` Item 1 / `DEF-W15895-1`): when a Gate `CHANGE TO` applied to a
 * non-`RESULT` / non-`KEYSTONE` line (such as `WHICH HOLDS:` / `FINAL:` on TS48 `1511` G3
 * `94684`) embeds an explicit clause-anchored, unquoted `RESULT:` and/or `KEYSTONE:` clause
 * inside the replacement text, extract those header clauses so `gateEvaluateReply` also syncs
 * the standalone `RESULT:` and `KEYSTONE:` lines cleanly without leaving stale contradictory
 * lines underneath or false-firing on mid-sentence prose mentions.
 */
export function extractEmbeddedResultAndKeystoneClauses(to: unknown): EmbeddedHeaderClause[] {
  const s = String(to == null ? '' : to)
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '')
    .trim();
  if (!s) return [];
  const out: EmbeddedHeaderClause[] = [];

  for (const resM of s.matchAll(EMBEDDED_RESULT_CLAUSE_RE)) {
    const tokenIdx = (resM.index ?? 0) + String(resM[1] || '').length;
    if (isInsideQuotesAt(s, tokenIdx)) continue;
    const word = resM[2].replace(/\s+/g, ' ').trim().toUpperCase();
    const rawTail = String(resM[3] || '').trim().replace(/;+\s*$/, '').trim();
    const tail = /^[.,;:]+$/.test(rawTail) ? '' : rawTail;
    out.push({
      label: 'RESULT',
      line: tail ? `RESULT: ${word} ${tail}` : `RESULT: ${word}`,
    });
    break;
  }

  for (const keyM of s.matchAll(EMBEDDED_KEYSTONE_CLAUSE_RE)) {
    const tokenIdx = (keyM.index ?? 0) + String(keyM[1] || '').length;
    if (isInsideQuotesAt(s, tokenIdx)) continue;
    const link = keyM[2].toUpperCase();
    const status = keyM[3].toUpperCase();
    const rawTail = String(keyM[4] || '').trim().replace(/^[.,;:\s]+/, '').replace(/;+\s*$/, '').trim();
    const tail = /^[.,;:]+$/.test(rawTail) ? '' : rawTail;
    out.push({
      label: 'KEYSTONE',
      line: tail ? `KEYSTONE: ${link} -- ${status} ${tail}` : `KEYSTONE: ${link} -- ${status}`,
      keystoneLink: link,
    });
    break;
  }

  return out;
}

/**
 * Port of live gateLineFor2024 (LIB[1764..1766]): selects the matching target line from a
 * multi-line gate item's `lines[]` by header/label or ANSWER CHECK verse+round, preventing
 * an ANSWER CHECK replacement from clobbering a CONCEDED LINKS line.
 */
export function gateLineFor(item: { lines?: string[] }, to: string): string {
  const L = item.lines || [];
  if (!L.length) return '';
  // Wave AS (`BUG-R39-2`): defensively split any legacy synthetic `" || "` composite line so real
  // individual source lines are always searchable by `sbApply.findLine`.
  const expanded: string[] = [];
  for (const raw of L) {
    const s = String(raw || '');
    if (/\s\|\|\s/.test(s) && !/^(?:SENDBACK|GATE)\s*:/i.test(s.trim())) {
      const parts = s.split(/\s\|\|\s/);
      for (const p of parts) {
        for (const sub of p.split(/\s;\s(?=(?:DEFENDER|CHALLENGER)\s*\|)/i)) {
          if (sub.trim()) expanded.push(sub.trim());
        }
      }
    } else if (s.trim()) {
      expanded.push(s);
    }
  }
  const pool = expanded.length > 0 ? expanded : L;
  const lab = gateLineLabel(to);
  if (lab) {
    const hit = pool.find(l => gateLineLabel(l) === lab);
    if (hit) return stripSyntheticRulingCardSuffix(hit);
  }
  const ac = gateAcKey(to);
  if (ac) {
    const exact = pool.find(l => gateAcKey(l)?.full === ac.full);
    if (exact) return stripSyntheticRulingCardSuffix(exact);
    const byVerse = pool.find(l => gateAcKey(l)?.verse === ac.verse);
    if (byVerse) return stripSyntheticRulingCardSuffix(byVerse);
  }
  return stripSyntheticRulingCardSuffix(pool[0] || '');
}

/**
 * Rev 18 OBJ-18D + G1 + Ruling 428 + Rule 2243: deterministic Gate evaluator handling:
 * - Ruling 428 `RESULT DIFFERS KEEP`
 * - `E-GATE B7` items (including G1 same-reply ascending-order cures + exact target line match)
 * - `RULE K-G4` `FORCED:` K-F checks (`OBJ-18A`) + `forced_add: true` insertion
 * - Rule 2243 rejection of bare `KEEP` on non-KEEPable gate items
 * - Post-Gate `E-B7` detection routed to Late Gate under the gate item that introduced it.
 */
export function gateEvaluateReply(
  baseTextT1: string,
  gateItems: GateItemSpec[],
  replyText: string,
  rounds: DebateRoundsMap,
  bnsFacts: BnsFactSpec[] = [],
  kjvMap: Map<string, string> | Record<string, string> | null = null,
  fourLayerCheck?: (text: string, rule: string, flaggedLine?: string) => { ok: boolean; reason: string },
): GateCureResult {
  const A = gateRead(replyText);
  const gateChanges: SendBackItemSpec[] = [];
  // Wave R (`BUG-TS15-7`): validate `E-OOR` Gate `CHANGE TO` items via `vp1Oor2024` BEFORE applying
  // onto `T2`, preventing non-verbatim `[CR2]`/`[DR2]` lines from slipping through Gate (Run 15 row `78914`).
  const isOorGateItem = (x: GateItemSpec): boolean =>
    String(x.origRule || '').toUpperCase() === 'E-OOR' ||
    (x.kind === 'NOT APPLIED' && /\bE-OOR\b|\bvp1Oor2024\b/i.test(String(x.why || '')));
  const oorGateRejectWhy = new Map<string, string>();
  const adverseFourLayerRejectWhy = new Map<string, string>();
  const dedupedGateTargetByGid = new Map<string, string>();
  for (const x of gateItems) {
    const a = A[x.gid];
    if (!a) continue;
    if (x.kind === 'RULE K-G4') {
      const fc = gateForcedCheck(x, a, rounds);
      if (fc && fc.cured) {
        if (fourLayerCheck) {
          const fl = fourLayerCheck([fc.line, a.why].filter(Boolean).join(' | '), 'E-GATE', x.lines?.[0]);
          if (!fl.ok) {
            adverseFourLayerRejectWhy.set(x.gid, formatGateFourLayerReject('adverse Gate CHANGE TO', fl.reason));
            continue;
          }
        }
        gateChanges.push({
          sid: x.gid,
          line: gateLineFor(x, fc.line),
          rule: 'E-GATE',
          ans: 'CHANGE',
          to: fc.line,
          why: a.why,
          forced_add: true,
        });
        continue;
      }
    }
    // Wave AF (`WALL-15568` B3 / Run 26 B2) + Wave AG (`#3237` `opus 84426` / `WALL-15572` `W4 N1`):
    // symmetric four-layer check on Gate `KEEP` when the judge's own target line is substantive.
    // Evaluate `a.why` FIRST when `a.why` itself carries `[L1]`..`[L4]` (preventing legacy inline
    // formatting on `x.lines[0]` from poisoning a clean `KEEP` reply), and join `layAllRulCards`
    // for `CONCEDED LINKS:` (`E-PREM`) summary lines. Pure verbatim `CONCEDED (stated)` record-citation
    // lines (quoting `[CRn]`/`[DRn]` with zero `UNEXHIBITED`/`SPARED` rulings) are exempt.
    if (
      a.ans === 'KEEP' &&
      fourLayerCheck &&
      kjvMap &&
      !x.bns &&
      x.kind !== 'LAYERS' &&
      x.src !== 'E-LAY' &&
      x.lines?.[0] &&
      isSubstantiveJudgeRewriteLine(x.lines[0]) &&
      !isPureStatedConcessionLine(x.lines[0], a.why)
    ) {
      const whyParsed = parseFourLayerWhy(a.why || '');
      const whyHasFullLayers = Boolean(whyParsed.l1 && whyParsed.l3.length > 0 && whyParsed.l4);
      let keepPayload: string;
      if (whyHasFullLayers) {
        keepPayload = a.why || '';
      } else {
        const isConcededLine = /^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:/i.test(
          x.lines[0].replace(/[*_`]+/g, '').trim(),
        );
        const cards = isConcededLine
          ? layAllRulCards(baseTextT1, /\bCHALLENGER\b/i.test(x.lines[0]) ? 'CHALLENGER' : 'DEFENDER')
          : [];
        keepPayload = [x.lines[0], ...cards, a.why].filter(Boolean).join(' | ');
      }
      const keepFl = fourLayerCheck(keepPayload, x.src || 'E-GATE', x.lines[0]);
      if (!keepFl.ok) {
        adverseFourLayerRejectWhy.set(
          x.gid,
          formatGateFourLayerReject(`Gate KEEP (${x.src || 'E-GATE'}/${x.kind}) rejected: kept judge line`, keepFl.reason),
        );
        continue;
      }
    }
    if (
      a.ans === 'DIFFERENT_POINT' &&
      fourLayerCheck &&
      kjvMap &&
      !x.bns &&
      x.kind !== 'LAYERS' &&
      x.src !== 'E-LAY' &&
      x.lines?.[0] &&
      isSubstantiveJudgeRewriteLine(x.lines[0]) &&
      !isPureStatedConcessionLine(x.lines[0], a.why)
    ) {
      const whyParsed = parseFourLayerWhy(a.why || '');
      const dpPayload =
        whyParsed.l1 && whyParsed.l3.length > 0 && whyParsed.l4
          ? a.why || ''
          : [x.lines[0], a.to, a.why].filter(Boolean).join(' | ');
      const dpFl = fourLayerCheck(dpPayload, x.src || 'E-GATE', x.lines[0]);
      if (!dpFl.ok) {
        adverseFourLayerRejectWhy.set(
          x.gid,
          formatGateFourLayerReject(`Gate DIFFERENT POINT (${x.src || 'E-GATE'}/${x.kind})`, dpFl.reason),
        );
        continue;
      }
    }
    if (a.ans === 'CHANGE' && a.to) {
      if (isOorGateItem(x)) {
        const oorCheck = vp1Oor2024(a.to, rounds);
        if (oorCheck && oorCheck.status === 'UNCURED') {
          oorGateRejectWhy.set(x.gid, `E-OOR Gate CHANGE TO rejected (vp1Oor2024): ${oorCheck.why}`);
          continue;
        }
      }
      // Wave AE v3 (`WALL-15548` Item 5): ZERO bookkeeping exemption (`E-SCK`, `K-G7`, `K-CNT` included).
      // EVERY substantive Gate `CHANGE TO` reply in EITHER direction MUST pass four-layer proof before
      // applying onto `T2`, except pure verbatim `CONCEDED (stated)` record-citation lines (`#3239` Item 4).
      if (
        x.kind !== 'LAYERS' &&
        x.src !== 'E-LAY' &&
        isSubstantiveJudgeRewriteLine(a.to) &&
        !isPureStatedConcessionLine(a.to, a.why)
      ) {
        const combined = [a.to, a.why].filter(Boolean).join(' | ');
        const fl = fourLayerCheck
          ? fourLayerCheck(combined, x.src || 'E-GATE', x.lines?.[0])
          : (() => {
              const r4 = gateLayLyr4(combined, kjvMap);
              return { ok: r4.ok, reason: r4.why };
            })();
        if (!fl.ok) {
          adverseFourLayerRejectWhy.set(
            x.gid,
            formatGateFourLayerReject(`Gate CHANGE TO (${x.src || 'E-GATE'}/${x.kind})`, fl.reason),
          );
          continue;
        }
      }
      const isForcedAdd = x.kind === 'RULE K-G4' && FORCED_HEAD_RE.test(a.to.trim());
      const targetLineForGate = gateLineFor(x, a.to);
      const targetLabForGate = gateLineLabel(targetLineForGate);
      // Wave AZ (`BUG-R48-1`): label-preserving same-label dedup helper shared by compound
      // standing+conceded splits and single-line `CONCEDED LINKS` / `STANDING` Gate edits.
      // NEVER overwrites an already-anchored `${lab}:` replacement with unanchored prose.
      const pushOrDedupLabelledGateChange = (entry: SendBackItemSpec): void => {
        const entryLab = gateLineLabel(entry.line);
        let normalizedTo = entry.to;
        if (entryLab && STANDING_OR_CONCEDED_LABELS.has(entryLab) && gateLineLabel(normalizedTo) !== entryLab) {
          const anchored = extractAnchoredStandingOrConcededClause(normalizedTo, entryLab);
          if (anchored) normalizedTo = anchored;
        }
        if (entryLab && STANDING_OR_CONCEDED_LABELS.has(entryLab)) {
          const prevIdx = gateChanges.findIndex(gc => gateLineLabel(gc.line) === entryLab);
          if (prevIdx >= 0) {
            const prevHasLabel = gateLineLabel(gateChanges[prevIdx].to) === entryLab;
            const nextHasLabel = gateLineLabel(normalizedTo) === entryLab;
            gateChanges[prevIdx] = {
              ...gateChanges[prevIdx],
              to: prevHasLabel && !nextHasLabel ? gateChanges[prevIdx].to : normalizedTo,
              why: [gateChanges[prevIdx].why, entry.why].filter(Boolean).join(' ; '),
            };
            dedupedGateTargetByGid.set(entry.sid, gateChanges[prevIdx].sid);
            return;
          }
        }
        gateChanges.push({
          ...entry,
          to: normalizedTo,
        });
      };
      // Wave AQ (`BUG-R37-1` + W4 `N3`) + Wave AZ (`BUG-R48-1`): trigger compound standing+conceded
      // splitting on standing-vs-count Gate items, `E-GATE B7` (`x.b7`), and any Gate edit whose
      // target line is `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` / `DEFENSE STANDING` / `CHALLENGE STANDING`.
      const isStandingVsCountGate =
        (x.kind === 'STANDING VS COUNT' && x.src === 'E-SCK') ||
        (x.src === 'E-SCK' && String(x.key || '').includes('GCA_STAND|')) ||
        (x.src === 'E-RECHK' && String(x.key || '').startsWith('E-RECHK|K-G7|')) ||
        Boolean(x.b7) ||
        Boolean(targetLabForGate && STANDING_OR_CONCEDED_LABELS.has(targetLabForGate));
      const compoundStandingParts =
        !isForcedAdd && isStandingVsCountGate ? splitCompoundStandingConcededChange(a.to) : null;
      if (compoundStandingParts && compoundStandingParts.length === 2) {
        const baseLines = String(cureUnwrap(baseTextT1) || baseTextT1 || '').split('\n');
        const usedTargets = new Set<string>();
        const compoundEntries: SendBackItemSpec[] = [];
        for (const part of compoundStandingParts) {
          let target = gateLineFor(x, part.line);
          if (!target || gateLineLabel(target) !== part.label) {
            const fromBase = baseLines.find(ln => gateLineLabel(ln) === part.label);
            if (fromBase) target = stripSyntheticRulingCardSuffix(fromBase);
          }
          if (target && !usedTargets.has(target)) {
            usedTargets.add(target);
            compoundEntries.push({
              sid: x.gid,
              line: target,
              rule: 'E-GATE',
              ans: 'CHANGE',
              to: part.line,
              why: a.why,
            });
          }
        }
        if (compoundEntries.length === 2) {
          for (const entry of compoundEntries) pushOrDedupLabelledGateChange(entry);
          continue;
        }
      }
      // Wave AS (`BUG-R39-2`, Run 39 `deepseek G3`): deterministic 1-to-N OOR `COUNTED -> TOUCHES NO LINK`
      // retraction path for `K-G7 (<SIDE> OOR COUNTED)` Gate items + `G1`/`G3` `CONCEDED LINKS:` dedup.
      // Check `x.lines` as well as `x.key`/`x.why` because `groundSendBackCandidatesWithEnforcer`
      // replaces `x.why` with the Enforcer's four-layer reason before Gate runs.
      const hasOorCountedLineInItem = (x.lines || []).some(l =>
        /\b(?:DEFENDER|CHALLENGER)\s*\|\s*\[?(?:CR|DR)[1-4]\]?\s*\|[^\n]*\bCOUNTED\b/i.test(String(l || '')),
      );
      const isOorCountedRechkGate =
        x.src === 'E-RECHK' &&
        (/OOR\s+COUNTED|OUT-OF-ROUND/i.test(String(x.key || '')) ||
          /OUT-OF-ROUND\s+CONCESSIONS\s+marks\b/i.test(String(x.why || '')) ||
          (hasOorCountedLineInItem && /K-G7/i.test(String(x.key || ''))));
      if (isOorCountedRechkGate && /\bTOUCHES\s+NO\s+LINK\b/i.test(a.to)) {
        const oorSide: 'DEFENDER' | 'CHALLENGER' =
          /CHALLENGER\s+OOR\s+COUNTED|CHALLENGER\s+closing\s+line|CHALLENGER\s+CONCEDED\s+LINKS|\bCHALLENGER\s*\|\s*\[?DR/i.test(
            `${String(x.key || '')}\n${String(x.why || '')}\n${(x.lines || []).join('\n')}\n${a.to}`,
          )
            ? 'CHALLENGER'
            : 'DEFENDER';
        const baseLines = String(cureUnwrap(baseTextT1) || baseTextT1 || '').split('\n');
        const oorLineRe = new RegExp(
          `^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*[*_\`]*${oorSide}\\s*\\|\\s*\\[?(?:CR|DR)[1-4]\\]?\\b[^\\n]*\\bCOUNTED\\b`,
          'i',
        );
        const rawCandidateOorLines = [
          ...(x.lines || []).flatMap(l =>
            String(l || '').split(/\s*\|\|\s*|\s;\s(?=(?:DEFENDER|CHALLENGER)\s*\|)/i),
          ),
          ...baseLines.filter(ln => oorLineRe.test(ln)),
        ];
        const oorTargets: string[] = [];
        const seenOor = new Set<string>();
        for (const cand of rawCandidateOorLines) {
          const cleanC = stripSyntheticRulingCardSuffix(cand).trim();
          if (!cleanC || !oorLineRe.test(cleanC) || seenOor.has(cleanC)) continue;
          seenOor.add(cleanC);
          oorTargets.push(cleanC);
        }
        const reasonM = a.to.match(/\bTOUCHES\s+NO\s+LINK\s*:\s*([^.\n]{4,180})/i);
        const touchReason = reasonM ? reasonM[1].trim() : 'dropped limb is not load-bearing on kept chain';
        if (oorTargets.length > 0) {
          for (const oorTarget of oorTargets) {
            const rewrittenOor = oorTarget.replace(
              /\bCOUNTED\b[^\n]*/i,
              `TOUCHES NO LINK: ${touchReason}`,
            );
            gateChanges.push({
              sid: x.gid,
              line: oorTarget,
              rule: 'E-GATE',
              ans: 'CHANGE',
              to: rewrittenOor,
              why: a.why,
            });
          }
          // If the judge also updated `CONCEDED LINKS:` / `CHALLENGER CONCEDED LINKS:` in `a.to`,
          // deduplicate against any earlier `G1`/`G2` edit targeting the exact same label so `sbApply`
          // applies cleanly without collision.
          const concLab = gateLineLabel(a.to);
          if (concLab === 'CONCEDED LINKS' || concLab === 'CHALLENGER CONCEDED LINKS') {
            const concTarget = gateLineFor(x, a.to);
            const alreadyTargeted = gateChanges.some(gc => gateLineLabel(gc.line) === concLab);
            if (concTarget && !alreadyTargeted) {
              gateChanges.push({
                sid: x.gid,
                line: concTarget,
                rule: 'E-GATE',
                ans: 'CHANGE',
                to: a.to,
                why: a.why,
              });
            }
          }
          continue;
        }
      }
      const targetLineForChange = targetLineForGate;
      const targetLab = targetLabForGate;
      if (!isForcedAdd && targetLab && STANDING_OR_CONCEDED_LABELS.has(targetLab)) {
        pushOrDedupLabelledGateChange({
          sid: x.gid,
          line: targetLineForChange,
          rule: 'E-GATE',
          ans: 'CHANGE',
          to: a.to,
          why: a.why,
        });
        continue;
      }
      gateChanges.push({
        sid: x.gid,
        line: targetLineForChange,
        rule: 'E-GATE',
        ans: 'CHANGE',
        to: a.to,
        why: a.why,
        ...(isForcedAdd ? { forced_add: true } : {}),
      });
    }
  }

  // Wave AZ (`WALL-15895` Item 1): if any applied Gate replacement on a non-`RESULT` /
  // non-`KEYSTONE` line (e.g. `WHICH HOLDS:`) embeds an explicit `RESULT:` and/or `KEYSTONE:`
  // clause, also sync the matching standalone `RESULT:` / `KEYSTONE:` line in `baseTextT1`
  // unless an explicit direct Gate edit already targets that standalone header.
  if (gateChanges.length > 0) {
    const baseLinesForHeaderSync = String(cureUnwrap(baseTextT1) || baseTextT1 || '').split('\n');
    const coveredHeaderLabels = new Set<string>(
      gateChanges
        .map(gc => gateLineLabel(gc.line))
        .filter((lab): lab is string => Boolean(lab)),
    );
    const snapshotChanges = [...gateChanges];
    for (const gc of snapshotChanges) {
      if (gc.forced_add) continue;
      const gcLab = gateLineLabel(gc.line);
      const embedded = extractEmbeddedResultAndKeystoneClauses(gc.to);
      for (const clause of embedded) {
        if (clause.label === gcLab || coveredHeaderLabels.has(clause.label)) continue;
        let fromBase: string | undefined;
        if (clause.label === 'KEYSTONE' && clause.keystoneLink) {
          const linkRe = new RegExp(`\\b${clause.keystoneLink}\\b`, 'i');
          fromBase =
            baseLinesForHeaderSync.find(ln => gateLineLabel(ln) === 'KEYSTONE' && linkRe.test(ln)) ||
            baseLinesForHeaderSync.find(ln => gateLineLabel(ln) === 'KEYSTONE');
        } else {
          fromBase = baseLinesForHeaderSync.find(ln => gateLineLabel(ln) === clause.label);
        }
        if (!fromBase) continue;
        const cleanTarget = stripSyntheticRulingCardSuffix(fromBase);
        if (!cleanTarget) continue;
        coveredHeaderLabels.add(clause.label);
        gateChanges.push({
          sid: gc.sid,
          line: cleanTarget,
          rule: 'E-GATE',
          ans: 'CHANGE',
          to: clause.line,
          why: gc.why,
        });
      }
    }
  }

  // Wave BA (`DEF-WBA-1`): keep multiline `CONCEDED LINKS:` / `CHALLENGER CONCEDED LINKS:`
  // headers and their `Premise <n>:` continuation lines synchronized when `E-GATE B7` cures
  // via either a `Premise <n>:` replacement (decrement parent header integer count) OR a parent
  // header replacement (mark stale `Premise <n>:` continuation line `SPARED`).
  if (gateChanges.length > 0) {
    const itemByGid = new Map(gateItems.map(it => [it.gid, it]));
    const coveredConcLabels = new Set<string>(
      gateChanges
        .map(gc => gateLineLabel(gc.line))
        .filter((lab): lab is string => lab === 'CONCEDED LINKS' || lab === 'CHALLENGER CONCEDED LINKS'),
    );
    const parentDecByLabel = new Map<string, { headerLine: string; sid: string; why?: string; dec: number }>();
    const staleContSyncs: SendBackItemSpec[] = [];
    const snapshotB7Changes = [...gateChanges];

    for (const gc of snapshotB7Changes) {
      if (gc.forced_add) continue;
      const gcLab = gateLineLabel(gc.line);
      // Direction B (`DEF-WBA-3`): when ANY Gate edit replaces a parent `CONCEDED LINKS:` /
      // `CHALLENGER CONCEDED LINKS:` header line, sync ALL sibling multiline `Premise <n>:`
      // continuation lines for that side across `gateItems` (including items deduplicated into `gc.sid`).
      if (gcLab === 'CONCEDED LINKS' || gcLab === 'CHALLENGER CONCEDED LINKS') {
        const remainingUnx = new Set(extractCountedUnexhibitedPremiseEntries(gc.to).map(e => e.n));
        for (const sib of gateItems) {
          if (!sib.b7 || !Array.isArray(sib.lines) || sib.lines.length < 2) continue;
          if (gateLineLabel(sib.lines[0]) !== gcLab) continue;
          const sibCont = sib.lines[1];
          const sibContLab = gateLineLabel(sibCont);
          if (!sibContLab || !/^PREMISE \d+$/.test(sibContLab)) continue;
          if (remainingUnx.has(Number(sib.b7.n))) continue;
          const alreadyTargetsCont =
            gateChanges.some(c => c.line === sibCont) || staleContSyncs.some(c => c.line === sibCont);
          if (!alreadyTargetsCont) {
            staleContSyncs.push({
              sid: gc.sid,
              line: sibCont,
              rule: 'E-GATE',
              ans: 'CHANGE',
              to: `Premise ${sib.b7.n}: SPARED -- [superseded by updated ${gcLab} header in Gate]`,
              why: gc.why,
            });
          }
        }
        continue;
      }

      const item = itemByGid.get(gc.sid);
      if (!item?.b7 || !Array.isArray(item.lines) || item.lines.length < 2) continue;
      const headerCand = item.lines[0];
      const contCand = item.lines[1];
      const headerLab = gateLineLabel(headerCand);
      const contLab = gateLineLabel(contCand);
      if (
        (headerLab !== 'CONCEDED LINKS' && headerLab !== 'CHALLENGER CONCEDED LINKS') ||
        !contLab ||
        !/^PREMISE \d+$/.test(contLab)
      ) {
        continue;
      }
      if (gcLab === contLab) {
        // Direction A: judge replaced `Premise <n>:` continuation line -> decrement parent header count
        const stillUnx = extractCountedUnexhibitedPremiseEntries(`${headerLab}: ${gc.to}`).some(
          e => e.n === Number(item.b7!.n),
        );
        const stillOtherCounted =
          /\b(?:CONCEDED|VOID|STILL-ASSERT)\b/i.test(gc.to) &&
          !/\b(?:NOT\s+CONCEDED|NOT\s+COUNTED|SPARED)\b/i.test(gc.to);
        if (!stillUnx && !stillOtherCounted && !coveredConcLabels.has(headerLab)) {
          const prev = parentDecByLabel.get(headerLab);
          if (prev) {
            prev.dec += 1;
          } else {
            parentDecByLabel.set(headerLab, { headerLine: headerCand, sid: gc.sid, why: gc.why, dec: 1 });
          }
        }
      }
    }

    for (const [headerLab, info] of parentDecByLabel.entries()) {
      const hm = info.headerLine.match(/^(\s*[*_`]*)(CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS)(\s*:\s*)(\d+)(.*)$/i);
      if (!hm) continue;
      const oldN = Number(hm[4]);
      const newN = Math.max(0, oldN - info.dec);
      if (newN === oldN) continue;
      const updatedHeader = `${hm[1]}${hm[2]}${hm[3]}${newN}${hm[5]}`;
      coveredConcLabels.add(headerLab);
      gateChanges.push({
        sid: info.sid,
        line: info.headerLine,
        rule: 'E-GATE',
        ans: 'CHANGE',
        to: updatedHeader,
        why: info.why,
      });
    }
    for (const sc of staleContSyncs) {
      gateChanges.push(sc);
    }
  }

  const appliedRes = sbApply(baseTextT1, gateChanges);
  const appliedSet = new Set(appliedRes.applied);
  for (const [dupGid, mergedSid] of dedupedGateTargetByGid.entries()) {
    if (appliedSet.has(mergedSid)) appliedSet.add(dupGid);
  }
  const T2 = appliedRes.T1;
  const newB7AfterGate = b7Diff(baseTextT1, T2, rounds);
  const keysG = new Set(gateItems.map(x => x.key));
  const freshB7 = newB7AfterGate.filter(z => !keysG.has(z.key));

  // Attribute each fresh post-Gate E-B7 item to the applied CHANGE gate item that caused it.
  const lateMap = new Map<string, B7DiffItem[]>();
  if (freshB7.length) {
    for (const x of gateItems) {
      const a = A[x.gid];
      if (!(a && a.ans === 'CHANGE' && appliedSet.has(x.gid))) continue;
      const withoutX = sbApply(
        baseTextT1,
        gateChanges.filter(c => c.sid !== x.gid),
      ).T1;
      const b7WithoutX = new Set(b7Diff(baseTextT1, withoutX, rounds).map(z => z.key));
      const introduced = freshB7.filter(z => !b7WithoutX.has(z.key));
      if (introduced.length) {
        lateMap.set(x.gid, introduced);
      }
    }
  }

  const res: GateCureEvalEntry[] = [];
  const b7NowList = b7Diff('', T2, rounds);
  const b7NowKeys = new Set(b7NowList.map(z => z.key));
  const gateItemByGid = new Map(gateItems.map(it => [it.gid, it]));

  for (const x of gateItems) {
    const a = A[x.gid];
    if (!a) {
      res.push({ gid: x.gid, key: x.key, cured: false, why: 'no answer to gate item' });
      continue;
    }

    if (adverseFourLayerRejectWhy.has(x.gid)) {
      res.push({
        gid: x.gid,
        key: x.key,
        cured: false,
        why: adverseFourLayerRejectWhy.get(x.gid)!,
      });
      continue;
    }

    const r428 = evaluateResultDiffersKeep(x.kind, a);
    if (r428.handled) {
      res.push({ gid: x.gid, key: x.key, cured: r428.cured, why: r428.why });
      continue;
    }

    if (x.kind === 'RULE K-G4') {
      const fc = gateForcedCheck(x, a, rounds);
      if (fc) {
        res.push({ gid: x.gid, key: x.key, cured: fc.cured, why: fc.why });
        continue;
      }
    }

    if (x.kind === 'LAYERS' || x.src === 'E-LAY') {
      const lc = eLayGateCure2024(x, a, { rounds, kjvMap });
      res.push({ gid: x.gid, key: x.key, cured: lc.cured && (a.ans !== 'CHANGE' || appliedSet.has(x.gid) || /^RETRACTED\b/i.test(String(a.to || '').trim())), why: lc.why });
      continue;
    }

    if (x.b7) {
      const others = Object.keys(A)
        .filter(k => k !== x.gid && A[k] && A[k].ans === 'CHANGE' && A[k].to && appliedSet.has(k))
        .map(k => ({
          sid: k,
          to: A[k].to,
          why: A[k].why,
          side: gateItemByGid.get(k)?.b7?.side,
        }));
      const bc = b7Cure({ gid: x.gid, b7: x.b7 }, a, others);
      if (a.ans === 'CHANGE' && !appliedSet.has(x.gid)) {
        res.push({ gid: x.gid, key: x.key, cured: false, why: `the gate change was not applied (${bc.why})` });
      } else if (a.ans === 'CHANGE' && bc.status === 'CURED' && b7NowKeys.has(x.key)) {
        const remB7 = b7NowList.find(z => z && z.key === x.key && z.b7);
        const remSuffix =
          remB7 && remB7.b7 && remB7.b7.verses ? `; still at MEETS on: ${remB7.b7.verses}` : '';
        res.push({
          gid: x.gid,
          key: x.key,
          cured: false,
          why: `the gate change did not clear the self-contradiction on the corrected text (${bc.why}${remSuffix})`,
        });
      } else {
        // Wave A (`pkgEB7` multi-press guard): if a CONCEDED LINKS CHANGE TO still counts premise N
        // UNEXHIBITED after disclaiming the met verse(s), require at least one remaining cited verse
        // to hold a MISSES/FAILS ANSWER CHECK on T2 (when ANSWER CHECK lines exist for that side).
        let noRemainingMissesWhy: string | null = null;
        if (a.ans === 'CHANGE' && bc.status === 'CURED' && a.to) {
          const cleanTo = String(a.to)
            .replace(/\\+"/g, '"')
            .replace(/[*_`]+/g, '')
            .trim()
            .replace(/^(?:[-\u2022>]\s*|\d+[.)]\s+)/, '');
          const clMatch = cleanTo.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);
          const pmMatch = !clMatch ? cleanTo.match(/^Premise\s+(\d+)\s*:(.*)$/i) : null;
          let stillSeg: string | null = null;
          let checkSide: 'DEFENDER' | 'CHALLENGER' = x.b7.side === 'CHALLENGER' ? 'CHALLENGER' : 'DEFENDER';
          if (clMatch) {
            stillSeg =
              clMatch[2].split(/(?=\bpremises?\s+\d+)/i).find(seg => {
                const pm = seg.match(/^premises?\s+(\d+)/i);
                return Boolean(pm && Number(pm[1]) === Number(x.b7!.n) && /\bUNEXHIBITED\b/i.test(seg));
              }) || null;
            if (/^CHALLENGER/i.test(clMatch[1])) checkSide = 'CHALLENGER';
          } else if (
            pmMatch &&
            Number(pmMatch[1]) === Number(x.b7.n) &&
            extractCountedUnexhibitedPremiseEntries(`CONCEDED LINKS: ${cleanTo}`).some(
              e => e.n === Number(x.b7!.n),
            )
          ) {
            // Wave BA (`DEF-WBA-4`): enforce Wave A `pkgEB7` multi-press guard on multiline `Premise <n>:` cures too.
            stillSeg = cleanTo;
          }
          if (stillSeg) {
            const keptRefs = [...b7GRefs(stillSeg)];
            const missesChk = b7HasRemainingMissesPress(T2, checkSide, keptRefs);
            if (!missesChk.hasMisses) {
              noRemainingMissesWhy = missesChk.hasSideAcs
                ? `the gate change disclaims ${x.b7.verses || 'the met witness(es)'} but premise ${x.b7.n} has no remaining MISSES/FAILS-graded pressed witness on the corrected text (pkgEB7)`
                : `the gate change disclaims ${x.b7.verses || 'the met witness(es)'} but the corrected text has no ANSWER CHECK lines for ${checkSide} verifying a remaining MISSES/FAILS pressed witness for premise ${x.b7.n} (pkgEB7)`;
            }
          }
        }
        if (noRemainingMissesWhy) {
          res.push({ gid: x.gid, key: x.key, cured: false, why: noRemainingMissesWhy });
        } else {
          res.push({ gid: x.gid, key: x.key, cured: bc.status === 'CURED', why: bc.why });
        }
      }
      continue;
    }

    if (lateMap.has(x.gid)) {
      res.push({
        gid: x.gid,
        key: x.key,
        cured: false,
        deferred_to_late_gate: true,
        why: `gate change introduced new post-gate E-GATE B7 item(s): ${lateMap.get(x.gid)!.map(z => z.key).join(', ')}`,
      });
      continue;
    }

    if (x.kind === 'NOT APPLIED' && a.ans === 'KEEP') {
      if (isOorGateItem(x) && x.lines && x.lines[0]) {
        const origOorCheck = vp1Oor2024(x.lines[0], rounds);
        if (origOorCheck && origOorCheck.status === 'UNCURED') {
          res.push({
            gid: x.gid,
            key: x.key,
            cured: false,
            why: `KEEP does not cure an E-OOR item when the retained original line fails vp1Oor2024: ${origOorCheck.why}`,
          });
          continue;
        }
      }
      const isBnsKeep =
        (Boolean(x.bns) || /\(pkgBNS\b/.test(String(x.why || ''))) &&
        Boolean(x.lines && x.lines[0] && bnsFacts.length > 0 && bnsRefuse(x.lines[0], bnsFacts));
      if (isBnsKeep) {
        res.push({
          gid: x.gid,
          key: x.key,
          cured: false,
          why: 'KEEP does not cure a pkgBNS item when the retained original line still rests on the BOTH NOT STATED fact: CHANGE TO the line graded without that fact (pkgBNS)',
        });
        continue;
      }
      res.push({ gid: x.gid, key: x.key, cured: true, why: 'KEEP: the change stays unapplied' });
      continue;
    }

    if (a.ans === 'DIFFERENT_POINT') {
      if (x.src === 'E-GATE B' || x.src === 'E-GATE B7') {
        const bc = b7Cure({ gid: x.gid, b7: x.b7 || {} }, a, []);
        res.push({ gid: x.gid, key: x.key, cured: bc.status === 'CURED', why: bc.why });
      } else {
        res.push({
          gid: x.gid,
          key: x.key,
          cured: false,
          why: `DIFFERENT POINT does not cure a ${x.kind} (${x.src}) item: use KEEP or CHANGE TO`,
        });
      }
      continue;
    }

    if (a.ans === 'KEEP') {
      // Live Rule 2243 (LIB[1833]): KEEP does not cure non-KEEPable gate items (RULE K-G4, CONTRADICTION, E-LAY, etc.).
      res.push({
        gid: x.gid,
        key: x.key,
        cured: false,
        why: `KEEP does not cure a ${x.kind} item (2243): a line must change`,
      });
      continue;
    }

    if (oorGateRejectWhy.has(x.gid)) {
      res.push({
        gid: x.gid,
        key: x.key,
        cured: false,
        why: oorGateRejectWhy.get(x.gid)!,
      });
      continue;
    }

    const ok = appliedSet.has(x.gid);
    const isStandingVsCountItem =
      (x.kind === 'STANDING VS COUNT' && x.src === 'E-SCK') ||
      (x.src === 'E-RECHK' && String(x.key || '').startsWith('E-RECHK|K-G7|'));
    if (ok && isStandingVsCountItem) {
      // Wave Y v2 (`DEF-WY1-2`): derive side strictly from structured key or line-start headers
      // (never free-text prose inside `lines`, so a DEFENDER line mentioning `CHALLENGE STANDING`
      // never fail-opens by checking `GCA_STAND|CHALLENGER`).
      const resolveStandingTargetSide = (): 'DEFENDER' | 'CHALLENGER' => {
        const k = String(x.key || '');
        if (/\|CHALLENGER\b/i.test(k)) return 'CHALLENGER';
        if (/\|DEFENDER\b/i.test(k)) return 'DEFENDER';
        const glines = Array.isArray(x.lines) ? x.lines : [];
        if (glines.length > 0) {
          if (glines.some(l => /^\s*[*_`]*\s*(?:CHALLENGE(?:R)?\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS)\s*:/i.test(l))) {
            return 'CHALLENGER';
          }
          if (glines.some(l => /^\s*[*_`]*\s*(?:DEFENSE\s+STANDING|CONCEDED\s+LINKS)\s*:/i.test(l))) {
            return 'DEFENDER';
          }
        }
        if (/\bCHALLENGER\s+STANDING\s+(?:is|reports)\b/i.test(String(x.why || ''))) return 'CHALLENGER';
        return 'DEFENDER';
      };
      const targetSide = resolveStandingTargetSide();
      const stillOpen = scanSck624SelfCheck(T2).find(
        rem => rem.rule === 'E-GCA' && rem.key === `GCA_STAND|${targetSide}`,
      );
      if (stillOpen) {
        res.push({
          gid: x.gid,
          key: x.key,
          cured: false,
          why: `standing-vs-count disagreement still stands after CHANGE TO: ${stillOpen.why}`,
        });
        continue;
      }
      res.push({
        gid: x.gid,
        key: x.key,
        cured: true,
        why: 'standing-vs-count disagreement resolved via CHANGE TO',
      });
      continue;
    }
    res.push({
      gid: x.gid,
      key: x.key,
      cured: ok,
      why: ok ? 'the gate change was applied' : 'the gate change was not applied',
    });
  }

  // Wave BH (`WALL-15966 B6`): roll back any Gate-rejected (`cured === false`, excluding
  // `deferred_to_late_gate === true` which passes forward to Late Gate) `CHANGE TO` mutation
  // so `T2` never retains a rejected/RECORD-ONLY Gate edit for `pkgRCD` to apply into standing.
  const rejectedGids = new Set(
    res.filter(r => !r.cured && r.deferred_to_late_gate !== true).map(r => r.gid),
  );
  let finalT2 = T2;
  if (rejectedGids.size > 0 && gateChanges.some(c => rejectedGids.has(c.sid))) {
    const acceptedChanges = gateChanges.filter(c => !rejectedGids.has(c.sid));
    finalT2 = acceptedChanges.length > 0 ? sbApply(baseTextT1, acceptedChanges).T1 : baseTextT1;
  }

  return {
    T1: finalT2,
    res,
    late: [...lateMap.entries()].map(([g, items]) => ({ g, items })),
  };
}

// ============================================================================
// Rev 50 Parity (REV50-1c/1d/1e / NEW-45808-A): pkgBNS Fact-Check & Gate Dedup
// ============================================================================

const BNS_STOP = new Set([
  'the', 'a', 'an', 'and', 'but', 'or', 'of', 'in', 'on', 'to', 'for', 'by', 'at', 'as', 'with',
  'from', 'that', 'this', 'these', 'those', 'he', 'his', 'him', 'she', 'her', 'it', 'its', 'they',
  'their', 'then', 'so', 'no', 'not', 'is', 'was', 'be', 'are', 'were', 'when', 'where', 'which',
  'who', 'whom', 'have', 'has', 'had', 'does', 'did', 'will', 'would', 'could', 'should', 'may',
  'might', 'can', 'also', 'only', 'own', 'same', 'both', 'each', 'all', 'any', 'some', 'more',
  'most', 'such', 'into', 'over', 'under', 'through', 'before', 'after', 'between', 'against',
  'about', 'above', 'below', 'matthew', 'mark', 'luke', 'john', 'acts', 'romans', 'genesis',
  'exodus', 'isaiah', 'numbers', 'ruth', 'samuel', 'kings', 'chronicles', 'ezra', 'corinthians',
  'galatians', 'hebrews', 'psalms', 'psalm', 'deuteronomy', 'leviticus', 'jeremiah', 'premise',
  'link', 'verse', 'verses', 'words', 'stated', 'fact', 'cover', 'covers',
]);

function bnsNorm(x: unknown): string {
  return String(x == null ? '' : x)
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/'s\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function bnsFactHit(txt: string, fc: BnsFactSpec): boolean {
  const ft = String(fc?.fact || '');
  if (!ft) return true;
  // Wave E (`BUG-TS6-1`): strip `-- MEETS:`, explicit non-reliance disclaimers, AND quoted KJV
  // scripture snippets following a verse reference so KJV words like `Romans 1:3 "seed of David"`
  // never trigger false bag-of-words hits on `BOTH NOT STATED` facts like `"Mary's descent from David"`.
  const cln = String(txt || '')
    .replace(
      /--\s*MEETS\s*:[\s\S]*?(?=--\s*(?:WHY\s+IT\s+FAILS|GROUND|POINT|FAILS|RULE|APPLIED|FROM|DECIDES)\b|$)/gi,
      ' ',
    )
    .replace(
      /\b(?:without|rather\s+than|not)\s+(?:assuming|relying\s+on|taking|using|resting\s+on|invoking|appealing\s+to)\b[^.;|\n]{0,160}/gi,
      ' ',
    )
    .replace(
      /\b(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s*[:,-]?\s*["\u201c][^"\u201d\n]{4,260}["\u201d]/g,
      ' ',
    );
  const wordSet = new Set(bnsNorm(cln).split(' ').filter(Boolean));
  const cw = [...new Set(bnsNorm(ft).split(' ').filter(w => w.length > 3 && !BNS_STOP.has(w)))];
  const nm = (
    Array.isArray(fc.names) && fc.names.length > 0
      ? fc.names
      : [...ft.replace(/["\u201c\u201d]/g, ' ').matchAll(/\b([A-Z][a-z]+)(?:['\u2019]s)?\b/g)].map(
          m => m[1],
        )
  )
    .map(w => w.toLowerCase())
    .filter(w => !BNS_STOP.has(w));
  const sh = cw.filter(w => wordSet.has(w));
  if (nm.length > 0) return sh.length >= 2 && sh.some(w => nm.includes(w));
  return cw.length > 0 ? sh.length >= Math.min(2, cw.length) : true;
}

/**
 * Pure TypeScript port of Rev 50 `REV50-1c` (`0-based LIB[1530]` `bnsRefuse2024`):
 * checks whether a collision `CHANGE TO` line still cites the `BOTH NOT STATED` fact before
 * refusing it, allowing a judge that genuinely stripped the unstated fact to grade cleanly.
 */
export function bnsRefuse(to: unknown, bnsFacts: BnsFactSpec[]): string | null {
  const s = String(to == null ? '' : to)
    .replace(/\\+/g, '')
    .replace(/[*_`]+/g, '')
    .trim();
  if (!s || !Array.isArray(bnsFacts) || bnsFacts.length === 0) return null;

  const stripped = s.replace(/^\s*(?:[-\u2022]\s*|\d+[.)]\s*)?(?:FORCED(?:\s*\([^)]*\))?\s*:\s*)?/i, '');
  const pairMatch = stripped.match(/^(D(\d+)\s+vs\.?\s+C(\d+))\b(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013)\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|STANDS|UNDERDETERMINED)\b/i);
  if (!pairMatch) return null;

  const dNum = Number(pairMatch[2]);
  const cNum = Number(pairMatch[3]);
  const grade = pairMatch[4].replace(/\s+/g, ' ').toUpperCase();

  if (grade === 'DEFENDER LINK BROKEN') {
    const fc = bnsFacts.find(z => z.side === 'CHALLENGER' && Number(z.n) === cNum && bnsFactHit(s, z));
    if (fc) {
      return `the change sets D${dNum} vs C${cNum} to DEFENDER LINK BROKEN, but E-ASSUME found the fact challenger premise ${cNum} ASSUMES, "${String(fc.fact).slice(0, 160)}", BOTH NOT STATED: no quoted verse states it (pkgBNS, ASK 374). CHANGE TO the line graded without that fact, or KEEP only if the retained original line does not rest on that fact.`;
    }
    return null;
  }

  if (grade === 'STANDS') {
    const f = bnsFacts.find(z => z.side === 'DEFENDER' && Number(z.link ?? z.n) === dNum && bnsFactHit(s, z));
    if (f) {
      return `the change sets D${dNum} to STANDS, but E-ASSUME found the fact its premise ${f.n} ASSUMES, "${String(f.fact).slice(0, 160)}", BOTH NOT STATED: no quoted verse states it (pkgBNS, ASK 295). CHANGE TO the line graded without that fact, or KEEP only if the retained original line does not rest on that fact.`;
    }
  }
  return null;
}

export interface NotAppliedCandidate {
  kind: string;
  sid: string;
  why: string;
  lines?: string[];
  to?: string;
  bns?: boolean;
  origRule?: string;
}

export interface DedupedGateCandidate {
  kind: string;
  src: string;
  sid: string;
  key: string;
  why: string;
  lines: string[];
  to?: string;
  bns?: boolean;
  origRule?: string;
}

/**
 * Pure TypeScript port of Rev 50 `REV50-1d` (`0-based LIB[1748]`):
 * deduplicates same-line `NOT APPLIED` gate items (merging `src` and preserving `bns: true`)
 * so duplicate send-backs on the same collision line do not produce duplicate `G1`/`G2` cascades.
 */
export function dedupNotAppliedGateItems(items: NotAppliedCandidate[]): DedupedGateCandidate[] {
  const seen = new Map<string, DedupedGateCandidate>();
  const out: DedupedGateCandidate[] = [];
  const norm = (s: unknown) =>
    String(s == null ? '' : s)
      .replace(/\\+/g, '')
      .replace(/[*_`]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  for (const x of items || []) {
    const kind = x.kind;
    const ln0 = x.lines && x.lines.length > 0 ? norm(x.lines[0]) : '';
    if (kind === 'NOT APPLIED' && ln0 && seen.has(ln0)) {
      const prev = seen.get(ln0)!;
      if (!prev.src.includes(x.sid)) prev.src += `, ${x.sid}`;
      if (x.bns) prev.bns = true;
      if (x.origRule && !prev.origRule) prev.origRule = x.origRule;
      continue;
    }
    const entry: DedupedGateCandidate = {
      kind,
      src: `E-APPLY ${x.sid}`,
      sid: x.sid,
      key: kind === 'RESULT DIFFERS' ? kind : `${kind}|${x.sid}`,
      why: x.why,
      lines: x.lines && x.lines.length > 0 ? x.lines : [],
      ...(x.to !== undefined ? { to: x.to } : {}),
      ...(x.bns ? { bns: true } : {}),
      ...(x.origRule ? { origRule: x.origRule } : {}),
    };
    if (kind === 'NOT APPLIED' && ln0) seen.set(ln0, entry);
    out.push(entry);
  }
  return out;
}

// ============================================================================
// Wave 3 Exact Rev 49 Ports: WHL507, SCK624 (`LIB[3858, 3946-3949]`), & Gate E-LAY (`LIB[3950-3952]`)
// ============================================================================

export interface Sck624Item {
  sid: string;
  gid?: string;
  rule: 'E-GCA' | 'E-RTL' | 'E-WHL' | 'E-KSC';
  key?: string;
  side?: 'DEFENDER' | 'CHALLENGER';
  /** Wave B (`WALL-14653` W1 `(b)`): HARD (`E-GCA(a)`, `E-RTL RETRACTION`, `E-WHL`, `E-KSC`) vs SOFT (`E-GCA(b)`, `E-RTL` ruling mismatch). */
  eviction_tier?: 'HARD' | 'SOFT';
  lines: string[];
  why: string;
}

/**
 * Wave B (`WALL-14653` W1 `(b)`) + Wave AW (`Ruling 73`): splits `E-SCK` (`SCK624`) into
 * Group A.3 HARD (substantive adverse `BROKEN` contradictions) vs SOFT (non-evicting):
 * - HARD: `E-KSC` (`KSC|`), `E-RTL RETRACTION` (`RTL_RETRACT|`), and `E-GCA (a)` (`GCA_PAIR|` when one grade is `BROKEN`).
 * - SOFT: `E-WHL` (`WHL_AGREEMENT`), `E-GCA (b)` (`GCA_STAND|`), non-`BROKEN` `GCA_PAIR|`, and `E-RTL` non-retraction mismatches.
 */
export function isHardSck624Item(
  item: (Pick<Sck624Item, 'rule' | 'key'> & { why?: string; lines?: string[] }) | null | undefined,
): boolean {
  if (!item) return false;
  const k = String(item.key || '');
  if (item.rule === 'E-KSC') return true;
  if (item.rule === 'E-RTL') return k.startsWith('RTL_RETRACT|');
  if (item.rule === 'E-GCA' && k.startsWith('GCA_PAIR|')) {
    const detail = `${String(item.why || '')}\n${Array.isArray(item.lines) ? item.lines.join('\n') : ''}`.trim();
    if (!detail) return true;
    return /\bBROKEN\b/i.test(detail);
  }
  return false;
}

/**
 * Wave AW (`Ruling 73` Hard-Unusable-Only Eviction Allowlist):
 * centralized, auditable Gate eviction allowlist strictly limited to Group A.3 substantive
 * unfooted adverse `BROKEN` claims:
 * - `E-SCK` (excluding `LATE_SCK624|`): `E-KSC` (`KSC|`), `E-RTL` (`RTL_RETRACT|`), and `E-GCA` (`GCA_PAIR|` with `BROKEN`)
 * - `E-LAY` / `LAYERS`: ONLY adverse `BROKEN` / `WITHDRAWN` collision, keystone, or `RESULT: BROKEN` lines
 * - `RULE K-G4`: unanswered `LINK BROKEN` vs `ANSWER CHECK MEETS` without `FORCED`
 * EVERY other Gate item (`E-WHL`, `E-OOR`, `E-B7`, `E-ANS`, `E-COL`, `E-KEY`, `E-ASSUME`, `E-RECHK`,
 * `E-REREAD`, `LATE_SCK624`, non-adverse `E-LAY`, `NOT APPLIED` on non-`BROKEN` items) returns `false`.
 */
export function isHardEvictingGateItem(g: GateItemSpec | null | undefined): boolean {
  if (!g || g.live === false || g.soft === true || g.eviction_tier === 'SOFT') return false;
  const src = String(g.src || '').trim().toUpperCase();
  const kind = String(g.kind || '').trim().toUpperCase();
  const key = String(g.key || '');
  const line0 = String((g.lines && g.lines[0]) || '').replace(/[*_`]+/g, '').trim();
  const detail = `${line0}\n${String(g.why || '')}`;

  if (key.startsWith('LATE_SCK624|')) return false;

  if (src === 'E-SCK') {
    if (key.includes('KSC|') || kind === 'SCK624 E-KSC') return true;
    if (key.includes('RTL_RETRACT|')) return true;
    if (key.includes('GCA_PAIR|')) return /\bBROKEN\b/i.test(detail);
    return false;
  }

  if (src === 'E-LAY' || kind === 'LAYERS') {
    const layKind = String(g.lay?.kind || '').trim().toUpperCase();
    if (layKind === 'STANDS-L1' || layKind === 'ADVERSE-AC' || layKind === 'ADVERSE-PREM') return false;
    if (/^ANSWER\s+CHECK\s*:/i.test(line0) || /^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:/i.test(line0)) {
      return false;
    }
    if (layKind === 'KEYSTONE' || /^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:/i.test(line0)) {
      if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*STANDS\b/i.test(line0)) {
        return false;
      }
      return /^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b[^\n]*\b(?:BROKEN|WITHDRAWN|CONCEDED)\b/i.test(line0);
    }
    if (layKind === 'RESULT' || /^RESULT\s*:/i.test(line0)) {
      return /^RESULT\s*:\s*(?:\([^)]*\)\s*)?BROKEN\b/i.test(line0);
    }
    return /\b(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b|^FORCED\b/i.test(line0);
  }

  if (kind === 'RULE K-G4') return true;

  return false;
}

export interface Sck624EvalEntry {
  sid: string;
  rule: 'E-GCA' | 'E-RTL' | 'E-WHL' | 'E-KSC';
  cured: boolean;
  why: string;
  /** Wave R v2 (`WALL-15214` Fix 3): tracks whether the judge answered `CHANGE`, `KEEP`, or `NONE` so `KEEP` never earns Late-Gate credit. */
  action?: 'CHANGE' | 'KEEP' | 'NONE';
  /** Wave R v2 (`WALL-15214` Fix 3): exact remaining post-CHANGE SCK key/lines so `LATE_SCK624` links to its exact parent `gid`. */
  still_open_key?: string;
  still_open_lines?: string[];
}

function sckNorm(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Exact Rev 49 `WHL507` (`Shared Library` `ASK 507`):
 * reads `DEFENDER'S POSITION`, `CHALLENGER'S POSITION`, `WHICH HOLDS`, and verdict word.
 */
export function whl507Read(text: unknown): {
  d: string | null;
  c: string | null;
  w: string | null;
  side: 'DEFENDER' | 'CHALLENGER' | null;
  wtext: string;
} {
  const s = String(text || '').replace(/\r/g, '').replace(/\\+"/g, '"').replace(/[*_`]+/g, '');
  const PRE = '^[ \\t]*(?:[-\u2022>]|#+)?[ \\t]*';
  const DP = new RegExp(`${PRE}DEFENDER(?:'|\u2019)?S POSITION\\s*:(.*)$`, 'im');
  const CP = new RegExp(`${PRE}CHALLENGER(?:'|\u2019)?S POSITION\\s*:(.*)$`, 'im');
  const WH_INLINE = /(?:^[ \t]*(?:[-\u2022>]|#+)?[ \t]*|\|\s*|;\s*)(WHICH\s+HOLDS\s*:\s*(.*))$/i;
  const d = s.match(DP);
  const c = s.match(CP);
  let wFull: string | null = null;
  let wTail = '';
  for (const ln of s.split('\n')) {
    if (/^\s*(?:\[AUDIT\b|["\u201c])/i.test(ln)) continue;
    const wm = ln.match(WH_INLINE);
    if (wm) {
      wFull = wm[1].trim();
      wTail = wm[2];
      break;
    }
  }
  const sm = wFull ? wTail.match(/^["\u201c]?\s*(DEFENDER|CHALLENGER)\b/i) : null;
  return {
    d: d ? d[0].trim() : null,
    c: c ? c[0].trim() : null,
    w: wFull,
    side: sm ? (sm[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER') : null,
    wtext: wTail,
  };
}

export function whl507Verdict(text: unknown, tag?: string | null): 'HELD' | 'PARTIAL' | 'BROKEN' | null {
  const g = String(tag || '').toUpperCase().match(/^(HELD|PARTIAL|BROKEN)/);
  if (g) return g[1] as 'HELD' | 'PARTIAL' | 'BROKEN';
  const s = String(text || '').replace(/\\+"/g, '"').replace(/[*_`]+/g, '');
  const m = s.match(/^[ \t>#-]*(HELD|PARTIAL|BROKEN)\b/m);
  if (m) return m[1].toUpperCase() as 'HELD' | 'PARTIAL' | 'BROKEN';
  const rm = s.match(/^[ \t>#-]*RESULT\s*:\s*(HELD|PARTIAL|BROKEN|DEFENDER\s+WINS|CHALLENGER\s+WINS)\b/im);
  if (rm) {
    const rw = rm[1].toUpperCase();
    if (rw === 'DEFENDER WINS') return 'HELD';
    if (rw === 'CHALLENGER WINS') return 'BROKEN';
    return rw as 'HELD' | 'PARTIAL' | 'BROKEN';
  }
  return null;
}

/**
 * Exact Rev 49 `LIB[3858]` `SCK624` (ASK 624.5):
 * inspects a judgment for internal self-contradictions across:
 * - `E-GCA`: (a) two conflicting grades on one `D<i> vs C<j>` pair, AND (b) standing vs conceded
 *   count disagreement for BOTH `DEFENSE STANDING` (`CONCEDED LINKS`) and `CHALLENGE STANDING`
 *   (`CHALLENGER CONCEDED LINKS`), including `SELF-SUPPORTED` vs `c >= 1`, `c === 0` vs non-`SELF-SUPPORTED`,
 *   and Wave AL two-strike collapse (`c >= 2 || c >= L_eff -> COLLAPSED`; `c === 1 && L_eff >= 2 -> PROP-DEPENDENT`)
 * - `E-RTL`: `RESULT:` vs `DEFENDER LINK BROKEN` / `KEYSTONE` / `RETRACTION LEFT STANDING`
 * - `E-WHL`: `WHICH HOLDS:` vs verdict word / `RESULT:` (`WHL507`)
 * - `E-KSC`: `KEYSTONE: D<n>` state vs `D<n>` collision / withdrawal lines
 */
export function scanSck624SelfCheck(
  judgeText: unknown,
  opts?: { verdictWord?: string | null },
): Sck624Item[] {
  const txt = cureUnwrap(judgeText).replace(/\\n/g, '\n');
  const lines = txt
    .split('\n')
    .map(l => sckNorm(l))
    .filter(l => Boolean(l) && !/^\[AUDIT\b/i.test(l));
  const out: Sck624Item[] = [];
  let seq = 0;

  const dStand = lines.find(l => /^DEFENSE\s+STANDING\s*:/i.test(l)) || '';
  const dConc = lines.find(l => /^CONCEDED\s+LINKS\s*:/i.test(l)) || '';
  const cStand = lines.find(l => /^CHALLENGE\s+STANDING\s*:/i.test(l)) || '';
  const cConc = lines.find(l => /^CHALLENGER\s+CONCEDED\s+LINKS\s*:/i.test(l)) || '';
  const resLine = lines.find(l => /^RESULT\s*:/i.test(l)) || '';
  const keyLine = lines.find(l => /^KEYSTONE\s*:/i.test(l)) || '';
  const clauseLine = lines.find(l => /^CLAUSE\s*:/i.test(l)) || '';

  // 1. E-GCA (a): two conflicting grades on the same D<i> vs C<j> pair
  // Wave R (`BUG-TS15-1`): allow optional `P<n>:` point prefix (`P3: D3 vs C3 ...`, Run 15 L21-28).
  const pairGrades = new Map<string, { grade: string; line: string }[]>();
  const colRe = /^(?:[-\u2022]\s*)?(?:P\d+\s*[:.)-]?\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b(?:\([^)\n]*\)|[^:\n])*:\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN\s+AFTER\s+AN\s+UNANSWERED\s+WITNESS(?:\s*--\s*(?:DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS))?)\b/i;
  let defBrokenCount = 0;
  const brokenDefLinks = new Set<string>();
  const withdrawnDefLinks = new Set<string>();
  const retractedLines: string[] = [];

  for (const l of lines) {
    if (/^RETRACTED\b/i.test(l)) {
      retractedLines.push(l);
      continue;
    }
    const wm = l.match(/^(?:[-\u2022]\s*)?(?:P\d+\s*[:.)-]?\s*)?(D\d+)\s*:\s*WITHDRAWN\b/i);
    if (wm) {
      withdrawnDefLinks.add(wm[1].toUpperCase());
      continue;
    }
    const cm = l.match(colRe);
    if (!cm) continue;
    const dId = cm[1].toUpperCase();
    const pair = `${dId} vs ${cm[2].toUpperCase()}`;
    const rawG = cm[3].replace(/\s+/g, ' ').toUpperCase();
    const grade = rawG.includes('DEFENDER LINK BROKEN')
      ? 'DEFENDER LINK BROKEN'
      : rawG.includes('CHALLENGER LINK BROKEN')
        ? 'CHALLENGER LINK BROKEN'
        : rawG.includes('UNDERDETERMINED')
          ? 'UNDERDETERMINED'
          : rawG.includes('STANDS')
            ? 'STANDS'
            : rawG;
    if (grade === 'DEFENDER LINK BROKEN') {
      defBrokenCount++;
      brokenDefLinks.add(dId);
    }
    const arr = pairGrades.get(pair) || [];
    arr.push({ grade, line: l });
    pairGrades.set(pair, arr);
  }

  for (const [pair, entries] of pairGrades.entries()) {
    const uniq = [...new Set(entries.map(e => e.grade))];
    if (uniq.length > 1) {
      seq++;
      const hasBrokenGrade = uniq.some(gr => /\bBROKEN\b/i.test(gr));
      out.push({
        sid: `SCK${seq}`,
        rule: 'E-GCA',
        key: `GCA_PAIR|${pair}`,
        eviction_tier: hasBrokenGrade ? 'HARD' : 'SOFT',
        lines: entries.map(e => e.line),
        why: `SCK624 (E-GCA): TWO GRADES on ${pair} (${uniq.join(' vs ')}). You keep the decision. KEEP or CHANGE TO one line so both agree.`,
      });
    }
  }

  // 1b. Wave BA (`BUG-R49-2`): E-GCA (a) contradiction between `COLLISION POINTS` (`LINK BROKEN`)
  //     and `LINK TALLY` (`P<n> (D<i> vs C<j>): SPLIT|DEFENDER|CHALLENGER`).
  const tallyRe =
    /^(?:[-\u2022]\s*)?P\d+\s*\(\s*(D\d+)\s+vs\.?\s+(C\d+)\s*\)\s*:\s*(SPLIT|DEFENDER|CHALLENGER)\b/i;
  for (const l of lines) {
    const tm = l.match(tallyRe);
    if (!tm) continue;
    const pair = `${tm[1].toUpperCase()} vs ${tm[2].toUpperCase()}`;
    const tallySide = tm[3].toUpperCase();
    const colEntries = pairGrades.get(pair);
    if (!colEntries || colEntries.length === 0) continue;
    const brokenDef = colEntries.find(e => e.grade === 'DEFENDER LINK BROKEN');
    const brokenChal = colEntries.find(e => e.grade === 'CHALLENGER LINK BROKEN');
    const conflict =
      brokenDef && (tallySide === 'SPLIT' || tallySide === 'DEFENDER')
        ? brokenDef
        : brokenChal && (tallySide === 'SPLIT' || tallySide === 'CHALLENGER')
          ? brokenChal
          : null;
    if (!conflict) continue;
    const key = `GCA_PAIR|${pair}|TALLY`;
    if (out.some(it => it.key === key)) continue;
    seq++;
    out.push({
      sid: `SCK${seq}`,
      rule: 'E-GCA',
      key,
      eviction_tier: 'HARD',
      lines: [conflict.line, l],
      why: `SCK624 (E-GCA): COLLISION POINTS grades ${pair} as ${conflict.grade}, but LINK TALLY grades ${pair} as ${tallySide}. You keep the decision. CHANGE TO one line so COLLISION POINTS and LINK TALLY agree.`,
    });
  }

  // 2. E-GCA (b): standing vs conceded count for BOTH DEFENSE STANDING and CHALLENGE STANDING
  //    Wave B (`L = L_raw - void_count` + `WALL-14653` W1 `(b)` SOFT 1-time ruling question)
  const checkSideStanding = (
    side: 'DEFENDER' | 'CHALLENGER',
    standLine: string,
    concLine: string,
  ): void => {
    if (!standLine || !concLine) return;
    const standRe =
      side === 'DEFENDER'
        ? /^DEFENSE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i
        : /^CHALLENGE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i;
    const concRe =
      side === 'DEFENDER'
        ? /^CONCEDED\s+LINKS\s*:\s*(\d+|NONE)\b/i
        : /^CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*(\d+|NONE)\b/i;
    const sm = standLine.match(standRe);
    const cm = concLine.match(concRe);
    if (!sm || !cm) return;
    const st = sm[1].toUpperCase();
    const c = /^NONE$/i.test(cm[1]) ? 0 : Number(cm[1]);
    const lcM = standLine.match(/\bL\s*=\s*(\d+)\s+c\s*=\s*(\d+)\b/i);
    const lVal = lcM ? Number(lcM[1]) : null;
    const standC = lcM ? Number(lcM[2]) : null;
    const { voidCount, maxPremise } = countVoidPremisesForSide(lines, side);
    const effL = computeEffectivePremiseDenominator(lVal, voidCount, maxPremise);
    const label = side === 'DEFENDER' ? 'DEFENSE STANDING' : 'CHALLENGE STANDING';
    const concLabel = side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS';

    const expected = expectedStandingForCount(c, effL);
    const faults: string[] = [];
    const isZeroStand = st === 'SELF-SUPPORTED' || st === 'UNBROKEN' || st === 'UNPROVEN';
    if (st === 'KEYSTONE NULL' && c < 2) {
      // A NULL keystone is not counted: the number beside it may be 0 or 1.
    } else if (c === 0 && !isZeroStand) {
      faults.push(`${label} (${st}) disagrees with ${concLabel} (0)`);
    } else if (c > 0 && isZeroStand) {
      faults.push(`${label} (${st}) disagrees with ${concLabel} (${c})`);
    } else if (expected === 'COLLAPSED' && st !== 'COLLAPSED' && !(c === 1 && st === 'KEYSTONE BROKEN')) {
      faults.push(
        `${label} (${st}) disagrees with ${effL !== null ? `L=${effL} ` : ''}c=${c} (two-strike collapse: c >= 2 or c >= L is COLLAPSED)`,
      );
    } else if (expected === 'PROP-DEPENDENT' && st === 'COLLAPSED') {
      faults.push(
        `${label} (COLLAPSED) disagrees with ${effL !== null ? `L=${effL} ` : ''}c=${c} (single conceded/unexhibited premise with L >= 2 is PROP-DEPENDENT)`,
      );
    }
    if (standC !== null && standC !== c) {
      faults.push(`${label} c=${standC} disagrees with ${concLabel} (${c})`);
    }

    if (faults.length > 0) {
      seq++;
      out.push({
        sid: `SCK${seq}`,
        rule: 'E-GCA',
        key: `GCA_STAND|${side}`,
        side,
        eviction_tier: 'SOFT',
        lines: [standLine, concLine],
        why:
          `SCK624 (E-GCA): ${faults.join('; ')}. You keep the decision. KEEP or CHANGE TO either ` +
          `${concLabel} OR ${label} so both agree.`,
      });
    }
  };
  checkSideStanding('DEFENDER', dStand, dConc);
  checkSideStanding('CHALLENGER', cStand, cConc);

  // Wave AW (`Ruling 122` Option 1 chain-survival consistency):
  // When `DEFENSE STANDING: COLLAPSED` and `CHALLENGE STANDING` is `SELF-SUPPORTED` or `PROP-DEPENDENT`,
  // `PARTIAL` + `KEYSTONE: D<k> -- STANDS` + `RESULT: CHALLENGER WINS` + `WHICH HOLDS: CHALLENGER`
  // is 100% consistent and must NEVER trigger `E-RTL` or `E-WHL` (Run 44 `GPT-6.3 Astra` fix!).
  const defStandVal =
    (dStand.match(/^DEFENSE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i)?.[1] || '').toUpperCase();
  const chalStandVal =
    (cStand.match(/^CHALLENGE\s+STANDING\s*:\s*(SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|UNPROVEN|PROP-DEPENDENT|COLLAPSED)\b/i)?.[1] || '').toUpperCase();
  const option1ChallengerWins =
    (defStandVal === 'COLLAPSED' || defStandVal === 'KEYSTONE BROKEN' || defStandVal === 'KEYSTONE NULL') &&
    (chalStandVal === 'SELF-SUPPORTED' ||
      chalStandVal === 'UNBROKEN' ||
      chalStandVal === 'KEYSTONE HELD' ||
      chalStandVal === 'KEYSTONE NOT CHALLENGED' ||
      chalStandVal === 'ONE LINK FAILED' ||
      chalStandVal === 'UNPROVEN' ||
      chalStandVal === 'PROP-DEPENDENT');
  const option1DefenderWins =
    (chalStandVal === 'COLLAPSED' || chalStandVal === 'KEYSTONE BROKEN' || chalStandVal === 'KEYSTONE NULL') &&
    (defStandVal === 'SELF-SUPPORTED' ||
      defStandVal === 'UNBROKEN' ||
      defStandVal === 'KEYSTONE HELD' ||
      defStandVal === 'KEYSTONE NOT CHALLENGED' ||
      defStandVal === 'ONE LINK FAILED' ||
      defStandVal === 'UNPROVEN' ||
      defStandVal === 'PROP-DEPENDENT');

  // 3. E-RTL: RESULT disagrees with DEFENDER LINK BROKEN / KEYSTONE (SOFT 1-time ruling question),
  //    OR RETRACTION LEFT STANDING (HARD)
  let parsedResWord: string | null = null;
  if (resLine) {
    const rm = resLine.match(/^RESULT\s*:\s*(HELD|BROKEN|PARTIAL|DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/i);
    const km = keyLine.match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|CONCEDED)\b/i);
    const rawKeyState = km ? km[2].toUpperCase().replace(/\s+/g, ' ') : null;
    const keyState =
      rawKeyState === 'HELD' || rawKeyState === 'NOT CHALLENGED' || rawKeyState === 'CHALLENGED, NOT BROKEN'
        ? 'STANDS'
        : rawKeyState;
    if (rm) {
      const rWord = rm[1].replace(/\s+/g, ' ').toUpperCase();
      parsedResWord = rWord;
      const saysHeld = rWord === 'HELD' || rWord === 'DEFENDER WINS';
      const saysBroken = rWord === 'BROKEN' || rWord === 'CHALLENGER WINS';
      if (saysHeld && (defBrokenCount >= 1 || keyState === 'BROKEN' || keyState === 'WITHDRAWN' || keyState === 'CONCEDED')) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-RTL',
          key: 'RTL_RESULT_HELD',
          eviction_tier: 'SOFT',
          lines: [resLine],
          why: `SCK624 (E-RTL): RESULT (${rWord}) disagrees with ${defBrokenCount} DEFENDER LINK BROKEN line(s)${keyState && keyState !== 'STANDS' ? ` and KEYSTONE ${keyState}` : ''}`,
        });
      } else if (
        saysBroken &&
        !option1ChallengerWins &&
        defBrokenCount === 0 &&
        keyState !== 'BROKEN' &&
        keyState !== 'WITHDRAWN' &&
        keyState !== 'CONCEDED' &&
        !/\bBROKEN-2\b/i.test(resLine) &&
        !/\bBROKEN-2\b/i.test(clauseLine)
      ) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-RTL',
          key: 'RTL_RESULT_BROKEN',
          eviction_tier: 'SOFT',
          lines: [resLine],
          why: `SCK624 (E-RTL): RESULT (${rWord}) disagrees with 0 DEFENDER LINK BROKEN lines`,
        });
      } else if (rWord === 'CHALLENGER WINS' && keyState === 'STANDS' && !option1ChallengerWins) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-RTL',
          key: 'RTL_CHAL_KEYSTONE',
          eviction_tier: 'SOFT',
          lines: [resLine, keyLine],
          why: `SCK624 (E-RTL): RESULT (CHALLENGER WINS) contradicts KEYSTONE STANDS`,
        });
      }
    }
  }

  // Retraction left standing (`SCK624.rtl` LIB[3858]): a RETRACTED pair still has an active BROKEN line (HARD)
  for (const rl of retractedLines) {
    const pm = rl.match(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (!pm) continue;
    const pair = `${pm[1].toUpperCase()} vs ${pm[2].toUpperCase()}`;
    const active = (pairGrades.get(pair) || []).filter(e => /\bBROKEN\b/i.test(e.grade));
    if (active.length > 0) {
      seq++;
      out.push({
        sid: `SCK${seq}`,
        rule: 'E-RTL',
        key: `RTL_RETRACT|${pair}`,
        eviction_tier: 'HARD',
        lines: [active[0].line, rl],
        why: `SCK624 (E-RTL): RETRACTION LEFT STANDING -- ${pair} was retracted but still carries ${active[0].grade}`,
      });
    }
  }

  // 4. E-WHL: WHICH HOLDS agrees with Option 1 surviving-chain / RESULT / verdict word (`WHL507`) (SOFT per Wave AW)
  const wh = whl507Read(txt);
  const vWord = whl507Verdict(txt, opts?.verdictWord || null);
  if (wh.w && wh.side && (parsedResWord || vWord || option1ChallengerWins || option1DefenderWins)) {
    let badChallenger = false;
    let badDefender = false;
    let refLabel: string = parsedResWord || vWord || 'RESULT';
    if (parsedResWord === 'CHALLENGER WINS' || option1ChallengerWins) {
      badChallenger = false;
      badDefender = parsedResWord === 'CHALLENGER WINS' && wh.side === 'DEFENDER';
      refLabel = parsedResWord || 'CHALLENGER WINS';
    } else if (parsedResWord === 'DEFENDER WINS' || option1DefenderWins) {
      badDefender = false;
      badChallenger = parsedResWord === 'DEFENDER WINS' && wh.side === 'CHALLENGER';
      refLabel = parsedResWord || 'DEFENDER WINS';
    } else if (vWord) {
      badChallenger = wh.side === 'CHALLENGER' && vWord !== 'BROKEN';
      badDefender = wh.side === 'DEFENDER' && vWord === 'BROKEN';
      refLabel = vWord;
    }
    if (badChallenger || badDefender) {
      seq++;
      out.push({
        sid: `SCK${seq}`,
        rule: 'E-WHL',
        key: 'WHL_AGREEMENT',
        eviction_tier: 'SOFT',
        lines: resLine ? [wh.w, resLine] : [wh.w],
        why: `SCK624 (E-WHL): WHICH HOLDS (${wh.side}) disagrees with verdict/RESULT (${refLabel})`,
      });
    }
  }

  // 5. E-KSC: KEYSTONE consistency (`SCK624.ksc`) (HARD)
  if (keyLine) {
    const km = keyLine.match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|CONCEDED)\b/i);
    if (km) {
      const kId = km[1].toUpperCase();
      const rawK = km[2].toUpperCase().replace(/\s+/g, ' ');
      const kState = rawK === 'HELD' || rawK === 'NOT CHALLENGED' || rawK === 'CHALLENGED, NOT BROKEN' ? 'STANDS' : rawK;
      const hasUnfootedKeystone = hasKeystoneOwnUnfootedEntry(lines, kId);
      if (kState === 'STANDS' && (brokenDefLinks.has(kId) || hasUnfootedKeystone)) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: brokenDefLinks.has(kId)
            ? `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is graded DEFENDER LINK BROKEN`
            : `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is graded UNFOOTED_L4 / UNEXHIBITED`,
        });
      } else if (kState === 'STANDS' && withdrawnDefLinks.has(kId)) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is WITHDRAWN`,
        });
      } else if (kState === 'BROKEN' && !brokenDefLinks.has(kId) && defBrokenCount === 0 && !hasUnfootedKeystone) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: `SCK624 (E-KSC): KEYSTONE ${kId} says BROKEN, but no DEFENDER LINK BROKEN or UNFOOTED_L4 / UNEXHIBITED line exists for ${kId}`,
        });
      }
    }
  }

  return out;
}

/**
 * Exact Rev 49 `LIB[3946]` `sckAddRead2024`:
 * parses BOTH `GATE: G<n> || ...` / `G<n>: ...` AND `SCK<n>: CHANGE TO: ...` / `SCK<n> || ...` lines.
 */
function parseSckReplyMap(replyText: unknown): Record<string, GateParsedReply> {
  const A: Record<string, GateParsedReply> = { ...gateRead(replyText) };
  const txt = cureUnwrap(replyText).replace(/\\n/g, '\n');
  for (const raw of txt.split('\n')) {
    const l = sckNorm(raw);
    if (!l) continue;
    const m = l.match(/^(?:GATE\s*:\s*)?(SCK\d+|G\d+)\s*(?:\|{1,2}|:|\u2014|\u2013|--)\s*(KEEP|CHANGE\s+TO\s*(?::|\|{1,2})?)\s*([\s\S]*)$/i);
    if (!m) continue;
    const id = m[1].toUpperCase();
    if (A[id]) continue;
    const isKeep = /^KEEP$/i.test(m[2].trim());
    const rest = m[3].trim();
    const parts = rest.split(/\s*\|\|\s*/);
    A[id] = {
      ans: isKeep ? 'KEEP' : 'CHANGE',
      to: isKeep ? '' : (parts[0] || '').trim(),
      why: isKeep ? rest : (parts.slice(1).join(' || ') || '').trim(),
      line: raw,
    };
  }
  return A;
}

/**
 * Applies a single SCK624 `CHANGE TO` line onto `origText` so `sckEval2024` can re-run
 * `scanSck624SelfCheck(updatedText)` and verify the disagreement is genuinely resolved.
 */
function applySckReplacement(origText: string, it: Sck624Item, to: string): string {
  const targetLine = gateLineFor(it, to) || it.lines[0] || '';
  const res = sbApply(origText, [
    {
      sid: it.sid,
      rule: it.rule,
      line: targetLine,
      ans: 'CHANGE',
      to,
    },
  ]);
  if (res.applied.length > 0 && res.T1 !== origText) return res.T1;
  // Direct header replacement fallback when target line matches standing/result/which-holds/keystone
  const headerRe = /^(DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CONCEDED\s+LINKS|CHALLENGER\s+CONCEDED\s+LINKS|RESULT|WHICH\s+HOLDS|KEYSTONE)\s*:/i;
  const hm = sckNorm(to).match(headerRe);
  if (hm) {
    const hdr = hm[1].replace(/\s+/g, '\\s+');
    const lineRe = new RegExp(`^[ \\t*_]*${hdr}\\s*:[^\\n]*$`, 'im');
    if (lineRe.test(origText)) {
      return origText.replace(lineRe, to.trim());
    }
  }
  return origText;
}

/**
 * Exact Rev 49 `LIB[3946-3947]` `sckEval2024` (ASK 624.5: "a KEEP is uncured"):
 * evaluates a judge's reply to `SCK624` items.
 * - `KEEP` is ALWAYS `UNCURED` (ASK 624.5).
 * - `CHANGE TO` is applied onto `origText` (when supplied) and RE-SCANNED via `scanSck624SelfCheck`:
 *   if the same disagreement still stands after applying `CHANGE TO`, it is marked `UNCURED`!
 * - Even without `origText`, rejects any `CHANGE TO` that merely restates the original conflicting line.
 */
export function evaluateSck624Reply(
  sckItems: Sck624Item[],
  replyText: unknown,
  origText?: string | null,
  fourLayerCheck?: (text: string, rule: string, flaggedLine?: string) => { ok: boolean; reason: string },
  kjvMap?: Map<string, string> | Record<string, string> | null,
): { results: Sck624EvalEntry[]; uncured: number; updatedText?: string } {
  const A = parseSckReplyMap(replyText);
  const results: Sck624EvalEntry[] = [];
  let workingText = typeof origText === 'string' && origText.trim() ? origText : null;

  // First pass: apply all non-empty CHANGE TO replies onto workingText so multi-line SCK fixes compose cleanly
  // P0-S3-1: ALWAYS resolve each SCK624 item by its actual assigned Gate ID (`it.gid`, e.g. G2/G3)
  // before `it.sid`; only fall back to `G${i + 1}` when `it.gid` was not assigned (standalone test calls).
  const lookupSckAns = (it: Sck624Item, idx: number): GateParsedReply | undefined =>
    (it.gid ? A[it.gid] : undefined) || A[it.sid] || (!it.gid ? A[`G${idx + 1}`] : undefined);

  // Wave AE v3 (`WALL-15548` Item 5): reject ANY substantive SCK624 `CHANGE TO` in EITHER direction
  // lacking substantive four-layer proof BEFORE applying onto `workingText`.
  const adverseRejectBySid = new Map<string, string>();
  for (let i = 0; i < (sckItems || []).length; i++) {
    const it = sckItems[i];
    const ans = lookupSckAns(it, i);
    const to = ans && ans.ans === 'CHANGE' ? String(ans.to || '').trim() : '';
    if (to && isSubstantiveJudgeRewriteLine(to)) {
      const combined = [to, ans?.why].filter(Boolean).join(' | ');
      const fl = fourLayerCheck
        ? fourLayerCheck(combined, it.rule || 'E-SCK', it.lines?.[0])
        : (() => {
            const r4 = gateLayLyr4(combined, kjvMap);
            return { ok: r4.ok, reason: r4.why };
          })();
      if (!fl.ok) {
        adverseRejectBySid.set(
          it.sid,
          formatGateFourLayerReject(`SCK624 ${it.rule} CHANGE TO`, fl.reason),
        );
      }
    }
  }

  if (workingText) {
    for (let i = 0; i < (sckItems || []).length; i++) {
      const it = sckItems[i];
      if (adverseRejectBySid.has(it.sid)) continue;
      const ans = lookupSckAns(it, i);
      if (ans && ans.ans === 'CHANGE' && ans.to && ans.to.trim()) {
        workingText = applySckReplacement(workingText, it, ans.to.trim());
      }
    }
  }

  const remainingAfter = workingText ? scanSck624SelfCheck(workingText) : [];

  for (let i = 0; i < (sckItems || []).length; i++) {
    const it = sckItems[i];
    const ans = lookupSckAns(it, i);
    if (!ans) {
      results.push({ sid: it.sid, rule: it.rule, cured: false, action: 'NONE', why: 'no answer to SCK624 self-check item' });
      continue;
    }
    if (ans.ans === 'KEEP') {
      results.push({
        sid: it.sid,
        rule: it.rule,
        cured: false,
        action: 'KEEP',
        why: `KEEP is uncured on SCK624 ${it.rule} (ASK 624.5): a disagreeing line must CHANGE`,
      });
      continue;
    }
    const to = String(ans.to || '').trim();
    if (!to) {
      results.push({ sid: it.sid, rule: it.rule, cured: false, action: 'CHANGE', why: `empty CHANGE TO on SCK624 ${it.rule}` });
      continue;
    }
    if (adverseRejectBySid.has(it.sid)) {
      results.push({
        sid: it.sid,
        rule: it.rule,
        cured: false,
        action: 'CHANGE',
        why: adverseRejectBySid.get(it.sid)!,
      });
      continue;
    }

    // Reject hollow restatement of the exact conflicting line (unless no origText was passed
    // and a sibling CHANGE TO in the same reply modified the paired conflicting line)
    const matchedOrigLine = gateLineFor(it, to) || it.lines[0] || '';
    const origNorm0 = matchedOrigLine ? sckNorm(matchedOrigLine).toLowerCase() : '';
    const toNorm = sckNorm(to).toLowerCase();
    const selfGid = it.gid || `G${i + 1}`;
    const siblingChangedPaired =
      !workingText &&
      it.lines.length > 1 &&
      Object.entries(A).some(([k, v]) => {
        if (k === it.sid || k === selfGid || !v || v.ans !== 'CHANGE' || !v.to) return false;
        const pairedHdr = sckNorm(it.lines[1]).match(/^([A-Z ]+?)\s*:/i)?.[1]?.toUpperCase();
        return Boolean(pairedHdr && sckNorm(v.to).toUpperCase().startsWith(`${pairedHdr}:`));
      });
    if (origNorm0 && toNorm === origNorm0 && !siblingChangedPaired) {
      results.push({
        sid: it.sid,
        rule: it.rule,
        cured: false,
        action: 'CHANGE',
        why: `SCK624 ${it.rule} CHANGE TO restated the exact conflicting line without resolving the disagreement`,
      });
      continue;
    }

    if (workingText) {
      const stillOpen = remainingAfter.find(
        rem =>
          (it.key && rem.key && rem.key === it.key) ||
          (rem.rule === it.rule && (!it.side || rem.side === it.side)),
      );
      if (stillOpen) {
        results.push({
          sid: it.sid,
          rule: it.rule,
          cured: false,
          action: 'CHANGE',
          still_open_key: stillOpen.key,
          still_open_lines: stillOpen.lines,
          why: `SCK624 ${it.rule} disagreement still stands after CHANGE TO: ${stillOpen.why}`,
        });
        continue;
      }
    }

    results.push({
      sid: it.sid,
      rule: it.rule,
      cured: true,
      action: 'CHANGE',
      why: `SCK624 ${it.rule} cured and re-verified via CHANGE TO`,
    });
  }

  return {
    results,
    uncured: results.filter(r => !r.cured).length,
    ...(workingText ? { updatedText: workingText } : {}),
  };
}

// ============================================================================
// Exact Rev 49 Gate E-LAY (`LIB[3950-3952]` `gbEmit2024` & `eLayGateCure2024`)
// ============================================================================

export interface ELaySourceItem {
  sid?: string;
  key?: string;
  line: string;
  why?: string;
  missing_layers?: string[];
  lay?: { kind?: string; trial?: boolean; link?: string; nocol?: boolean };
}

/**
 * Exact Rev 49 `LIB[3950]` `gbEmit2024`:
 * emits Gate `kind: 'LAYERS'`, `src: 'E-LAY'` items requiring all 4 layers (`[L1]+[L2]+[L3]+[L4]`).
 */
export function gbEmit2024(items: ELaySourceItem[], startGid = 1): GateItemSpec[] {
  const out: GateItemSpec[] = [];
  let seq = startGid - 1;
  for (const it of items || []) {
    if (!it || !it.line) continue;
    seq++;
    const miss = it.missing_layers && it.missing_layers.length ? ` (missing ${it.missing_layers.join(', ')})` : '';
    out.push({
      gid: `G${seq}`,
      kind: 'LAYERS',
      src: 'E-LAY',
      key: it.key || `E-LAY|${it.sid || seq}`,
      lines: [it.line],
      live: true,
      ...(it.lay ? { lay: it.lay } : {}),
      why:
        it.why ||
        `Four-layer proof incomplete${miss}: CHANGE TO the line carrying all four layers ([L1] KJV quote, [L2] Hebrew/Greek word + meaning, [L3] supporting scripture, and [L4] footed inference) or RETRACTED (where permitted). A KEEP does not cure E-LAY.`,
    });
  }
  return out;
}

const GATE_LAY_REF_SRC = '((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d{1,3}:\\d{1,3})';
const GATE_LAY_ADV_RK_RE = /\b(?:DEFENDER\s+WINS|CHALLENGER\s+WINS|BROKEN|PARTIAL)\b/i;
const GATE_LAY_FORBIDDEN_RETRACT = new Set(['RESULT', 'KEYSTONE', 'ADVERSE-AC', 'ADVERSE-PREM']);

function gateLayNorm(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/\\+"/g, '"')
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/\[(?:l[1-4]|[cd]r[1-4])\]/g, ' ')
    .replace(/[\[\]]/g, '')
    .replace(/'/g, '')
    .replace(/[^a-z0-9\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function gateLayTags(line: string, n: 1 | 2 | 3): string[] {
  const o: string[] = [];
  const directRe = new RegExp(`[\\[(]L${n}[\\])]\\s*${GATE_LAY_REF_SRC}`, 'g');
  let m: RegExpExecArray | null;
  while ((m = directRe.exec(line))) o.push(m[1].replace(/\s+/g, ' '));
  const segs = String(line || '')
    .split(new RegExp(`[\\[(]L${n}[\\])]`, 'i'))
    .slice(1);
  for (const s of segs) {
    const h = s.split(
      /\[(?:L[1-4])\]|\(\s*L[1-4]\s*\)|--\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY IT FAILS|POINT|CARRIED BY|(?:DEFENDER|CHALLENGER)\s+WORDS)\b|\n/i,
    )[0];
    const rr = new RegExp(GATE_LAY_REF_SRC, 'g');
    let r: RegExpExecArray | null;
    while ((r = rr.exec(h))) o.push(r[1].replace(/\s+/g, ' '));
  }
  if (n === 1) {
    const beforeRe = new RegExp(
      `${GATE_LAY_REF_SRC}(?:\\s*[,:;)]?\\s*(?:"[^"\\n]{4,500}"|\\u201c[^\\u201d\\n]{4,500}\\u201d))?\\s*[\\[(]L1[\\])]`,
      'g',
    );
    let mb: RegExpExecArray | null;
    while ((mb = beforeRe.exec(line))) {
      const pre = line.slice(Math.max(0, mb.index - 8), mb.index);
      if (!/[\[(]L[2-4][\])]\s*$/i.test(pre)) o.push(mb[1].replace(/\s+/g, ' '));
    }
  }
  return [...new Set(o)];
}

function gateLayLookupKjv(
  kjvMap: Map<string, string> | Record<string, string> | null | undefined,
  ref: string,
): string | null {
  if (!kjvMap) return null;
  const norm = ref.replace(/\s+/g, ' ').trim();
  const cands = [norm, norm.toLowerCase(), norm.replace(/^Psalm /i, 'Psalms '), norm.replace(/^Psalm /i, 'Psalms ').toLowerCase()];
  if (kjvMap instanceof Map) {
    for (const c of cands) {
      const hit = kjvMap.get(c);
      if (hit) return hit;
    }
    return null;
  }
  for (const c of cands) {
    const hit = kjvMap[c];
    if (hit) return hit;
  }
  return null;
}

function gateLayQuoteMatchesKjv(quote: string, verseText: string): boolean {
  const vn = ` ${gateLayNorm(verseText)} `;
  const parts = String(quote || '')
    .split(/\.\.\.|\u2026/)
    .map(p => gateLayNorm(p))
    .filter(p => p.split(' ').filter(Boolean).length >= 2);
  if (!parts.length) return false;
  return parts.every(p => vn.includes(` ${p} `));
}

function gateLayCheckL1(
  line: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
  requireL1Tag = true,
): { ok: boolean; why: string } {
  const l1Refs = gateLayTags(line, 1);
  const allRefs = [...new Set([...String(line || '').matchAll(new RegExp(GATE_LAY_REF_SRC, 'g'))].map(m => m[1].replace(/\s+/g, ' ')))];
  const hasTag = /[\[(]L1[\])]/i.test(line);
  const refs = l1Refs.length ? l1Refs : !requireL1Tag || hasTag ? allRefs : [];
  const qs = [...String(line || '').replace(/\\+"/g, '"').matchAll(/"([^"\n]{4,400})"|\u201c([^\u201d\n]{4,400})\u201d/g)].map(
    m => m[1] || m[2] || '',
  );
  if ((requireL1Tag && !hasTag) || !refs.length || !qs.length) {
    return { ok: false, why: 'no counted [L1] with verse reference and KJV quotation' };
  }
  const hasMap =
    kjvMap instanceof Map ? kjvMap.size > 0 : Boolean(kjvMap && Object.keys(kjvMap).length > 0);
  if (!hasMap) return { ok: true, why: 'COUNTED' };
  let checkedAny = false;
  for (const rf of refs) {
    const vt = gateLayLookupKjv(kjvMap, rf);
    if (!vt) continue;
    checkedAny = true;
    if (qs.some(q => gateLayQuoteMatchesKjv(q, vt))) return { ok: true, why: 'COUNTED' };
  }
  if (!checkedAny) return { ok: true, why: 'UNVERIFIABLE' };
  return { ok: false, why: 'no counted [L1] (words do not stand in KJV verse)' };
}

function gateLayCheckL2(line: string): { ok: boolean; why?: string } {
  if (!/[\[(]L2[\])]/i.test(line)) return { ok: false, why: 'no [L2]' };
  const segs = String(line || '')
    .split(/(?=[\[(]L2[\])])/i)
    .slice(1);
  const hasWord = segs.some(seg => {
    const head = seg.split(/[\[(]L[134][\])]|--\s*(?:DECIDES|POINT)\b|\n/i)[0];
    return (
      /\b[GH]\d{1,5}\b/i.test(head) ||
      /\b(?:Hebrew|Greek|Aramaic)\b/i.test(head) ||
      /[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]/.test(head) ||
      /[a-z]{3,24}\s*\([^)\n]{2,80}\)/i.test(head)
    );
  });
  return hasWord ? { ok: true } : { ok: false, why: 'its [L2] names no Hebrew or Greek word' };
}

function gateLayCheckL3(line: string): { ok: boolean; why?: string } {
  const l1Refs = gateLayTags(line, 1).map(r => r.toLowerCase());
  const l3Refs = gateLayTags(line, 3).filter(r => !l1Refs.includes(r.toLowerCase()));
  if (!l3Refs.length) return { ok: false, why: 'no [L3] cross-reference distinct from [L1]' };
  const segs = String(line || '')
    .split(/(?=[\[(]L3[\])])/i)
    .slice(1);
  const heads = segs.map(
    s =>
      s.split(
        /\[(?:L[124])\]|\(\s*L[124]\s*\)|--\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY\s+IT\s+FAILS|POINT|CARRIED\s+BY|(?:DEFENDER|CHALLENGER)\s+WORDS)\b|\|\||\n/i,
      )[0],
  );
  const hasQ = heads.some(h => /["\u201c][^"\u201d\n]{4,}["\u201d]/.test(h));
  if (!hasQ) return { ok: false, why: 'its [L3] carries no KJV quotation' };
  const l3Cap = checkL3VerseCap(heads, l1Refs);
  if (!l3Cap.ok) return { ok: false, why: l3Cap.reason };
  return { ok: true };
}

function gateLayCheckL4(
  line: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): { ok: boolean; why?: string } {
  const s = String(line || '');
  const parsed = parseFourLayerWhy(s);
  const dec = s.match(/--\s*DECIDES\s*\[L4\]\s*:\s*([\s\S]*?)(?:\s*--\s*(?:FROM|MEETS|WHY\s+IT\s+FAILS)\s*:|\s*\||$)/i);
  let l4Text = dec ? dec[1].replace(/^[:\-\s"'\u201c]+|["'\u201d\s]+$/g, '').trim() : '';
  if (!l4Text && parsed.l4) {
    l4Text = parsed.l4.replace(/^[:\-\s"'\u201c]+|["'\u201d\s]+$/g, '').trim();
  }
  if (!l4Text) {
    const re = /[\[(]L4[\])]\s*([\s\S]*?)(?:\s*--\s*(?:FROM|MEETS|WHY\s+IT\s+FAILS)\s*:|\s*\||$)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s)) !== null) {
      if (isInlineProseL4Mention(s.slice(0, m.index), s.slice(m.index + 4))) continue;
      const cand = m[1].replace(/^[:\-\s"'\u201c]+|["'\u201d\s]+$/g, '').trim();
      if (cand) {
        l4Text = cand;
        break;
      }
    }
  }
  if (!l4Text) return { ok: false, why: 'no [L4] step' };
  const sub = checkSubstantiveL4Inference(l4Text, 2, parsed, JUDGE_L4_MAX_CHARS);
  if (!sub.ok) return { ok: false, why: sub.reason };
  const k1Chk = verifyL4RefBoundQuotesAgainstKjv(l4Text, kjvMap, parsed.l2);
  if (!k1Chk.ok) return { ok: false, why: k1Chk.reason };
  return { ok: true };
}

function gateLayRun6(line: string, rounds?: DebateRoundsMap | null): boolean {
  if (!rounds) return true;
  const rText = Object.values(rounds)
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(v => gateLayNorm(v.replace(/[*_`]+/g, '').replace(/"[^"\n]{8,}?"|\u201c[^\u201d\n]{8,}?\u201d/g, ' | ')))
    .join(' | ');
  if (!rText.trim()) return true;
  const hay = ` ${rText} `;
  const qs = [...String(line || '').replace(/\\+"/g, '"').matchAll(/"([^"\n]{8,}?)"|\u201c([^\u201d\n]{8,}?)\u201d/g)].map(
    m => m[1] || m[2] || '',
  );
  for (const q of qs) {
    const w = gateLayNorm(q).split(' ').filter(Boolean);
    for (let i = 0; i + 6 <= w.length; i++) {
      if (hay.includes(` ${w.slice(i, i + 6).join(' ')} `)) return true;
    }
  }
  return false;
}

function gateLayLyr4(
  line: string,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): { ok: boolean; why: string } {
  const faults: string[] = [];
  const c1 = gateLayCheckL1(line, kjvMap, true);
  if (!c1.ok) faults.push(c1.why);
  const c2 = gateLayCheckL2(line);
  if (!c2.ok && c2.why) faults.push(c2.why);
  const c3 = gateLayCheckL3(line);
  if (!c3.ok && c3.why) faults.push(c3.why);
  const c4 = gateLayCheckL4(line, kjvMap);
  if (!c4.ok) faults.push(c4.why || 'no [L4] step');
  return { ok: faults.length === 0, why: faults.join('; ') };
}

function inferELayKind(item: { key?: string; lines?: string[]; lay?: { kind?: string } }): string {
  const explicit = String(item?.lay?.kind || '').trim().toUpperCase();
  if (explicit) return explicit;
  const line0 = sckNorm(item?.lines?.[0] || '');
  if (/^RESULT\s*:/i.test(line0)) return 'RESULT';
  if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:/i.test(line0)) return 'KEYSTONE';
  if (/^ANSWER\s+CHECK\s*:/i.test(line0)) return 'ADVERSE-AC';
  if (/^(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:/i.test(line0)) return 'ADVERSE-PREM';
  if (/^D\d+\s+vs\.?\s+C\d+[^:\n]*:\s*STANDS\b/i.test(line0)) return 'STANDS-L1';
  return 'ADVERSE-COL';
}

/**
 * Exact Rev 49 `LIB[3952]` `eLayGateCure2024` delegating to full `LIB[3497]` `LAY.cure` rules:
 * - Rejects `KEEP` and empty `CHANGE TO`.
 * - Forbids `RETRACTED` on `RESULT`, `KEYSTONE`, `ADVERSE-AC`, and `ADVERSE-PREM`.
 * - Verifies actual `[L1]` verse ref + KJV quote (`kjvMap`), `[L2]` Hebrew/Greek word,
 *   `[L3]` distinct cross-reference + KJV quote, and `[L4]` substantive step (rejecting hollow tags).
 * - Enforces downgrade paths (`ADVERSE-COL -> UNDERDETERMINED/STANDS`, `ADVERSE-AC -> MEETS`,
 *   `ADVERSE-PREM` spared, `KEYSTONE`/`RESULT` collision label + adverse vs non-adverse checks).
 */
export function eLayGateCure2024(
  item: { gid?: string; key?: string; lines?: string[]; lay?: { kind?: string; trial?: boolean; link?: string; nocol?: boolean } },
  ans: GateParsedReply | null | undefined,
  opts?: { rounds?: DebateRoundsMap | null; kjvMap?: Map<string, string> | Record<string, string> | null },
): { cured: boolean; why: string } {
  if (!ans) return { cured: false, why: 'no answer to E-LAY gate item' };
  if (ans.ans === 'KEEP') {
    return { cured: false, why: 'KEEP does not cure an E-LAY (LAYERS) gate item: CHANGE TO with [L1], [L2], [L3], and [L4]' };
  }
  const to = sckNorm(ans.to || '');
  if (!to) return { cured: false, why: 'empty CHANGE TO on E-LAY gate item' };
  const whyPart = sckNorm(ans.why || '');
  const combined = whyPart ? `${to} | ${whyPart}` : to;
  const kind = inferELayKind(item);

  if (/^RETRACTED\b/i.test(to)) {
    if (GATE_LAY_FORBIDDEN_RETRACT.has(kind)) {
      return {
        cured: false,
        why: `RETRACTED does not cure an E-LAY gate item on ${kind} (LIB[3497]): write CHANGE TO the full corrected line with required layers`,
      };
    }
    return { cured: true, why: 'E-LAY cured via RETRACTED' };
  }

  if (kind === 'STANDS-L1') {
    const c1 = gateLayCheckL1(combined, opts?.kjvMap, true);
    return {
      cured: c1.ok,
      why: c1.ok ? 'E-LAY STANDS-L1 cured with counted [L1]' : `E-LAY STANDS-L1 still uncured: ${c1.why}`,
    };
  }

  if (kind === 'ADVERSE-COL') {
    if (/\bUNDERDETERMINED\b/i.test(to) && !/\bLINK\s+BROKEN\b/i.test(to)) {
      const u = undOk(to, whyPart);
      const l1Check = gateLayCheckL1(combined, opts?.kjvMap, true);
      const ok = u.ok && l1Check.ok;
      return {
        cured: ok,
        why: ok
          ? `E-LAY ADVERSE-COL downgraded to UNDERDETERMINED; ${u.why}`
          : `E-LAY ADVERSE-COL UNDERDETERMINED downgrade uncured: ${!u.ok ? u.why : l1Check.why}`,
      };
    }
    if (/\bSTANDS\b/i.test(to) && !/\bLINK\s+BROKEN\b/i.test(to)) {
      const c1 = gateLayCheckL1(to, opts?.kjvMap, true);
      const fit = gateLayRun6(combined, opts?.rounds);
      const ok = c1.ok && fit;
      return {
        cured: ok,
        why: ok
          ? 'E-LAY ADVERSE-COL downgraded to STANDS with counted [L1] and answer quote'
          : `E-LAY ADVERSE-COL STANDS downgrade lacks ${c1.ok ? '>=6-word answer fit quote' : c1.why}`,
      };
    }
    const r4 = gateLayLyr4(combined, opts?.kjvMap);
    return {
      cured: r4.ok,
      why: r4.ok ? 'E-LAY cured with all four layers ([L1]+[L2]+[L3]+[L4])' : `E-LAY still missing: ${r4.why}`,
    };
  }

  if (kind === 'ADVERSE-AC') {
    if (/--\s*MEETS\b/i.test(to)) {
      const c1 = gateLayCheckL1(combined, opts?.kjvMap, false);
      const fit = gateLayRun6(combined, opts?.rounds);
      const ok = c1.ok && fit;
      return {
        cured: ok,
        why: ok
          ? 'E-LAY ADVERSE-AC downgraded to MEETS with counted KJV quote and answer quote'
          : `E-LAY ADVERSE-AC MEETS downgrade lacks ${c1.ok ? '>=6-word answer quote' : c1.why}`,
      };
    }
    if (!/--\s*(?:MISSES|FAILS)\b/i.test(to)) {
      return { cured: false, why: 'E-LAY ADVERSE-AC CHANGE TO is not graded MISSES, FAILS, or MEETS' };
    }
    const r4 = gateLayLyr4(combined, opts?.kjvMap);
    return {
      cured: r4.ok,
      why: r4.ok ? 'E-LAY ADVERSE-AC cured with all four layers ([L1]+[L2]+[L3]+[L4])' : `E-LAY ADVERSE-AC still missing: ${r4.why}`,
    };
  }

  if (kind === 'ADVERSE-PREM') {
    if (!/\bUNEXHIBITED\b/i.test(to)) {
      return { cured: true, why: 'E-LAY ADVERSE-PREM cured: spared unlayered UNEXHIBITED premise(s)' };
    }
    const r4 = gateLayLyr4(combined, opts?.kjvMap);
    return {
      cured: r4.ok,
      why: r4.ok ? 'E-LAY ADVERSE-PREM cured with all four layers ([L1]+[L2]+[L3]+[L4])' : `E-LAY ADVERSE-PREM still missing: ${r4.why}`,
    };
  }

  // KEYSTONE or RESULT
  const keyLink = String(item?.lay?.link || (to.match(/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:\s*(D\d+|C\d+|CK)\b/i) || [])[1] || '').toUpperCase();
  const labelRe =
    kind === 'KEYSTONE' && item?.lay?.nocol
      ? /(?:)/
      : kind === 'KEYSTONE' && /^D\d+$/.test(keyLink)
        ? new RegExp(`\\b${keyLink}\\s+vs\\.?\\s+C\\d+\\b`, 'i')
        : kind === 'KEYSTONE' && /^C\d+$/.test(keyLink)
          ? new RegExp(`\\bD\\d+\\s+vs\\.?\\s+${keyLink}\\b`, 'i')
          : /\bD\d+\s+vs\.?\s+C\d+\b/i;
  const hasLabel = labelRe.test(combined);
  const headLead = to.split(/\s+(?:--|\u2014|\u2013)\s+/)[0];
  const isAdv =
    kind === 'RESULT'
      ? GATE_LAY_ADV_RK_RE.test((to.match(/^RESULT\s*:\s*(?:\([^)]*\)\s*)?(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\b/i) || [, headLead])[1] || headLead)
      : /\b(?:BROKEN|WITHDRAWN|CONCEDED|(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|PARTIAL)\b/i.test(
          (to.match(/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED|(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|PARTIAL)\b/i) || [, headLead])[1] || headLead,
        );

  if (isAdv) {
    const r4 = gateLayLyr4(combined, opts?.kjvMap);
    const ok = hasLabel && r4.ok;
    return {
      cured: ok,
      why: ok
        ? `E-LAY ${kind} cured with collision label and [L1]+[L2]+[L3]+[L4]`
        : !hasLabel
          ? `E-LAY ${kind} still names no collision label (D<n> vs C<m>)`
          : `E-LAY ${kind} still missing: ${r4.why}`,
    };
  }
  const c1 = gateLayCheckL1(combined, opts?.kjvMap, true);
  if (hasLabel && c1.ok) {
    return {
      cured: true,
      why: `E-LAY ${kind} cured with collision label and counted [L1]`,
    };
  }
  // Wave AV (`BUG-R42-2` / `Ruling 73`): on non-adverse `KEYSTONE: D<n> -- STANDS` or
  // `RESULT: UNDERDETERMINED|HELD`, once full `[L1]+[L2]+[L3]+[L4]` pass, missing collision label
  // (`D<n> vs C<m>`) is RECORD-ONLY (non-evicting) so a footed STANDS judge is never evicted solely
  // for `!hasLabel`. Adverse `BROKEN` / `WITHDRAWN` lines remain strict above.
  if (!hasLabel) {
    const r4NonAdv = gateLayLyr4(combined, opts?.kjvMap);
    if (r4NonAdv.ok) {
      return {
        cured: true,
        why: `E-LAY ${kind} cured with [L1]+[L2]+[L3]+[L4] (missing collision label recorded-only, non-evicting per Ruling 73)`,
      };
    }
    if (!c1.ok) {
      return {
        cured: false,
        why: `E-LAY ${kind} still carries no counted [L1]: ${c1.why}`,
      };
    }
    return {
      cured: false,
      why: `E-LAY ${kind} still names no collision label (D<n> vs C<m>) and is missing: ${r4NonAdv.why}`,
    };
  }
  return {
    cured: false,
    why: `E-LAY ${kind} still carries no counted [L1]: ${c1.why}`,
  };
}
