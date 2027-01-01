import { frozenKeystoneEnabled, reportWordsFrozen } from '../core/frozen_keystone_words.ts';
import { findPressListHeadingIndex } from '../core/press_list_heading.ts';
import { givenFactReport } from '../core/given_fact.ts';
import { nullKeystones } from '../core/frozen_keystone.ts';
import {
  buildCheckpointKjvAndLexiconMaps,
  buildStudentBadTestimonyReportJson,
  isBadTestimonyDashboardEnabled,
  renderBadTestimonyDashboardTranscriptSection,
  renderStudentBadTestimonyReportSection,
  resolveBadTestimonyDashboardConfig,
  type StudentBadTestimonyReportPayload,
} from '../core/bad_testimony_dashboard.ts';
import { formatAuditAccount } from '../core/audit_account.ts';
import { krulText, unwrapJudgeTextForDisplay } from '../core/cure.ts';
export { unwrapJudgeTextForDisplay };
import { formatJudgeExitInterviewSection } from '../core/exit_interview.ts';
import { displaySeatName } from '../core/model_display_names.ts';
import {
  buildRuling176SeatTrail,
  hasDualSelfSupportedStanding,
  pairPrimaryRemovedWithAlternates,
} from '../core/panel_pipeline.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import { withStepWords } from '../core/withdrawn_step.ts';
import { commit12GroundADraft5Enabled } from '../prompts/panel_prompts.ts';
import { auditHeldRecordCap, parseDeclaredLinks } from '../core/round_audit.ts';
import {
  nullKeystoneLine,
  STANDING_DEFINITIONS,
  formatStandingDisplay,
  parseLedgerDetailLine,
  resolveKeystoneStatusForResult,
  resolveStandingForResult,
} from '../core/verdict_ledger.ts';
import { CHARGE_NOT_KNOWN } from '../handlers/call_costs.ts';
import { buildDebateRowTokensPayload, DRIVE_STUDY_FOLDER_ID } from './transports.ts';
import type { CallCostEntry, DebateCheckpoint, EnforcerLogEntry, JudgeSeatOutcome, OrchestratorTransports } from './types.ts';

export interface FormatDebateMarkdownOptions {
  modelPrices?: Array<Record<string, unknown>> | null;
  runCostUsd?: number | null;
}

function readNumField(rec: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const k of keys) {
    const v = rec[k];
    if (v != null && v !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

/**
 * The name under which a call looks for its price, the same as in the database function `record_debate_row_tokens`.
 * Only a row of exactly this name gives a price; the row of a shorter name never does (Wall 18862 item 3).
 */
export function priceRowName(model: string): string {
  return String(model || '')
    .trim()
    .toLowerCase()
    .replace(/^models\//, '')
    .replace(/^(?:openai|google|anthropic|x-ai|xiaomi|deepseek|qwen|meta|moonshotai|moonshot)\//, '')
    .replace(/^(claude-[a-z-]+-)(\d+)\.(\d+)/, '$1$2-$3');
}

/**
 * Estimates per-call USD for Drive Section 14 (`NEW-TS1-7`):
 * 1. Measured OpenRouter `c.b` -> `'billed'`
 * 2. Already-priced `c.usd` or `c.cost_usd > 0` -> `'price list'` (or `c.src`)
 * 3. Token pricing from `public.model_prices` rows (`i` uncached + `cr` cache read + `w5`/`w1` cache write + `o` output) -> `'price list'`
 */
export function resolveCallCostUsd(
  c: CallCostEntry,
  priceRows?: Array<Record<string, unknown>> | null,
): { usd: number | null; src: 'billed' | 'price list' | 'unpriced' } {
  // Wave AN v4 (`WALL-15725 T4`): timed-out/errored calls (`priced: false`) MUST stay unpriced
  // (`usd: null`) and never fall through to `model_prices` as `$0.000000`.
  if (c.priced === false) {
    return { usd: null, src: 'unpriced' };
  }
  if (c.b != null && Number.isFinite(Number(c.b))) {
    return { usd: Number(c.b), src: 'billed' };
  }
  const rawRec = c as unknown as Record<string, unknown>;
  if (c.usd != null && Number.isFinite(Number(c.usd)) && Number(c.usd) > 0) {
    const s = rawRec.src === 'billed' ? 'billed' : 'price list';
    return { usd: Number(c.usd), src: s };
  }
  if (c.cost_usd != null && Number.isFinite(Number(c.cost_usd)) && Number(c.cost_usd) > 0) {
    return { usd: Number(c.cost_usd), src: 'price list' };
  }
  if (Array.isArray(priceRows) && priceRows.length) {
    const rawModel = String(c.m || c.model || '').trim().toLowerCase();
    const name = priceRowName(rawModel);
    const hit = name ? priceRows.find(r => String(r.model ?? '').trim().toLowerCase() === name) : undefined;
    if (hit) {
      const inRate = readNumField(hit, ['input_per_m', 'in_per_m', 'input_per_mtok', 'input_price', 'in_usd_per_m']) ?? 0;
      const outRate = readNumField(hit, ['output_per_m', 'out_per_m', 'output_per_mtok', 'output_price', 'out_usd_per_m']) ?? 0;
      const crRate = readNumField(hit, ['cache_read_per_m', 'cr_per_m', 'cache_read_per_mtok', 'cache_read_price', 'cache_read_usd_per_m']) ?? inRate;
      const w5Rate = readNumField(hit, ['cache_write_5m_per_m', 'cache_write_per_m', 'w5_per_m', 'cache_write_per_mtok', 'cache_write_usd_per_m']) ?? inRate;
      const w1Rate = readNumField(hit, ['cache_write_1h_per_m', 'w1_per_m']) ?? w5Rate;
      const iTok = Number(c.i ?? c.prompt_tokens ?? 0);
      const crTok = Number(c.cr ?? 0);
      const w5Tok = c.ov ? 0 : Number(c.w5 ?? 0);
      const w1Tok = Number(c.w1 ?? 0);
      const oTok = Number(c.o ?? c.completion_tokens ?? 0);
      const rawUsd = (iTok * inRate + crTok * crRate + w5Tok * w5Rate + w1Tok * w1Rate + oTok * outRate) / 1_000_000;
      // Wave BE (`BUG-TS52-4`): match Postgres `record_debate_row_tokens` per-call `round(..., 6)`
      // so per-model sums and grand total match stored `debate_results.call_costs` / `run_cost_usd` 1:1.
      const usd = Math.round((rawUsd + 1e-12) * 1_000_000) / 1_000_000;
      if (Number.isFinite(usd)) {
        return { usd, src: 'price list' };
      }
    }
  }
  return { usd: null, src: 'unpriced' };
}

const DISPLAY_ACRONYMS: Record<string, string> = {
  glm: 'GLM',
  mimo: 'MiMo',
  gpt: 'GPT',
  deepseek: 'DeepSeek',
  minimax: 'MiniMax',
  kimi: 'Kimi',
};

const DISPLAY_FALLBACK: Record<string, string> = {
  claude: 'Sonnet 5.6',
  claude_synthesis: 'Sonnet 5.6',
  chatgpt: 'Terra 6.1',
  sol: 'Sol 6.1',
  sol62: 'Sol 6.2',
  astra63: 'Astra 6.3',
  luna: 'Luna 6',
  gemini: 'Gemini',
  grok: 'Grok 4.7',
  mimo: 'MiMo',
  opus: 'Opus 5.6',
  sonnet: 'Sonnet 5.6',
  glm: 'GLM 5.3',
  glm_legal: 'GLM 5.3 FlashX Legal',
  glm54: 'GLM 5.4',
  qwen: 'Qwen',
  qwen4max: 'Qwen 4 Max',
  deepseek: 'DeepSeek V4.1 Flash',
  deepseek_debate: 'DeepSeek V4.1 Flash',
  spark: 'Spark 1.3',
  ember11: 'Ember 1.1',
  minimax4: 'MiniMax M4',
  ergo: 'Ergo 1.0',
  argon: 'Gemini 4 Argon',
  neon: 'Gemini 4 Neon',
  hydrogen: 'Gemini 4 Hydrogen',
  helium: 'Gemini Helium',
  kimi32flash: 'Kimi K3.2 Flash',
};

/**
 * Full identifiable model names (`Ruling 248`, `WALL-18181`) for rendered transcript display
 * labels only; stored DB seat keys remain untouched. Exact whole-key matching only.
 */
export function formatTranscriptSeat(
  seat: string | null | undefined,
  apiModel?: string | null | undefined,
): string {
  return displaySeatName(seat, apiModel);
}

const CLAUSE_WHY: Record<string, string> = {
  'BROKEN-1': "the challenger refuted at least one of the defender's declared links from the text",
  'BROKEN-2': 'the defender withdrew more than half of the links it declared, or its conclusion link was conceded, withdrawn, or left without footing',
  'PARTIAL-1': 'the defender withdrew at least one declared link',
  'PARTIAL-2': "the defender's defense standing is COLLAPSED",
  'PARTIAL-3': "the defender's keystone link had an unmet exclusivity charge",
  'HELD-1': 'none of the conditions for BROKEN or chain collapse was met',
};

/**
 * Wave AV (`v0.58.0`, Ruling 131): resolves the authoritative per-seat transcript outcome
 * (`DEFENDER WINS` | `CHALLENGER WINS` | `UNDERDETERMINED`) without returning `PARTIAL`.
 * Priority: last `[AUDIT v61: ENGINE RESULT ... WORD: ...]` line in `raw_text`, else
 * `RESULT:` line in unwrapped `raw_text`, else non-`PARTIAL` `framework_verdict`, else `UNDERDETERMINED`.
 */
export function resolveSeatTranscriptOutcome(j: JudgeSeatOutcome): string {
  const raw = String(j.raw_text || '');
  let lastAuditWord = '';
  const auditRe = /\[AUDIT\s+v61:\s*ENGINE\s+RESULT[^\]]*?\bWORD:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = auditRe.exec(raw)) !== null) {
    lastAuditWord = m[1].toUpperCase();
  }
  if (lastAuditWord) return lastAuditWord;
  const unwrapped = unwrapJudgeTextForDisplay(raw);
  const resM = unwrapped.match(/^\s*(?:[*_`]+\s*)?RESULT\s*:\s*(?:[*_`]+\s*)?(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/im);
  if (resM) return resM[1].toUpperCase();
  const fv = String(j.framework_verdict || '').trim().toUpperCase();
  if (fv && fv !== 'PARTIAL') return fv;
  return 'UNDERDETERMINED';
}

function hasDecisiveResultLine(raw: string): boolean {
  return /^\s*(?:[*_`]+\s*)?RESULT\s*:\s*(?:[*_`]+\s*)?(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/im.test(
    String(raw || ''),
  );
}

function stripLegacyPartialPrefix(cleaned: string, rawForCheck?: string): string {
  const src = rawForCheck != null ? rawForCheck : cleaned;
  if (!hasDecisiveResultLine(src)) return cleaned;
  const lines = String(cleaned || '').split('\n');
  const cpIdx = lines.findIndex(l => /^\s*(?:#{1,4}\s*)?COLLISION\s+POINTS\b/i.test(l));
  const limit = cpIdx >= 0 ? cpIdx : Math.min(lines.length, 25);
  for (let i = 0; i < limit; i++) {
    if (/^\s*PARTIAL(?:\s*(?:\.|:|--|\u2014|\u2013))(?:\s+|$)/.test(lines[i])) {
      lines[i] = lines[i].replace(/^\s*PARTIAL(?:\s*(?:\.|:|--|\u2014|\u2013))\s*/, '');
    }
  }
  return lines.join('\n');
}

export function formatModelDisplayName(engine: unknown, apiModel?: unknown): string {
  const eng = String(engine ?? '').trim() || 'unknown';
  const m = String(apiModel ?? '').trim();
  if (m && m !== eng) {
    const slug = m.replace(/^[^/]+\//, '');
    const gptM = slug.match(/^gpt-([0-9.]+)-([a-z0-9]+)$/i);
    if (gptM) {
      const nm = gptM[2].charAt(0).toUpperCase() + gptM[2].slice(1);
      return `${nm} ${gptM[1]}`;
    }
    return slug
      .split(/[-_]+/)
      .filter(Boolean)
      .map(tok => {
        const low = tok.toLowerCase();
        if (DISPLAY_ACRONYMS[low]) return DISPLAY_ACRONYMS[low];
        return tok.charAt(0).toUpperCase() + tok.slice(1);
      })
      .join(' ');
  }
  return DISPLAY_FALLBACK[eng.toLowerCase()] || eng;
}

export function sanitizeDriveFileNameSegment(raw: string): string {
  return String(raw || '')
    .replace(/[?:/\\*"<>|]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildDriveFileName(cp: DebateCheckpoint, incomplete = false): string {
  const defEng = cp.seats?.defender?.seat || cp.request?.defender?.engine || 'unknown';
  const chalEng = cp.seats?.challenger?.seat || cp.request?.challenger?.engine || 'unknown';
  const D = sanitizeDriveFileNameSegment(formatModelDisplayName(defEng, cp.seats?.defender?.api_model)) || 'unknown';
  const C = sanitizeDriveFileNameSegment(formatModelDisplayName(chalEng, cp.seats?.challenger?.api_model)) || 'unknown';
  const date = String(cp.created_at || new Date().toISOString()).slice(0, 10);
  const topic = sanitizeDriveFileNameSegment(String(cp.request?.topic || 'untitled')) || 'untitled';
  const testPrefix = cp.request?.test_mode && incomplete ? 'TEST - ' : '';
  const incPrefix = incomplete || Boolean(cp.panel_meta?.panel_failed) ? 'INCOMPLETE - ' : '';
  return `${testPrefix}${incPrefix}Debate [${D} v ${C}] - ${topic} - ${date}.md`;
}

function demoteHeadings(txt: string): string {
  return String(txt || '').replace(/^(#{1,4})\s+/gm, (_, h: string) => '#'.repeat(Math.min(6, h.length + 2)) + ' ');
}

export function expandPlainRuleLines(md: string): string {
  return md
    .replace(
      /^CLAUSE: ((BROKEN|PARTIAL|HELD)-\d) -- counted after the judge's cure(?:; retracted: (.*))?$/gm,
      (_m, code: string, word: string, rx?: string) => {
        const why = CLAUSE_WHY[code] || `the judge applied rule ${code}`;
        const tail = ` (the clause counted after the judge's cure${rx ? `; retracted: ${rx}` : ''}).`;
        return word === 'PARTIAL'
          ? `Rule applied: ${why}${tail}`
          : `Rule applied: ${word}, because ${why}${tail}`;
      },
    )
    .replace(
      /^(> )?CLAUSE:\s*((BROKEN|PARTIAL|HELD)-\d)\s*(?:(?:--|\u2014|\u2013)\s*)?n=(\d+)\s+w=(\d+)\s+k=(\d+)\s*$/gm,
      (_m, qt: string, code: string, word: string, n: string, w: string, k: string) => {
        const why = CLAUSE_WHY[code] || `the judge applied rule ${code}`;
        const lead = word === 'PARTIAL'
          ? `Rule applied: ${why}.`
          : `Rule applied: ${word}, because ${why}.`;
        return `${qt || ''}${lead} The defender declared ${n} links, withdrew ${w}, and the challenger refuted ${k}.`;
      },
    );
}

/**
 * Matches live `Plain Rule Lines` `codes_left` metric: counts any remaining unexpanded
 * rule codes (`BROKEN-1`, `PARTIAL-1`, `HELD-1`, `2w > n`, `k >= 1`) before `## What the judges were sent`.
 */
export function countPlainRuleCodesLeft(md: string): number {
  const s = String(md || '');
  const sentAt = s.indexOf('\n## What the judges were sent\n');
  const head = sentAt >= 0 ? s.slice(0, sentAt) : s;
  return (head.match(/\bBROKEN-\d|\bPARTIAL-\d|\bHELD-\d|2w > n|k >= 1/g) || []).length;
}

/**
 * Exact port of live n8n `Format Markdown` `nameGuards(x)`:
 * expands bare guard codes into human-readable guard titles using the loaded guard map.
 */
export function nameGuards(
  text: unknown,
  guardsMap?: Record<string, string> | null,
): string {
  const GD = guardsMap || {};
  const gPfx = 'D' + 'G-';
  // Live Format Markdown L127 gshort(): truncate guard subjects to 80 chars
  const gshort = (raw: string): string => {
    const t = String(raw || '').replace(/"/g, "'").replace(/\s+/g, ' ').trim();
    return t.length > 80 ? t.slice(0, 77).trimEnd() + '...' : t;
  };
  const gq = (n: string): string => `"${gshort(String(GD[n] || ''))}"`;
  const gone = (n: string): string =>
    GD[n] != null ? `guard ${gq(n)} (${gPfx}${n})` : `guard ${gPfx}${n}`;
  const glist = (g: string, poss?: string): string => {
    const ns = g.match(/\d+/g) || [];
    if (poss && ns.length === 1) {
      return GD[ns[0]] != null ? `${gq(ns[0])} guard${poss} (${gPfx}${ns[0]})` : `guard ${gPfx}${ns[0]}${poss}`;
    }
    const p = ns.map((n, i) => (i ? gone(n).replace(/^guard /, '') : gone(n)));
    return p.length < 2 ? p.join('') : `${p.slice(0, -1).join(', ')} and ${p[p.length - 1]}`;
  };
  const cap = (y: string, off: number, str: string): string =>
    off === 0 || /(^|[.!?]\s+|\n[ \t>*_-]*)$/.test(str.slice(Math.max(0, off - 6), off))
      ? y.charAt(0).toUpperCase() + y.slice(1)
      : y;
  const nameOnly = (g: string, poss?: string): string => {
    const ns = g.match(/\d+/g) || [];
    if (poss && ns.length === 1) {
      return GD[ns[0]] != null ? `${gq(ns[0])} guard${poss} (${gPfx}${ns[0]})` : `${gPfx}${ns[0]}${poss}`;
    }
    const one = (n: string): string => (GD[n] != null ? `${gq(n)} (${gPfx}${n})` : `${gPfx}${n}`);
    const p = ns.map(one);
    return p.length < 2 ? p.join('') : `${p.slice(0, -1).join(', ')} and ${p[p.length - 1]}`;
  };
  const rx = new RegExp(`\\b(?:(an?|the)(\\s+(?:full\\s+)?))?(${gPfx}\\d+(?:\\s*/\\s*${gPfx}\\d+)*)(['\u2019]s)?`, 'gi');
  return String(text == null ? '' : text).replace(
    rx,
    (_m: string, art: string, mod: string, g: string, poss: string, off: number, str: string) =>
      !art
        ? nameOnly(g, poss)
        : cap(
            (/^an$/i.test(art) ? art.charAt(0) : art) +
              mod +
              glist(g, poss).replace(/^guard (?=.* and )/, 'guards '),
            off,
            str,
          ),
  );
}

/**
 * Exact port of live n8n `Format Markdown L361-409` `__SCNmk`:
 * classifies `SYNTHESIS CHECK (S-C)` lines (`charge` / `witness` / `means`),
 * suppresses false positives when the verse is already at hand (`kjvAtHand` / `inRefQuote`),
 * and attaches `[SYSTEM CHECK S-C: ...]` inline on the matching synthesis bullet.
 */
export function applySynthesisFootnotes(md: string, cp: DebateCheckpoint): string {
  const scLines = (cp.enforcer_state?.review_notes || []).filter(l => /SYNTHESIS CHECK \(S-C\) -- /.test(l));
  if (!scLines.length) return md;
  const synthHdr = '\n## Synthesis\n';
  const at = md.indexOf(synthHdr);
  if (at < 0) return md;
  const nextSec = md.indexOf('\n## ', at + synthHdr.length);
  const endIdx = nextSec >= 0 ? nextSec : md.length;
  let synthBody = md.slice(at, endIdx);
  const allRoundsText = Object.values(cp.rounds || {}).join('\n');
  const unattached: string[] = [];

  for (const rawSc of scLines) {
    const body = rawSc.replace(/^.*SYNTHESIS CHECK \(S-C\) --\s*/, '').replace(/\]\s*$/, '').trim();
    const kind =
      /\bcharge\b/i.test(body)
        ? 'charge'
        : /\bwitness\b/i.test(body)
          ? 'witness'
          : /\bmeans\b/i.test(body)
            ? 'means'
            : 'note';
    const refM = body.match(/\b((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+(?:-\d+)?)\b/);
    const ref = refM ? refM[1] : '';
    const qM = body.match(/["\u201c]([^"\u201d]{6,120})["\u201d]/);
    const quote = qM ? qM[1] : '';
    // kjvAtHand / inRefQuote false-positive suppression
    if (ref && quote) {
      const kjvAtHand = synthBody.includes(ref) && synthBody.toLowerCase().includes(quote.toLowerCase().slice(0, 24));
      const inRefQuote = allRoundsText.includes(ref) && allRoundsText.toLowerCase().includes(quote.toLowerCase().slice(0, 24));
      if (kjvAtHand && inRefQuote) continue;
    }
    const tag = ` [SYSTEM CHECK S-C (${kind}): ${body}]`;
    const lines = synthBody.split('\n');
    let attached = false;
    if (ref || quote) {
      const needle = ref || quote.slice(0, 24);
      for (let i = 0; i < lines.length; i++) {
        if (/^\s*(?:[-*+]|\d+[.)]|\|)\s/.test(lines[i]) && lines[i].includes(needle) && !lines[i].includes('[SYSTEM CHECK S-C')) {
          lines[i] = lines[i] + tag;
          attached = true;
          break;
        }
      }
    }
    if (attached) {
      synthBody = lines.join('\n');
    } else {
      unattached.push(`- [SYSTEM CHECK S-C (${kind}): ${body}]`);
    }
  }
  if (unattached.length) {
    synthBody += '\n\n' + unattached.join('\n');
  }
  return md.slice(0, at) + synthBody + md.slice(endIdx);
}

/**
 * Exact port of live n8n `Build Save Body L1` `__SYL`:
 * splices confirmed closing contradictions directly into the synthesis link table
 * (`| D<n> (engine) | **BROKEN** | ... |`) or inserts `**ENGINE: D<n> BROKEN** -- ...`
 * before `\n--- ORACLE_DEBATE_V1 ` (or EOF).
 */
export function spliceSynthesisClosingContradictions(
  synthesis: string,
  confirmed: Array<Record<string, unknown>>,
): string {
  if (!synthesis || !Array.isArray(confirmed) || !confirmed.length) return synthesis;
  const L = String(synthesis).split('\n');
  const T: string[] = [];
  const q = (x: unknown): string => String(x || '').replace(/\s+/g, ' ').replace(/\|/g, '/');
  for (const x of confirmed) {
    const sideKey = String(x.side || 'DEFENDER').toUpperCase();
    const prefix = sideKey === 'CHALLENGER' ? 'C' : 'D';
    const rawLink = String(x.link || '1').trim().replace(/^[DC]/i, '');
    const t = prefix + rawLink;
    const m =
      `confirmed closing contradiction (${q(x.id || 'close')}): ` +
      `earlier [${q(x.earlier_round || '')}] "${q(x.earlier_q || x.claim || '')}"; ` +
      `closing [${q(x.closing_round || '')}] "${q(x.closing_q || x.claim || '')}". Added by code after the closing check.`;
    const rowRe = new RegExp(`^\\|[\\s*]*${t}\\b`);
    const i = L.findIndex(l => rowRe.test(l));
    if (i < 0) {
      T.push(`**ENGINE: ${t} BROKEN** -- ${m}`);
    } else {
      const extraCols = ' |'.repeat(Math.max(0, L[i].split('|').length - 5));
      L.splice(i + 1, 0, `| ${t} (engine) | **BROKEN** | ${m} |${extraCols}`);
    }
  }
  const joined = L.join('\n');
  if (!T.length) return joined;
  const marker = '\n--- ORACLE_DEBATE_V1 ';
  const mIdx = joined.indexOf(marker);
  if (mIdx >= 0) {
    return joined.slice(0, mIdx) + '\n\n' + T.join('\n') + joined.slice(mIdx);
  }
  return joined + '\n\n' + T.join('\n');
}

/**
 * Extracts canonical `'FOOTED' | 'STRAINED' | 'SLACK' | null` chain mark matching
 * live n8n `Build Save Body L293`.
 */
export function extractCanonicalChainMark(
  judgments: JudgeSeatOutcome[],
  side: 'DEFENDER' | 'CHALLENGER',
): 'FOOTED' | 'STRAINED' | 'SLACK' | null {
  const rx = new RegExp(`^\\s*[*_\`]*${side}\\s+CHAIN\\s+MARK\\s*:\\s*[*_\`]*\\s*(FOOTED|STRAINED|SLACK)\\b`, 'im');
  for (const j of judgments) {
    const m = String(j.raw_text || '').match(rx);
    if (m) {
      const v = m[1].toUpperCase();
      if (v === 'FOOTED' || v === 'STRAINED' || v === 'SLACK') return v;
    }
  }
  return null;
}

function buildCostSectionMarkdown(
  cp: DebateCheckpoint,
  opts?: FormatDebateMarkdownOptions,
): string {
  const byModel = new Map<
    string,
    { calls: number; i: number; cr: number; w: number; o: number; usd: number; unpriced: number; sources: Set<string> }
  >();
  let billedTotal = 0;
  let priceListTotal = 0;
  let unpricedCalls = 0;
  const withoutRow = new Map<string, number>();
  const failedModels = new Set<string>();
  for (const c of cp.call_costs || []) {
    const key = c.m || c.model || 'unknown';
    const g = byModel.get(key) || {
      calls: 0,
      i: 0,
      cr: 0,
      w: 0,
      o: 0,
      usd: 0,
      unpriced: 0,
      sources: new Set<string>(),
    };
    g.calls++;
    g.i += Number(c.i ?? c.prompt_tokens ?? 0);
    g.cr += Number(c.cr ?? 0);
    g.w += (c.ov ? 0 : Number(c.w5 ?? 0)) + Number(c.w1 ?? 0);
    g.o += Number(c.o ?? c.completion_tokens ?? 0);
    const est = resolveCallCostUsd(c, opts?.modelPrices);
    if (est.usd != null) {
      g.usd += est.usd;
      g.sources.add(est.src);
      if (est.src === 'billed') billedTotal += est.usd;
      else priceListTotal += est.usd;
    } else {
      g.unpriced++;
      unpricedCalls++;
      if (c.priced === false) failedModels.add(key);
      if (c.priced !== false && opts?.modelPrices?.length) withoutRow.set(key, (withoutRow.get(key) || 0) + 1);
    }
    byModel.set(key, g);
  }
  const summedUsd = [...byModel.values()].reduce((acc, g) => acc + g.usd, 0);
  const totalUsd =
    opts?.runCostUsd != null && Number.isFinite(Number(opts.runCostUsd)) && Number(opts.runCostUsd) > 0
      ? Number(opts.runCostUsd)
      : summedUsd;
  const breakdownParts: string[] = [];
  if (billedTotal > 0) breakdownParts.push(`billed $${billedTotal.toFixed(6)}`);
  if (priceListTotal > 0) breakdownParts.push(`price list $${priceListTotal.toFixed(6)}`);
  if (unpricedCalls > 0) breakdownParts.push(`${unpricedCalls} unpriced; actual cost higher than recorded figure`);
  if (withoutRow.size > 0) {
    breakdownParts.push(`no price in the price list for ${[...withoutRow].map(([m, n]) => `${m} (${n} ${n === 1 ? 'call' : 'calls'})`).join(', ')}`);
  }
  const breakdownStr = breakdownParts.length ? ` (${breakdownParts.join('; ')})` : '';
  return (
    '## Cost of this run\n\n' +
    `Total recorded USD: $${totalUsd.toFixed(6)} across ${(cp.call_costs || []).length} call(s)${breakdownStr}.\n\n` +
    '| Model | Calls | Input | Cache Read | Cache Write | Output | USD | Source |\n|---|---|---|---|---|---|---|---|\n' +
    [...byModel.entries()]
      .map(
        ([m, g]) =>
          `| ${m} | ${g.calls} | ${g.i} | ${g.cr} | ${g.w} | ${g.o} | ${g.unpriced === g.calls ? (withoutRow.has(m) || !failedModels.has(m) ? 'no price' : CHARGE_NOT_KNOWN) : '$' + g.usd.toFixed(6) + (g.unpriced ? ` (${g.unpriced} unpriced)` : '')} | ${[...g.sources].join(', ') || 'unpriced'} |`,
      )
      .join('\n')
  );
}

export function computeDebateRuntimeSec(cp: DebateCheckpoint, nowMs?: number): number {
  const starts: number[] = [];
  const ends: number[] = [];
  let sumMs = 0;
  const cpStart = cp.created_at ? Date.parse(cp.created_at) : NaN;
  if (Number.isFinite(cpStart)) starts.push(cpStart);
  for (const [stageKey, st] of Object.entries(cp.stage_times || {})) {
    if (!st || typeof st !== 'object') continue;
    // Exclude PERSIST_AND_DRIVE so render-time transcripts (formatted before PERSIST_AND_DRIVE finishes)
    // match the saved checkpoint and SQL dash_odv1_debates()/dash_odv1_by_id() to the exact second.
    if (stageKey === 'PERSIST_AND_DRIVE') continue;
    const s = st.started_at ? Date.parse(st.started_at) : NaN;
    const e = st.finished_at ? Date.parse(st.finished_at) : NaN;
    if (Number.isFinite(s) && !Number.isFinite(cpStart)) starts.push(s);
    if (Number.isFinite(e)) ends.push(e);
    if (Number.isFinite(Number(st.elapsed_ms)) && Number(st.elapsed_ms) > 0) {
      sumMs += Number(st.elapsed_ms);
    }
  }
  const startMs = starts.length ? Math.min(...starts) : NaN;
  const endMs = ends.length ? Math.max(...ends) : sumMs > 0 ? NaN : nowMs != null ? nowMs : NaN;
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
    return Math.floor((endMs - startMs) / 1000);
  }
  return sumMs > 0 ? Math.floor(sumMs / 1000) : 0;
}

export function formatDebateRuntime(sec: number): string {
  const n = Math.floor(Number(sec));
  if (!Number.isFinite(n) || n <= 0) return '';
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}

/** The printed score names a keystone only when it is BROKEN, or NULL. The stored standing keeps its own word. */
const scoreStanding = (standing: string): string =>
  /^KEYSTONE (?:HELD|NOT CHALLENGED)$/i.test(String(standing || '').trim()) ? 'ONE LINK FAILED' : standing;
const scoreKeystone = (ks: string): string => (ks === 'BROKEN' || ks === 'NULL' ? ks : '');
/** A judge's sheet as it is SHOWN: its score reads as the first page does. The stored sheet, which the code reads, is untouched. */
const scoreLinesForPrint = (sheet: string): string => {
  const ld = parseLedgerDetailLine(sheet);
  const total = { DEFENSE: ld?.def_total_links, CHALLENGE: ld?.chal_total_links };
  const open = { DEFENSE: ld?.def_not_challenged_links, CHALLENGE: ld?.chal_not_challenged_links };
  return sheet
    .replace(/^\[LEDGER DETAIL -- [^\n]*\]\n?/gm, '')
    .replace(/^(?:CHALLENGER )?KEYSTONE: (?:(?:[CD]\d+|CK) -- )?(?:HELD|STANDS|NOT CHALLENGED|challenged, not broken|NO FOOTING|NARROWED \(EXCESS\)|NONE(?: \(no keystone named\))?)[ \t]*(?:\n|$(?![\s\S]))/gm, '')
    .replace(/^((DEFENSE|CHALLENGE) STANDING: )([^\n]*)$/gm, (_all, head: string, side: 'DEFENSE' | 'CHALLENGE', rest: string) =>
      head +
      rest
        .replace(/^(?:KEYSTONE HELD|KEYSTONE NOT CHALLENGED|ONE LINK FAILED)\b([^:]*)(?:: one link failed[^.]*\.)?/, 'ONE LINK FAILED$1')
        .replace(/ \(KEYSTONE\)/g, '')
        // A sheet stored before 12-29 counted the links nobody challenged in its second number.
        .replace(/, (\d+)\/(\d+) (?:OTHER )?LINKS SUSTAINED, (\d+) NOT CHALLENGED/, (count, x: string, y: string, n: string) =>
          Number(n) > 0 && Number(y) === total[side] && Number(n) === open[side]
            ? formatStandingDisplay(count.includes('OTHER ') ? 'KEYSTONE NULL' : '', { sustainedLinks: Number(x), totalLinks: Number(y), notChallengedLinks: Number(n), includeDefinition: false }).replace(/^[^,]*/, '')
            : count,
        ),
    );
};

/** The first page names a keystone only where a judge's own result for it is BROKEN: side, link (older sheets name none, or CK), and the judges who say so. */
function brokenKeystones(judges: JudgeSeatOutcome[]): string[] {
  const rows = (['DEFENDER', 'CHALLENGER'] as const).flatMap(side => {
    const re = side === 'DEFENDER' ? /^KEYSTONE: ([^\n]+?)\s*$/gm : /^CHALLENGER KEYSTONE: ([^\n]+?)\s*$/gm;
    const byLink = new Map<string, string[]>();
    for (const j of judges) {
      const text = String(j.raw_text || '');
      if (/^(?:DEFENSE|CHALLENGE) STANDING: NOT COUNTED/m.test(text)) continue;
      const m = /^(?:([CD]\d+)|CK)?(?: -- )?BROKEN$/.exec([...text.matchAll(re)].pop()?.[1] || '');
      if (m) byLink.set(m[1] || '', [...(byLink.get(m[1] || '') || []), formatTranscriptSeat(j.seat, j.api_model)]);
    }
    return [...byLink].map(([link, by]) => `- ${side === 'DEFENDER' ? 'Defender' : 'Challenger'}${link && `, ${link}`}: ${by.join(', ')}`);
  });
  return rows.length > 0 ? [`**KEYSTONE BROKEN:**\n${rows.join('\n')}`] : [];
}

const SIDE_NAME = { DEFENDER: 'Defender', CHALLENGER: 'Challenger' } as const;
/** A keystone that is no position is named on the first page as well: it decides, and no judge decided it. */
const nullKeystoneRows = (cp: DebateCheckpoint): string[] => {
  const nulls = nullKeystones(cp);
  return nulls.length === 0 ? [] : [
    `**KEYSTONE NULL:**\n${nulls.map(k => `- ${[SIDE_NAME[k.side], ...(k.none_declared ? [] : k.ids)].join(', ')}: ${nullKeystoneLine(k).replace(/^KEYSTONE NULL: /, '')}`).join('\n')}`,
  ];
};
/** The answers of the Central Enforcer on the keystone of round 1, under that round. */
function keystoneApprovals(cp: DebateCheckpoint, roundKey: 'D1' | 'C1'): string {
  const side = roundKey === 'D1' ? 'DEFENDER' : 'CHALLENGER';
  const record = cp.keystone_lines?.find(r => r.round_key === roundKey);
  const layersLine = (l?: Record<string, string>): string[] =>
    l ? [`- Layers of the declared footing: ${Object.entries(l).map(([k, v]) => `[${k.toUpperCase()}] ${v}`).join(' ')}`] : [];
  const act = record?.act;
  return (record?.approvals || [])
    .map(a => `\n\n**KEYSTONE (${side}): ${a.answer}**\n${[
      ...(a.line ? [`- Line: ${a.line}`] : []),
      `- Statement: ${a.statement || 'NONE'}`,
      ...(a.answer === 'NOT APPROVED' && a.undecided ? [`- What it leaves undecided: ${a.undecided}`] : []),
      ...layersLine(a.layers),
    ].join('\n')}`)
    .join('') + (act
      ? `\n\n**DECLARED ACT (${side}, ${act.link}): ${act.answer}**\n${[
        `- Line: ${act.line}`,
        ...(act.answer === 'APPROVED' ? [`- The words that state the act: "${act.quote}"`] : []),
        `- Statement: ${act.statement}`,
        ...layersLine(act.layers),
      ].join('\n')}`
      : '');
}

/**
 * Exact 14-section live `Format Markdown` + `Plain Rule Lines` transcript generator.
 */
export function formatDebateMarkdown(
  cp: DebateCheckpoint,
  incomplete = false,
  opts?: FormatDebateMarkdownOptions,
): string {
  const defEng = cp.seats?.defender?.seat || cp.request?.defender?.engine || 'unknown';
  const chalEng = cp.seats?.challenger?.seat || cp.request?.challenger?.engine || 'unknown';
  const D = formatModelDisplayName(defEng, cp.seats?.defender?.api_model);
  const C = formatModelDisplayName(chalEng, cp.seats?.challenger?.api_model);
  const date = String(cp.created_at || new Date().toISOString()).slice(0, 10);
  const runtimeStr = formatDebateRuntime(computeDebateRuntimeSec(cp, Date.now()));

  if (incomplete) {
    const r = cp.rounds || {};
    const partialJudges = [
      ...(cp.panel_judgments || []),
      ...(cp.alt1_judgments || []),
      ...(cp.alt2_judgments || []),
      ...(cp.alt3_judgments || []),
    ];
    const partialJudgeSec = partialJudges.length
      ? '## Partial Judgments Recorded Before Failure\n\n' +
        partialJudges
          .map(
            (j, idx) =>
              `### Partial judge ${idx + 1} (${formatTranscriptSeat(j.seat, j.api_model)} -- ${j.api_model}, ${j.role})\n` +
              `**Result:** ${resolveSeatTranscriptOutcome(j)} | **DEF:** ${scoreStanding(j.defense_standing)} (${j.conceded_links}) | **CHAL:** ${scoreStanding(j.challenge_standing)} (${j.challenger_conceded_links})\n\n` +
              expandPlainRuleLines(
                scoreLinesForPrint(
                  stripLegacyPartialPrefix(
                    unwrapJudgeTextForDisplay(j.raw_text || ''),
                    unwrapJudgeTextForDisplay(j.raw_text || ''),
                  ),
                ),
              ),
          )
          .join('\n\n')
      : '';
    const leadSingleJudge = partialJudges[0]?.raw_text ? unwrapJudgeTextForDisplay(partialJudges[0].raw_text) : null;
    const singleJudgeSec = `## Single judge\n\n${leadSingleJudge ? expandPlainRuleLines(scoreLinesForPrint(leadSingleJudge)) : '(not produced)'}`;
    const incSbItems = cp.enforcer_state?.sb_items || [];
    const incSbSec = incSbItems.length
      ? '## Enforcer send-back\n\n' +
        `Items sent: ${incSbItems.length}\n\n| Seat | Rule | Item | Status |\n|---|---|---|---|\n` +
        incSbItems
          .map(
            s =>
              `| ${formatTranscriptSeat(String(s.seat || ''))} | ${String(s.rule || '')} | ${String(s.item || '')} | ${String(s.status || '')} |`,
          )
          .join('\n')
      : '';
    const incCostSec = (cp.call_costs || []).length ? buildCostSectionMarkdown(cp, opts) : '';
    return [
      '# TRUTH App Debate (RUN INCOMPLETE)',
      `> **RUN INCOMPLETE:** ${cp.error || 'unknown failure'} (stage: ${cp.stage_cursor})`,
      `**Run Token:** ${cp.run_token}\n**Date:** ${date}${runtimeStr ? `\n**Runtime:** ${runtimeStr}` : ''}\n**Topic:** ${cp.request?.topic || 'untitled'}\n**Defender:** ${D} (${cp.request?.defender?.profile || 'unknown'})\n**Challenger:** ${C} (${cp.request?.challenger?.profile || 'unknown'})`,
      `## Constructive - Defender [CR1]\n${r.CR1 ? demoteHeadings(r.CR1) : '(not produced)'}`,
      `## Constructive - Challenger [DR1]\n${r.DR1 ? demoteHeadings(r.DR1) : '(not produced)'}`,
      `## Rebuttal - Defender [CR2]\n${r.CR2 ? demoteHeadings(r.CR2) : '(not produced)'}`,
      `## Rebuttal - Challenger [DR2]\n${r.DR2 ? demoteHeadings(r.DR2) : '(not produced)'}`,
      `## Link Examination - Defender [CR3]\n${r.CR3 ? demoteHeadings(r.CR3) : '(not produced)'}`,
      `## Link Examination - Challenger [DR3]\n${r.DR3 ? demoteHeadings(r.DR3) : '(not produced)'}`,
      `## Closing Statement - Defender [CR4]\n${r.CR4 ? demoteHeadings(r.CR4) : '(not produced)'}`,
      `## Closing Statement - Challenger [DR4]\n${r.DR4 ? demoteHeadings(r.DR4) : '(not produced)'}`,
      `## Synthesis\n${cp.synthesis ? demoteHeadings(cp.synthesis) : '(not produced)'}`,
      singleJudgeSec,
      partialJudgeSec,
      incSbSec,
      incCostSec,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  const allJudgments: JudgeSeatOutcome[] = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
    ...(cp.alt3_judgments || []),
  ];
  const seated = allJudgments.filter(j => !j.removed);
  const removed = allJudgments.filter(j => j.removed);
  const forfeitRec = cp.mid_debate_forfeit || null;
  const outcome =
    forfeitRec?.outcome || cp.panel_meta?.derived_outcome?.outcome || cp.score_result?.outcome || 'NO VERDICT';
  const panelSplit =
    forfeitRec?.panel_split ||
    cp.score_result?.panel_split ||
    cp.panel_meta?.derived_outcome?.panel_split ||
    '';
  const forfeitSec = forfeitRec
    ? [
        '## Whole-Debate Forfeit (Conceded Ground)',
        `**Offending Side(s):** ${forfeitRec.offending_sides.join(', ')} | **Stage:** ${forfeitRec.stage} | **Verdict:** ${forfeitRec.framework_verdict} | **Outcome:** ${forfeitRec.outcome} | **Split:** ${forfeitRec.panel_split}`,
        ...forfeitRec.findings.map(
          (f, idx) =>
            `### Finding ${idx + 1} (${f.side})\n` +
            `- **Prior Withdrawal/Concession [${f.prior_round}]:** "${f.prior_concession_quote}"\n` +
            `- **Later Affirmative Reliance [${f.later_round}]:** "${f.later_reliance_quote}"\n` +
            `- **Primary Enforcer (${formatTranscriptSeat(f.enforcer_seat)}):** ${f.enforcer_why}\n` +
            `- **Oversight Enforcer (${formatTranscriptSeat(f.oversight_seat)}):** ${f.oversight_why}`,
        ),
      ].join('\n\n')
    : '';

  // Wave BH (`BUG-TS56-2` / `Ruling 176` / `Ruling 179`): post-recompute Dual-SELF-SUPPORTED (0 vs 0) alarm
  const dualAlarmSeats = seated.filter(j =>
    hasDualSelfSupportedStanding(j.raw_text, j.defense_standing, j.challenge_standing),
  );
  const dualAlarmSeatSet = new Set(dualAlarmSeats.map(j => j.seat));
  const majForAlarm = seated.length >= 2 ? Math.floor(seated.length / 2) + 1 : 2;
  const defSelfAlarmCnt = seated.filter(j => {
    const ds = String(j.defense_standing || '').trim().toUpperCase();
    return ds === 'SELF-SUPPORTED' || ds === 'UNBROKEN' || ds === 'UNPROVEN';
  }).length;
  const chalSelfAlarmCnt = seated.filter(j => {
    const cs = String(j.challenge_standing || '').trim().toUpperCase();
    return cs === 'SELF-SUPPORTED' || cs === 'UNBROKEN' || cs === 'UNPROVEN';
  }).length;
  const dualAlarmPanelAgg =
    seated.length >= 2 && defSelfAlarmCnt >= majForAlarm && chalSelfAlarmCnt >= majForAlarm;
  const dualAlarmActive = dualAlarmSeats.length > 0 || dualAlarmPanelAgg;
  const dualAlarmSeatNames = (dualAlarmSeats.length > 0 ? dualAlarmSeats : seated)
    .map(j => formatTranscriptSeat(j.seat, j.api_model))
    .join(', ');
  const dualAlarmTrails = (dualAlarmSeats.length > 0 ? dualAlarmSeats : seated)
    .map(j => buildRuling176SeatTrail(j, cp.enforcer_log || []))
    .join(' ; ');

  const resolveSeatStandingView = (j: JudgeSeatOutcome) => {
    const seatOut = resolveSeatTranscriptOutcome(j);
    const defWon = seatOut === 'DEFENDER WINS';
    const chalWon = seatOut === 'CHALLENGER WINS';
    const ld = parseLedgerDetailLine(j.raw_text);
    const dSum = j.derived_outcome?.def_links_summary;
    const cSum = j.derived_outcome?.chal_links_summary;
    const rawDefKs =
      ld?.keystone ??
      j.derived_outcome?.keystone_status ??
      j.derived_outcome?.keystone ??
      (j.derived_outcome?.def_keystone_named === false ? 'NONE' : null);
    const rawChalKs =
      ld?.chal_keystone ??
      j.derived_outcome?.chal_keystone_status ??
      j.derived_outcome?.chal_keystone ??
      (j.derived_outcome?.chal_keystone_named === false ? 'NONE' : null);
    const defKs = resolveKeystoneStatusForResult(rawDefKs ?? 'NONE', defWon);
    const chalKs = resolveKeystoneStatusForResult(rawChalKs ?? 'NONE', chalWon);
    const defStanding = scoreStanding(resolveStandingForResult(
      ld?.def_standing ?? j.defense_standing,
      defWon,
      rawDefKs == null ? null : defKs,
    ));
    const chalStanding = scoreStanding(resolveStandingForResult(
      ld?.chal_standing ?? j.challenge_standing,
      chalWon,
      rawChalKs == null ? null : chalKs,
    ));
    const defSust = ld?.def_sustained_links ?? dSum?.sustained_links ?? null;
    const defTot = ld?.def_total_links ?? dSum?.total_links ?? null;
    const defNc = ld?.def_not_challenged_links ?? dSum?.not_challenged_links ?? null;
    const chalSust = ld?.chal_sustained_links ?? cSum?.sustained_links ?? null;
    const chalTot = ld?.chal_total_links ?? cSum?.total_links ?? null;
    const chalNc = ld?.chal_not_challenged_links ?? cSum?.not_challenged_links ?? null;
    const defDispShort = formatStandingDisplay(defStanding, {
      sustainedLinks: defSust,
      totalLinks: defTot,
      notChallengedLinks: defNc,
      keystoneFailed: defKs === 'BROKEN',
      ...(defKs === 'NULL' ? { keystoneStatus: defKs } : {}),
      noKeystoneNamed: dSum?.no_keystone_named,
      includeDefinition: false,
    });
    const chalDispShort = formatStandingDisplay(chalStanding, {
      sustainedLinks: chalSust,
      totalLinks: chalTot,
      notChallengedLinks: chalNc,
      keystoneFailed: chalKs === 'BROKEN',
      ...(chalKs === 'NULL' ? { keystoneStatus: chalKs } : {}),
      noKeystoneNamed: cSum?.no_keystone_named,
      includeDefinition: false,
    });
    const defDispFull = formatStandingDisplay(defStanding, {
      sustainedLinks: defSust,
      totalLinks: defTot,
      notChallengedLinks: defNc,
      keystoneFailed: defKs === 'BROKEN',
      keystoneStatus: defKs,
      sideWon: defWon,
      noKeystoneNamed: dSum?.no_keystone_named,
      includeDefinition: defStanding !== 'ONE LINK FAILED',
    });
    const chalDispFull = formatStandingDisplay(chalStanding, {
      sustainedLinks: chalSust,
      totalLinks: chalTot,
      notChallengedLinks: chalNc,
      keystoneFailed: chalKs === 'BROKEN',
      keystoneStatus: chalKs,
      sideWon: chalWon,
      noKeystoneNamed: cSum?.no_keystone_named,
      includeDefinition: chalStanding !== 'ONE LINK FAILED',
    });
    const defKsTail = scoreKeystone(defKs) && `, KS=${defKs}`;
    const chalKsTail = scoreKeystone(chalKs) && `, KS=${chalKs}`;
    const defCountTail = ld
      ? ` (${ld.def_breaks + ld.def_unfooted + ld.def_conceded + ld.def_narrow_cap + (ld.def_not_answered || 0)}: b=${ld.def_breaks}, u=${ld.def_unfooted}, c=${ld.def_conceded}, nc=${ld.def_narrow_cap}${ld.def_not_answered ? `, na=${ld.def_not_answered}` : ''}${defKsTail})`
      : ` (${j.conceded_links}${defKsTail})`;
    const chalCountTail = ld
      ? ` (${ld.chal_breaks + ld.chal_unfooted + ld.chal_conceded + ld.chal_narrow_cap + (ld.chal_not_answered || 0)}: b=${ld.chal_breaks}, u=${ld.chal_unfooted}, c=${ld.chal_conceded}, nc=${ld.chal_narrow_cap}${ld.chal_not_answered ? `, na=${ld.chal_not_answered}` : ''}${chalKsTail})`
      : ` (${j.challenger_conceded_links}${chalKsTail})`;
    return {
      seatOut,
      defStanding,
      chalStanding,
      defKs,
      chalKs,
      defDispShort,
      chalDispShort,
      defDispFull,
      chalDispFull,
      defCountTail,
      chalCountTail,
    };
  };

  // 1. Header
  const headerLines = [
    '# TRUTH App Debate',
    ...(cp.panel_meta?.panel_failed ? [`> **RUN INCOMPLETE:** ${cp.panel_meta.panel_failed}`] : []),
    `**Outcome:** ${outcome}${panelSplit ? ` (${panelSplit})` : ''}`,
    ...(dualAlarmActive
      ? [
          `> **[ALARM -- RULING 176] 0 vs 0 (0 FAILED vs 0 FAILED):** ${dualAlarmSeatNames} (${dualAlarmTrails})`,
        ]
      : []),
    `**Topic:** ${cp.request.topic}`,
    `**Date:** ${date}`,
    ...(runtimeStr ? [`**Runtime:** ${runtimeStr}`] : []),
    `**Defender:** ${D} (${cp.request.defender.profile})`,
    `**Challenger:** ${C} (${cp.request.challenger.profile})`,
    '**Judges:**\n' +
      seated
        .map((j, idx) => {
          const v = resolveSeatStandingView(j);
          const standingDetail = `DEF ${v.defDispShort}${v.defCountTail} vs CHAL ${v.chalDispShort}${v.chalCountTail}`;
          return `- Panel judge ${idx + 1}: ${formatTranscriptSeat(j.seat, j.api_model)} (${j.api_model}) -- ${v.seatOut} (${standingDetail})`;
        })
        .join('\n'),
    ...brokenKeystones(seated),
    ...nullKeystoneRows(cp),
    (() => {
      // Exact live Format Markdown L284-288: send_back + UNCURED + E-PREM/E-ANS listed per seat
      const openEnf = cp.enforcer_log.filter(
        e =>
          e.kind === 'send_back' &&
          String(e.cure_status || '').toUpperCase() === 'UNCURED' &&
          /^E-(?:PREM|ANS)$/i.test(String(e.rule || '')),
      );
      const bySeat = new Map<string, number>();
      for (const e of openEnf) {
        const s = formatTranscriptSeat(String(e.seat || 'unknown'));
        bySeat.set(s, (bySeat.get(s) || 0) + 1);
      }
      const seatSummary = bySeat.size
        ? ` (${[...bySeat.entries()].map(([s, n]) => `${s}: ${n}`).join(', ')})`
        : '';
      return (
        '**OPEN ENFORCER DISAGREEMENTS (recorded, not counted; rulings 428 and 490, ASK 396):** ' +
        `${openEnf.length}${seatSummary}`
      );
    })(),
  ].join('\n\n');

  // 2. Result table
  const resultRows = [
    '| Field | Value |',
    '|---|---|',
    `| Outcome | ${outcome} |`,
    `| Panel Split | ${panelSplit || 'none'} |`,
    ...(dualAlarmActive
      ? [
          `| Standing Alarm | ACTIVE (Ruling 176: 0 vs 0 -- 0 FAILED vs 0 FAILED -- ${dualAlarmSeatNames}) |`,
        ]
      : []),
    ...seated.map((j, idx) => {
      const v = resolveSeatStandingView(j);
      const standingCell = `DEF ${v.defDispShort}${v.defCountTail} / CHAL ${v.chalDispShort}${v.chalCountTail}`;
      return `| Panel judge ${idx + 1} (${formatTranscriptSeat(j.seat, j.api_model)}) | ${v.seatOut} -- ${standingCell}${dualAlarmSeatSet.has(j.seat) ? ' [ALARM: 0 vs 0]' : ''} |`;
    }),
    ...(allJudgments.some(j => j.removed)
      ? [
          `| Disqualified | ${allJudgments
            .filter(j => j.removed)
            .map(j => `${formatTranscriptSeat(j.seat, j.api_model)} (${j.removed_reason || 'removed'})`)
            .join('; ')} |`,
        ]
      : []),
    (() => {
      const seatedReserve =
        cp.seats?.reserve ||
        (() => {
          const sub = allJudgments.find(j => j.role === 'reserve');
          if (sub) return { seat: sub.seat, api_model: sub.api_model };
          if (cp.panel_substitution?.substitute) {
            const hit = allJudgments.find(j => j.seat === cp.panel_substitution!.substitute);
            return { seat: cp.panel_substitution.substitute, api_model: hit?.api_model || 'substitute' };
          }
          return null;
        })();
      return `| Reserve | ${seatedReserve ? `${formatTranscriptSeat(seatedReserve.seat, seatedReserve.api_model)} (${seatedReserve.api_model})` : 'none'} |`;
    })(),
    `| Run token | ${cp.run_token} (${date}) |`,
    ...(runtimeStr ? [`| Runtime | ${runtimeStr} |`] : []),
  ].join('\n');

  // 3. Citation check + Citation check of the synthesis
  const gFull = cp.grounding_full;
  const gSum = cp.grounding_summary;
  const synthCiteSec = gFull?.synthesis
    ? [
        '## Citation check of the synthesis',
        `Checked: ${gFull.synthesis.checked} | Matches: ${gFull.synthesis.matches} | Mismatches: ${gFull.synthesis.bad}`,
      ].join('\n\n')
    : '';
  const citationSec = [
    '## Citation check',
    `Checked: ${gFull?.checked ?? gSum?.citations_found ?? 0} | Matches: ${gFull?.matches ?? 0} | Not checked: ${gFull?.not_checked ?? 0} | L2 entries checked: ${gSum?.l2_words_checked ?? 0}`,
    gSum?.defender_new_verses_audit ? gSum.defender_new_verses_audit : '',
    synthCiteSec,
  ]
    .filter(Boolean)
    .join('\n\n');

  // 4. Debate rule violations
  const drvr = allJudgments.filter(j => j.drv_uncured > 0);
  const drvSec = drvr.length
    ? '## Debate rule violations\n\n| Seat | Role | Model | Uncured |\n|---|---|---|---|\n' +
      drvr.map(j => `| ${formatTranscriptSeat(j.seat, j.api_model)} | ${j.role} | ${j.api_model} | ${j.drv_uncured} |`).join('\n')
    : '';

  // 5. Alternate judges
  const altRows = [...cp.alt1_judgments, ...cp.alt2_judgments, ...(cp.alt3_judgments || [])];
  const altSec = altRows.length
    ? '## Alternate judges\n\n' +
      altRows
        .map(a => `- ${formatTranscriptSeat(a.seat, a.api_model)} (${a.api_model}, ${a.role}): ${a.removed ? 'NOT SEATED (' + (a.removed_reason || 'uncured') + ')' : 'SEATED (' + resolveSeatTranscriptOutcome(a) + ')'}`)
        .join('\n')
    : '';

  // 6. Enforcer send-back
  const sbItems = cp.enforcer_state?.sb_items || [];
  const sbSec = sbItems.length
    ? '## Enforcer send-back\n\n' +
      `Items sent: ${sbItems.length}\n\n| Seat | Rule | Item | Status |\n|---|---|---|---|\n` +
      sbItems
        .map(s => `| ${formatTranscriptSeat(String(s.seat || ''))} | ${String(s.rule || '')} | ${String(s.item || '')} | ${String(s.status || '')} |`)
        .join('\n')
    : '';

  // 7. How to read this debate (restored multi-part reader guide updated to current two-strike ledger rules)
  const howToRead = [
    '---',
    '## How to read this debate',
    '**The method.** Isaiah 28:10 (KJV): "For precept [must be] upon precept, precept upon precept; line upon line, line upon line; here a little, [and] there a little." The case is not one verse; it is verses laid on verses until the point stands. That is how these debates are built and how they are judged.',
    [
      '- **[L1] The KJV verse:** the verse itself, quoted whole and exact from the 1611 KJV.',
      '- **[L2] Source language:** the original Hebrew or Greek word behind the English.',
      '- **[L3] Cross-reference:** what the rest of scripture says.',
      `- **[L4] Inference:** ${CHAPTER2_LAYER4_RULE_VERBATIM}`,
    ].join('\n'),
    '**How the case is judged.** To win, the challenger must break the defender\'s chain, the linked argument the defender builds for the topic. Defeating one isolated non-keystone verse or term does not break the chain. A link fails when the other side shows from the text that the link cannot agree with the meaning of a verse pressed against it (with its layers) and its side shows no fit, or when the link is left without footing, conceded, or narrowed past the second valid narrowing. One failed link leaves either side ONE LINK FAILED unless its keystone is broken; the defender still wins when its chain does not fail. A side\'s chain fails when only its keystone fails (KEYSTONE BROKEN) or when 2 or more links fail (COLLAPSED). No one verse need state the contrary.',
    '**The link round and close rounds.** The challenger ends its second round ([DR2]), and the defender ends its link round ([CR3]), by listing up to six of the other side\'s inferences that it says have no footing. Each side then answers every item on the list against it in Round 3 ([CR3] for Defender, [DR3] for Challenger), showing the verses and layers it rests on or conceding that it has no footing. Round 4 gives each side a close ([CR4] for Defender, [DR4] for Challenger): no new verses may be introduced in Close (any verse not already cited in Rounds 1 to 3 is marked NEW IN CLOSE and is not counted), and the Defender\'s close answers witnesses still pressed against its chain without grading or pressing Challenger links.',
    '**Labels in the judges\' texts.** [CR1], [CR2], [CR3], and [CR4] are the Defender\'s rounds 1 to 4; [DR1], [DR2], [DR3], and [DR4] are the Challenger\'s rounds 1 to 4. D1, D2, and so on are the links of the Defender\'s declared chain in [CR1], where the last link (Dn) is the Defender\'s keystone. C1, C2, and so on are the Challenger\'s premises answered in [DR3] (from the list charged in [CR3]), and CK is the Challenger\'s Round 1 final conclusion keystone.',
    '**How each judge reaches a verdict.** Every judge grades each link, pressed witness, and collision on the shared checklist, and each seat\'s outcome is derived symmetrically from the two chains:',
    [
      '- **HELD (Defender Wins):** the Defender\'s chain stands and the Challenger\'s chain fails, OR both chains stand (an unbroken Defense holds on 0 vs 0).',
      '- **BROKEN (Challenger Wins):** the Defender\'s chain collapses (2 or more failed links, or its keystone is broken or conceded) and the Challenger\'s chain stands.',
      '- **UNDERDETERMINED:** both chains collapse, or no valid 2-of-3 panel majority exists.',
    ].join('\n'),
    '**One rulebook.** Every panel judge applies these same rules, and each adverse or contested ruling is checked against the 1611 KJV and the debate record.',
    '**What else decides a link.**',
    [
      commit12GroundADraft5Enabled()
        ? `- **UNFOOTED_L4 and unanswered pressed witnesses.** A link is graded UNFOOTED_L4 (and counts as a failed link) when its [L4] fails the Chapter 2 rule ("${CHAPTER2_LAYER4_RULE_VERBATIM}") or rests on circular footing, or when a witness carried under PRESSED WITH: beside a numbered premise on the opposing list goes unanswered. Only a verse under PRESSED WITH: counts as a pressed witness; an incidental verse on a "cited in" line or mentioned in prose is not a witness and leaving it unanswered does not count.${givenFactReport()}`
        : '- **UNFOOTED_L4 and unanswered pressed witnesses.** A link is graded UNFOOTED_L4 (and counts as a failed link) when it asserts a conclusion with no layer footing or fewer than two lower layers exhibited, or when a witness carried under PRESSED WITH: beside a numbered premise on the opposing list goes unanswered. Only a verse under PRESSED WITH: counts as a pressed witness; an incidental verse on a "cited in" line or mentioned in prose is not a witness and leaving it unanswered does not count.',
      withStepWords('- **CONCEDED.** A link is graded CONCEDED when that side explicitly surrenders the link, replaces its Round 1 claim with a different claim under the same link number, or enters its own grant of a fact that a Round 1 position sentence of that link needs with no kept words carrying it.', 'the report, CONCEDED', 28),
      withStepWords('- **NARROWING vs. REWRITE.** A narrowing touches at most one Round 1 position sentence of a link (a dropped Round 1 step counts as a changed sentence) and is NARROWED_SPARED only when the kept words by themselves still carry that touched sentence. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is graded CONCEDED. Up to two valid narrowings are spared; each narrowing after the second counts as a failed link.', 'the report, NARROWING', 29, 30),
      '- **VERSE CITATION (whole-verse rule).** A verse counts as evidence, footing, a witness, or an answer only when its book, chapter, and verse are stated and the exact 1611 KJV wording is written whole. Paraphrased, misquoted, or unreferenced text does not count.',
      '- **VOID PREMISE.** A premise charged without a verbatim quote from an earlier round of the opponent, or charged in terms stronger than its quote, is VOID and counts for neither side; a conceded answer to a void premise is not a concession.',
      withStepWords(reportWordsFrozen('- **KEYSTONE (both sides).** The keystone is the last line of each side\'s Round 1 declared chain (or topic answer): Dn for Defender and CK for Challenger. A keystone explicitly withdrawn, conceded, textually broken, or contradicted or agreed against by that side\'s own words in any round (automatic concede) collapses that side\'s chain. The score names a keystone only when it is BROKEN. The judge\'s grade of each keystone stands among the links of the judge\'s sheet.'), 'the report, KEYSTONE', 'K7'),
    ].join('\n'),
    '**What the standings mean.** Both sides use the same symmetric standing labels with link counts (`X/Y LINKS SUSTAINED`, plus `, N NOT CHALLENGED` when that side has further links that nobody challenged; `X` is the links challenged and standing, `Y` is `X` plus every link that failed, by a challenge or by its own side\'s concession, and a link that nobody challenged is in neither number):',
    [
      '- **SELF-SUPPORTED:** no link broken, and no challenge left undecided.',
      '- **UNBROKEN:** no link broken, but a judge left at least one challenge undecided.',
      '- **KEYSTONE BROKEN:** only the keystone failed.',
      ...(frozenKeystoneEnabled() ? [`- **KEYSTONE NULL:** ${STANDING_DEFINITIONS['KEYSTONE NULL']}`] : []),
      '- **COLLAPSED:** two or more links failed.',
      '- **ONE LINK FAILED:** one link failed, and the keystone is not broken.',
    ].join('\n'),
  ].join('\n\n');

  // 8. Debate Speeches (Constructive, Rebuttal, Link Examination, Closing Statement)
  const r = cp.rounds;
  const roundsSec = [
    `## Constructive - Defender [CR1]\n\n${demoteHeadings(r.CR1 || '(no text)')}${keystoneApprovals(cp, 'D1')}`,
    `## Constructive - Challenger [DR1]\n\n${demoteHeadings(r.DR1 || '(no text)')}${keystoneApprovals(cp, 'C1')}`,
    `## Rebuttal - Defender [CR2]\n\n${demoteHeadings(r.CR2 || '(no text)')}`,
    `## Rebuttal - Challenger [DR2]\n\n${demoteHeadings(r.DR2 || '(no text)')}`,
    `## Link Examination - Defender [CR3]\n\n${demoteHeadings(r.CR3 || '(no text)')}`,
    `## Link Examination - Challenger [DR3]\n\n${demoteHeadings(r.DR3 || '(no text)')}`,
    `## Closing Statement - Defender [CR4]\n\n${demoteHeadings(r.CR4 || '(no text)')}`,
    `## Closing Statement - Challenger [DR4]\n\n${demoteHeadings(r.DR4 || '(no text)')}`,
  ].join('\n\n');

  // 9. Synthesis
  const synthNotes = (cp.enforcer_state?.review_notes || []).filter(n => n.includes('SYNTHESIS CHECK'));
  const synthSec = [
    '## Synthesis',
    `**Analyst:** ${cp.seats?.synthesis?.api_model || 'meta/muse-ember-1.1'}, gives no verdict`,
    demoteHeadings(cp.synthesis || '(no synthesis)'),
    synthNotes.length ? '**Synthesis checks**\n' + synthNotes.map(n => '- ' + n).join('\n') : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  // 10. Panel judges 1..3 (noMarkers, beforeCure/superApply/wrote annotations, KB-0030 tie-rule notice)
  const noMarkers = (t: string): string =>
    String(t || '')
      .split('\n')
      .filter(l => !/^\s*\[AUDIT\b/i.test(l) && !/^\s*\(AUDIT v61:/i.test(l) && !/^\s*\[REMOVED SEAT:/i.test(l))
      .join('\n')
      .trim();
  // Issue 9 (Wall 20397, 20399 A 1): printed here only. It never enters raw_text or verdict_raw, so no model and no
  // reader of the RESULT line meets it.
  const auditAccountBlock = (j: JudgeSeatOutcome, head: string): string => {
    const dash = cp.bad_testimony_dashboard;
    const lines = formatAuditAccount(
      dash?.phase2_p6_audit_records?.[j.seat],
      dash?.phase2_judge_violations?.[j.seat] || j.phase2_violations || [],
    );
    return lines ? `${head} THE JUDGE'S RECORD, EACH VIOLATION NAMED BY THE AUDIT\n\n${lines}` : '';
  };
  const formatJudgeBody = (j: JudgeSeatOutcome): string => {
    const raw = unwrapJudgeTextForDisplay(j.raw_text || '');
    const cureLogs = cp.enforcer_log.filter(e => e.seat === j.seat && e.kind === 'cure');
    const decisiveRes = hasDecisiveResultLine(raw);
    const cleaned = stripLegacyPartialPrefix(noMarkers(raw), raw);
    const cureNotes: string[] = [];
    if (cureLogs.length) {
      const curedItems = cureLogs.filter(e => String(e.cure_status || '').toUpperCase() === 'CURED');
      if (curedItems.length) {
        cureNotes.push(
          `*(corrected by the cure: ${curedItems.length} item(s) addressed -- ${curedItems.map(c => c.rule).filter(Boolean).slice(0, 6).join(', ')})*`,
        );
      }
      const superseded = cureLogs.filter(e => e.flagged_line && e.response_line && String(e.cure_status || '').toUpperCase() === 'CURED');
      for (const s of superseded.slice(0, 4)) {
        const flaggedDisp = decisiveRes
          ? String(s.flagged_line).replace(/^\s*PARTIAL(?:\s*(?:\.|:|--|\u2014|\u2013))\s*/, '')
          : String(s.flagged_line);
        cureNotes.push(`> *Superseded by the cure (${s.rule}):* ${flaggedDisp}`);
      }
    }
    const tieNotice =
      String(j.framework_verdict || '').toUpperCase() === 'HELD' &&
      Number(j.conceded_links || 0) === 0 &&
      Number(j.challenger_conceded_links || 0) === 0
        ? '\n\n*Unbroken-chain survival rule (Rulings 110 & 112 / Commitment 8): both sides have 0 conceded links and 0 broken links; a HELD seat with KEYSTONE: STANDS and 0 DEFENDER LINK BROKEN collisions resolves to DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT; draft EXCLUSIVITY BAR overrides to UNDERDETERMINED when applicable).*'
        : '';
    const exitInterviewBlock = formatJudgeExitInterviewSection(j.exit_interview);
    // WALL-17748 F4 + WALL-17791 R4: display 1st judging sheet in human-readable transcript ONLY (NEVER in raw_text/verdict_raw).
    const firstSheetBlock =
      typeof j.first_judging_sheet === 'string' && j.first_judging_sheet.trim()
        ? '### FIRST JUDGING SHEET, NOT COUNTED\n\n' +
          scoreLinesForPrint(noMarkers(unwrapJudgeTextForDisplay(j.first_judging_sheet)))
        : '';
    const auditBlock = auditAccountBlock(j, '###');
    return (
      scoreLinesForPrint(cleaned) +
      (auditBlock ? '\n\n' + auditBlock : '') +
      (cureNotes.length ? '\n\n' + cureNotes.join('\n') : '') +
      tieNotice +
      (exitInterviewBlock ? '\n\n' + exitInterviewBlock : '') +
      (firstSheetBlock ? '\n\n' + firstSheetBlock : '')
    );
  };
  const judgesSec = seated
    .map((j, idx) => {
      const v = resolveSeatStandingView(j);
      return (
        `## Panel judge ${idx + 1} (${formatTranscriptSeat(j.seat, j.api_model)} -- ${j.api_model})\n\n` +
        `**Result:** ${v.seatOut} | **Defense Standing:** ${v.defDispFull}${scoreKeystone(v.defKs) && ` | **Defense Keystone:** ${v.defKs}`} | **Challenge Standing:** ${v.chalDispFull}${scoreKeystone(v.chalKs) && ` | **Challenge Keystone:** ${v.chalKs}`}\n\n` +
        formatJudgeBody(j)
      );
    })
    .join('\n\n');

  // 11. Removed seats + completion stamp (Central time + elapsed m min s s per Format Markdown L179)
  const removedSec = removed.length
    ? '## Removed seats\n\n' +
      removed
        .map(j => {
          const disp = unwrapJudgeTextForDisplay(j.raw_text || '');
          const firstSheetBlock =
            typeof j.first_judging_sheet === 'string' && j.first_judging_sheet.trim()
              ? '\n\n#### FIRST JUDGING SHEET, NOT COUNTED\n\n' +
                scoreLinesForPrint(noMarkers(unwrapJudgeTextForDisplay(j.first_judging_sheet)))
              : '';
          const auditBlock = auditAccountBlock(j, '####');
          return `### ${formatTranscriptSeat(j.seat, j.api_model)} (${j.api_model}) -- ${j.removed_reason || 'removed'}\n\n${scoreLinesForPrint(stripLegacyPartialPrefix(noMarkers(disp), disp))}${auditBlock ? '\n\n' + auditBlock : ''}${firstSheetBlock}`;
        })
        .join('\n\n')
    : '';
  const nowDate = new Date();
  const startMs = cp.created_at ? Date.parse(cp.created_at) : NaN;
  const elapsedSec = Number.isFinite(startMs) ? Math.max(0, Math.round((nowDate.getTime() - startMs) / 1000)) : 0;
  const elapsedLabel = `${Math.floor(elapsedSec / 60)} min ${elapsedSec % 60} s`;
  let centralStamp = nowDate.toISOString();
  try {
    centralStamp =
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZoneName: 'short',
      }).format(nowDate);
  } catch {
    centralStamp = nowDate.toISOString();
  }
  const completeStamp = `*Debate complete.*\n\n**Run time:** ${elapsedLabel} (${centralStamp})`;

  // 12. The judges' agreement (Plain Rule Lines -- placed AFTER HEAD expansion per Plain Rule Lines L20)
  const exchanges = Object.values(cp.posture_exchanges || {});
  const quoteBlock = (txt: string) =>
    String(txt || '')
      .split('\n')
      .map(l => '> ' + l)
      .join('\n');
  const agreementSec =
    "## The judges' agreement\n\nBefore the debate was judged, every judge was sent the posture and asked to accept it. A judge that refused, or failed the check twice, did not judge.\n\n" +
    (exchanges.length
      ? exchanges
          .map(
            ex =>
              `### ${formatTranscriptSeat(ex.seat)}: ${ex.status}${ex.placed ? '' : ' -- not seated'}\n\n${quoteBlock(ex.first_reply)}` +
              (ex.return_reply != null
                ? `\n\nReturned once (${(ex.faults || []).join('; ')}):\n\n${quoteBlock(ex.return_reply)}`
                : ''),
          )
          .join('\n\n')
      : 'The agreement record was not required (lazy_accept or mock run).');

  // 13. What the judges were sent (P0-21 + P1-S5-5 + Wave BH `BUG-TS56-1`: per-segment `[SYSTEM]`/`[USER]` dedup
  //     preserving every judge's unique `[ASSISTANT]` posture reply verbatim while eliminating 3x repeated ~288 KB prompts)
  const sentFence = (content: string): string => {
    const runs = String(content || '').match(/`{3,}/g) || [];
    const maxLen = runs.reduce((mx, r) => Math.max(mx, r.length), 2);
    return '`'.repeat(maxLen + 1);
  };
  const seenPrompts = new Map<string, string>();
  const seenSharedSegments = new Map<string, string>();
  const promptBlocks: string[] = [];
  const SEGMENT_DEDUP_MIN_CHARS = 256;
  const AGREEMENT_SPLIT_MARKER = '\n\nTHE AGREEMENT YOU ACCEPTED,';
  const dedupRoleSegments = (
    label: string,
    segments: Array<{ role: string; content: string }>,
  ): string => {
    const rendered: string[] = [];
    for (const seg of segments) {
      const roleUp = String(seg.role || '').trim().toUpperCase();
      const content = String(seg.content || '');
      if (roleUp !== 'ASSISTANT' && content.length >= SEGMENT_DEDUP_MIN_CHARS) {
        const segKey = `${roleUp}|${content}`;
        const prevOwner = seenSharedSegments.get(segKey);
        if (prevOwner) {
          rendered.push(`[${roleUp}]\n(Same ${roleUp} block as ${prevOwner}.)`);
          continue;
        }
        // Wave BI (`BUG-TS57-1`): judge `USER[1]` embeds each judge's unique posture agreement
        // tail (`\n\nTHE AGREEMENT YOU ACCEPTED,...`) after the shared ~242 KB debate transcript
        // + checks prefix. Split on that marker so judges 2+ deduplicate the shared prefix while
        // preserving every judge's unique agreement echo verbatim.
        const agrIdx = content.indexOf(AGREEMENT_SPLIT_MARKER);
        if (agrIdx >= SEGMENT_DEDUP_MIN_CHARS) {
          const sharedPrefix = content.slice(0, agrIdx);
          const agreementTail = content.slice(agrIdx);
          const prefixKey = `${roleUp}|PREFIX|${sharedPrefix}`;
          const prevPrefixOwner = seenSharedSegments.get(prefixKey);
          seenSharedSegments.set(segKey, label);
          if (prevPrefixOwner) {
            rendered.push(
              `[${roleUp}]\n(Same ${roleUp} transcript & checks prefix as ${prevPrefixOwner}.)${agreementTail}`,
            );
            continue;
          }
          seenSharedSegments.set(prefixKey, label);
          rendered.push(`[${roleUp}]\n${content}`);
          continue;
        }
        seenSharedSegments.set(segKey, label);
      }
      rendered.push(`[${roleUp}]\n${content}`);
    }
    return rendered.join('\n\n');
  };
  const splitTaggedPromptSegments = (text: string): Array<{ role: string; content: string }> | null => {
    const raw = String(text || '');
    const re = /(?:^|\n\n)\[(SYSTEM|USER|ASSISTANT)\]\n/g;
    const matches: Array<{ role: string; start: number; bodyStart: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null) {
      matches.push({ role: m[1], start: m.index, bodyStart: m.index + m[0].length });
    }
    if (matches.length < 2 || matches[0].start !== 0) return null;
    return matches.map((cur, idx) => ({
      role: cur.role,
      content: raw.slice(cur.bodyStart, idx + 1 < matches.length ? matches[idx + 1].start : raw.length),
    }));
  };
  const pushPromptBlock = (label: string, joined: string): void => {
    if (!joined.trim()) return;
    const first = seenPrompts.get(joined);
    if (first) {
      promptBlocks.push(`### ${label}\nSame prompt as ${first}.`);
      return;
    }
    seenPrompts.set(joined, label);
    const tagged = splitTaggedPromptSegments(joined);
    const body = tagged ? dedupRoleSegments(label, tagged) : joined;
    const fence = sentFence(body);
    promptBlocks.push(`### ${label}\n${fence}text\n${body}\n${fence}`);
  };
  const rawPanelPrompts = cp.panel_prompts || [];
  if (rawPanelPrompts.length > 0) {
    for (const p of rawPanelPrompts) {
      const label = `${formatTranscriptSeat(p.seat, p.api_model)} (${p.api_model})`;
      const fullJoined = p.messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n');
      if (!fullJoined.trim()) continue;
      const exactPrev = seenPrompts.get(fullJoined);
      if (exactPrev) {
        promptBlocks.push(`### ${label}\nSame prompt as ${exactPrev}.`);
        continue;
      }
      seenPrompts.set(fullJoined, label);
      const dedupedBody = dedupRoleSegments(label, p.messages);
      const fence = sentFence(dedupedBody);
      promptBlocks.push(`### ${label}\n${fence}text\n${dedupedBody}\n${fence}`);
    }
  }
  if (cp.panel_meta?.prompts_sent && cp.panel_meta.prompts_sent.length > 0) {
    for (const p of cp.panel_meta.prompts_sent) {
      pushPromptBlock(`${formatTranscriptSeat(p.seat)} (${p.stage})`, String(p.text || ''));
    }
  }
  const promptTextMap = (cp as unknown as { panel_prompt_texts?: Record<string, string> }).panel_prompt_texts;
  if (!rawPanelPrompts.length && promptTextMap && typeof promptTextMap === 'object') {
    for (const [seat, text] of Object.entries(promptTextMap)) {
      pushPromptBlock(formatTranscriptSeat(seat), String(text || ''));
    }
  }
  // Include Cure prompts + Cure replies from enforcer_log
  for (const e of cp.enforcer_log) {
    if (e.kind !== 'cure') continue;
    if (e.prompt_sent && String(e.prompt_sent).trim()) {
      pushPromptBlock(`${formatTranscriptSeat(e.seat)} (cure prompt: ${e.rule || 'cure'})`, String(e.prompt_sent));
    }
    if (e.full_reply && String(e.full_reply).trim()) {
      pushPromptBlock(`${formatTranscriptSeat(e.seat)} (cure reply: ${e.rule || 'cure'})`, String(e.full_reply));
    }
  }
  const sentSec =
    '## What the judges were sent\n\n' + (promptBlocks.length ? promptBlocks.join('\n\n') : 'No panel prompts recorded.');

  // 14. Cost of this run (`NEW-TS1-7`: sum true billed + price-list USD across all calls, not just `c.b`)
  const costSec = buildCostSectionMarkdown(cp, opts);

  // Build guard title map for `nameGuards(x)` on ALL prose sections (Format Markdown L126-136, 353, 359, 411)
  const guardsTitleMap: Record<string, string> = {};
  for (const g of cp.arsenal?.guards || []) {
    if (g.rule_num != null && g.subject) guardsTitleMap[String(g.rule_num)] = String(g.subject);
  }
  const namedHowToRead = nameGuards(howToRead, guardsTitleMap);
  const namedRoundsSec = nameGuards(roundsSec, guardsTitleMap);
  const namedSynthSec = nameGuards(synthSec, guardsTitleMap);
  const { kjvMap: dashKjvMap, lexiconMap: dashLexiconMap } = buildCheckpointKjvAndLexiconMaps(cp);
  const mdgLayerLines: string[] = [];
  for (const [label, res] of [
    ['MID_DEBATE_GRANTS_R2', cp.mid_debate_grants?.after_r2],
    ['MID_DEBATE_GRANTS_R3', cp.mid_debate_grants?.after_r3],
  ] as const) {
    if (!res) continue;
    for (const e of res.not_entered_no_layers || []) {
      mdgLayerLines.push(
        `- **NOT ENTERED: NO LAYERS** (${label}, ${e.side}, [${e.round}], ${e.kind}): "${e.quote}"`,
      );
    }
    for (const e of res.held_no_layers || []) {
      mdgLayerLines.push(
        `- **HELD: SEND-BACK CALL FAILED** | **NOT COMPLETE** (${label}, ${e.side}, [${e.round}], ${e.kind}): "${e.quote}"`,
      );
    }
  }
  const mdgLayerSec = mdgLayerLines.length
    ? `## Mid-Debate Grants Left-Out Layers\n\n${mdgLayerLines.join('\n')}`
    : '';
  const dashboardSec = renderBadTestimonyDashboardTranscriptSection(
    cp.bad_testimony_dashboard,
    seated,
    cp.rounds,
    dashKjvMap,
    dashLexiconMap,
    cp.exit_interview,
  );
  const studentReportSec = renderStudentBadTestimonyReportSection(
    cp.bad_testimony_dashboard,
    seated,
    cp.rounds,
    dashKjvMap,
    dashLexiconMap,
  );
  const exitInterviewNoticeSec =
    cp.exit_interview?.notice && String(cp.exit_interview.notice).trim()
      ? `## Exit interview\n\n${String(cp.exit_interview.notice).trim()}`
      : '';
  const namedJudgesSec = nameGuards(judgesSec, guardsTitleMap);

  // P0-21: Place ## Result at the top immediately under # TRUTH App Debate
  const titleLine = '# TRUTH App Debate';
  const metaBody = headerLines.replace(/^# TRUTH App Debate\n\n/, '');
  // Live Plain Rule Lines L20: expand ONLY HEAD (before ## The judges' agreement), then append AGM + TAIL + COST
  let mdHead = [
    titleLine,
    `## Result\n\n${resultRows}`,
    metaBody,
    forfeitSec,
    citationSec,
    drvSec,
    altSec,
    sbSec,
    namedHowToRead,
    namedRoundsSec,
    namedSynthSec,
    mdgLayerSec,
    dashboardSec,
    namedJudgesSec,
    exitInterviewNoticeSec,
    removedSec,
    completeStamp,
  ]
    .filter(Boolean)
    .join('\n\n');

  // Apply __SCNmk synthesis footnotes if S-C fired
  mdHead = applySynthesisFootnotes(mdHead, cp);
  mdHead = expandPlainRuleLines(mdHead);
  void countPlainRuleCodesLeft(mdHead);

  return [mdHead, agreementSec, sentSec, costSec, studentReportSec].filter(Boolean).join('\n\n');
}

/**
 * Draft 11 Slice (d) D3: builds the gated student-view report payload for app/API consumers
 * with hydrated KJV verse text and served lexicon entries from the checkpoint.
 * Returns `null` when `studentViewEnabled !== true` (0-byte diff when OFF).
 */
export function buildStudentBadTestimonyReportForCheckpoint(
  cp: DebateCheckpoint,
  seatOutcomes?: JudgeSeatOutcome[],
): StudentBadTestimonyReportPayload | null {
  const outcomes =
    seatOutcomes ||
    [
      ...(cp.panel_judgments || []),
      ...(cp.alt1_judgments || []),
      ...(cp.alt2_judgments || []),
      ...(cp.alt3_judgments || []),
    ].filter(j => j && !j.removed);
  const { kjvMap, lexiconMap } = buildCheckpointKjvAndLexiconMaps(cp);
  return buildStudentBadTestimonyReportJson(
    cp.bad_testimony_dashboard,
    outcomes,
    cp.rounds,
    kjvMap,
    lexiconMap,
    cp.exit_interview,
  );
}

/**
 * Wave W (`BUG-TS19-1`): checks whether a close-round (`D4`/`C4`) line grades or presses the
 * opponent's links. Ordinary lowercase English prose (`"Governor and signet are not collapsed."`,
 * Run 19 `defender_r4.txt:L215`) is NOT a standing grade; standing tokens (`SELF-SUPPORTED`,
 * `PROP-DEPENDENT`, `COLLAPSED`) flag only when ALL-CAPS or paired with an explicit `STANDING:`
 * label, while structural link-grading/verdict patterns remain case-insensitive.
 */
export function matchesCloseRoundGradingLine(line: string): boolean {
  const s = String(line || '');
  const structuralRe =
    /\b(?:LINK\s+\d+\s+IS\s+BROKEN\b|CONCEDED\s+BY\s+(?:DEFENDER|CHALLENGER)\b|PRESSED\s+WITH\s*:|DEFENDER\s+CONCEDES\b|CHALLENGER\s+CONCEDES\b|LINK\s+\d+\s+FAILS\b|LINK\s+\d+\s+COLLAPSES\b|LINK\s+\d+\s+STANDS\b|VERDICT\s*:|RULING\s*:|UNSUPPORTED-L4\b|KEYSTONE\s*:|(?:(?:DEFENSE|CHALLENGE)\s+)?STANDING\s*:?\s*(?:SELF-SUPPORTED|UNBROKEN|KEYSTONE\s+HELD|KEYSTONE\s+NOT\s+CHALLENGED|KEYSTONE\s+BROKEN|KEYSTONE\s+NULL|ONE\s+LINK\s+FAILED|PROP-DEPENDENT|COLLAPSED)\b)/i;
  const upperStandingRe = /\b(?:SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED)\b/;
  return structuralRe.test(s) || upperStandingRe.test(s);
}

export function buildRecordDebateRowBody(cp: DebateCheckpoint, salvage: boolean, errMsg?: string): Record<string, unknown> {
  const tokens = buildDebateRowTokensPayload(cp.run_token, cp.call_costs);
  const date = String(cp.created_at || new Date().toISOString()).slice(0, 10);

  // P0-22: 7 missing audit lines + ASK 646 judge-order note + ASK 588 QR note
  const auditLines: string[] = [...(cp.enforcer_state?.review_notes || [])];
  // Wave AY (`Ruling 140`): surface seated `[AUDIT v63: AUXILIARY NARROWING CAP (Ruling 140) ...]`
  // marks from panel & alternate judgments into `debate_results.review_notes` (deduped).
  for (const j of [
    ...(cp.panel_judgments || []),
    ...(cp.alt1_judgments || []),
    ...(cp.alt2_judgments || []),
    ...(cp.alt3_judgments || []),
  ]) {
    if (!j || j.removed) continue;
    for (const mk of j.audit_marks || []) {
      if (mk.includes('AUDIT v63: AUXILIARY NARROWING CAP') && !auditLines.includes(mk)) {
        auditLines.push(mk);
      }
    }
  }
  if (cp.grounding_summary?.defender_new_verses_audit) {
    auditLines.push(cp.grounding_summary.defender_new_verses_audit);
  }
  const heldAudit = auditHeldRecordCap({
    rc_count: (cp.arsenal?.conclusions || []).length,
    rc_raw_count: (cp.arsenal?.conclusions || []).length,
  });
  if (cp.arsenal?.oracle_side && heldAudit.audit_lines.length) {
    auditLines.push(...heldAudit.audit_lines);
  }
  const l2ChkBlock = (cp.grounding_full?.citation_check as Record<string, unknown> | undefined)?.l2chk_block;
  if (typeof l2ChkBlock === 'string' && l2ChkBlock.trim()) {
    auditLines.push(`[AUDIT v28: [L2] CHECK -- ${l2ChkBlock.split('\n')[0]}]`);
  }
  if (cp.grounding_full?.synthesis && cp.grounding_full.synthesis.bad > 0) {
    auditLines.push(
      `[AUDIT v28: SYNTHESIS CITATION CHECK -- ${cp.grounding_full.synthesis.bad} of ${cp.grounding_full.synthesis.checked} quotations do not match the KJV. REVIEW THIS ROW.]`,
    );
  }
  if (cp.close_enforcer) {
    const closeUnack = Array.isArray((cp.close_enforcer as unknown as Record<string, unknown>).unacknowledged)
      ? ((cp.close_enforcer as unknown as Record<string, unknown>).unacknowledged as unknown[]).length
      : (cp.close_enforcer.no_answer || []).length;
    auditLines.push(
      `[AUDIT: CLOSE ENFORCER -- skipped=${String(cp.close_enforcer.skipped)}; confirmed=${(cp.close_enforcer.confirmed || []).length}; reversed=${(cp.close_enforcer.reversed || []).length}; no_answer=${(cp.close_enforcer.no_answer || []).length}; unacknowledged=${closeUnack}]`,
    );
  }
  const unackLogRows = (cp.enforcer_log || []).filter(
    e =>
      String(e.cure_status || '').toUpperCase() === 'UNACKNOWLEDGED' ||
      /^UNACKNOWLEDGED\b/i.test(String(e.cure_reason || '').trim()),
  );
  if (unackLogRows.length > 0) {
    const byRule = new Map<string, number>();
    for (const r of unackLogRows) {
      const rk = String(r.rule || 'UNKNOWN');
      byRule.set(rk, (byRule.get(rk) || 0) + 1);
    }
    const ruleSummary = [...byRule.entries()].map(([k, v]) => `${k}=${v}`).join(', ');
    auditLines.push(
      `[AUDIT: ENFORCER ACKNOWLEDGMENT (OP-ENF-ACK) -- unacknowledged=${unackLogRows.length}; by_rule=(${ruleSummary})]`,
    );
  }
  if (cp.assume_check) {
    auditLines.push(
      `[AUDIT: ASSUME CHECK -- skipped=${String(cp.assume_check.skipped)}; advisory_only=${String(cp.assume_check.advisory_only)}; both_not_stated=${(cp.assume_check.both_not_stated || []).length}; press_checks=${(cp.assume_check.press_checks || []).length}]`,
    );
  }
  if (cp.panel_substitution) {
    auditLines.push(
      `[AUDIT: PANEL SUBSTITUTION -- slot=${cp.panel_substitution.slot} ${cp.panel_substitution.failed_seat} -> ${cp.panel_substitution.substitute} (${cp.panel_substitution.reason})]`,
    );
  }
  if (cp.alt1_judgments.length || cp.alt2_judgments.length || (cp.alt3_judgments || []).length) {
    auditLines.push(
      `[AUDIT: PANEL ALTERNATES -- pass1=${cp.alt1_judgments.length}; pass2=${cp.alt2_judgments.length}; pass3=${(cp.alt3_judgments || []).length}]`,
    );
  }
  if (cp.seats?.judge_order_version != null || (cp.judge_order_panel && cp.judge_order_panel.length)) {
    auditLines.push(
      `[AUDIT: JUDGE ORDER (ASK 646) -- version=${cp.seats?.judge_order_version ?? 'live'}; panel=[${(cp.judge_order_panel || cp.seats?.panel_expected || []).join(', ')}]; alternate=[${(cp.judge_order_alternate || []).join(', ')}]]`,
    );
  }
  if (cp.qr_result) {
    auditLines.push(
      `[AUDIT: QUESTION ROUND (ASK 588) -- ran=${String(cp.qr_result.ran)}; ${cp.qr_result.summary || 'none'}]`,
    );
  }
  // Build Save Body audit lines (P1-7 + P1-S5-6 + Wave W BUG-TS19-1):
  // (a) CLOSE-ROUND GRADING CHECK (D4/C4) -- 13-pattern C4P.press check
  for (const [sd, txt] of [
    ['D', cp.rounds.CR4 || ''],
    ['C', cp.rounds.DR4 || ''],
  ] as const) {
    if (!txt) continue;
    const gradingHits = txt
      .split('\n')
      .map(l => l.trim())
      .filter(l => matchesCloseRoundGradingLine(l));
    auditLines.push(
      `[AUDIT v27: CLOSE-ROUND GRADING CHECK (${sd}4) -- STORED, computed once from every round; a TRIAL check: the ${sd === 'D' ? 'defender' : 'challenger'}'s close round holds ${gradingHits.length} sentence(s) that grade or press the ${sd === 'D' ? 'challenger' : 'defender'}'s links; each is marked DISREGARDED for the judges${gradingHits.length ? ': ' + gradingHits.slice(0, 3).map((x, i) => `(${i + 1}) "${x.replace(/[\[\]"]/g, '').slice(0, 120)}"`).join(' ') + '. REVIEW THIS ROW.]' : '.]'}`,
    );
  }
  // (b) LIST NOT READ / LINK ROUND FORFEITED (ASK 626 -- BOTH Challenger DR2 and Defender CR3 + PREMISE COUNT: 0)
  for (const [who, txt] of [
    ['CHALLENGER', cp.rounds.DR2 || ''],
    ['DEFENDER', cp.rounds.CR3 || ''],
  ] as const) {
    if (!txt) continue;
    const opp = who === 'CHALLENGER' ? 'defender' : 'challenger';
    const hIdx = findPressListHeadingIndex(txt, who, 'last');
    if (hIdx < 0) {
      auditLines.push(
        `LINK ROUND FORFEITED: ${who} -- no premises were listed against the ${opp} (list heading absent); the ${opp} link round carries no information.`,
      );
    } else {
      const tail = txt.slice(hIdx);
      const hasNumbered = /^\s*[*_`]*\s*1[.)][*_`]*\s+/m.test(tail);
      const zeroCount = /PREMISE\s+COUNT\s*:\s*0\b/i.test(tail);
      if (!hasNumbered || zeroCount) {
        auditLines.push(
          `LIST NOT READ: ${who} -- the heading is present but the system read no premise under it; grade the list from the round text`,
        );
      }
    }
  }
  // (b2) LRF.audit (LINK-ROUND FORMAT CHECK -- Wave B BUG-TS4-9: link rounds CR3/DR3 ONLY, never CR2/DR2)
  const lrfMissing: string[] = [];
  for (const [rk, txt] of [
    ['CR3', cp.rounds.CR3 || ''],
    ['DR3', cp.rounds.DR3 || ''],
  ] as const) {
    if (txt && !/\bLINK\s+\d+\b/i.test(txt)) lrfMissing.push(rk);
  }
  auditLines.push(
    `[AUDIT: LINK-ROUND FORMAT CHECK (LRF) -- ${lrfMissing.length ? `missing LINK headings in [${lrfMissing.join(', ')}]` : 'all present link rounds carry LINK headings'}]`,
  );
  // (b3) 7 additional Build Save Body audit lines: SYNTHESIS USAGE, ORACLE LAYERS, CLOSE PRESS LIST, CR1 CHECK, PRESSED-WITH CAP, PANEL SEAT LEFT UNFILLED, REMOVED SEAT
  const synthCalls = (cp.call_costs || []).filter(c => c.stage === 'SYNTHESIS' && !c.failed_try);
  if (synthCalls.length) {
    const sc = synthCalls[synthCalls.length - 1];
    auditLines.push(
      `[AUDIT: SYNTHESIS USAGE -- model=${sc.m || sc.model || 'unknown'}; i=${sc.i ?? sc.prompt_tokens ?? 0}; o=${sc.o ?? sc.completion_tokens ?? 0}; cr=${sc.cr ?? 0}]`,
    );
  }
  if (cp.request.defender.profile === 'oracle' && cp.rounds.CR4) {
    const l1Count = (cp.rounds.CR4.match(/\[L1\]/gi) || []).length;
    const l2Count = (cp.rounds.CR4.match(/\[L2\]/gi) || []).length;
    const l3Count = (cp.rounds.CR4.match(/\[L3\]/gi) || []).length;
    const l4Count = (cp.rounds.CR4.match(/\[L4\]/gi) || []).length;
    auditLines.push(`[AUDIT: ORACLE LAYERS (CR4) -- L1=${l1Count}; L2=${l2Count}; L3=${l3Count}; L4=${l4Count}]`);
  } else if (cp.request.challenger.profile === 'oracle' && cp.rounds.DR4) {
    // Wave X (`BUG-TS20-10`): symmetric side-swap Oracle close-layer telemetry on DR4 when Challenger is Oracle.
    const l1Count = (cp.rounds.DR4.match(/\[L1\]/gi) || []).length;
    const l2Count = (cp.rounds.DR4.match(/\[L2\]/gi) || []).length;
    const l3Count = (cp.rounds.DR4.match(/\[L3\]/gi) || []).length;
    const l4Count = (cp.rounds.DR4.match(/\[L4\]/gi) || []).length;
    auditLines.push(`[AUDIT: ORACLE LAYERS (DR4) -- L1=${l1Count}; L2=${l2Count}; L3=${l3Count}; L4=${l4Count}]`);
  }
  if (cp.rounds.CR4) {
    const closePresses = (cp.rounds.CR4.match(/^\s*(?:#+\s*)?[*_`]*\s*ANSWER\s*:/gim) || []).length;
    auditLines.push(`[AUDIT: CLOSE PRESS LIST (CR4) -- answers=${closePresses}]`);
  }
  if (cp.rounds.CR1) {
    // Wave D (`BUG-TS5-8`) + Wave AY (`BUG-R45-4`): prefer canonical `parseDeclaredLinks`
    // (`## DECLARED CHAIN` `1..6`) when present so prose `## Link 1..5:` headings never shadow
    // a 6-item `DECLARED CHAIN` block; keep heading scan as fallback when no `DECLARED CHAIN` exists.
    const parsedLinks = parseDeclaredLinks(cp.rounds.CR1, 'D');
    const headingCount = (
      cp.rounds.CR1.match(/^\s*(?:#+\s*|(?:[-\u2022]|\d+[.)])\s*)?[*_`]*\s*(?:D\d+|LINK\s+\d+)\b/gim) || []
    ).length;
    const dLinksCount = parsedLinks.length > 0 ? parsedLinks.length : headingCount;
    auditLines.push(`[AUDIT: CR1 CHECK (record-only) -- declared_links=${dLinksCount}]`);
  }
  for (const [who, rk, txt] of [
    ['challenger', 'DR2', cp.rounds.DR2 || ''],
    ['defender', 'CR3', cp.rounds.CR3 || ''],
  ] as const) {
    if (!txt) continue;
    let pIdx = 0;
    for (const pm of txt.matchAll(/PRESSED\s+WITH\s*:\s*([^\n]+)/gi)) {
      pIdx++;
      const verseRefs = pm[1].match(/\b(?:[1-3]\s+)?[A-Z][a-z]+\s+\d+:\d+/g) || [];
      if (verseRefs.length > 8) {
        auditLines.push(
          `[AUDIT v27: PRESSED-WITH CAP (md_notes_rulings 393) -- the ${who}'s list [${rk}] premise ${pIdx} carries ${verseRefs.length} verses under PRESSED WITH:; the ${verseRefs.length - 8} after the 8th are over the cap and are not witnesses (ruling 393).]`,
        );
      }
    }
  }
  const allJForAudit = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
    ...(cp.alt3_judgments || []),
  ];
  const seatedCountForAudit = allJForAudit.filter(j => !j.removed).length;
  for (const rj of allJForAudit.filter(j => j.removed)) {
    auditLines.push(
      `[REMOVED SEAT: ${rj.seat}; VERDICT WORD: ${rj.framework_verdict || 'UNKNOWN'}; REMOVED BY: ${rj.removed_reason || `drv_uncured ${rj.drv_uncured}`}]`,
    );
  }
  if (allJForAudit.length > 0 && seatedCountForAudit < 3) {
    auditLines.push(
      `[AUDIT v36: PANEL SEAT LEFT UNFILLED -- seated=${seatedCountForAudit}/3; REVIEW THIS ROW.]`,
    );
  }
  // (c) TOPIC FENCE OVERRIDE
  if (cp.request.fence_override_id != null && String(cp.request.fence_override_id).trim() !== '') {
    auditLines.push(`TOPIC FENCE OVERRIDE, operator override_id: ${String(cp.request.fence_override_id)}`);
  }
  // (d) Per-round cache_diag from round_records
  for (const rr of cp.round_records || []) {
    const recAny = rr as unknown as Record<string, unknown>;
    if (typeof recAny.cache_diag === 'string' && recAny.cache_diag.trim()) {
      auditLines.push(recAny.cache_diag.trim());
    }
  }
  if (salvage && errMsg) {
    auditLines.push(`[SALVAGE: ${errMsg} REVIEW THIS ROW.]`);
  }
  const reviewNotes = [...new Set(auditLines.filter(Boolean))].join('\n');

  // Seated judge summary for single/lead judge fields, canonical chain marks, & conceded_split
  const allJudgments = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
    ...(cp.alt3_judgments || []),
  ];
  const seated = allJudgments.filter(j => !j.removed);
  const leadJudge = seated[0] || allJudgments[0] || null;
  const markPool = seated.length ? seated : allJudgments;
  const defenderChainMark = extractCanonicalChainMark(markPool, 'DEFENDER');
  const challengerChainMark = extractCanonicalChainMark(markPool, 'CHALLENGER');

  const oorMatches: string[] = [];
  for (const [rd, txt] of [
    ['CR4', cp.rounds.CR4 || ''],
    ['DR4', cp.rounds.DR4 || ''],
  ] as const) {
    for (const m of txt.matchAll(/\bLINK\s+(\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:[*_`]*\s*CONCEDED\b/gi)) {
      oorMatches.push(`${rd} ${m[0]}`);
    }
  }
  const verdictLedgers: Record<string, unknown> = {};
  for (const j of seated) {
    if (j.verdict_ledger) verdictLedgers[j.seat] = j.verdict_ledger;
  }
  const disqualifiedSeats = allJudgments
    .filter(j => j.removed)
    .map(j => ({ seat: j.seat, reason: j.removed_reason || 'removed' }));

  const concededSplit = seated.length
    ? {
        defender_total: seated.reduce((a, j) => a + Number(j.conceded_links || 0), 0),
        challenger_total: seated.reduce((a, j) => a + Number(j.challenger_conceded_links || 0), 0),
        by_seat: seated.map(j => {
          const ld = parseLedgerDetailLine(j.raw_text);
          const derived = j.derived_outcome || null;
          return {
            seat: j.seat,
            def: j.conceded_links,
            chal: j.challenger_conceded_links,
            split: derived ? derived.conceded_split : (j.conceded_split ?? null),
            standing_def: derived?.defense_standing ?? ld?.def_standing ?? j.defense_standing,
            standing_chal: derived?.challenge_standing ?? ld?.chal_standing ?? j.challenge_standing,
            keystone: derived?.keystone ?? ld?.keystone ?? null,
            breakdown_def: derived?.def_breakdown ?? (ld ? { breaks: ld.def_breaks, unfooted: ld.def_unfooted, conceded: ld.def_conceded, narrow_cap: ld.def_narrow_cap, ...(ld.def_not_answered ? { not_answered: ld.def_not_answered } : {}), total: ld.def_breaks + ld.def_unfooted + ld.def_conceded + ld.def_narrow_cap + (ld.def_not_answered || 0) } : null),
            breakdown_chal: derived?.chal_breakdown ?? (ld ? { breaks: ld.chal_breaks, unfooted: ld.chal_unfooted, conceded: ld.chal_conceded, narrow_cap: ld.chal_narrow_cap, ...(ld.chal_not_answered ? { not_answered: ld.chal_not_answered } : {}), total: ld.chal_breaks + ld.chal_unfooted + ld.chal_conceded + ld.chal_narrow_cap + (ld.chal_not_answered || 0) } : null),
          };
        }),
        ...(Object.keys(verdictLedgers).length > 0 ? { verdict_ledgers: verdictLedgers } : {}),
        disqualified_seats: disqualifiedSeats,
      }
    : null;

  // __SYL synthesis splice: exact Build Save Body L1 table splice of confirmed closing contradictions
  const confirmedCloseList = [
    ...((cp.close_enforcer?.confirmed || []) as Array<Record<string, unknown>>),
    ...((cp.judge_contradiction_confirmed || []) as Array<Record<string, unknown>>),
  ];
  const synthesisText = spliceSynthesisClosingContradictions(cp.synthesis || '', confirmedCloseList);

  const body: Record<string, unknown> = {
    variant: 'ORACLE_DEBATE_V1',
    engine: cp.request?.challenger?.engine || cp.request?.defender?.engine || 'unknown',
    topic: cp.request.topic,
    run_token: cp.run_token,
    debate_date: date,
    data_class: salvage ? 'contested' : 'study',
    guards_loaded:
      typeof cp.arsenal_raw?.guards_loaded === 'number'
        ? cp.arsenal_raw.guards_loaded
        : Array.isArray(cp.arsenal_raw?.guards_loaded)
          ? cp.arsenal_raw.guards_loaded.length
          : (cp.arsenal?.guards || []).length,
    panel_expected: cp.seats?.panel_expected || cp.seats?.judges.map(j => j.seat) || [],
    // Crossed round columns: claude_r1/claude_r2/engine_r3/defender_r4 = Defender; engine_r1/engine_r2/challenger_r3/challenger_r4 = Challenger
    claude_r1: cp.rounds.CR1 || '',
    engine_r1: cp.rounds.DR1 || '',
    claude_r2: cp.rounds.CR2 || '',
    engine_r2: cp.rounds.DR2 || '',
    engine_r3: cp.rounds.CR3 || '',
    challenger_r3: cp.rounds.DR3 || '',
    defender_r4: cp.rounds.CR4 || '',
    challenger_r4: cp.rounds.DR4 || '',
    synthesis: synthesisText,
    review_notes: reviewNotes,
    citation_check: cp.grounding_full?.citation_check || cp.grounding_summary || null,
    // Wave B v2 (`WALL-14689` `(c)`): leave top-level `debate_results.citation_block` NULL so
    // live Postgres `derive_debate_outcome` stays sole writer of citation-block verdicts
    // (the KJV citation check report text lives inside `citation_check.citation_block`).
    citation_block: null,
    claude_model: cp.seats?.defender?.api_model || cp.request?.defender?.engine || 'unknown',
    engine_model: cp.seats?.challenger?.api_model || cp.request?.challenger?.engine || 'unknown',
    defender_engine: cp.request?.defender?.engine || 'unknown',
    defender_model: cp.seats?.defender?.api_model || cp.request?.defender?.engine || 'unknown',
    defender_profile: cp.request?.defender?.profile || 'oracle',
    defender_served: cp.request?.defender?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [],
    challenger_engine: cp.request?.challenger?.engine || 'unknown',
    challenger_model: cp.seats?.challenger?.api_model || cp.request?.challenger?.engine || 'unknown',
    challenger_profile: cp.request?.challenger?.profile || 'plain',
    challenger_served: cp.request?.challenger?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [],
    defender_chain_mark: defenderChainMark,
    challenger_chain_mark: challengerChainMark,
    out_of_round_concessions: oorMatches.length,
    out_of_round_detail: oorMatches.length ? oorMatches.join('; ') : null,
    independent_verdict_raw: leadJudge?.raw_text
      ? unwrapJudgeTextForDisplay(leadJudge.raw_text, { preserveAuditTail: true })
      : null,
    judge_model: leadJudge?.api_model || null,
    conceded_split: concededSplit,
    framework_verdict: null,
    defense_standing: null,
    conceded_links: null,
    challenge_standing: null,
    challenger_conceded_links: null,
    input_tokens: tokens.p_input ?? 0,
    output_tokens: tokens.p_output ?? 0,
    cache_write_tokens: tokens.p_cache_write ?? 0,
    cache_read_tokens: tokens.p_cache_read ?? 0,
  };
  if (!salvage && cp.mid_debate_forfeit) {
    const mf = cp.mid_debate_forfeit;
    body.framework_verdict = mf.framework_verdict;
    body.outcome = mf.outcome;
    body.panel_split = mf.panel_split;
    body.panel_expected = null;
    body.panel_verdict = null;
    body.panel_fingerprint = null;
    const fNote = `W-AL-1 WHOLE-DEBATE FORFEIT (${mf.stage}): ${mf.offending_sides.join('+')} -> ${mf.framework_verdict} / ${mf.outcome} (${mf.panel_split})`;
    body.review_notes = body.review_notes ? `${String(body.review_notes)}\n${fNote}` : fNote;
  }
  if (!salvage && cp.request.queue_id) {
    body.queue_id = cp.request.queue_id;
  }
  if (salvage) {
    body.quarantine_reason = `SALVAGE: ${errMsg || 'stage failure'}`;
  } else {
    body.quarantine_reason = null;
  }
  return body;
}

/**
 * Wave M (`BUG-TS11-ENGINE-ATTR`): resolve the active failing seat/engine for `debate_errors.engine`
 * from the stage cursor instead of hardcoding `cp.request.challenger.engine` (which misattributed
 * Run 11's `ROUND_D4` Defender timeout to the Challenger seat).
 */
export function resolveStageErrorEngine(cp: DebateCheckpoint, stage: string): string {
  const raw = String(stage || '').trim();
  const unwrappedMatch = raw.match(/^(?:ASYNC_STEP|AUTO_CHAIN)\(([^)]+)\)$/i);
  const s = (unwrappedMatch ? unwrappedMatch[1] : raw).trim().toUpperCase();

  if (/^ROUND_D[1-4]B?$/.test(s)) {
    return cp.request?.defender?.engine || cp.seats?.defender?.seat || 'debate-engine-ts';
  }
  if (/^ROUND_C[1-4]B?$/.test(s)) {
    return cp.request?.challenger?.engine || cp.seats?.challenger?.seat || 'debate-engine-ts';
  }
  if (s === 'SYNTHESIS') {
    return cp.seats?.synthesis?.seat || cp.seats?.synthesis?.api_model || 'ember11';
  }
  if (s === 'BAD_TESTIMONY_DASHBOARD') {
    return resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard).adminModel;
  }
  if (s === 'MID_DEBATE_GRANTS_R2' || s === 'MID_DEBATE_GRANTS_R3') {
    return cp.seats?.enforcer2?.seat || cp.seats?.enforcer?.seat || 'enforcer2';
  }
  if (
    s === 'PRE_PANEL_ENFORCERS' ||
    s === 'PRE_PANEL_ASSUME_AND_SYN' ||
    s === 'PRE_PANEL_CLOSE_DEF' ||
    s === 'PRE_PANEL_CLOSE_CHAL' ||
    s === 'ENFORCERS' ||
    s === 'REREAD_AND_GATE' ||
    s === 'LATE_GATE' ||
    s === 'JUDGE_CONTRADICTION'
  ) {
    return cp.seats?.enforcer?.seat || 'enforcer';
  }
  if (/^ALT(?:ERNATE_PASS_[1-3]|_)/.test(s)) {
    if (s === 'ALT_ENFORCE' || s === 'ALT_REREAD_GATE' || s === 'ALT_LATE_GATE') {
      return cp.seats?.enforcer?.seat || 'enforcer';
    }
    const activePoolSeat = cp.active_alt_pass?.pool?.[0]?.seat;
    return activePoolSeat || cp.seats?.alternates?.[0]?.seat || 'alternate';
  }
  if (s === 'PANEL_RESERVE_SUB') {
    return cp.seats?.reserve?.seat || cp.seats?.alternates?.[0]?.seat || 'panel';
  }
  if (s === 'EARLY_ALTERNATE') {
    return cp.seats?.alternates?.[0]?.seat || 'alternate';
  }
  if (s === 'PANEL_JUDGING' || s === 'PANEL_CURING' || s === 'SENDBACK_ONLY' || s === 'SENDBACK_REREAD_GATE') {
    return cp.seats?.judges?.map(j => j.seat).filter(Boolean).join(',') || 'panel';
  }
  return cp.request?.defender?.engine || cp.request?.challenger?.engine || 'debate-engine-ts';
}

const ALLOWED_ENFORCER_KINDS = new Set([
  'cure',
  'alternate_reply',
  'failed_reply',
  'enforcer_check',
  'send_back',
]);
const ALLOWED_ENFORCER_CURE_STATUS = new Set(['CURED', 'UNCURED', 'RECORD-ONLY']);
const ALLOWED_ENFORCER_SEAT_ROLES = new Set([
  'panel',
  'reserve',
  'alternate',
  'single',
  'synthesis',
]);

function prefixEnforcerReason(tagVal: string, reason: unknown): string {
  const r = typeof reason === 'string' ? reason.trim() : '';
  if (!r) return tagVal;
  if (r.startsWith(tagVal)) return r;
  return `${tagVal} -- ${r}`;
}

/**
 * Normalizes every `debate_enforcer_log` row against live Postgres CHECK constraints
 * (`kind`, `cure_status`, `seat_role`) AND deduplicates large (>= 2000 char) `prompt_sent`
 * and `full_reply` strings matching live `Alternate Merge` / `Write Enforcer Log` spec.
 */
export function dedupeEnforcerLogRows(rows: EnforcerLogEntry[]): EnforcerLogEntry[] {
  const seenPrompt = new Map<string, string>();
  const seenReply = new Map<string, string>();
  // NEW-TS1-6: identify seats whose intermediate `E-APPLY NOT APPLIED` was subsequently cured by `E-GATE`.
  const gateCuredSeats = new Set<string>();
  const gateUncuredSeats = new Set<string>();
  for (const r of rows) {
    if (String(r.rule || '').trim() === 'E-GATE') {
      const st = String(r.cure_status || '').trim().toUpperCase();
      if (st === 'CURED') gateCuredSeats.add(r.seat);
      else if (st === 'UNCURED') gateUncuredSeats.add(r.seat);
    }
  }
  for (const s of gateUncuredSeats) gateCuredSeats.delete(s);

  return rows.map((r, idx) => {
    const out: EnforcerLogEntry = { ...r };

    // 1. Normalize `kind` to live `debate_enforcer_log_kind_check`
    const rawKind = typeof out.kind === 'string' ? out.kind.trim() : '';
    const mappedKind = rawKind === 'gate_check' ? 'send_back' : rawKind;
    out.kind = ALLOWED_ENFORCER_KINDS.has(mappedKind) ? mappedKind : 'enforcer_check';

    // 2. Normalize `seat_role` to live `debate_enforcer_log_seat_role_check`
    const rawRole = typeof out.seat_role === 'string' ? out.seat_role.trim() : '';
    if (!rawRole) {
      if (out.rule === 'E-SYN') out.seat_role = 'synthesis';
      else if (out.rule === 'E-ASSUME' || out.rule === 'E-PRESS' || out.rule === 'E-CLOSECON') {
        out.seat_role = 'panel';
      } else {
        out.seat_role = null;
      }
    } else {
      out.seat_role = ALLOWED_ENFORCER_SEAT_ROLES.has(rawRole) ? rawRole : null;
    }

    // 3. Normalize `cure_status` to live `debate_enforcer_log_cure_status_check`
    const rawStatus = typeof out.cure_status === 'string' ? out.cure_status.trim() : '';
    if (out.kind === 'enforcer_check') {
      if (rawStatus) {
        out.cure_reason = prefixEnforcerReason(rawStatus, out.cure_reason);
      }
      out.cure_status = null;
    } else if (!rawStatus) {
      out.cure_status = null;
    } else if (ALLOWED_ENFORCER_CURE_STATUS.has(rawStatus)) {
      // NEW-TS1-6 / Blocking #4: when `E-GATE` cured the seat, intermediate `E-REREAD` `pkgDLU`
      // rows routed to Gate are downgraded from `UNCURED` to `RECORD-ONLY` (preserving `UNCURED` when Gate fails).
      if (
        rawStatus === 'UNCURED' &&
        String(out.rule || '').trim() === 'E-REREAD' &&
        gateCuredSeats.has(out.seat)
      ) {
        out.cure_reason = prefixEnforcerReason('ROUTED TO GATE (CURED)', out.cure_reason);
        out.cure_status = 'RECORD-ONLY';
      } else {
        out.cure_status = rawStatus;
      }
    } else if (rawStatus === 'NOT APPLIED') {
      out.cure_reason = prefixEnforcerReason('NOT APPLIED', out.cure_reason);
      // NEW-TS1-6: when `E-GATE` cured the seat, intermediate `E-APPLY NOT APPLIED` is RECORD-ONLY, not UNCURED.
      out.cure_status =
        String(out.rule || '').trim() === 'E-APPLY' && gateCuredSeats.has(out.seat)
          ? 'RECORD-ONLY'
          : 'UNCURED';
    } else {
      out.cure_reason = prefixEnforcerReason(rawStatus, out.cure_reason);
      out.cure_status = null;
    }

    // Wave AK (`W-AK-7`, `B7`): omit `, item null` when `item` is empty and keep `E-*-RETRY`
    // audit rows self-contained so send-back/gate/enforcer retry logs never replace their own
    // verbatim `prompt_sent`/`full_reply` with an ambiguous cross-row dedupe pointer.
    const itemTag = out.item ? `, item ${out.item}` : '';
    const tag = `row ${idx + 1} of the run log: seat ${out.seat}, kind ${out.kind}, rule ${out.rule}${itemTag}`;
    const isRetryAuditRow = /-RETRY$/i.test(String(out.rule || ''));
    // Catch 4: compare full uncut text (via `*_full_md5` when a log field was cut) BEFORE deduping
    // so two distinct prompts sharing the same leading 4000 chars never falsely collapse to `[SAME ...]`.
    const promptFullMd5 = typeof out.prompt_sent_full_md5 === 'string' && out.prompt_sent_full_md5.trim()
      ? out.prompt_sent_full_md5.trim()
      : null;
    const replyFullMd5 = typeof out.full_reply_full_md5 === 'string' && out.full_reply_full_md5.trim()
      ? out.full_reply_full_md5.trim()
      : null;
    delete out.prompt_sent_full_md5;
    delete out.full_reply_full_md5;
    if (!isRetryAuditRow && typeof out.prompt_sent === 'string' && out.prompt_sent.length >= 2000) {
      const pKey = promptFullMd5 ? `md5:${promptFullMd5}` : out.prompt_sent;
      const prev = seenPrompt.get(pKey);
      if (prev) out.prompt_sent = `[SAME prompt_sent AS ${prev}]`;
      else seenPrompt.set(pKey, tag);
    }
    if (!isRetryAuditRow && typeof out.full_reply === 'string' && out.full_reply.length >= 2000) {
      const rKey = replyFullMd5 ? `md5:${replyFullMd5}` : out.full_reply;
      const prev = seenReply.get(rKey);
      if (prev) out.full_reply = `[SAME full_reply AS ${prev}]`;
      else seenReply.set(rKey, tag);
    }
    return out;
  });
}

/**
 * Stage 10 (`EARLY_SAVE`): persists the debate row BEFORE panel judging on fresh runs
 * using exact live `{ payload }` RPC contract so `debate_id` exists early and
 * `Failure Salvage` knows `save_failed`.
 */
export async function stageEarlySave(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const nextStage = isBadTestimonyDashboardEnabled(cp.request?.bad_testimony_dashboard)
    ? 'BAD_TESTIMONY_DASHBOARD'
    : 'PANEL_BUILD';
  try {
    const res = await transports.db.recordDebateRow({
      payload: buildRecordDebateRowBody(cp, false),
    });
    // Wave M (`BUG-TS11-RESUME-PERSIST`): when resuming after Failure Salvage, clear
    // `salvage_written` once `record_debate_row` replaced the salvage row (or wrote a fresh row).
    // If an older DB returned `existing: true` without `salvage_replaced: true`, keep
    // `salvage_written: true` so `PERSIST_AND_DRIVE` retries full replacement.
    const stillUnreplacedSalvage =
      cp.salvage_written === true && res.existing === true && res.salvage_replaced !== true;
    return {
      ...cp,
      debate_id: res.debate_id,
      save_failed: false,
      salvage_written: stillUnreplacedSalvage,
      stage_cursor: nextStage,
    };
  } catch (err) {
    console.error('[debate-engine-ts] EARLY_SAVE record_debate_row failed:', err);
    return {
      ...cp,
      save_failed: true,
      stage_cursor: nextStage,
    };
  }
}

/**
 * Stage 21 (`PERSIST_AND_DRIVE`):
 * - If `regrade_dry`: calls ONLY `record_replay_judgments({ p_rows })` and completes without touching Drive.
 * - Normal run: executes all 6 live Postgres RPCs in exact live order with fail-closed assertions,
 *   then uploads the 14-section Markdown transcript to Drive (`protocol_backup_supremacy`).
 */
export async function stagePersistAndDrive(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  // Wave AM (`BUG-R33-13`): abort pre-persist cleanly if operator cancelled before DB/Drive writes.
  if (
    cp.cancelled === true ||
    (typeof transports.checkpoints?.isCancelled === 'function' &&
      (await transports.checkpoints.isCancelled(cp.run_token).catch(() => false)))
  ) {
    return {
      ...cp,
      done: true,
      cancelled: true,
      error: cp.error || 'cancelled by operator',
    };
  }
  const primaryJudgments = cp.panel_judgments || [];
  const allAlts = [
    ...(cp.alt1_judgments || []),
    ...(cp.alt2_judgments || []),
    ...(cp.alt3_judgments || []),
  ];
  const altSeated = allAlts.filter(j => !j.removed);
  const allJudgments = [...primaryJudgments, ...allAlts];

  // Pair seated alternates strictly 1:1 with eligible removed PRIMARY panel seats
  // (`isSeatNotCounted`, `WALL-17791 R2`) via the ONE shared helper.
  // Matches live Postgres odv1_record_panel_alternates invariants:
  //   - p_alternates=[] -> {ok:true, written:false} (panel_expected unchanged)
  //   - jsonb_array_length(p_alternates) <= 2
  //   - jsonb_array_length(p_drv_removed) === jsonb_array_length(p_alternates)
  //   - every p_alternates[i].removed_seat is in panel_expected (primary) and equals p_drv_removed[i].seat
  const { primaryRemoved, altsReplacing, replacedPrimary, unreplacedPrimary, seated } =
    pairPrimaryRemovedWithAlternates(primaryJudgments, altSeated);

  if (cp.flags.regrade_dry) {
    await transports.db.recordReplayJudgments({
      p_rows: allJudgments.map(j => ({
        debate_id: cp.debate_id,
        judge_seat: j.seat,
        judge_api_model: j.api_model,
        verdict_tag: j.framework_verdict || null,
        defense_standing: j.defense_standing || null,
        challenge_standing: j.challenge_standing || null,
        conceded_links: j.conceded_links,
        challenger_conceded_links: j.challenger_conceded_links,
        finish_reason: j.finish_reason ?? null,
        verdict_raw: unwrapJudgeTextForDisplay(j.raw_text, { preserveAuditTail: true }),
        run_token: cp.run_token,
        rulebook: cp.request.rulebook || null,
        exec_id: cp.run_token,
        result_line: j.engine_result_word || null,
        exclusivity_line: null,
      })),
    });
    return {
      ...cp,
      stage_cursor: 'DONE',
      done: true,
    };
  }

  let debateId = cp.debate_id;
  const finalRowBody = buildRecordDebateRowBody(cp, false);
  let needPostPanelUpdate = debateId != null;
  if (debateId == null || cp.salvage_written === true) {
    // Wave M (`BUG-TS11-RESUME-PERSIST`): also call `recordDebateRow` when `cp.salvage_written`
    // is true so a resumed run that bypassed or failed `EARLY_SAVE` replaces the stale SALVAGE
    // row in place (`quarantine_reason = NULL`, `data_class = 'study'`, all 8 rounds + synthesis).
    const savedRow = (await transports.db.recordDebateRow({
      payload: finalRowBody,
    })) as {
      debate_id?: string | number;
      recorded?: boolean;
      ok?: boolean;
      existing?: boolean;
      salvage_replaced?: boolean;
    };
    if (
      !savedRow ||
      savedRow.debate_id == null ||
      savedRow.recorded === false ||
      savedRow.ok === false
    ) {
      throw new Error(`FAIL-CLOSED: record_debate_row did not confirm insert: ${JSON.stringify(savedRow)}`);
    }
    debateId = savedRow.debate_id;
    // If `record_debate_row` inserted a fresh row or replaced the salvage row with `finalRowBody`,
    // all post-panel columns are already written. Only fall back to `updateDebateRowPostPanel` when
    // an existing non-replaced row came back (e.g. legacy DB before SQL migration).
    needPostPanelUpdate = savedRow.existing === true && savedRow.salvage_replaced !== true;
  }
  if (needPostPanelUpdate && typeof transports.db.updateDebateRowPostPanel === 'function') {
    // Wave B (`BUG-TS4-8`, v2 `WALL-14689` `(c)` + W4 `N2`): when `debate_id` was inserted
    // before panel judging at `EARLY_SAVE`, update post-panel columns (`defender_chain_mark`,
    // `challenger_chain_mark`, `conceded_split`, `independent_verdict_raw`, `judge_model`, and
    // final `review_notes`). Leaves `citation_block` strictly to `derive_debate_outcome`.
    const updRes = await transports.db.updateDebateRowPostPanel({
      p_debate_id: debateId,
      p_defender_chain_mark:
        typeof finalRowBody.defender_chain_mark === 'string' ? finalRowBody.defender_chain_mark : null,
      p_challenger_chain_mark:
        typeof finalRowBody.challenger_chain_mark === 'string' ? finalRowBody.challenger_chain_mark : null,
      p_conceded_split:
        finalRowBody.conceded_split && typeof finalRowBody.conceded_split === 'object'
          ? (finalRowBody.conceded_split as Record<string, unknown>)
          : null,
      p_independent_verdict_raw:
        typeof finalRowBody.independent_verdict_raw === 'string' ? finalRowBody.independent_verdict_raw : null,
      p_judge_model:
        typeof finalRowBody.judge_model === 'string' ? finalRowBody.judge_model : null,
      p_review_notes:
        typeof finalRowBody.review_notes === 'string' ? finalRowBody.review_notes : null,
    });
    if (updRes && typeof updRes === 'object') {
      const rec = updRes as { ok?: unknown; skipped?: unknown };
      if (rec.skipped === 'rpc_not_found') {
        console.warn('[debate-engine-ts] odv1_update_debate_row_post_panel skipped (rpc_not_found)');
      } else if (rec.ok !== true) {
        throw new Error(`FAIL-CLOSED: odv1_update_debate_row_post_panel failed: ${JSON.stringify(updRes)}`);
      }
    }
  }

  // 1. odv1_record_panel_substitution
  if (cp.panel_substitution) {
    const subRes = await transports.db.recordPanelSubstitution({
      p_debate_id: debateId,
      p_substitution: {
        slot: cp.panel_substitution.slot,
        failed_seat: cp.panel_substitution.failed_seat,
        substitute: cp.panel_substitution.substitute,
        failure_kind: cp.panel_substitution.failure_kind || 'error',
        detail: cp.panel_substitution.detail || cp.panel_substitution.reason,
        at: cp.panel_substitution.at || new Date().toISOString(),
        reason: cp.panel_substitution.reason,
        http_status: cp.panel_substitution.http_status ?? null,
        body_chars: cp.panel_substitution.body_chars ?? null,
        retried: Boolean(cp.panel_substitution.retried),
      },
    });
    if (
      !subRes ||
      typeof subRes !== 'object' ||
      (subRes as { ok?: unknown }).ok !== true ||
      (subRes as { written?: unknown }).written !== true
    ) {
      throw new Error(`FAIL-CLOSED: odv1_record_panel_substitution failed: ${JSON.stringify(subRes)}`);
    }
  }

  // 2. odv1_record_panel_alternates (P0-S5-1: EXACT 3 live Postgres params ONLY -- no p_alternates_tried!)
  // Live Postgres returns {ok:true, written:false} when p_alternates is [] (0 seated replacements).
  // Require written===true ONLY when altsReplacing.length > 0 (matching live n8n Panel Done L14),
  // while always requiring ok===true.
  if (allAlts.length || primaryRemoved.length) {
    const pAlternates = altsReplacing.map((a, idx) => ({
      removed_seat: replacedPrimary[idx].seat,
      alternate_seat: a.seat,
      alternate_api_model: a.api_model,
      pass: a.role,
    }));
    const pDrvRemoved = replacedPrimary.map((r, idx) => ({
      seat: r.seat,
      replaced_by: altsReplacing[idx].seat,
      removed_reason: r.removed_reason || null,
      drv_uncured: Math.max(1, Number(r.drv_uncured || 0)),
      verdict_raw: r.raw_text,
    }));
    const altRes = await transports.db.recordPanelAlternates({
      p_debate_id: debateId,
      p_alternates: pAlternates,
      p_drv_removed: pDrvRemoved,
    });
    if (
      !altRes ||
      typeof altRes !== 'object' ||
      (altRes as { ok?: unknown }).ok !== true ||
      (altsReplacing.length > 0 && (altRes as { written?: unknown }).written !== true)
    ) {
      throw new Error(`FAIL-CLOSED: odv1_record_panel_alternates failed: ${JSON.stringify(altRes)}`);
    }
  }

  // 3. record_debate_judgment (strict fail-closed per live Panel Done L5-7: reject null/{} and require recorded===true, truncated===false, operation==='inserted'|'updated'|'replaced')
  // Write all seated judges PLUS any unreplaced removed primary seats (with drv_uncured >= 1 so
  // aggregate_debate_panel marks them clean=false "not counted: debate rule"). Matches live n8n
  // Panel Done (Runs 45270/45417) and satisfies derive_debate_outcome FENCE 3 & FENCE 4 (seats match panel_expected).
  // Unseated alternates are NEVER written to debate_judgments.
  const judgmentsToWrite: JudgeSeatOutcome[] = [
    ...seated,
    ...unreplacedPrimary.map(r => ({
      ...r,
      drv_uncured: Math.max(1, Number(r.drv_uncured || 0)),
    })),
  ];
  for (const j of judgmentsToWrite) {
    // F-5 (`WALL-17572` / W1 `WALL-17574 #3` first repair): keep Exit Interview OUT of `verdict_raw`
    // so `debate_judgments_write_guard` never trips on `TRUNCAT` in judge interview prose and no
    // judge word is altered; the Dashboard page renders each judge's interview from `student_report`.
    const unwrappedVerdictRaw = unwrapJudgeTextForDisplay(j.raw_text, { preserveAuditTail: true });
    // WALL-17791 R1: guarantee every left-out-layers seat carries the exact mark that
    // `derive_debate_outcome(uuid)` reads on `debate_judgments.verdict_raw`.
    const verdictRawForDb =
      j.removed === true &&
      j.not_counted_missing_layers === true &&
      !/^\s*NOT COUNTED:\s*[0-9]+\s+RULINGS WITHOUT LAYERS:/i.test(unwrappedVerdictRaw)
        ? `${(j.not_counted_missing_layers_line || 'NOT COUNTED: 1 RULINGS WITHOUT LAYERS: MISSING LAYERS').trim()}\n\n${unwrappedVerdictRaw}`.trim()
        : j.removed === true &&
            j.not_counted_unfinished_sheet === true &&
            !/^\s*NOT COUNTED:\s*[0-9]+\s+ITEMS WITHOUT A GRADE:/i.test(unwrappedVerdictRaw)
          ? `${(j.not_counted_unfinished_sheet_line || 'NOT COUNTED: 1 ITEMS WITHOUT A GRADE: NOT NAMED').trim()}\n\n${unwrappedVerdictRaw}`.trim()
          : unwrappedVerdictRaw;
    const jRes = await transports.db.recordDebateJudgment({
      payload: {
        debate_id: debateId,
        judge_seat: j.seat,
        judge_api_model: j.api_model,
        verdict_raw: verdictRawForDb,
        verdict_tag: j.derived_outcome ? j.derived_outcome.verdict_tag : j.framework_verdict,
        defense_standing: j.defense_standing,
        challenge_standing: j.challenge_standing,
        conceded_links: j.conceded_links,
        challenger_conceded_links: j.challenger_conceded_links,
        finish_reason: j.finish_reason ?? null,
        drv_uncured: j.removed ? Math.max(1, Number(j.drv_uncured || 0)) : Number(j.drv_uncured || 0),
        conceded_split: j.derived_outcome ? j.derived_outcome.conceded_split : (j.conceded_split ?? null),
      },
    });
    const rec = jRes && typeof jRes === 'object' ? (jRes as { recorded?: unknown; truncated?: unknown; operation?: unknown }) : null;
    if (
      !rec ||
      rec.recorded !== true ||
      rec.truncated !== false ||
      (rec.operation !== 'inserted' && rec.operation !== 'updated' && rec.operation !== 'replaced')
    ) {
      throw new Error(`FAIL-CLOSED: record_debate_judgment failed for seat ${j.seat}: ${JSON.stringify(jRes)}`);
    }
  }

  // 4. record_enforcer_log (deduped >= 2000c prompt_sent/full_reply; strict fail-closed check)
  if (cp.enforcer_log.length) {
    const dedupedRows = dedupeEnforcerLogRows(cp.enforcer_log);
    if (transports.db.recordEnforcerLogBatch && debateId != null) {
      const enfRes = await transports.db.recordEnforcerLogBatch({
        p_debate_id: debateId,
        p_run_token: cp.run_token,
        p_rows: dedupedRows,
      });
      if (enfRes && typeof enfRes === 'object') {
        const er = enfRes as { ok?: unknown; recorded?: unknown };
        if (('ok' in er && er.ok !== true) || ('recorded' in er && er.recorded !== true)) {
          throw new Error(`FAIL-CLOSED: record_enforcer_log batch failed: ${JSON.stringify(er)}`);
        }
      }
    } else {
      const enfFallbackRes = (await transports.db.recordEnforcerLog(dedupedRows)) as unknown;
      if (enfFallbackRes && typeof enfFallbackRes === 'object') {
        const er = enfFallbackRes as { ok?: unknown; recorded?: unknown };
        if (('ok' in er && er.ok !== true) || ('recorded' in er && er.recorded !== true)) {
          throw new Error(`FAIL-CLOSED: record_enforcer_log failed: ${JSON.stringify(er)}`);
        }
      }
    }
  }

  // 5. derive_debate_outcome (exact live 1-parameter contract { p_debate_id } ONLY -- A-1; strict fail-closed)
  // Live derive_debate_outcome returns ALL seats in debate_judgments (= panel_expected = seated + unreplacedPrimary)
  // in `judged_by`, matching live n8n Alternate Merge `panel_effective` & Panel Done L18.
  const panelEffective = judgmentsToWrite.map(j => j.seat);
  let derived: {
    panel_verdict: string;
    outcome: string;
    written?: unknown;
    ok?: unknown;
    panel_split?: string;
    judged_by?: string[];
  };
  if (seated.length === 0 && cp.mid_debate_forfeit) {
    // Wave AL (`W-AL-1`): Mid-debate conceded-ground forfeit short-circuited before Panel Judging.
    // `record_debate_row` already persisted exact DB-safe forfeit vocabulary (`framework_verdict`,
    // `outcome`, `panel_split`, `panel_expected=null`, `panel_verdict=null`, `panel_fingerprint=null`).
    // Skip `derive_debate_outcome` and `markGradingFailed` cleanly.
    derived = {
      panel_verdict: cp.mid_debate_forfeit.framework_verdict,
      outcome: cp.mid_debate_forfeit.outcome,
      written: true,
      panel_split: cp.mid_debate_forfeit.panel_split,
      judged_by: [],
    };
  } else if (seated.length === 0) {
    const rawDerived = (await transports.db.deriveDebateOutcome({
      p_debate_id: debateId,
    })) as typeof derived | null;
    derived = {
      panel_verdict: rawDerived?.panel_verdict || 'UNGRADED',
      outcome: rawDerived?.outcome || 'UNGRADED',
      written: rawDerived?.written ?? true,
      panel_split: rawDerived?.panel_split ?? '0-0',
      judged_by: Array.isArray(rawDerived?.judged_by) ? rawDerived.judged_by : panelEffective,
    };
    if (transports.db.markGradingFailed) {
      try {
        // P0-S5-2: exact live Postgres odv1_mark_grading_failed(p_cutoff timestamptz) signature
        await transports.db.markGradingFailed({
          p_cutoff: new Date().toISOString(),
        });
      } catch {
        // non-fatal on 0-seated UNGRADED wrap-up
      }
    }
  } else {
    derived = (await transports.db.deriveDebateOutcome({
      p_debate_id: debateId,
    })) as typeof derived;
    if (!derived || typeof derived !== 'object' || derived.written !== true) {
      throw new Error(`FAIL-CLOSED: derive_debate_outcome failed: ${JSON.stringify(derived)}`);
    }
    if ('judged_by' in derived && Array.isArray(derived.judged_by)) {
      const got = [...derived.judged_by].sort().join(',');
      const exp = [...panelEffective].sort().join(',');
      if (got !== exp) {
        throw new Error(`FAIL-CLOSED: derive_debate_outcome judged_by (${got}) !== panel_effective (${exp})`);
      }
    }
  }

  // 6. record_debate_row_tokens (exact live p_input..p_calls deduped payload)
  const tokensPayload = buildDebateRowTokensPayload(cp.run_token, cp.call_costs, { salvage: false });
  const tokenRes = (await transports.db.recordDebateRowTokens(tokensPayload)) as
    | { run_cost_usd?: number | null }
    | void;
  let modelPrices: Array<Record<string, unknown>> | null = null;
  if (transports.db.readModelPrices) {
    try {
      modelPrices = await transports.db.readModelPrices();
    } catch {
      modelPrices = null;
    }
  }
  let runCostUsd =
    tokenRes && typeof tokenRes === 'object' && tokenRes.run_cost_usd != null
      ? Number(tokenRes.run_cost_usd)
      : null;
  if (runCostUsd == null && transports.db.readRunCostUsd) {
    try {
      runCostUsd = await transports.db.readRunCostUsd(cp.run_token);
    } catch {
      runCostUsd = null;
    }
  }

  // 7. Save to Drive (14-section Markdown + exact live filename)
  const finalStudentReport =
    cp.bad_testimony_dashboard?.enabled && cp.bad_testimony_dashboard?.config?.studentViewEnabled
      ? buildStudentBadTestimonyReportForCheckpoint(cp, seated)
      : null;
  const updatedCp: DebateCheckpoint = {
    ...cp,
    ...(finalStudentReport && cp.bad_testimony_dashboard
      ? {
          bad_testimony_dashboard: {
            ...cp.bad_testimony_dashboard,
            student_report: finalStudentReport,
          },
        }
      : {}),
    debate_id: debateId,
    save_failed: false,
    salvage_written: false,
    panel_meta: {
      prompts_sent: cp.panel_meta?.prompts_sent || [],
      panel_effective: panelEffective,
      panel_expected:
        altsReplacing.length > 0
          ? [...panelEffective].sort()
          : cp.panel_meta?.panel_expected || cp.seats?.panel_expected || [],
      pass_count: cp.panel_meta?.pass_count || 0,
      alt_needed: Boolean(cp.panel_meta?.alt_needed),
      panel_failed: cp.panel_meta?.panel_failed || null,
      derived_outcome: derived,
    },
  };
  const md = formatDebateMarkdown(updatedCp, false, { modelPrices, runCostUsd });
  const fileName = buildDriveFileName(updatedCp, false);
  const folderId = cp.drive_config?.folder_id || DRIVE_STUDY_FOLDER_ID;
  const uploaded = await transports.drive.createTextFile({
    folderId,
    name: fileName,
    content: md,
    convertToGoogleDocument: false,
  });
  if (!uploaded || !uploaded.fileId) {
    throw new Error(`FAIL-CLOSED: Drive createTextFile returned missing fileId for ${fileName}`);
  }

  return {
    ...updatedCp,
    drive_file_id: uploaded.fileId,
    drive_file_name: uploaded.name,
    stage_cursor: 'DONE',
    done: true,
  };
}

/**
 * `Failure Salvage` (`protocol_backup_supremacy`):
 * - Duplicate-row guard: skips `record_debate_row` when `debateId != null` (already saved by `EARLY_SAVE`).
 * - Calls `odv1_mark_grading_failed` when `debateId != null` and grading/panel failed.
 * - Writes partial `debate_judgments` and partial `debate_enforcer_log` rows produced before failure.
 * - Records salvage tokens (`p_input..p_cache_read: null, p_calls`) AND uploads
 *   `INCOMPLETE - Debate [D v C] - <topic> - YYYY-MM-DD.md` to Drive with explicit error logging.
 */
export async function runFailureSalvage(
  cp: DebateCheckpoint,
  errMsg: string,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const failedCp: DebateCheckpoint = {
    ...cp,
    stage_cursor: 'FAILED',
    done: true,
    error: errMsg,
  };

  let debateId = cp.debate_id;
  let salvageLanded = false;
  const salvageErrors: string[] = [];
  const logSalvageErr = async (phase: string, err: unknown): Promise<void> => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[debate-engine-ts] Failure Salvage ${phase} failed:`, err);
    salvageErrors.push(`${phase}: ${msg}`);
    const dbAny = transports.db as unknown as {
      recordDebateError?: (payload: Record<string, unknown>) => Promise<unknown>;
    };
    if (typeof dbAny.recordDebateError === 'function') {
      try {
        await dbAny.recordDebateError({
          execution_id: cp.run_token,
          engine: resolveStageErrorEngine(cp, String(cp.stage_cursor || 'FAILURE_SALVAGE')),
          node_name: `FAILURE_SALVAGE:${phase}`,
          error_message: msg.slice(0, 500),
          error_detail: errMsg.slice(0, 500),
        });
      } catch {
        // never throw out of salvage error logger
      }
    }
  };

  // Duplicate-row guard: only insert debate row if EARLY_SAVE did not already write debate_id
  if (debateId == null && !cp.save_failed && !cp.flags.regrade_dry) {
    try {
      const saved = await transports.db.recordDebateRow({
        payload: buildRecordDebateRowBody(failedCp, true, errMsg),
      });
      debateId = saved.debate_id;
      if (debateId != null) salvageLanded = true;
    } catch (err) {
      await logSalvageErr('recordDebateRow', err);
    }
  } else if (debateId != null && !cp.flags.regrade_dry && transports.db.markGradingFailed) {
    try {
      // P0-S5-2: exact live Postgres odv1_mark_grading_failed(p_cutoff timestamptz) signature
      await transports.db.markGradingFailed({
        p_cutoff: new Date().toISOString(),
      });
      salvageLanded = true;
    } catch (err) {
      await logSalvageErr('markGradingFailed', err);
    }
  }

  // Write only partial judgments for seats in the active panel_expected set (never unseated or
  // unpersisted alternates, preventing derive_debate_outcome FENCE 4 UNDISPATCHED SEAT PRESENT
  // contamination if the run later resumes). Full alternate texts remain preserved in Salvage
  // Drive Markdown via formatDebateMarkdown(failedCp, true, ...).
  const expectedSeats =
    cp.panel_meta?.panel_expected && cp.panel_meta.panel_expected.length > 0
      ? cp.panel_meta.panel_expected
      : cp.seats?.panel_expected && cp.seats.panel_expected.length > 0
        ? cp.seats.panel_expected
        : (cp.panel_judgments || []).map(j => j.seat);
  const expectedSet = new Set(expectedSeats.filter(Boolean));
  const candidateSalvageJudgments = [
    ...(cp.panel_judgments || []),
    ...(cp.alt1_judgments || []).filter(j => !j.removed),
    ...(cp.alt2_judgments || []).filter(j => !j.removed),
    ...(cp.alt3_judgments || []).filter(j => !j.removed),
  ];
  const seenSalvageSeats = new Set<string>();
  const partialJudgments = candidateSalvageJudgments.filter(j => {
    if (!j || !j.seat || seenSalvageSeats.has(j.seat)) return false;
    if (j.role !== 'panel' && j.removed) return false;
    if (!expectedSet.has(j.seat)) return false;
    seenSalvageSeats.add(j.seat);
    return true;
  });
  if (debateId != null && !cp.flags.regrade_dry && partialJudgments.length) {
    for (const j of partialJudgments) {
      try {
        await transports.db.recordDebateJudgment({
          payload: {
            debate_id: debateId,
            judge_seat: j.seat,
            judge_api_model: j.api_model,
            verdict_raw: unwrapJudgeTextForDisplay(j.raw_text, { preserveAuditTail: true }),
            verdict_tag: j.framework_verdict,
            defense_standing: j.defense_standing,
            challenge_standing: j.challenge_standing,
            conceded_links: j.conceded_links,
            challenger_conceded_links: j.challenger_conceded_links,
            finish_reason: j.finish_reason ?? null,
            drv_uncured: j.removed ? Math.max(1, Number(j.drv_uncured || 0)) : j.drv_uncured,
            conceded_split: j.conceded_split ?? null,
          },
        });
        salvageLanded = true;
      } catch (err) {
        await logSalvageErr(`partialJudgment:${j.seat}`, err);
      }
    }
  }

  // Write any partial enforcer log rows produced before failure
  if (debateId != null && !cp.flags.regrade_dry && cp.enforcer_log.length) {
    try {
      const dedupedRows = dedupeEnforcerLogRows(cp.enforcer_log);
      if (transports.db.recordEnforcerLogBatch) {
        await transports.db.recordEnforcerLogBatch({
          p_debate_id: debateId,
          p_run_token: cp.run_token,
          p_rows: dedupedRows,
        });
      } else {
        await transports.db.recordEnforcerLog(dedupedRows);
      }
      salvageLanded = true;
    } catch (err) {
      await logSalvageErr('enforcerLog', err);
    }
  }

  let salvageRunCostUsd: number | null = null;
  if (!cp.flags.regrade_dry) {
    try {
      const salvageTokens = buildDebateRowTokensPayload(cp.run_token, cp.call_costs, { salvage: true });
      const salvageTokenRes = (await transports.db.recordDebateRowTokens(salvageTokens)) as
        | { run_cost_usd?: number | null }
        | void;
      if (salvageTokenRes && typeof salvageTokenRes === 'object' && salvageTokenRes.run_cost_usd != null) {
        salvageRunCostUsd = Number(salvageTokenRes.run_cost_usd);
      } else if (transports.db.readRunCostUsd) {
        salvageRunCostUsd = await transports.db.readRunCostUsd(cp.run_token).catch(() => null);
      }
    } catch (err) {
      await logSalvageErr('recordDebateRowTokens', err);
    }
  }

  let driveId = cp.drive_file_id;
  let driveName = cp.drive_file_name;
  if (!cp.flags.regrade_dry) {
    const fileName = buildDriveFileName(failedCp, true);
    const folderId = cp.drive_config?.folder_id || DRIVE_STUDY_FOLDER_ID;
    let salvageModelPrices: Array<Record<string, unknown>> | null = null;
    if (transports.db.readModelPrices) {
      try {
        salvageModelPrices = await transports.db.readModelPrices();
      } catch {
        salvageModelPrices = null;
      }
    }
    try {
      const uploaded = await transports.drive.createTextFile({
        folderId,
        name: fileName,
        content: formatDebateMarkdown(failedCp, true, {
          modelPrices: salvageModelPrices,
          runCostUsd: salvageRunCostUsd,
        }),
        convertToGoogleDocument: false,
      });
      if (!uploaded || !uploaded.fileId) {
        throw new Error(`Drive createTextFile returned missing fileId for ${fileName}`);
      }
      driveId = uploaded.fileId;
      driveName = uploaded.name;
      salvageLanded = true;
    } catch (err) {
      await logSalvageErr('driveUpload', err);
    }
  }

  return {
    ...failedCp,
    error: salvageErrors.length ? `${errMsg} | salvage: ${salvageErrors.join('; ')}` : errMsg,
    debate_id: debateId,
    drive_file_id: driveId,
    drive_file_name: driveName,
    salvage_written: Boolean(cp.salvage_written || salvageLanded),
  };
}
