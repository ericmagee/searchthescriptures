import { b7Cure, b7Diff, cureUnwrap, type B7DiffItem, type B7Metadata, type DebateRoundsMap } from './cure.ts';
import {
  evaluateResultDiffersKeep,
  normalizeDashReplyLine,
  sbApply,
  type ParsedReplyEntry,
  type SendBackItemSpec,
} from './sendback.ts';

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
  b7?: Partial<B7Metadata>;
  bns?: boolean;
  why?: string;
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
}

export interface GateCureResult {
  T1: string;
  res: GateCureEvalEntry[];
  late: Array<{ g: string; items: B7DiffItem[] }>;
}

const GATE_PIPE_RE =
  /^(?:[-\u2022>]\s+)?(?:GATE\s*:?\s*)?(?:ITEM\s*)?#?\s*(G\s*\d+)\s*:?\s*\|\|\s*(KEEP\b|CHANGE\s+TO\s*:\s*([\s\S]*?))\s*(?:\|\|\s*([\s\S]*))?$/i;

const FORCED_HEAD_RE = /^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i;

const KF_LINE_RE =
  /^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+\s+vs\.?\s+C\d+)\s*--\s*MEANS\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*:\s*["'\u201c]([\s\S]*?)["'\u201d]\s*--\s*ANSWER\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*:\s*["'\u201c]([\s\S]*?)["'\u201d]\s*--\s*FAILS\s*:\s*["'\u201c]([\s\S]*?)["'\u201d]/i;

const VERSE_REF_RE = /((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:[-\u2013](\d{1,3}))?/;
const L1_PAIR_RE = new RegExp(
  VERSE_REF_RE.source +
    '[^"\\u201c\\u201d\\n\\[]{0,40}?(?:["\\u201c]([^"\\u201c\\u201d]{6,400})["\\u201d]|(?<![A-Za-z])[\'\\u2018](?!s\\b|\\s)((?:[^\'\\u2018\\u2019\\n]|[\'\\u2019](?=[a-z])){6,400}?)[\'\\u2019](?![a-z]))',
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

  for (const l0 of body.split('\n')) {
    const clean = l0.replace(/[*_`]+/g, '').trim();
    if (!clean) continue;
    const dashNorm = normalizeDashReplyLine(clean);
    const l = dashNorm || clean;
    const pm = l.match(GATE_PIPE_RE);
    if (pm) {
      const id = pm[1].replace(/\s+/g, '').toUpperCase();
      if (A[id]) continue;
      const isKeep = /^KEEP\b/i.test(pm[2].trim());
      A[id] = {
        ans: isKeep ? 'KEEP' : 'CHANGE',
        to: isKeep ? '' : trimTail(pm[3] || ''),
        why: trimTail(pm[4] || ''),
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
 * Port of live gateLineFor2024 (LIB[1764..1766]): selects the matching target line from a
 * multi-line gate item's `lines[]` by header/label or ANSWER CHECK verse+round, preventing
 * an ANSWER CHECK replacement from clobbering a CONCEDED LINKS line.
 */
export function gateLineFor(item: { lines?: string[] }, to: string): string {
  const L = item.lines || [];
  if (!L.length) return '';
  const lab = gateLineLabel(to);
  if (lab) {
    const hit = L.find(l => gateLineLabel(l) === lab);
    if (hit) return hit;
  }
  const ac = gateAcKey(to);
  if (ac) {
    const exact = L.find(l => gateAcKey(l)?.full === ac.full);
    if (exact) return exact;
    const byVerse = L.find(l => gateAcKey(l)?.verse === ac.verse);
    if (byVerse) return byVerse;
  }
  return L[0] || '';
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
): GateCureResult {
  const A = gateRead(replyText);
  const gateChanges: SendBackItemSpec[] = [];
  for (const x of gateItems) {
    const a = A[x.gid];
    if (!a) continue;
    if (x.kind === 'RULE K-G4') {
      const fc = gateForcedCheck(x, a, rounds);
      if (fc && fc.cured) {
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
    if (a.ans === 'CHANGE' && a.to) {
      const isForcedAdd = x.kind === 'RULE K-G4' && FORCED_HEAD_RE.test(a.to.trim());
      gateChanges.push({
        sid: x.gid,
        line: gateLineFor(x, a.to),
        rule: 'E-GATE',
        ans: 'CHANGE',
        to: a.to,
        why: a.why,
        ...(isForcedAdd ? { forced_add: true } : {}),
      });
    }
  }

  const appliedRes = sbApply(baseTextT1, gateChanges);
  const appliedSet = new Set(appliedRes.applied);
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

  for (const x of gateItems) {
    const a = A[x.gid];
    if (!a) {
      res.push({ gid: x.gid, key: x.key, cured: false, why: 'no answer to gate item' });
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

    if (x.b7) {
      const others = Object.keys(A)
        .filter(k => k !== x.gid && A[k] && A[k].ans === 'CHANGE' && A[k].to && appliedSet.has(k))
        .map(k => ({ sid: k, to: A[k].to, why: A[k].why }));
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
        res.push({ gid: x.gid, key: x.key, cured: bc.status === 'CURED', why: bc.why });
      }
      continue;
    }

    if (lateMap.has(x.gid)) {
      res.push({
        gid: x.gid,
        key: x.key,
        cured: false,
        why: `gate change introduced new post-gate E-GATE B7 item(s): ${lateMap.get(x.gid)!.map(z => z.key).join(', ')}`,
      });
      continue;
    }

    if (x.kind === 'NOT APPLIED' && a.ans === 'KEEP') {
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

    const ok = appliedSet.has(x.gid);
    res.push({
      gid: x.gid,
      key: x.key,
      cured: ok,
      why: ok ? 'the gate change was applied' : 'the gate change was not applied',
    });
  }

  return {
    T1: T2,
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
  const cln = String(txt || '')
    .replace(
      /--\s*MEETS\s*:[\s\S]*?(?=--\s*(?:WHY\s+IT\s+FAILS|GROUND|POINT|FAILS|RULE|APPLIED|FROM|DECIDES)\b|$)/gi,
      ' ',
    )
    .replace(
      /\b(?:without|rather\s+than|not)\s+(?:assuming|relying\s+on|taking|using|resting\s+on|invoking|appealing\s+to)\b[^.;|\n]{0,160}/gi,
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
    };
    if (kind === 'NOT APPLIED' && ln0) seen.set(ln0, entry);
    out.push(entry);
  }
  return out;
}
