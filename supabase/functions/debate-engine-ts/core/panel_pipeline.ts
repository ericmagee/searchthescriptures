/**
 * Phase 6 Deterministic Panel Pipeline (Rev 50 v2 Parity, v0.9.0).
 *
 * Clean modular composition over existing battle-tested Rev 50 core/* and handlers/* modules:
 * - runPanelPayloads: deterministic K-* audit chain + B7 + L2/unquoted footing + cross-seat check
 * - runCureEvaluate: Trim A + BB-7417 + B7 + WHICH HOLDS / opening prose / synthetic retraction sync
 * - runEnforcerAudit: K-S3 followup (Trim D-d1) + Judge Enforcer parsing + Retry/Resend detection
 * - runSendBackBuild / applySendBackReply: 60-cap prioritization, Trim D-d2, pkgRCD, stale K-C sync
 * - runRereadAndGate: E-REREAD + pkgDLU + dedupNotAppliedGateItems + gateEvaluateReply (pkgBNS)
 * - runAlternateMerge: conceded_split + enforcer_log >=2000-char dedup + alternates/drv_removed
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 */

import {
  b7Diff,
  b7Scan,
  buildSyntheticRetractionLine,
  enfUncured,
  evaluateTrialSkippedCureItem,
  filterCurePromptItems,
  filterEnforcerFollowupRows,
  isCureItemBlockingCorrectedCount,
  krulText,
  reconcileStaleKcUncured,
  syncWhichHoldsAfterCure,
  type CureRuleItemLike,
  type DebateRoundsMap,
} from './cure.ts';
import { parseEs2Replies, type EnforcerItemMeta } from './enforcer_parse.ts';
import {
  bnsRefuse,
  dedupNotAppliedGateItems,
  gateEvaluateReply,
  type BnsFactSpec,
  type GateItemSpec,
  type NotAppliedCandidate,
} from './gate.ts';
import {
  applyCureReplyEdits,
  checkStandingCountSync,
  extractCountedPremiseNumsFromLine,
  runDeterministicCureAudit,
  type DeterministicCureAuditOptions,
} from './panel_cure_audit.ts';
import { __RL } from './rl.ts';
import {
  disambiguateBarePremiseCardSide,
  filterSameVerdictEAns,
  isSendBackSilenceExempt,
  parseSendBackReply,
  prioritizeSendBackItems,
  sbApply,
  shouldInjectAssumeSendBack,
  syncAppliedPairMentions,
  syncKeystoneRulingCard,
  syncOpeningVerdictProse,
  type SendBackItemSpec,
} from './sendback.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import type { EnforcerLogEntry, JudgeSeatOutcome, Rev45Flags } from '../orchestrator/types.ts';

const VALID_FRAMEWORK_VERDICTS = new Set(['HELD', 'PARTIAL', 'BROKEN']);

function extractFrameworkVerdictFromText(
  text: string,
  parsedTag: string | null | undefined,
  fallback: string,
): string {
  const clean = String(text || '').replace(/[*_`]+/g, '');
  const clauseM = clean.match(/^\s*CLAUSE\s*:\s*(BROKEN|PARTIAL|HELD)-\d+\b/im);
  if (clauseM) return clauseM[1].toUpperCase();
  const upperTag = String(parsedTag || '').trim().toUpperCase();
  if (VALID_FRAMEWORK_VERDICTS.has(upperTag)) return upperTag;
  const line1 = clean.split('\n').map(l => l.trim()).find(Boolean) || '';
  const leadM = line1.match(/^(BROKEN|PARTIAL|HELD)\b/);
  if (leadM) return leadM[1].toUpperCase();
  return fallback || 'HELD';
}

function extractPairGradesFromText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  const rx =
    /^(?:[-\u2022]|\d+[.)])?\s*(D\d+\s+vs\.?\s+C\d+)\b(?:\s*\([^)]*\))?[^:\n]*:\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i;
  for (const raw of String(text || '').split('\n')) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const m = clean.match(rx);
    if (!m) continue;
    const pair = m[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase();
    out[pair] = m[2].replace(/\s+/g, ' ').toUpperCase();
  }
  return out;
}

function syncOutcomeScalarsFromText(
  outcome: JudgeSeatOutcome,
  text: string,
  rounds?: DebateRoundsMap | null,
): JudgeSeatOutcome {
  const reparsed = runParseJudgment({
    seat: outcome.seat,
    raw_payload: text,
    rounds: rounds || null,
  });
  const s = reparsed.summary;
  const unwrapped = reparsed.unwrapped_text || krulText(text).T;

  // Parse STANDING / CONCEDED / RESULT directly via __RL.readLine on unwrapped text so
  // plain-text post-cure and post-send-back judgments never lose updated scalars.
  let lineDefStanding: string | null = null;
  let lineChalStanding: string | null = null;
  let lineDefConceded: number | null = null;
  let lineChalConceded: number | null = null;
  let lineResultWord: string | null = null;

  for (const rawLine of String(unwrapped || '').split('\n')) {
    const parsed = __RL.readLine(rawLine);
    if (!parsed.form || !parsed.f) continue;
    if (parsed.form === 'STANDING') {
      const side = String(parsed.f.side || '').toUpperCase();
      const stand = String(parsed.f.standing || '').toUpperCase();
      if (side === 'DEFENSE' && stand) lineDefStanding = stand;
      if (side === 'CHALLENGE' && stand) lineChalStanding = stand;
    } else if (parsed.form === 'CONCEDED') {
      const side = String(parsed.f.side || '').toUpperCase();
      const nVal = Number(parsed.f.n);
      if (Number.isInteger(nVal) && nVal >= 0) {
        if (side === 'DEFENDER') lineDefConceded = nVal;
        if (side === 'CHALLENGER') lineChalConceded = nVal;
      }
    } else if (parsed.form === 'RESULT') {
      const rw = String(parsed.f.result || '').toUpperCase();
      if (rw) lineResultWord = rw;
    }
  }

  const frameworkVerdict = extractFrameworkVerdictFromText(
    unwrapped,
    s.verdict_tag,
    outcome.framework_verdict,
  );
  const defStanding = lineDefStanding || s.defense_standing || outcome.defense_standing || 'SELF-SUPPORTED';
  const chalStanding = lineChalStanding || s.challenge_standing || outcome.challenge_standing || 'PROP-DEPENDENT';
  const defConceded =
    lineDefConceded !== null
      ? lineDefConceded
      : typeof s.conceded_links === 'number' && Number.isInteger(s.conceded_links)
        ? s.conceded_links
        : outcome.conceded_links;
  const chalConceded =
    lineChalConceded !== null
      ? lineChalConceded
      : typeof s.challenger_conceded_links === 'number' && Number.isInteger(s.challenger_conceded_links)
        ? s.challenger_conceded_links
        : outcome.challenger_conceded_links;
  const engineWord = lineResultWord || s.engine_result_word || outcome.engine_result_word || null;
  return {
    ...outcome,
    raw_text: text,
    framework_verdict: frameworkVerdict,
    defense_standing: defStanding,
    challenge_standing: chalStanding,
    conceded_links: defConceded,
    challenger_conceded_links: chalConceded,
    engine_result_word: engineWord,
    conceded_split: {
      defender_conceded: defConceded,
      challenger_conceded: chalConceded,
    },
  };
}

export interface PanelPayloadAuditResult {
  outcome: JudgeSeatOutcome;
  audit_marks: string[];
  b7_hits: number;
  l2_unbound: number;
  initial_uncured: number;
  live_count?: number;
  trial_count?: number;
}

/**
 * Runs deterministic Panel Payloads checks on a single judge outcome (`NEW-TS1-1`):
 * parses legacy/structured fields, runs the full LIVE + TRIAL `K-*` cure audit chain
 * (`K-B`, `K-C`, `K-SC`, `K-SU`, `K-FCR3`, `K-G1/4/6/7/8`, `K-F`, `K-V`, `K-CON`, `K-S3`,
 * `K-U`, `E-B7`, plus TRIAL `K-LB`, `K-L2`, `K-RUL`, `K-KJV`, `K-CMT`, `K-P`, `K-R`),
 * preserves any pre-existing drv_items, and computes initial drv_uncured via `enfUncured`.
 */
export function runPanelPayloadsForSeat(
  outcome: JudgeSeatOutcome,
  rounds: DebateRoundsMap,
  auditOpts?: Omit<DeterministicCureAuditOptions, 'rounds'>,
): PanelPayloadAuditResult {
  const parsed = runParseJudgment({
    seat: outcome.seat,
    raw_payload: outcome.raw_text,
    rounds,
  });
  const audit = runDeterministicCureAudit(outcome.raw_text, {
    rounds,
    ...(auditOpts || {}),
  });
  const existingItems: CureRuleItemLike[] = Array.isArray(outcome.drv_items)
    ? outcome.drv_items.map(x => ({ ...x }))
    : [];

  for (const item of audit.items) {
    const dup = existingItems.some(
      x =>
        String(x.rule || '') === String(item.rule || '') &&
        String(x.link || '') === String(item.link || '') &&
        String(x.line || '').slice(0, 80) === String(item.line || '').slice(0, 80),
    );
    if (!dup) {
      existingItems.push({ ...item });
    }
  }

  const auditMarks: string[] = [...(outcome.audit_marks || [])];
  for (const mk of audit.marks) {
    if (!auditMarks.includes(mk)) auditMarks.push(mk);
  }
  if (audit.b7_hits > 0 && !auditMarks.some(m => m.includes('E-B7 hits='))) {
    auditMarks.push(`[AUDIT v50: E-B7 hits=${audit.b7_hits}]`);
  }

  const initialUncured = enfUncured(existingItems);
  const s = parsed.summary;
  const frameworkVerdict =
    outcome.framework_verdict ||
    extractFrameworkVerdictFromText(parsed.unwrapped_text || outcome.raw_text, s.verdict_tag, 'HELD');
  const defConceded = Number.isInteger(outcome.conceded_links)
    ? outcome.conceded_links
    : Number(s.conceded_links ?? 0);
  const chalConceded = Number.isInteger(outcome.challenger_conceded_links)
    ? outcome.challenger_conceded_links
    : Number(s.challenger_conceded_links ?? 0);

  const updated: JudgeSeatOutcome = {
    ...outcome,
    framework_verdict: frameworkVerdict,
    defense_standing: outcome.defense_standing || s.defense_standing || 'SELF-SUPPORTED',
    challenge_standing: outcome.challenge_standing || s.challenge_standing || 'PROP-DEPENDENT',
    conceded_links: defConceded,
    challenger_conceded_links: chalConceded,
    conceded_split: outcome.conceded_split ?? {
      defender_conceded: defConceded,
      challenger_conceded: chalConceded,
    },
    engine_result_word: outcome.engine_result_word ?? s.engine_result_word ?? null,
    drv_items: existingItems,
    drv_uncured: initialUncured,
    audit_marks: auditMarks,
    verdict_raw_before_cure: outcome.verdict_raw_before_cure ?? outcome.raw_text,
  };

  return {
    outcome: updated,
    audit_marks: auditMarks,
    b7_hits: audit.b7_hits,
    l2_unbound: audit.l2_unbound,
    initial_uncured: initialUncured,
    live_count: audit.live_count,
    trial_count: audit.trial_count,
  };
}

export interface CureEvaluateResult {
  outcome: JudgeSeatOutcome;
  fum_needed: boolean;
  blocking_corrected_count: boolean;
  sync_notes: string[];
}

/**
 * Deterministic Panel Cure evaluator (Rev 50 parity):
 * - Applies Trim A trial-only skipping (filterCurePromptItems / evaluateTrialSkippedCureItem)
 * - Evaluates live items against judge cure reply
 * - Checks BB-7417 (isCureItemBlockingCorrectedCount exact LIB[1270]/LIB[1282] parity)
 * - Runs REV50-5a/5b/5c sync (retraction -- POINT: P<n>, WHICH HOLDS, opening verdict prose)
 */
export function runCureEvaluate(
  outcome: JudgeSeatOutcome,
  cureReplyText: string | null,
  flags: Pick<Rev45Flags, 'cure_trial_resend'>,
  rounds?: DebateRoundsMap | null,
): CureEvaluateResult {
  const filtered = filterCurePromptItems(outcome.drv_items, flags.cure_trial_resend);
  const syncNotes: string[] = [];

  if (filtered.skipLlm || cureReplyText === null) {
    const graded = filtered.allItems.map(it => {
      const short = evaluateTrialSkippedCureItem(it, flags.cure_trial_resend);
      return short.handled ? { ...it, ...short } : it;
    });
    const uncured = enfUncured(graded);
    const blocking = graded.some(it => isCureItemBlockingCorrectedCount(it));
    return {
      outcome: {
        ...outcome,
        drv_items: graded,
        drv_uncured: uncured,
        cure_skipped_trial_only: filtered.trialOnlySkip,
        cure_llm_called: false,
        fum_called: false,
        removed: uncured > 0,
        removed_reason: uncured > 0 ? 'drv_uncured > 0' : null,
      },
      fum_needed: false,
      blocking_corrected_count: blocking,
      sync_notes: syncNotes,
    };
  }

  const reply = String(cureReplyText || '');
  const replyLines = reply.split('\n').map(l => l.trim()).filter(Boolean);
  const fallbackCured =
    (/\bCURED\b/i.test(reply) ||
      /\bRETRACT/i.test(reply) ||
      /\bCHANGE\s+TO\s*:/i.test(reply) ||
      /\bRESTATED\s*:/i.test(reply) ||
      /\bCORRECTED\s+(?:RESULT|COUNT|STANDING)\s*:/i.test(reply)) &&
    !/\bUNCURED\b/i.test(reply);
  const graded = filtered.allItems.map((it, idx) => {
    const short = evaluateTrialSkippedCureItem(it, flags.cure_trial_resend);
    if (short.handled) return { ...it, ...short };
    if (it.status === 'CURED') return it;
    const ruleTok = String(it.rule || '').trim();
    const linkTok = String(it.link || '').trim();
    const matchedLine = replyLines.find(ln => {
      if (linkTok && ln.toLowerCase().includes(linkTok.toLowerCase())) return true;
      if (ruleTok && new RegExp(`\\b${ruleTok.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i').test(ln)) {
        return true;
      }
      if (new RegExp(`#${idx + 1}\\b`).test(ln)) return true;
      return false;
    });
    let itemCured = fallbackCured;
    if (matchedLine) {
      if (/\bUNCURED\b/i.test(matchedLine)) itemCured = false;
      else if (/\bCURED\b|\bRETRACT|\bCHANGE\s+TO\s*:|\bRESTATED\s*:|\bCORRECTED\s+(?:RESULT|COUNT|STANDING)\s*:/i.test(matchedLine)) {
        itemCured = true;
      }
    }
    return {
      ...it,
      status: itemCured ? 'CURED' : 'UNCURED',
      response_line: matchedLine || it.response_line || null,
      silent: !reply.trim(),
    };
  });

  // Apply structured CHANGE TO / RESTATED / CORRECTED rewrites from cure reply (`NEW-TS1-1`)
  const editRes = applyCureReplyEdits(outcome.raw_text, reply, filtered.liveItems);
  let updatedRaw = editRes.text;
  for (const n of editRes.notes) syncNotes.push(n);

  // Apply REV50-5b WHICH HOLDS sync + REV50-5c opening verdict prose sync on updated raw_text
  const whMatch = updatedRaw.match(/^WHICH HOLDS:[^\n]*$/m);
  if (whMatch) {
    const wh = syncWhichHoldsAfterCure(
      whMatch[0],
      outcome.framework_verdict,
      outcome.engine_result_word || null,
      false,
    );
    if (wh.changed && wh.new_line) {
      updatedRaw = updatedRaw.replace(whMatch[0], wh.new_line);
      syncNotes.push(`WHICH HOLDS synced -> ${wh.want_side}`);
    }
  }
  const openSync = syncOpeningVerdictProse(
    updatedRaw,
    outcome.framework_verdict,
    outcome.framework_verdict,
  );
  if (openSync.changed) {
    updatedRaw = openSync.text;
    syncNotes.push('Opening verdict summary prose synced');
  }

  // Apply REV50-5a synthetic retraction line directly into updatedRaw (preserving -- POINT: P<n>)
  if (/\bRETRACT/i.test(reply)) {
    const pointLine = updatedRaw.match(/^(D\d+\s+vs\.?\s+C\d+[^\n]*--\s*POINT:\s*P\d+[^\n]*)$/im);
    if (pointLine) {
      const pairM = pointLine[1].match(/^(D\d+\s+vs\.?\s+C\d+)/i);
      if (pairM) {
        const syn = buildSyntheticRetractionLine(pointLine[1], pairM[1], 'UNDERDETERMINED', {
          reason: 'retracted during cure',
        });
        updatedRaw = updatedRaw.replace(pointLine[1], syn);
        syncNotes.push(`Retraction applied with POINT token (${syn.slice(0, 60)})`);
      }
    }
  }

  // Re-parse scalars when cure modified judgment text
  const syncedOutcome =
    updatedRaw !== outcome.raw_text
      ? syncOutcomeScalarsFromText(outcome, updatedRaw, rounds || null)
      : { ...outcome, raw_text: updatedRaw };

  const uncured = enfUncured(graded);
  const blocking = graded.some(it => isCureItemBlockingCorrectedCount(it));
  const fumNeeded = graded.some(it => !it.trial_skipped && enfUncured([it]) > 0 && !it.silent);

  return {
    outcome: {
      ...syncedOutcome,
      drv_items: graded,
      drv_uncured: uncured,
      cure_skipped_trial_only: false,
      cure_llm_called: true,
      fum_called: false,
      removed: uncured > 0,
      removed_reason: uncured > 0 ? 'live cure item uncured' : null,
      audit_marks: [...(outcome.audit_marks || []), ...syncNotes.map(n => `[AUDIT v50: ${n}]`)],
    },
    fum_needed: fumNeeded,
    blocking_corrected_count: blocking,
    sync_notes: syncNotes,
  };
}

export interface JudgeEnforcerExtractedItem {
  id: string;
  seat: string;
  rule: string;
  line: string;
}

/**
 * Extracts checkable Judge Enforcer items (`E-ANS`, `E-COL`, `E-PREM`, `E-HOLD`, `E-KEY`, `E-RES`)
 * from seated judgments so stageEnforcers can run the real 4-message cached Judge Enforcer check
 * (`NEW-TS1-8`).
 */
export function extractJudgeEnforcerItems(
  outcomes: JudgeSeatOutcome[],
): JudgeEnforcerExtractedItem[] {
  const out: JudgeEnforcerExtractedItem[] = [];
  let seq = 0;
  for (const j of outcomes) {
    if (j.removed) continue;
    const raw = krulText(j.raw_text || '').T;
    for (const rawLine of raw.split('\n')) {
      const ln = rawLine.trim();
      if (!ln) continue;
      if (/^ANSWER CHECK\s*:/i.test(ln)) {
        out.push({ id: `S${++seq}.1`, seat: j.seat, rule: 'E-ANS', line: ln });
      } else if (/^D\d+\s+vs\.?\s+C\d+\b/i.test(ln)) {
        out.push({ id: `B${++seq}.1`, seat: j.seat, rule: 'E-COL', line: ln });
      } else if (/^(?:CHALLENGER\s+)?CONCEDED\s+LINKS\s*:/i.test(ln)) {
        out.push({ id: `P${++seq}.1`, seat: j.seat, rule: 'E-PREM', line: ln });
      } else if (/^WHICH\s+HOLDS\s*:/i.test(ln)) {
        out.push({ id: `H${++seq}.1`, seat: j.seat, rule: 'E-HOLD', line: ln });
      } else if (/^KEYSTONE\s*:/i.test(ln)) {
        out.push({ id: `Z${++seq}.1`, seat: j.seat, rule: 'E-KEY', line: ln });
      } else if (/^RESULT\s*:/i.test(ln)) {
        out.push({ id: `R${++seq}.1`, seat: j.seat, rule: 'E-RES', line: ln });
      }
    }
  }
  return out;
}

export interface EnforcerAuditResult {
  logs: EnforcerLogEntry[];
  disagreements: Array<{
    seat: string;
    id: string;
    rule: string;
    flagged_line: string;
    reason: string;
  }>;
  missing_ids: string[];
}

/**
 * Deterministic Enforcer & Judge Enforcer audit parser:
 * - Honors Trim D-d1 (filterEnforcerFollowupRows keeps K-S3 only)
 * - Parses ENFORCER: lines via parseEs2Replies
 * - Collects DISAGREE items (preserving exact seat, rule, and flagged_line) to feed Send-Back.
 */
export function runEnforcerAudit(
  outcomes: JudgeSeatOutcome[],
  expectedItems: Array<string | JudgeEnforcerExtractedItem>,
  enforcerReplyText: string | null,
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
): EnforcerAuditResult {
  const logs: EnforcerLogEntry[] = [];
  const disagreements: EnforcerAuditResult['disagreements'] = [];
  const nowIso = new Date().toISOString();

  // Trim D-d1: K-S3 followup rows only
  const followup = filterEnforcerFollowupRows(outcomes.flatMap(j => j.drv_items));
  for (const row of followup) {
    logs.push({
      run_token: runToken,
      seat: 'panel',
      seat_role: seatRole,
      kind: 'enforcer_check',
      rule: String(row.rule || 'K-S3'),
      item: 'ENFORCER_FOLLOWUP',
      cure_status: 'CHECKED',
      cure_reason: 'Rev 45 v2 Trim D-d1 K-S3 followup',
      at: nowIso,
    });
  }

  const missingIds: string[] = [];
  const normalizedItems: JudgeEnforcerExtractedItem[] = expectedItems.map(x =>
    typeof x === 'string'
      ? { id: x, seat: outcomes[0]?.seat || 'panel', rule: 'E-ANS', line: '' }
      : x,
  );

  if (enforcerReplyText && normalizedItems.length > 0) {
    const metas: EnforcerItemMeta[] = normalizedItems.map(it => ({
      id: it.id,
      seat: it.seat,
      rule: it.rule,
    }));
    const parsed = parseEs2Replies(
      [{ ids: metas }],
      [{ choices: [{ message: { content: enforcerReplyText } }] }],
    );
    for (const it of normalizedItems) {
      const hit = parsed.v2[it.id];
      if (!hit) {
        missingIds.push(it.id);
        continue;
      }
      logs.push({
        run_token: runToken,
        seat: it.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: it.rule,
        item: it.id,
        flagged_line: it.line || null,
        response_line: `${it.id} -- ${hit.v} -- ${hit.why}`,
        cure_status: hit.v,
        cure_reason: hit.why,
        at: nowIso,
      });
      if (hit.v === 'DISAGREE') {
        disagreements.push({
          seat: it.seat,
          id: it.id,
          rule: it.rule,
          flagged_line: it.line,
          reason: hit.why,
        });
      }
    }
  }

  return { logs, disagreements, missing_ids: missingIds };
}

export interface SendBackBuildResult {
  items: SendBackItemSpec[];
  assume_injected: boolean;
  assume_silence_exempt: boolean;
}

/**
 * Builds the prioritized <=60 Send-Back item list for a judge seat:
 * - Honors Trim D-d2 (E-ASSUME excluded unless assume_enforce === true)
 * - Filters same-verdict E-ANS items (REV49-3)
 * - Caps at 60 items using sendBackRulePriority (BUG-45270-1)
 */
export function runSendBackBuild(
  rawItems: SendBackItemSpec[],
  flags: Pick<Rev45Flags, 'assume_enforce'>,
  sameVerdictEAnsFilter = true,
): SendBackBuildResult {
  const assumeInjected = shouldInjectAssumeSendBack(flags.assume_enforce);
  const assumeSilenceExempt = isSendBackSilenceExempt({ rule: 'E-ASSUME' }, flags.assume_enforce);
  let filtered = rawItems.filter(it => {
    if (it.rule === 'E-ASSUME' && !assumeInjected) return false;
    return true;
  });
  if (sameVerdictEAnsFilter) {
    filtered = filtered.filter(it => {
      if (it.rule !== 'E-ANS') return true;
      const rec = it as unknown as Record<string, unknown>;
      if (rec.judge_grade != null && rec.enforcer_right != null) {
        return !filterSameVerdictEAns(rec.judge_grade, rec.enforcer_right).suppress;
      }
      return true;
    });
  }
  const prioritized = prioritizeSendBackItems(filtered, 60, flags.assume_enforce) as SendBackItemSpec[];
  return {
    items: prioritized,
    assume_injected: assumeInjected,
    assume_silence_exempt: assumeSilenceExempt,
  };
}

export interface PostSendBackSyncResult {
  text: string;
  updated_cards: number;
  retracted_forced: number;
  clause_synced: boolean;
  opening_synced: boolean;
  keystone_card_synced: boolean;
}

/**
 * NEW-TS2-6 (`pkgRCD` post-send-back / post-gate housekeeping):
 * 1. Updates stale `RULING -- Challenger/Defender premise N -- UNEXHIBITED`,
 *    `RULING -- Premise N against the defender/challenger -- UNEXHIBITED`, and bare
 *    `RULING -- Premise N -- UNEXHIBITED` cards whenever the final `CONCEDED LINKS` /
 *    `CHALLENGER CONCEDED LINKS` line spares that premise (Run TS2 Terra 1360 L125/135,
 *    Qwen 4 Max L110/116/122).
 * 2. Updates stale `RULING -- D<i> vs C<j> -- DEFENDER/CHALLENGER LINK BROKEN` cards and
 *    retracts stale `FORCED: D<i> vs C<j>` lines when `COLLISION POINTS` cleared the pair
 *    to `UNDERDETERMINED` or `STANDS` (Qwen 4 Max L28/30/33, L128/134/140).
 * 3. Syncs stale `RULING -- KEYSTONE D<n>` cards against `KEYSTONE: D<n> -- STANDS|BROKEN`
 *    (Qwen 4 Max L146/150).
 * 4. Syncs stale `CLAUSE: ... n=<n> w=<w> k=<k>` and opening `BROKEN/PARTIAL/HELD` Line 1
 *    prose against actual post-send-back `k`, `w`, `n`, keystone, and defense standing
 *    (Qwen 4 Max L1 & L17).
 */
export function syncPostSendBackJudgmentLines(
  rawText: string,
  opts?: {
    movedPairs?: Array<{ pair: string; old_grade: string; new_grade: string; sid: string }>;
    origVerdict?: string | null;
  },
): PostSendBackSyncResult {
  let text = String(rawText || '');
  let textLines = text.split('\n');
  let updatedCards = 0;
  let retractedForced = 0;
  let clauseSynced = false;
  let openingSynced = false;
  let keystoneCardSynced = false;

  const movedPairs = opts?.movedPairs || [];
  if (movedPairs.length > 0) {
    const synced = syncAppliedPairMentions(textLines, movedPairs);
    if (synced.updated_count > 0) {
      textLines = synced.lines;
      updatedCards += synced.updated_count;
    }
  }

  const finalPairGrades = extractPairGradesFromText(textLines.join('\n'));
  const dConcLine = textLines.find(l => /^\s*[*_`]*CONCEDED\s+LINKS\s*:\s*\d+/i.test(l));
  const cConcLine = textLines.find(l => /^\s*[*_`]*CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i.test(l));
  const defCounted = dConcLine ? new Set(extractCountedPremiseNumsFromLine(dConcLine)) : null;
  const chalCounted = cConcLine ? new Set(extractCountedPremiseNumsFromLine(cConcLine)) : null;

  const syncCardAppliedLine = (cardIdx: number, newGrade: string): void => {
    for (let j = cardIdx + 1; j < textLines.length && j <= cardIdx + 8; j++) {
      const al = textLines[j];
      const alClean = al.replace(/[*_`]+/g, '').trim();
      if (!alClean || /^(?:[-\u2022]|\d+[.)])?\s*RULING\b/i.test(alClean) || /^\[AUDIT\b/.test(al)) break;
      if (/^APPLIED\s*:/i.test(alClean)) {
        const nw = al.replace(
          /;\s*so\s+[^.;\n]*\b(?:UNEXHIBITED|CONCEDED|BROKEN|DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN)\b[^.;\n]*\.?/i,
          `; so ${newGrade} (pkgRCD).`,
        );
        if (nw !== al) textLines[j] = nw;
        break;
      }
    }
  };

  for (let idx = 0; idx < textLines.length; idx++) {
    const raw = textLines[idx];
    const clean = raw.replace(/[*_`]+/g, '').trim();

    // 1. Retract stale FORCED: D<i> vs C<j> when pair is no longer LINK BROKEN
    const fm = clean.match(/^FORCED(?:\s*\([^)]*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (fm) {
      const pairKey = `${fm[1].toUpperCase()} VS ${fm[2].toUpperCase()}`;
      const actual = finalPairGrades[pairKey];
      if (actual && actual !== 'DEFENDER LINK BROKEN' && actual !== 'CHALLENGER LINK BROKEN') {
        textLines[idx] = `RETRACTED: FORCED ${fm[1].toUpperCase()} vs ${fm[2].toUpperCase()} (superseded after send-back: pair is now ${actual}; pkgRCD)`;
        retractedForced++;
      }
      continue;
    }

    const rHeader = clean.match(
      /^(?:[-\u2022]|\d+[.)])?\s*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*(.+)$/i,
    );
    if (!rHeader) continue;
    const subj = rHeader[1].trim();
    const rGrade = rHeader[2].trim().replace(/\s+/g, ' ').toUpperCase();

    // 2. Stale collision RULING card contradicting COLLISION POINTS
    const colM = subj.match(/^(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (colM && /\bBROKEN\b/.test(rGrade)) {
      const pairKey = `${colM[1].toUpperCase()} VS ${colM[2].toUpperCase()}`;
      const actual = finalPairGrades[pairKey];
      const rulingBroken = rGrade.includes('CHALLENGER LINK BROKEN')
        ? 'CHALLENGER LINK BROKEN'
        : 'DEFENDER LINK BROKEN';
      if (actual && actual !== rulingBroken) {
        textLines[idx] = raw.replace(
          /((?:--|\u2014|\u2013)\s*)(?:(?:DEFENDER|CHALLENGER)\s+LINK\s+)?BROKEN\b/i,
          `$1${actual} (pkgRCD)`,
        );
        syncCardAppliedLine(idx, actual);
        updatedCards++;
      }
      continue;
    }

    // 3. Stale premise RULING card (explicit side or bare) contradicting final CONCEDED LINKS
    if (/\b(?:UNEXHIBITED|CONCEDED)\b/.test(rGrade) && !/\b(?:SPARED|VOID)\b/.test(rGrade)) {
      const mExplicitA = subj.match(/^(defender|challenger)\s+Premise\s+(\d+)\b/i);
      const mExplicitB = subj.match(/^Premise\s+(\d+)\s*\(\s*(defender|challenger)\s*\)/i);
      const mExplicitC = subj.match(/^Premise\s+(\d+)\s+against\s+the\s+(defender|challenger)\b/i);
      const mBare = !mExplicitA && !mExplicitB && !mExplicitC ? subj.match(/^Premise\s+(\d+)\b/i) : null;

      let side: 'DEFENDER' | 'CHALLENGER' | null = null;
      let pNum: number | null = null;
      if (mExplicitA) {
        side = /^d/i.test(mExplicitA[1]) ? 'DEFENDER' : 'CHALLENGER';
        pNum = Number(mExplicitA[2]);
      } else if (mExplicitB) {
        side = /^d/i.test(mExplicitB[2]) ? 'DEFENDER' : 'CHALLENGER';
        pNum = Number(mExplicitB[1]);
      } else if (mExplicitC) {
        side = /^d/i.test(mExplicitC[2]) ? 'DEFENDER' : 'CHALLENGER';
        pNum = Number(mExplicitC[1]);
      } else if (mBare) {
        pNum = Number(mBare[1]);
        const cands: Array<'DEFENDER' | 'CHALLENGER'> = [];
        if (defCounted && !defCounted.has(pNum)) cands.push('DEFENDER');
        if (chalCounted && !chalCounted.has(pNum)) cands.push('CHALLENGER');
        if (cands.length > 0) {
          side = disambiguateBarePremiseCardSide(textLines, idx, pNum, cands);
        }
      }

      if (side && pNum !== null) {
        const countedSet = side === 'DEFENDER' ? defCounted : chalCounted;
        if (countedSet && !countedSet.has(pNum)) {
          textLines[idx] = raw.replace(/\b(?:UNEXHIBITED|CONCEDED(?:\s*\([^)]*\))?)\b/i, 'SPARED (pkgRCD)');
          syncCardAppliedLine(idx, 'SPARED');
          updatedCards++;
        }
      }
    }
  }

  text = textLines.join('\n');

  // 4. Sync stale RULING -- KEYSTONE D<n> card against KEYSTONE line
  const keystoneLine = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const km = keystoneLine
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/i);
  if (km && (km[2].toUpperCase() === 'STANDS' || km[2].toUpperCase() === 'BROKEN')) {
    const syncedKey = syncKeystoneRulingCard(text, km[1].toUpperCase(), km[2].toUpperCase() as 'STANDS' | 'BROKEN');
    if (syncedKey !== text) {
      text = syncedKey;
      textLines = text.split('\n');
      keystoneCardSynced = true;
      updatedCards++;
    }
  }

  // 5. Recompute CLAUSE and Line 1 opening verdict summary when actual k/w/standing disagree
  let actualDefBroken = 0;
  let actualWithdrawn = 0;
  for (const grade of Object.values(finalPairGrades)) {
    if (grade === 'DEFENDER LINK BROKEN') actualDefBroken++;
  }
  for (const raw of textLines) {
    if (/^\s*[*_`]*D\d+\s*:\s*WITHDRAWN\b/i.test(raw)) actualWithdrawn++;
  }
  const defStandLine = textLines.find(l => /^\s*[*_`]*DEFENSE\s+STANDING\s*:/i.test(l));
  const defStand =
    defStandLine?.replace(/[*_`]+/g, '').match(/DEFENSE\s+STANDING\s*:\s*(SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)\b/i)?.[1]?.toUpperCase() ||
    null;
  const keyState = km ? km[2].toUpperCase() : null;

  const clauseIdx = textLines.findIndex(l => /^\s*[*_`]*CLAUSE\s*:/i.test(l));
  let derivedVerdict: 'BROKEN' | 'PARTIAL' | 'HELD' | null = null;
  if (clauseIdx >= 0) {
    const clClean = textLines[clauseIdx].replace(/[*_`]+/g, '').trim();
    const clM = clClean.match(/^CLAUSE\s*:\s*(BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|HELD-1)\b/i);
    const nm = clClean.match(/\bn\s*=\s*(\d+)/i);
    const wm = clClean.match(/\bw\s*=\s*(\d+)/i);
    const km2 = clClean.match(/\bk\s*=\s*(\d+)/i);
    if (clM && nm && km2) {
      const nVal = Number(nm[1]);
      const wVal = actualWithdrawn;
      const kVal = actualDefBroken;
      const oldTag = clM[1].toUpperCase();
      const oldW = wm ? Number(wm[1]) : 0;
      const oldK = Number(km2[1]);
      let wantTag: 'BROKEN-1' | 'BROKEN-2' | 'PARTIAL-1' | 'PARTIAL-2' | 'HELD-1';
      if (kVal >= 1) wantTag = 'BROKEN-1';
      else if ((nVal > 0 && 2 * wVal > nVal) || keyState === 'WITHDRAWN') wantTag = 'BROKEN-2';
      else if (wVal >= 1) wantTag = 'PARTIAL-1';
      else if (defStand === 'COLLAPSED') wantTag = 'PARTIAL-2';
      else wantTag = 'HELD-1';
      derivedVerdict = wantTag.startsWith('BROKEN')
        ? 'BROKEN'
        : wantTag.startsWith('PARTIAL')
          ? 'PARTIAL'
          : 'HELD';
      if (oldTag !== wantTag || oldK !== kVal || oldW !== wVal) {
        textLines[clauseIdx] = `CLAUSE: ${wantTag} -- n=${nVal} w=${wVal} k=${kVal}`;
        text = textLines.join('\n');
        clauseSynced = true;
      }
    }
  }

  if (derivedVerdict) {
    const openRes = syncOpeningVerdictProse(text, opts?.origVerdict || null, derivedVerdict);
    if (openRes.changed) {
      text = openRes.text;
      openingSynced = true;
    }
  }

  return {
    text,
    updated_cards: updatedCards,
    retracted_forced: retractedForced,
    clause_synced: clauseSynced,
    opening_synced: openingSynced,
    keystone_card_synced: keystoneCardSynced,
  };
}

export interface SendBackApplyAndGateResult {
  outcome: JudgeSeatOutcome;
  not_applied_count: number;
  gate_items: GateItemSpec[];
  gate_cured_count: number;
  gate_uncured_count: number;
  alt_needed: boolean;
  logs: EnforcerLogEntry[];
}

export interface RereadAndGateOptions {
  rounds?: DebateRoundsMap | null;
  extraGateItems?: Array<Omit<GateItemSpec, 'gid'>>;
}

/**
 * Applies a judge's Send-Back reply, runs post-send-back `b7Diff(T0, T1, rounds)` and
 * `E-SCK` standing-vs-count reconciliation (`NEW-TS1-4`), merges any `E-REREAD` `DISAGREE`/
 * `pkgDLU` Gate items (`NEW-TS1-5`), deduplicates `NOT APPLIED` Gate items (`REV50-1d`),
 * evaluates Gate reply with hardened `REV50-1c bnsRefuse` + `REV50-1e GATE KEEP pkgBNS` closure,
 * reconciles stale `K-C` uncured (`REV49-1`), and ALWAYS re-parses final `raw_text` via
 * `runParseJudgment()` so scalar `framework_verdict`, `defense_standing`, `challenge_standing`,
 * `conceded_links`, `challenger_conceded_links`, `engine_result_word`, and `conceded_split`
 * never stay stale.
 */
export function runRereadAndGate(
  outcome: JudgeSeatOutcome,
  sbItems: SendBackItemSpec[],
  sbReplyText: string | null,
  gateReplyText: string | null,
  bnsFacts: BnsFactSpec[],
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
  opts?: RereadAndGateOptions,
): SendBackApplyAndGateResult {
  const logs: EnforcerLogEntry[] = [];
  const nowIso = new Date().toISOString();
  const rounds = opts?.rounds || {};
  const T0 = krulText(outcome.raw_text).T;
  let text = outcome.raw_text;
  const notAppliedCandidates: NotAppliedCandidate[] = [];
  let appliedAnySb = false;

  if (sbItems.length > 0 && sbReplyText) {
    const parsedSb = parseSendBackReply(sbReplyText, sbItems);
    const changes: SendBackItemSpec[] = [];
    for (const it of sbItems) {
      const ans = parsedSb[it.sid];
      if (ans && ans.ans === 'CHANGE' && ans.to) {
        const bnsWhy = bnsRefuse(ans.to, bnsFacts);
        if (bnsWhy) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: bnsWhy,
            lines: it.line ? [it.line] : [],
            to: ans.to,
            bns: true,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: 'E-APPLY',
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'NOT APPLIED',
            cure_reason: bnsWhy,
            at: nowIso,
          });
          continue;
        }
        changes.push({ ...it, ans: 'CHANGE', to: ans.to });
      }
    }
    const applied = sbApply(text, changes);
    text = applied.T1;
    appliedAnySb = applied.applied.length > 0;
    for (const iss of applied.issues) {
      if (iss.kind === 'NOT APPLIED') {
        const bnsReason = iss.to ? bnsRefuse(iss.to, bnsFacts) : null;
        notAppliedCandidates.push({
          kind: iss.kind,
          sid: iss.sid,
          why: bnsReason || iss.why,
          lines: iss.lines,
          to: iss.to,
          bns: Boolean(bnsReason),
        });
      }
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'E-APPLY',
        item: iss.sid,
        flagged_line: iss.lines?.[0] || null,
        cure_status: iss.kind,
        cure_reason: iss.why,
        at: nowIso,
      });
    }

    // Apply REV50-5d APPLIED pair sync + NEW-TS2-6 post-send-back pkgRCD / header sync
    const pairGradeRe =
      /^(D\d+\s+vs\.?\s+C\d+)\b(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013)\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|STANDS|UNDERDETERMINED)\b/i;
    const movedPairs: Array<{ pair: string; old_grade: string; new_grade: string; sid: string }> = [];
    for (const ch of changes) {
      if (!applied.applied.includes(ch.sid)) continue;
      const oldM = String(ch.line || '').trim().match(pairGradeRe);
      const newM = String(ch.to || '').trim().match(pairGradeRe);
      if (oldM && newM && oldM[2].toUpperCase() !== newM[2].toUpperCase()) {
        movedPairs.push({
          pair: oldM[1].toUpperCase().replace(/\s+/g, ' '),
          old_grade: oldM[2].replace(/\s+/g, ' '),
          new_grade: newM[2].replace(/\s+/g, ' ').toUpperCase(),
          sid: ch.sid,
        });
      }
    }
    if (appliedAnySb) {
      const sbSynced = syncPostSendBackJudgmentLines(text, {
        movedPairs,
        origVerdict: outcome.framework_verdict,
      });
      text = sbSynced.text;
    }
  }

  // REV50-1d: deduplicate same-line NOT APPLIED gate items
  const deduped = dedupNotAppliedGateItems(notAppliedCandidates);
  const gateItems: GateItemSpec[] = deduped.map((d, idx) => ({
    gid: `G${idx + 1}`,
    kind: d.kind,
    src: d.src,
    key: d.key,
    lines: d.lines,
    live: true,
    bns: d.bns,
    why: d.why,
  }));

  // NEW-TS1-4a: post-send-back E-B7 self-contradiction diff (`b7Diff(T0, text, rounds)`)
  if (appliedAnySb) {
    const postB7 = b7Diff(T0, text, rounds);
    for (const b7Item of postB7) {
      if (!gateItems.some(g => g.key === b7Item.key)) {
        gateItems.push({
          gid: `G${gateItems.length + 1}`,
          kind: b7Item.kind,
          src: b7Item.src,
          key: b7Item.key,
          lines: b7Item.lines,
          live: b7Item.live,
          b7: b7Item.b7,
          why: b7Item.why,
        });
      }
    }
  }

  // NEW-TS1-4b: post-send-back E-SCK standing-vs-count mismatch check (ASK 517)
  if (appliedAnySb || (sbItems.length > 0 && sbReplyText)) {
    const sckMismatches = checkStandingCountSync(text);
    for (const mm of sckMismatches) {
      const sckKey = `E-SCK|${mm.side}`;
      if (!gateItems.some(g => g.key === sckKey)) {
        gateItems.push({
          gid: `G${gateItems.length + 1}`,
          kind: 'STANDING VS COUNT',
          src: 'E-SCK',
          key: sckKey,
          lines: [mm.standing_line, mm.conceded_line],
          live: true,
          why: `${mm.why}. CHANGE TO your ${mm.side === 'DEFENDER' ? 'DEFENSE' : 'CHALLENGE'} STANDING line so standing (${mm.expected_standing}) and c=${mm.conceded_count} agree with ${mm.side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'}: ${mm.conceded_count}.`,
        });
      }
    }
  }

  // NEW-TS1-5: merge actionable E-REREAD DISAGREE / pkgDLU items into Gate
  for (const extra of opts?.extraGateItems || []) {
    if (!gateItems.some(g => g.key === extra.key)) {
      gateItems.push({
        ...extra,
        gid: `G${gateItems.length + 1}`,
      });
    }
  }

  let gateCured = 0;
  let gateUncured = 0;
  let resultCuredByGate = false;
  if (gateItems.length > 0 && gateReplyText) {
    const evalRes = gateEvaluateReply(text, gateItems, gateReplyText, rounds, bnsFacts);
    text = evalRes.T1;
    if (evalRes.res.some(r => r.cured)) {
      text = syncPostSendBackJudgmentLines(text, { origVerdict: outcome.framework_verdict }).text;
    }
    for (const r of evalRes.res) {
      const srcItem = gateItems.find(g => g.gid === r.gid);
      if (r.cured) {
        gateCured++;
        if (srcItem && (srcItem.kind === 'RESULT DIFFERS' || /E-RES|RESULT/i.test(srcItem.key))) {
          resultCuredByGate = true;
        }
      } else if (srcItem?.live !== false) {
        gateUncured++;
      }
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'E-GATE',
        item: r.gid,
        flagged_line: srcItem?.lines?.[0] || null,
        cure_status: r.cured ? 'CURED' : 'UNCURED',
        cure_reason: r.why,
        at: nowIso,
      });
    }
  } else if (gateItems.length > 0 && !gateReplyText) {
    gateUncured = gateItems.filter(g => g.live).length;
  }

  // REV49-1: reconcile stale K-C uncured if send-back/gate resolved the broken link
  const finalPairGrades = extractPairGradesFromText(text);
  const uncuredKcList = (outcome.drv_items || [])
    .filter(it => it && it.status !== 'CURED')
    .map(it => ({
      rule: String(it.rule || ''),
      pair: String(it.pair || it.link || ''),
    }));
  const kcRec = reconcileStaleKcUncured(uncuredKcList, finalPairGrades, resultCuredByGate);

  // NEW-TS1-4c: ALWAYS re-parse final judgment text into structured scalars & conceded_split
  const reparsedOutcome = syncOutcomeScalarsFromText(outcome, text, rounds);
  const finalUncured = Math.max(0, outcome.drv_uncured + kcRec.drv_uncured_delta + gateUncured);
  const removed = finalUncured > 0;

  return {
    outcome: {
      ...reparsedOutcome,
      drv_uncured: finalUncured,
      removed,
      removed_reason: removed
        ? outcome.removed_reason || (gateUncured > 0 ? 'gate uncured' : 'drv_uncured > 0')
        : null,
      gate_items: gateItems.map(g => ({ ...g })),
    },
    not_applied_count: notAppliedCandidates.length,
    gate_items: gateItems,
    gate_cured_count: gateCured,
    gate_uncured_count: gateUncured,
    alt_needed: removed,
    logs,
  };
}

export interface AlternateMergeResult {
  seated: JudgeSeatOutcome[];
  removed: JudgeSeatOutcome[];
  panel_effective: string[];
  alternates_payload: Array<{
    removed_seat: string;
    alternate_seat: string;
    alternate_api_model: string;
  }>;
  drv_removed_payload: Array<{
    seat: string;
    replaced_by: string | null;
    verdict_raw: string;
  }>;
  deduped_enforcer_log: EnforcerLogEntry[];
}

/**
 * Exact Rev 50 Alternate Merge + enforcer_log >=2000-char prompt/reply deduplication
 * (matches scratch/ts_phase6_panel_spec.md §3.3 & §3.5).
 */
export function runAlternateMerge(
  panelJudgments: JudgeSeatOutcome[],
  alt1Judgments: JudgeSeatOutcome[],
  alt2Judgments: JudgeSeatOutcome[],
  allLogs: EnforcerLogEntry[],
): AlternateMergeResult {
  const all = [...panelJudgments, ...alt1Judgments, ...alt2Judgments];
  const seated = all.filter(j => !j.removed).slice(0, 3);
  const removed = all.filter(j => j.removed);
  const altsSeated = [...alt1Judgments, ...alt2Judgments].filter(j => !j.removed);

  const alternatesPayload: AlternateMergeResult['alternates_payload'] = [];
  const drvRemovedPayload: AlternateMergeResult['drv_removed_payload'] = [];

  removed.forEach((rem, idx) => {
    const rep = altsSeated[idx] || null;
    if (rep) {
      alternatesPayload.push({
        removed_seat: rem.seat,
        alternate_seat: rep.seat,
        alternate_api_model: rep.api_model,
      });
    }
    drvRemovedPayload.push({
      seat: rem.seat,
      replaced_by: rep ? rep.seat : null,
      verdict_raw: rem.raw_text,
    });
  });

  // Deduplicate identical prompt_sent / full_reply strings >= 2000 chars per spec §3.5
  const seenPrompt = new Map<string, string>();
  const seenReply = new Map<string, string>();
  const dedupedLogs = allLogs.map((row, i) => {
    const out: EnforcerLogEntry = { ...row };
    const refTag = `row ${i + 1} of the run log: seat ${row.seat}, kind ${row.kind || 'enforcer_check'}, rule ${row.rule}, item ${row.item}`;
    if (typeof out.prompt_sent === 'string' && out.prompt_sent.length >= 2000) {
      const prev = seenPrompt.get(out.prompt_sent);
      if (prev) out.prompt_sent = `[SAME prompt_sent AS ${prev}]`;
      else seenPrompt.set(out.prompt_sent, refTag);
    }
    if (typeof out.full_reply === 'string' && out.full_reply.length >= 2000) {
      const prev = seenReply.get(out.full_reply);
      if (prev) out.full_reply = `[SAME full_reply AS ${prev}]`;
      else seenReply.set(out.full_reply, refTag);
    }
    return out;
  });

  // Compute conceded_split (__CSP) on every seated judgment
  const seatedWithSplit = seated.map(j => ({
    ...j,
    conceded_split: j.conceded_split ?? {
      defender_conceded: j.conceded_links,
      challenger_conceded: j.challenger_conceded_links,
    },
  }));

  return {
    seated: seatedWithSplit,
    removed,
    panel_effective: seatedWithSplit.map(j => j.seat),
    alternates_payload: alternatesPayload,
    drv_removed_payload: drvRemovedPayload,
    deduped_enforcer_log: dedupedLogs,
  };
}
