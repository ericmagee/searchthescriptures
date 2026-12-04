import { cureUnwrap } from './cure.ts';
import { __RL } from './rl.ts';

export interface ParsedReplyEntry {
  ans: 'KEEP' | 'CHANGE';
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
  /^(?:[-\u2022>]\s+)?(?:(?:SEND-?BACK)\s*:?\s*)?(?:ITEM\s*)?#?\s*(S\s*\d+)\s*:?\s*\|\|\s*(KEEP\b|CHANGE\s+TO\s*:\s*([\s\S]*?))\s*(?:\|\|\s*([\s\S]*))?$/i;

const COLON_SBC_RE =
  /^SEND-?BACK\s*:?\s*(?:ITEM\s*)?#?\s*S\s*(\d+)\s*:\s*(KEEP|KEPT|CHANGED|CHANGE(?!\s+TO\b))\b(?:\s+AS\s+TO\s+THE\s+COUNT\b)?\s*(?:--|\u2014|\u2013|:)?\s*(.*)$/i;

const STRUCTURAL_FIELD_RE =
  /\s(?:--|\u2014|\u2013)\s*(?=GROUND\s*:|MEANS\s*(?:\[[^\]\n]*\])?\s*:|ANSWER\s*(?:\[[^\]\n]*\])?\s*:|FAILS\s*:|\[L[1-4]\]|\[\s*(?:CR|DR)[1-4]|(?:MEETS|MISSES|FAILS|BROKEN|STANDS|UNDERDETERMINED|WITHDRAWN|FORCED|SPARED|VOID|COUNTED|UNEXHIBITED|CONCEDED|NOT HELD|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN)\b)/g;

/**
 * Port of live gdsDash2024 (pkgGDC, LIB[1754..1756]): converts a dash-delimited
 * SENDBACK/GATE reply line into canonical `||` form without splitting inside the
 * corrected line's structural `--` fields (round tags, MEANS, ANSWER, GROUND, FAILS,
 * layers, or grade words).
 */
export function normalizeDashReplyLine(line: unknown): string | null {
  const s = String(line == null ? '' : line);
  if (/\|\|/.test(s)) return null;
  const m = s.match(
    /^(\s*(?:[-\u2022>]\s+)?(?:(?:SEND-?BACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*[SG]\s*\d+\s*:?)\s*(?:--|\u2014|\u2013|-(?=\s))\s*(KEEP\s*:?|CHANGE(?:\s+TO)?\s*:?)([\s\S]*)$/i,
  );
  if (!m) return null;
  const hd = m[1].replace(/\s+$/, '');
  if (/^KEEP/i.test(m[2])) {
    const w = m[3].replace(/^\s*(?::|--|\u2014|\u2013)\s*/, '').trim();
    return `${hd} || KEEP${w ? ` || ${w}` : ''}`;
  }
  const rtM = m[3].match(
    /^\s*(RETRACTED\s*:[^|\n]*?\bD\d+\s+vs\.?\s+C\d+(?:\s+(?:replacement\s+)?forced(?:\s+line)?)?)\s*(?:--|\u2014|\u2013)\s+([\s\S]+)$/i,
  );
  if (rtM) {
    return `${hd} || CHANGE TO: ${rtM[1].trim()} || ${rtM[2].trim()}`;
  }
  const rest = m[3];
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

  // Pass 1: standard pipe (`||`) and pkgGDC-normalized dash (`--`) lines
  for (const l0 of lines) {
    if (!l0) continue;
    const dashNorm = normalizeDashReplyLine(l0);
    const l = dashNorm || l0;
    const pm = l.match(PIPE_SB_RE);
    if (pm) {
      const id = pm[1].replace(/\s+/g, '').toUpperCase();
      if (A[id]) continue;
      const isKeep = /^KEEP\b/i.test(pm[2].trim());
      A[id] = {
        ans: isKeep ? 'KEEP' : 'CHANGE',
        to: isKeep ? '' : trimJsonTail(pm[3] || ''),
        why: trimJsonTail(pm[4] || ''),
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
    const id = `S${Number(cm[1])}`;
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

const RESULT_TRAILER_RE =
  /(:\s*)(?:BROKEN-\d|PARTIAL-\d|HELD-\d|UNREAD)(,\s*)(DEFENSE STANDING\s+(?:SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED),\s*)?CHALLENGE STANDING\s+(?:SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)(\.?)/i;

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
  const prevTo = new Map<string, string>();
  const applied: string[] = [];
  const issues: SbApplyIssue[] = [];
  let resultLineChanged = false;

  const findLine = (target: string | undefined): string | null => {
    const n = nrm(target);
    if (!n) return null;
    const direct = lines.find(x => nrm(x) === n);
    if (direct !== undefined) return direct;
    for (const [orig, cur] of map.entries()) {
      if (nrm(cur.to) === n) return orig;
    }
    const prior = prevTo.get(n);
    if (prior && map.has(prior) && nrm(map.get(prior)!.to) !== '') return prior;
    return null;
  };

  const ch0 = (changes || []).filter(x => x && x.ans === 'CHANGE');
  const ordered = ch0.filter(x => !x.forced_add).concat(ch0.filter(x => x.forced_add));

  for (const x of ordered) {
    const to = one(String(x.to ?? '').replace(/\\+"/g, '"'))
      .replace(/^["\u201c]+([\s\S]*?)["\u201d]+$/, '$1')
      .trim();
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

    if (map.has(orig)) {
      prevTo.set(nrm(map.get(orig)!.to), orig);
    }
    map.set(orig, { sid: x.sid, to });
    applied.push(x.sid);
    if (/^\s*RESULT\s*:/i.test(to.replace(/[*_`]+/g, '')) || /^\s*RESULT\s*:/i.test(orig.replace(/[*_`]+/g, ''))) {
      resultLineChanged = true;
    }
  }

  let T1 = lines.map(l => (map.has(l) ? map.get(l)!.to : l)).join('\n');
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
