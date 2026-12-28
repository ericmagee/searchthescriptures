import { ContractError } from '../core/contracts.ts';
import { stripMiniMaxLeadingThink } from '../schemas/provider_adapter.ts';

const TAGS = ['HELD', 'PARTIAL', 'BROKEN'] as const;
const STAND = ['SELF-SUPPORTED', 'UNBROKEN', 'KEYSTONE HELD', 'KEYSTONE NOT CHALLENGED', 'KEYSTONE BROKEN', 'KEYSTONE NULL', 'ONE LINK FAILED', 'UNPROVEN', 'PROP-DEPENDENT', 'COLLAPSED'] as const;
const SLOT_NODES = [
  ['Panel Judge 1 openrouter'],
  ['Panel Judge 2 openrouter'],
  ['Panel Judge 3 openrouter'],
] as const;

export interface PanelJudgeSpec {
  seat: string;
  fam?: string;
  api_model?: string | null;
  body: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PanelBuildPayload {
  judges: PanelJudgeSpec[];
  qa588?: unknown;
  [key: string]: unknown;
}

export interface QrMergePayload {
  executed?: boolean;
  qr_ok?: boolean;
  qa_text?: string;
  judges?: Array<Partial<PanelJudgeSpec>>;
}

export interface SlotRunInfo {
  node_name?: string;
  executed?: boolean;
  items?: unknown[];
}

export interface PanelCheckInput {
  init_seats: {
    run_token?: string | null;
    dry?: boolean;
    test_fail_seat?: string | null;
    test_no_fallback?: boolean;
    [key: string]: unknown;
  };
  panel_build: PanelBuildPayload;
  qr_merge?: QrMergePayload | null;
  resolve_seats?: {
    reserve?: { seat: string; [key: string]: unknown } | null;
    [key: string]: unknown;
  } | null;
  /**
   * Per panel slot (length 3): either raw item array (corresponding to SLOT_NODES[i][0] executed),
   * or explicit run descriptor(s) matching SLOT_NODES[i].
   */
  slots: Array<unknown[] | SlotRunInfo | SlotRunInfo[]>;
  /** Optional Rev 42 WALL-14197 5a Panel Empty Retry Collect items to populate `sub.retried`. */
  panel_empty_retry_collect?: Array<{ ppj_slot?: number; retried?: boolean; [key: string]: unknown }> | null;
  fallback_on?: boolean;
  now_iso?: string;
}

export interface PanelSubstitutionRecord {
  slot: number;
  failed_seat: string;
  substitute: string;
  failure_kind: string;
  detail: string;
  at: string;
  reason: string;
  http_status: number | null;
  body_chars: number | null;
  retried: boolean;
}

export interface PanelFailedRawRecord {
  seat: string;
  model: string | null;
  kind: string;
  detail: string;
  text: string | null;
  at: string;
}

export interface PanelCheckOutputItem {
  run_token: unknown;
  sub: PanelSubstitutionRecord | null;
  failed_raw?: PanelFailedRawRecord;
}

function spliceQrIntoBody(body: Record<string, unknown>, txt: string): Record<string, unknown> {
  const QR_AT = 'DEBATE TRANSCRIPT\n\n=== ';
  const ins = (u: unknown): string => {
    const s = String(u);
    const k = s.indexOf(QR_AT);
    if (k < 0) throw new Error('a judge body holds no transcript anchor');
    return s.slice(0, k) + txt + '\n\n' + s.slice(k);
  };
  const b = JSON.parse(JSON.stringify(body)) as {
    messages?: Array<{ role?: string; content?: unknown }>;
    [key: string]: unknown;
  };
  const m = b.messages;
  if (!Array.isArray(m)) throw new Error('a judge body has no messages');
  for (let i = m.length - 1; i >= 0; i--) {
    const x = m[i];
    if (!x || x.role !== 'user') continue;
    if (typeof x.content === 'string') {
      x.content = ins(x.content);
      return b;
    }
    if (Array.isArray(x.content)) {
      const p = x.content.find(
        (pt): pt is { text: string } => Boolean(pt && typeof (pt as { text?: unknown }).text === 'string' && (pt as { text: string }).text.includes(QR_AT)),
      );
      if (!p) throw new Error('a judge body holds no transcript anchor');
      p.text = ins(p.text);
      return b;
    }
  }
  throw new Error('a judge body has no user message');
}

function mergeQrIntoPanelBuild(
  panelBuild: PanelBuildPayload,
  qrMerge: QrMergePayload | null | undefined,
): PanelBuildPayload {
  try {
    const executed = qrMerge ? qrMerge.executed !== false : false;
    if (
      panelBuild &&
      qrMerge &&
      executed &&
      qrMerge.qr_ok === true &&
      Array.isArray(qrMerge.judges) &&
      Array.isArray(panelBuild.judges) &&
      qrMerge.judges.length === panelBuild.judges.length
    ) {
      return Object.assign({}, panelBuild, {
        judges: qrMerge.judges.map((j, i) =>
          j && j.body
            ? (j as PanelJudgeSpec)
            : (Object.assign({}, panelBuild.judges[i], j, {
                body: spliceQrIntoBody(panelBuild.judges[i].body, String(qrMerge.qa_text ?? '')),
              }) as PanelJudgeSpec),
        ),
        qa588: qrMerge.qa_text,
      });
    }
  } catch {
    // Matches live Panel Check: silently falls back to unmerged __p if QR Merge splice fails.
  }
  return panelBuild;
}

function envelope(
  seat: string,
  j: unknown,
  rt: string,
  hint?: { fam?: string | null; api_model?: string | null },
): { text: string; finish: string | null } {
  const rec = j as Record<string, unknown> | null | undefined;
  const choices = rec && Array.isArray(rec.choices) ? (rec.choices as Array<Record<string, unknown>>) : null;
  if (choices && choices[0] && choices[0].message && typeof (choices[0].message as Record<string, unknown>).content === 'string') {
    const msg = choices[0].message as { content: string };
    const text = stripMiniMaxLeadingThink(msg.content, {
      fam: hint?.fam,
      model: (typeof rec?.model === 'string' && rec.model) || hint?.api_model || null,
    });
    return { text, finish: (choices[0].finish_reason as string | null) || null };
  }
  const candidates = rec && Array.isArray(rec.candidates) ? (rec.candidates as Array<Record<string, unknown>>) : null;
  if (candidates && candidates[0] && candidates[0].content) {
    const content = candidates[0].content as { parts?: Array<{ thought?: boolean; text?: unknown }> };
    if (Array.isArray(content.parts)) {
      const t = content.parts
        .filter(p => !p.thought && typeof p.text === 'string')
        .map(p => p.text as string)
        .join('');
      if (t) return { text: t, finish: (candidates[0].finishReason as string | null) || null };
    }
  }
  if (rec && rec.output && typeof rec.output === 'object' && !Array.isArray(rec.output)) {
    const bOut = rec.output as Record<string, unknown>;
    const bMsg = bOut.message && typeof bOut.message === 'object' ? (bOut.message as Record<string, unknown>) : null;
    if (bMsg && Array.isArray(bMsg.content)) {
      const txt = (bMsg.content as Array<Record<string, unknown>>)
        .filter(b => b && typeof b === 'object' && !('reasoningContent' in b) && typeof b.text === 'string')
        .map(b => b.text as string)
        .join('');
      const rawStop = typeof rec.stopReason === 'string' ? rec.stopReason : null;
      const finish =
        rawStop === 'end_turn' || rawStop === 'stop_sequence'
          ? 'stop'
          : rawStop === 'max_tokens'
            ? 'length'
            : rawStop === 'content_filtered'
              ? 'content_filter'
              : rawStop;
      if (txt.trim()) return { text: txt, finish };
      const u = (rec.usage || {}) as { inputTokens?: unknown; outputTokens?: unknown };
      const v = (x: unknown): string => (x === undefined || x === null ? 'not given' : Number(x).toLocaleString('en-US'));
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: seat "' +
          seat +
          '" returned no text: stopReason ' +
          (rawStop || 'not given') +
          '; output tokens ' +
          v(u.outputTokens) +
          '; input tokens ' +
          v(u.inputTokens) +
          '. NO ROW IS WRITTEN.' +
          rt,
      );
    }
  }
  if (rec && (Array.isArray(rec.output) || typeof rec.output_text === 'string')) {
    const statusStr = typeof rec.status === 'string' ? rec.status.toLowerCase() : '';
    const incDet =
      rec.incomplete_details && typeof rec.incomplete_details === 'object'
        ? (rec.incomplete_details as Record<string, unknown>)
        : null;
    const incReason = typeof incDet?.reason === 'string' && incDet.reason ? incDet.reason : null;
    const finish =
      statusStr === 'incomplete'
        ? incReason || 'incomplete'
        : statusStr === 'completed'
          ? 'stop'
          : statusStr || null;
    if (statusStr === 'failed') {
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: seat "' + seat + '" Responses API returned status=failed. NO ROW IS WRITTEN.' + rt,
      );
    }
    const outItems = Array.isArray(rec.output) ? (rec.output as Array<Record<string, unknown>>) : [];
    const parts: string[] = [];
    for (const item of outItems) {
      if (!item || typeof item !== 'object' || item.type !== 'message' || !Array.isArray(item.content)) continue;
      for (const p of item.content as Array<Record<string, unknown>>) {
        if (p && typeof p === 'object' && (p.type === 'output_text' || p.type === 'text') && typeof p.text === 'string') {
          parts.push(p.text);
        }
      }
    }
    const txt = parts.length > 0 ? parts.join('') : typeof rec.output_text === 'string' ? rec.output_text : '';
    if (txt.trim()) {
      return { text: txt, finish };
    }
    const u = (rec.usage || {}) as {
      output_tokens?: unknown;
      output_tokens_details?: { reasoning_tokens?: unknown };
      input_tokens?: unknown;
    };
    const v = (x: unknown): string => (x === undefined || x === null ? 'not given' : Number(x).toLocaleString('en-US'));
    throw new ContractError(
      422,
      'FAIL_CLOSED',
      'FAIL-CLOSED: seat "' +
        seat +
        '" returned no text: status ' +
        (statusStr || 'not given') +
        (incReason ? ' (' + incReason + ')' : '') +
        '; output tokens ' +
        v(u.output_tokens) +
        ' (reasoning ' +
        v(u.output_tokens_details && u.output_tokens_details.reasoning_tokens) +
        '); input tokens ' +
        v(u.input_tokens) +
        '. NO ROW IS WRITTEN.' +
        rt,
    );
  }
  const c0 = choices ? choices[0] : null;
  if (c0 && c0.message && typeof (c0.message as Record<string, unknown>).content !== 'string') {
    const u = (rec?.usage || {}) as {
      completion_tokens?: unknown;
      completion_tokens_details?: { reasoning_tokens?: unknown };
      prompt_tokens?: unknown;
    };
    const v = (x: unknown): string => (x === undefined || x === null ? 'not given' : Number(x).toLocaleString('en-US'));
    throw new ContractError(
      422,
      'FAIL_CLOSED',
      'FAIL-CLOSED: seat "' +
        seat +
        '" returned no text: finish_reason ' +
        (c0.finish_reason == null ? 'not given' : String(c0.finish_reason)) +
        '; output tokens ' +
        v(u.completion_tokens) +
        ' (reasoning ' +
        v(u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens) +
        '); prompt tokens ' +
        v(u.prompt_tokens) +
        '. NO ROW IS WRITTEN.' +
        rt,
    );
  }
  throw new ContractError(
    422,
    'FAIL_CLOSED',
    'FAIL-CLOSED: seat "' +
      seat +
      '" returned an envelope this parser does not recognise. Top-level keys: [' +
      Object.keys(rec || {}).join(',') +
      ']. NO ROW IS WRITTEN.' +
      rt,
  );
}

function repairReasoning(x: string): string | null {
  const m = /"reasoning"\s*:\s*"/.exec(x);
  if (!m) return null;
  const vs = m.index + m[0].length;
  const ve = x.lastIndexOf('"');
  if (ve < vs || !/^"\s*}\s*$/.test(x.slice(ve))) return null;
  let out = '';
  let bs = 0;
  for (let i = vs; i < ve; i++) {
    const c = x[i];
    if (c === '\\') {
      bs++;
      out += c;
      continue;
    }
    if (c === '"' && bs % 2 === 0) out += '\\"';
    else out += c;
    bs = 0;
  }
  return x.slice(0, vs) + out + x.slice(ve);
}

function parseVerdictJson(seat: string, text: string, rt: string): Record<string, unknown> {
  let s = String(text).trim();
  s = s.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  if (s[0] === '{' && !/\}\s*$/.test(s) && /"\s*$/.test(s)) s = s + '}';
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a === -1 || b === -1 || b <= a) {
    throw new ContractError(
      422,
      'FAIL_CLOSED',
      'FAIL-CLOSED: seat "' + seat + '" returned no JSON object. First 200 chars: ' + s.slice(0, 200) + rt,
    );
  }
  const x = s.slice(a, b + 1);
  try {
    return JSON.parse(x) as Record<string, unknown>;
  } catch (e) {
    const r = repairReasoning(x);
    if (r !== null) {
      try {
        return JSON.parse(r) as Record<string, unknown>;
      } catch {
        // fall through to primary JSON parse error
      }
    }
    const msg = e instanceof Error ? e.message : String(e);
    throw new ContractError(422, 'FAIL_CLOSED', 'FAIL-CLOSED: seat "' + seat + '" JSON did not parse: ' + msg + rt);
  }
}

function intOrFail(seat: string, f: string, v: unknown, rt: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) {
    throw new ContractError(
      422,
      'FAIL_CLOSED',
      'FAIL-CLOSED: seat "' + seat + '" field ' + f + ' is not an integer >= 0. Got: ' + JSON.stringify(v) + rt,
    );
  }
  return n;
}

type ClassifyOutcome =
  | { ok: true; kind?: undefined; detail?: undefined; msg?: undefined }
  | { ok: false; kind: string; detail: string; msg: string };

function classify(
  seat: string,
  raw: unknown,
  rt: string,
  hint?: { fam?: string | null; api_model?: string | null },
): ClassifyOutcome {
  const r = raw as Record<string, unknown> | null | undefined;
  if (r && r.error) {
    const e = r.error as Record<string, unknown> | string;
    const m = String(typeof e === 'string' ? e : (e && (e.message || e.description)) || JSON.stringify(e)).slice(0, 300);
    const code =
      (e && typeof e === 'object' && (e.httpCode || e.status || e.statusCode || e.code)) || null;
    const probe = m + ' ' + (code || '');
    const kind = /timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(probe)
      ? 'timeout'
      : /\b40[13]\b|refus|safety|blocked|content.?policy/i.test(probe)
        ? 'refused'
        : 'error';
    const det = (code ? 'status ' + code + ': ' : '') + m;
    return {
      ok: false,
      kind,
      detail: det,
      msg: 'FAIL-CLOSED: seat "' + seat + '" judge call failed (' + kind + '): ' + det + rt,
    };
  }
  if (r && typeof r.status === 'string' && r.status.toLowerCase() === 'failed') {
    const det = 'Responses API status=failed';
    return {
      ok: false,
      kind: 'error',
      detail: det,
      msg: 'FAIL-CLOSED: seat "' + seat + '" judge call failed (error): ' + det + rt,
    };
  }
  if (r && !r.output && typeof r.__type === 'string' && r.__type.trim() && (typeof r.message === 'string' || typeof r.Message === 'string')) {
    const bm = String(r.message || r.Message || '').slice(0, 300);
    const det = `${r.__type.trim()}: ${bm}`;
    const kind = /timeout|timed out/i.test(det)
      ? 'timeout'
      : /AccessDenied|Unauthorized|refus|safety|content.?filter/i.test(det)
        ? 'refused'
        : 'error';
    return {
      ok: false,
      kind,
      detail: det,
      msg: 'FAIL-CLOSED: seat "' + seat + '" judge call failed (' + kind + '): ' + det + rt,
    };
  }
  if (r && r.base_resp && typeof r.base_resp === 'object') {
    const br = r.base_resp as Record<string, unknown>;
    const sc = br.status_code != null && br.status_code !== '' ? Number(br.status_code) : 0;
    if (Number.isFinite(sc) && sc !== 0) {
      const bm = String(br.status_msg || br.message || `status_code=${sc}`).slice(0, 300);
      const det = `MiniMax status_code ${sc}: ${bm}`;
      const kind =
        sc === 1008
          ? 'error'
          : /timeout|timed out/i.test(bm)
            ? 'timeout'
            : sc === 1004 || /auth|login|forbidden|refus|safety/i.test(bm)
              ? 'refused'
              : 'error';
      return {
        ok: false,
        kind,
        detail: det,
        msg: 'FAIL-CLOSED: seat "' + seat + '" judge call failed (' + kind + '): ' + det + rt,
      };
    }
  }
  try {
    const env = envelope(seat, raw, rt, hint);
    const v = parseVerdictJson(seat, env.text, rt);
    if (TAGS.indexOf(v.verdict_tag as (typeof TAGS)[number]) === -1) {
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: seat "' + seat + '" verdict_tag "' + String(v.verdict_tag) + '" is outside the closed set.' + rt,
      );
    }
    if (STAND.indexOf(v.defense_standing as (typeof STAND)[number]) === -1) {
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: seat "' +
          seat +
          '" defense_standing "' +
          String(v.defense_standing) +
          '" is outside the closed set.' +
          rt,
      );
    }
    if (STAND.indexOf(v.challenge_standing as (typeof STAND)[number]) === -1) {
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: seat "' +
          seat +
          '" challenge_standing "' +
          String(v.challenge_standing) +
          '" is outside the closed set.' +
          rt,
      );
    }
    intOrFail(seat, 'conceded_links', v.conceded_links, rt);
    intOrFail(seat, 'challenger_conceded_links', v.challenger_conceded_links, rt);
    return { ok: true };
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    return {
      ok: false,
      kind: 'no_usable_judgment',
      detail: m.replace(rt, '').slice(0, 300),
      msg: m,
    };
  }
}

function normalizeSlotRuns(slotInput: unknown[] | SlotRunInfo | SlotRunInfo[], slotIndex: number): SlotRunInfo[] {
  const defaultNodeName = SLOT_NODES[slotIndex]?.[0] || `Panel Judge ${slotIndex + 1} openrouter`;
  if (Array.isArray(slotInput)) {
    const looksLikeRuns =
      slotInput.length > 0 &&
      slotInput.every(
        x =>
          Boolean(x && typeof x === 'object' && !Array.isArray(x) && ('items' in (x as object) || 'executed' in (x as object))),
      );
    if (looksLikeRuns) return slotInput as SlotRunInfo[];
    return [{ node_name: defaultNodeName, executed: true, items: slotInput }];
  }
  if (slotInput && typeof slotInput === 'object') {
    const s = slotInput as SlotRunInfo;
    return [{ node_name: s.node_name || defaultNodeName, executed: s.executed !== false, items: s.items || [] }];
  }
  return [];
}

function unwrapItemJson(item: unknown): Record<string, unknown> {
  if (item && typeof item === 'object' && !Array.isArray(item) && 'json' in item && Object.keys(item).length === 1) {
    return ((item as { json: Record<string, unknown> }).json || {}) as Record<string, unknown>;
  }
  return (item || {}) as Record<string, unknown>;
}

/**
 * Pure TypeScript equivalent of the Panel Check n8n Code node.
 * Preserves FAIL-CLOSED error strings and reserve single-seat substitution behavior verbatim.
 */
export function runPanelCheck(input: PanelCheckInput): PanelCheckOutputItem[] {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'MISSING_INPUT', 'panel-check input must be an object');
  }
  if (!input.init_seats || typeof input.init_seats !== 'object') {
    throw new ContractError(422, 'MISSING_INIT_SEATS', 'init_seats object is required');
  }
  if (!input.panel_build || !Array.isArray(input.panel_build.judges)) {
    throw new ContractError(422, 'MISSING_PANEL_BUILD', 'panel_build.judges array is required');
  }
  if (!Array.isArray(input.slots)) {
    throw new ContractError(422, 'MISSING_SLOTS', 'slots array is required');
  }

  const S = input.init_seats;
  const TOK = S.run_token;
  const RT = ' run_token=' + TOK;
  const FALLBACK_ON = input.fallback_on !== false;
  const P = mergeQrIntoPanelBuild(input.panel_build, input.qr_merge);
  const RES = input.resolve_seats?.reserve || null;

  interface FailEntry {
    slot: number;
    seat: string;
    model: string | null;
    kind: string;
    detail: string;
    msg: string;
    text: string | null;
    reason: string;
    http_status: number | null;
    body_chars: number | null;
    retried: boolean;
  }

  const fails: FailEntry[] = [];

  P.judges.forEach((jd, i) => {
    const slotRuns = normalizeSlotRuns(input.slots[i] ?? [], i);
    const ran = slotRuns.filter(r => r.executed !== false);
    const ranNames = ran.map((r, idx) => r.node_name || SLOT_NODES[i]?.[idx] || `Panel Judge ${i + 1} openrouter`);
    if (ran.length !== 1) {
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: panel slot ' +
          (i + 1) +
          ' (' +
          jd.seat +
          ') ran ' +
          ran.length +
          ' judge nodes [' +
          ranNames.join(', ') +
          '], expected exactly 1.' +
          RT,
      );
    }
    const items = ran[0].items;
    if (!items || items.length !== 1) {
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: ' + ranNames[0] + ' produced ' + (items ? items.length : 0) + ' items.' + RT,
      );
    }
    const raw = unwrapItemJson(items[0]);
    if (raw && raw.judges && raw.transcript_chars) {
      throw new ContractError(
        422,
        'FAIL_CLOSED',
        'FAIL-CLOSED: ' + ranNames[0] + ' output is the build item passed through, not a provider response.' + RT,
      );
    }

    const seatHint = { fam: jd.fam ?? null, api_model: jd.api_model ?? null };
    let c = classify(jd.seat, raw, RT, seatHint);
    if (S.dry === true && S.test_fail_seat === jd.seat) {
      c = {
        ok: false,
        kind: 'test',
        detail: 'dry test input test_fail_seat',
        msg: 'FAIL-CLOSED: seat "' + jd.seat + '" marked failed by the dry test input test_fail_seat.' + RT,
      };
    }

    const g4 = (() => {
      let t0: string | null = null;
      try {
        t0 = envelope(jd.seat, raw, RT, seatHint).text;
      } catch {
        t0 = null;
      }
      const j = (raw || {}) as Record<string, unknown>;
      const choices = Array.isArray(j.choices) ? (j.choices as Array<Record<string, unknown>>) : null;
      const ch = choices && choices[0] ? choices[0] : null;
      const chMsg = ch && (ch.message as Record<string, unknown> | undefined);
      const hasRespOut =
        Array.isArray(j.output) ||
        typeof j.output_text === 'string' ||
        Boolean(j.output && typeof j.output === 'object');
      const respFailed =
        (typeof j.status === 'string' && j.status.toLowerCase() === 'failed') ||
        Boolean(!j.output && typeof j.__type === 'string' && j.__type.trim()) ||
        Boolean(
          j.base_resp &&
            typeof j.base_resp === 'object' &&
            Number((j.base_resp as Record<string, unknown>).status_code || 0) !== 0,
        );
      const empty =
        !j.error &&
        !respFailed &&
        (Object.keys(j).length === 0 ||
          Boolean(ch && !(chMsg && typeof chMsg.content === 'string' && chMsg.content.trim())) ||
          Boolean(hasRespOut && !(t0 != null && String(t0).trim())) ||
          (typeof j.data === 'string' && !j.data.trim()) ||
          (t0 != null && !String(t0).trim()));
      const st = (() => {
        const e = j.error as Record<string, unknown> | undefined;
        const rc =
          e && typeof e === 'object'
            ? [e.httpCode, e.status, e.statusCode, e.code].find(x => x != null && x !== '')
            : null;
        const rn = Number(rc);
        return rc != null && Number.isInteger(rn) && rn >= 100 && rn < 600 ? rn : null;
      })();
      return {
        reason:
          c.kind === 'timeout'
            ? 'timeout'
            : c.kind === 'refused'
              ? 'refused'
              : c.kind === 'error'
                ? 'error'
                : c.kind === 'test'
                  ? 'test'
                  : empty
                    ? 'empty reply'
                    : 'unreadable',
        http_status: st,
        body_chars: t0 == null ? (empty ? 0 : null) : String(t0).length,
        retried: Array.isArray(input.panel_empty_retry_collect)
          ? input.panel_empty_retry_collect.some(
              it => Boolean(it && Number(it.ppj_slot) === i + 1 && it.retried === true),
            )
          : false,
      };
    })();

    if (!c.ok) {
      let txt: string | null = null;
      try {
        txt = envelope(jd.seat, raw, RT, seatHint).text;
      } catch {
        try {
          txt = JSON.stringify(raw);
        } catch {
          txt = null;
        }
      }
      fails.push({
        slot: i,
        seat: jd.seat,
        model: jd.api_model || null,
        kind: c.kind,
        detail: c.detail,
        msg: c.msg,
        text: txt,
        ...g4,
      });
    }
  });

  if (fails.length === 0) return [{ run_token: TOK, sub: null }];

  const testOn = S.dry === true && S.test_fail_seat !== null && S.test_no_fallback !== true;
  const allowed = testOn || (FALLBACK_ON && !(S.dry === true && S.test_no_fallback === true));

  if (fails.length === 1 && allowed && RES) {
    const f = fails[0];
    const at = typeof input.now_iso === 'string' && input.now_iso ? input.now_iso : new Date().toISOString();
    return [
      {
        run_token: TOK,
        sub: {
          slot: f.slot,
          failed_seat: f.seat,
          substitute: RES.seat,
          failure_kind: f.kind,
          detail: f.detail,
          at,
          reason: f.reason,
          http_status: f.http_status,
          body_chars: f.body_chars,
          retried: f.retried,
        },
        failed_raw: {
          seat: f.seat,
          model: f.model,
          kind: f.kind,
          detail: (f.reason ? f.reason + ': ' : '') + f.detail,
          text: f.text,
          at,
        },
      },
    ];
  }

  throw new ContractError(
    422,
    'FAIL_CLOSED',
    fails[0].msg +
      (fails.length > 1
        ? ' [' + fails.length + ' panel seats failed: ' + fails.map(f => f.seat).join(', ') + '; one substitution per run]'
        : '') +
      (fails.length === 1 && allowed && !RES ? ' [no reserve seat is free]' : ''),
  );
}
