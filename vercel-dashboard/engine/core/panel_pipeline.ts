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
  buildSyntheticRetractionLine,
  enfLive,
  enfUncured,
  evaluateCureReplySubstance,
  evaluateTrialSkippedCureItem,
  extractMultilineCureBlocks,
  filterCurePromptItems,
  filterEnforcerFollowupRows,
  isCureItemBlockingCorrectedCount,
  krulText,
  reconcileStaleKcUncured,
  rewriteVerdictSummary,
  syncWhichHoldsAfterCure,
  type CureRuleItemLike,
  type DebateRoundsMap,
  type KsuSentenceUnit,
} from './cure.ts';
import { extractChoiceText, parseEs2Replies, type EnforcerItemMeta } from './enforcer_parse.ts';
import { listTranscriptRoundKeys } from './factual_appeal.ts';
import {
  bnsRefuse,
  dedupNotAppliedGateItems,
  eLayGateCure2024,
  evaluateSck624Reply,
  gateEvaluateReply,
  gateForcedSegs2024,
  gateLineFor,
  gbEmit2024,
  scanSck624SelfCheck,
  type BnsFactSpec,
  type GateItemSpec,
  type NotAppliedCandidate,
  type Sck624Item,
} from './gate.ts';
import {
  applyCureReplyEdits,
  checkStandingCountSync,
  extractCountedPremiseNumsFromLine,
  runDeterministicCureAudit,
  runRechk2024,
  scanPkgLayFourLayerProof,
  type DeterministicCureAuditOptions,
} from './panel_cure_audit.ts';
import { isR398UnprovenPrefixLine, scanR398UnprovenPress, type R398PressItem } from './r398.ts';
import { __RL } from './rl.ts';
import {
  checkEcwQuoteGrounded,
  disambiguateBarePremiseCardSide,
  ecwGateCheck,
  ecwKeep3,
  evaluateHoldUnaUnd,
  evaluateSendBackTransportFailure,
  extractAtIssueLines,
  filterSameVerdictEAns,
  formatB7MultiVerseTarget,
  formatRechkAuditTag,
  isSendBackSilenceExempt,
  isUndBroken,
  parseRetractedForcedLine,
  parseSendBackReply,
  parseSendBackTransportFailureStamp,
  prioritizeSendBackItems,
  prioritizeSendBackWithCompanions,
  rechk2024Pairs,
  resolvePremiseCardLinkId,
  rev590Hits,
  sbApply,
  scanEChainFootedMark,
  scanPkgOorCloseConcessions,
  scanPkgUnaLines,
  sendBackRecordLabel,
  shouldInjectAssumeSendBack,
  shouldSkipCollisionForCloseCon,
  syncAppliedPairMentions,
  syncDefenderKeystoneCard,
  syncKeystoneRulingCard,
  syncOpeningVerdictProse,
  syncResultTrailerLine,
  vp1Oor2024,
  type SendBackItemSpec,
  type SendBackQueueItemLike,
  type SendBackSilenceCheckItem,
} from './sendback.ts';
import { md5Hex } from './text_utils.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import {
  extractAcxItems,
  verifyAcxKeepQuote,
  type AcxEnvelopeInput,
} from '../handlers/sendback_extract.ts';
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

  // Wave 2B/2C deterministic code-checked rows (pkgR398 only here; pkgOOR / E-OOR & E-CHAIN
  // run once in runEnforcerAudit to avoid duplicating E-OOR/E-CHAIN Send-Back items, P0-S3-4).
  const deterministicSb: Array<Record<string, unknown>> = [...(outcome.sb_items || [])];
  const activeRoundKeys = listTranscriptRoundKeys(rounds);
  if (activeRoundKeys.length > 0) {
    const unprovenList: R398PressItem[] = (auditOpts?.pressedWitnesses || [])
      .filter(pw => pw.status === 'UNPROVEN')
      .map(pw => ({
        side: pw.side,
        premise: pw.premise,
        verse_key: pw.ref,
        raw_ref: pw.ref,
      }));
    const r398Hits = scanR398UnprovenPress(outcome.raw_text, unprovenList);
    for (const h of r398Hits) {
      if (!auditMarks.includes(h.audit_tag)) auditMarks.push(h.audit_tag);
      const normH = String(h.line || '').replace(/[*_`]+/g, '').trim().toLowerCase();
      const dup = deterministicSb.some(
        x =>
          String(x.rule || '') === 'E-R398' &&
          String(x.line || '').replace(/[*_`]+/g, '').trim().toLowerCase() === normH,
      );
      if (!dup) {
        deterministicSb.push({
          sid: `S${deterministicSb.length + 1}`,
          rule: 'E-R398',
          r398: true,
          line: h.line,
          why: `UNPROVEN press (${h.verse_key}) graded ${h.grade} instead of UNPROVEN (ruling 398)`,
        });
      }
    }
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
    sb_items: deterministicSb.length > 0 ? deterministicSb : outcome.sb_items,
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
  opts?: { sentenceUnits?: KsuSentenceUnit[] | null },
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

  // Full LIB[701..1311] Cure Check substance evaluation (`evaluateCureReplySubstance`)
  const substance = evaluateCureReplySubstance(filtered.allItems, reply, {
    cureTrialResend: flags.cure_trial_resend,
    rounds: rounds || null,
    sentenceUnits: opts?.sentenceUnits || null,
  });

  const replyLines = reply.split('\n').map(l => l.replace(/[*_`]+/g, '').trim()).filter(Boolean);
  const graded = filtered.allItems.map((it, idx) => {
    const sub = substance.items[idx];
    if (!sub) return it;
    if (sub.trial_skipped) {
      return {
        ...it,
        status: 'UNCURED' as const,
        why: sub.why,
        response_line: null,
        trial_skipped: true,
        silent: false,
      };
    }
    if (it.status === 'CURED') return it;
    let status = sub.status;
    let why = sub.why;
    let respLine = sub.response_line || it.response_line || null;
    // Recognize explicit RETRACT <pair/link> lines (matching LIB[1548] synthetic retraction path;
    // P1-S3-4: reject negative phrasing like "I do not retract").
    const NEG_RET_EARLY_RE = /\b(?:do\s+not|does\s+not|did\s+not|will\s+not|cannot|can't|won't|never|not|no)\s+retract(?:ed|ion)?\b/i;
    if (status !== 'CURED' && /\bRETRACT\b/i.test(reply)) {
      const linkTok = String(it.link || it.pair || '').trim().toLowerCase();
      const retractLine = replyLines.find(
        ln =>
          /\bRETRACT(?:ED)?\b/i.test(ln) &&
          !NEG_RET_EARLY_RE.test(ln) &&
          !/\bUNCURED\b/i.test(ln) &&
          (!linkTok || ln.toLowerCase().includes(linkTok)),
      );
      if (retractLine) {
        status = 'CURED';
        why = `retracted (${String(it.rule || 'K-B')})`;
        respLine = retractLine;
      }
    }
    return {
      ...it,
      status,
      why,
      response_line: respLine,
      silent: !reply.trim(),
    };
  });

  // Apply structured CHANGE TO / RESTATED / CORRECTED rewrites from cure reply (`NEW-TS1-1`)
  const editRes = applyCureReplyEdits(outcome.raw_text, reply, filtered.liveItems);
  let updatedRaw = editRes.text;
  for (const n of editRes.notes) syncNotes.push(n);

  // Re-run K-RECHK (`LIB[613, 1562, 2451]`) on changed cure text: record newly introduced
  // violations as real cure items (E-RECHK / K-RECHK) instead of dead prose notes.
  const rechkAuditMarks: string[] = [];
  if (updatedRaw !== outcome.raw_text) {
    const rechkHits = runRechk2024(outcome.raw_text, updatedRaw, { rounds: rounds || {} });
    const pairFindings = rechk2024Pairs([[outcome.raw_text, updatedRaw, 'CURE']], rounds || {});
    const auditTag = formatRechkAuditTag(outcome.seat, pairFindings);
    if (auditTag) rechkAuditMarks.push(auditTag);
    for (const rh of rechkHits) {
      if (rh.status === 'NEW') {
        graded.push({
          rule: 'K-RECHK',
          link: rh.id,
          line: rh.line,
          why: `K-RECHK (${rh.rule}): ${rh.why}`,
          live: false,
          status: 'RECORD-ONLY',
          reason: `K-RECHK newly introduced on cure rewrite: ${rh.why}`,
        });
      }
    }
  }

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

  // Apply REV50-5a synthetic retraction line ONLY for explicitly retracted collision pair(s)
  // (P1-S3-4: parse positive RETRACTED: / RETRACT <D# vs C#> commands; reject negative phrasing
  // like "I do not retract" and NEVER blindly overwrite an unrelated first D# vs C# line).
  const retractedPairs = new Set<string>();
  const NEG_RETRACT_RE = /\b(?:do\s+not|does\s+not|did\s+not|will\s+not|cannot|can't|won't|never|not|no)\s+retract(?:ed|ion)?\b/i;
  for (const rawReplyLine of replyLines) {
    if (NEG_RETRACT_RE.test(rawReplyLine)) continue;
    const rlParsed = __RL.readLine(rawReplyLine);
    if (rlParsed.form === 'RETRACTED' && rlParsed.f?.pair) {
      const pNorm = String(rlParsed.f.pair).replace(/\s+vs\.?\s+/i, ' vs ').replace(/^d/i, 'D').replace(/c(\d+)$/i, 'C$1');
      retractedPairs.add(pNorm);
      continue;
    }
    const posRet = rawReplyLine.match(
      /^(?:(?:CURED|ITEM\s*\d+|K-[A-Z0-9-]+)(?:\s*\([^)]*\))?\s*(?:--|:|\|\|)\s*)*RETRACT(?:ED)?\b[^\n]*?\b(D\d+)\s+vs\.?\s+(C\d+)\b/i,
    );
    if (posRet) {
      retractedPairs.add(`${posRet[1].toUpperCase()} vs ${posRet[2].toUpperCase()}`);
    }
  }
  for (const blk of extractMultilineCureBlocks(reply)) {
    if (!blk.body || NEG_RETRACT_RE.test(blk.body)) continue;
    if (!/\bRETRACT(?:ED)?\b/i.test(blk.body)) continue;
    const hdrPair = blk.header.match(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (hdrPair) {
      retractedPairs.add(`${hdrPair[1].toUpperCase()} vs ${hdrPair[2].toUpperCase()}`);
    }
  }
  for (const targetPair of retractedPairs) {
    const pairPat = targetPair.replace(/\s+vs\s+/i, '\\s+vs\\.?\\s+');
    const pointRx = new RegExp(`^(${pairPat}[^\\n]*--\\s*POINT:\\s*P\\d+[^\\n]*)$`, 'im');
    const pointLine = updatedRaw.match(pointRx);
    if (pointLine) {
      const syn = buildSyntheticRetractionLine(pointLine[1], targetPair, 'UNDERDETERMINED', {
        reason: 'retracted during cure',
      });
      updatedRaw = updatedRaw.replace(pointLine[1], syn);
      syncNotes.push(`Retraction applied for ${targetPair} with POINT token (${syn.slice(0, 60)})`);
    }
  }

  // Re-parse scalars when cure modified judgment text and run LIB[1548] rewriteVerdictSummary
  let syncedOutcome =
    updatedRaw !== outcome.raw_text
      ? syncOutcomeScalarsFromText(outcome, updatedRaw, rounds || null)
      : { ...outcome, raw_text: updatedRaw };

  if (syncedOutcome.framework_verdict !== outcome.framework_verdict) {
    const sumRw = rewriteVerdictSummary(
      syncedOutcome.raw_text,
      outcome.framework_verdict,
      syncedOutcome.framework_verdict,
    );
    if (sumRw.changed) {
      syncedOutcome = { ...syncedOutcome, raw_text: sumRw.text };
      syncNotes.push(`Verdict summary rewritten ${outcome.framework_verdict} -> ${syncedOutcome.framework_verdict}`);
    }
  }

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
      audit_marks: [...(outcome.audit_marks || []), ...rechkAuditMarks, ...syncNotes.map(n => `[AUDIT v50: ${n}]`)],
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
  grade?: string;
  at_issue_lines?: string[];
}

/**
 * Extracts checkable Judge Enforcer items (`E-ANS`, `E-COL`, `E-PREM`, `E-HOLD`, `E-KEY`, `E-RES`)
 * from seated judgments so stageEnforcers can run the real cached Judge Enforcer check
 * (`NEW-TS1-8`), respecting `LIB[2976]` unproven-prefix skipping (`isR398UnprovenPrefixLine`),
 * `pkgECB`/`pkgECS` closing-contradiction stamp guards (`shouldSkipCollisionForCloseCon`),
 * and `BUG-45606-1` `AT ISSUE:` extraction (`extractAtIssueLines`).
 */
export function extractJudgeEnforcerItems(
  outcomes: JudgeSeatOutcome[],
): JudgeEnforcerExtractedItem[] {
  const out: JudgeEnforcerExtractedItem[] = [];
  let seq = 0;
  for (const j of outcomes) {
    if (j.removed) continue;
    const raw = krulText(j.raw_text || '').T;
    const atIssueLines = extractAtIssueLines(j.raw_text || '');
    for (const rawLine of raw.split('\n')) {
      const ln = rawLine.trim();
      if (!ln) continue;
      if (/^ANSWER CHECK\s*:/i.test(ln)) {
        if (isR398UnprovenPrefixLine(ln)) continue;
        const gm = ln.match(/--\s*(MEETS|MISSES|FAILS)\b/i);
        out.push({
          id: `S${++seq}.1`,
          seat: j.seat,
          rule: 'E-ANS',
          line: ln,
          grade: gm ? gm[1].toUpperCase() : undefined,
        });
      } else if (/^D\d+\s+vs\.?\s+C\d+\b/i.test(ln)) {
        if (shouldSkipCollisionForCloseCon(ln)) continue;
        out.push({
          id: `B${++seq}.1`,
          seat: j.seat,
          rule: 'E-COL',
          line: ln,
          at_issue_lines: atIssueLines,
        });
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
    right?: string;
    judge_grade?: string;
    ecw_held?: boolean;
    und?: { kind: 'E-HOLD-UND' | 'E-HOLD-UNA' };
    lay?: { kind: string; trial: boolean; link?: string };
  }>;
  missing_ids: string[];
}

/**
 * Deterministic Enforcer & Judge Enforcer audit parser:
 * - Honors Trim D-d1 (filterEnforcerFollowupRows keeps K-S3 only)
 * - Parses ENFORCER: lines via parseEs2Replies (with extractChoiceText envelope safety)
 * - Applies Rev 46 pkgECW quote grounding (`checkEcwQuoteGrounded`) on `E-COL` STANDS pushes
 * - Tags `E-HOLD-UND` / `E-HOLD-UNA` metadata for downstream Send-Back verification
 * - Collects DISAGREE items (preserving exact seat, rule, right, and flagged_line) to feed Send-Back.
 */
export function runEnforcerAudit(
  outcomes: JudgeSeatOutcome[],
  expectedItems: Array<string | JudgeEnforcerExtractedItem>,
  enforcerReplyText: string | Record<string, unknown> | null,
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
  roundsText?: string,
  opts?: {
    rounds?: DebateRoundsMap | null;
    kjvMap?: Map<string, string> | Record<string, string> | null;
    closeConfirmed?: Array<{ side?: string; link?: number | string; why?: string }> | null;
    /** P1-S3-3: skip deterministic seat scans (`pkgUNA`/`E-OOR`/`E-CHAIN`/`E-LAY`/`E-REVCLOSE`) on retry/K-S3 helper passes. */
    skipDeterministicScans?: boolean;
    /** P1-S3-3: skip emitting duplicate `ENFORCER_FOLLOWUP` K-S3 rows when already logged by the K-S3 pass. */
    skipKs3Followup?: boolean;
  },
): EnforcerAuditResult {
  const logs: EnforcerLogEntry[] = [];
  const disagreements: EnforcerAuditResult['disagreements'] = [];
  const nowIso = new Date().toISOString();

  // Trim D-d1: K-S3 followup rows only (runs on the K-S3 pass unless skipKs3Followup is set)
  if (!opts?.skipKs3Followup) {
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
  }

  const missingIds: string[] = [];
  const normalizedItems: JudgeEnforcerExtractedItem[] = expectedItems.map(x =>
    typeof x === 'string'
      ? { id: x, seat: outcomes[0]?.seat || 'panel', rule: 'E-ANS', line: '' }
      : x,
  );

  const replyStr =
    typeof enforcerReplyText === 'string'
      ? enforcerReplyText
      : enforcerReplyText
        ? extractChoiceText(enforcerReplyText)
        : '';

  if (replyStr && normalizedItems.length > 0) {
    const metas: EnforcerItemMeta[] = normalizedItems.map(it => ({
      id: it.id,
      seat: it.seat,
      rule: it.rule,
      grade: it.grade,
      flagged_line: it.line,
    }));
    const parsed = parseEs2Replies(
      [{ ids: metas }],
      [{ choices: [{ message: { content: replyStr } }] }],
    );
    for (const it of normalizedItems) {
      const hit = parsed.v2[it.id];
      if (!hit) {
        missingIds.push(it.id);
        continue;
      }
      let ecwHeld = false;
      let cureReason = hit.why;
      if (hit.v === 'DISAGREE' && roundsText) {
        const ecw = ecwGateCheck({
          rule: it.rule,
          enforcerRight: hit.right,
          enforcerWhy: hit.why,
          judgeLine: it.line,
          roundsText,
          atIssueLines: it.at_issue_lines || [],
        });
        if (ecw.hold) {
          ecwHeld = true;
          cureReason = `${ecw.reason}: ${hit.why}`;
        }
      }

      // Exact Rev 49 UND.isUndBroken (`E-HOLD-UND`, `ASK 515`) & `pkgUNA` (`E-HOLD-UNA`) tagging
      const undMeta: { kind: 'E-HOLD-UND' | 'E-HOLD-UNA' } | undefined =
        hit.v === 'DISAGREE' && (it.rule === 'E-HOLD' || it.rule === 'E-COL') && /\bUNDERDETERMINED\b/i.test(it.line)
          ? /\bUNANSWERED\b/i.test(hit.why)
            ? { kind: 'E-HOLD-UNA' }
            : isUndBroken(it.line, hit.right, hit.why)
              ? { kind: 'E-HOLD-UND' }
              : undefined
          : undefined;

      logs.push({
        run_token: runToken,
        seat: it.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: it.rule,
        item: it.id,
        flagged_line: it.line || null,
        response_line: `${it.id} -- ${hit.v}${hit.right ? ` -- RIGHT: ${hit.right}` : ''} -- ${hit.why}`,
        cure_status: ecwHeld ? 'HELD' : hit.v,
        cure_reason:
          hit.v === 'DISAGREE' && !ecwHeld && hit.right
            ? `ENFORCER DISAGREE (right: ${hit.right}): ${cureReason} (judge wrote ${it.grade || 'line'})`
            : cureReason,
        at: nowIso,
      });
      if (hit.v === 'DISAGREE' && !ecwHeld) {
        disagreements.push({
          seat: it.seat,
          id: it.id,
          rule: it.rule,
          flagged_line: it.line,
          reason: hit.why,
          right: hit.right,
          judge_grade: it.grade,
          ...(undMeta ? { und: undMeta } : {}),
        });
      }
    }
  }

  // Exact Rev 49 deterministic upstream checks on active seats (run ONCE per seat pass; skipped on retry/ks3 passes, P1-S3-3):
  // 1) pkgUNA (`E-HOLD-UNA` on UNDERDETERMINED lines lacking [L1] / open-point grounds)
  // 2) pkgOOR (`E-OOR`), E-CHAIN (`scanEChainFootedMark`), pkgLAY (`E-LAY`), and pkgACX `rev590Hits` (`E-REVCLOSE`)
  let detSeq = 0;
  const normDetLine = (s: unknown) => String(s || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const hasDisagreement = (seat: string, rule: string, line: string) => {
    const nl = normDetLine(line);
    return disagreements.some(d => d.seat === seat && d.rule === rule && normDetLine(d.flagged_line) === nl);
  };
  if (!opts?.skipDeterministicScans) for (const j of outcomes) {
    if (j.removed || !j.raw_text) continue;
    const unaHits = scanPkgUnaLines(j.raw_text);
    for (const u of unaHits) {
      const existing = disagreements.find(
        d => d.seat === j.seat && d.flagged_line.trim().toLowerCase() === u.flagged_line.trim().toLowerCase(),
      );
      if (existing) {
        if (!existing.und) existing.und = { kind: 'E-HOLD-UNA' };
        continue;
      }
      const id = `UNA${++detSeq}.1`;
      disagreements.push({
        seat: j.seat,
        id,
        rule: 'E-HOLD',
        flagged_line: u.flagged_line,
        reason: u.why,
        und: { kind: 'E-HOLD-UNA' },
      });
      logs.push({
        run_token: runToken,
        seat: j.seat,
        seat_role: seatRole,
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'E-HOLD',
        item: u.item,
        flagged_line: u.flagged_line,
        cure_status: 'DISAGREE',
        cure_reason: `ENFORCER DISAGREE: ${u.why}`,
        at: nowIso,
      });
    }

    if (opts?.rounds) {
      for (const oor of scanPkgOorCloseConcessions(j.raw_text, opts.rounds)) {
        const oorLine = oor.flagged_line || oor.snippet;
        if (hasDisagreement(j.seat, 'E-OOR', oorLine)) continue;
        const id = `OOR${++detSeq}.1`;
        disagreements.push({
          seat: j.seat,
          id,
          rule: 'E-OOR',
          flagged_line: oorLine,
          reason: oor.why,
        });
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-OOR',
          item: `${oor.side} [${oor.round}]`,
          flagged_line: oorLine,
          cure_status: 'DISAGREE',
          cure_reason: oor.why,
          at: nowIso,
        });
      }
      for (const ch of scanEChainFootedMark(j.raw_text, opts.rounds)) {
        if (hasDisagreement(j.seat, 'E-CHAIN', ch.line)) continue;
        const id = `CHN${++detSeq}.1`;
        disagreements.push({
          seat: j.seat,
          id,
          rule: 'E-CHAIN',
          flagged_line: ch.line,
          reason: ch.why,
        });
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-CHAIN',
          item: `${ch.side} LINK ${ch.link_num}`,
          flagged_line: ch.line,
          cure_status: 'DISAGREE',
          cure_reason: ch.why,
          at: nowIso,
        });
      }
    }

    // Exact Rev 49 LIB[2912] / LIB[3497] pkgLAY (`E-LAY`) in Send-Back/Enforcer stage (AFTER PANEL_CURING & ENFORCERS)
    if (opts?.rounds || opts?.kjvMap) {
      const layHits = scanPkgLayFourLayerProof(j.raw_text, opts?.kjvMap || null, opts?.rounds || null);
      for (const y of layHits) {
        const layMeta = { kind: y.kind, trial: Boolean(y.trial), link: y.link, ...(y.nocol ? { nocol: true } : {}) };
        const layWhy = `LAYERS (pkgLAY, Commitment 13, ${y.trial ? 'TRIAL' : 'ENFORCED'}): ${y.why}`;
        if (y.trial) {
          logs.push({
            run_token: runToken,
            seat: j.seat,
            seat_role: seatRole,
            judge_model: j.api_model,
            kind: 'enforcer_check',
            rule: 'E-LAY',
            item: `LAYERS ${y.kind} ${y.link || ''}`.trim(),
            flagged_line: y.line,
            cure_status: 'RECORD-ONLY',
            cure_reason: `TRIAL rule (recorded only, not sent; it removes no seat): ${layWhy}`,
            at: nowIso,
          });
          continue;
        }
        const existing = disagreements.find(
          d => d.seat === j.seat && d.flagged_line.replace(/[*_`]+/g, '').trim() === y.line.replace(/[*_`]+/g, '').trim(),
        );
        if (existing) {
          if (!existing.lay) {
            existing.lay = layMeta;
            existing.reason = `${existing.reason} | ${layWhy}`;
          }
          continue;
        }
        const id = `LAY${++detSeq}.1`;
        disagreements.push({
          seat: j.seat,
          id,
          rule: 'E-LAY',
          flagged_line: y.line,
          reason: layWhy,
          lay: layMeta,
        });
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-LAY',
          item: `LAYERS ${y.kind} ${y.link || ''}`.trim(),
          flagged_line: y.line,
          cure_status: 'DISAGREE',
          cure_reason: `ENFORCER DISAGREE: ${layWhy}`,
          at: nowIso,
        });
      }
    }

    if (opts?.closeConfirmed && opts.closeConfirmed.length > 0) {
      for (const rv of rev590Hits(j.raw_text, opts.closeConfirmed)) {
        logs.push({
          run_token: runToken,
          seat: j.seat,
          seat_role: seatRole,
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'E-REVCLOSE',
          item: `${rv.side} LINK ${rv.link}`,
          flagged_line: rv.line,
          cure_status: 'RECORD-ONLY',
          cure_reason: rv.why,
          at: nowIso,
        });
      }
    }
  }

  return { logs, disagreements, missing_ids: missingIds };
}

export interface SendBackBuildResult {
  items: SendBackItemSpec[];
  overflow_count: number;
  assume_injected: boolean;
  assume_silence_exempt: boolean;
}

/**
 * Builds the prioritized <=60 Send-Back item list for a judge seat:
 * - Honors Trim D-d2 (E-ASSUME excluded unless assume_enforce === true; injects via extractAcxItems when enabled)
 * - Filters same-verdict E-ANS items (REV49-3)
 * - Pairs companions BEFORE slicing to 60 via prioritizeSendBackWithCompanions (BUG-45685-3)
 * - Enriches multi-verse E-B7 targets via formatB7MultiVerseTarget
 */
export function runSendBackBuild(
  rawItems: SendBackItemSpec[],
  flags: Pick<Rev45Flags, 'assume_enforce'>,
  sameVerdictEAnsFilter = true,
  opts?: {
    acxEnvelope?: AcxEnvelopeInput | null;
    verdictRaw?: string;
    companions?: SendBackItemSpec[];
    rounds?: DebateRoundsMap | null;
    kjvMap?: Map<string, string> | Record<string, string> | null;
    injectELay?: boolean;
  },
): SendBackBuildResult {
  const assumeInjected = shouldInjectAssumeSendBack(flags.assume_enforce);
  const assumeSilenceExempt = isSendBackSilenceExempt({ rule: 'E-ASSUME' }, flags.assume_enforce);
  let filtered = rawItems.filter(it => {
    if (it.rule === 'E-ASSUME' && !assumeInjected) return false;
    return true;
  });

  // Inject pkgACX E-ASSUME items ONLY when assume_enforce === true (standard parseable S<digits> IDs, P0-S3-4)
  if (assumeInjected && opts?.acxEnvelope && opts?.verdictRaw) {
    const acxExtracted = extractAcxItems(opts.acxEnvelope, opts.verdictRaw);
    for (const ax of acxExtracted) {
      filtered.push({
        sid: `S${filtered.length + 1}`,
        rule: 'E-ASSUME',
        line: ax.line,
        why: `E-ASSUME (${ax.side} Premise ${ax.n}): fact "${ax.fact}" was BOTH NOT STATED (pkgACX)`,
      });
    }
  }

  // Exact Rev 49 LIB[2912]: inject LIVE pkgLAY (`E-LAY`) items in Send Back Build when requested
  if (opts?.injectELay && opts?.verdictRaw) {
    const layHits = scanPkgLayFourLayerProof(opts.verdictRaw, opts.kjvMap || null, opts.rounds || null);
    for (const y of layHits) {
      if (y.trial) continue;
      const normY = y.line.replace(/[*_`]+/g, '').trim();
      if (filtered.some(x => String(x.line || '').replace(/[*_`]+/g, '').trim() === normY)) continue;
      filtered.push({
        sid: `S${filtered.length + 1}`,
        rule: 'E-LAY',
        line: y.line,
        why: `LAYERS (pkgLAY, Commitment 13, ENFORCED): ${y.why}`,
        ...({ lay: { kind: y.kind, trial: false, link: y.link, ...(y.nocol ? { nocol: true } : {}) } } as Record<string, unknown>),
      });
    }
  }

  // P0-S3-4: deduplicate deterministic/repeated items by (rule, normalized line) before prioritizing
  const seenRuleLine = new Set<string>();
  filtered = filtered.filter(it => {
    const lnNorm = String(it.line || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!lnNorm) return true;
    const key = `${String(it.rule || '').toUpperCase()}|${lnNorm}`;
    if (seenRuleLine.has(key)) return false;
    seenRuleLine.add(key);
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

  // Format multi-verse E-B7 prompt target phrasing when refs array is attached
  filtered = filtered.map(it => {
    const rec = it as unknown as { b7_refs?: string[]; b7_verses?: string };
    if (it.rule === 'E-B7' && Array.isArray(rec.b7_refs) && rec.b7_refs.length > 1) {
      const targetPhrase = formatB7MultiVerseTarget(rec.b7_refs, rec.b7_verses);
      if (!String(it.why || '').includes(targetPhrase)) {
        return { ...it, why: `${String(it.why || '')} Update ${targetPhrase}.`.trim() };
      }
    }
    return it;
  });

  // P0-S3-4: ensure every outgoing Send-Back item carries a unique canonical `S<digits>` ID
  // matching live n8n `Send Back Build` (`S1..S60`) so `parseSendBackReply` parses 100% of items.
  const ensureCanonicalSids = (list: SendBackItemSpec[]): SendBackItemSpec[] => {
    const seen = new Set<string>();
    const needsReindex = list.some(x => {
      const sid = String(x.sid || '').trim();
      if (!/^S\d+$/i.test(sid)) return true;
      const up = sid.toUpperCase();
      if (seen.has(up)) return true;
      seen.add(up);
      return false;
    });
    if (!needsReindex) return list;
    return list.map((x, idx) => ({ ...x, sid: `S${idx + 1}` }));
  };

  const companions = (opts?.companions || []) as unknown as SendBackQueueItemLike[];
  if (companions.length === 0) {
    const selected = prioritizeSendBackItems(
      filtered as unknown as SendBackQueueItemLike[],
      60,
      flags.assume_enforce,
    );
    return {
      items: ensureCanonicalSids(selected as unknown as SendBackItemSpec[]),
      overflow_count: Math.max(0, filtered.length - selected.length),
      assume_injected: assumeInjected,
      assume_silence_exempt: assumeSilenceExempt,
    };
  }
  const { selected, overflow } = prioritizeSendBackWithCompanions(
    filtered as unknown as SendBackQueueItemLike[],
    companions,
    60,
    flags.assume_enforce,
  );
  return {
    items: ensureCanonicalSids(selected as unknown as SendBackItemSpec[]),
    overflow_count: overflow.length,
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
    const parsedRetForced = parseRetractedForcedLine(clean);
    if (parsedRetForced) continue;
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

    // 2. Stale collision RULING card contradicting COLLISION POINTS (incl. compound KEYSTONE cards via REV49-6)
    const colM = subj.match(/^(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (colM && /\bBROKEN\b/.test(rGrade)) {
      const pairKey = `${colM[1].toUpperCase()} VS ${colM[2].toUpperCase()}`;
      const actual = finalPairGrades[pairKey];
      const defKsSync = syncDefenderKeystoneCard(raw, actual || '');
      if (defKsSync.stale_defender_break) {
        textLines[idx] = defKsSync.updated_line;
        syncCardAppliedLine(idx, actual || 'STANDS');
        updatedCards++;
        keystoneCardSynced = true;
        continue;
      }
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
        const resolvedLink = resolvePremiseCardLinkId(subj, side);
        const countedSet = side === 'DEFENDER' ? defCounted : chalCounted;
        if (countedSet && !countedSet.has(pNum)) {
          textLines[idx] = raw.replace(
            /\b(?:UNEXHIBITED|CONCEDED(?:\s*\([^)]*\))?)\b/i,
            'SPARED (pkgRCD)',
          );
          syncCardAppliedLine(idx, resolvedLink ? `SPARED (${resolvedLink})` : 'SPARED');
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
        const chalStandLine = textLines.find(l => /^\s*[*_`]*CHALLENGE\s+STANDING\s*:/i.test(l));
        const chalStand =
          chalStandLine?.replace(/[*_`]+/g, '').match(/CHALLENGE\s+STANDING\s*:\s*(SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)\b/i)?.[1]?.toUpperCase() ||
          'PROP-DEPENDENT';
        const resIdx = textLines.findIndex(l => /^\s*[*_`]*RESULT\s*:/i.test(l));
        if (resIdx >= 0 && defStand) {
          textLines[resIdx] = syncResultTrailerLine(textLines[resIdx], wantTag, defStand, chalStand);
        }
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
  late_gate_items: GateItemSpec[];
  gate_cured_count: number;
  gate_uncured_count: number;
  alt_needed: boolean;
  logs: EnforcerLogEntry[];
}

export interface RereadAndGateOptions {
  rounds?: DebateRoundsMap | null;
  kjvMap?: Map<string, string> | Record<string, string> | null;
  extraGateItems?: Array<Omit<GateItemSpec, 'gid'>>;
  sendbackError?: string | null;
  acxSourceQuotes?: string[];
  assumeEnforce?: boolean;
  isLateGate?: boolean;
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
  const eLayGateQueue: Array<{
    sid?: string;
    key?: string;
    line: string;
    why?: string;
    lay?: { kind?: string; trial?: boolean; link?: string; nocol?: boolean };
  }> = [];
  let appliedAnySb = false;
  let sbTransportFailDelta = 0;
  let sbSilentUncured = 0;
  const silentGateKeys = new Set<string>();

  // Fail-closed REV49-2 send-back transport error guard
  if (opts?.sendbackError && sbItems.length > 0) {
    const tf = evaluateSendBackTransportFailure(opts.sendbackError, sbItems);
    if (tf.fail_closed && tf.audit_stamp) {
      sbTransportFailDelta = tf.drv_uncured_delta;
      const parsedStamp = parseSendBackTransportFailureStamp(tf.audit_stamp);
      text = `${text}\n${tf.audit_stamp}`;
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'E-SEND-FAIL',
        item: 'TRANSPORT',
        flagged_line: null,
        cure_status: 'UNCURED',
        cure_reason: `Send-back transport failure (${parsedStamp.items_count} enforced items): ${parsedStamp.err || opts.sendbackError}`,
        at: nowIso,
      });
    }
  }

  if (sbItems.length > 0 && !opts?.sendbackError) {
    const parsedSb = sbReplyText ? parseSendBackReply(sbReplyText, sbItems) : {};
    const changes: SendBackItemSpec[] = [];
    for (const it of sbItems) {
      const ans = parsedSb[it.sid] || parsedSb[String(it.sid || '').toUpperCase()];
      const itLay = (it as unknown as { lay?: { kind?: string; trial?: boolean; link?: string; nocol?: boolean } | null }).lay;
      const recLabel = sendBackRecordLabel({
        rule: it.rule,
        acx: it.rule === 'E-ASSUME',
        acxLive: opts?.assumeEnforce === true,
        b7: it.rule === 'E-B7',
        r398: it.rule === 'E-R398',
      });

      // P0-S3-2 (live LIB[2784] SILENCE rule): every non-exempt unanswered Send-Back item MUST be
      // marked SILENT, logged, routed to Gate, and counted in drv_uncured!
      if (!ans) {
        const exempt = isSendBackSilenceExempt(
          it as unknown as SendBackSilenceCheckItem,
          opts?.assumeEnforce === true,
        );
        const sidEsc = String(it.sid || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const named = Boolean(
          sbReplyText && sidEsc && new RegExp(`\\b${sidEsc}(?!\\w)`, 'i').test(sbReplyText),
        );
        logs.push({
          run_token: runToken,
          seat: outcome.seat,
          seat_role: seatRole,
          judge_model: outcome.api_model,
          kind: 'send_back',
          rule: String(it.rule || 'E-ANS'),
          item: it.sid,
          flagged_line: it.line || null,
          cure_status: exempt ? 'RECORD-ONLY' : 'UNCURED',
          cure_reason: exempt
            ? `SEND-BACK NO ANSWER (exempt/record-only ${String(it.rule || '')}; not counted)`
            : named
              ? `SEND-BACK WRITTEN, NOT READ: reply names ${it.sid} without parseable SENDBACK/RESPONSE line; counted in drv_uncured (LIB[2784])`
              : `SEND-BACK SILENT: no written answer to ${it.sid} (${String(it.rule || 'E-ANS')}); counted in drv_uncured (silence rule, LIB[2784])`,
          at: nowIso,
        });
        if (!exempt) {
          sbSilentUncured++;
          if (it.rule === 'E-LAY') {
            const gKey = `E-LAY|${it.sid}`;
            silentGateKeys.add(gKey);
            eLayGateQueue.push({
              sid: it.sid,
              key: gKey,
              line: it.line || '',
              lay: itLay || undefined,
              why: `SILENT: no written answer to E-LAY send-back ${it.sid} (${itLay?.kind || 'LAYERS'}); counted in drv_uncured (LIB[2784]). Write CHANGE TO with [L1], [L2], [L3], and [L4].`,
            });
          } else {
            silentGateKeys.add(`SILENT|${it.sid}`);
            notAppliedCandidates.push({
              kind: 'SILENT',
              sid: it.sid,
              why: `SILENT: no written answer to send-back ${it.sid} (${String(it.rule || 'E-ANS')}); counted in drv_uncured (LIB[2784])${recLabel}`,
              lines: it.line ? [it.line] : [],
            });
          }
        }
        continue;
      }

      if (ans && ans.ans === 'KEEP' && it.rule === 'E-ASSUME' && opts?.acxSourceQuotes?.length) {
        const factM = String(it.why || '').match(/fact\s+"([^"]+)"/i);
        const keepCheck = verifyAcxKeepQuote(ans.why || ans.line, opts.acxSourceQuotes, factM ? factM[1] : String(it.why || ''));
        if (!keepCheck.matched) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: `E-ASSUME KEEP quote not verified (${keepCheck.reason})${recLabel}`,
            lines: it.line ? [it.line] : [],
            bns: true,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: 'E-ASSUME',
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: `SEND-BACK KEEP rejected${recLabel}${keepCheck.reason}`,
            at: nowIso,
          });
          continue;
        }
      }
      // Exact Rev 49 UND.cure: KEEP on E-HOLD-UND/E-HOLD-UNA/E-UNG does not cure
      const itUnd = (it as unknown as { und?: { kind?: string } | null }).und;
      if (ans && ans.ans === 'KEEP' && itUnd?.kind) {
        const keepUnd = evaluateHoldUnaUnd({ rule: it.rule, und: itUnd }, '', { ans: 'KEEP', why: ans.why });
        if (!keepUnd.cured) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: `${keepUnd.why}${recLabel}`,
            lines: it.line ? [it.line] : [],
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: keepUnd.kind,
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: keepUnd.why,
            at: nowIso,
          });
          continue;
        }
      }

      // Exact Rev 49 ECW.keep3: log grounded KEEP citation on E-COL/E-HOLD when present
      if (ans && ans.ans === 'KEEP' && (it.rule === 'E-COL' || it.rule === 'E-HOLD')) {
        const roundsAll = Object.values(rounds || {}).filter(Boolean).join('\n');
        const k3 = ecwKeep3(ans.why || ans.line, roundsAll, extractAtIssueLines(text));
        if (k3) {
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: it.rule,
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'CURED',
            cure_reason: `KEEP that ${k3}`,
            at: nowIso,
          });
        }
      }

      // Exact Rev 49 LIB[2796] + LIB[3951]: E-LAY Send-Back evaluation (KEEP uncured -> Gate E-LAY; CHANGE TO verified via full LIB[3497] LAY.cure)
      if (it.rule === 'E-LAY' && !(itLay && itLay.trial)) {
        if (ans && ans.ans === 'KEEP') {
          eLayGateQueue.push({
            sid: it.sid,
            key: `E-LAY|${it.sid}`,
            line: it.line || '',
            lay: itLay || undefined,
            why: `KEEP does not cure E-LAY (${itLay?.kind || 'LAYERS'}): CHANGE TO with [L1], [L2], [L3], and [L4].`,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: 'E-LAY',
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: 'SEND-BACK KEEP rejected on E-LAY (routed to Gate E-LAY)',
            at: nowIso,
          });
          continue;
        }
        if (ans && ans.ans === 'CHANGE' && ans.to) {
          const layGateRes = eLayGateCure2024(
            {
              gid: it.sid,
              key: `E-LAY|${it.sid}`,
              lines: it.line ? [it.line] : [],
              lay: itLay || undefined,
            },
            { ans: 'CHANGE', to: ans.to, why: ans.why, line: ans.line },
            { rounds, kjvMap: opts?.kjvMap || null },
          );
          if (!layGateRes.cured) {
            const whyLay = layGateRes.why || 'E-LAY CHANGE TO still lacks required layers';
            eLayGateQueue.push({
              sid: it.sid,
              key: `E-LAY|${it.sid}`,
              line: it.line || '',
              lay: itLay || undefined,
              why: `E-LAY (LIB[2796]): ${whyLay}`,
            });
            logs.push({
              run_token: runToken,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: 'E-LAY',
              item: it.sid,
              flagged_line: it.line || null,
              cure_status: 'UNCURED',
              cure_reason: whyLay,
              at: nowIso,
            });
            continue;
          }
        }
      }

      if (ans && ans.ans === 'CHANGE' && ans.to) {
        // Exact Rev 49 vp1Oor2024 (`LIB[2688]`) validation on E-OOR CHANGE TO
        if (it.rule === 'E-OOR') {
          const oorCheck = vp1Oor2024(ans.to, rounds);
          if (oorCheck && oorCheck.status === 'UNCURED') {
            notAppliedCandidates.push({
              kind: 'NOT APPLIED',
              sid: it.sid,
              why: `E-OOR CHANGE TO rejected (vp1Oor2024): ${oorCheck.why}`,
              lines: it.line ? [it.line] : [],
              to: ans.to,
            });
            logs.push({
              run_token: runToken,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: 'E-OOR',
              item: it.sid,
              flagged_line: it.line || null,
              cure_status: 'UNCURED',
              cure_reason: oorCheck.why,
              at: nowIso,
            });
            continue;
          }
        }
        const holdCheck = evaluateHoldUnaUnd(
          it as unknown as { rule?: string; item?: string; und?: { kind?: string } | null },
          ans.to,
          { ans: 'CHANGE', why: ans.why },
        );
        if (!holdCheck.cured) {
          notAppliedCandidates.push({
            kind: 'NOT APPLIED',
            sid: it.sid,
            why: `${holdCheck.why}${recLabel}`,
            lines: it.line ? [it.line] : [],
            to: ans.to,
          });
          logs.push({
            run_token: runToken,
            seat: outcome.seat,
            seat_role: seatRole,
            judge_model: outcome.api_model,
            kind: 'send_back',
            rule: holdCheck.kind,
            item: it.sid,
            flagged_line: it.line || null,
            cure_status: 'UNCURED',
            cure_reason: holdCheck.why,
            at: nowIso,
          });
          continue;
        }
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
        const forcedSegs = gateForcedSegs2024([ans.fz, ans.why]);
        for (const fseg of forcedSegs) {
          changes.push({
            sid: `${it.sid}_F`,
            line: it.line,
            rule: it.rule,
            ans: 'CHANGE',
            to: fseg,
            forced_add: true,
          });
        }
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

  // REV50-1d: deduplicate same-line NOT APPLIED gate items + emit E-LAY Gate items (`LIB[3950]` `gbEmit2024`)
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
  if (eLayGateQueue.length > 0) {
    for (const lg of gbEmit2024(eLayGateQueue, gateItems.length + 1)) {
      if (!gateItems.some(g => g.key === lg.key)) gateItems.push(lg);
    }
  }

  // NEW-TS1-4a + Wave 3 K-RECHK (`LIB[613, 1562, 2451]`): post-send-back E-B7 + real E-RECHK Gate enforcement
  const rechkAuditMarks: string[] = [];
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

    // Real K-RECHK enforcement on newly introduced Send-Back violations (routed to Gate + enforcer_log).
    // Wave A (`BUG-B`): filter through `enfLive({ rule: rh.rule })` so TRIAL rules log RECORD-ONLY
    // and never promote to removing LIVE Gate items.
    const sbRechkHits = runRechk2024(T0, text, { rounds });
    const sbRechkPairs = rechk2024Pairs([[T0, text, 'SENDBACK']], rounds);
    const rechkTag = formatRechkAuditTag(outcome.seat, sbRechkPairs);
    if (rechkTag) rechkAuditMarks.push(rechkTag);
    for (const rh of sbRechkHits) {
      if (rh.status !== 'NEW') continue;
      const isLiveRechk = enfLive({ rule: rh.rule });
      const rKey = `E-RECHK|${rh.rule}|${rh.id}`;
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'K-RECHK',
        item: rh.id,
        flagged_line: rh.line,
        cure_status: isLiveRechk ? 'UNCURED' : 'RECORD-ONLY',
        cure_reason: isLiveRechk
          ? `K-RECHK (${rh.rule}) newly introduced on send-back rewrite: ${rh.why}`
          : `K-RECHK (${rh.rule}, TRIAL) newly introduced on send-back rewrite (record-only, not routed to Gate): ${rh.why}`,
        at: nowIso,
      });
      if (!isLiveRechk) continue;
      if (!gateItems.some(g => g.key === rKey)) {
        if (rh.rule === 'K-LYR') {
          const layGate = gbEmit2024([{ sid: rh.id, key: rKey, line: rh.line, why: `E-LAY (${rh.rule}): ${rh.why}` }], gateItems.length + 1);
          for (const lg of layGate) gateItems.push(lg);
        } else {
          gateItems.push({
            gid: `G${gateItems.length + 1}`,
            kind: 'RECHK',
            src: 'E-RECHK',
            key: rKey,
            lines: [rh.line],
            live: true,
            why: `K-RECHK (${rh.rule}) newly introduced by send-back change: ${rh.why}. CHANGE TO a compliant line or RETRACTED.`,
          });
        }
      }
    }
  }

  // NEW-TS1-5: merge actionable E-REREAD DISAGREE / pkgDLU / explicit extraGateItems into Gate BEFORE SCK624
  for (const extra of opts?.extraGateItems || []) {
    if (!gateItems.some(g => g.key === extra.key)) {
      gateItems.push({
        ...extra,
        gid: `G${gateItems.length + 1}`,
      });
    }
  }

  // NEW-TS1-4b + Wave 2C SCK624 (`LIB[3858]`, ASK 624.5): post-send-back / Gate E-SCK checks
  const sck624Items: Sck624Item[] = [];
  const hasExtraResultGate = (opts?.extraGateItems || []).some(
    eg => /E-RES|RESULT/i.test(String(eg.key || '')) || /RESULT/i.test(String(eg.kind || '')),
  );
  if (!opts?.isLateGate && (appliedAnySb || (sbItems.length > 0 && sbReplyText))) {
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
  if (!opts?.isLateGate && (appliedAnySb || (opts?.extraGateItems && opts.extraGateItems.length > 0))) {
    for (const sck of scanSck624SelfCheck(text)) {
      // Avoid duplicating a RESULT Gate item already routed via E-REREAD pkgDLU or RESULT DIFFERS
      if (sck.rule === 'E-RTL' && (hasExtraResultGate || gateItems.some(g => g.kind === 'RESULT DIFFERS'))) {
        continue;
      }
      // Avoid duplicating E-GCA when checkStandingCountSync already emitted E-SCK|DEFENDER
      if (sck.rule === 'E-GCA' && gateItems.some(g => g.key === 'E-SCK|DEFENDER')) {
        continue;
      }
      const sckKey = `SCK624|${sck.rule}|${sck.sid}`;
      if (!gateItems.some(g => g.key === sckKey)) {
        const assignedGid = `G${gateItems.length + 1}`;
        sck624Items.push({ ...sck, gid: assignedGid });
        gateItems.push({
          gid: assignedGid,
          kind: `SCK624 ${sck.rule}`,
          src: 'E-SCK',
          key: sckKey,
          lines: sck.lines,
          live: true,
          why: `${sck.why}. A KEEP does not cure this item (ASK 624.5).`,
        });
      }
    }
  }

  let gateCured = 0;
  let gateUncured = 0;
  let silentCuredInGate = 0;
  let silentUncuredInGate = 0;
  const deferredLateGateGids = new Set<string>();
  let resultCuredByGate = false;
  const lateGateItems: GateItemSpec[] = [];

  if (gateItems.length > 0 && gateReplyText) {
    const evalRes = gateEvaluateReply(text, gateItems, gateReplyText, rounds, bnsFacts, opts?.kjvMap || null);
    text = evalRes.T1;
    if (evalRes.res.some(r => r.cured)) {
      text = syncPostSendBackJudgmentLines(text, { origVerdict: outcome.framework_verdict }).text;
    }

    // P0-S3-1: Evaluate SCK624 items via exact LIB[3946-3947] evaluateSck624Reply on the ALREADY-UPDATED
    // post-Gate `text` (using each item's assigned `gid`), NEVER overwriting prior Gate edits from `preGateText`!
    const sckEval =
      sck624Items.length > 0 ? evaluateSck624Reply(sck624Items, gateReplyText, text) : null;
    const sckByRule = new Map((sckEval?.results || []).map(r => [`SCK624|${r.rule}|${r.sid}`, r]));
    if (sckEval?.updatedText && sckEval.updatedText !== text) {
      text = syncPostSendBackJudgmentLines(sckEval.updatedText, { origVerdict: outcome.framework_verdict }).text;
    }

    // Collect newly introduced post-gate E-GATE B7 items from evalRes.late for Late Gate (`P0-13`)
    if (!opts?.isLateGate && Array.isArray(evalRes.late) && evalRes.late.length > 0) {
      for (const lateEntry of evalRes.late) {
        for (const b7Item of lateEntry.items || []) {
          if (!lateGateItems.some(lg => lg.key === b7Item.key)) {
            lateGateItems.push({
              gid: `G${lateGateItems.length + 1}`,
              kind: b7Item.kind,
              src: b7Item.src || 'E-GATE B7',
              key: b7Item.key,
              lines: b7Item.lines || [],
              live: b7Item.live !== false,
              b7: b7Item.b7,
              why: b7Item.why,
            });
          }
        }
      }
    }

    // Also check if Gate edits introduced any NEW post-gate SCK624 disagreement for Late Gate
    if (!opts?.isLateGate) {
      const priorSckKeys = new Set(sck624Items.map(s => `${s.rule}|${s.lines.join('|')}`));
      for (const postSck of scanSck624SelfCheck(text)) {
        if (!priorSckKeys.has(`${postSck.rule}|${postSck.lines.join('|')}`)) {
          const lKey = `LATE_SCK624|${postSck.rule}|${postSck.sid}`;
          if (!lateGateItems.some(lg => lg.key === lKey)) {
            lateGateItems.push({
              gid: `G${lateGateItems.length + 1}`,
              kind: `SCK624 ${postSck.rule}`,
              src: 'E-SCK',
              key: lKey,
              lines: postSck.lines,
              live: true,
              why: `${postSck.why}. A KEEP does not cure this item (ASK 624.5).`,
            });
          }
        }
      }
    }

    for (const r of evalRes.res) {
      const srcItem = gateItems.find(g => g.gid === r.gid);
      const sckOverride = srcItem ? sckByRule.get(srcItem.key) : undefined;
      const isCured = sckOverride ? sckOverride.cured : r.cured;
      const whyStr = sckOverride ? sckOverride.why : r.why;
      if (isCured) {
        gateCured++;
        if (srcItem && silentGateKeys.has(srcItem.key)) {
          silentCuredInGate++;
        }
        if (srcItem && (srcItem.kind === 'RESULT DIFFERS' || /E-RES|RESULT/i.test(srcItem.key))) {
          resultCuredByGate = true;
        }
      } else if (srcItem?.live !== false) {
        gateUncured++;
        if (srcItem && silentGateKeys.has(srcItem.key)) {
          silentUncuredInGate++;
        }
        if (!opts?.isLateGate && r.deferred_to_late_gate === true) {
          deferredLateGateGids.add(r.gid);
        }
      }
      const targetLine = srcItem ? gateLineFor(srcItem, srcItem.lines?.[0] || '') || srcItem.lines?.[0] || null : null;
      logs.push({
        run_token: runToken,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: sckOverride ? 'E-SCK' : opts?.isLateGate ? 'E-LATE-GATE' : 'E-GATE',
        item: r.gid,
        flagged_line: targetLine,
        cure_status: isCured ? 'CURED' : 'UNCURED',
        cure_reason: whyStr,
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
  // Wave A (`BUG-C-SILENT`): clear cured SILENT send-back items from `finalUncured` when Gate explicitly
  // cures them, while ALWAYS evicting if the item remains uncured or silent at Gate (LIB[2784]) and
  // never double-counting the same silent item in both sbSilentUncured and gateUncured.
  const effectiveSbSilentUncured = Math.max(0, sbSilentUncured - silentCuredInGate);
  const silentOverlapInGate =
    !gateReplyText
      ? gateItems.filter(g => g.live && silentGateKeys.has(g.key)).length
      : silentUncuredInGate;
  const effectiveGateUncured = Math.max(0, gateUncured - silentOverlapInGate);

  // Wave A (`BUG-E`): when Late Gate cures ALL triggered post-Gate B7 items (`gateUncured === 0`),
  // decrement the parent primary-Gate B7 failure count cleanly so a 100%-cured Late Gate seats
  // (`removed = false`), while still evicting on ANY uncured Late Gate item or unrelated uncured failure.
  const lateAllCured = Boolean(opts?.isLateGate && gateItems.length > 0 && gateReplyText && gateUncured === 0);
  const priorGateItems = Array.isArray(outcome.gate_items) ? outcome.gate_items : [];
  const priorDeferredParents = opts?.isLateGate
    ? priorGateItems.filter(
        g =>
          Boolean(g) &&
          (g.deferred_to_late_gate === true || /introduced new post-gate E-GATE B7/i.test(String(g.why || ''))),
      ).length
    : 0;
  const syntheticLateCredit =
    lateAllCured &&
    priorDeferredParents === 0 &&
    priorGateItems.length === 0 &&
    enfUncured(outcome.drv_items || []) === 0 &&
    (!outcome.removed_reason || /gate|b7/i.test(String(outcome.removed_reason)))
      ? Math.min(
          outcome.drv_uncured,
          gateItems.filter(g => g.live && (Boolean(g.b7) || /B7/i.test(String(g.src || g.key || '')))).length,
        )
      : 0;
  const lateGateParentCredit = lateAllCured
    ? priorDeferredParents > 0
      ? Math.min(outcome.drv_uncured, priorDeferredParents)
      : syntheticLateCredit
    : 0;

  const finalUncured = Math.max(
    0,
    outcome.drv_uncured -
      lateGateParentCredit +
      sbTransportFailDelta +
      effectiveSbSilentUncured +
      kcRec.drv_uncured_delta +
      effectiveGateUncured,
  );
  const removed = finalUncured > 0;

  const nextGateItems: Array<Record<string, unknown>> = opts?.isLateGate
    ? [
        ...priorGateItems.map(g => ({
          ...g,
          ...(lateAllCured && g && g.deferred_to_late_gate === true
            ? { deferred_to_late_gate: false, late_gate_cured: true }
            : {}),
        })),
        ...gateItems.map(g => ({ ...g, late_gate: true })),
      ]
    : gateItems.map(g => ({
        ...g,
        ...(deferredLateGateGids.has(g.gid) ? { deferred_to_late_gate: true } : {}),
      }));

  return {
    outcome: {
      ...reparsedOutcome,
      drv_uncured: finalUncured,
      removed,
      removed_reason: removed
        ? outcome.removed_reason ||
          (sbTransportFailDelta > 0
            ? 'send-back transport failure'
            : effectiveSbSilentUncured > 0
              ? 'send-back silent'
              : gateUncured > 0
                ? 'gate uncured'
                : 'drv_uncured > 0')
        : null,
      audit_marks: [...(reparsedOutcome.audit_marks || []), ...rechkAuditMarks],
      gate_items: nextGateItems,
    },
    not_applied_count: notAppliedCandidates.length,
    gate_items: gateItems,
    late_gate_items: lateGateItems,
    gate_cured_count: gateCured,
    gate_uncured_count: gateUncured,
    alt_needed: removed,
    logs,
  };
}

/**
 * Evaluates a dedicated 2nd-pass Late Gate reply (`isLateGate = true`, `P0-13`) against
 * newly introduced post-gate `E-GATE B7` or `SCK624` items.
 */
export function runLateGateEvaluate(
  outcome: JudgeSeatOutcome,
  lateItems: GateItemSpec[],
  lateReplyText: string | null,
  bnsFacts: BnsFactSpec[],
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
  rounds?: DebateRoundsMap | null,
  kjvMap?: Map<string, string> | Record<string, string> | null,
): SendBackApplyAndGateResult {
  return runRereadAndGate(
    outcome,
    [],
    null,
    lateReplyText,
    bnsFacts,
    runToken,
    seatRole,
    {
      rounds: rounds || {},
      kjvMap: kjvMap || null,
      extraGateItems: lateItems.map(({ gid: _g, ...rest }) => rest),
      isLateGate: true,
    },
  );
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
  alt3Judgments: JudgeSeatOutcome[] = [],
): AlternateMergeResult {
  const all = [...panelJudgments, ...alt1Judgments, ...alt2Judgments, ...alt3Judgments];
  const seated = all.filter(j => !j.removed).slice(0, 3);
  const removed = all.filter(j => j.removed);
  const altsSeated = [...alt1Judgments, ...alt2Judgments, ...alt3Judgments].filter(j => !j.removed);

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

  // Deduplicate identical prompt_sent / full_reply strings >= 2000 chars keyed by md5Hex
  const seenPrompt = new Map<string, string>();
  const seenReply = new Map<string, string>();
  const dedupedLogs = allLogs.map((row, i) => {
    const out: EnforcerLogEntry = { ...row };
    const refTag = `row ${i + 1} of the run log: seat ${row.seat}, kind ${row.kind || 'enforcer_check'}, rule ${row.rule}, item ${row.item}`;
    if (typeof out.prompt_sent === 'string' && out.prompt_sent.length >= 2000) {
      const pKey = md5Hex(out.prompt_sent);
      const prev = seenPrompt.get(pKey);
      if (prev) out.prompt_sent = `[SAME prompt_sent AS ${prev}]`;
      else seenPrompt.set(pKey, refTag);
    }
    if (typeof out.full_reply === 'string' && out.full_reply.length >= 2000) {
      const rKey = md5Hex(out.full_reply);
      const prev = seenReply.get(rKey);
      if (prev) out.full_reply = `[SAME full_reply AS ${prev}]`;
      else seenReply.set(rKey, refTag);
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
