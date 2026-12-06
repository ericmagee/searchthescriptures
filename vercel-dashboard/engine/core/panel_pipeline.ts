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
  b7Scan,
  buildSyntheticRetractionLine,
  enfUncured,
  evaluateTrialSkippedCureItem,
  filterCurePromptItems,
  filterEnforcerFollowupRows,
  isCureItemBlockingCorrectedCount,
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
import { auditL2VerseBinding, extractUnquotedLayerFooting } from './round_audit.ts';
import {
  disambiguateBarePremiseCardSide,
  filterSameVerdictEAns,
  isSendBackSilenceExempt,
  parseSendBackReply,
  prioritizeSendBackItems,
  sbApply,
  shouldInjectAssumeSendBack,
  syncAppliedPairMentions,
  syncOpeningVerdictProse,
  type SendBackItemSpec,
} from './sendback.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import type { EnforcerLogEntry, JudgeSeatOutcome, Rev45Flags } from '../orchestrator/types.ts';

export interface PanelPayloadAuditResult {
  outcome: JudgeSeatOutcome;
  audit_marks: string[];
  b7_hits: number;
  l2_unbound: number;
  initial_uncured: number;
}

/**
 * Runs deterministic Panel Payloads checks on a single judge outcome:
 * parses legacy/structured fields, runs B7 self-contradiction scan (REV50-2),
 * checks L2 verse binding, preserves any existing drv_items, and computes initial drv_uncured.
 */
export function runPanelPayloadsForSeat(
  outcome: JudgeSeatOutcome,
  rounds: DebateRoundsMap,
): PanelPayloadAuditResult {
  const parsed = runParseJudgment({
    seat: outcome.seat,
    raw_payload: outcome.raw_text,
    rounds,
  });
  const b7Hits = b7Scan(outcome.raw_text);
  const l2Audit = auditL2VerseBinding(outcome.raw_text);
  const existingItems: CureRuleItemLike[] = Array.isArray(outcome.drv_items)
    ? outcome.drv_items.map(x => ({ ...x }))
    : [];

  for (const hit of b7Hits) {
    const dup = existingItems.some(
      x => x.rule === 'E-B7' && String(x.link || '') === `${hit.side}:${hit.n}`,
    );
    if (!dup) {
      existingItems.push({
        rule: 'E-B7',
        live: true,
        status: 'UNCURED',
        link: `${hit.side}:${hit.n}`,
        line: hit.acLine,
        why: `Self-contradiction on ${hit.side} Premise ${hit.n} (${hit.verses}): ANSWER CHECK grades MEETS while premise is UNEXHIBITED`,
      });
    }
  }

  // Verify unquoted [L1]/[L3] footing on CR3/DR3 blocks (REV50-4a/4b)
  const cr3Foot = rounds.CR3 ? extractUnquotedLayerFooting(rounds.CR3) : [];
  const dr3Foot = rounds.DR3 ? extractUnquotedLayerFooting(rounds.DR3) : [];

  const auditMarks: string[] = [...(outcome.audit_marks || [])];
  if (b7Hits.length > 0) {
    auditMarks.push(`[AUDIT v50: E-B7 hits=${b7Hits.length}]`);
  }
  if (cr3Foot.length >= 2 || dr3Foot.length >= 2) {
    auditMarks.push(`[AUDIT v50: FOOTING CR3=${cr3Foot.join('+') || 'none'} DR3=${dr3Foot.join('+') || 'none'}]`);
  }

  const initialUncured = enfUncured(existingItems);
  const s = parsed.summary;
  const updated: JudgeSeatOutcome = {
    ...outcome,
    framework_verdict: outcome.framework_verdict || s.verdict_tag || 'HELD',
    defense_standing: outcome.defense_standing || s.defense_standing || 'SELF-SUPPORTED',
    challenge_standing: outcome.challenge_standing || s.challenge_standing || 'PROP-DEPENDENT',
    conceded_links: Number.isInteger(outcome.conceded_links)
      ? outcome.conceded_links
      : Number(s.conceded_links ?? 0),
    challenger_conceded_links: Number.isInteger(outcome.challenger_conceded_links)
      ? outcome.challenger_conceded_links
      : Number(s.challenger_conceded_links ?? 0),
    engine_result_word: outcome.engine_result_word ?? s.engine_result_word ?? null,
    drv_items: existingItems,
    drv_uncured: initialUncured,
    audit_marks: auditMarks,
    verdict_raw_before_cure: outcome.verdict_raw_before_cure ?? outcome.raw_text,
  };

  return {
    outcome: updated,
    audit_marks: auditMarks,
    b7_hits: b7Hits.length,
    l2_unbound: l2Audit.unbound_count,
    initial_uncured: initialUncured,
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
    (/\bCURED\b/i.test(reply) || /\bRETRACT/i.test(reply) || /\bCHANGE\s+TO\s*:/i.test(reply)) &&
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
      else if (/\bCURED\b|\bRETRACT|\bCHANGE\s+TO\s*:/i.test(matchedLine)) itemCured = true;
    }
    return {
      ...it,
      status: itemCured ? 'CURED' : 'UNCURED',
      silent: !reply.trim(),
    };
  });

  // Apply REV50-5b WHICH HOLDS sync + REV50-5c opening verdict prose sync on updated raw_text
  let updatedRaw = outcome.raw_text;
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

  const uncured = enfUncured(graded);
  const blocking = graded.some(it => isCureItemBlockingCorrectedCount(it));
  const fumNeeded = graded.some(it => !it.trial_skipped && enfUncured([it]) > 0 && !it.silent);

  return {
    outcome: {
      ...outcome,
      raw_text: updatedRaw,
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
 * Extracts checkable Judge Enforcer items (E-ANS, E-COL, E-PREM, E-RES, E-HOLD) from seated
 * judgments so stageEnforcers can run the real 4-message cached Judge Enforcer check.
 */
export function extractJudgeEnforcerItems(
  outcomes: JudgeSeatOutcome[],
): JudgeEnforcerExtractedItem[] {
  const out: JudgeEnforcerExtractedItem[] = [];
  let seq = 0;
  for (const j of outcomes) {
    if (j.removed) continue;
    let raw = String(j.raw_text || '');
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed.reasoning === 'string') raw = parsed.reasoning;
    } catch {
      // plain text judgment
    }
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

export interface SendBackApplyAndGateResult {
  outcome: JudgeSeatOutcome;
  not_applied_count: number;
  gate_items: GateItemSpec[];
  gate_cured_count: number;
  gate_uncured_count: number;
  alt_needed: boolean;
  logs: EnforcerLogEntry[];
}

/**
 * Applies a judge's Send-Back reply, deduplicates NOT APPLIED Gate items (REV50-1d),
 * evaluates Gate reply with hardened REV50-1c bnsRefuse + REV50-1e GATE KEEP pkgBNS closure,
 * reconciles stale K-C uncured (REV49-1), and computes final drv_uncured & alt_needed.
 */
export function runRereadAndGate(
  outcome: JudgeSeatOutcome,
  sbItems: SendBackItemSpec[],
  sbReplyText: string | null,
  gateReplyText: string | null,
  bnsFacts: BnsFactSpec[],
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
): SendBackApplyAndGateResult {
  const logs: EnforcerLogEntry[] = [];
  const nowIso = new Date().toISOString();
  let text = outcome.raw_text;
  const notAppliedCandidates: NotAppliedCandidate[] = [];

  if (sbItems.length > 0 && sbReplyText) {
    const parsedSb = parseSendBackReply(sbReplyText);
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

    // Apply REV50-5d APPLIED pair sync with real moved collision pairs & REV50-3a bare premise sparing
    const pairGradeRe =
      /^(D\d+\s+vs\.?\s+C\d+)\b(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013)\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|STANDS|UNDERDETERMINED)\b/i;
    const movedPairs: Array<{ pair: string; old_grade: string; new_grade: string; sid: string }> = [];
    const sparedSides = new Set<'DEFENDER' | 'CHALLENGER'>();
    const sparedPremises = new Map<number, Set<'DEFENDER' | 'CHALLENGER'>>();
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
      const oldCL = String(ch.line || '').match(/^(CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*(\d+)/i);
      const newCL = String(ch.to || '').match(/^(CHALLENGER\s+)?CONCEDED\s+LINKS\s*:\s*(\d+)/i);
      if (oldCL && newCL && Number(newCL[2]) < Number(oldCL[2])) {
        const side: 'DEFENDER' | 'CHALLENGER' = oldCL[1] ? 'CHALLENGER' : 'DEFENDER';
        sparedSides.add(side);
        for (const pm of String(ch.line || '').matchAll(/Premise\s+(\d+)/gi)) {
          const pNum = Number(pm[1]);
          if (!sparedPremises.has(pNum)) sparedPremises.set(pNum, new Set());
          sparedPremises.get(pNum)!.add(side);
        }
      }
    }
    let textLines = text.split('\n');
    if (movedPairs.length > 0) {
      const synced = syncAppliedPairMentions(textLines, movedPairs);
      if (synced.updated_count > 0) textLines = synced.lines;
    }
    if (sparedPremises.size > 0 && sparedSides.size > 0) {
      for (let idx = 0; idx < textLines.length; idx++) {
        const rm = textLines[idx].match(/^(\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\s*(?:--|\u2014|\u2013)\s*)(Premise\s+(\d+))(\s*(?:--|\u2014|\u2013)\s*)UNEXHIBITED\b/i);
        if (!rm) continue;
        const pNum = Number(rm[3]);
        const cands = [...(sparedPremises.get(pNum) || [])];
        if (!cands.length) continue;
        const resolved = disambiguateBarePremiseCardSide(textLines, idx, pNum, cands);
        if (resolved) {
          textLines[idx] = textLines[idx].replace(/\bUNEXHIBITED\b/i, 'SPARED (pkgRCD)');
        }
      }
    }
    text = textLines.join('\n');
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

  let gateCured = 0;
  let gateUncured = 0;
  if (gateItems.length > 0 && gateReplyText) {
    const evalRes = gateEvaluateReply(text, gateItems, gateReplyText, {}, bnsFacts);
    text = evalRes.T1;
    for (const r of evalRes.res) {
      if (r.cured) gateCured++;
      else gateUncured++;
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'gate_check',
        rule: 'E-GATE',
        item: r.gid,
        cure_status: r.cured ? 'CURED' : 'UNCURED',
        cure_reason: r.why,
        at: nowIso,
      });
    }
  } else if (gateItems.length > 0 && !gateReplyText) {
    gateUncured = gateItems.filter(g => g.live).length;
  }

  // REV49-1: reconcile stale K-C uncured if send-back/gate resolved the broken link
  const kcRec = reconcileStaleKcUncured(
    outcome.drv_items.map(it => ({
      rule: String(it.rule || ''),
      status: String(it.status || 'UNCURED'),
      link: it.link ? String(it.link) : undefined,
      live: it.live,
    })),
    text,
  );

  const finalUncured = Math.max(0, outcome.drv_uncured + kcRec.drv_uncured_delta + gateUncured);
  const removed = finalUncured > 0;

  return {
    outcome: {
      ...outcome,
      raw_text: text,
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
