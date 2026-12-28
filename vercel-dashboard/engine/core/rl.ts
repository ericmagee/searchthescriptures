// Pure port of Shared Library __RL (Judge/Round/Reply line parser).
// Strict Rulings 382/383 isolation: zero corpus, sight, conclusion, or guard text.

export const SEP = '(?:--|\\u2014|\\u2013)';
export const PAIR = '(D\\d+)\\s+[vV][sS]\\.?\\s+(C\\d+)';
export const RND = '\\[{0,2}\\s*((?:CR|DR)[1-4]|(?:Defender|Challenger)\\s*R(?:ound)?\\s*[1-4])\\s*\\]{0,2}';
export const TAG = '\\(\\s*[Cc]ommitment\\s+(\\d+)\\s*\\)';
export const COL_GRADE = 'DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN';
export const RES_TAG = 'BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|PARTIAL-3|HELD-1';
export const STAND = 'SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNPROVEN|FORFEIT(?:ED)?';

export const ORDER = [
  'REPLY', 'FORCED', 'CORRECTED RESULT', 'CORRECTED COUNT', 'CORRECTED STANDING',
  'RETRACTED', 'NOT PRESSED', 'PRESSED', 'COLLISION', 'ANSWER CHECK', 'KEYSTONE',
  'RESULT', 'CLAUSE', 'STANDING', 'CONCEDED', 'PREMISE', 'RULING', 'RULING PART',
  'CHAIN MARK', 'LINK STATE', 'CITATION CHECK', 'OUT-OF-ROUND', 'STATEMENT', 'SHORT', 'HEADING',
] as const;

export const RESTATABLE = [
  'COLLISION', 'FORCED', 'ANSWER CHECK', 'KEYSTONE', 'STANDING', 'CONCEDED', 'RESULT', 'LINK STATE',
] as const;

function rndNorm(x: string): string {
  const u = String(x).toUpperCase().replace(/\s+/g, '');
  const w = u.match(/^(DEFENDER|CHALLENGER)R(?:OUND)?(\d)$/);
  return w ? (w[1] === 'DEFENDER' ? 'CR' : 'DR') + w[2] : u;
}

function s0(x: unknown): string {
  return typeof x === 'string' ? x : JSON.stringify(x);
}

export function unescapeOnce(t0: unknown): string {
  let t = String(t0 == null ? '' : t0);
  if (!/\n/.test(t) && /\\n/.test(t)) t = t.replace(/\\n/g, '\n');
  return t.replace(/\\"/g, '"');
}

export function judgeText(raw: unknown): { text: string; src: 'json' | 'json-malformed' | 'plain' } {
  const s = String(raw == null ? '' : s0(raw));
  const a = s.indexOf('{');
  if (a >= 0 && /"reason(?:ing)?"\s*:/.test(s)) {
    try {
      const o = JSON.parse(s.slice(a, s.lastIndexOf('}') + 1)) as Record<string, unknown>;
      if (o && typeof o.reasoning === 'string') return { text: o.reasoning, src: 'json' };
      if (o && typeof o.reason === 'string') return { text: o.reason, src: 'json' };
    } catch { /* fall through to malformed fallback */ }
    const m = s.slice(a).match(/"reason(?:ing)?"\s*:\s*"([\s\S]*)"\s*\}/);
    if (m) {
      return {
        text: m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\'),
        src: 'json-malformed',
      };
    }
  }
  const i = s.indexOf('\n\n[AUDIT');
  return { text: unescapeOnce(i < 0 ? s : s.slice(0, i)), src: 'plain' };
}

export function normLine(l: unknown): string {
  return String(l == null ? '' : l)
    .replace(/\\+/g, '')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-\u2022>]|\d+[.)])\s*/, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function quoteAt(s: string, next?: string): { q: string; rest: string } | null {
  const m = s.match(/^\s*:?\s*(["\u201c'])/);
  if (!m) return null;
  const body = s.slice(m[0].length);
  let sep = -1;
  if (next) {
    const k = body.search(new RegExp('\\s' + SEP + '\\s*' + next + '\\b', 'i'));
    if (k >= 0) sep = k;
  }
  if (sep < 0) sep = body.search(new RegExp('\\s' + SEP + '\\s'));
  const seg = sep < 0 ? body : body.slice(0, sep);
  const close = Math.max(seg.lastIndexOf('"'), seg.lastIndexOf('\u201d'), m[1] === "'" ? seg.lastIndexOf("'") : -1);
  if (close < 0) return null;
  return { q: seg.slice(0, close), rest: body.slice(close + 1) };
}

type ParserFn = (s: string) => Record<string, unknown> | null;

const P: Record<string, ParserFn> = {};

P.FORCED = s => {
  const m = s.match(new RegExp('^FORCED\\s*(?:' + TAG + ')?\\s*:\\s*' + PAIR + '(?:\\s*' + TAG.replace('(\\d+)', '(\\d+)') + ')?\\s*' + SEP + '\\s*MEANS\\s*' + RND + '\\s*:?', 'i'));
  if (!m) return null;
  const f: Record<string, unknown> = { tag: m[1] ? +m[1] : (m[4] ? +m[4] : null), pair: m[2] + ' vs ' + m[3], meansRound: rndNorm(m[5]) };
  let r = s.slice(m[0].length);
  let q = quoteAt(r, 'ANSWER');
  if (!q) return { why: 'FORCED: MEANS has no quotation', code: 'FORCED_MEANS_HAS_NO_QUOTATION' };
  f.means = q.q;
  r = q.rest.replace(/^\s*\([^\n]*?\)/, '');
  let a = r.match(new RegExp('^\\s*' + SEP + '\\s*ANSWER\\s*' + RND + '\\s*:?', 'i'));
  if (!a) return { why: 'FORCED: no ANSWER <round> after MEANS', code: 'FORCED_NO_ANSWER_ROUND_AFTER_MEANS' };
  f.answerRound = rndNorm(a[1]);
  r = r.slice(a[0].length);
  q = quoteAt(r, 'FAILS');
  if (!q) return { why: 'FORCED: ANSWER has no quotation', code: 'FORCED_ANSWER_HAS_NO_QUOTATION' };
  f.answer = q.q;
  r = q.rest.replace(/^\s*\([^\n]*?\)/, '');
  a = r.match(new RegExp('^\\s*' + SEP + '\\s*FAILS\\s*:?', 'i'));
  if (!a) return { why: 'FORCED: no FAILS after ANSWER', code: 'FORCED_NO_FAILS_AFTER_ANSWER' };
  r = r.slice(a[0].length);
  q = quoteAt(r);
  if (!q) return { why: 'FORCED: FAILS has no quotation', code: 'FORCED_FAILS_HAS_NO_QUOTATION' };
  f.fails = q.q;
  f.tail = q.rest.trim();
  f.breaks = String(f.meansRound).startsWith('CR') ? 'CHALLENGER' : 'DEFENDER';
  return f;
};

P.COLLISION = s => {
  const m = s.match(new RegExp('^(RESTATED\\s*:\\s*)?(P\\d+\\s*[:.)-]?\\s*)?' + PAIR + '\\b'));
  if (!m) return null;
  const hasPointPrefix = Boolean(m[2]);
  let r = s.slice(m[0].length);
  const f: Record<string, unknown> = { restated: !!m[1], pair: m[3] + ' vs ' + m[4] };
  const v = r.match(/^\s*\(([^)\n]*)\)/);
  if (v) { f.verse = v[1].trim(); r = r.slice(v[0].length); }
  const c = r.match(/^[^:\n(]*:/);
  if (!c) return hasPointPrefix ? null : { why: 'COLLISION: no ":" after the pair (CP2)', code: 'COLLISION_NO_COLON_AFTER_THE_PAIR_CP2' };
  const pre = c[0].slice(0, -1).trim();
  if (pre) f.text = pre;
  r = r.slice(c[0].length);
  const g = r.match(new RegExp('^\\s*(' + COL_GRADE + ')\\b'));
  if (!g) {
    if (hasPointPrefix) return null;
    const lc = r.match(new RegExp('^\\s*(' + COL_GRADE + ')\\b', 'i'));
    return lc ? { why: 'COLLISION: grade word not upper case (CP2)', code: 'COLLISION_GRADE_NOT_UPPER_CASE_CP2' } : { why: 'COLLISION: no grade word after ":"', code: 'COLLISION_NO_GRADE_WORD' };
  }
  f.grade = g[1];
  r = r.slice(g[0].length);
  const t = r.match(new RegExp('^\\s*' + TAG));
  if (t) { f.tag = +t[1]; r = r.slice(t[0].length); }
  const gi = r.search(/\bGROUND\s*:/i);
  if (gi >= 0) {
    f.ground = r.slice(gi).replace(/^GROUND\s*:\s*/i, '').trim();
    r = r.slice(0, gi);
  }
  f.reason = r.replace(new RegExp('^\\s*' + SEP + '\\s*'), '').replace(new RegExp('\\s*' + SEP + '\\s*$'), '').trim();
  return f;
};

P['ANSWER CHECK'] = s => {
  const m = s.match(new RegExp('^ANSWER CHECK\\s*:\\s*(.+?)\\s*' + SEP + '\\s*(?:(\\[[^\\]\\n]*\\](?:\\s*(?:[,/;]|and)\\s*\\[[^\\]\\n]*\\])*)|((?:CR|DR)[1-4](?:\\s*[,/;]\\s*(?:CR|DR)[1-4])*))\\s*' + SEP + '\\s*', 'i'));
  if (!m) return /^ANSWER CHECK\s*:/i.test(s) ? { why: 'ANSWER CHECK: no <verse> -- <round> head', code: 'ANSWER_CHECK_NO_VERSE_ROUND_HEAD' } : null;
  const rr = (m[2] != null ? m[2].replace(/\]\s*(?:[,/;]|and)\s*\[/gi, ', ').replace(/^\[|\]$/g, '') : m[3]).trim();
  const rounds: string[] = [];
  for (const x of rr.split(/\s*[,/;]\s*|\s+and\s+/i)) {
    let y = x.trim().toUpperCase();
    const w = y.match(/^(DEFENDER|CHALLENGER)\s*R(?:OUND)?\s*(\d)$/);
    if (w) y = (w[1] === 'DEFENDER' ? 'CR' : 'DR') + w[2];
    if (/^(CR|DR)[1-4]$/.test(y)) rounds.push(y);
  }
  const f: Record<string, unknown> = { verse: m[1].trim(), roundRaw: rr, rounds };
  if (!rounds.length) f.roundNone = true;
  let r = s.slice(m[0].length);
  const fld = (k: string): string | undefined => {
    const a = r.match(new RegExp('^' + k + '\\s*:?', 'i'));
    if (!a) return undefined;
    r = r.slice(a[0].length);
    const q = quoteAt(r, k === 'MEANS' ? 'ANSWER' : '(?:MEETS|MISSES|FAILS|UNPROVEN)');
    let v: string;
    if (q) {
      v = q.q;
      const t = q.rest.search(new RegExp('\\s' + SEP + '\\s'));
      f[k.toLowerCase() + 'Note'] = (t < 0 ? q.rest : q.rest.slice(0, t)).trim() || undefined;
      r = t < 0 ? '' : q.rest.slice(t);
    } else {
      const t = r.search(new RegExp('\\s' + SEP + '\\s'));
      v = (t < 0 ? r : r.slice(0, t)).trim();
      f[k.toLowerCase() + 'Bare'] = true;
      r = t < 0 ? '' : r.slice(t);
    }
    r = r.replace(new RegExp('^\\s*' + SEP + '\\s*'), '');
    return v;
  };
  const __up = r.match(new RegExp('^UNPROVEN\\b[^\\n]*?\\s*' + SEP + '\\s*(?=MEANS\\b)', 'i'));
  if (__up) {
    f.unprovenPrefix = true;
    r = r.slice(__up[0].length);
  }
  const mv = fld('MEANS'); if (mv !== undefined) f.means = mv;
  const av = fld('ANSWER'); if (av !== undefined) f.answer = av;
  const g = r.match(/^(MEETS|MISSES|FAILS|UNPROVEN)\b/);
  if (!g) {
    const lc = r.match(/^(MEETS|MISSES|FAILS|UNPROVEN)\b/i);
    return lc ? { why: 'ANSWER CHECK: grade word not upper case', code: 'ANSWER_CHECK_GRADE_NOT_UPPER_CASE' } : { why: 'ANSWER CHECK: no MEETS, MISSES, FAILS or UNPROVEN after the answer', code: 'ANSWER_CHECK_NO_GRADE_WORD' };
  }
  f.grade = g[1];
  f.gradeRead = g[1] === 'FAILS' ? 'MISSES' : g[1];
  r = r.slice(g[0].length);
  const t = r.match(new RegExp('^\\s*' + TAG));
  if (t) { f.tag = +t[1]; r = r.slice(t[0].length); }
  f.tail = r.replace(new RegExp('^\\s*' + SEP + '\\s*'), '').trim();
  return f;
};

P.KEYSTONE = s => {
  const m = s.match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)?\s*(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|CONCEDED)\b/i);
  if (!m) return /^KEYSTONE\s*:/i.test(s) ? { why: 'KEYSTONE: no D<i> and STANDS, BROKEN, WITHDRAWN or CONCEDED', code: 'KEYSTONE_NO_D_I_AND_STANDS_BROKEN_OR_WITHDRAWN' } : null;
  const r = s.slice(m[0].length);
  const rawG = m[2].toUpperCase().replace(/\s+/g, ' ');
  const normG = rawG === 'HELD' || rawG === 'NOT CHALLENGED' || rawG === 'CHALLENGED, NOT BROKEN' ? 'STANDS' : rawG;
  return { link: m[1], grade: normG, tag: m[3] ? +m[3] : null, reason: r.replace(new RegExp('^\\s*' + SEP + '\\s*'), '').trim(), derived: /derived by the engine/i.test(r) };
};

P.RESULT = s => {
  const m = s.match(/^RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/);
  if (!m) return /^RESULT\s*:/i.test(s) ? { why: 'RESULT: no DEFENDER WINS, CHALLENGER WINS or UNDERDETERMINED', code: 'RESULT_NO_DEFENDER_WINS_CHALLENGER_WINS_OR_UNDERDETERMINED' } : null;
  return { result: m[1], reason: s.slice(m[0].length).replace(new RegExp('^\\s*' + SEP + '\\s*'), '').trim() };
};

P['CORRECTED RESULT'] = s => {
  const m = s.match(new RegExp('^CORRECTED RESULT\\s*:\\s*(' + RES_TAG + ')(?:\\s*(?:--|\\u2014|\\u2013|:|;|,|\\()([\\s\\S]*))?$', 'i'));
  if (!m) return /^CORRECTED RESULT\s*:/i.test(s) ? { why: 'CORRECTED RESULT: no tag', code: 'CORRECTED_RESULT_NO_TAG' } : null;
  return { tag: m[1].toUpperCase(), reason: (m[2] || '').trim() };
};

P['CORRECTED COUNT'] = s => {
  const m = s.match(/^CORRECTED COUNT\s*:\s*(DEFENDER|CHALLENGER)\s+(\d+)/i);
  return m ? { side: m[1].toUpperCase(), n: +m[2] } : (/^CORRECTED COUNT\s*:/i.test(s) ? { why: 'CORRECTED COUNT: no <SIDE> <n>', code: 'CORRECTED_COUNT_NO_SIDE_N' } : null);
};

P['CORRECTED STANDING'] = s => {
  const m = s.match(new RegExp('^CORRECTED STANDING\\s*:\\s*(DEFENDER|CHALLENGER)\\s+(' + STAND + ')', 'i'));
  return m ? { side: m[1].toUpperCase(), standing: m[2].toUpperCase() } : (/^CORRECTED STANDING\s*:/i.test(s) ? { why: 'CORRECTED STANDING: no <SIDE> <standing>', code: 'CORRECTED_STANDING_NO_SIDE_STANDING' } : null);
};

P.RETRACTED = s => {
  const m = s.match(
    new RegExp(
      '^RETRACTED\\s*:\\s*(?:K-[A-Z0-9-]+\\s+)?(?:(?:REPLACEMENT\\s+)?FORCED(?:\\s+LINE)?(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:?\\s*)?' +
        PAIR +
        '(?:\\s+(?:REPLACEMENT\\s+)?FORCED(?:\\s+LINE)?)?\\.?',
      'i',
    ),
  );
  return m
    ? {
        pair: m[1].toUpperCase() + ' vs ' + m[2].toUpperCase(),
        reason: s
          .slice(m[0].length)
          .replace(new RegExp('^\\s*(?:' + SEP + '|:)\\s*'), '')
          .trim(),
      }
    : /^RETRACTED\s*:/i.test(s)
      ? { why: 'RETRACTED: no pair', code: 'RETRACTED_NO_PAIR' }
      : null;
};

P['NOT PRESSED'] = s => {
  const m = s.match(/^NOT PRESSED\s*:\s*(.+?)(?:\s*(?:--|\u2014|\u2013)\s*(.*))?$/i);
  return m ? { verse: m[1].trim(), reason: (m[2] || '').trim() } : null;
};

P.PRESSED = s => {
  if (!/^PRESSED\s*:/i.test(s)) return null;
  const r = s.replace(/^PRESSED\s*:\s*/i, '');
  const p = r.match(new RegExp('^' + PAIR + '\\s*\\|\\s*\\[((?:CR|DR)[1-4])\\]\\s*\\|\\s*["\\u201c](.+)["\\u201d]$', 'i'));
  if (p) return { kind: 'cure', sep: '|', pair: p[1] + ' vs ' + p[2], round: p[3].toUpperCase(), quote: p[4] };
  let m = r.match(new RegExp('^' + PAIR + '\\s*' + SEP + '\\s*' + RND + '\\s*' + SEP + '\\s*'));
  if (m) { const q = quoteAt(r.slice(m[0].length)); return { kind: 'cure', pair: m[1] + ' vs ' + m[2], round: m[3].toUpperCase(), quote: q ? q.q : null }; }
  m = r.match(new RegExp('^(.+?)\\s*' + SEP + '\\s*' + RND + '\\s*' + SEP + '\\s*'));
  if (m) {
    const q = quoteAt(r.slice(m[0].length));
    const st = q ? (q.rest.match(new RegExp('^\\s*' + SEP + '\\s*(UNANSWERED|ANSWERED IN\\s*' + RND + ')')) || []) : [];
    return { kind: 'ledger', verse: m[1].trim(), round: m[2].toUpperCase(), quote: q ? q.q : null, state: st[1] ? (st[1].startsWith('UNANSWERED') ? 'UNANSWERED' : 'ANSWERED') : null, answeredIn: st[2] ? st[2].toUpperCase() : null };
  }
  return { kind: 'other', text: r };
};

P.STANDING = s => {
  const m = s.match(new RegExp('^(DEFENSE|CHALLENGE) STANDING\\s*:\\s*(' + STAND + ')\\b', 'i'));
  if (!m) return /^(DEFENSE|CHALLENGE) STANDING\s*:/i.test(s) ? { why: 'STANDING: no standing word', code: 'STANDING_NO_STANDING_WORD' } : null;
  const L = s.match(/\bL\s*=\s*(\d+)/i), c = s.match(/\bc\s*=\s*(\d+)/i);
  return { side: m[1].toUpperCase(), standing: m[2].toUpperCase(), L: L ? +L[1] : null, c: c ? +c[1] : null };
};

P.CONCEDED = s => {
  const m = s.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:\s*(\d+)\b/i);
  if (!m) return /^(CHALLENGER )?CONCEDED LINKS\s*:/i.test(s) ? { why: 'CONCEDED: no count', code: 'CONCEDED_NO_COUNT' } : null;
  const ent = [...s.slice(m[0].length).matchAll(/premise\s+(\d+)\s+(?:is\s+)?(UNEXHIBITED|CONCEDED|VOID|SPARED)/gi)].map(x => ({ premise: +x[1], state: x[2].toUpperCase() }));
  return { side: /^CHALLENGER/i.test(m[1]) ? 'CHALLENGER' : 'DEFENDER', n: +m[2], entries: ent };
};

P.CLAUSE = s => {
  const m = s.match(/^CLAUSE\s*:\s*(BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|PARTIAL-3|HELD-1)?/i);
  if (!m) return null;
  const g = (k: string) => { const x = s.match(new RegExp('\\b' + k + '\\s*=\\s*(\\d+)', 'i')); return x ? +x[1] : null; };
  return { tag: m[1] ? m[1].toUpperCase() : null, n: g('n'), w: g('w'), k: g('k') };
};

P.RULING = s => {
  const m = s.match(new RegExp('^RULING\\s*(?:' + SEP + '|:)\\s*(.+?)\\s*' + SEP + '\\s*(.+)$', 'i'));
  return m ? { subject: m[1].trim(), grade: m[2].trim() } : (/^RULING\b/i.test(s) ? { why: 'RULING: no subject and grade', code: 'RULING_NO_SUBJECT_AND_GRADE' } : null);
};

P['OUT-OF-ROUND'] = s => {
  const m = s.match(/^(DEFENDER|CHALLENGER)\s*\|\s*\[?\s*((?:CR|DR)\d)\s*\]?\s*\|\s*(.*)$/i);
  if (!m) return null;
  const t = m[3].match(/\s*(?:--\s*)?(COUNTED|TOUCHES NO LINK)\b\s*(?:--\s*)?(.*)$/);
  let sen = (t ? m[3].slice(0, t.index) : m[3]).trim();
  let why = t ? t[2].trim() : '';
  if (!t) {
    const d = sen.match(/\s+(?:--|\u2014|\u2013)\s+/);
    if (d && d.index != null) { why = sen.slice(d.index + d[0].length).trim(); sen = sen.slice(0, d.index).trim(); }
  }
  return { side: m[1].toUpperCase(), round: m[2].toUpperCase(), sentence: sen, tag: t ? t[1] : null, why };
};

P.STATEMENT = s => {
  const m = s.match(/^(STATEMENT|RESPONSE)\s*:\s*(.*)$/i);
  if (!m) return null;
  const p = m[2].split(/\s*\|\s*/);
  return { which: m[1].toUpperCase(), item: p.length > 1 ? p[0] : null, text: p.length > 1 ? p.slice(1).join(' | ') : p[0] };
};

P['LINK STATE'] = s => {
  const m = s.match(new RegExp('^(D\\d+)\\s*:?\\s*(?:--|\\u2014|\\u2013|-|:)?\\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|BROKEN|WITHDRAWN)\\b(?:\\s*' + TAG + ')?'));
  if (!m) return null;
  const r = s.slice(m[0].length);
  const gi = r.search(/\bGROUND\s*:/i);
  return { link: m[1], grade: m[2], ground: gi >= 0 ? r.slice(gi).replace(/^GROUND\s*:\s*/i, '').trim() : '', reason: (gi >= 0 ? r.slice(0, gi) : r).replace(new RegExp('^\\s*' + SEP + '\\s*'), '').replace(new RegExp('\\s*' + SEP + '\\s*$'), '').trim() };
};

P['RULING PART'] = s => {
  const m = s.match(/^(CLAIM|NAMED BY|RULE|APPLIED)\s*:\s*(.*)$/i);
  return m ? { part: m[1].toUpperCase(), text: m[2].trim() } : null;
};

P['CHAIN MARK'] = s => {
  const m = s.match(/^(DEFENDER|CHALLENGER) CHAIN MARK\s*:\s*([A-Z][A-Z-]*)\b/i);
  return m ? { side: m[1].toUpperCase(), mark: m[2].toUpperCase(), reason: s.slice(m[0].length).replace(new RegExp('^\\s*' + SEP + '\\s*'), '').trim() } : null;
};

P['CITATION CHECK'] = s => {
  const m = s.match(/^(?:#+\s*)?CITATION CHECK\b\s*:?\s*(.*)$/i);
  return m ? { text: m[1] } : null;
};

P.HEADING = s => {
  const m = s.match(/^#*\s*([A-Z][A-Z \-/()]{3,60}):\s*$/);
  return m ? { heading: m[1].trim() } : null;
};

P.SHORT = s => {
  const m = s.match(/^SHORT\s*:\s*(.*)$/i);
  if (!m) return null;
  const p = m[1].match(new RegExp('^' + PAIR + '\\s*\\|\\s*\\[((?:CR|DR)[1-4])\\]\\s*\\|\\s*["\\u201c](.+?)["\\u201d]\\s*\\|\\s*(\\S.{9,})$', 'i'));
  return p ? { text: m[1], pair: p[1] + ' vs ' + p[2], round: p[3].toUpperCase(), quote: p[4], why: p[5] } : { text: m[1] };
};

P.REPLY = s => {
  const m = s.match(/^(?:(SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*([SG])\s*(\d+)\s*:?\s*\|\|\s*(KEEP|CHANGE\s+TO\s*:?([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);
  if (!m) return null;
  const to = m[5] != null ? m[5].trim() : null;
  return {
    kind: (m[1] || (m[2].toUpperCase() === 'G' ? 'GATE' : 'SENDBACK')).toUpperCase(),
    id: m[2].toUpperCase() + m[3],
    answer: /^KEEP$/i.test(m[4]) ? 'KEEP' : 'CHANGE',
    to,
    toRow: to ? readLine(to.replace(/^["\u201c]([\s\S]*)["\u201d]$/, '$1')) : null,
    sentence: (m[6] || '').trim(),
  };
};

P.PREMISE = s => {
  const t = s.replace(/^premise\s+\d+\s+ruled\s+[A-Z ]+?\s*:\s*(?=premise\b)/i, '');
  const m = t.match(new RegExp('^premise\\s+(\\d+)\\s*(?:is\\s+)?:?\\s*(UNEXHIBITED|CONCEDED|NOT VOID|VOID|SPARED|COUNTED)\\b(?:\\s*' + TAG + ')?\\s*(?:' + SEP + '|:|,)?\\s*', 'i'));
  if (!m) return null;
  if (m[2] !== m[2].toUpperCase()) return { why: 'PREMISE: status word not upper case', code: 'PREMISE_STATUS_NOT_UPPER_CASE' };
  return { premise: +m[1], status: m[2], tag: m[3] ? +m[3] : null, reason: t.slice(m[0].length).trim(), engineLabel: t !== s };
};

export interface ParsedLine {
  form: string | null;
  f?: Record<string, unknown>;
  tried?: string;
  why?: string;
  code?: string;
  detail?: string | null;
  norm: string;
}

export function readLine(line: unknown): ParsedLine {
  const norm = normLine(line);
  if (!norm) return { form: null, why: 'empty', code: 'EMPTY', norm };
  const rs = norm.match(/^RESTATED\s*:\s*/i);
  if (rs) {
    const r = readLine(norm.slice(rs[0].length).replace(/^C(\d+)(\s+[vV][sS]\.?\s+)D(\d+)\b/, 'D$3$2C$1'));
    if (r.form && (RESTATABLE as readonly string[]).includes(r.form)) {
      return { form: r.form, f: { ...(r.f || {}), restated: true }, norm };
    }
    if (r.form == null && r.tried && (RESTATABLE as readonly string[]).includes(r.tried)) {
      return { ...r, norm };
    }
    return { form: null, tried: 'RESTATED', why: 'RESTATED wraps no spec form', code: 'NOT_A_FORM', norm };
  }
  for (const k of ORDER) {
    const f = P[k](norm);
    if (!f) continue;
    if (typeof f.code === 'string') {
      return { form: null, tried: k, why: String(f.why || ''), code: 'MALFORMED_' + k.replace(/[^A-Z]+/g, '_'), detail: f.code, norm };
    }
    return { form: k, f, norm };
  }
  const lab = [
    [/^FORCED\b/i, 'FORCED'],
    [/^D\d+\s+vs\.?\s+C\d+\b/i, 'COLLISION'],
    [/^ANSWER CHECK\s*:/i, 'ANSWER CHECK'],
    [/^KEYSTONE\s*:/i, 'KEYSTONE'],
  ].find(([r]) => (r as RegExp).test(norm));
  if (lab) {
    const k = lab[1] as string;
    return { form: null, tried: k, why: k + ' label, line does not parse', code: 'MALFORMED_' + k.replace(/[^A-Z]+/g, '_'), detail: 'NO_PARSE', norm };
  }
  return { form: null, why: 'no line form', code: 'NO_LINE_FORM', norm };
}

export function readLines(text: unknown): Array<Record<string, unknown>> {
  return String(text == null ? '' : text)
    .split('\n')
    .map((l, i) => {
      const r = readLine(l);
      return r.form
        ? { n: i, form: r.form, fields: r.f, norm: r.norm }
        : { n: i, form: null, why: r.why, code: r.code, detail: r.detail || null, tried: r.tried || null, norm: r.norm };
    })
    .filter(r => r.code !== 'EMPTY');
}

export function readStored(raw: unknown): Array<Record<string, unknown>> {
  return readLines(judgeText(raw).text);
}

export const __RL = {
  norm: normLine, readLine, readLines, readStored, judgeText, normLine, unescapeOnce, quoteAt, FORMS: ORDER,
};
