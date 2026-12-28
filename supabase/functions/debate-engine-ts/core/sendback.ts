import { checkKTally, cureUnwrap, isPureTallyLine } from './cure.ts';
import { __RL, STAND } from './rl.ts';
import { undecidedPressesFinalEnabled } from './undecided_presses.ts';

export interface ParsedReplyEntry {
  ans: 'KEEP' | 'CHANGE' | 'DIFFERENT_POINT';
  to: string;
  why: string;
  line: string;
  fz?: string;
  form?: 'PIPE' | 'DASH' | 'RESPONSE' | 'COLON';
}

export interface SendBackItemSpec {
  sid: string;
  line?: string;
  rule?: string;
  ans?: 'KEEP' | 'CHANGE';
  to?: string;
  why?: string;
  forced_add?: boolean;
  /** Wave B (`WALL-14653` W1 `(a)-(c)`): SOFT items are sent back once, recorded, and silence never evicts. */
  soft?: boolean;
  eviction_tier?: 'HARD' | 'SOFT';
  /** Wave AC v3 (`WALL-15510/15514`): fail-closed four-layer grounding flag (MUST be true to send to judge). */
  four_layer_ok?: boolean;
}

export interface SbApplyIssue {
  sid: string;
  kind: 'NOT APPLIED' | 'RESULT DIFFERS';
  why: string;
  to?: string;
  lines: string[];
}

export interface ResultTrailerSyncSpec {
  /** Derived tag, e.g. 'BROKEN-1', 'PARTIAL-1', 'HELD-2'. */
  tag: string;
  /** Derived DEFENSE STANDING word, e.g. 'SELF-SUPPORTED' | 'PROP-DEPENDENT' | 'COLLAPSED'. */
  defense_standing: string;
  /** Derived CHALLENGE STANDING word, e.g. 'SELF-SUPPORTED' | 'PROP-DEPENDENT' | 'COLLAPSED'. */
  challenge_standing: string;
  /** True when the send-back items list already includes a RESULT DIFFERS item (blocks auto-sync). */
  has_result_differs_item?: boolean;
  /** Optional trigger text; if it contains 'ENGINE RECORD: RESULT line could not be read', blocks auto-sync. */
  trigger_text?: string;
}

export interface SbApplyResult {
  T0: string;
  T1: string;
  applied: string[];
  issues: SbApplyIssue[];
  result_line_changed: boolean;
  result_trailer_synced?: boolean;
}

export const RULING_428_KEEP_WHY =
  "KEEP: the judge's written RESULT stays in its text and this item is cured; the panel counts the result derived from the corrected lines (ruling 428, WALL-13194)";

const PIPE_SB_RE =
  /^(?:(?:[-\u2022>*]\s+|\d+[.)]\s+))?(?:(?:SEND-?BACK)\s*:?\s*)?(?:ITEM\s*)?#?\s*(S(?:\s*\d+|_[A-Z0-9_]+))(?:\s*\([^)\n]{1,40}\))?\s*:?\s*\|{1,2}\s*((?:KEEP|KEPT)\b[\s\S]*?|(?:CHANGE|CHANGED)(?:\s+TO\b|\s*:)\s*:?\s*([\s\S]*?))\s*(?:\|\|\s*([\s\S]*))?$/i;

const COLON_SBC_RE =
  /^(?:(?:[-\u2022>*]\s+|\d+[.)]\s+))?(?:SEND-?BACK\s*:?\s*)?(?:ITEM\s*)?#?\s*(S(?:\s*\d+|_[A-Z0-9_]+))(?:\s*\([^)\n]{1,40}\))?\s*:\s*(KEEP|KEPT|CHANGED(?:\s+TO)?|CHANGE(?:\s+TO)?)\b(?:\s+AS\s+TO\s+THE\s+COUNT\b)?\s*(?:--|\u2014|\u2013|:)?\s*(.*)$/i;

const STRUCTURAL_FIELD_RE =
  /\s(?:--|\u2014|\u2013)\s*(?=GROUND\s*:|MEANS\s*(?:\[[^\]\n]*\])?\s*:|ANSWER\s*(?:\[[^\]\n]*\])?\s*:|FAILS\s*:|\[L[1-4]\]|\[\s*(?:CR|DR)[1-4]|(?:MEETS|MISSES|FAILS|BROKEN|STANDS|UNDERDETERMINED|WITHDRAWN|FORCED|SPARED|VOID|COUNTED|UNEXHIBITED|CONCEDED|NOT HELD|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN)\b)/g;

/**
 * Splits a single-pipe (`|`) reason tail off a reply body ONLY when no `||` delimiter is present
 * and the `|` does not belong to inline layer separators (`| [L2]`, `| [L3]`, `| [L4]`) or
 * out-of-round concession rows (`DEFENDER | CR4 | "..."`).
 */
export function splitSafeSinglePipeTail(body: string): { main: string; tail: string } {
  const s = String(body || '');
  const matches = [...s.matchAll(/\s+\|\s+/g)];
  for (let i = matches.length - 1; i >= 0; i--) {
    const m = matches[i];
    if (m.index === undefined) continue;
    const left = s.slice(0, m.index).trim();
    const right = s.slice(m.index + m[0].length).trim();
    if (!right) continue;
    if (/^(?:DECIDES\s+)?\[L[1-4]\]/i.test(right)) continue;
    if (
      /^(?:NOT\s+HELD|HELD|TOUCHES\s+NO\s+LINK|CONCEDED|STANDS|BROKEN|UNDERDETERMINED|MEETS|MISSES|VOID|WITHDRAWN|SPARED|COUNTED|DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|DEFENDER\s+WINS|CHALLENGER\s+WINS)(?:\s*\.?\s*$|\s*(?:--|\u2014|\u2013|\||[.,;(]))/i.test(
        right,
      )
    ) {
      continue;
    }
    if (/^\[?(?:CR|DR)[1-4]\]?(?:\s*\||\s|$)/i.test(right)) continue;
    if (/^["'\u201c]/.test(right) && /\[?(?:CR|DR)[1-4]\]?$/i.test(left)) continue;
    if (/\b(?:DEFENDER|CHALLENGER)$/i.test(left)) continue;
    return { main: left, tail: right };
  }
  return { main: s.trim(), tail: '' };
}

/**
 * Shared structured reply-line parser for BOTH Send-Back (`S<n>`) and Gate (`G<n>`) lines.
 * Supports `||`, single `|`, `--`, `:`, mixed `--`/`||`, `KEEP -- <restated> || <why>`,
 * optional parenthetical tags (`S8 (E-ANS)`), numbered prefixes (`7. SENDBACK: S7`),
 * bare `S7: KEEP || ...`, `CHANGE:` (no `TO`), `CHANGE TO` (no `:`), `KEPT`, `CHANGED TO:`.
 */
export function parseStructuredReplyLine(
  cleanLine: string,
  kind: 'SENDBACK' | 'GATE',
  trimTail: (v: string) => string = v => v.trim(),
): {
  id: string;
  ans: 'KEEP' | 'CHANGE' | 'DIFFERENT_POINT';
  to: string;
  why: string;
  form: 'PIPE' | 'DASH' | 'COLON';
  needsContinuation: boolean;
} | null {
  const s = String(cleanLine || '').trim();
  if (!s) return null;
  const kwPat = kind === 'SENDBACK' ? 'SEND-?BACK' : 'GATE';
  const idPat = kind === 'SENDBACK' ? '(S(?:\\s*\\d+|_[A-Z0-9_]+))' : '(G\\s*\\d+)';
  const actPat =
    kind === 'GATE'
      ? '(KEEP|KEPT|CHANGED(?:\\s+TO)?|CHANGE(?:\\s+TO)?|DIFFERENT\\s+POINT)'
      : '(KEEP|KEPT|CHANGED(?:\\s+TO)?|CHANGE(?:\\s+TO)?)';
  const lookActPat =
    kind === 'GATE'
      ? '(?:KEEP|KEPT|CHANGE(?:D)?(?:\\s+TO\\b|\\s*:)|DIFFERENT\\s+POINT\\b)'
      : '(?:KEEP|KEPT|CHANGE(?:D)?(?:\\s+TO\\b|\\s*:))';
  const hdrRe = new RegExp(
    `^(?:(?:[-\\u2022>*]\\s+|\\d+[.)]\\s+))?(?:(?:${kwPat})\\s*:?\\s*)?(?:ITEM\\s*)?#?\\s*${idPat}(?:\\s*\\([^)\\n]{1,40}\\))?\\s*(:)?\\s*(\\|{1,2}|--|\\u2014|\\u2013|-(?=\\s)|(?=\\s*${lookActPat}))\\s*${actPat}\\b([\\s\\S]*)$`,
    'i',
  );
  const hm = s.match(hdrRe);
  if (!hm) return null;
  const id = hm[1].replace(/\s+/g, '').toUpperCase();
  const hasColonAfterId = Boolean(hm[2]);
  const delim = hm[3] || '';
  const actionRaw = hm[4].toUpperCase().replace(/\s+/g, ' ');
  const restRaw = hm[5] || '';
  const isKeep = actionRaw === 'KEEP' || actionRaw === 'KEPT';
  const isDiffPoint = kind === 'GATE' && actionRaw === 'DIFFERENT POINT';
  const hasExplicitPipeDelim = delim === '||' || delim === '|';
  const hasDashDelim = /^(?:--|\u2014|\u2013|-)$/.test(delim);
  if (!hasExplicitPipeDelim && !hasDashDelim && !hasColonAfterId) return null;
  if (isDiffPoint) {
    const dpForm: 'PIPE' | 'DASH' | 'COLON' = hasExplicitPipeDelim
      ? 'PIPE'
      : hasDashDelim
        ? 'DASH'
        : 'COLON';
    const bodyDp = restRaw.replace(/^\s*(?::\s*\|{1,2}|\|{1,2}\s*:?|:)\s*/, '');
    const dpIdx = bodyDp.indexOf('||');
    if (dpIdx !== -1) {
      return {
        id,
        ans: 'DIFFERENT_POINT',
        to: trimTail(bodyDp.slice(0, dpIdx)),
        why: trimTail(bodyDp.slice(dpIdx + 2)),
        form: dpForm,
        needsContinuation: false,
      };
    }
    const spDp = splitSafeSinglePipeTail(bodyDp);
    const dpTo = trimTail(spDp.main);
    const dpWhy = trimTail(spDp.tail);
    return {
      id,
      ans: 'DIFFERENT_POINT',
      to: dpTo,
      why: dpWhy,
      form: dpForm,
      needsContinuation: !dpTo && !dpWhy,
    };
  }
  // Preserve Pass 2 (`COLON_SBC_RE`) lookup when a colon-headed `CHANGE` has no `TO`, no `:`,
  // and no pipe delimiter (e.g. `SENDBACK S1: CHANGE -- reason` with replacement on another line).
  if (
    !isKeep &&
    !hasExplicitPipeDelim &&
    !hasDashDelim &&
    hasColonAfterId &&
    !/\bTO$/.test(actionRaw) &&
    !/^\s*:/.test(restRaw) &&
    !/\|\|/.test(restRaw)
  ) {
    return null;
  }

  const form: 'PIPE' | 'DASH' | 'COLON' = hasExplicitPipeDelim
    ? 'PIPE'
    : hasDashDelim
      ? 'DASH'
      : 'COLON';

  if (isKeep) {
    let tail = restRaw.trim();
    // Handle `KEEP || reason` or `KEEP | reason` directly
    if (/^\|{1,2}/.test(tail)) {
      const why = trimTail(tail.replace(/^\|{1,2}\s*/, ''));
      return { id, ans: 'KEEP', to: '', why, form, needsContinuation: false };
    }
    // Handle `KEEP -- <restated line> || <reason>` or `KEEP: <restated> || <reason>`
    const dpIdx = tail.indexOf('||');
    if (dpIdx !== -1) {
      const left = tail
        .slice(0, dpIdx)
        .replace(/^\s*(?::|--|\u2014|\u2013)\s*/, '')
        .trim();
      const right = tail.slice(dpIdx + 2).trim();
      const combined = [left, right].filter(Boolean).join(' || ');
      return { id, ans: 'KEEP', to: '', why: trimTail(combined), form, needsContinuation: false };
    }
    tail = tail.replace(/^\s*(?::|--|\u2014|\u2013)\s*/, '').trim();
    if (delim === '|' || form === 'COLON') {
      const sp = splitSafeSinglePipeTail(tail);
      const combined = [sp.main, sp.tail].filter(Boolean).join(' || ');
      return { id, ans: 'KEEP', to: '', why: trimTail(combined), form, needsContinuation: false };
    }
    return { id, ans: 'KEEP', to: '', why: trimTail(tail), form, needsContinuation: false };
  }

  // CHANGE / CHANGED / CHANGE TO / CHANGED TO
  // Require `TO` or `:` (or pipe delimiter) when coming from a dash/pipe line.
  const hasToOrColon = /\bTO$/.test(actionRaw) || /^\s*(?::|\|{1,2})/.test(restRaw);
  if (!hasToOrColon && !hasDashDelim) return null;
  let body = restRaw.replace(/^\s*(?::\s*\|{1,2}|\|{1,2}\s*:?|:)\s*/, '');
  let to = '';
  let why = '';

  const dpIdx = body.indexOf('||');
  if (dpIdx !== -1) {
    to = trimTail(body.slice(0, dpIdx));
    why = trimTail(body.slice(dpIdx + 2));
  } else if (hasDashDelim) {
    const rtM = body.match(
      /^\s*(RETRACTED\s*:[^|\n]*?\bD\d+\s+vs\.?\s+C\d+(?:\s+(?:replacement\s+)?forced(?:\s+line)?)?\.?)\s*(?:--|\u2014|\u2013)\s+([\s\S]+)$/i,
    );
    if (rtM) {
      to = trimTail(rtM[1]);
      why = trimTail(rtM[2]);
    } else {
      const fields = [...body.matchAll(STRUCTURAL_FIELD_RE)];
      const lastField = fields.length ? fields[fields.length - 1] : null;
      const lf = lastField && lastField.index !== undefined ? lastField.index : -1;
      let at = -1;
      let len = 0;
      for (const x of body.matchAll(/\s+(?:--|\u2014|\u2013)\s+/g)) {
        if (x.index === undefined || x.index <= lf) continue;
        at = x.index;
        len = x[0].length;
        break;
      }
      if (at >= 0) {
        to = trimTail(body.slice(0, at));
        why = trimTail(body.slice(at + len));
      } else {
        to = trimTail(body);
      }
    }
  } else {
    const sp = splitSafeSinglePipeTail(body);
    to = trimTail(sp.main);
    why = trimTail(sp.tail);
  }

  return {
    id,
    ans: 'CHANGE',
    to,
    why,
    form,
    needsContinuation: !to,
  };
}

export function isReplyItemHeaderLine(cleanLine: string, kind: 'SENDBACK' | 'GATE'): boolean {
  const s = String(cleanLine || '').trim();
  if (!s) return false;
  const kwPat = kind === 'SENDBACK' ? 'SEND-?BACK' : 'GATE';
  const idPat = kind === 'SENDBACK' ? 'S(?:\\s*\\d+|_[A-Z0-9_]+)' : 'G\\s*\\d+';
  return new RegExp(
    `^(?:(?:[-\\u2022>*]\\s+|\\d+[.)]\\s+))?(?:(?:${kwPat})\\s*:?\\s*)?(?:ITEM\\s*)?#?\\s*${idPat}(?:\\s*\\([^)\\n]{1,40}\\))?\\s*(?::|\\||--|\\u2014|\\u2013|\\s+RESPONSE\\s*:)`,
    'i',
  ).test(s);
}

/**
 * Port of live gdsDash2024 (pkgGDC, LIB[1754..1756]): converts a dash-delimited
 * SENDBACK/GATE reply line into canonical `||` form without splitting inside the
 * corrected line's structural `--` fields (round tags, MEANS, ANSWER, GROUND, FAILS,
 * layers, or grade words). Preserves mixed `--`/`||` lines where `||` appears AFTER
 * `KEEP`/`CHANGE`.
 */
export function normalizeDashReplyLine(line: unknown): string | null {
  const s = String(line == null ? '' : line);
  const m = s.match(
    /^(\s*(?:(?:[-\u2022>*]\s+|\d+[.)]\s+))?(?:(?:SEND-?BACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*(?:[SG]\s*\d+|S_[A-Z0-9_]+)(?:\s*\([^)\n]{1,40}\))?\s*:?)\s*(?:--|\u2014|\u2013|-(?=\s))\s*(KEEP\s*:?|KEPT\s*:?|CHANGE(?:D)?(?:\s+TO)?\s*:?)([\s\S]*)$/i,
  );
  if (!m) return null;
  if (/\|\|/.test(m[1])) return null;
  const hd = m[1].replace(/\s+$/, '');
  const rest = m[3];
  if (/^(?:KEEP|KEPT)/i.test(m[2])) {
    const dpIdx = rest.indexOf('||');
    if (dpIdx !== -1) {
      const left = rest
        .slice(0, dpIdx)
        .replace(/^\s*(?::|--|\u2014|\u2013)\s*/, '')
        .trim();
      const right = rest.slice(dpIdx + 2).trim();
      const combined = [left, right].filter(Boolean).join(' || ');
      return `${hd} || KEEP${combined ? ` || ${combined}` : ''}`;
    }
    const w = rest.replace(/^\s*(?::|--|\u2014|\u2013)\s*/, '').trim();
    return `${hd} || KEEP${w ? ` || ${w}` : ''}`;
  }
  const dpIdx = rest.indexOf('||');
  if (dpIdx !== -1) {
    return `${hd} || CHANGE TO: ${rest.slice(0, dpIdx).trim()} || ${rest.slice(dpIdx + 2).trim()}`;
  }
  const rtM = rest.match(
    /^\s*(RETRACTED\s*:[^|\n]*?\bD\d+\s+vs\.?\s+C\d+(?:\s+(?:replacement\s+)?forced(?:\s+line)?)?\.?)\s*(?:--|\u2014|\u2013)\s+([\s\S]+)$/i,
  );
  if (rtM) {
    return `${hd} || CHANGE TO: ${rtM[1].trim()} || ${rtM[2].trim()}`;
  }
  const fields = [...rest.matchAll(STRUCTURAL_FIELD_RE)];
  const lastField = fields.length ? fields[fields.length - 1] : null;
  const lf = lastField && lastField.index !== undefined ? lastField.index : -1;

  // Prefer a dash after the last structural field that introduces a reason clause.
  let at = -1;
  let len = 0;
  for (const x of rest.matchAll(/\s+(?:--|\u2014|\u2013)\s+/g)) {
    if (x.index === undefined || x.index <= lf) continue;
    at = x.index;
    len = x[0].length;
    break;
  }
  return `${hd} || CHANGE TO:${at >= 0 ? `${rest.slice(0, at)} || ${rest.slice(at + len)}` : rest}`;
}

function unwrapReplyText(raw: unknown): { text: string; jsonLoose: boolean } {
  const s = String(raw == null ? '' : raw);
  const isJsonLike = /^\s*(?:```(?:json)?\s*)?[{\[]/.test(s);
  if (!isJsonLike) {
    return {
      text: s.replace(/\\n/g, '\n').replace(/\\"/g, '"'),
      jsonLoose: false,
    };
  }
  const z = s.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const j = JSON.parse(z);
    if (j && typeof j === 'object' && !Array.isArray(j)) {
      const rec = j as Record<string, unknown>;
      for (const k of ['reasoning', 'reason', 'answer']) {
        if (typeof rec[k] === 'string') {
          return {
            text: (rec[k] as string).replace(/\\n/g, '\n').replace(/\\"/g, '"'),
            jsonLoose: false,
          };
        }
      }
    }
  } catch {
    // Fall through to loose unwrap.
  }
  const unwrapped = cureUnwrap(s);
  return {
    text: unwrapped.replace(/\\n/g, '\n').replace(/\\"/g, '"'),
    jsonLoose: true,
  };
}

function lineHeadKey(s: unknown): { k: string; f: boolean } | null {
  const u = String(s == null ? '' : s)
    .replace(/\\+/g, '')
    .replace(/[*_`]+/g, '')
    .trim()
    .replace(/^(?:[-\u2022]|\d+[.)])?\s*/, '');
  const m = u.match(/^(?:RESTATED\s*:\s*)?(FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);
  if (m) return { k: `PAIR ${m[2].toUpperCase()} VS ${m[3].toUpperCase()}`, f: Boolean(m[1]) };
  const c = u.match(/^ANSWER CHECK\s*:\s*(.*?)\s+--\s+(\[[^\]]*\])/i);
  if (c) return { k: `ANSWER CHECK ${c[1].replace(/\s+/g, ' ').toUpperCase()} ${c[2].replace(/\s+/g, '').toUpperCase()}`, f: false };
  const k = u.match(/^(RESULT|KEYSTONE|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|DEFENSE STANDING|CHALLENGE STANDING|CLAUSE)\s*:/i);
  return k ? { k: k[1].toUpperCase(), f: false } : null;
}

function meansWords(s: unknown): Set<string> {
  const m = String(s == null ? '' : s).match(/MEANS\s*(?:\[[^\]]*\])?\s*:\s*["\u201c]([^"\u201d]*)/i);
  return new Set(
    (m ? m[1] : '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(' ')
      .filter(w => w.length > 2),
  );
}

/**
 * Generic Send-Back reply parser covering JSON-wrapped (fenced/valid/loose) and plain-text
 * replies across pipe (`||`), dash (`--`), `Sn RESPONSE:`, and `SENDBACK Sn:` formats.
 * Strictly zero model hardcoding (S3).
 */
export function parseSendBackReply(
  rawText: unknown,
  items: SendBackItemSpec[] = [],
): Record<string, ParsedReplyEntry> {
  const A: Record<string, ParsedReplyEntry> = {};
  const { text, jsonLoose } = unwrapReplyText(rawText);
  const trimJsonTail = (v: string): string => (jsonLoose ? v.replace(/"\s*,?\s*[}\]]*\s*$/, '') : v).trim();
  const lines = text.split('\n').map(l => l.replace(/[*_`]+/g, '').trim());

  // Pass 1: standard pipe (`||` / `|`), dash (`--`), mixed `--`/`||`, colon-prefixed `KEEP`/`CHANGE TO`,
  // and multi-line `CHANGE TO:\n<line>` continuations.
  for (let i = 0; i < lines.length; i++) {
    const l0 = lines[i];
    if (!l0) continue;
    const structured = parseStructuredReplyLine(l0, 'SENDBACK', trimJsonTail);
    if (structured) {
      if (A[structured.id]) continue;
      let toVal = structured.to;
      let whyVal = structured.why;
      if (structured.ans === 'CHANGE' && structured.needsContinuation) {
        let nextIdx = i + 1;
        if (nextIdx < lines.length && !lines[nextIdx]) nextIdx++;
        const nextLine = nextIdx < lines.length ? lines[nextIdx] : '';
        if (nextLine && !isReplyItemHeaderLine(nextLine, 'SENDBACK')) {
          const dpIdx = nextLine.indexOf('||');
          if (dpIdx !== -1) {
            toVal = trimJsonTail(nextLine.slice(0, dpIdx));
            if (!whyVal) whyVal = trimJsonTail(nextLine.slice(dpIdx + 2));
          } else {
            toVal = trimJsonTail(nextLine);
          }
          i = nextIdx;
        }
      }
      if (structured.ans === 'CHANGE' && !toVal) continue;
      A[structured.id] = {
        ans: structured.ans,
        to: structured.ans === 'KEEP' ? '' : toVal,
        why: whyVal,
        line: l0,
        form: structured.form,
      };
      continue;
    }
    const dashNorm = normalizeDashReplyLine(l0);
    const l = dashNorm || l0;
    const pm = l.match(PIPE_SB_RE);
    if (pm) {
      const id = pm[1].replace(/\s+/g, '').toUpperCase();
      if (A[id]) continue;
      const isKeep = /^(?:KEEP|KEPT)\b/i.test(pm[2].trim());
      const keepExtra = isKeep
        ? pm[2]
            .trim()
            .replace(/^(?:KEEP|KEPT)\b\s*(?:--|\u2014|\u2013|:)?\s*/i, '')
            .trim()
        : '';
      const combinedWhy = isKeep
        ? [keepExtra, trimJsonTail(pm[4] || '')].filter(Boolean).join(' || ')
        : trimJsonTail(pm[4] || '');
      A[id] = {
        ans: isKeep ? 'KEEP' : 'CHANGE',
        to: isKeep ? '' : trimJsonTail(pm[3] || ''),
        why: combinedWhy,
        line: l0,
        form: dashNorm ? 'DASH' : 'PIPE',
      };
    }
  }

  // Pass 2: `S1 RESPONSE: KEEP|CHANGE` and `SENDBACK S1: KEEP|KEPT|CHANGE|CHANGED` fallbacks
  lines.forEach((l, i) => {
    const rm = l.match(/^S\s*(\d+)(?:\s*(?:-|\u2013|\u2014|to)\s*S?\s*(\d+))?\s+RESPONSE\s*:\s*(KEEP|CHANGE)\b\s*(.*)$/i);
    if (rm) {
      const a0 = Number(rm[1]);
      const a1 = rm[2] != null ? Number(rm[2]) : a0;
      if (a1 >= a0 && a1 - a0 <= 50) {
        for (let n = a0; n <= a1; n++) {
          const id = `S${n}`;
          if (A[id]) continue;
          const it = items.find(y => String(y.sid).toUpperCase() === id);
          const ans = rm[3].toUpperCase() as 'KEEP' | 'CHANGE';
          const why = trimJsonTail(rm[4] || '');
          if (ans === 'KEEP') {
            A[id] = { ans: 'KEEP', to: '', why, line: l, form: 'RESPONSE' };
            continue;
          }
          const h = it ? lineHeadKey(it.line) : null;
          if (!h) continue;
          const hit = lines.slice(i + 1).find(x => {
            const g = lineHeadKey(x);
            return Boolean(g && g.k === h.k && g.f === h.f);
          });
          if (hit) A[id] = { ans: 'CHANGE', to: trimJsonTail(hit), why, line: l, form: 'RESPONSE' };
        }
      }
      return;
    }

    if (/\|\|/.test(l)) return;
    const cm = l.match(COLON_SBC_RE);
    if (!cm) return;
    const id = cm[1].replace(/\s+/g, '').toUpperCase();
    if (A[id]) return;
    const it = items.find(y => String(y.sid).toUpperCase() === id);
    const ans: 'KEEP' | 'CHANGE' = /^(?:KEEP|KEPT)$/i.test(cm[2]) ? 'KEEP' : 'CHANGE';
    const why = trimJsonTail(cm[3] || '');
    if (ans === 'KEEP') {
      A[id] = { ans: 'KEEP', to: '', why, line: l, form: 'COLON' };
      return;
    }
    const h = it ? lineHeadKey(it.line) : null;
    const pool = lines.slice(i + 1).concat(lines.slice(0, i).reverse()).filter(x => !COLON_SBC_RE.test(x));
    let cands = h
      ? pool.filter(x => {
          const g = lineHeadKey(x);
          return Boolean(g && g.k === h.k && g.f === h.f);
        })
      : [];
    if (!cands.length && h && /^ANSWER CHECK /.test(h.k)) {
      const k0 = h.k.replace(/\s*\[[^\]]*\]$/, '');
      cands = pool.filter(x => {
        const g = lineHeadKey(x);
        return Boolean(g && /^ANSWER CHECK /.test(g.k) && g.k.replace(/\s*\[[^\]]*\]$/, '') === k0);
      });
    }
    let hit: string | null = cands.length ? cands[0] : null;
    if (cands.length > 1 && it?.line) {
      const w0 = meansWords(it.line);
      let best = -1;
      for (const x of cands) {
        let score = 0;
        for (const w of meansWords(x)) if (w0.has(w)) score++;
        if (score > best) {
          best = score;
          hit = x;
        }
      }
    }
    if (!hit && /^(?:RETRACTED|WITHDRAWN)\b/i.test(why)) hit = why;
    if (hit) A[id] = { ans: 'CHANGE', to: trimJsonTail(hit), why, line: l, form: 'COLON' };
  });

  // Pass 3: split inline FORCED: suffix attached to a collision line CHANGE TO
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
 * Ruling 428 (WALL-13194): evaluates a KEEP response to a RESULT DIFFERS item.
 * The judge's written RESULT stays in its text and the item is cured; the panel counts
 * the result derived from the corrected lines.
 */
export function evaluateResultDiffersKeep(
  itemKind: string,
  answer: { ans?: string } | null | undefined,
): { handled: boolean; cured: boolean; why: string } {
  if (itemKind === 'RESULT DIFFERS' && answer?.ans === 'KEEP') {
    return { handled: true, cured: true, why: RULING_428_KEEP_WHY };
  }
  return { handled: false, cured: false, why: '' };
}

const RESULT_TRAILER_RE = new RegExp(
  `(:\\s*)(?:BROKEN-\\d|PARTIAL-\\d|HELD-\\d|UNREAD)(,\\s*)(DEFENSE STANDING\\s+(?:${STAND}),\\s*)?CHALLENGE STANDING\\s+(?:${STAND})(\\.?)`,
  'i',
);

/**
 * Pure TypeScript port of live Rev 42 `bug45137_2` (`LIB[1496]` `sbApply2024`):
 * rewrites the RESULT line's tag and STANDING trailer(s) to match the derived verdict
 * when no explicit RESULT CHANGE was applied, no RESULT DIFFERS item is active, and
 * the trigger did not flag an unreadable RESULT line.
 */
export function syncResultTrailerLine(
  resultRaw: string,
  tag: string,
  defenseStanding: string,
  challengeStanding: string,
): string {
  return String(resultRaw == null ? '' : resultRaw).replace(
    RESULT_TRAILER_RE,
    (_, a: string, b: string, d: string | undefined, e: string | undefined) =>
      `${a}${tag}${b}${d ? `DEFENSE STANDING ${defenseStanding}, ` : ''}CHALLENGE STANDING ${challengeStanding}${e || ''}`,
  );
}

/**
 * Wave M (`BUG-TS11-GATE-STALE-LINES` / `sol 1398` D3-D6) + Wave N (`BUG-TS12-3` / `sol 1401` L27)
 * + Wave Q (`BUG-TS14-1` / `sol 1407` L25/27/28/29):
 * When a judge emits a collision line carrying two or more `GROUND:` markers (dashed `-- GROUND:`,
 * piped `| GROUND:`, or sentence-initial `. GROUND:`, with optional markdown emphasis or closing
 * quotes/brackets before `GROUND:`), preserve 100% of the judge's prose verbatim while collapsing
 * each subsequent duplicate `GROUND:` separator into `; ` (or ` ` after terminal punctuation).
 */
export function collapseDuplicateGroundMarkers(line: string): string {
  const s = String(line || '');
  if (!/\bD\d+\s+vs\.?\s+C\d+\b/i.test(s)) return s;
  let seen = 0;
  return s.replace(
    /(\s*)(?:(?:--|\u2014|\u2013|\|)\s*[*_`]*GROUND[*_`]*\s*:[*_`]*\s*|(?<=[.;:!?]["'\u201d\u2019)\]]?)\s+[*_`]*GROUND[*_`]*\s*:[*_`]*\s*)/gi,
    (match, _ws, offset: number, full: string) => {
      seen++;
      if (seen === 1) return match;
      const before = full.slice(0, offset).trimEnd();
      return /[.;:!?]["'\u201d\u2019)\]]?$/.test(before) ? ' ' : '; ';
    },
  );
}

/**
 * Wave Q (`BUG-TS14-1`): idempotent full-text sweep collapsing duplicate `GROUND:` markers on every
 * non-`[AUDIT` collision line (including untouched pass-1 lines and non-`CHANGE TO:` `K-SU` cures).
 */
export function sweepDuplicateGroundMarkersInText(text: string): string {
  const raw = String(text || '');
  if (!raw || !/GROUND\s*:/i.test(raw)) return raw;
  return raw
    .split('\n')
    .map(ln => (/^\s*\[AUDIT\b/i.test(ln) ? ln : collapseDuplicateGroundMarkers(ln)))
    .join('\n');
}

/**
 * Deterministic Send-Back applier (`sbApply`): unwraps raw judgment text, applies CHANGE
 * items cleanly with normalized line matching and chained rewrites, optionally syncs the
 * RESULT / STANDING trailer (Rev 42 `bug45137_2`), and reports NOT APPLIED or RESULT DIFFERS.
 */
export function sbApply(
  rawJudgment: string,
  changes: SendBackItemSpec[],
  expectedResultWord?: string | null,
  trailerSync?: ResultTrailerSyncSpec | null,
): SbApplyResult {
  const one = (s: unknown): string => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const nrm = (s: unknown): string => one(String(s == null ? '' : s).replace(/\\+/g, '').replace(/[*_`]+/g, ''));

  const T0 = __RL.judgeText(cureUnwrap(rawJudgment)).text;
  const lines = T0.split('\n');
  const map = new Map<string, { sid: string; to: string }>();
  const indexMap = new Map<number, { sid: string; to: string }>();
  const prevTo = new Map<string, string>();
  const prevIndexTo = new Map<string, number>();
  const applied: string[] = [];
  const issues: SbApplyIssue[] = [];
  let resultLineChanged = false;

  const findLineExact = (n: string): string | null => {
    if (!n) return null;
    const direct = lines.find(x => nrm(x) === n);
    if (direct !== undefined) return direct;
    for (const [idx, cur] of indexMap.entries()) {
      if (nrm(cur.to) === n) return lines[idx];
    }
    for (const [orig, cur] of map.entries()) {
      if (nrm(cur.to) === n) return orig;
    }
    const priorIdx = prevIndexTo.get(n);
    if (priorIdx !== undefined && indexMap.has(priorIdx) && nrm(indexMap.get(priorIdx)!.to) !== '') {
      return lines[priorIdx];
    }
    const prior = prevTo.get(n);
    if (prior && map.has(prior) && nrm(map.get(prior)!.to) !== '') return prior;
    return null;
  };

  const findLine = (target: string | undefined): string | null => {
    const n = nrm(target);
    if (!n) return null;
    const exact = findLineExact(n);
    if (exact !== null) return exact;
    // Wave T (`BUG-TS17-1`): fallback for synthetic pipe-joined `RULING -- ... | NAMED BY: ...`
    // targets so a real single `RULING -- ...` card head line still matches instead of failing NOT APPLIED.
    if (/^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)/i.test(n)) {
      const pipeIdx = n.search(/\s*\|\s*(?:CLAIM|NAMED\s+BY|RULE|APPLIED)\s*:/i);
      if (pipeIdx > 0) {
        const headHit = findLineExact(n.slice(0, pipeIdx).trim());
        if (headHit !== null) return headHit;
      }
    }
    return null;
  };

  const ch0 = (changes || []).filter(x => x && x.ans === 'CHANGE');
  const ordered = ch0.filter(x => !x.forced_add).concat(ch0.filter(x => x.forced_add));

  for (const x of ordered) {
    const to = collapseDuplicateGroundMarkers(
      one(String(x.to ?? '').replace(/\\+"/g, '"'))
        .replace(/^["\u201c]+([\s\S]*?)["\u201d]+$/, '$1')
        .trim(),
    );
    if (!to) {
      issues.push({
        sid: x.sid,
        kind: 'NOT APPLIED',
        why: 'empty CHANGE TO line',
        to,
        lines: x.line ? [x.line] : [],
      });
      continue;
    }

    const isTallyRule =
      String(x.rule || '').toUpperCase() === 'E-TALLY' || String(x.rule || '').toUpperCase() === 'K-TALLY';
    if (isTallyRule) {
      if (x.forced_add) {
        issues.push({
          sid: x.sid,
          kind: 'NOT APPLIED',
          why: `${x.rule} refusal (WALL-15099 V1): tally send-back cannot add FORCED lines or alter prior rulings`,
          to,
          lines: x.line ? [x.line] : [],
        });
        continue;
      }
      const toSubLines = to
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean);
      if (toSubLines.length === 0 || !toSubLines.every(l => isPureTallyLine(l))) {
        issues.push({
          sid: x.sid,
          kind: 'NOT APPLIED',
          why: `${x.rule} refusal (WALL-15099 V1): CHANGE TO must be a ROUND TALLY / P<n> / TALLY TOTAL / FINAL line and cannot rewrite collision, KEYSTONE, RESULT, STANDING, CONCEDED LINKS, or WHICH HOLDS lines`,
          to,
          lines: x.line ? [x.line] : [],
        });
        continue;
      }
    }

    const orig = findLine(x.line);
    if (x.forced_add) {
      if (!orig) {
        issues.push({
          sid: x.sid,
          kind: 'NOT APPLIED',
          why: 'the collision line for the FORCED line is not in the judge text',
          to,
          lines: [],
        });
        continue;
      }
      const curVal = map.has(orig) ? map.get(orig)!.to : orig;
      const already = curVal.split('\n').some(l => nrm(l) === nrm(to));
      if (!already) {
        map.set(orig, { sid: x.sid, to: `${curVal}\n${to}` });
      }
      applied.push(x.sid);
      continue;
    }

    if (!orig) {
      issues.push({
        sid: x.sid,
        kind: 'NOT APPLIED',
        why: 'flagged line not found in judge text',
        to,
        lines: x.line ? [x.line] : [],
      });
      continue;
    }

    // WALL-15099 V1: E-TALLY / K-TALLY send-backs can ONLY update pure tally lines and NEVER
    // mutate prior collision, KEYSTONE, RESULT, STANDING, CONCEDED LINKS, or WHICH HOLDS lines,
    // and any replaced P<n> / FINAL line must obey pure-tally collision-grade & FINAL alignment.
    if (isTallyRule) {
      if (!isPureTallyLine(orig)) {
        issues.push({
          sid: x.sid,
          kind: 'NOT APPLIED',
          why: `${x.rule} refusal (WALL-15099 V1): target line is not a ROUND TALLY / P<n> / TALLY TOTAL / FINAL line; cannot alter prior rulings`,
          to,
          lines: [orig],
        });
        continue;
      }
      const candText = lines
        .map((l, idx) =>
          l === orig ? to : indexMap.has(idx) ? indexMap.get(idx)!.to : map.has(l) ? map.get(l)!.to : l,
        )
        .join('\n');
      const candCheck = checkKTally(candText, { allowMissingForLegacy: false });
      const cleanTo = to.replace(/[*_`]+/g, '').trim();
      const ptM = cleanTo.match(/^P(\d+)\b/i);
      const badAlign = ptM
        ? candCheck.violations.find(
            v =>
              (v.code === 'BREAK_ALIGNMENT' || v.code === 'GRADE_ALIGNMENT') &&
              new RegExp(`^P${ptM[1]}\\b`, 'i').test(v.link),
          )
        : /^FINAL\s*:/i.test(cleanTo)
          ? candCheck.violations.find(v => v.code === 'FINAL_MISMATCH')
          : null;
      if (badAlign) {
        issues.push({
          sid: x.sid,
          kind: 'NOT APPLIED',
          why: `${x.rule} refusal (WALL-15099 V1/G2): replacement tally line fails pure-tally alignment (${badAlign.why})`,
          to,
          lines: [orig],
        });
        continue;
      }
    }

    // Exact Rev 49 LIB[1431-1433]: E-OOR STRUCK/NONE strike & non-close COUNTED refusal
    if (x.rule === 'E-OOR') {
      const cleanTo = to.replace(/[*_`]+/g, '').trim();
      const nonCloseCounted =
        /\bCOUNTED\.?\s*$/i.test(cleanTo) &&
        /\[?((?:CR|DR)[1-3])\]?/i.test(cleanTo) &&
        !/\[?(?:CR4|DR4)\]?/i.test(cleanTo);
      if (nonCloseCounted) {
        issues.push({
          sid: x.sid,
          kind: 'NOT APPLIED',
          why: 'E-OOR refusal (LIB[1432]): COUNTED cannot end a non-Closing Statement line (only CR4/DR4 Closing Statement concessions enter counts)',
          to,
          lines: [orig],
        });
        continue;
      }
      if (/^(?:STRUCK|NONE)\b/i.test(cleanTo)) {
        if (map.has(orig)) prevTo.set(nrm(map.get(orig)!.to), orig);
        map.set(orig, { sid: x.sid, to: '__OOR_STRUCK__' });
        applied.push(x.sid);
        continue;
      }
    }

    // Wave T (`BUG-TS17-1`): when a judge's CHANGE TO targets a `RULING -- ...` head line with a
    // pipe-delimited full card (`RULING -- ... | CLAIM: ... | NAMED BY: ... | RULE: ... | APPLIED: ...`),
    // split and apply the head line plus each sibling card sub-line cleanly in place so no duplicate
    // sub-lines or unapplied pipe strings remain.
    const origNormClean = orig.replace(/[*_`]+/g, '').trim();
    const toNormClean = to.replace(/[*_`]+/g, '').trim();
    if (
      /^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)/i.test(origNormClean) &&
      /^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)[^|]+\|\s*(?:CLAIM|NAMED\s+BY|RULE|APPLIED)\s*:/i.test(
        toNormClean,
      )
    ) {
      const cardParts = to
        .split(/\s*\|\s*(?=(?:[*_`]*\s*)?(?:CLAIM|NAMED\s+BY|RULE|APPLIED)\s*[*_`]*:)/i)
        .map(p => p.trim())
        .filter(Boolean);
      const headTo = cardParts[0] || to;
      const fieldParts = cardParts.slice(1);
      const origIdx = lines.indexOf(orig);
      // Wave T v2 (`DEF-WT-1`): key pipe-card head and sibling replacements by line index
      // (`indexMap`) so cards sharing an identical `RULE:` line never cross-corrupt each other.
      if (origIdx >= 0) {
        if (indexMap.has(origIdx)) {
          prevIndexTo.set(nrm(indexMap.get(origIdx)!.to), origIdx);
        }
        indexMap.set(origIdx, { sid: x.sid, to: headTo });
        if (fieldParts.length > 0) {
          const subLines: Array<{ label: string; lineIdx: number }> = [];
          for (let k = origIdx + 1; k < lines.length && k <= origIdx + 8; k++) {
            const cl = lines[k].replace(/[*_`]+/g, '').trim();
            if (!cl || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(cl) || /^\[AUDIT\b/.test(cl)) break;
            const fm = cl.match(/^(?:[-\u2022]|\d+[.)])?\s*(CLAIM|NAMED\s+BY|RULE|APPLIED)\b[^:]{0,60}:/i);
            if (fm) {
              subLines.push({ label: fm[1].toUpperCase().replace(/\s+/g, ' '), lineIdx: k });
            }
          }
          const unmatchedFields: string[] = [];
          let lastMatchedIdx: number = origIdx;
          for (const fp of fieldParts) {
            const fm = fp.replace(/[*_`]+/g, '').trim().match(/^(CLAIM|NAMED\s+BY|RULE|APPLIED)\s*:/i);
            const lbl = fm ? fm[1].toUpperCase().replace(/\s+/g, ' ') : '';
            const hit = lbl ? subLines.find(s => s.label === lbl) : undefined;
            if (hit) {
              if (indexMap.has(hit.lineIdx)) {
                prevIndexTo.set(nrm(indexMap.get(hit.lineIdx)!.to), hit.lineIdx);
              }
              indexMap.set(hit.lineIdx, { sid: x.sid, to: fp });
              lastMatchedIdx = hit.lineIdx;
            } else {
              unmatchedFields.push(fp);
            }
          }
          if (unmatchedFields.length > 0) {
            const curLast = indexMap.has(lastMatchedIdx)
              ? indexMap.get(lastMatchedIdx)!.to
              : lines[lastMatchedIdx];
            indexMap.set(lastMatchedIdx, { sid: x.sid, to: `${curLast}\n${unmatchedFields.join('\n')}` });
          }
        }
      } else {
        if (map.has(orig)) {
          prevTo.set(nrm(map.get(orig)!.to), orig);
        }
        map.set(orig, { sid: x.sid, to: headTo });
      }
      applied.push(x.sid);
      continue;
    }

    if (map.has(orig)) {
      prevTo.set(nrm(map.get(orig)!.to), orig);
    }
    map.set(orig, { sid: x.sid, to });
    applied.push(x.sid);
    if (/^\s*RESULT\s*:/i.test(to.replace(/[*_`]+/g, '')) || /^\s*RESULT\s*:/i.test(orig.replace(/[*_`]+/g, ''))) {
      resultLineChanged = true;
    }
  }

  let T1 = lines
    .map((l, idx) => {
      if (indexMap.has(idx)) {
        const v = indexMap.get(idx)!.to;
        return v === '__OOR_STRUCK__' ? null : v;
      }
      if (!map.has(l)) return l;
      const v = map.get(l)!.to;
      return v === '__OOR_STRUCK__' ? null : v;
    })
    .filter((l): l is string => l !== null)
    .join('\n');
  // If all OUT-OF-ROUND CONCESSIONS entries were struck, normalize bare header to NONE (LIB[1431])
  if ([...map.values()].some(v => v.to === '__OOR_STRUCK__')) {
    T1 = T1.replace(
      /(^[ \t*_]*OUT-OF-ROUND\s+CONCESSIONS\s*:?[ \t]*$)(?=\n(?:\s*$|[ \t*_]*(?:DEFENDER|CHALLENGER)\s+CHAIN\s+MARK|\[AUDIT|$))/im,
      'OUT-OF-ROUND CONCESSIONS: NONE',
    );
  }
  let resultTrailerSynced = false;

  // Check RESULT DIFFERS BEFORE Rev 42 bug45137_2 trailer auto-sync (matches live LIB[1493] -> LIB[1496] order, Ruling 428).
  if (expectedResultWord) {
    const resLine = T1.split('\n').find(l => /^\s*RESULT\s*:/i.test(l.replace(/[*_`]+/g, '')));
    const written = resLine?.match(/RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|HELD|BROKEN|TIE|UNDERDETERMINED)\b/i)?.[1]?.toUpperCase() || null;
    if (written && written !== expectedResultWord.toUpperCase()) {
      issues.push({
        sid: 'RESULT',
        kind: 'RESULT DIFFERS',
        why: `written RESULT (${written}) differs from derived result (${expectedResultWord.toUpperCase()})`,
        lines: resLine ? [resLine] : [],
      });
    }
  }

  // Rev 42 bug45137_2 (LIB[1496]): sync RESULT / DEFENSE STANDING / CHALLENGE STANDING trailer
  // when no explicit RESULT CHANGE was applied, no RESULT DIFFERS item exists (in input or detected above),
  // and RESULT was readable.
  if (
    trailerSync &&
    !resultLineChanged &&
    !trailerSync.has_result_differs_item &&
    !issues.some(z => z.kind === 'RESULT DIFFERS') &&
    !String(trailerSync.trigger_text || '').includes('ENGINE RECORD: RESULT line could not be read')
  ) {
    const t1Lines = T1.split('\n');
    for (let idx = 0; idx < t1Lines.length; idx++) {
      if (/^\s*RESULT\s*:/i.test(t1Lines[idx].replace(/[*_`]+/g, ''))) {
        const updated = syncResultTrailerLine(
          t1Lines[idx],
          trailerSync.tag,
          trailerSync.defense_standing,
          trailerSync.challenge_standing,
        );
        if (updated !== t1Lines[idx]) {
          t1Lines[idx] = updated;
          T1 = t1Lines.join('\n');
          resultLineChanged = true;
          resultTrailerSynced = true;
        }
        break;
      }
    }
  }

  return {
    T0,
    T1,
    applied,
    issues,
    result_line_changed: resultLineChanged,
    ...(trailerSync ? { result_trailer_synced: resultTrailerSynced } : {}),
  };
}

// ============================================================================
// Phase 4d (Live Rev 43 v3 Parity): BUG-45270-1, BUG-45270-3, BUG-45270-5
// ============================================================================

export interface SendBackPriorityItemLike {
  rule?: string;
  lay?: { trial?: boolean } | null;
  rvc?: unknown;
  l2g?: unknown;
  grt3?: unknown;
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-1` + Rev 45 Trim D-d2 (`LIB[2929]` `__sbPri`):
 * Tier 0 (critical verdict/contradiction rules) -> Tier 1 (enforced rules) ->
 * Tier 2 (`E-ANS` & default) -> Tier 3 (`TRIAL E-LAY`) -> Tier 4 (record-only rules).
 * Under Rev 45 Trim D-d2 (`assumeEnforce = false` default), `E-ASSUME` is demoted to Tier 4
 * (advisory/record-only); pass `assumeEnforce = true` for legacy Tier 0 priority.
 */
export function sendBackRulePriority(
  x: SendBackPriorityItemLike | null | undefined,
  assumeEnforce = false,
): number {
  if (!x) return 9;
  const r = x.rule;
  if (r === 'E-ASSUME') return assumeEnforce ? 0 : 4;
  if (
    r === 'E-PREM' ||
    r === 'E-KSC' ||
    r === 'E-B7' ||
    r === 'E-RES' ||
    r === 'E-VOID'
  ) {
    return 0;
  }
  if (
    r === 'E-IMP' ||
    r === 'E-MNP' ||
    r === 'E-PAB' ||
    r === 'E-R398' ||
    r === 'E-UNG' ||
    r === 'E-COL' ||
    r === 'E-HOLD' ||
    (r === 'E-LAY' && !(x.lay && x.lay.trial))
  ) {
    return 1;
  }
  if (r === 'E-ANS') {
    const rec = x as Record<string, unknown>;
    const cr = String(rec.cure_reason || '');
    const noSpecial = !rec.abs && !rec.pab && !rec.mnp && !rec.r398 && !rec.imp && !x.rvc && !x.l2g && !x.grt3;
    if (noSpecial && !/^ENFORCER NO ANSWER/i.test(cr)) {
      const lm = String(rec.flagged_line || '').match(/--\s*(MEETS|MISSES|FAILS)\s*(?:--|$)/i);
      const rm = cr.match(/\(\s*right\s*:\s*(MEETS|MISSES|FAILS)\s*\)/i);
      if (lm && rm && lm[1].toUpperCase() === rm[1].toUpperCase()) {
        return 5;
      }
    }
    return 2;
  }
  if (r === 'E-LAY') return 3;
  if (r === 'E-REVCLOSE' || r === 'E-L2G' || r === 'E-GRT' || x.rvc || x.l2g || x.grt3) {
    return 4;
  }
  return 2;
}

/**
 * Stable priority sort + cap (default 60) matching live Rev 43 v3 / Rev 45 `LIB[2929]`.
 */
export function prioritizeSendBackItems<T extends SendBackPriorityItemLike>(
  items: T[],
  max = 60,
  assumeEnforce = false,
): T[] {
  return (items || [])
    .map((x, k) => ({ x, k }))
    .sort((a, b) => sendBackRulePriority(a.x, assumeEnforce) - sendBackRulePriority(b.x, assumeEnforce) || a.k - b.k)
    .slice(0, max)
    .map(z => z.x);
}

/**
 * Pure TypeScript port of Rev 45 Trim D-d2 `LIB[3564]`:
 * skips injecting `E-ASSUME` into Send-Back unless `assumeEnforce === true` (default `false`).
 */
export function shouldInjectAssumeSendBack(assumeEnforce = false): boolean {
  return assumeEnforce === true;
}

export interface SendBackSilenceCheckItem {
  rule?: string;
  grt2?: unknown;
  rvc?: unknown;
  grt3?: unknown;
  l2g?: unknown;
  lay?: { trial?: boolean } | null;
}

/**
 * Pure TypeScript port of Rev 45 Trim D-d2 `LIB[2784]` (`SIL` silence exemption):
 * returns `true` when an unanswered Send-Back item MUST NOT be marked `silent` or
 * counted in `drv_uncured` (always exempts `E-ASSUME` when `assumeEnforce !== true`).
 */
export function isSendBackSilenceExempt(
  item: SendBackSilenceCheckItem | null | undefined,
  assumeEnforce = false,
): boolean {
  if (!item) return true;
  return Boolean(
    item.grt2 ||
      item.rvc ||
      item.grt3 ||
      item.l2g ||
      (item.rule === 'E-LAY' && item.lay && item.lay.trial) ||
      (item.rule === 'E-ASSUME' && !assumeEnforce),
  );
}

/**
 * Wave B (`WALL-14653` W1 `(a)-(c)`) + Wave AW (`Ruling 73` Hard-Unusable-Only Eviction Allowlist):
 * classifies a Send-Back / Gate item into `'HARD'` vs `'SOFT'`.
 * - `'HARD'` is STRICTLY restricted to Group A.3 substantive adverse `BROKEN` claims ONLY:
 *   1. `E-SCK`: `KSC|`, `RTL_RETRACT|`, and `GCA_PAIR|` when one conflicting grade is `BROKEN`.
 *   2. `E-LAY`: ONLY adverse `BROKEN` / `WITHDRAWN` collision, keystone, or `RESULT: BROKEN` lines.
 * - ALL other Send-Back rules (`E-OOR`, `E-ANS`, `E-COL`, `E-KEY`, `E-HOLD`, `E-B7`, `E-ASSUME`,
 *   `E-RECHK`, `E-REREAD`, `E-WHL`, `E-RES`, `E-TALLY`, `E-CHAIN`, `E-REVCLOSE`, non-adverse `E-LAY`)
 *   still run and cure normally, but return `'SOFT'` so uncured/silent items record cleanly and NEVER evict.
 */
export function classifySendBackEvictionTier(
  item:
    | (SendBackSilenceCheckItem & {
        kind?: string;
        key?: string;
        line?: string;
        why?: string;
        lay?: { kind?: string };
        soft?: boolean;
        eviction_tier?: 'HARD' | 'SOFT';
      })
    | null
    | undefined,
  assumeEnforce = false,
): 'HARD' | 'SOFT' {
  if (!item) return 'SOFT';
  if (item.eviction_tier === 'SOFT' || item.soft === true) return 'SOFT';
  if (isSendBackSilenceExempt(item, assumeEnforce)) return 'SOFT';
  const r = String(item.rule || '').trim().toUpperCase();
  if (r === 'E-DSS' || r === 'K-DSS') return 'SOFT';
  const kind = String(item.kind || '').trim().toUpperCase();
  const key = String(item.key || '');
  const line = String(item.line || '').replace(/[*_`]+/g, '').trim();

  if (r === 'E-SCK') {
    if (key.includes('KSC|') || key.includes('RTL_RETRACT|')) return 'HARD';
    if (key.includes('GCA_PAIR|')) {
      const detail = `${line}\n${String(item.why || '')}`.trim();
      return !detail || /\bBROKEN\b/i.test(detail) ? 'HARD' : 'SOFT';
    }
    return 'SOFT';
  }

  if (r === 'E-LAY' || kind === 'LAYERS') {
    const layKind = String(item.lay?.kind || '').trim().toUpperCase();
    if (layKind === 'STANDS-L1' || layKind === 'ADVERSE-AC' || layKind === 'ADVERSE-PREM') return 'SOFT';
    if (/^ANSWER\s+CHECK\s*:/i.test(line) || /^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:/i.test(line)) {
      return 'SOFT';
    }
    if (layKind === 'KEYSTONE' || /^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:/i.test(line)) {
      if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*STANDS\b/i.test(line)) {
        return 'SOFT';
      }
      return /^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b[^\n]*\b(?:BROKEN|WITHDRAWN|CONCEDED)\b/i.test(line) ? 'HARD' : 'SOFT';
    }
    if (layKind === 'RESULT' || /^RESULT\s*:/i.test(line)) {
      return /^RESULT\s*:\s*(?:\([^)]*\)\s*)?BROKEN\b/i.test(line) ? 'HARD' : 'SOFT';
    }
    return /\b(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b|^FORCED\b/i.test(line) ? 'HARD' : 'SOFT';
  }

  if (item.eviction_tier === 'HARD' && kind === 'RULE K-G4') return 'HARD';

  return 'SOFT';
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-3` / `WALL-14265 5c` (`LIB[1477]` `pkgRCD` `6.4e-1b` + `6.4e-6`):
 * - Matches keystone ruling card subjects by `/\bkeystone\b/i` (excluding mismatching `keystone D<other>`)
 *   OR the keystone link ID (`^(?:LINK\s+)?<D#>(?:\s*\([^)]*\))?$`), skipping `/\bpremise\b/i`.
 * - Accepts bulleted/numbered headers, `--`/em/en-dash delimiters, and `DEFENDER LINK BROKEN` / `BROKEN` / `STANDS`.
 * - Only syncs the first `APPLIED:` line within 8 lines of an ACTUALLY EDITED header (stopping on blank line,
 *   next `RULING` header, or `[AUDIT`), using live `6.4e-6` EOL-anchored regex including subject+copula forms.
 */
export function syncKeystoneRulingCard(
  text: string,
  keystoneId: string,
  newStatus: 'STANDS' | 'BROKEN' | 'WITHDRAWN' | 'CONCEDED',
  hadSendBack = true,
): string {
  const kid = String(keystoneId || '').trim().toUpperCase();
  if (!/^D\d+$/.test(kid)) return String(text || '');
  const recomputeTag = hadSendBack ? 'after send-back recompute (pkgRCD)' : 'recompute (pkgRCD)';
  const kmRx = new RegExp(`^(?:LINK\\s+)?${kid}(?:\\s*\\([^)]*\\))?$`, 'i');
  const lines = String(text || '').split('\n');
  const headerRe =
    /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*((?:DEFENDER\s+LINK\s+)?BROKEN|STANDS|WITHDRAWN|CONCEDED)\b/i;
  const appliedTailRe =
    /;\s*so\s+(?:(?:(?:(?:Premise|Link)\s+\d+|[DC]\d+(?:['\u2019]s(?:\s+[^\s.,;]+){1,5})?|(?:the\s+)?keystone)(?:\s+(?:and|,)\s+(?:the\s+)?(?:keystone|(?:Premise|Link)\s+\d+|[DC]\d+(?:['\u2019]s(?:\s+[^\s.,;]+){1,5})?))*\s+(?:is|are|was|were|remains?|stands?)\s+))?(?:(?:(?:the\s+)?KEYSTONE(?:\s+D\d+)?\s+)?(?:STANDS|BROKEN)|UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)\b[^.,;]*([,;.].*)?$/i;

  const editedHeaders: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const hm = clean.match(headerRe);
    if (!hm) continue;
    const sbj = hm[1].replace(/[*_`]+/g, '').trim();
    if ((!/\bkeystone\b/i.test(sbj) && !kmRx.test(sbj)) || /\bpremise\b/i.test(sbj)) continue;
    const kdm = sbj.match(/\bkeystone\s+(D\d+)\b/i);
    if (kdm && kdm[1].toUpperCase() !== kid) continue;
    const curGrade = hm[2].toUpperCase();
    const curNorm = curGrade === 'DEFENDER LINK BROKEN' ? 'BROKEN' : curGrade;
    if (curNorm === newStatus) continue;
    lines[i] = raw.replace(
      /((?:--|\u2014|\u2013)\s*)((?:DEFENDER\s+LINK\s+)?BROKEN|STANDS|WITHDRAWN|CONCEDED)\b/i,
      `$1${newStatus} (derived by the engine from KEYSTONE)`,
    );
    editedHeaders.push(i);
  }

  // Live 6.4e-6 + Wave E v3 (`WALL-14792 Item 4 / B3`) + Wave AS (`WALL-15804`):
  // Whenever a Keystone RULING card flips status, sync its APPLIED line cleanly and idempotently
  // (preserving the judge's original APPLIED prose via `[superseded after send-back recompute (pkgRCD): ...]`
  // whenever `newStatus === 'STANDS'` or when `appliedTailRe` does not match an alternate phrasing).
  for (const ri of editedHeaders) {
    for (let j = ri + 1; j < lines.length && j <= ri + 8; j++) {
      const al = lines[j];
      const alClean = al.replace(/[*_`]+/g, '').trim();
      if (!al.trim() || /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\b/i.test(alClean) || /^\[AUDIT\b/.test(al)) {
        break;
      }
      if (/^\s*APPLIED(?:\s*\[superseded\s+(?:after\s+send-back\s+)?recompute[^\]]*\])?\s*:/i.test(alClean)) {
        const prefixAppliedSupersede = () => {
          const leadWs = (al.match(/^(\s*)/) || ['', ''])[1];
          const bodyMatch = al.match(
            /^\s*[*_`]*APPLIED(?:\s*\[superseded\s+(?:after\s+send-back\s+)?recompute[^\]]*\])?\s*[*_`]*:\s*[*_`]*(.*)$/i,
          );
          const originalBody = (
            bodyMatch
              ? bodyMatch[1]
              : alClean.replace(/^APPLIED(?:\s*\[superseded\s+(?:after\s+send-back\s+)?recompute[^\]]*\])?\s*:\s*/i, '')
          ).trim();
          lines[j] =
            `${leadWs}APPLIED [superseded ${recomputeTag}: grade moved to ${newStatus}]: ${originalBody}`;
        };
        if (newStatus === 'STANDS') {
          prefixAppliedSupersede();
        } else {
          const nw = al.replace(appliedTailRe, (_, tl) => `; so ${newStatus}${tl || '.'}`);
          if (nw !== al) {
            lines[j] = nw;
          } else {
            prefixAppliedSupersede();
          }
        }
        break;
      }
    }
  }
  return lines.join('\n');
}

export interface SendBackRecordLabelInput {
  b7?: unknown;
  b7Live?: boolean;
  ksc?: unknown;
  acx?: unknown;
  acxLive?: boolean;
  imp?: unknown;
  r398?: unknown;
  mnp?: unknown;
  pab?: unknown;
  abs?: unknown;
  rule?: string;
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-5` + Rev 45 Trim D-d2 (`LIB[2788]` `Send Back Record` label):
 * exact 10-branch precedence matching live `LIB[2788]`; under Rev 45 Trim D-d2, `pkgACX` defaults to
 * `ASSUMPTION TRIAL` (advisory) unless `acxLive === true`.
 */
export function sendBackRecordLabel(it: SendBackRecordLabelInput): string {
  if (it.b7) return ` | CURE (SELF-CONTRADICTION ${it.b7Live === false ? 'TRIAL' : 'ENFORCED'}, pkgEB7): `;
  if (it.ksc) return ' | CURE (KEYSTONE CONSISTENCY ENFORCED, pkgKSC): ';
  if (it.acx) return ` | CURE (ASSUMPTION ${it.acxLive === true ? 'ENFORCED' : 'TRIAL'}, pkgACX): `;
  if (it.imp) return ' | CURE (IMPOSED REQUIREMENT ENFORCED, pkgIMP): ';
  if (it.r398) return ' | CURE (UNPROVEN PRESS ENFORCED, pkgR398; ruling 398): ';
  if (it.mnp) return ' | CURE (MEANS AGAINST THE LEDGER ENFORCED, pkgMNP): ';
  if (it.pab) return ' | CURE (PRESS ABSENCE ENFORCED, pkgPAB): ';
  if (it.abs) return ' | CURE (ABSENCE CHECK ENFORCED, pkgABS): ';
  if (it.rule === 'E-COL') return ' | CURE (E-COL ENFORCED, pkgECF): ';
  return ' | CURE (record-only until promoted): ';
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-5` (`LIB[2946]` & `LIB[2508]`):
 * multi-verse `E-B7` prompt target instructing one `CHANGE TO` line per verse when `refs.length > 1`.
 */
export function formatB7MultiVerseTarget(refs: string[], verses?: string): string {
  const arr = Array.isArray(refs) ? refs.filter(Boolean) : [];
  if (arr.length > 1) {
    const label = verses || arr.join(', ');
    return `every ANSWER CHECK line on ${label} (one CHANGE TO line per verse; leaving any verse at MEETS leaves the self-contradiction uncured)`;
  }
  return 'that ANSWER CHECK line';
}

// ============================================================================
// Rev 46 Parity (BUG-45606-1 pkgECW AT ISSUE & BUG-45606-2 pkgRCD LINK mapping)
// ============================================================================

function normEcwText(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/\\+"/g, '"')
    .replace(/[\u2018\u2019\u201c\u201d"'`*_]/g, '')
    .replace(/[\u2014\u2013-]/g, ' ')
    .replace(/[^a-z0-9 :]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLeadingJsonObject(text: string): { parsed: Record<string, unknown>; rest: string } | null {
  if (!text.startsWith('{')) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) {
        esc = false;
      } else if (ch === '\\') {
        esc = true;
      } else if (ch === '"') {
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          const parsed = JSON.parse(text.slice(0, i + 1)) as Record<string, unknown>;
          if (parsed && typeof parsed === 'object') {
            return { parsed, rest: text.slice(i + 1) };
          }
        } catch {
          return null;
        }
        return null;
      }
    }
  }
  return null;
}

function unwrapJudgeTextForAtIssue(judgeText: unknown): string {
  const raw = String(judgeText == null ? '' : judgeText);
  const trimmed = raw.trim();
  const leading = extractLeadingJsonObject(trimmed);
  if (leading) {
    const chunks: string[] = [];
    for (const val of Object.values(leading.parsed)) {
      if (typeof val === 'string' && val.trim()) {
        chunks.push(val);
      }
    }
    if (leading.rest.trim()) {
      chunks.push(leading.rest.trim());
    }
    if (chunks.length > 0) {
      return chunks.join('\n');
    }
  }
  if (/\\n/.test(raw)) {
    return raw.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\"/g, '"');
  }
  return raw;
}

/**
 * Pure TypeScript port of Rev 46 `BUG-45606-1` (`pkgECW` vs `pkgREC`):
 * extracts ONLY `AT ISSUE:` clause text from a judge's `POINTS AT ISSUE` section
 * (unwrapping JSON-encoded judgment envelopes when present) so valid `E-COL DISAGREE`
 * replies quoting `AT ISSUE:` are not false-held while unrelated judgment prose stays excluded.
 */
export function extractAtIssueLines(judgeText: unknown): string[] {
  const unwrapped = unwrapJudgeTextForAtIssue(judgeText);
  const out: string[] = [];
  for (const rawLine of unwrapped.split(/\r?\n/)) {
    const clean = rawLine.replace(/[*_`]+/g, '').trim();
    const match = clean.match(/\bAT\s+ISSUE\s*:\s*(.+)$/i);
    if (!match) continue;
    const clause = match[1]
      .replace(/\s+\b(?:DEFENDER|CHALLENGER|RULING|VERDICT|KEYSTONE|ANSWER\s+CHECK)\s*:.*$/i, '')
      .replace(/",\s*"[a-zA-Z0-9_-]+"\s*:.*$/, '')
      .trim();
    if (clause) {
      out.push(`AT ISSUE: ${clause}`);
    }
  }
  return out;
}

export interface EcwQuoteSources {
  roundsText?: string;
  judgeLine?: string;
  versesText?: string;
  atIssueLines?: string[];
}

/**
 * Pure TypeScript port of Rev 46 `BUG-45606-1`: verifies whether a quoted snippet
 * in an enforcer reply is grounded in the rounds, flagged line, verses, OR `AT ISSUE:` lines.
 */
export function checkEcwQuoteGrounded(quote: unknown, sources: EcwQuoteSources): boolean {
  const q = normEcwText(quote);
  if (!q) return false;
  const hayParts = [
    sources.roundsText || '',
    sources.judgeLine || '',
    sources.versesText || '',
    ...(Array.isArray(sources.atIssueLines) ? sources.atIssueLines : []),
  ];
  const hay = ` ${normEcwText(hayParts.join(' '))} `;
  return hay.includes(` ${q} `);
}

/**
 * Pure TypeScript port of Rev 46 `BUG-45606-2` (`pkgRCD` `6.4e-1b` `LIB[1478]`) + Wave D `WALL-14742 B4`
 * + Wave T v3 (`BUG-TS17-5` / Claude `WALL-15323 B2(a)`):
 * parses explicit `(LINK <k>)` / `LINK <k>` OR explicit side link token (`D<k>` for DEFENDER,
 * `C<k>` for CHALLENGER, e.g. `Defender Premise 1 / D4 vs C1` -> `D4`), then looks up `Premise <p>`
 * in `premiseToLinkMap` (built from `DR2`/`CR3`/`CONCEDED LINKS`). Never blindly assumes `Premise n === Link n`;
 * returns `null` when unmapped.
 */
export function resolvePremiseCardLinkId(
  header: unknown,
  side: 'DEFENDER' | 'CHALLENGER',
  premiseToLinkMap?: Map<number, number> | Record<number, number> | null,
): string | null {
  const clean = String(header || '').replace(/[*_`]+/g, '').trim();
  const prefix = side === 'DEFENDER' ? 'D' : 'C';
  const explicitLink = clean.match(/(?:\(\s*)?\bLINK\s+(\d+)\b/i);
  if (explicitLink) return `${prefix}${explicitLink[1]}`;
  const sideLinkRe = side === 'DEFENDER' ? /\bD(\d+)\b/ : /\bC(\d+)\b/;
  const explicitSideLink = clean.match(sideLinkRe);
  if (explicitSideLink) return `${prefix}${explicitSideLink[1]}`;
  const premiseNum = clean.match(/\bPREMISE\s+(\d+)\b/i);
  if (premiseNum && premiseToLinkMap) {
    const pNum = Number(premiseNum[1]);
    const mapped =
      premiseToLinkMap instanceof Map
        ? premiseToLinkMap.get(pNum)
        : premiseToLinkMap[pNum];
    if (typeof mapped === 'number' && Number.isInteger(mapped) && mapped > 0) {
      return `${prefix}${mapped}`;
    }
  }
  return null;
}

// ============================================================================
// Rev 47 Parity (BUG-45685-3): Pre-Slice Companion Pairing (`LIB[2929]`)
// ============================================================================

export interface SendBackQueueItemLike extends SendBackPriorityItemLike {
  flagged_line?: string;
  cure_reason?: string;
  abs?: boolean;
  pab?: boolean;
  mnp?: boolean;
  r398?: boolean;
  imp?: boolean;
  forced_pair?: string;
  companion_for?: string;
  [key: string]: unknown;
}

/**
 * Pure TypeScript port of Rev 47 `BUG-45685-3` (`LIB[2929]` `Send Back Build` `MAX=60` cap):
 * sorts items by `sendBackRulePriority` (which demotes same-verdict `E-ANS` to priority `5`)
 * AND pairs `pkgGRT2` `E-COL FORCED` companions BEFORE slicing to `max`, ensuring `E-COL`
 * companions (`69229`) and `E-L2G` items (`69259..69264`) are never dropped by same-verdict `E-ANS`.
 */
export function prioritizeSendBackWithCompanions<T extends SendBackQueueItemLike>(
  items: T[],
  companions: T[] = [],
  max = 60,
  assumeEnforce = false,
): { selected: T[]; overflow: T[] } {
  const sorted = (items || [])
    .map((item, idx) => ({ item, idx, pri: sendBackRulePriority(item, assumeEnforce) }))
    .sort((a, b) => (a.pri !== b.pri ? a.pri - b.pri : a.idx - b.idx))
    .map(x => x.item);

  const compByPair = new Map<string, T[]>();
  for (const c of companions || []) {
    const key = String(c.companion_for || c.forced_pair || '').trim().toUpperCase();
    if (!key) continue;
    if (!compByPair.has(key)) compByPair.set(key, []);
    compByPair.get(key)!.push(c);
  }

  const ordered: T[] = [];
  const usedComp = new Set<T>();
  for (const it of sorted) {
    ordered.push(it);
    if (it.rule === 'E-COL' && it.forced_pair) {
      const key = String(it.forced_pair).trim().toUpperCase();
      for (const c of compByPair.get(key) || []) {
        if (!usedComp.has(c)) {
          usedComp.add(c);
          ordered.push(c);
        }
      }
    }
  }
  for (const c of companions || []) {
    if (!usedComp.has(c)) ordered.push(c);
  }

  return {
    selected: ordered.slice(0, max),
    overflow: ordered.slice(max),
  };
}

export const CLOSECON_STAMP_RE =
  /\[AUDIT:\s*LINK\s+\d+\s+BROKEN\s+BY\s+A\s+CONFIRMED\s+CLOSING\s+CONTRADICTION\b/i;

/**
 * Pure TypeScript port of Rev 48 `NEW-45733-2` (`pkgECB`/`pkgECS` scope fix):
 * returns `true` ONLY when a collision/break line actually carries the engine's
 * closing-contradiction `[AUDIT: LINK n BROKEN BY A CONFIRMED CLOSING CONTRADICTION` stamp.
 * Independent judge-written `DEFENDER LINK BROKEN` lines (such as Run 45733 `grok 1346`
 * `D3 vs C4` row `70089`) return `false` and are NEVER suppressed by `pkgECB`/`pkgECS`.
 */
export function isCloseConStampedBreakLine(line: unknown): boolean {
  return CLOSECON_STAMP_RE.test(String(line ?? ''));
}

/**
 * Pure TypeScript port of Rev 48 `NEW-45733-2` `pkgECS`/`pkgECB` skip decision:
 * suppresses `E-COL` / send-back ONLY for lines actually carrying the closing-contradiction
 * `[AUDIT]` stamp (never by bare link-number fallback across un-stamped judge breaks).
 */
export function shouldSkipCollisionForCloseCon(collisionLine: unknown): boolean {
  return isCloseConStampedBreakLine(collisionLine);
}

export interface ParsedRetractedForcedLine {
  retracted: true;
  pair: string;
  canonical: string;
  reason: string;
}

/**
 * Pure TypeScript port of Rev 48 `NEW-45733-3` (`E-APPLY` / `pkgECF` retraction parser):
 * cleanly parses `"RETRACTED: FORCED <Dn> vs <Cm>."` (with optional `FORCED`, optional
 * trailing period `.`, and optional `-- reason` tail), eliminating false `E-APPLY NOT APPLIED`
 * failures like Run 45733 `sol 1345` `S3`/`S5` rows `70239`/`70241`/`70274`/`70275`.
 */
export function parseRetractedForcedLine(line: unknown): ParsedRetractedForcedLine | null {
  const s = String(line ?? '').replace(/[*_`]+/g, '').trim();
  const m = s.match(
    /^RETRACTED\s*:\s*(?:(?:REPLACEMENT\s+)?FORCED(?:\s+LINE)?\s*:?\s*)?(D\d+\s+vs\.?\s+C\d+)(?:\s+(?:REPLACEMENT\s+)?FORCED(?:\s+LINE)?)?\.?(?:\s*(?:--|\u2014|\u2013|\|\|)\s*([\s\S]*))?$/i,
  );
  if (!m) return null;
  const pair = m[1]
    .replace(/\s+vs\.?\s+/i, ' vs ')
    .replace(/^d/i, 'D')
    .replace(/c(\d+)$/i, 'C$1');
  const reason = String(m[2] || '').trim();
  return {
    retracted: true,
    pair,
    canonical: `RETRACTED: FORCED ${pair}`,
    reason,
  };
}

// ============================================================================
// Rev 49 Parity (REV49-2, REV49-4, REV49-6)
// ============================================================================

export const ENFORCED_SENDBACK_RULES = new Set<string>([
  'E-COL',
  'E-PREM',
  'E-LAY',
  'E-B7',
  'E-RES',
  'E-VOID',
  'E-KSC',
  'E-IMP',
  'E-MNP',
  'E-PAB',
  'E-R398',
  'E-ABS',
  'E-UNG',
]);

export interface SendBackTransportFailureResult {
  fail_closed: boolean;
  enforced_count: number;
  drv_uncured_delta: number;
  audit_stamp: string | null;
}

/**
 * Pure TypeScript port of Rev 49 `REV49-2` (`0-based LIB[2784..2815]` fail-closed send-back guard):
 * when a send-back / alt-send-back HTTP call fails with `err` after retries on a seat carrying
 * `>= 1` non-trial enforced send-back item, increments `drv_uncured` by `1` and stamps
 * `[AUDIT v41: SEND-BACK TRANSPORT FAILURE ...]` so an uncured raw draft is NEVER seated.
 */
export function evaluateSendBackTransportFailure(
  err: unknown,
  items: Array<{ rule?: string; trial?: boolean } | null | undefined>,
): SendBackTransportFailureResult {
  const errStr = err == null ? '' : String(err).replace(/[\[\]\r\n]+/g, ' ').trim();
  const enforced = (items || []).filter(
    it => Boolean(it && it.trial !== true && ENFORCED_SENDBACK_RULES.has(String(it.rule || '').toUpperCase())),
  );
  if (!errStr || enforced.length === 0) {
    return {
      fail_closed: false,
      enforced_count: enforced.length,
      drv_uncured_delta: 0,
      audit_stamp: null,
    };
  }
  const cleanErr = errStr.replace(/;/g, ',').slice(0, 160);
  return {
    fail_closed: true,
    enforced_count: enforced.length,
    drv_uncured_delta: 1,
    audit_stamp: `[AUDIT v41: SEND-BACK TRANSPORT FAILURE -- ERR: ${cleanErr}; ITEMS: ${enforced.length} enforced items unanswered; counted in drv_uncured]`,
  };
}

export interface ParsedSendBackTransportFailureStamp {
  matched: boolean;
  err: string | null;
  items_count: number;
}

/**
 * Pure TypeScript port of Rev 49 `REV49-2` `rmrOf` parser for `[AUDIT v41: SEND-BACK TRANSPORT FAILURE ...]`.
 */
export function parseSendBackTransportFailureStamp(text: unknown): ParsedSendBackTransportFailureStamp {
  const m = String(text || '').match(
    /\[AUDIT\s+v41:\s*SEND-BACK\s+TRANSPORT\s+FAILURE\s*--\s*ERR:\s*([\s\S]+?);\s*ITEMS:\s*(\d+)\s+enforced\s+items\s+unanswered;\s*counted\s+in\s+drv_uncured\]/i,
  );
  if (!m) return { matched: false, err: null, items_count: 0 };
  return {
    matched: true,
    err: m[1].trim(),
    items_count: Number(m[2]),
  };
}

export interface SameVerdictEAnsResult {
  suppress: boolean;
  norm_judge: string | null;
  norm_right: string | null;
  status: 'ENFORCER HELD' | 'ENFORCER DISAGREE';
  reason: string | null;
}

function normalizeEAnsVerdict(v: unknown): 'MEETS' | 'MISSES' | null {
  const u = String(v || '').trim().toUpperCase();
  if (u === 'MEETS') return 'MEETS';
  if (u === 'MISSES' || u === 'FAILS') return 'MISSES';
  return null;
}

/**
 * Pure TypeScript port of Rev 49 `REV49-4` (`BUG-45685-2`, `Judge Enforcer Record` / `pkgEAW`):
 * suppresses same-verdict `E-ANS` rows (`grade === right`, normalizing `FAILS -> MISSES`) from
 * `ENFORCER DISAGREE` to `ENFORCER HELD` so noise never saturates the 60-item send-back cap.
 */
export function filterSameVerdictEAns(
  judgeGrade: unknown,
  enforcerRight: unknown,
): SameVerdictEAnsResult {
  const nj = normalizeEAnsVerdict(judgeGrade);
  const nr = normalizeEAnsVerdict(enforcerRight);
  if (nj && nr && nj === nr) {
    return {
      suppress: true,
      norm_judge: nj,
      norm_right: nr,
      status: 'ENFORCER HELD',
      reason: `ENFORCER HELD (same-verdict E-ANS: judge already graded ${nj}, not sent back)`,
    };
  }
  return {
    suppress: false,
    norm_judge: nj,
    norm_right: nr,
    status: 'ENFORCER DISAGREE',
    reason: null,
  };
}

export interface SameGradeDisagreeResult {
  suppress: boolean;
  norm_judge: string | null;
  norm_right: string | null;
  reason: string | null;
}

/**
 * Wave P (`BUG-TS13-8` + v3 `N2`): suppresses same-grade Judge Enforcer `DISAGREE` rows across the
 * 5 grade-bearing Enforcer branches (`E-ANS`, `E-COL`, `E-KEY`, `E-HOLD`, `E-RES`) when the
 * Enforcer's `RIGHT:` grade already equals the judge's written grade (e.g. Run 13 row 78061 where
 * judge wrote `UNDERDETERMINED` and Enforcer returned `DISAGREE -- RIGHT: UNDERDETERMINED`).
 */
export function isSameGradeEnforcerDisagree(
  rule: unknown,
  judgeGrade: unknown,
  judgeLine: unknown,
  enforcerRight: unknown,
): SameGradeDisagreeResult {
  const r = String(rule || '').trim().toUpperCase();
  const rawRight = String(enforcerRight || '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!rawRight) return { suppress: false, norm_judge: null, norm_right: null, reason: null };

  if (r === 'E-ANS') {
    const res = filterSameVerdictEAns(judgeGrade, rawRight);
    return {
      suppress: res.suppress,
      norm_judge: res.norm_judge,
      norm_right: res.norm_right,
      reason: res.reason,
    };
  }

  const cleanLine = String(judgeLine || '').replace(/[*_`]+/g, '').trim();
  const explicitGrade = String(judgeGrade || '').replace(/\s+/g, ' ').trim().toUpperCase();

  if (r === 'E-COL') {
    const normCol = (v: string): string | null => {
      if (!v) return null;
      if (/\bDEFENDER\s+LINK\s+BROKEN\b/.test(v)) return 'DEFENDER LINK BROKEN';
      if (/\bCHALLENGER\s+LINK\s+BROKEN\b/.test(v)) return 'CHALLENGER LINK BROKEN';
      if (/\bUNDERDETERMINED\b/.test(v)) return 'UNDERDETERMINED';
      if (/\bWITHDRAWN\b/.test(v)) return 'WITHDRAWN';
      if (/\bSTANDS\b/.test(v)) return 'STANDS';
      return null;
    };
    const fromLineM = cleanLine.match(
      /^D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)]*\))?(?:[^:\n]*:\s*|\s+(?:remains|is|stays|stands\s+as)\s+|\s*(?:--|\u2014|\u2013)\s*)(?:WITHDRAWN\s+AFTER\s+AN\s+UNANSWERED\s+WITNESS\s*(?:--|\u2014|\u2013)\s*)?(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i,
    );
    const nj = normCol(explicitGrade) || (fromLineM ? normCol(fromLineM[1].toUpperCase()) : null);
    const nr = normCol(rawRight);
    if (nj && nr && nj === nr) {
      return {
        suppress: true,
        norm_judge: nj,
        norm_right: nr,
        reason: `ENFORCER HELD (same-grade E-COL: judge already graded ${nj}, not sent back)`,
      };
    }
    return { suppress: false, norm_judge: nj, norm_right: nr, reason: null };
  }

  if (r === 'E-KEY') {
    const normKey = (v: string): string | null => {
      if (/\bSTANDS\b/.test(v)) return 'STANDS';
      if (/\bBROKEN\b/.test(v)) return 'BROKEN';
      if (/\bWITHDRAWN\b/.test(v)) return 'WITHDRAWN';
      if (/\bCONCEDED\b/.test(v)) return 'CONCEDED';
      return null;
    };
    const fromLineM = cleanLine.match(/^KEYSTONE\s*:\s*(?:D\d+\s*(?:--|\u2014|\u2013|-|:|\s+(?:remains|is|stays))\s*)?(STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/i);
    const nj = normKey(explicitGrade) || (fromLineM ? normKey(fromLineM[1].toUpperCase()) : null);
    const nr = normKey(rawRight);
    if (nj && nr && nj === nr) {
      return {
        suppress: true,
        norm_judge: nj,
        norm_right: nr,
        reason: `ENFORCER HELD (same-grade E-KEY: judge already graded ${nj}, not sent back)`,
      };
    }
    return { suppress: false, norm_judge: nj, norm_right: nr, reason: null };
  }

  if (r === 'E-HOLD') {
    const normHold = (v: string): string | null => {
      if (/^DEFENDER\b/.test(v)) return 'DEFENDER';
      if (/^CHALLENGER\b/.test(v)) return 'CHALLENGER';
      if (/^NEITHER\b/.test(v)) return 'NEITHER';
      if (/^UNDERDETERMINED\b/.test(v)) return 'UNDERDETERMINED';
      return null;
    };
    const fromLineM = cleanLine.match(/^WHICH\s+HOLDS\s*:\s*(DEFENDER|CHALLENGER|NEITHER|UNDERDETERMINED)\b/i);
    const nj = normHold(explicitGrade) || (fromLineM ? normHold(fromLineM[1].toUpperCase()) : null);
    const nr = normHold(rawRight);
    if (nj && nr && nj === nr) {
      return {
        suppress: true,
        norm_judge: nj,
        norm_right: nr,
        reason: `ENFORCER HELD (same-grade E-HOLD: judge already graded ${nj}, not sent back)`,
      };
    }
    return { suppress: false, norm_judge: nj, norm_right: nr, reason: null };
  }

  if (r === 'E-RES') {
    const normRes = (v: string): string | null => {
      if (/\bDEFENDER\s+WINS\b/.test(v)) return 'DEFENDER WINS';
      if (/\bCHALLENGER\s+WINS\b/.test(v)) return 'CHALLENGER WINS';
      if (/\bUNDERDETERMINED\b/.test(v)) return 'UNDERDETERMINED';
      return null;
    };
    const fromLineM = cleanLine.match(/^RESULT\s*:\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/i);
    const nj = normRes(explicitGrade) || (fromLineM ? normRes(fromLineM[1].toUpperCase()) : null);
    const nr = normRes(rawRight);
    if (nj && nr && nj === nr) {
      return {
        suppress: true,
        norm_judge: nj,
        norm_right: nr,
        reason: `ENFORCER HELD (same-grade E-RES: judge already graded ${nj}, not sent back)`,
      };
    }
    return { suppress: false, norm_judge: nj, norm_right: nr, reason: null };
  }

  // Wave AO (`BUG-R35-2`, Run 35 enforcer rows `88275`, `88276`, `88446` + `#3598` `AO-CODE-2`):
  // suppress same-grade `E-PREM DISAGREE -- RIGHT: SPARED` when the judge's `CONCEDED LINKS: 0`
  // (or single-premise `SPARED` line) already graded `0` conceded / all `SPARED`, while letting
  // genuine grade-changing AND mixed multi-premise overrides (`0 -> CONCEDED/UNEXHIBITED/VOID`,
  // `N>0 -> SPARED`, `PREMISE 1 SPARED, PREMISE 2 CONCEDED`) pass through cleanly.
  if (r === 'E-PREM') {
    const normPrem = (v: string): string | null => {
      if (!v) return null;
      const zeroCountStripped = v
        .replace(/\b(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*0\b/gi, ' SPARED ')
        .replace(/(?<!\d)0\s+CONCEDED\b/gi, ' SPARED ')
        .replace(/\b(?:NOT|NO|NONE)\s+(?:CONCEDED|COUNTED)\b/gi, ' SPARED ');
      const hasSpared =
        /\b(?:ALL\s+)?SPARED\b/.test(zeroCountStripped) && !/\bNOT\s+SPARED\b/.test(zeroCountStripped);
      const hasAdverse = /\b(?:UNEXHIBITED|CONCEDED|COUNTED|VOID)\b/.test(zeroCountStripped);
      if (hasSpared && hasAdverse) return null;
      if (hasSpared || /^0$/.test(v)) return 'SPARED';
      if (/\bVOID\b/.test(zeroCountStripped) && !/\bNOT\s+VOID\b/.test(zeroCountStripped)) return 'VOID';
      // Wave AQ (`RULE E-PREM` per-premise split): normalize COUNTED alongside CONCEDED/UNEXHIBITED
      if (/\b(?:COUNTED|UNEXHIBITED|CONCEDED)\b/.test(zeroCountStripped)) return 'COUNTED';
      return null;
    };
    const nr = normPrem(rawRight);
    let nj = normPrem(explicitGrade);
    if (!nj) {
      const countM = cleanLine.match(/^(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*(\d+)\b/i);
      if (countM) {
        if (Number(countM[1]) === 0) nj = 'SPARED';
      } else {
        const singleM = cleanLine.match(
          /^(?:(?:DEFENDER|CHALLENGER)\s+)?(?:PREMISE|LINK)\s*\d+\s*(?:\(\s*(SPARED|CONCEDED|UNEXHIBITED|COUNTED|VOID)\s*\)|[^:\n-]*?(?::|--|\u2014|\u2013)\s*(SPARED|CONCEDED|UNEXHIBITED|COUNTED|VOID)\b)/i,
        );
        if (singleM) nj = normPrem((singleM[1] || singleM[2] || '').toUpperCase());
      }
    }
    if (nj && nr && nj === nr) {
      return {
        suppress: true,
        norm_judge: nj,
        norm_right: nr,
        reason: `ENFORCER HELD (same-grade E-PREM: judge already graded ${nj}, not sent back)`,
      };
    }
    return { suppress: false, norm_judge: nj, norm_right: nr, reason: null };
  }

  return { suppress: false, norm_judge: explicitGrade || null, norm_right: rawRight, reason: null };
}

export interface DefenderKeystoneSyncResult {
  stale_defender_break: boolean;
  updated_line: string;
}

/**
 * Pure TypeScript port of Rev 49 `REV49-6` (`0-based LIB[1477]` `pkgRCD` compound heading guard):
 * guards Defender keystone card sync strictly on `linkGrade === 'DEFENDER LINK BROKEN'` (never
 * `/LINK BROKEN$/`), so compound `"RULING -- D6 vs C6 and KEYSTONE D6 -- DEFENDER LINK BROKEN"`
 * updates cleanly when `D6 vs C6` flips to `CHALLENGER LINK BROKEN` (Run 45763 `G2`).
 */
export function syncDefenderKeystoneCard(
  cardLine: unknown,
  linkGrade: unknown,
): DefenderKeystoneSyncResult {
  const line = String(cardLine || '');
  const grade = String(linkGrade || '').trim().toUpperCase();
  const isDefCard = /RULING\s*--[^\n]*\bKEYSTONE\s+D\d+\b[^\n]*--\s*DEFENDER\s+LINK\s+BROKEN\b/i.test(line);
  if (isDefCard && grade && grade !== 'DEFENDER LINK BROKEN') {
    return {
      stale_defender_break: true,
      updated_line: line.replace(/DEFENDER\s+LINK\s+BROKEN\b/i, grade),
    };
  }
  return {
    stale_defender_break: false,
    updated_line: line,
  };
}

// ============================================================================
// Rev 50 Parity (REV50-3a/3b, REV50-5c/5d): Dual-Side pkgRCD & Housekeeping
// ============================================================================

function normRcdLine(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/[*_`]+/g, '')
    .trim();
}

/**
 * Pure TypeScript port of Rev 50 `REV50-3a` (`0-based LIB[1477]` `pkgRCD` sub-block `6.4e-1b`):
 * resolves the owner side of a bare `RULING -- Premise <p>` card when one or both sides moved
 * Premise `<p>` out of `COUNTED`.
 * - If `cands.length === 1` and `!explicitSide && cands[0] === 'CHALLENGER'` while a sibling
 *   `RULING -- Challenger Premise <p>` card exists in `lines`, returns `null` (so Challenger-only
 *   spares never falsely spare Defender's bare `Premise <p>` card).
 * - If `cands.length > 1` (both sides moved Premise `<p>` out of `COUNTED`), inspects `NAMED BY:` /
 *   `CLAIM:` within the next 8 lines plus sibling `Challenger Premise <p>` presence to disambiguate.
 */
export function disambiguateBarePremiseCardSide(
  lines: string[],
  cardIndex: number,
  premiseNum: number,
  cands: Array<'DEFENDER' | 'CHALLENGER'>,
  explicitSide: 'DEFENDER' | 'CHALLENGER' | null = null,
  otherSideStillCounted = false,
): 'DEFENDER' | 'CHALLENGER' | null {
  if (!Array.isArray(cands) || cands.length === 0) return null;
  const chSiblingRe = new RegExp(
    `^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*RULING\\s*(?:--|\\u2014|\\u2013|:)\\s*(?:Challenger\\s+Premise\\s+${premiseNum}|Premise\\s+${premiseNum}\\s*\\([^)]*\\bchallenger\\b[^)]*\\))\\b`,
    'i',
  );
  const defSiblingRe = new RegExp(
    `^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*RULING\\s*(?:--|\\u2014|\\u2013|:)\\s*(?:Defender\\s+Premise\\s+${premiseNum}|Premise\\s+${premiseNum}\\s*\\([^)]*\\bdefender\\b[^)]*\\))\\b`,
    'i',
  );
  const hasChSibling = lines.some((q, idx) => idx !== cardIndex && chSiblingRe.test(normRcdLine(q)));
  const hasDefSibling = lines.some((q, idx) => idx !== cardIndex && defSiblingRe.test(normRcdLine(q)));

  const cardNorm = normRcdLine(lines[cardIndex] || '');
  // Check explicit parenthetical/link hints in the card line itself (e.g. `(D4)` vs `(C6)` or `against the defender/challenger`)
  const cardSaysDef = /\bagainst\s+the\s+defender\b|\(\s*D\d+\s*\)/i.test(cardNorm);
  const cardSaysCh = /\bagainst\s+the\s+challenger\b|\(\s*C\d+\s*\)/i.test(cardNorm);

  let nb = '';
  let cl = '';
  for (let k = cardIndex + 1; cardIndex >= 0 && k < lines.length && k <= cardIndex + 8; k++) {
    const nl = normRcdLine(lines[k]);
    if (/^\s*(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(nl)) break;
    const nm = nl.match(/^\s*(?:[-\u2022*]|\d+[.)])?\s*NAMED\s+BY\s*:\s*(.*)$/i);
    if (nm) nb = nm[1];
    const cm = nl.match(/^\s*(?:[-\u2022*]|\d+[.)])?\s*CLAIM\s*:\s*(.*)$/i);
    if (cm) cl = cm[1];
  }
  const combined = `${nb} ${cl}`;
  // Wave H (`BUG-TS7-PKGRCD-1`) + Wave P (`BUG-TS13-6`) + Wave S (`BUG-TS16-1`) + Wave T (`BUG-TS17-3`):
  // in live ODV1 RULING cards, explicit `pressed/ASSUMES/charged/listed/MEANS in [DR*]` presses DEFENDER
  // while `[CR*]` presses CHALLENGER. A quoted round answer (`"..." [CR3]`, `"..." ([CR3])`,
  // `"..." (Mark 7:8, [CR3])`, or `CR3's` without an explicit press/charge keyword, e.g. Run 16 seat 1415
  // and Run 17 panel seat Premise 2/3) names DEFENDER's own answer on a DEFENDER premise (and symmetrically
  // `"..." (Verse, [DR3])` names CHALLENGER's own answer on a CHALLENGER premise), NOT a press against
  // the opposite side.
  const pressedInDr = /\b(?:pressed|charged|listed|ASSUMES|MEANS)\s+(?:in\s+)?[\[(]?\s*DR[1-4]\s*[\])]?/i.test(combined);
  const pressedInCr = /\b(?:pressed|charged|listed|ASSUMES|MEANS)\s+(?:in\s+)?[\[(]?\s*CR[1-4]\s*[\])]?/i.test(combined);
  const hasDefQuotedCr3Ans =
    !pressedInCr &&
    (/(?:["\u201d]\s*(?:\(\s*(?:[^()\n]{0,48},\s*)?)?[\[(]?\s*CR3\s*[\])]?(?:\s*\))?|\bCR3['\u2019]s\b|\bCR3\s+(?:block|answer|link|text|explanation)\b)/i.test(
      combined,
    ) &&
      !/\bchallenger\b/i.test(combined));
  const hasChQuotedDr3Ans =
    !pressedInDr &&
    (/(?:["\u201d]\s*(?:\(\s*(?:[^()\n]{0,48},\s*)?)?[\[(]?\s*DR3\s*[\])]?(?:\s*\))?|\bDR3['\u2019]s\b|\bDR3\s+(?:block|answer|link|text|explanation)\b)/i.test(
      combined,
    ) &&
      !/\bdefender\b/i.test(combined));
  const hasDrPress = !hasChQuotedDr3Ans && /\bDR[1-3]\b/i.test(combined);
  const hasCrPress = !hasDefQuotedCr3Ans && /\bCR[1-3]\b/i.test(combined);
  const hasDefCloseAns = !pressedInCr && (/\bCR4\b/i.test(combined) || hasDefQuotedCr3Ans);
  const hasChCloseAns = !pressedInDr && (/\bDR4\b/i.test(combined) || hasChQuotedDr3Ans);
  const defSignal = hasDrPress || hasDefCloseAns;
  const chSignal = hasCrPress || hasChCloseAns;
  const isDef =
    cardSaysDef ||
    pressedInDr ||
    (!cardSaysCh && !pressedInCr && defSignal && !chSignal);
  const isCh =
    cardSaysCh ||
    pressedInCr ||
    (!cardSaysDef && !pressedInDr && chSignal && !defSignal);

  if (cands.length === 1) {
    if (!explicitSide && cands[0] === 'CHALLENGER' && (hasChSibling || isDef)) return null;
    if (!explicitSide && cands[0] === 'DEFENDER' && (hasDefSibling || isCh)) return null;
    // Wave H (`BUG-TS7-PKGRCD-1`): never flip a bare premise card to SPARED under side A when
    // the opposite side B STILL counts `premiseNum` unless positive evidence identifies side A.
    if (!explicitSide && otherSideStillCounted) {
      if (cands[0] === 'DEFENDER' && !isDef && !hasChSibling) return null;
      if (cands[0] === 'CHALLENGER' && !isCh && !hasDefSibling) return null;
    }
    return cands[0];
  }

  if (isDef && !isCh) return 'DEFENDER';
  if (isCh && !isDef && !hasChSibling) return 'CHALLENGER';
  return hasChSibling ? 'DEFENDER' : hasDefSibling ? 'CHALLENGER' : 'DEFENDER';
}

export interface OpeningVerdictProseSyncResult {
  changed: boolean;
  text: string;
  replacements: Array<[string, string]>;
}

/**
 * Pure TypeScript port of Rev 50 `REV50-5c` (`0-based LIB[1548]` `__fixSV`):
 * replaces stale opening verdict summary prose (`HELD`/`BROKEN`/`PARTIAL`) even when
 * `origVerdict === newVerdict` (e.g. already recomputed in cure) if line 1 (ignoring
 * `SUPERSEDED BY`) contradicts `newVerdict`.
 */
export function syncOpeningVerdictProse(
  text: unknown,
  origVerdict: string | null | undefined,
  newVerdict: string | null | undefined,
): OpeningVerdictProseSyncResult {
  const raw = String(text || '');
  const nv = String(newVerdict || '').trim().toUpperCase();
  if (!nv) return { changed: false, text: raw, replacements: [] };
  const ovRaw = String(origVerdict || '').trim().toUpperCase();
  const ov = ovRaw && ovRaw !== nv ? ovRaw : null;
  const others = ['HELD', 'BROKEN', 'PARTIAL'].filter(v => v !== nv);
  const rx = new RegExp(
    `^[ \\t*_]*(${ov ? ov : others.join('|')})\\b[*_]*(?=\\s*(?:--|[:.]|\\(|\\u2014|\\u2013|\\s+[A-Z\\[]))`,
  );

  let changed = false;
  let seen = 0;
  const replacements: Array<[string, string]> = [];
  const out = raw
    .split('\n')
    .map(l => {
      const tr = l.trim();
      if (/^(?:POINTS\s+AT\s+ISSUE|WHOLE\s+POSITIONS|COLLISION\s+POINTS)\b/i.test(tr.replace(/[*_#`]+/g, ''))) {
        seen = 99;
      } else if (tr && !/^(?:SUPERSEDED BY |CONTRADICTIONS\s*:)/i.test(tr.replace(/[*_`]+/g, ''))) {
        seen++;
      }
      // Wave P (`BUG-TS13-3`) + Wave R (`BUG-TS15-8`): refresh an existing `VERDICT SUMMARY: <OLD>`
      // line when a later recompute updates `newVerdict`, AND strip any no-op
      // `(superseded original <orig> summary after recompute; ...)` suffix whenever `nv` returns to
      // or equals `<orig>` (Run 15 L12).
      const vsM = l.match(/^([ \t*_]*VERDICT\s+SUMMARY\s*:\s*[*_]*)(HELD|BROKEN|PARTIAL)\b([^\r\n]*)(\r?)$/i);
      if (vsM) {
        const curVerdict = vsM[2].toUpperCase();
        const tail = vsM[3] || '';
        const cr = vsM[4] || '';
        const supRe = /\s*\(\s*superseded\s+original\s+(held|broken|partial)\s+summary\s+after\s+recompute[^)]*\)/i;
        const supM = tail.match(supRe);
        const origWord = supM ? supM[1].toUpperCase() : null;
        if (origWord && origWord === nv) {
          const cleanTail = tail.replace(supRe, '');
          const nw = `VERDICT SUMMARY: ${nv}${cleanTail}${cr}`;
          if (nw !== l) {
            replacements.push([l, nw]);
            changed = true;
            return nw;
          }
          return l;
        }
        const alreadySuperseded = Boolean(supM);
        if (curVerdict !== nv && (alreadySuperseded || ov || seen === 1)) {
          const nw = alreadySuperseded
            ? `VERDICT SUMMARY: ${nv}${tail}${cr}`
            : `VERDICT SUMMARY: ${nv} (superseded original ${curVerdict.toLowerCase()} summary after recompute; see RESULT and KEYSTONE)${cr}`;
          replacements.push([l, nw]);
          changed = true;
          return nw;
        }
        return l;
      }
      const m = rx.exec(l);
      if (m && (ov || seen === 1)) {
        const nw = `VERDICT SUMMARY: ${nv} (superseded original ${m[1].toLowerCase()} summary after recompute; see RESULT and KEYSTONE)`;
        replacements.push([l, nw]);
        changed = true;
        return nw;
      }
      return l;
    })
    .join('\n');

  return { changed, text: changed ? out : raw, replacements };
}

export interface MovedPairGradeSpec {
  pair: string;
  old_grade: string;
  new_grade: string;
  sid: string;
}

/**
 * Pure TypeScript port of Rev 50 `REV50-5d` (`0-based LIB[1477]` `pkgRCD` sub-block `6.4e-7`):
 * updates stale `<pair> is <oldGrade>` mentions inside untouched `RULING` cards' `APPLIED:`
 * lines when that collision pair changed grade during send-backs or Gate.
 */
export function syncAppliedPairMentions(
  lines: string[],
  movedPairs: MovedPairGradeSpec[],
  touchedLineIndices: Set<number> = new Set(),
): { lines: string[]; updated_count: number } {
  const out = (lines || []).slice();
  if (!movedPairs || movedPairs.length === 0) return { lines: out, updated_count: 0 };

  let updated = 0;
  for (let ri = 0; ri < out.length; ri++) {
    if (!/^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\s*(?:--|\u2014|\u2013|:)/i.test(normRcdLine(out[ri]))) {
      continue;
    }
    for (let j = ri + 1; j < out.length && j <= ri + 8; j++) {
      const al = out[j];
      if (
        !al.trim() ||
        /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\b/i.test(normRcdLine(al)) ||
        /^\[AUDIT\b/.test(al)
      ) {
        break;
      }
      if (!touchedLineIndices.has(j) && /^\s*APPLIED\s*:/i.test(normRcdLine(al))) {
        let nw = al;
        for (const mp of movedPairs) {
          const pRe = new RegExp(
            `\\b(${mp.pair.replace(/\s+VS\s+/i, '\\s+vs\\.?\\s+')})\\s+is\\s+${mp.old_grade.replace(/\s+/g, '\\s+')}\\b`,
            'ig',
          );
          nw = nw.replace(pRe, `$1 is ${mp.new_grade} (updated after ${mp.sid || 'send-back'}; pkgRCD)`);
        }
        if (nw !== al) {
          out[j] = nw;
          updated++;
        }
        break;
      }
    }
  }
  return { lines: out, updated_count: updated };
}

// ============================================================================
// Wave 3 Exact Rev 49 Ports: UND/pkgUNA (`LIB[1888..1918, 2875..2899]`),
// pkgOOR / vp1Oor2024 (`LIB[2688, 3165..3169]`), E-CHAIN (`LIB[3170..3174]`),
// ECW (`LIB[3496]`), pkgACX (`LIB[3563..3565]`), & rechk2024 (`LIB[613, 1562, 2451]`)
// ============================================================================

// Wave AG (`WALL-15587` Item 8): aligned with `L4_BAR_RESTATEMENT_RES` so `pkgUNA` never endorses
// phrases (`fits both`, `neither reading is excluded`, bare `leaves it open` / `leaves the point
// disputed`) that `L4_BAR_RESTATEMENT_RES` rejects in `[L4]`. Keeps `"the record leaves open
// whether ..."` and `"both readings agree with ..."` consistent across `UND_OPEN_RE` and `undOk`.
export const UND_OPEN_RE =
  /(?:\bOPEN\s*:\s*\S|\b(?:the\s+record\s+leaves?\s+(?:(?!--)[^\s.;:,!?()\u2014\u2013]+\s+){0,6}(?:open|undecided|unsettled|unresolved)|leaves?\s+open\s+whether|leaves?\s+(?:\w+\s+){1,4}to\s+(?:the\s+)?other|disputed?|disputes|disputing|differ(?:s|ed|ing)?\s+(?:on|over|about|as\s+to)|in\s+dispute|unsettled|unresolved|contested|left\s+open|open\s+(?:question|point|whether)|(?:does|do|did)\s+not\s+(?:decide|settle|determine|say|state|show|fix)|both\s+readings\s+agree\s+with|both\s+readings|either\s+reading|consistent\s+with\s+both|agrees?\s+with\s+both|undecided|silent\s+(?:on|about|as\s+to)|not\s+stated)\b)/i;

const UND_L1_VERSE_QUOTE_RE =
  /\[L1\][^\n"\u201c]{0,80}(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}[^\n"\u201c]{0,40}?(?:["\u201c][^"\u201d]{4,}["\u201d]|(?<![A-Za-z])['\u2018](?!s\b|S\b|\s)(?:[^'\u2018\u2019\n]|['\u2019](?=[A-Za-z])){4,}?['\u2019](?![A-Za-z]))/;

const UND_FIT_RE =
  /\[(?:CR|DR)[1-4]\][^"\u201c\n]{0,240}["\u201c][^"\u201d]{6,}["\u201d]|["\u201c][^"\u201d]{6,}["\u201d][^"\u201c\n]{0,60}\[(?:CR|DR)[1-4]\]|\bANSWER\b[^"\u201c\n]{0,160}["\u201c][^"\u201d]{6,}["\u201d]/;

export interface UndOkResult {
  ok: boolean;
  has_l1: boolean;
  has_open: boolean;
  faults: string[];
  why: string;
}

/**
 * Exact Rev 49 `UND.undOk` (`LIB[1899-1902]` + `pkgUOR`):
 * verifies an `UNDERDETERMINED` line carries a counted `[L1]` verse quote AND states what
 * the record leaves open (either in the line itself or in the reason after `||`).
 */
export function undOk(line: unknown, why?: unknown): UndOkResult {
  const L = String(line || '').replace(/\\+"/g, '"');
  const W = String(why || '').replace(/\\+"/g, '"');
  const combined = W ? `${L} ${W}` : L;
  const faults: string[] = [];
  const hasL1InLine = UND_L1_VERSE_QUOTE_RE.test(L);
  const hasL1 = hasL1InLine || UND_L1_VERSE_QUOTE_RE.test(combined);
  if (!hasL1) {
    faults.push('no [L1]: no verse is quoted with its reference under an [L1] tag');
  }
  const hasOpenInLine = UND_OPEN_RE.test(L);
  const hasOpen = hasOpenInLine || UND_OPEN_RE.test(W);
  const undecidedOn = undecidedPressesFinalEnabled();
  if (!hasOpen) {
    faults.push(
      undecidedOn
        ? 'the line lacks OPEN: naming the step of the link that the rows conflict with or the part of the press left unmet (with at least 6 quoted words in a row of it)'
        : 'the line lacks OPEN: stating what the record leaves open (with at least 6 quoted words from each side)',
    );
  }
  const uorL1 = !hasL1InLine && hasL1;
  const uorOpen = !hasOpenInLine && hasOpen;
  return {
    ok: faults.length === 0,
    has_l1: hasL1,
    has_open: hasOpen,
    faults,
    why: faults.length
      ? faults.join(' | ')
      : undecidedOn
        ? `[L1] COUNTED; names the open step or unmet press${uorL1 || uorOpen ? ' (pkgUOR)' : ''}`
        : `[L1] COUNTED; states what the record leaves open${uorL1 || uorOpen ? ' (pkgUOR)' : ''}`,
  };
}

/**
 * Exact Rev 49 `UND.isUndBroken` (`LIB[2875..2895]`):
 * detects an `E-HOLD` (or `E-COL`) disagreement where the judge wrote `UNDERDETERMINED`
 * and the enforcer's `RIGHT` grade is `BROKEN` (`E-HOLD-UND`, `ASK 515`).
 */
export function isUndBroken(judgeLine: unknown, enforcerRight?: unknown, enforcerWhy?: unknown): boolean {
  const jl = String(judgeLine || '');
  if (!/\bUNDERDETERMINED\b/i.test(jl)) return false;
  const right = String(enforcerRight || '');
  const why = String(enforcerWhy || '');
  return /\bBROKEN\b/i.test(right) || /\bRIGHT\s*:\s*[^\n]*\bBROKEN\b/i.test(why);
}

export interface PkgUnaFinding {
  rule: 'E-HOLD';
  item: string;
  pair: string;
  flagged_line: string;
  why: string;
  und: { kind: 'E-HOLD-UNA' };
}

/**
 * Exact Rev 49 `pkgUNA` (`LIB[2896-2899]`):
 * scans a judgment's `D<i> vs C<j> ...: UNDERDETERMINED` collision lines and returns
 * `E-HOLD-UNA` items for any `UNDERDETERMINED` line lacking `[L1]` verse footing or open-point grounds.
 */
export function scanPkgUnaLines(judgeText: unknown): PkgUnaFinding[] {
  const out: PkgUnaFinding[] = [];
  const raw = __RL.judgeText(cureUnwrap(judgeText)).text;
  const re =
    /^[\s>*_-]*(D\d+)\s+vs\.?\s+(C\d+)\b[^\n]{0,200}?:\s*\**\s*UNDERDETERMINED\b/i;
  for (const ln of raw.split('\n')) {
    const clean = ln.replace(/[*_`]+/g, '').trim();
    if (!clean || /^\[AUDIT\b/i.test(clean)) continue;
    const m = clean.match(re);
    if (!m) continue;
    const u = undOk(clean);
    if (u.ok) continue;
    const pair = `${m[1].toUpperCase()} vs ${m[2].toUpperCase()}`;
    out.push({
      rule: 'E-HOLD',
      item: `COLLISION ${pair} (UNDERDETERMINED; pkgUNA)`,
      pair,
      flagged_line: ln.trim(),
      why: `UNDERDETERMINED WITHOUT ITS GROUNDS (E-HOLD on UNDERDETERMINED, ENFORCED, pkgUNA): ${u.why}`,
      und: { kind: 'E-HOLD-UNA' },
    });
  }
  return out;
}

export interface HoldUnaUndEvalResult {
  cured: boolean;
  kind: 'E-HOLD-UND' | 'E-HOLD-UNA' | 'E-UNG' | 'NONE';
  why: string;
}

/**
 * Exact Rev 49 `UND.cure` (`LIB[1906..1918]`, `ASK 515` `pkgRWK` & `pkgUNA`):
 * evaluates a judge's Send-Back answer for `E-HOLD-UND`, `E-HOLD-UNA`, or `E-UNG`:
 * - `E-HOLD-UND`: rejects any `CHANGE TO` that keeps `UNDERDETERMINED` (without `LINK BROKEN`/`FORCED:`)
 * - `E-HOLD-UNA`: rejects `UNDERDETERMINED` unless `undOk(to, why)` passes with `[L1]` quote + open point;
 *   accepts `LINK BROKEN` / `FORCED:` / `RETRACTED` / `STANDS`/`MEETS` (with positive fit when full check requested)
 * - `E-UNG`: rejects `RETRACTED`, requires a graded `D<n> vs C<j>` line
 */
export function evaluateHoldUnaUnd(
  item: { rule?: string; item?: string; und?: { kind?: string } | null } | null | undefined,
  changeTo: unknown,
  opts?: {
    ans?: 'KEEP' | 'CHANGE' | 'NO ANSWER';
    why?: string;
    fourLayerCheck?: (text: string) => { ok: boolean; reason: string };
  },
): HoldUnaUndEvalResult {
  const ruleUp = String(item?.rule || '').toUpperCase();
  const kindRaw = String(item?.und?.kind || (ruleUp === 'E-HOLD-UND' || ruleUp === 'E-HOLD-UNA' || ruleUp === 'E-UNG' ? ruleUp : '')).toUpperCase();
  if (!kindRaw) return { cured: true, kind: 'NONE', why: '' };

  if (opts?.ans && opts.ans !== 'CHANGE') {
    return {
      cured: false,
      kind: kindRaw as HoldUnaUndEvalResult['kind'],
      why: `${opts.ans === 'KEEP' ? 'a KEEP does not cure this item' : 'no answer'} (pkgUND)`,
    };
  }

  const to = String(changeTo || '').replace(/\\+"/g, '"').replace(/[*_`]+/g, '').trim();
  if (!to) {
    return { cured: false, kind: kindRaw as HoldUnaUndEvalResult['kind'], why: 'empty CHANGE TO (pkgUND)' };
  }

  if (/^RETRACTED\b/i.test(to)) {
    const ok = kindRaw !== 'E-UNG';
    return {
      cured: ok,
      kind: kindRaw as HoldUnaUndEvalResult['kind'],
      why: ok ? 'CHANGE TO RETRACTED' : 'CHANGE TO RETRACTED does not grade a pressed link',
    };
  }

  if (kindRaw === 'E-UNG') {
    const nM = String(item?.item || '').match(/\bD(\d+)\b/i);
    const dNum = nM ? nM[1] : '\\d+';
    const grRe = new RegExp(`\\bD${dNum}\\s+vs\\.?\\s+C\\d+\\b[^\\n]*?:\\s*(DEFENDER\\s+LINK\\s+BROKEN|CHALLENGER\\s+LINK\\s+BROKEN|UNDERDETERMINED|STANDS)\\b`, 'i');
    const gm = to.match(grRe);
    if (!gm) {
      return { cured: false, kind: 'E-UNG', why: `the CHANGE TO has no graded D${nM ? nM[1] : '<n>'} vs C<j> line` };
    }
    const gr = gm[1].replace(/\s+/g, ' ').toUpperCase();
    if (gr === 'UNDERDETERMINED') {
      const u = undOk(to, opts?.why);
      return { cured: u.ok, kind: 'E-UNG', why: `graded UNDERDETERMINED; ${u.why}` };
    }
    return { cured: true, kind: 'E-UNG', why: `graded ${gr}` };
  }

  if (kindRaw === 'E-HOLD-UND') {
    if (/\bUNDERDETERMINED\b/i.test(to) && !/\bLINK\s+BROKEN\b/i.test(to) && !/^\s*FORCED\b/i.test(to)) {
      return {
        cured: false,
        kind: 'E-HOLD-UND',
        why: "a CHANGE TO that keeps UNDERDETERMINED after the enforcer's right grade BROKEN is read as a KEEP (ASK 515); a KEEP does not cure this item (pkgUND)",
      };
    }
    if (/\bLINK\s+BROKEN\b/i.test(to) || /^\s*FORCED\b/i.test(to)) {
      if (opts?.fourLayerCheck) {
        const fl = opts.fourLayerCheck([to, opts.why || ''].filter(Boolean).join(' | '));
        if (!fl.ok) {
          return { cured: false, kind: 'E-HOLD-UND', why: `adverse CHANGE TO lacks four-layer proof (E-4L): ${fl.reason}` };
        }
      }
      return { cured: true, kind: 'E-HOLD-UND', why: 'regraded BROKEN / FORCED (pkgUND)' };
    }
    if (/\b(?:STANDS|MEETS)\b/i.test(to)) {
      const hasFit = UND_FIT_RE.test(to) || /\[L1\]/i.test(to);
      return {
        cured: hasFit,
        kind: 'E-HOLD-UND',
        why: hasFit ? 'regraded STANDS/MEETS with positive fit' : 'STANDS/MEETS regrade lacks [L1] quote or positive fit quote',
      };
    }
    return { cured: false, kind: 'E-HOLD-UND', why: 'CHANGE TO does not supply a valid grade (pkgUND)' };
  }

  if (kindRaw === 'E-HOLD-UNA') {
    if (/\bUNDERDETERMINED\b/i.test(to) && !/\bLINK\s+BROKEN\b/i.test(to) && !/^\s*FORCED\b/i.test(to)) {
      const u = undOk(to, opts?.why);
      if (!u.ok) {
        return {
          cured: false,
          kind: 'E-HOLD-UNA',
          why: `kept UNDERDETERMINED without grounds (pkgUNA): ${u.why}`,
        };
      }
      return { cured: true, kind: 'E-HOLD-UNA', why: `kept UNDERDETERMINED with grounds; ${u.why}` };
    }
    if (/\bLINK\s+BROKEN\b/i.test(to) || /^\s*FORCED\b/i.test(to)) {
      if (opts?.fourLayerCheck) {
        const fl = opts.fourLayerCheck([to, opts.why || ''].filter(Boolean).join(' | '));
        if (!fl.ok) {
          return { cured: false, kind: 'E-HOLD-UNA', why: `adverse CHANGE TO lacks four-layer proof (E-4L): ${fl.reason}` };
        }
      }
      return { cured: true, kind: 'E-HOLD-UNA', why: 'regraded BROKEN / FORCED (pkgUNA)' };
    }
    if (/\b(?:STANDS|MEETS)\b/i.test(to)) {
      const hasFit = UND_FIT_RE.test(to) || /\[L1\]/i.test(to);
      return {
        cured: hasFit,
        kind: 'E-HOLD-UNA',
        why: hasFit ? 'regraded STANDS/MEETS with positive fit' : 'STANDS/MEETS regrade lacks [L1] quote or positive fit quote',
      };
    }
    return { cured: false, kind: 'E-HOLD-UNA', why: 'CHANGE TO does not supply a valid grade (pkgUNA)' };
  }

  return { cured: true, kind: 'NONE', why: '' };
}

export interface OorCloseConcessionItem {
  rule: 'E-OOR';
  side: 'DEFENDER' | 'CHALLENGER';
  round: string;
  snippet: string;
  flagged_line?: string;
  why: string;
}

function oorNormQ(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[\u201c\u201d"\u2019\u2018'*_`[\]\\]/g, '')
    .replace(/[^a-z0-9:\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractOorSectionLines(judgeText: unknown): string[] {
  const raw = __RL.judgeText(cureUnwrap(judgeText)).text;
  const lines = raw.split('\n');
  const out: string[] = [];
  let inOor = false;
  for (const l of lines) {
    const clean = l.replace(/[*_`]+/g, '').trim();
    if (/^(?:#{1,6}\s*)?OUT-OF-ROUND\s+CONCESSIONS\b/i.test(clean)) {
      inOor = true;
      const tail = clean.replace(/^(?:#{1,6}\s*)?OUT-OF-ROUND\s+CONCESSIONS\s*:?\s*/i, '').trim();
      if (tail && !/^none\b/i.test(tail)) out.push(tail);
      continue;
    }
    if (!inOor) continue;
    if (
      !clean ||
      /^(?:#{1,6}\s*)?(?:DEFENDER\s+CHAIN\s+MARK|CHALLENGER\s+CHAIN\s+MARK|CITATION\s+CHECK|COLLISION\s+POINTS|ANSWER\s+CHECK|RULING\b|\[AUDIT\b)/i.test(
        clean,
      )
    ) {
      if (clean) inOor = false;
      continue;
    }
    if (/^(?:[-\u2022]\s*)?none\b/i.test(clean)) continue;
    // Wave AQ (`BUG-R36-1`): skip `<SIDE> | [round] | NONE: ...` placeholder lines (Run 37 `sol #89427`)
    if (/^(?:[-\u2022]\s*)?(?:DEFENDER|CHALLENGER)\s*(?:\|\s*\[?(?:CR|DR)[1-4]\]?\s*\||\[?(?:CR|DR)[1-4]\]?\s*:)\s*NONE(?:\s*[:.\-\u2014\u2013|]|$)/i.test(clean)) {
      continue;
    }
    out.push(l.trim());
  }
  return out;
}

function parseOorEntryLine(
  rawLine: string,
): { side: 'DEFENDER' | 'CHALLENGER'; round: string; sent: string; counted: boolean } | null {
  const clean = rawLine
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-\u2022]|\d+[.)])\s*/, '')
    .trim();
  // Exact n8n pipe form (`DEFENDER | [CR4] | "..."`) AND colon/space form (`DEFENDER [CR4]: "..."`)
  const m =
    clean.match(/^(DEFENDER|CHALLENGER)\s*\|\s*\[?((?:CR|DR)[1-4])\]?\s*\|\s*([\s\S]+)$/i) ||
    clean.match(/^(DEFENDER|CHALLENGER)\s+\[?((?:CR|DR)[1-4])\]?\s*:\s*([\s\S]+)$/i);
  if (!m) return null;
  const side = m[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER';
  const round = m[2].toUpperCase();
  let sent = m[3].trim();
  // Wave AQ (`BUG-R36-1`): skip explicit `NONE:` / `NONE` placeholder lines
  if (/^NONE(?:\s*[:.\-\u2014\u2013|]|$)/i.test(sent)) return null;
  let counted = false;
  // Wave AQ (`BUG-R36-1`): strip trailing pipe-delimited ruling column (`| TOUCHES NO LINK: ...` / `| COUNTED: ...`)
  const pipeRuling = sent.match(/\s*\|\s*(TOUCHES\s+NO\s+LINK|COUNTED)\b[\s\S]*$/i);
  if (pipeRuling) {
    if (/^COUNTED$/i.test(pipeRuling[1])) counted = true;
    sent = sent.slice(0, pipeRuling.index).trim();
  }
  // Strip outer double OR single quotes (`"..."` / `'...'`), handling inner nested quotes/apostrophes
  // and trailing `TOUCHES NO LINK:` / `COUNTED:` / `-- ...` commentary after the closing quote.
  const openChar = sent[0];
  if (openChar === '"' || openChar === '\u201c') {
    const closeRe = /["\u201d](?=\s*(?:$|(?:\||--|\u2014|\u2013)\s*|\b(?:TOUCHES\s+NO\s+LINK|COUNTED)\b))/g;
    let lastCloseIdx = -1;
    let cm: RegExpExecArray | null;
    while ((cm = closeRe.exec(sent)) !== null) {
      if (cm.index === 0) continue;
      const tail = sent.slice(cm.index + 1).trim();
      if (/^(?:(?:\||--|\u2014|\u2013)\s*)?(?:TOUCHES\s+NO\s+LINK|COUNTED)\b/i.test(tail)) {
        lastCloseIdx = cm.index;
        break;
      }
      lastCloseIdx = cm.index;
    }
    if (lastCloseIdx > 0) {
      const tail = sent.slice(lastCloseIdx + 1).trim();
      if (/(?:^|\s|\||--|\u2014|\u2013)COUNTED(?:\s*:|\.?\s*$|\b)/i.test(tail) && !/TOUCHES\s+NO\s+LINK/i.test(tail)) {
        counted = true;
      }
      sent = sent.slice(1, lastCloseIdx).trim();
    } else {
      const fallbackQ = sent.match(/^["\u201c]([\s\S]*)["\u201d](?:\s*(?:--|\u2014|\u2013)\s[\s\S]*|\s+[A-Z(\[][\s\S]*)?$/);
      sent = fallbackQ ? fallbackQ[1].trim() : sent.split(/\s(?:--|\u2014|\u2013)\s/)[0].trim();
    }
  } else if (openChar === "'" || openChar === '\u2018') {
    const closeRe = /['\u2019](?=\s*(?:$|(?:\||--|\u2014|\u2013)\s*|\b(?:TOUCHES\s+NO\s+LINK|COUNTED)\b))/g;
    let lastCloseIdx = -1;
    let cm: RegExpExecArray | null;
    while ((cm = closeRe.exec(sent)) !== null) {
      if (cm.index === 0) continue;
      const tail = sent.slice(cm.index + 1).trim();
      if (/^(?:(?:\||--|\u2014|\u2013)\s*)?(?:TOUCHES\s+NO\s+LINK|COUNTED)\b/i.test(tail)) {
        lastCloseIdx = cm.index;
        break;
      }
      lastCloseIdx = cm.index;
    }
    if (lastCloseIdx > 0) {
      const tail = sent.slice(lastCloseIdx + 1).trim();
      if (/(?:^|\s|\||--|\u2014|\u2013)COUNTED(?:\s*:|\.?\s*$|\b)/i.test(tail) && !/TOUCHES\s+NO\s+LINK/i.test(tail)) {
        counted = true;
      }
      sent = sent.slice(1, lastCloseIdx).trim();
    } else {
      const fallbackQ = sent.match(/^['\u2018]([\s\S]*)['\u2019](?:\s*(?:--|\u2014|\u2013)\s[\s\S]*|\s+[A-Z(\[][\s\S]*)?$/);
      sent = fallbackQ ? fallbackQ[1].trim() : sent.split(/\s(?:--|\u2014|\u2013)\s/)[0].trim();
    }
  } else {
    if (/(?:^|\s|\||--|\u2014|\u2013)COUNTED(?:\s*:|\.?\s*$)/i.test(sent)) {
      counted = true;
    }
    sent = sent.replace(/\s*(?:\||--|\u2014|\u2013)?\s*(?:COUNTED|TOUCHES\s+NO\s+LINK)(?:\s*:[\s\S]*|\.?\s*)$/i, '').trim();
    sent = sent.split(/\s(?:--|\u2014|\u2013)\s/)[0].trim();
  }
  return { side, round, sent, counted };
}

/**
 * Exact Rev 49 `LIB[2688]` `vp1Oor2024`:
 * validates a judge's Send-Back `CHANGE TO` replacement for an `E-OOR` item.
 */
export function vp1Oor2024(
  to: unknown,
  rounds: Record<string, string | null | undefined> | null | undefined,
): { status: 'CURED' | 'UNCURED'; why: string } | null {
  const t = String(to == null ? '' : to)
    .replace(/\\+"/g, '"')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-\u2022]\s*)?/, '')
    .trim();
  if (/^(?:STRUCK|NONE)\b/i.test(t)) {
    return { status: 'CURED', why: 'the row is struck' };
  }
  if (!rounds || typeof rounds !== 'object') return null;
  const parsed = parseOorEntryLine(t);
  if (!parsed) {
    return {
      status: 'UNCURED',
      why: 'the replaced line is not in the form <SIDE> | [<round>] | "<sentence>"',
    };
  }
  if (/^(CR3|DR3)$/.test(parsed.round)) {
    return {
      status: 'UNCURED',
      why: `the replaced line names [${parsed.round}], a Link Examination; the section lists ground granted outside the two Link Examinations`,
    };
  }
  const wantPrefix = parsed.side === 'DEFENDER' ? 'CR' : 'DR';
  if (parsed.round.slice(0, 2) !== wantPrefix) {
    return {
      status: 'UNCURED',
      why: `the replaced line names ${parsed.side} but the round [${parsed.round}] is the other side's`,
    };
  }
  const rdText = rounds[parsed.round];
  if (typeof rdText !== 'string') return null;
  const q = oorNormQ(parsed.sent);
  if (q.split(' ').length >= 4 && !oorNormQ(rdText).includes(q.slice(0, 240))) {
    return {
      status: 'UNCURED',
      why: `the replaced sentence is not found verbatim in [${parsed.round}]`,
    };
  }
  if (parsed.counted && !/^(CR4|DR4)$/.test(parsed.round)) {
    return {
      status: 'UNCURED',
      why: `COUNTED ends a line from [${parsed.round}]; only a Closing Statement concession enters the counts`,
    };
  }
  return {
    status: 'CURED',
    why: `the replaced line passes the code checks: its round is [${parsed.round}], its side's own and not a Link Examination, and its sentence is found verbatim there`,
  };
}

/**
 * Exact Rev 49 `pkgOOR` / `E-OOR` (`LIB[3165-3169]`):
 * 1. Validates EVERY line in the judge's `OUT-OF-ROUND CONCESSIONS` section against `rounds`
 *    (zero early `break;`): rejects link rounds (`CR3`/`DR3`), wrong-side rounds, non-verbatim quotes
 *    (`>= 4` normalized words not found in `[rd]`), and `COUNTED` on non-close rounds (`CR1`/`CR2`/`DR1`/`DR2`).
 * 2. Also checks for explicit `CR4`/`DR4` close-round `LINK <n>: CONCEDED` statements omitted from
 *    the judge's `OUT-OF-ROUND CONCESSIONS` section.
 */
export function scanPkgOorCloseConcessions(
  judgeText: unknown,
  rounds: Record<string, string | null | undefined> | null | undefined,
): OorCloseConcessionItem[] {
  const out: OorCloseConcessionItem[] = [];
  if (!rounds) return out;

  // Part 1: Exact LIB[3165-3169] validation of judge's OUT-OF-ROUND CONCESSIONS lines (no early break)
  const oorLines = extractOorSectionLines(judgeText);
  for (const rawLine of oorLines) {
    const parsed = parseOorEntryLine(rawLine);
    if (!parsed) continue;
    const faults: string[] = [];
    if (/^(CR3|DR3)$/.test(parsed.round)) {
      faults.push(`names [${parsed.round}], a Link Examination`);
    }
    const wantPrefix = parsed.side === 'DEFENDER' ? 'CR' : 'DR';
    if (parsed.round.slice(0, 2) !== wantPrefix) {
      faults.push(`names ${parsed.side} but [${parsed.round}] is the other side's round`);
    }
    const rdText = rounds[parsed.round];
    if (typeof rdText === 'string') {
      const q = oorNormQ(parsed.sent);
      if (q.split(' ').length >= 4 && !oorNormQ(rdText).includes(q.slice(0, 240))) {
        faults.push(`quoted sentence not found verbatim in [${parsed.round}]`);
      }
    }
    if (parsed.counted && !/^(CR4|DR4)$/.test(parsed.round)) {
      faults.push(`COUNTED ends a non-Closing Statement [${parsed.round}] line (only CR4/DR4 Closing Statement concessions enter counts)`);
    }
    if (faults.length > 0) {
      out.push({
        rule: 'E-OOR',
        side: parsed.side,
        round: parsed.round,
        snippet: parsed.sent.slice(0, 220),
        flagged_line: rawLine,
        why: `pkgOOR (E-OOR): ${parsed.side} [${parsed.round}] OUT-OF-ROUND CONCESSIONS line failed code checks: ${faults.join('; ')}`,
      });
    }
  }

  // Part 2: Check for explicit CR4/DR4 close-round concessions omitted from OUT-OF-ROUND CONCESSIONS
  const jt = String(judgeText || '').toLowerCase();
  const hasOor = /out-of-round\s+concessions/i.test(jt);
  const concRe =
    /\b(?:LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?\s*:\s*CONCEDED|(?:I|we)\s+(?:hereby\s+|explicitly\s+)?(?:concede|withdraw)\s+(?:link|d\d+|c\d+|this\s+link))\b/i;

  for (const [side, rd, txt] of [
    ['DEFENDER', 'CR4', rounds.CR4 || ''],
    ['CHALLENGER', 'DR4', rounds.DR4 || ''],
  ] as const) {
    for (const ln of String(txt).split(/\r?\n/)) {
      const clean = ln.replace(/[*_`]+/g, '').trim();
      if (!concRe.test(clean)) continue;
      const probe = clean.toLowerCase().slice(0, 32);
      if (!hasOor || !jt.includes(probe)) {
        out.push({
          rule: 'E-OOR',
          side,
          round: rd,
          snippet: clean.slice(0, 220),
          why: `pkgOOR (E-OOR): ${side} [${rd}] close-round concession omitted from OUT-OF-ROUND CONCESSIONS`,
        });
      }
    }
  }
  return out;
}

export interface EChainFinding {
  rule: 'E-CHAIN';
  side: 'DEFENDER' | 'CHALLENGER';
  link_num: number;
  layers_found: number;
  line: string;
  why: string;
}

function eChainBlocksOf(r3Text: string): Map<number, string> {
  const blocks = new Map<number, string>();
  const s = String(r3Text || '');
  const re = /(?:^|\n)[ \t#*_-]*(?:\d+[.)]\s*)?[*_`]*LINK\s+(\d+)\b/gi;
  const starts: Array<{ n: number; idx: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    starts.push({ n: Number(m[1]), idx: m.index });
  }
  for (let i = 0; i < starts.length; i++) {
    const end = i + 1 < starts.length ? starts[i + 1].idx : s.length;
    const prev = blocks.get(starts[i].n) || '';
    blocks.set(starts[i].n, prev ? `${prev}\n${s.slice(starts[i].idx, end)}` : s.slice(starts[i].idx, end));
  }
  return blocks;
}

function eChainLayersOf(block: string): number {
  const b = String(block || '');
  const hasL1Tag = /\[L1\]/i.test(b);
  const verseRefs = b.match(/\b(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}\b/g) || [];
  const hasQuote = /["\u201c][^"\u201d]{6,}["\u201d]/.test(b);
  const l1 = hasL1Tag || (verseRefs.length >= 1 && hasQuote);
  const l2 = /\[L2\]/i.test(b) || /\b[GH]\d{2,5}\b/.test(b);
  const l3 = /\[L3\]/i.test(b) || (verseRefs.length >= 2 && hasQuote);
  return (l1 ? 1 : 0) + (l2 ? 1 : 0) + (l3 ? 1 : 0);
}

/**
 * Exact Rev 49 `LIB[3170..3174]` `E-CHAIN`:
 * flags a `DEFENDER CHAIN MARK: FOOTED` / `CHALLENGER CHAIN MARK: FOOTED` line ONLY when:
 * 1) the side's link round (`CR3`/`DR3`) has parsed `LINK <n>` blocks (`LIB[3172]`: `if(!bl.length)continue`),
 * 2) the clause names a specific link (`D<n>`/`C<n>`/`LINK <n>`) OR explicitly names `keystone`
 *    (`LIB[3173]`: `if(ln===null)continue`), and
 * 3) that link block exists in `bl` (`LIB[3174]`: `if(!named.length)continue`) and exhibits `< 2` prior layers.
 */
export function scanEChainFootedMark(
  judgeText: unknown,
  rounds: { CR3?: string; DR3?: string } | null | undefined,
): EChainFinding[] {
  const out: EChainFinding[] = [];
  if (!rounds) return out;
  const rawText = __RL.judgeText(cureUnwrap(judgeText)).text;

  for (const raw of rawText.split('\n')) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const hm = clean.match(/^(DEFENDER|CHALLENGER)\s+CHAIN\s+MARK\s*:\s*FOOTED\b(.*)$/i);
    if (!hm) continue;
    const side = hm[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER';
    const tail = hm[2] || '';
    const r3 = String(side === 'DEFENDER' ? rounds.CR3 || '' : rounds.DR3 || '');
    const blocks = eChainBlocksOf(r3);
    // LIB[3172]: if(!bl.length)continue;
    if (blocks.size === 0) continue;

    // LIB[3173]: only named link (D<n>/C<n>/LINK <n>) or explicit "keystone" keyword in clause
    const nm = tail.match(/\b(?:[DC]|LINK\s*)(\d+)\b/i);
    const ln = nm
      ? Number(nm[1])
      : /\bkeystone\b/i.test(tail)
        ? Math.max(...blocks.keys())
        : null;
    if (ln === null) continue;

    // LIB[3174]: if(!named.length)continue;
    const blk = blocks.get(ln);
    if (!blk) continue;

    const layersFound = eChainLayersOf(blk);
    if (layersFound < 2) {
      out.push({
        rule: 'E-CHAIN',
        side,
        link_num: ln,
        layers_found: layersFound,
        line: raw,
        why: `${side} CHAIN MARK is FOOTED, but LINK ${ln} exhibits ${layersFound} prior layer(s) in its Link Examination (< 2)`,
      });
    }
  }
  return out;
}

// ============================================================================
// Exact Rev 49 `ECW` (`LIB[3496]`): E-COL STANDS / E-HOLD UNDERDETERMINED Gate + keep3
// ============================================================================

export function ecwField(text: unknown, label: string): string {
  const s = String(text || '');
  const re = new RegExp(
    `(?:^|\\s|--|\\u2014|\\u2013|\\|)\\s*${label.replace(/\s+/g, '\\s+')}\\s*:\\s*([\\s\\S]*?)(?=\\s*(?:--|\\u2014|\\u2013|\\|)\\s*[A-Z][A-Z0-9 _\\[\\]]{1,24}\\s*:|$)`,
    'i',
  );
  const m = s.match(re);
  return m ? m[1].trim() : '';
}

export interface EcwGateCheckResult {
  hold: boolean;
  reason: string;
  quoted?: string;
}

/**
 * Exact Rev 49 `ECW.gateJ6` (`LIB[3496]`):
 * checks an Enforcer `DISAGREE` push on `E-COL` (`RIGHT: STANDS`) or `E-HOLD` (`RIGHT: UNDERDETERMINED`)
 * to verify its `CARRIED BY:` / `GROUND:` quote is actually grounded in the debate rounds, judge line,
 * or `AT ISSUE:` lines (`BUG-45606-1`); holds ungrounded pushes as `ENFORCER HELD (pkgECW)`.
 */
export function ecwGateCheck(opts: {
  rule: string;
  enforcerRight?: string | null;
  enforcerWhy: string;
  judgeLine: string;
  roundsText?: string;
  atIssueLines?: string[];
}): EcwGateCheckResult {
  const right = String(opts.enforcerRight || '').trim().toUpperCase();
  const isStandsPush = opts.rule === 'E-COL' && right === 'STANDS';
  const isHoldUndPush = opts.rule === 'E-HOLD' && right === 'UNDERDETERMINED';
  if (!isStandsPush && !isHoldUndPush) {
    return { hold: false, reason: '' };
  }
  const carried = ecwField(opts.enforcerWhy, 'CARRIED BY') || ecwField(opts.enforcerWhy, 'GROUND') || opts.enforcerWhy;
  const quotes = [...carried.matchAll(/["\u201c]([^"\u201d]{6,})["\u201d]/g)].map(m => m[1]);
  if (quotes.length === 0) {
    return { hold: false, reason: '' };
  }
  for (const q of quotes) {
    const ok = checkEcwQuoteGrounded(q, {
      roundsText: opts.roundsText || '',
      judgeLine: opts.judgeLine,
      atIssueLines: opts.atIssueLines || [],
    });
    if (!ok) {
      return {
        hold: true,
        quoted: q,
        reason: `ENFORCER HELD (pkgECW: ${isStandsPush ? 'CARRIED BY' : 'GROUND'} quote "${q.slice(0, 100)}" not grounded in rounds or AT ISSUE)`,
      };
    }
  }
  return { hold: false, reason: '' };
}

/**
 * Exact Rev 49 `ECW.keep3` (`LIB[3496]`):
 * allows a judge's Send-Back `KEEP` on an `E-COL`/`E-HOLD` item when the judge cites a real verse
 * reference + grounded quote from the rounds supporting the kept grade.
 */
export function ecwKeep3(
  judgeKeepWhy: unknown,
  roundsText: string,
  atIssueLines: string[] = [],
): string | null {
  const why = String(judgeKeepWhy || '');
  const refM = why.match(/\b(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}\b/);
  const qM = why.match(/["\u201c]([^"\u201d]{6,})["\u201d]/);
  if (!refM || !qM) return null;
  if (checkEcwQuoteGrounded(qM[1], { roundsText, atIssueLines })) {
    return `cites ${refM[0]} with grounded words "${qM[1].slice(0, 80)}" (pkgECW keep3)`;
  }
  return null;
}

// ============================================================================
// Exact Rev 49 `pkgACX` (`LIB[3563-3565]`) & `E-REVCLOSE`/`E-GRT`/`E-L2G`
// ============================================================================

function acx531Norm(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[\u201c\u201d"\u2019\u2018'*_`[\]]/g, '')
    .replace(/[^a-z0-9:\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface Rev590Hit {
  rule: 'E-REVCLOSE';
  side: 'DEFENDER' | 'CHALLENGER';
  link: number;
  line: string;
  why: string;
}

/**
 * Exact Rev 49 `rev590Hits` (`LIB[3565]` `E-REVCLOSE`):
 * detects when a judge graded a link `STANDS` even though Close Enforcer confirmed a closing reversal on that link.
 */
export function rev590Hits(
  judgeText: unknown,
  closeConfirmed: Array<{ side?: string; link?: number | string; why?: string }> | null | undefined,
): Rev590Hit[] {
  const out: Rev590Hit[] = [];
  if (!Array.isArray(closeConfirmed) || closeConfirmed.length === 0) return out;
  const raw = __RL.judgeText(cureUnwrap(judgeText)).text;
  const lines = raw.split('\n');
  for (const c of closeConfirmed) {
    const side = String(c.side || '').toUpperCase() as 'DEFENDER' | 'CHALLENGER';
    const linkNum = Number(String(c.link ?? '').replace(/[^0-9]/g, ''));
    if (!Number.isInteger(linkNum) || linkNum <= 0) continue;
    const prefix = side === 'CHALLENGER' ? `C${linkNum}` : `D${linkNum}`;
    const lineRe =
      side === 'CHALLENGER'
        ? new RegExp(`^\\s*[*_\`]*D\\d+\\s+vs\\.?\\s+${prefix}\\b[^\\n]*:\\s*(?:STANDS|DEFENDER\\s+LINK\\s+BROKEN)\\b`, 'i')
        : new RegExp(`^\\s*[*_\`]*${prefix}\\s+vs\\.?\\s+C\\d+\\b[^\\n]*:\\s*STANDS\\b`, 'i');
    const hit = lines.find(l => lineRe.test(l));
    if (hit) {
      out.push({
        rule: 'E-REVCLOSE',
        side: side === 'CHALLENGER' ? 'CHALLENGER' : 'DEFENDER',
        link: linkNum,
        line: hit.trim(),
        why: `E-REVCLOSE (pkgACX): ${prefix} was confirmed reversed in Closing Statement (${String(c.why || 'closing reversal').slice(0, 140)})`,
      });
    }
  }
  return out;
}

// ============================================================================
// Exact Rev 49 `rechk2024` (`LIB[613, 1562, 2451..2454]`): Pair-Scoped K-RECHK
// ============================================================================

export interface RechkPairFinding {
  id: string | null;
  rule: 'K-CMT' | 'K-F';
  line: string;
  orig: string;
  old: boolean | null;
  why: string;
}

function rechkOne(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isContestedGradeWithoutCommitment(line: string): boolean {
  const m = line.match(
    /^(?:[-\u2022]\s*)?D\d+\s+vs\.?\s+C\d+\b(?:\([^)\n]*\)|[^:\n])*:\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN)\b/i,
  );
  if (!m) return false;
  return !/\bCommitment\s+\d+\b/i.test(line);
}

function forcedLineFault(line: string, rounds: Record<string, string | null | undefined>): string | null {
  if (!/^(?:[-\u2022]\s*)?FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i.test(line)) return null;
  if (!/\bMEANS\b/i.test(line)) return 'FORCED line lacks MEANS';
  if (!/\bANSWER\b/i.test(line)) return 'FORCED line lacks ANSWER';
  if (!/\bFAILS\b/i.test(line)) return 'FORCED line lacks FAILS';
  const rdM = line.match(/\bANSWER\s*\[((?:CR|DR)[1-4])\]\s*:\s*["\u201c]([^"\u201d]{6,})["\u201d]/i);
  if (rdM) {
    const rdTxt = rounds[rdM[1].toUpperCase()];
    if (typeof rdTxt === 'string') {
      const q = oorNormQ(rdM[2]);
      if (q.split(' ').length >= 4 && !oorNormQ(rdTxt).includes(q.slice(0, 180))) {
        return `FORCED ANSWER quote not found verbatim in [${rdM[1].toUpperCase()}]`;
      }
    }
  }
  return null;
}

/**
 * Exact Rev 49 `LIB[613]` `rechk2024(rp, RD)`:
 * inspects `[orig, next, id]` replaced line pairs and flags newly introduced `K-CMT`
 * (contested BROKEN grade naming no `Commitment N`) or `K-F` (`FORCED:` form/quote fault).
 */
export function rechk2024Pairs(
  pairs: Array<[string, string, string?]>,
  rounds: Record<string, string | null | undefined> | null | undefined,
): RechkPairFinding[] {
  const out: RechkPairFinding[] = [];
  const RD = rounds || {};
  const hasRounds = ['CR1', 'CR2', 'CR3', 'CR4', 'DR1', 'DR2', 'DR3', 'DR4'].some(
    k => typeof RD[k] === 'string' && String(RD[k]).trim().length > 0,
  );
  const pairOf = (l: string): string | null => {
    const m = rechkOne(l).match(
      /^(?:[-\u2022]\s*)?FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)/i,
    );
    return m ? `${m[1]} vs ${m[2]}`.toUpperCase() : null;
  };

  for (const [o0, n0, id0] of pairs || []) {
    const O = String(o0 == null ? '' : o0).split('\n').map(rechkOne).filter(Boolean);
    const N = String(n0 == null ? '' : n0).split('\n').map(rechkOne).filter(Boolean);
    const OS = new Set(O);
    for (const l of N) {
      if (OS.has(l) || /^\[AUDIT\b/.test(l)) continue;
      if (isContestedGradeWithoutCommitment(l)) {
        out.push({
          id: id0 || null,
          rule: 'K-CMT',
          line: l,
          orig: O.join(' / '),
          old: O.some(x => isContestedGradeWithoutCommitment(x)),
          why: 'a contested grade line that names no Commitment N',
        });
      }
      const pk = pairOf(l);
      if (pk) {
        if (!hasRounds) {
          out.push({
            id: id0 || null,
            rule: 'K-F',
            line: l,
            orig: O.join(' / '),
            old: null,
            why: 'not re-checked: no rounds',
          });
          continue;
        }
        const fault = forcedLineFault(l, RD);
        if (fault) {
          const oi = O.filter(x => pairOf(x) === pk);
          out.push({
            id: id0 || null,
            rule: 'K-F',
            line: l,
            orig: O.join(' / '),
            old: oi.some(x => forcedLineFault(x, RD) !== null),
            why: fault,
          });
        }
      }
    }
  }
  return out;
}

export function formatRechkAuditTag(seat: string, findings: RechkPairFinding[]): string {
  const fresh = findings.filter(f => f.old === false);
  if (fresh.length === 0) return '';
  return `[AUDIT v39: K-RECHK -- SEAT: ${seat}; NEW: ${fresh.length}; ${fresh
    .slice(0, 6)
    .map(f => `${f.id || 'LINE'} ${f.rule}: ${f.why}`)
    .join(' | ')} ; END]`;
}
