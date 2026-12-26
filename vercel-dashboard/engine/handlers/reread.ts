import { ContractError, type PassScope } from '../core/contracts.ts';
import { parseRereadReplyMap, type RereadParsedVerdict } from '../core/enforcer_parse.ts';
import { parseConcededLinksPerPremise } from '../core/panel_pipeline.ts';
import { roleForScope } from '../core/text_utils.ts';

function assertScope(scope: unknown): PassScope {
  if (scope === undefined) return 'panel';
  if (scope === 'panel' || scope === 'alternate' || scope === 'r2') return scope;
  throw new ContractError(422, 'INVALID_SCOPE', `scope must be panel | alternate | r2, got ${String(scope)}`);
}

export interface SendBackItemRef {
  ans?: string | null;
  to?: unknown;
  reason?: unknown;
  seat?: string;
  sid?: string;
  rule?: string;
  item?: unknown;
  line?: unknown;
}

export interface JudgeEnforcerBuildBatch {
  je_skip?: boolean;
  run_token?: unknown;
  model?: string;
  ids?: Array<{
    id: string;
    seat?: string;
    rule?: string;
    item?: unknown;
    flagged_line?: unknown;
  }>;
  body?: {
    model?: string;
    max_tokens?: number;
    messages?: Array<{ role: string; content: string }>;
  };
}

export interface RereadBuildInput {
  scope?: PassScope;
  send_back_record: {
    sb_items?: SendBackItemRef[];
    run_token?: unknown;
  };
  judge_enforcer_build?: JudgeEnforcerBuildBatch[];
}

export type RereadBuildItem =
  | {
      rr_skip: true;
      rr_why: string;
      not_checked: string[];
    }
  | {
      rr_skip: false;
      call: number;
      calls: number;
      model: string;
      run_token: unknown;
      not_checked: string[];
      ids: Array<{
        id: string;
        seat: string;
        sid: string;
        rule: string;
        item: unknown;
        to: string;
        from: string;
        reason: string;
      }>;
      body: {
        model: string;
        max_tokens: number;
        temperature: number;
        messages: Array<{ role: string; content: string }>;
      };
    };

/**
 * Pure TypeScript equivalent of Reread Build / Alt Reread Build / R2 Alt Reread Build (Package B 1B).
 */
export function runRereadBuild(input: RereadBuildInput): RereadBuildItem[] {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'MISSING_INPUT', 'reread-build input must be an object');
  }
  assertScope(input.scope);
  if (!input.send_back_record || typeof input.send_back_record !== 'object') {
    throw new ContractError(422, 'MISSING_SEND_BACK_RECORD', 'send_back_record object is required');
  }

  const PASS = input.send_back_record;
  const skip = (why: string, nc?: string[]): RereadBuildItem[] => [
    { rr_skip: true, rr_why: why, not_checked: nc || [] },
  ];

  const RET: string[] = [];
  const want = (PASS.sb_items || [])
    .filter(
      x =>
        Boolean(x) &&
        x.ans === 'CHANGE' &&
        String(x.to || '').trim() &&
        /^\(right\s*:/i.test(String(x.reason || '').trim()),
    )
    .filter(x => {
      if (!/^RETRACTED\s*:/i.test(String(x.to).replace(/[\\*_`]+/g, '').trim())) return true;
      RET.push(
        x.seat +
          ' ' +
          x.sid +
          ' (' +
          x.rule +
          '): the replaced line is a retraction, which carries no grade to read again (pkgRRT): ' +
          String(x.to).trim().slice(0, 200),
      );
      return false;
    });

  if (!want.length) {
    return skip(
      RET.length ? 'every replaced line DeepSeek had flagged is a retraction (pkgRRT)' : 'no replaced line that DeepSeek had flagged',
      RET,
    );
  }

  const JB = (input.judge_enforcer_build || []).filter(
    j => j && j.je_skip !== true && j.body && Array.isArray(j.body.messages) && j.body.messages.length >= 2 && Array.isArray(j.ids),
  );
  if (!JB.length) {
    return skip('the first enforcer calls could not be read', RET.concat(want.map(x => x.seat + ' ' + x.sid)));
  }

  const nrm = (s: unknown): string =>
    String(s == null ? '' : s)
      .replace(/\\+/g, '')
      .replace(/[*_`]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const SYS = String(JB[0].body!.messages![0].content || '');
  const U0 = String(JB[0].body!.messages![1].content || '');
  const at = U0.search(/\n\nITEM [A-Z]+\d+ \(/);
  if (at < 0) {
    return skip('the first enforcer call holds no ITEM block', RET.concat(want.map(x => x.seat + ' ' + x.sid)));
  }

  const RULES0 = U0.slice(0, at);
  const piAt = RULES0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');
  const RULES = piAt >= 0 ? RULES0.slice(0, piAt) : RULES0;

  const blocks: Record<string, string> = {};
  const ids: NonNullable<JudgeEnforcerBuildBatch['ids']> = [];
  const piById: Record<string, Array<{ meta: string; e: string }>> = {};

  for (const j of JB) {
    const u = String(j.body!.messages![1].content || '');
    const ia = u.search(/\n\nITEM [A-Z]+\d+ \(/);
    const hd = ia >= 0 ? u.slice(0, ia) : u;
    const pm = hd.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');
    if (pm >= 0) {
      const bp = hd.slice(pm + 2).replace(/^[^\n]*\n?/, '');
      for (const ln of bp.split(/\n(?=- for )/)) {
        const m = ln.match(/^- for ([^()]+?) \((.+? vs .+?, the judge's own P\d+)\): ([\s\S]*)$/);
        if (!m) continue;
        for (const id of m[1].split(/\s*,\s*/)) {
          const k = id.trim();
          if (k) (piById[k] = piById[k] || []).push({ meta: m[2], e: m[3] });
        }
      }
    }
    for (const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)) {
      const m = p.match(/^ITEM ([A-Z]+\d+) \(/);
      if (m && !(m[1] in blocks)) blocks[m[1]] = p;
    }
    for (const x of j.ids!) ids.push(x);
  }

  const HEAD =
    'SECOND READING. Each ITEM below is shown as it was first read. After that reading one judge was sent the enforcer\'s first-reading reason and replaced its line; both the first-reading reason and the replaced line are given under the ITEM. Read only the replaced line, under the same rule and beside the same record, as the line of the id named, checking whether the replaced line cures the defect named in the first reading and stands under the rule: its grade, its ground and its quotations. Reply with exactly one ENFORCER line for each REPLY LINE DUE, in the form above, and nothing else.';

  const CALL_CHARS = 40000;
  const MAX_CALLS = 4;

  interface StagedRereadItem {
    id: string;
    seat: string;
    sid: string;
    rule: string;
    item: unknown;
    to: string;
    from: string;
    reason: string;
    text: string;
  }

  const calls: StagedRereadItem[][] = [[]];
  let used = 0;
  const not_checked = RET.slice();

  for (const x of want) {
    const c = ids.filter(y => y.seat === x.seat && y.rule === x.rule && String(y.item || '') === String(x.item || ''));
    const line = nrm(x.line).slice(0, 1200);
    const hit = c.filter(y => nrm(y.flagged_line).slice(0, 1200) === line);
    const y = hit.length === 1 ? hit[0] : c.length === 1 ? c[0] : null;
    const blk = y ? blocks[String(y.id).split('.')[0]] : null;
    if (!y || !blk) {
      not_checked.push(
        x.seat +
          ' ' +
          x.sid +
          ' (' +
          x.rule +
          '): ' +
          (y ? 'its ITEM block was not found' : 'its line id was not found among the first calls'),
      );
      continue;
    }
    const r1Txt = String(x.reason == null ? '' : x.reason).trim();
    const text =
      blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/, '') +
      (r1Txt ? '\nTHE FIRST READING OF ' + y.id + ' (sent to the judge at the send-back):\n' + r1Txt : '') +
      '\nTHE REPLACED LINE of ' +
      y.id +
      ', written after the send-back in place of its line above:\n' +
      String(x.to).trim() +
      '\nREPLY LINE DUE: ' +
      y.id;
    const it: StagedRereadItem = {
      id: y.id,
      seat: String(x.seat || ''),
      sid: String(x.sid || ''),
      rule: String(x.rule || ''),
      item: x.item || null,
      to: String(x.to),
      from: String(y.flagged_line == null ? '' : y.flagged_line),
      reason: String(x.reason || ''),
      text,
    };
    const sz = text.length + 50;
    if (used + sz > CALL_CHARS && calls[calls.length - 1].length) {
      if (calls.length >= MAX_CALLS) {
        not_checked.push(x.seat + ' ' + x.sid + ' (' + x.rule + '): over the call limit');
        continue;
      }
      calls.push([]);
      used = 0;
    }
    calls[calls.length - 1].push(it);
    used += sz;
  }

  const C = calls.filter(c => c.length);
  if (!C.length) return skip('no replaced line could be matched to its first reading', not_checked);

  const model = String(JB[0].body!.model || '');
  const run_token = JB[0].run_token || PASS.run_token || null;

  return C.map((c, ci) => {
    const PE: Array<{ ids: string[]; meta: string; e: string }> = [];
    for (const x of c) {
      for (const q of piById[x.id] || []) {
        const o = PE.find(y => y.meta === q.meta && y.e === q.e);
        if (o) {
          if (!o.ids.includes(x.id)) o.ids.push(x.id);
        } else {
          PE.push({ ids: [x.id], meta: q.meta, e: q.e });
        }
      }
    }
    const PS = PE.length
      ? '\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n' +
        PE.map(y => '- for ' + y.ids.join(', ') + ' (' + y.meta + '): ' + y.e).join('\n')
      : '';

    return {
      rr_skip: false,
      call: ci + 1,
      calls: C.length,
      model,
      run_token,
      not_checked: ci === 0 ? not_checked : [],
      ids: c.map(x => ({
        id: x.id,
        seat: x.seat,
        sid: x.sid,
        rule: x.rule,
        item: x.item,
        to: x.to,
        from: x.from,
        reason: x.reason,
      })),
      body: {
        model,
        max_tokens: Math.max(Number(JB[0].body!.max_tokens) || 0, 8000),
        temperature: 0,
        messages: [
          { role: 'system', content: SYS },
          { role: 'user', content: RULES + PS + '\n\n' + HEAD + '\n\n' + c.map(x => x.text).join('\n\n') },
        ],
      },
    };
  });
}

export interface RereadRecordInput {
  scope?: PassScope;
  reread_build: RereadBuildItem[];
  reread_responses?: unknown[];
  send_back_build?: Array<{ seat?: string; api_model?: string | null }>;
  now_iso?: string;
}

export interface RereadRow {
  run_token: unknown;
  seat: string | null;
  seat_role: 'panel' | 'alternate';
  judge_model: string | null;
  kind: 'send_back';
  rule: 'E-REREAD';
  item: string;
  flagged_line: string | null;
  prompt_sent: string | null;
  full_reply: string | null;
  reply_error: string | null;
  response_line: string | null;
  cure_status: 'CURED' | 'UNCURED' | null;
  cure_reason: string;
  at: string;
}

export interface RereadDluEntry {
  seat: string;
  sid: string;
  rule: string;
  id: string;
  right: string;
}

export type RereadRecordOutput =
  | {
      reread: { skipped: true; why: string; not_checked: string[] };
      rr_rows: RereadRow[];
    }
  | {
      reread: {
        skipped: false;
        calls: number;
        asked: number;
        tally: Record<string, number>;
        errors: string[];
        not_checked: string[];
      };
      rr_rows: RereadRow[];
      rr_dlu: RereadDluEntry[];
    };

/** ASK 586 C2: line changed to the enforcer's own first reading is not counted against the judge. */
export function isFirstReadingRestated(x: { reason?: unknown; to?: unknown; rule?: unknown }): boolean {
  try {
    const r = (String(x.reason || '').match(/\(right:\s*([A-Z ]+?)\)/) || [])[1];
    if (!r) return false;
    const t = String(x.to || '').replace(/[*_`]+/g, '').trim();
    const m =
      x.rule === 'E-KEY'
        ? t.match(/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*([A-Z]+)/)
        : t.match(/^RESULT\s*:\s*([A-Z ]+?)\s*(?:--|\u2014|\u2013|\(|$)/);
    return Boolean(m && m[1].trim() === r.trim());
  } catch {
    return false;
  }
}

export function extractReplacedWordGrade(rule: unknown, to: unknown, item: unknown): string {
  const t = String(to == null ? '' : to)
    .replace(/[*_`]+/g, '')
    .replace(/^\s*RESTATED\s*:\s*/i, '')
    .trim();
  let m: RegExpMatchArray | null;
  if (rule === 'E-ANS') {
    m = t.match(/--\s*(MEETS|MISSES|FAILS)\b/);
    return m ? (m[1] === 'FAILS' ? 'MISSES' : m[1]) : '';
  }
  if (rule === 'E-COL' || rule === 'E-HOLD') {
    if (/^FORCED\b/.test(t)) return 'BROKEN';
    m = t.match(
      /^D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)\n]*\))?[^:\n(]*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/,
    );
    return m ? (/\bBROKEN$/.test(m[1]) ? 'BROKEN' : m[1]) : '';
  }
  if (rule === 'E-PREM') {
    const itemStr = String(item == null ? '' : item).trim();
    // Grouped multi-premise Send-Back item (`DEFENDER PREMISES 2,5`) is validated per premise in checkRereadValidity
    if (/\bPREMISES\s+\d+\s*,/i.test(itemStr)) return '';
    const nStr = (itemStr.match(/(\d+)\s*$/) || [])[1];
    if (!nStr) return '';
    const nNum = Number(nStr);
    // Wave AQ (`DEF-WAQ-5` + `WALL-15771` F1): reuse `parseConcededLinksPerPremise` directly
    // (with `enforceCountParity: false` so bare premise fragments & partial edits still inspect
    // individual decided premises, while undecided premises strictly return '' -- never 'COUNTED'!).
    const hasConcededHeader = /^(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:/i.test(t);
    const parseInput = hasConcededHeader ? t : `CONCEDED LINKS: 1 -- ${t}`;
    const parsed = parseConcededLinksPerPremise(parseInput, { enforceCountParity: false });
    const hit = parsed.find(p => p.premise_num === nNum);
    if (hit) {
      if (!hit.grade) return '';
      if (hit.grade === 'SPARED' && /\bNOT\s+VOID\b/i.test(hit.clause)) return 'NOT VOID';
      return hit.grade;
    }
    if (parsed.length === 0 && /^(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*0\b/i.test(t)) return 'SPARED';
    return '';
  }
  if (rule === 'E-KEY') {
    m = t.match(/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN)\b/i);
    if (!m) return '';
    const tok = m[1].toUpperCase().replace(/\s+/g, ' ');
    return tok === 'HELD' || tok === 'NOT CHALLENGED' || tok === 'CHALLENGED, NOT BROKEN' ? 'STANDS' : tok;
  }
  return '';
}

/** Phase 3A (pkgRRV): second-reading checks T1, T2, T3. */
export function checkRereadValidity(
  x: { reason?: unknown; rule?: unknown; to?: unknown; from?: unknown; item?: unknown },
  v: RereadParsedVerdict | null,
  st: string,
): string | null {
  try {
    if (st !== 'DISAGREE') return null;
    const U = (s: unknown): string =>
      String(s == null ? '' : s)
        .replace(/[*_`]+/g, '')
        .trim()
        .toUpperCase();
    // Wave AQ (`RULE E-PREM` + `DEF-WAQ-6`): grouped multi-premise Send-Back validation.
    // Compare Reread `r2` strictly against the set of `right` values of the still-unfixed premises
    // so mixed-direction groups (`Premise 2 SPARED` + `Premise 5 COUNTED`) never falsely fire T1!
    if (x.rule === 'E-PREM' && /\bPREMISES\s+\d+\s*,/i.test(String(x.item || ''))) {
      const reasonStr = String((x && x.reason) || '');
      const pairs = [...reasonStr.matchAll(/Premise\s+(\d+)\s*\(\s*right:\s*(COUNTED|SPARED|VOID)\s*\)/gi)];
      if (pairs.length > 0) {
        const remainingRights = new Set<string>();
        for (const pm of pairs) {
          const pNum = pm[1];
          const pRight = U(pm[2]);
          const gPrem = extractReplacedWordGrade('E-PREM', x.to, `PREMISE ${pNum}`);
          if (!(gPrem && gPrem === pRight)) {
            remainingRights.add(pRight);
          }
        }
        if (remainingRights.size === 0) return 'T2: GROUND CHANGED BY THE REPLACEMENT';
        const r2 = U(v && v.right);
        if (r2 && !remainingRights.has(r2)) return 'T1: FIRST READING NOT CONFIRMED';
        return null;
      }
    }
    const r1 = U((String((x && x.reason) || '').match(/\(right:\s*([A-Za-z ]+?)\)/i) || [])[1]);
    const r2 = U(v && v.right);
    if (r1 && r2 && r1 !== r2) return 'T1: FIRST READING NOT CONFIRMED';
    const g = extractReplacedWordGrade(x.rule, x.to, x.item);
    if (r1 && r2 === r1 && g && g === r1 && x.rule !== 'E-RES') return 'T2: GROUND CHANGED BY THE REPLACEMENT';
    if ((x.rule === 'E-RES' || x.rule === 'E-KEY') && String(x.from == null ? '' : x.from).trim()) {
      const N = (s: unknown): string =>
        String(s == null ? '' : s)
          .replace(/\\+"/g, '"')
          .replace(/[\u201c\u201d]/g, '"')
          .replace(/[,.;:]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();
      const T = N(x.to);
      const F = N(x.from);
      for (const q0 of String((v && v.why) || '').matchAll(/["\u201c]([^"\u201d\n]{3,})["\u201d]/g)) {
        const q = N(q0[1]);
        if (q && T.includes(q) && !F.includes(q)) return 'T3: NEW DEFECT IN REPLACED TEXT';
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Pure TypeScript equivalent of Reread Record / Alt Reread Record / R2 Alt Reread Record.
 */
export function runRereadRecord(input: RereadRecordInput): RereadRecordOutput {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'MISSING_INPUT', 'reread-record input must be an object');
  }
  const scope = assertScope(input.scope);
  if (!Array.isArray(input.reread_build)) {
    throw new ContractError(422, 'MISSING_REREAD_BUILD', 'reread_build array is required');
  }

  const B = input.reread_build;
  const first = B[0] || ({} as Partial<RereadBuildItem>);
  const T = typeof input.now_iso === 'string' && input.now_iso ? input.now_iso : new Date().toISOString();
  const seatRole = roleForScope(scope);
  const firstRunToken = 'run_token' in first ? first.run_token : null;

  const NCR = (nc: string[] | undefined, M0: Record<string, string | null>): RereadRow[] =>
    (nc || []).map(w => {
      const m = String(w).match(/^(\S+)\s+(\S+)\s+\(([^)]+)\):\s*(.*)$/);
      return {
        run_token: firstRunToken || null,
        seat: m ? m[1] : null,
        seat_role: seatRole,
        judge_model: m ? M0[m[1]] || null : null,
        kind: 'send_back',
        rule: 'E-REREAD',
        item: m ? m[2] + ' ' + m[3] : String(w).slice(0, 120),
        flagged_line: null,
        prompt_sent: null,
        full_reply: null,
        reply_error: null,
        response_line: null,
        cure_status: null,
        cure_reason: 'SECOND READING NOT MADE (pkgVP1; RECORD-ONLY): ' + (m ? m[4] : String(w)),
        at: T,
      };
    });

  if (first.rr_skip) {
    return {
      reread: {
        skipped: true,
        why: first.rr_why || '',
        not_checked: first.not_checked || [],
      },
      rr_rows: NCR(first.not_checked, {}),
    };
  }

  const DLU: RereadDluEntry[] = [];
  const R = input.reread_responses || [];
  const rows: RereadRow[] = [];
  const tally: Record<string, number> = { AGREE: 0, DISAGREE: 0, 'NO ANSWER': 0, 'NO VERDICT': 0 };
  const errors: string[] = [];
  const models: Record<string, string | null> = {};
  for (const j of input.send_back_build || []) {
    if (j && j.seat) models[j.seat] = j.api_model || null;
  }

  B.forEach((b, i) => {
    if (b.rr_skip) return;
    const ri = R[i] as
      | {
          choices?: Array<{ message?: { content?: unknown } }>;
          usage?: { prompt_tokens?: number | null };
          error?: { message?: unknown } | unknown;
        }
      | undefined;

    let txt = '';
    let err: string | null = null;
    try {
      txt = String(ri!.choices![0].message!.content || '');
    } catch {
      const re = ri && ri.error;
      const errVal =
        re && typeof re === 'object' && 'message' in re ? (re as { message?: unknown }).message : re;
      err = String(errVal || 'no reply').slice(0, 200);
    }
    if (err) errors.push('call ' + (i + 1) + ': ' + err);
    const V = parseRereadReplyMap(txt);

    (b.ids || []).forEach((x, k) => {
      const v = V[String(x.id).toUpperCase()] || null;
      const st = v ? v.v : 'NO VERDICT';
      tally[st] = (tally[st] || 0) + 1;
      const __vd = checkRereadValidity(x, v, st);
      const __dr = st === 'DISAGREE' && (x.rule === 'E-RES' || x.rule === 'E-KEY');
      const __dl = __dr && !isFirstReadingRestated(x) && !__vd;

      let promptTokens: number | null = null;
      try {
        const p = ri?.usage?.prompt_tokens;
        promptTokens = p == null ? null : p;
      } catch {
        promptTokens = null;
      }

      const rawUser = String((b.body && b.body.messages && b.body.messages[1] && b.body.messages[1].content) || '');
      const promptSent =
        k === 0
          ? promptTokens == null
            ? rawUser
            : rawUser.replace(
                /(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,
                (_a, h: string) => h + '; prompt_tokens ' + promptTokens + ']',
              )
          : null;

      rows.push({
        run_token: b.run_token || null,
        seat: x.seat,
        seat_role: seatRole,
        judge_model: models[x.seat] || null,
        kind: 'send_back',
        rule: 'E-REREAD',
        item: x.sid + ' ' + x.rule + (x.item ? ' ' + String(x.item).slice(0, 120) : ''),
        flagged_line: String(x.to),
        prompt_sent: promptSent,
        full_reply: k === 0 ? txt || null : null,
        reply_error: err,
        response_line: v ? v.line.slice(0, 1500) : null,
        cure_status: st === 'AGREE' ? 'CURED' : st === 'DISAGREE' ? 'UNCURED' : null,
        cure_reason:
          'SECOND READING of the replaced line (pkgVP1; ' +
          (__dl
            ? 'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)'
            : 'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed' +
              (__vd
                ? '; NOT COUNTED (' + __vd + ')'
                : __dr
                  ? '; NOT COUNTED (C2: the changed line carries the first reading\'s own grade)'
                  : '')) +
          '): ENFORCER ' +
          st +
          (v && v.right ? ' (right: ' + v.right + ')' : '') +
          (v && v.why
            ? ': ' + v.why.slice(0, 600)
            : err
              ? ': the call failed: ' + err
              : v
                ? ''
                : ': no ENFORCER line for ' + x.id + ' in the reply') +
          ' | FIRST READING (' +
          x.id +
          '): ' +
          String(x.reason).slice(0, 400),
        at: T,
      });

      if (__dl) {
        DLU.push({
          seat: x.seat,
          sid: x.sid,
          rule: x.rule,
          id: x.id,
          right: (v && v.right) || '',
        });
      }
    });
  });

  rows.push(...NCR(first.not_checked, models));

  return {
    reread: {
      skipped: false,
      calls: B.length,
      asked: B.reduce((a, b) => a + (!b.rr_skip && b.ids ? b.ids.length : 0), 0),
      tally,
      errors,
      not_checked: first.not_checked || [],
    },
    rr_rows: rows,
    rr_dlu: DLU,
  };
}
