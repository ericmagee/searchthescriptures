import { ContractError, type PassScope } from '../core/contracts.ts';
import {
  eplOk,
  normalizeSeatFirstLine,
  parseEs2Replies,
  parseResendV1Replies,
  RX_ENF,
  RX_SEAT_ONLY,
  type EnforcerItemMeta,
} from '../core/enforcer_parse.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import {
  ES2_SEMANTIC_USER_APPENDIX,
  LAYER_B_SEMANTIC_SYSTEM_PROMPT,
} from '../prompts/panel_prompts.ts';

function assertScope(scope: unknown): PassScope {
  if (scope === undefined) return 'panel';
  if (scope === 'panel' || scope === 'alternate' || scope === 'r2') return scope;
  throw new ContractError(422, 'INVALID_SCOPE', `scope must be panel | alternate | r2, got ${String(scope)}`);
}

export interface RetryBuildEntry {
  esr_retry?: boolean;
  esr_of?: number;
  ids?: EnforcerItemMeta[];
  body?: Record<string, unknown>;
  model?: string;
  run_token?: unknown;
}

export interface EnforcerBuildBatch {
  je_skip?: boolean;
  ids?: EnforcerItemMeta[];
  body?: {
    model?: string;
    max_tokens?: number;
    messages?: Array<{ role: string; content: string }>;
  };
  model?: string;
  run_token?: unknown;
}

export interface ResendBuildInput {
  scope?: PassScope;
  retry_build?: RetryBuildEntry[];
  retry_call_executed?: boolean;
  retry_responses?: unknown[];
  enforcer_build?: EnforcerBuildBatch[];
  enforcer_call_executed?: boolean;
  enforcer_responses?: unknown[];
}

export type ResendBuildOutputItem =
  | { ers_resend: false }
  | {
      ers_resend: true;
      ers_k: number;
      ers_why: string;
      body: Record<string, unknown>;
      model?: string;
      run_token?: unknown;
      s2_build_error?: string;
    }
  | {
      ers_resend: true;
      ers_s2: true;
      s2_call: number;
      s2_calls: number;
      ids: EnforcerItemMeta[];
      body: {
        model: string;
        max_tokens: number;
        temperature: number;
        messages: Array<{ role: string; content: string }>;
      };
      model: string;
      run_token: unknown;
      s2_build_error?: string;
    };

/**
 * Pure TypeScript equivalent of Judge Enforcer Resend Build (Panel / Alt / R2 Alt),
 * including failed retry-half resend AND Package B bidirectional 1C second-sample (pkgES2) build.
 */
/**
 * Wave AB (`BUG-TS24-ES2`) + Wave AC (`WALL-15495..15498` `E1`/`E3`/`E5` + `WALL-15506 P1`/`P4`/`P5`):
 * ALL substantive Judge Enforcer rules guarded by independent second-family semantic consensus (`pkgES2`),
 * including `E-TALLY` and `E-REREAD`, over BOTH `DISAGREE` and `AGREE` verdicts.
 */
export const ES2_RULES = new Set([
  'E-ANS',
  'E-COL',
  'E-PREM',
  'E-KEY',
  'E-HOLD',
  'E-RES',
  'E-TALLY',
  'E-REREAD',
]);

export type SemanticEntailmentVerdict = 'SUPPORTED' | 'OPPOSES' | 'NON_SEQUITUR';

function extractEntailmentVerdict(text: string): SemanticEntailmentVerdict | null {
  const entM = String(text || '')
    .replace(/[*`]+/g, '')
    .match(/\bENTAILMENT\s*:\s*(SUPPORTED|OPPOSES|NON[_\s-]?SEQUITUR)\b/i);
  if (!entM) return null;
  const raw = entM[1].toUpperCase();
  if (raw === 'SUPPORTED' || raw === 'OPPOSES') return raw;
  return 'NON_SEQUITUR';
}

/**
 * Parses `ENTAILMENT: SUPPORTED | OPPOSES | NON_SEQUITUR` labels per item ID from a `Layer B`
 * second-family semantic reply, aligned 100% with `parseEs2Replies` ID normalization (seat-first
 * `ENFORCER: qwen4max (B1.1)`, `ITEM|ANSWER|ID B1.1`, base-ID expansion via `expectedIds`/`eplOk`,
 * and positional seat-only replies; `DEF-WAC1-2`).
 */
export function parseEs2SemanticEntailment(
  replyText: string,
  expectedIds?: EnforcerItemMeta[],
): Record<string, SemanticEntailmentVerdict> {
  const out: Record<string, SemanticEntailmentVerdict> = {};
  const seatOnlyLines: Array<{ seat: string; ent: SemanticEntailmentVerdict }> = [];
  const idsList = Array.isArray(expectedIds) ? expectedIds : [];

  for (const rawLine of String(replyText || '').split(/\r?\n/)) {
    const ent = extractEntailmentVerdict(rawLine);
    if (!ent) continue;
    const { line: normLine } = normalizeSeatFirstLine(rawLine);
    if (!normLine) continue;

    const m = normLine.match(RX_ENF);
    if (m) {
      let idKey = m[1].toUpperCase();
      if (!/\./.test(idKey) && idsList.length > 0) {
        const cands = idsList.filter(x => String(x.id).toUpperCase().startsWith(`${idKey}.`));
        if (cands.length > 1 && eplOk(cands)) {
          for (const x of cands) {
            const cid = String(x.id).toUpperCase();
            if (!out[cid]) out[cid] = ent;
          }
          continue;
        }
        if (cands.length === 1) {
          idKey = String(cands[0].id).toUpperCase();
        } else if (cands.length > 1) {
          continue;
        }
      }
      out[idKey] = ent;
      continue;
    }

    const s = normLine.match(RX_SEAT_ONLY);
    if (s && !/^[BVKYHZPRST]\d/i.test(s[1])) {
      seatOnlyLines.push({ seat: s[1].toLowerCase(), ent });
      continue;
    }

    const fallbackIdM = normLine.match(/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([A-Z0-9_.-]+)\b/i);
    if (fallbackIdM) {
      out[fallbackIdM[1].toUpperCase()] = ent;
    }
  }

  if (
    seatOnlyLines.length > 0 &&
    idsList.length === seatOnlyLines.length &&
    seatOnlyLines.map(x => x.seat).join('|') === idsList.map(x => String(x.seat || '').toLowerCase()).join('|')
  ) {
    idsList.forEach((x, idx) => {
      const cid = String(x.id).toUpperCase();
      if (!out[cid]) out[cid] = seatOnlyLines[idx].ent;
    });
  }

  return out;
}

function stripLeadingEntailmentTag(why: string): string {
  return String(why || '')
    .replace(/^\s*ENTAILMENT\s*:\s*(?:SUPPORTED|OPPOSES|NON[_\s-]?SEQUITUR)\s*(?:--|\u2014|\u2013|:)?\s*/i, '')
    .trim();
}

export function runResendBuild(input: ResendBuildInput): ResendBuildOutputItem[] {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'MISSING_INPUT', 'resend-build input must be an object');
  }
  assertScope(input.scope);

  const RB = Array.isArray(input.retry_build) ? input.retry_build : [];
  const out: ResendBuildOutputItem[] = [];
  const retryExec = input.retry_call_executed !== false;
  const RR = retryExec && Array.isArray(input.retry_responses) ? input.retry_responses : [];

  if (RR.length) {
    RB.forEach((h, k) => {
      const r = RR[k] as { choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }> } | undefined;
      const c = r && Array.isArray(r.choices) && r.choices[0];
      const w = !c
        ? 'no choices'
        : !String((c.message && c.message.content) || '').trim()
          ? c.finish_reason === 'length'
            ? 'empty content (finish_reason length)'
            : 'empty content'
          : null;
      if (h && h.esr_retry === true && h.body && w) {
        out.push({
          ers_resend: true,
          ers_k: k,
          ers_why: w,
          body: h.body,
          model: h.model,
          run_token: h.run_token,
        });
      }
    });
  }

  try {
    const B = Array.isArray(input.enforcer_build) ? input.enforcer_build : [];
    const enfExec = input.enforcer_call_executed !== false;
    const R0 = enfExec && Array.isArray(input.enforcer_responses) ? input.enforcer_responses : [];
    const first = B[0] || ({} as EnforcerBuildBatch);

    if (!first.je_skip && B.length && R0.length) {
      let nb = B.slice();
      let nr = R0.slice();
      if (RR.length) {
        const nbx: EnforcerBuildBatch[] = [];
        const nrx: unknown[] = [];
        B.forEach((b, i) => {
          const hs = RB.map((h, k) => ({ h, r: RR[k] })).filter(
            z => z.h && z.h.esr_retry === true && z.h.esr_of === i,
          );
          if (!hs.length) {
            nbx.push(b);
            nrx.push(R0[i]);
            return;
          }
          for (const z of hs) {
            nbx.push({
              ...b,
              ids: z.h.ids,
              body: z.h.body as EnforcerBuildBatch['body'],
            });
            nrx.push(z.r || {});
          }
        });
        nb = nbx;
        nr = nrx;
      }

      const V1 = parseResendV1Replies(nb, nr);
      const byBlk = new Map<string, { bk: string; blk: string; ids: EnforcerItemMeta[] }>();
      let sys0: string | null = null;
      let hdr0: string | null = null;

      nb.forEach(b => {
        if (!b || !Array.isArray(b.ids) || !b.body || !Array.isArray(b.body.messages) || b.body.messages.length < 2) {
          return;
        }
        if (sys0 == null) sys0 = String(b.body.messages[0].content || '');
        const u = String(b.body.messages[1].content || '');
        const at = u.search(/\n\nITEM [A-Z]+\d+ \(/);
        if (hdr0 == null && at >= 0) {
          const h0 = u.slice(0, at);
          const pi = h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');
          hdr0 = pi >= 0 ? h0.slice(0, pi) : h0;
        }
        const blks: Record<string, string> = {};
        for (const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)) {
          const m = p.match(/^ITEM ([A-Z]+\d+) \(/);
          if (m) blks[m[1]] = p;
        }
        for (const x of b.ids) {
          const rule = String(x?.rule || '');
          if (!x || !ES2_RULES.has(rule)) continue;
          const id = String(x.id || '').toUpperCase();
          const v = V1[id];
          // Wave AC (`WALL-15497` `E3`/`E5`): enqueue BOTH `DISAGREE` AND `AGREE` into `pkgES2`!
          if (!v || (v.v !== 'DISAGREE' && v.v !== 'AGREE')) continue;
          if (v.v === 'DISAGREE') {
            if (rule === 'E-ANS') {
              const g0 = String(x.grade || '').toUpperCase();
              const g = g0 === 'FAILS' ? 'MISSES' : g0;
              if (!((g === 'MEETS' && v.right === 'MISSES') || (g === 'MISSES' && v.right === 'MEETS'))) continue;
            } else {
              if (!String(v.right || '').trim()) continue;
            }
          }
          const bk = id.split('.')[0];
          const blk = blks[bk];
          if (!blk) continue;
          let gEnt = byBlk.get(bk);
          if (!gEnt) {
            gEnt = { bk, blk, ids: [] };
            byBlk.set(bk, gEnt);
          }
          if (!gEnt.ids.some(z => String(z.id).toUpperCase() === id)) {
            gEnt.ids.push({ ...x, id });
          }
        }
      });

      if (byBlk.size && sys0 != null && hdr0 != null) {
        const CALL_CHARS = 40000;
        const batches: Array<Array<{ bk: string; ids: EnforcerItemMeta[]; txt: string }>> = [[]];
        let used = 0;
        for (const gEnt of byBlk.values()) {
          const rline =
            gEnt.ids.length > 1
              ? '\nREPLY LINES DUE FOR THIS ITEM: ' +
                gEnt.ids.map(y => y.id).join(', ') +
                ' (one ENFORCER line for each; the ITEM id alone is not a label)'
              : '\nREPLY LINE DUE FOR THIS ITEM: ' + gEnt.ids[0].id;
          const txt = gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/, '') + rline;
          const sz = txt.length + 2;
          if (used + sz > CALL_CHARS && batches[batches.length - 1].length) {
            batches.push([]);
            used = 0;
          }
          batches[batches.length - 1].push({ bk: gEnt.bk, ids: gEnt.ids, txt });
          used += sz;
        }
        const b0 = nb.find(x => x && x.body) || first;
        const mt = Math.max(Number(b0.body && b0.body.max_tokens) || 0, 16000);
        const sysWithSemantic = sys0!.includes('SECOND-FAMILY SEMANTIC')
          ? sys0!
          : `${LAYER_B_SEMANTIC_SYSTEM_PROMPT}\n\n${sys0!}`;
        batches.forEach((c, ci) => {
          if (!c.length) return;
          const body = {
            model: String(b0.model || ''),
            max_tokens: mt,
            temperature: 0,
            messages: [
              { role: 'system', content: sysWithSemantic },
              {
                role: 'user',
                content: hdr0! + ES2_SEMANTIC_USER_APPENDIX + '\n\n' + c.map(z => z.txt).join('\n\n'),
              },
            ],
          };
          out.push({
            ers_resend: true,
            ers_s2: true,
            s2_call: ci + 1,
            s2_calls: batches.length,
            ids: c.flatMap(z => z.ids),
            body,
            model: String(b0.model || ''),
            run_token: b0.run_token || first.run_token || null,
          });
        });
      }
    }
  } catch (__e) {
    if (out.length) {
      out[0].s2_build_error = String(__e instanceof Error ? __e.message : __e).slice(0, 200);
    }
  }

  return out.length ? out : [{ ers_resend: false }];
}

export interface Es2AdjudicateInput {
  scope?: PassScope;
  s2_build?: Array<{ ids?: EnforcerItemMeta[] }>;
  s2_responses?: unknown[];
  rows: Array<Record<string, unknown>>;
  s2_err?: string | null;
  /** Wave AC (`E3`/`P1`): optional Layer A inputs to validate Sample 2's own four-layer proof. */
  roundsText?: string | null;
  kjvMap?: Map<string, string> | Record<string, string> | null;
  kjvWordMap?: Map<string, string[]> | Record<string, string[]> | null;
  originalWords?: Array<{ book?: string; chapter?: number; verse?: number; strongs_number?: string | null }> | null;
  /** Wave AC (`WALL-15506 P1` / `Wave AB G3`): strict family/model independence guard. */
  primary_family?: string | null;
  s2_family?: string | null;
  primary_model?: string | null;
  s2_model?: string | null;
}

export interface Es2Stats {
  calls: number;
  asked: number;
  confirmed: number;
  held: number;
  semantic_held: number;
  fallback: number;
  errors: string[];
  load_error?: string;
}

export interface Es2AdjudicateOutput {
  es2: Es2Stats;
  rows: Array<Record<string, unknown>>;
}

/**
 * Pure TypeScript equivalent of pkgES2 adjudication + Wave AC Layer B fail-closed semantic gate:
 * - Enforces strict family/model independence (`P1` / `G3`): same-family or same-model sample 2 counts
 *   as UNAVAILABLE and FAILS CLOSED (`HOLD`).
 * - FAILS CLOSED on transport error / timeout / missing `!v2` (`G2` / `E3` -- never "sample 1 stands"!).
 * - Gates BOTH `DISAGREE` and `AGREE` rows (`WALL-15497`).
 * - Rejects `ENTAILMENT: OPPOSES` or `NON_SEQUITUR` AND runs deterministic `Layer A` on sample 2's
 *   reply when `roundsText` is provided (`E-4L-SEMANTIC-HELD`).
 */
export function runEs2Adjudicate(input: Es2AdjudicateInput): Es2AdjudicateOutput {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'MISSING_INPUT', 'es2-adjudicate input must be an object');
  }
  assertScope(input.scope);
  if (!Array.isArray(input.rows)) {
    throw new ContractError(422, 'MISSING_ROWS', 'rows array is required');
  }

  const s2B = Array.isArray(input.s2_build) ? input.s2_build : [];
  const s2R = Array.isArray(input.s2_responses) ? input.s2_responses : [];
  const rows = input.rows.map(r => ({ ...r }));

  const __es2: Es2Stats = {
    calls: s2B.length,
    asked: 0,
    confirmed: 0,
    held: 0,
    semantic_held: 0,
    fallback: 0,
    errors: [],
    ...(typeof input.s2_err === 'string' && input.s2_err ? { load_error: input.s2_err } : {}),
  };

  if (__es2.calls) {
    const pFam = String(input.primary_family || '').trim().toLowerCase();
    const sFam = String(input.s2_family || '').trim().toLowerCase();
    const pMod = String(input.primary_model || '').trim().toLowerCase();
    const sMod = String(input.s2_model || '').trim().toLowerCase();
    const sameFamilyViolation = Boolean((pFam && sFam && pFam === sFam) || (pMod && sMod && pMod === sMod));

    const { v2: __V2, errAt: __s2ErrAt, errors } = parseEs2Replies(s2B, s2R);
    __es2.errors.push(...errors);

    const entailmentById: Record<string, SemanticEntailmentVerdict> = {};
    s2R.forEach((resp, ci) => {
      const rec = resp as { choices?: Array<{ message?: { content?: unknown } }>; text?: unknown } | undefined;
      const txt =
        typeof resp === 'string'
          ? resp
          : String(rec?.choices?.[0]?.message?.content ?? rec?.text ?? '');
      if (txt) {
        Object.assign(entailmentById, parseEs2SemanticEntailment(txt, s2B[ci]?.ids));
      }
    });

    const __s2Ask = new Map<string, { id: string; ci: number; rule: string; flaggedLine: string }>();
    s2B.forEach((s, ci) => {
      (s.ids || []).forEach(x => {
        const key = String(x.seat) + '|' + String(x.item) + '|' + String(x.flagged_line);
        if (!__s2Ask.has(key)) {
          __s2Ask.set(key, {
            id: String(x.id).toUpperCase(),
            ci,
            rule: String(x.rule || ''),
            flaggedLine: String(x.flagged_line || ''),
          });
        }
      });
    });
    __es2.asked = __s2Ask.size;

    const rt = String(input.roundsText || '').trim();

    for (const r of rows) {
      const ruleStr = String(r.rule || '');
      if (!ES2_RULES.has(ruleStr)) continue;
      const ask = __s2Ask.get(String(r.seat) + '|' + String(r.item) + '|' + String(r.flagged_line));
      if (!ask) continue;

      const cr = String(r.cure_reason || '');
      const statusUp = String(r.cure_status || '').trim().toUpperCase();
      // Never resurrect a row ALREADY held by Layer A or another upstream hold!
      if (statusUp === 'HELD' || /^ENFORCER HELD\b/i.test(cr)) continue;

      const rm = cr.match(/^ENFORCER DISAGREE \(right: ([^)]+)\): ([\s\S]*?) \(judge wrote /);
      const isDisagreeRow = Boolean(rm);
      const isAgreeRow = !isDisagreeRow && statusUp === 'AGREE';
      if (!isDisagreeRow && !isAgreeRow) continue;

      const holdRow = (whyTag: string): void => {
        __es2.held++;
        __es2.semantic_held++;
        r.cure_status = 'HELD';
        const prefix = isAgreeRow
          ? `ENFORCER HELD (pkgES2, E-4L-SEMANTIC-HELD, E-4L-AGREE-HELD: ${whyTag})`
          : `ENFORCER HELD (pkgES2, E-4L-SEMANTIC-HELD, RECORD-ONLY, not sent: ${whyTag})`;
        r.cure_reason = isDisagreeRow ? cr.replace(/^ENFORCER DISAGREE/, prefix) : `${prefix}: ${cr}`;
      };

      if (sameFamilyViolation) {
        holdRow(
          `second sample family/model (${sFam || sMod}) matches primary (${pFam || pMod}) -- strict family independence required (P1/G3); fail-closed`,
        );
        continue;
      }

      const v2 = __V2[ask.id];
      if (!v2) {
        const ew = (__s2ErrAt[ask.ci] || 'no ENFORCER line for ' + ask.id).replace(/[()]/g, ' ').slice(0, 200);
        holdRow(`second sample unavailable -- fail-closed: ${ew}`);
        continue;
      }

      // Defense-in-depth (`DEF-WAC1-2`): extract ENTAILMENT from `v2.why` before stripping
      // in addition to `entailmentById[ask.id]` so NO `parseEs2Replies` format can bypass.
      const ent = entailmentById[ask.id] || extractEntailmentVerdict(String(v2.why || ''));
      if (ent === 'OPPOSES' || ent === 'NON_SEQUITUR') {
        holdRow(`second-family semantic check returned ENTAILMENT: ${ent}`);
        continue;
      }

      // Run deterministic Layer A on sample 2's reply when roundsText is provided
      const cleanS2Why = stripLeadingEntailmentTag(String(v2.why || ''));
      if (rt) {
        const s2LayerA = checkEnforcerFourLayerSubstance(cleanS2Why, ruleStr, rt, input.kjvMap || null, {
          verdict: v2.v === 'AGREE' ? 'AGREE' : 'DISAGREE',
          flaggedLine: ask.flaggedLine,
          kjvWordMap: input.kjvWordMap || null,
          originalWords: input.originalWords || null,
        });
        if (!s2LayerA.ok) {
          holdRow(`second sample failed Layer A: ${s2LayerA.missing.join('; ').replace(/[()]/g, ' ').slice(0, 220)}`);
          continue;
        }
      }

      if (isDisagreeRow) {
        const r1Right = rm![1].trim();
        if (v2.v === 'DISAGREE' && String(v2.right || '').trim().toUpperCase() === r1Right.toUpperCase()) {
          __es2.confirmed++;
          const n2 = cleanS2Why.replace(/[()]/g, ' ').slice(0, 300);
          r.cure_reason = cr.replace(
            / \(judge wrote /,
            ` [pkgES2 second sample confirmed DISAGREE (right: ${r1Right}${ent ? `; ENTAILMENT: ${ent}` : ''}): ${n2}] (judge wrote `,
          );
          continue;
        }
        const n2 = (v2.v + (v2.right ? ' right: ' + v2.right : '') + (cleanS2Why ? ': ' + cleanS2Why.slice(0, 300) : ''))
          .replace(/[()]/g, ' ');
        holdRow(`second sample read ${n2}`);
        continue;
      }

      // AGREE row
      if (v2.v === 'AGREE') {
        __es2.confirmed++;
        const n2 = cleanS2Why.replace(/[()]/g, ' ').slice(0, 240);
        r.cure_reason = `${cr} [pkgES2 second sample confirmed AGREE${ent ? ` (ENTAILMENT: ${ent})` : ''}: ${n2}]`;
        continue;
      }
      const n2 = (v2.v + (v2.right ? ' right: ' + v2.right : '') + (cleanS2Why ? ': ' + cleanS2Why.slice(0, 300) : ''))
        .replace(/[()]/g, ' ');
      holdRow(`second sample disagreed with AGREE and read ${n2}`);
    }
  }

  return { es2: __es2, rows };
}
