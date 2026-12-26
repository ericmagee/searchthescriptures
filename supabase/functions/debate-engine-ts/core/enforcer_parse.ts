import { withoutStatement } from './enforcer_statements.ts';
import { __RL } from './rl.ts';

export const ENF_RIGHT_WORDS =
  'MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND|RE-EVALUATE|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|DEFENDER WINS|CHALLENGER WINS|DEFENDER|CHALLENGER|NEITHER';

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
      const fl = String(x.flagged_line || '');
      // Wave AQ (`RULE E-PREM` per-premise split): key on (side, premise_num, grade) so
      // two distinct premises on the same side NEVER collapse under bare-ID fan-out.
      const pm = fl.match(/^(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s*\((COUNTED|SPARED|VOID)\)/i);
      if (pm) {
        return `${pm[1].toUpperCase()}|P${pm[2]}|${pm[3].toUpperCase()}`;
      }
      const r = ri12Conceded(fl);
      const spared = r ? r.f.n === 0 : /CONCEDED LINKS\s*:\s*0\b/i.test(fl);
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
  /** All parsed `[L4]` blocks (including both leading `DECIDES [L4]` and trailing `[L4]` when both exist). */
  l4Blocks?: string[];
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
 * Wave AJ (`W-AJ-9`, `WALL-15628 #3`, Run 31 `sol` `S5` `id=85820`) + Wave AJ v3 (`F7`):
 * Detects inline/quoted prose mentions of `[L4]` (e.g. `“a labeled [L4] reading”`, `"a labeled [L4]"`,
 * `this [L4] claim`, `my own [L4] and ...`) while NEVER misreading a structural `[L4]` payload
 * placed after `"as"`, `"the"`, `"of"` (e.g. `"[L3] Luke 1:35 read as [L4] The Holy Ghost ..."`).
 */
export function isInlineProseL4Mention(before: string, after: string): boolean {
  const b = String(before || '');
  const a = String(after || '').trimStart();
  // Wave AM (`A1`): heading lines such as `FLOATING [L4] CHECK:` or `FLOATING [L4]:`
  // are diagnostic section headers, NEVER an `[L4]` inference payload.
  if (/\bFLOATING\s*$/i.test(b) && (a.startsWith(':') || /^CHECK\b/i.test(a))) {
    return true;
  }
  if (a.startsWith(':')) return false;
  if (/(?:^|[\r\n|;:]|--|\u2014|\u2013|(?:^|\s)[-\u2022]\s+|\bDECIDES|\bFROM\s*:?|\bGROUND\s*:?)\s*$/i.test(b)) {
    return false;
  }
  // 1) Inside an unclosed quotation span since the last pipe/newline (`“a labeled [L4] reading”` or `"a labeled [L4]"`)
  const segStart = Math.max(b.lastIndexOf('\n'), b.lastIndexOf('|'));
  const localBefore = segStart >= 0 ? b.slice(segStart + 1) : b;
  const openCurly = (localBefore.match(/\u201c/g) || []).length;
  const closeCurly = (localBefore.match(/\u201d/g) || []).length;
  if (openCurly > closeCurly) return true;
  const straightQuotes = (localBefore.match(/"/g) || []).length;
  if (straightQuotes % 2 === 1) return true;

  // 2) Immediately followed by a prose meta-noun (`[L4] reading`, `[L4] claim`, `[L4] footing`, `[L4] scope`, `[L4] check`, etc.)
  //    Wave AK (`W-AK-1c`, `BUG-R32-1c`): includes `footing|footings|ground|grounds|basis|link|links|scope|check|checks`
  //    so `([L4] footing borrowed from contested Links 6)` and `FLOATING [L4] CHECK:` are never misread as `[L4]`.
  if (
    /^(?:reading|readings|claim|claims|step|steps|inference|inferences|tag|tags|label|labels|layer|layers|line|lines|block|blocks|sentence|sentences|statement|statements|premise|premises|reason|reasons|note|notes|section|sections|marker|markers|gloss|glosses|extension|extensions|point|points|conclusion|conclusions|footing|footings|ground|grounds|basis|link|links|scope|check|checks)\b/i.test(
      a,
    )
  ) {
    return true;
  }

  // 3) Preceded by an explicit meta-adjective (`labeled`, `replacement`, `new`, `revised`, `trimmed`, etc.)
  //    AND followed by end-of-clause punctuation or prose verb/conjunction (`is`, `reads`, `was`, `counts`, etc.)
  if (
    /\b(?:labeled|labelled|named|called|marked|tagged|explicit|own|disputed|claimed|replacement|new|revised|trimmed|tightened|corrected|cured|updated|flagged|original|prior|previous|earlier|old|former|shortened|short|final|same|kept|retained|above|preceding|following|borrowed|overlength|overlong|quoted|stated|written)\s+$/i.test(
      b,
    ) &&
    (!a ||
      /^[.,;:!?)\]\u201d"']|^(?:and|or|nor|but|so|that|which|where|when|while|if|as|of|for|in|into|on|at|to|with|from|by|is|are|was|were|stands?|holds?|fails?|reads?|says?|states?|counts?|measures?|has|have|had|runs?|uses?|joins?|links?|ties?|gives?|remains?|stays?|contains?|carries?|totals?|sits?|equals?|falls?|comes?|fits?|exceeds?|passes?|satisfies?|meets?)\b/i.test(
        a,
      ))
  ) {
    return true;
  }

  // 3b) Wave AM (`R1` / `DEF-AM-5`) + Wave AS (`BUG-R39-1`, Run 39 `qwen4max 90526`):
  //     bare article (`the`, `a`, `an`) immediately before `[L4]` followed by punctuation, an optional
  //     adverb + meta-predicate verb (`The [L4] now sits at 112 chars`, `The [L4] is 113 characters`),
  //     OR a possessive/relative/prepositional/conjunctive continuer (`the [L4] its rows exhibit`,
  //     `the [L4] that rests on ...`, `the [L4] of D6`) is an inline prose mention, NOT a structural
  //     `[L4]` header (never blocks `[L3] ... read as [L4] The Holy Ghost ...`).
  if (
    /\b(?:the|a|an)\s+$/i.test(b) &&
    (!a ||
      /^[.,;:!?)\]\u201d"']|^(?:its|their|his|her|our|my|that|which|of|in|on|from|for|to|with|by|at|as|and|or|but|so)\b|^(?:(?:now|still|also|only|already|currently|just)\s+)?(?:is|are|was|were|reads?|says?|states?|counts?|measures?|totals?|runs?|has|have|had|remains?|stays?|exceeds?|passes?|meets?|falls?|sits?|stands?|holds?|fails?|cannot|can|must|should|does|do|did)\b/i.test(
        a,
      ))
  ) {
    return true;
  }

  // 4) Wave AJ v4 (`R4`, `WALL-15645`): determiner or possessive (`this`, `that`, `these`, `those`,
  //    `its`, `their`, `his`, `her`, `my`, `our`, or possessive `'s`) immediately before `[L4]`
  //    followed by lowercase prose or punctuation (e.g. `that [L4] of the challenger`,
  //    `This [L4] is overstated.`, `Paul's [L4] rests on...`) is an inline prose mention, NOT structural.
  if (
    /(?:\b(?:this|that|these|those|its|their|his|her|my|our)|['\u2019]s)\s+$/i.test(b) &&
    (!a || /^[a-z.,;:!?)\]\u201d"']/.test(a))
  ) {
    return true;
  }

  return false;
}

const L4_STRUCTURAL_TAIL_RE =
  /^[ \t]*(?:$|\r?\n|\||(?:--|\u2014|\u2013)\s*(?:FROM|MEETS|WHY\s+IT\s+FAILS|POINT|GROUND|BASIS|CARRIED\s+BY|FAILS|ANSWER|PRESSED|MEANS|OPEN)\s*:|\[L[1-4]\])/i;

const L4_EXPLICIT_META_TAIL_RE =
  /^[ \t]*(?:(?:\(\s*(?:Commitments?\b|\d+\s*char(?:acter)?s?\b|under\s+\d+\b|<=?\s*\d+\b))|(?:(?:--|\u2014|\u2013)\s*(?:Note\b|Length\b|Trim\b|Replacement\b|Commitments?\b|All\s+previously\b|\d+\s*char(?:acter)?s?\b|under\s+\d+\b))|(?:(?:This|The|My|Its)\s+(?:(?:replacement|new|revised|trimmed|tightened|corrected|cured|updated|shortened|final|rewritten)\s+)?(?:\[L4\]|L4|sentence|inference|line|step|clause)\s+(?:(?:now|still|also|only|already|currently|just)\s+)?(?:is|reads|stays|runs|counts|measures|sits|joins|links|remains|keeps|falls|under|<=))|(?:(?:This|That|It)\s+(?:is\s+a\s+(?:length-only|mechanical|cap-only|format-only|trimmed|shortened)\b|joins\b|links\b|stays\s+(?:under|within)\b|measures\s+\d+|counts\s+\d+|runs\s+\d+|is\s+(?:under|within)\s+\d+|is\s+\d+\s+char))|(?:All\s+previously\s+(?:reported|cited|counted|exhibited)\b)|(?:Premises?\s+\d+\s+remains?\b)|(?:Counts?\s+\d+\s+char)|(?:\d+\s+char(?:acter)?s?\b)|(?:under\s+(?:130|240)\b)|(?:Note\s*:))/i;

/**
 * Wave AM (`A2` + `2C` + `R2` + `DEF-AM-1` + `ADV-7i`): finds the closing boundary of a
 * leading double- or single-quoted `[L4]` segment ONLY when followed by end-of-line, a
 * structural tail (`|`, `-- FROM:`, `[L1..4]`), or explicit meta-commentary (e.g.
 * `"This sentence is under 130 characters"`, `"The replacement [L4] is 113 characters"`,
 * `"Premise 1 remains counted..."`). Strictly preserves embedded verse lead-in quotes
 * (`DECIDES [L4]: "How shall this be...?" Luke 1:34 is present indicative...`) and catches
 * 2-sentence `>130c` overruns (`[L4] "Sentence 1." And furthermore this second sentence...`).
 */
export function extractQuotedL4Prefix(
  clean: string,
  bodyStart: number,
): { inner: string; nextPos: number } | null {
  const quoteCh = clean[bodyStart];
  if (quoteCh !== '"' && quoteCh !== "'") return null;
  const nlIdx = clean.indexOf('\n', bodyStart + 1);
  const lineEnd = nlIdx === -1 ? clean.length : nlIdx;
  const checkClose = (closeIdx: number): { inner: string; nextPos: number } | null => {
    const inner = clean.slice(bodyStart + 1, closeIdx).trim();
    const afterQOnLine = clean.slice(closeIdx + 1, lineEnd);
    const tailAfterPunc = afterQOnLine.replace(/^[.!?]+(?=\s|$)/, '');
    if (!tailAfterPunc.trim()) return { inner, nextPos: closeIdx + 1 };
    if (L4_STRUCTURAL_TAIL_RE.test(tailAfterPunc)) return { inner, nextPos: closeIdx + 1 };
    if ((/[.!?]\s*$/.test(inner) || /^[.!?](?:\s|$)/.test(afterQOnLine)) && /^[ \t]+OPEN\s*:/i.test(tailAfterPunc)) {
      return { inner, nextPos: closeIdx + 1 };
    }
    const innerWords = inner.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length;
    const endsSentence =
      innerWords >= 5 && (/[.!?]\s*$/.test(inner) || /^[.!?](?:\s|$)/.test(afterQOnLine));
    if (endsSentence && L4_EXPLICIT_META_TAIL_RE.test(tailAfterPunc)) {
      return { inner, nextPos: closeIdx + 1 };
    }
    return null;
  };
  if (quoteCh === '"') {
    const closeQ = clean.indexOf('"', bodyStart + 1);
    if (closeQ === -1 || closeQ >= lineEnd) return null;
    return checkClose(closeQ);
  }
  for (let i = bodyStart + 1; i < lineEnd; i++) {
    if (clean[i] !== "'") continue;
    const prevAlpha = i > bodyStart + 1 && /[A-Za-z]/.test(clean[i - 1]);
    const nextAlpha = i + 1 < lineEnd && /[A-Za-z]/.test(clean[i + 1]);
    if (prevAlpha && nextAlpha) continue;
    const hit = checkClose(i);
    if (hit) return hit;
  }
  return null;
}

/**
 * Wave AM (`A2` + `2C` + `R2` + `DEF-AM-1` + `ADV-7i`): trims outer quotes and explicit trailing
 * meta-commentary from a leading quoted `[L4]` segment while preserving embedded lead-in quotes
 * and multi-sentence `[L4]` overruns.
 */
export function trimQuotedL4Segment(rawSeg: string): string {
  const s = String(rawSeg || '')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .trim();
  const extracted = extractQuotedL4Prefix(s, 0);
  if (extracted) return extracted.inner;
  return s;
}

/**
 * Splits a (normalized) four-layer Enforcer or judge reason into its `[L1]`..`[L4]` segments.
 * Handles canonical order (`[L1]->[L2]->[L3]->[L4]`), arbitrary orderings (`[L1]->[L4]->[L3]`),
 * and Commitment 13 leading-`[L4]` order (`DECIDES [L4]: ... -- FROM: [L1] ... | [L3] ...`)
 * while distinguishing real layer block tags from inline prose back-references (e.g.
 * `"The [L1] witness ... while [L3] ..."` or `"Comparing [L1] with [L3]"`) and stopping `[L1]`
 * at pipe boundaries (`|` / `||`) so post-pipe explanation prose cannot bleed verses into `[L1]`
 * (`Wave AD v1 / D1 / BUG-TS25-1A / DEF-WAD1-3`).
 */
export function parseFourLayerWhy(why: unknown): FourLayerWhy {
  const sWithNl = withoutStatement(String(why == null ? '' : why))
    .replace(/(?:\*\*|__|`)+\s*(\[\s*L[1-4]\s*\])\s*(?:\*\*|__|`)*/gi, '$1')
    .replace(/(\[\s*L[1-4]\s*\])\s*(?:\*\*|__|`)+/gi, '$1')
    .replace(/\[\s*L\s*([1-4])\s*\]/gi, '[L$1]');
  const s = normalizeFourLayerWhy(sWithNl);
  const out: FourLayerWhy = { l1: null, l2: [], l3: [], l4: null };
  if (!s) return out;
  const tagRe = /\[L([1-4])\]/g;
  const rawNewlineBefore: boolean[] = [];
  let rm: RegExpExecArray | null;
  while ((rm = tagRe.exec(sWithNl)) !== null) {
    rawNewlineBefore.push(/\r?\n[ \t]*$/.test(sWithNl.slice(0, rm.index)));
  }
  tagRe.lastIndex = 0;
  const allHits: Array<{ n: number; start: number; end: number; nlBefore: boolean }> = [];
  let m: RegExpExecArray | null;
  let occ = 0;
  while ((m = tagRe.exec(s)) !== null) {
    allHits.push({ n: Number(m[1]), start: m.index, end: m.index + m[0].length, nlBefore: Boolean(rawNewlineBefore[occ]) });
    occ++;
  }
  const structuralBeforeRe = /(?:^|[\r\n|;:]|--|\u2014|\u2013|(?:^|\s)[-\u2022]\s+|\bDECIDES|\bFROM\s*:?|\bGROUND\s*:?)\s*$/i;
  const clauseCommaBeforeRe = /(?:,\s*(?:and\s+)?|[.?!]["'\u201d\u2019\)]*\s+|\b(?:support|supports|supporting|ground|grounds|grounding)\s+)$/i;
  const bookRefHeadRe = /^(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+/;
  const quotedSoonRe = /^[^|\r\n]{0,80}["\u201c][^"\u201c\u201d]{3,}["\u201d]/;
  const isBlockLayerTag = (h: { n: number; start: number; end: number }): boolean => {
    const before = s.slice(0, h.start);
    const after = s.slice(h.end).trimStart();
    if (!after || /^[,.)\]]/.test(after)) return false;
    if (h.n === 4 && /\bFLOATING\s*$/i.test(before) && (after.startsWith(':') || /^CHECK\b/i.test(after))) {
      return false;
    }
    if (structuralBeforeRe.test(before)) return true;
    if (after.startsWith(':')) return true;
    if (h.n === 1 || h.n === 3) {
      return bookRefHeadRe.test(after) && (clauseCommaBeforeRe.test(before) || quotedSoonRe.test(after));
    }
    if (h.n === 2) {
      return clauseCommaBeforeRe.test(before) || /^[^|\r\n]{0,60}\b[GH]\d{1,5}\b/i.test(after);
    }
    if (isInlineProseL4Mention(before, after)) return false;
    return !/\[L[1-4]\]\s*$/i.test(before) && !/\b(?:missing|lacks?|absent|no|without|requires?)\s*$/i.test(before);
  };
  // Wave AH (`v0.44.0`, Run 29 `qwen4max 84948..84959`): once `[L4]` has started AFTER canonical
  // `[L1]` and `[L3]` are already captured, NEVER terminate `[L4]` on an inline `[L1]`/`[L2]`/`[L3]`
  // back-reference (e.g. `in [L1] Matthew 1:20 ... while [L3] Matthew 1:16 ...`) unless preceded by
  // a structural section break (`\n`, `|`, `||`, or `-- FROM` / `FROM:`).
  const l4StructuralBreakBeforeRe = /(?:\||(?:--|\u2014|\u2013)\s*FROM\b|\bFROM\s*:)\s*$/i;
  const trailingC13SubfieldRe = /(?:--|\u2014|\u2013)\s*(?:WHY\s+IT\s+FAILS|MEETS|OPEN)\s*:[^|\r\n]*$/i;
  const hits: Array<{ n: number; start: number; end: number; nlBefore: boolean }> = [];
  let seenL1 = false;
  let seenL3 = false;
  let inPostCanonicalL4 = false;
  for (const h of allHits) {
    if (!isBlockLayerTag(h)) continue;
    const before = s.slice(0, h.start);
    // Wave AS (`BUG-R39-1`): once a canonical `[L4]` block has been captured after `[L1]`+`[L3]`,
    // never spawn a fake second `[L4]` block from prose inside trailing Commitment 13 subfields
    // (`-- WHY IT FAILS:`, `-- MEETS:`, `-- OPEN:`) on the same line.
    if (inPostCanonicalL4 && h.n === 4 && !h.nlBefore && trailingC13SubfieldRe.test(before)) {
      continue;
    }
    if (inPostCanonicalL4 && h.n >= 1 && h.n <= 3) {
      if (!h.nlBefore && !l4StructuralBreakBeforeRe.test(before)) {
        continue;
      }
      inPostCanonicalL4 = false;
    }
    hits.push(h);
    if (h.n === 1) seenL1 = true;
    else if (h.n === 3) seenL3 = true;
    else if (h.n === 4 && seenL1 && seenL3) inPostCanonicalL4 = true;
  }
  const hasQuotedSpan = (seg: string): boolean =>
    /["\u201c][^"\u201c\u201d]{3,}["\u201d]/.test(seg);
  // Wave AE v3 (`BUG-TS26-1`, `WALL-15548` Item 4) + Wave AG (`#3237` `qwen4max 84153`): terminate
  // `[L1]`, `[L2]`, and `[L3]` at Commitment 13 structured field delimiters (`-- MEETS:`,
  // `-- WHY IT FAILS:`, `-- MEANS:`, `-- ANSWER:`, `-- POINT:`, `-- GROUND:`, `-- FROM:`,
  // `-- DECIDES`, `||`), debater round-citation clauses (`defender [CR3]`, `challenger [DR3]`),
  // AND single pipe `|` so debater prose quotes never bleed into `[L1]`/`[L2]`/`[L3]` verification.
  // Negative lookbehind `(?<!:)` preserves Strong's `:--` gloss delimiters.
  const c13FieldStopNoRoundRe =
    /(?:(?<!:)\s+(?:--|\u2014|\u2013)\s*(?:MEETS|WHY\s+IT\s+FAILS|MEANS|ANSWER|POINT|GROUND|FROM|OPEN)\s*:|(?<=[.!?])\s+OPEN\s*:|(?<!:)\s+(?:--|\u2014|\u2013)\s*DECIDES\b|\|\||\[\s*LINKS\s*\])/i;
  const c13FieldStopRe =
    /(?:(?<!:)\s+(?:--|\u2014|\u2013)\s*(?:MEETS|WHY\s+IT\s+FAILS|MEANS|ANSWER|POINT|GROUND|FROM|OPEN)\s*:|(?<=[.!?])\s+OPEN\s*:|(?<!:)\s+(?:--|\u2014|\u2013)\s*DECIDES\b|\|\||\[\s*LINKS\s*\]|(?:(?<!:)\s+(?:--|\u2014|\u2013)\s*|\s+)\b(?:defender|challenger)\s+\[(?:CR|DR)[1-4]\])/i;
  let leadingL4: string | null = null;
  const l4Blocks: string[] = [];
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    let stop = i + 1 < hits.length ? hits[i + 1].start : s.length;
    if (h.n === 1) {
      // Wave AG (`#3237` `opus 84418`/`84426`): ALWAYS stop `[L1]` at ANY subsequent `[L2]`/`[L3]`/`[L4]`
      // tag (even an inline unquoted `read with [L3] Luke 2:4.`) unless preceded by a missing/lacks negation.
      const nextRawTag = allHits.find(
        x =>
          x.start >= h.end &&
          x.start < stop &&
          x.n >= 2 &&
          !/\b(?:missing|lacks?|absent|no|without|requires?)\s*$/i.test(s.slice(h.end, x.start)),
      );
      if (nextRawTag) stop = nextRawTag.start;
    }
    const segSlice = s.slice(h.end, stop);
    const stopRe =
      h.n === 1 && /^[\s:|;,-]*NO\s+VERSE\b/i.test(segSlice)
        ? c13FieldStopNoRoundRe
        : c13FieldStopRe;
    const fieldMatch = stopRe.exec(segSlice);
    if (fieldMatch && h.end + fieldMatch.index < stop) {
      stop = h.end + fieldMatch.index;
    }
    if (h.n === 1 || h.n === 2 || h.n === 4) {
      const pipeIdx = s.indexOf('|', h.end);
      if (pipeIdx !== -1 && pipeIdx < stop) stop = pipeIdx;
    }
    const rawSeg = s.slice(h.end, stop);
    if (h.n === 3 && rawSeg.includes('|')) {
      // Wave AF (`BUG-R27-4L-1`): when an Enforcer separates multiple `[L3]` verses with single
      // pipes (`[L3] Acts 2:30 "..." | Luke 2:4 "..." | Matthew 1:18 "..."`), retain every
      // pipe-delimited segment that begins with a canonical `Book Ch:V` ref + quote, while STILL
      // stopping immediately at any non-verse pipe segment (`| trailing note`, `| The timing sense...`,
      // preserving `BUG-TS26-1`).
      const parts = rawSeg.split('|');
      for (let pi = 0; pi < parts.length; pi++) {
        const pClean = parts[pi]
          .replace(/^[\s:|;,-]+/, '')
          .replace(/[\s|;,]+$/, '')
          .trim();
        if (!pClean) {
          if (pi > 0) break;
          continue;
        }
        if (pi > 0 && !(bookRefHeadRe.test(pClean) && hasQuotedSpan(pClean))) {
          break;
        }
        out.l3.push(pClean);
      }
      continue;
    }
    const segRaw = (h.n === 4
      ? rawSeg.replace(/\s*(?:--|\u2014|\u2013)\s*FROM\s*:?\s*$/i, '')
      : rawSeg
    )
      .replace(/^[\s:|;,-]+/, '')
      .replace(/[\s|;,]+$/, '')
      .trim();
    const seg = h.n === 4 ? trimQuotedL4Segment(segRaw) : segRaw;
    if (!seg) continue;
    if (h.n === 1) {
      if (out.l1 === null) out.l1 = seg;
      else if (!hasQuotedSpan(out.l1) && hasQuotedSpan(seg)) out.l1 = seg;
    } else if (h.n === 2) {
      out.l2.push(seg);
    } else if (h.n === 3) {
      out.l3.push(seg);
    } else if (h.n === 4) {
      l4Blocks.push(seg);
      const hasLaterEvidence =
        out.l1 === null && hits.slice(i + 1).some(x => x.n === 1 || x.n === 2 || x.n === 3);
      if (hasLaterEvidence) {
        if (leadingL4 === null) leadingL4 = seg;
      } else if (out.l4 === null) {
        out.l4 = seg;
      }
    }
  }
  if (out.l4 === null && leadingL4 !== null) {
    out.l4 = leadingL4;
  }
  if (l4Blocks.length > 0) {
    out.l4Blocks = l4Blocks;
  }
  return out;
}
