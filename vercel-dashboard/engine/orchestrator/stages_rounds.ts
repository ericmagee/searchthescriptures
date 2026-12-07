import {
  buildCloseEnforcerSkippedRecord,
  checkCloseClaimInPriorRounds,
  evaluateCloseEnforcerGate,
  routeVerseConfirmedToReversed,
} from '../core/cure.ts';
import { parseEs2Replies, type EnforcerItemMeta } from '../core/enforcer_parse.ts';
import {
  auditDefenderNewVerses,
  auditL2VerseBinding,
  evaluateDebaterResendGate,
} from '../core/round_audit.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  buildCloseEnforcerMessages,
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  buildSynthesisUserPrompt,
  formatArsenalBlocks,
  formatL2Sheet,
  formatVerseSheet,
  type CloseEnforcerCandidate,
} from '../prompts/intake_prompts.ts';
import { JUDGE_ENFORCER_SYS } from '../prompts/panel_prompts.ts';
import { toCallCostEntry } from './transports.ts';
import type {
  DebateCheckpoint,
  EnforcerLogEntry,
  OrchestratorTransports,
  PendingRoundRetry,
  RoundKey,
  RoundRecord,
  StageId,
  VerseRef,
  VerseRow,
} from './types.ts';

const ROUND_SPECS: ReadonlyArray<{
  key: RoundKey;
  mapKey: 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
  side: 'defender' | 'challenger';
  hasGateB: boolean;
  nextStage: StageId;
}> = [
  { key: 'D1', mapKey: 'CR1', side: 'defender', hasGateB: false, nextStage: 'ROUND_C1' },
  { key: 'C1', mapKey: 'DR1', side: 'challenger', hasGateB: true, nextStage: 'ROUND_D2' },
  { key: 'D2', mapKey: 'CR2', side: 'defender', hasGateB: true, nextStage: 'ROUND_C2' },
  { key: 'C2', mapKey: 'DR2', side: 'challenger', hasGateB: true, nextStage: 'ROUND_D3' },
  { key: 'D3', mapKey: 'CR3', side: 'defender', hasGateB: true, nextStage: 'ROUND_C3' },
  { key: 'C3', mapKey: 'DR3', side: 'challenger', hasGateB: true, nextStage: 'ROUND_D4' },
  { key: 'D4', mapKey: 'CR4', side: 'defender', hasGateB: true, nextStage: 'ROUND_C4' },
  { key: 'C4', mapKey: 'DR4', side: 'challenger', hasGateB: true, nextStage: 'SYNTHESIS' },
];

const BAR_MARK =
  '[VOID (pkgBAR): a barred move struck by the system. The press this answered counts as unanswered.]';

const VERSE_REF_RE =
  /\b((?:[1-3]\s+)?(?:Song of Solomon|Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation))\s+(\d{1,3}):(\d{1,3})(?:\s*[-]\s*(\d{1,3}))?/g;

const STRONGS_RE = /\b([GH])0*(\d{1,5})\b/g;

export function extractVerseRefsFromTexts(texts: string[], cap = 150): VerseRef[] {
  const seen = new Set<string>();
  const out: VerseRef[] = [];
  for (const txt of texts) {
    const s = String(txt || '');
    VERSE_REF_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = VERSE_REF_RE.exec(s)) !== null) {
      let book = m[1].trim().replace(/\s+/g, ' ');
      if (book === 'Psalm') book = 'Psalms';
      const chapter = Number(m[2]);
      const vStart = Number(m[3]);
      const vEnd = m[4] ? Math.min(vStart + 11, Number(m[4])) : vStart;
      for (let v = vStart; v <= vEnd; v++) {
        const key = `${book} ${chapter}:${v}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ book, chapter, verse: v });
        if (out.length >= cap) return out;
      }
    }
  }
  return out;
}

export function extractStrongsFromTexts(texts: string[]): string[] {
  const seen = new Set<string>();
  for (const txt of texts) {
    const s = String(txt || '');
    STRONGS_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = STRONGS_RE.exec(s)) !== null) {
      seen.add(m[1].toUpperCase() + m[2]);
    }
  }
  return [...seen];
}

// Deterministic pkgBAR check (answers from silence / unstated requirements without verified NOT A REQUIREMENT rebut)
const BAR_SILENCE_RE =
  /\b(?:the\s+text|the\s+verse|scripture|this\s+verse)\s+(?:does\s+not|never|nowhere)\s+(?:name|state|say|specify|narrate)\b|\b(?:it|they)\s+do(?:es)?\s+not\s+(?:name|state|say)\s+(?:the\s+parent|through\s+whom|a\s+man|a\s+father)\b/i;
const BAR_NAR_RE = /NOT A REQUIREMENT\s*--\s*rebuts\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["\u201c]([\s\S]+?)["\u201d]/i;

interface BarHit {
  id: string;
  sentence: string;
  reason: string;
}

function runBarCheck(
  raw: string,
  priorRounds: Record<string, string | undefined>,
): { pass: boolean; hits: BarHit[] } {
  const hits: BarHit[] = [];
  if (/\[BAR_VIOLATION\]/i.test(raw)) {
    hits.push({ id: 'B1', sentence: '[BAR_VIOLATION]', reason: 'explicit barred move marker' });
    return { pass: false, hits };
  }
  const lines = String(raw || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!BAR_SILENCE_RE.test(ln)) continue;
    // Check if rebutted by NOT A REQUIREMENT -- rebuts [round] "quote" within next 2 lines
    const windowTxt = lines.slice(i, i + 3).join('\n');
    const nar = windowTxt.match(BAR_NAR_RE);
    if (nar) {
      const rKey = nar[1].toUpperCase();
      const quote = nar[2].trim();
      const targetText = String(priorRounds[rKey] || '');
      if (quote.split(/\s+/).length >= 4 && targetText.toLowerCase().includes(quote.toLowerCase().slice(0, 32))) {
        continue;
      }
    }
    // Only count inside ANSWER / LINK blocks (matching live IMP.harvest scope)
    const contextAbove = lines.slice(Math.max(0, i - 12), i + 1).join('\n');
    if (/(?:^|\n)\s*(?:#+\s*)?(?:\*\*)?(?:ANSWER:|LINK\s+\d+)/i.test(contextAbove)) {
      hits.push({ id: 'B' + (hits.length + 1), sentence: ln.trim(), reason: 'BARRED MOVE (a/b): answer from silence' });
    }
  }
  return { pass: hits.length === 0, hits };
}

function runLayCheck(roundKey: RoundKey, raw: string): { round: RoundKey; flagged: boolean; missing_layers: boolean } {
  const explicitHint = /\[LAYB_HINT\]/i.test(raw);
  const hasLayers = /\[L[1-4]\]/i.test(raw);
  const missingLayers = raw.length > 400 && !hasLayers;
  return { round: roundKey, flagged: explicitHint || missingLayers, missing_layers: missingLayers };
}

function runPinCheck(roundKey: RoundKey, raw: string, priorRounds: Record<string, string | undefined>): string[] {
  if (!['C2', 'D3', 'C3'].includes(roundKey)) return [];
  const misses: string[] = [];
  const re = /PROVEN\s+IN\s*\[?\s*((?:CR|DR)[1-4])\s*\]?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    const rk = m[1].toUpperCase();
    if (!String(priorRounds[rk] || '').trim()) {
      misses.push(`PROVEN IN [${rk}] points to empty/unwritten round`);
    }
  }
  return misses;
}

function getInitPromptsForCheckpoint(cp: DebateCheckpoint) {
  const formatted = cp.arsenal_raw
    ? {
        guardsText: cp.arsenal_raw.guards_text,
        conclusionsText: cp.arsenal_raw.conclusions_text,
        tensionsText: cp.arsenal_raw.tensions_text,
      }
    : formatArsenalBlocks(cp.arsenal);

  return buildInitSystemPrompts({
    topic: cp.request.topic,
    defenderProfile: cp.request.defender.profile,
    challengerProfile: cp.request.challenger.profile,
    dpos: cp.request.defender_position,
    cpos: cp.request.challenger_position,
    guardsText: formatted.guardsText,
    conclusionsText: formatted.conclusionsText,
    tensionsText: formatted.tensionsText,
    // Keep concise Rev 49 summary tag on Oracle side ONLY (Rulings 382/383; Challenger csys untouched!)
    includeRev49SummaryTag: true,
  });
}

/**
 * Granular single-round runner (`ROUND_D1..ROUND_C4`) used by `stepDebate`.
 * Implements:
 * - Verbatim Rev 50 `Init with Guards` system prompts (`dsys` with `REV50-6` / `csys` 8,725c Rulings 382/383)
 * - Dynamic KJV `SHEET` + `L2C` (`original_words`/`lexicon_words`) retrieval
 * - Exact multi-turn `__ZH` conversation carry-over per debater side
 * - Real `D1 Check` (record-only), `BAR`, `LAY` (telemetry-only when `layb_resend=false`), `PIN`,
 *   multi-turn `*B` retry, and `BAR_MARK` void-striking for remaining barred moves.
 */
export async function stageSingleRound(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  roundKey: RoundKey,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error(`ROUND_${roundKey}: seats not resolved`);
  const spec = ROUND_SPECS.find(r => r.key === roundKey);
  if (!spec) throw new Error(`Unknown roundKey: ${roundKey}`);

  const seatCfg = spec.side === 'defender' ? cp.seats.defender : cp.seats.challenger;
  const isOracle = cp.arsenal?.oracle_side === spec.side;
  const initPrompts = getInitPromptsForCheckpoint(cp);
  const sysPrompt = spec.side === 'defender' ? initPrompts.dsys : initPrompts.csys;

  // Dynamic SHEET + L2C retrieval
  const priorTexts: string[] =
    roundKey === 'D1' || roundKey === 'C1'
      ? isOracle
        ? [cp.arsenal_raw?.conclusions_text || '', cp.arsenal_raw?.guards_text || '']
        : []
      : [
          cp.rounds.CR1 || '',
          cp.rounds.DR1 || '',
          cp.rounds.CR2 || '',
          cp.rounds.DR2 || '',
          cp.rounds.CR3 || '',
          cp.rounds.DR3 || '',
          cp.rounds.CR4 || '',
        ].filter(Boolean);

  const citedRefs = extractVerseRefsFromTexts(priorTexts, 150);
  let sheetRows: VerseRow[] = [];
  if (citedRefs.length > 0 && transports.db.readVersesByRefs) {
    sheetRows = await transports.db.readVersesByRefs(citedRefs);
  }
  if (!sheetRows.length) {
    sheetRows = await transports.db.readVersesForTopic(cp.request.topic, roundKey);
  }
  const sheetHead =
    roundKey === 'D1' || roundKey === 'C1'
      ? 'the KJV text of the verses your served record rows cite.'
      : 'the KJV text of every verse cited so far in this debate.';
  const verseSheetText = formatVerseSheet(
    sheetRows,
    citedRefs.map(r => `${r.book} ${r.chapter}:${r.verse}`),
    [],
    sheetHead,
  );

  // L2 Sheet on rounds D2..C4
  let l2SheetText = '';
  if (!['D1', 'C1'].includes(roundKey) && citedRefs.length > 0) {
    const keepStrongs = extractStrongsFromTexts(priorTexts);
    const [owRows, lxRows] = await Promise.all([
      transports.db.readOriginalWords ? transports.db.readOriginalWords(citedRefs) : Promise.resolve([]),
      keepStrongs.length && transports.db.readLexiconWords
        ? transports.db.readLexiconWords(keepStrongs)
        : Promise.resolve([]),
    ]);
    if (owRows.length || lxRows.length) {
      l2SheetText = formatL2Sheet(owRows, lxRows, keepStrongs);
    }
  }

  const userPrompt = buildRoundUserPrompt({
    roundKey,
    topic: cp.request.topic,
    dpos: initPrompts.dpos,
    cpos: initPrompts.cpos,
    isOracle,
    rounds: cp.rounds,
    verseSheetText,
    l2SheetText,
  });

  // Multi-turn __ZH history per side
  const hist = cp.conversation_history || { defender: [], challenger: [] };
  const sideHist = (spec.side === 'defender' ? hist.defender : hist.challenger).slice();
  const callMessages: Array<{ role: string; content: string }> = [
    { role: 'system', content: sysPrompt },
    ...sideHist,
    { role: 'user', content: userPrompt },
  ];

  const maxTok = Math.max(Number(seatCfg.max_tokens || 0), 8192);
  const res = await transports.llm.call({
    stage: `ROUND_${roundKey}`,
    seat: seatCfg.seat,
    fam: seatCfg.fam,
    model: seatCfg.api_model,
    max_tokens: maxTok,
    cache_key: `${cp.run_token}:${spec.side}:${seatCfg.seat}`,
    conv_id: `${cp.run_token}:${spec.side}:${seatCfg.seat}`,
    messages: callMessages,
  });

  const callCosts = [
    ...cp.call_costs,
    toCallCostEntry(`ROUND_${roundKey}`, seatCfg.seat, seatCfg.api_model, res),
  ];

  const finalText = res.text;
  let resendReasons: string[] = [];
  let laySuppressed = false;
  const nextSideHist = [...sideHist, { role: 'user', content: userPrompt }, { role: 'assistant', content: finalText }];

  const layCheck = runLayCheck(roundKey, finalText);
  const barCheck = runBarCheck(finalText, cp.rounds);
  const pinMisses = runPinCheck(roundKey, finalText, cp.rounds);
  const isTruncated = /\[TRUNCATED:/i.test(finalText);

  if (spec.hasGateB && !isTruncated) {
    const gate = evaluateDebaterResendGate({
      bar_pass: barCheck.pass,
      lay_flagged: layCheck.flagged,
      lay_check: layCheck,
      layb_resend: cp.flags.layb_resend,
      ply_resend: cp.flags.ply_resend,
    });
    resendReasons = [...gate.reasons, ...(pinMisses.length ? ['PIN'] : [])];
    laySuppressed = gate.lay_only_suppressed;

    if (gate.resend || pinMisses.length > 0) {
      const retryNoteParts: string[] = [];
      if (!barCheck.pass) {
        retryNoteParts.push(
          'BARRED MOVE DETECTED: remove or properly rebut each barred move from silence (' +
            barCheck.hits.map(h => h.sentence.slice(0, 120)).join('; ') +
            '). Answer positively from the KJV verses.',
        );
      }
      if (gate.reasons.includes('LAY')) {
        retryNoteParts.push('LAYER STRUCTURE: tag every substantive claim with [L1], [L2], [L3], or [L4].');
      }
      if (pinMisses.length) {
        retryNoteParts.push('PIN CHECK: ' + pinMisses.join('; '));
      }
      const fullReissueNote =
        roundKey === 'D3'
          ? "REISSUE THE COMPLETE ROUND IN FULL: include EVERY Defender LINK 1..N answer block (responding to every premise listed against the defender in [DR2]) AND the complete CHALLENGER'S UNSUPPORTED-L4 PREMISES section. Do NOT emit a partial patch or omit any LINK block."
          : roundKey === 'C3'
            ? 'REISSUE THE COMPLETE ROUND IN FULL: include EVERY Challenger LINK 1..N answer block (responding to every premise listed against the challenger in [CR3]). Do NOT emit a partial patch or omit any LINK block.'
            : `REISSUE THE COMPLETE ROUND ${roundKey} IN FULL with the violation(s) fixed. Do NOT emit a partial patch or drop existing sections.`;
      retryNoteParts.push(fullReissueNote);
      const retryUserMsg = {
        role: 'user',
        content: retryNoteParts.join('\n\n') || `Correct violations (${resendReasons.join(', ')}) in round ${roundKey} and reissue cleanly.`,
      };
      const pendingRetry: PendingRoundRetry = {
        round_key: roundKey,
        side: spec.side,
        map_key: spec.mapKey,
        next_stage: spec.nextStage,
        first_text: finalText,
        retry_user_msg: retryUserMsg,
        call_messages: callMessages,
        side_hist: sideHist,
        user_prompt: userPrompt,
        resend_reasons: resendReasons,
        lay_suppressed: laySuppressed,
        lay_check: layCheck,
        bar_check: barCheck,
        pin_misses: pinMisses,
        sheet_rows: sheetRows,
        l2_sheet_text: l2SheetText,
      };
      // Checkpoint and yield to dedicated ROUND_<key>B stage so no single invocation runs two LLM calls.
      return {
        ...cp,
        call_costs: callCosts,
        pending_round_retry: pendingRetry,
        stage_cursor: `ROUND_${roundKey}B` as StageId,
      };
    }
  }

  const rounds = { ...cp.rounds, [spec.mapKey]: finalText };
  const verseSheets = { ...cp.verse_sheets, [roundKey]: sheetRows };
  const l2Sheets = { ...(cp.l2_sheets || {}), ...(l2SheetText ? { [roundKey]: l2SheetText } : {}) };
  const roundRecords: RoundRecord[] = [
    ...cp.round_records,
    {
      round_key: roundKey,
      side: spec.side,
      text: finalText,
      retried: false,
      resend_reasons: resendReasons,
      lay_only_suppressed: laySuppressed,
      lay_check: layCheck,
      bar_check: barCheck,
      pin_check: pinMisses,
    },
  ];

  const updatedHist = {
    defender: spec.side === 'defender' ? nextSideHist : hist.defender,
    challenger: spec.side === 'challenger' ? nextSideHist : hist.challenger,
    defender_opening_user: roundKey === 'D1' ? userPrompt : hist.defender_opening_user,
    challenger_opening_user: roundKey === 'C1' ? userPrompt : hist.challenger_opening_user,
  };

  return {
    ...cp,
    rounds,
    verse_sheets: verseSheets,
    l2_sheets: l2Sheets,
    round_records: roundRecords,
    conversation_history: updatedHist,
    call_costs: callCosts,
    pending_round_retry: null,
    stage_cursor: spec.nextStage,
  };
}

export interface RetryRoundGuardResult {
  text: string;
  preserved: boolean;
  reason: string | null;
  first_links: number;
  retry_links: number;
}

const LINK_BLOCK_HEAD_RE =
  /^\s*(?:#+\s*)?(?:\*\*)?(?:(?:DEFENDER|CHALLENGER)\s+)?LINK\s+(\d+)\b/gim;
const CHAL_UNSUP_HEAD_RE = /CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i;

function countDistinctLinkBlocks(text: string): number {
  const nums = new Set<string>();
  const s = String(text || '');
  LINK_BLOCK_HEAD_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = LINK_BLOCK_HEAD_RE.exec(s)) !== null) {
    nums.add(m[1]);
  }
  return nums.size;
}

/**
 * NEW-TS2-1 (`ROUND_D3B` / `ROUND_C3B` Link-Preservation Guard):
 * Prevents a `*B` retry reply from wiping valid `LINK 1..N` answer blocks (or
 * `CHALLENGER'S UNSUPPORTED-L4 PREMISES` on `D3`) when a model answers a retry
 * note with only a partial section (Run TS2 `ODV1-mxcfzigv-32uyyl4x` `ROUND_D3B`).
 */
export function guardRetryRoundReplacement(
  roundKey: RoundKey,
  firstText: string,
  retryText: string,
): RetryRoundGuardResult {
  const first = String(firstText || '');
  const retry = String(retryText || '');
  const firstLinks = countDistinctLinkBlocks(first);
  const retryLinks = countDistinctLinkBlocks(retry);

  if (!retry.trim()) {
    return {
      text: first,
      preserved: true,
      reason: `ROUND_${roundKey}B returned empty text; preserving first draft`,
      first_links: firstLinks,
      retry_links: retryLinks,
    };
  }

  if (roundKey === 'D3') {
    const firstHasChal = CHAL_UNSUP_HEAD_RE.test(first);
    const retryHasChal = CHAL_UNSUP_HEAD_RE.test(retry);

    if (firstLinks >= 1 && retryLinks === 0 && retryHasChal) {
      const chalIdx = first.search(CHAL_UNSUP_HEAD_RE);
      const preservedLinkPrefix = (chalIdx > 0 ? first.slice(0, chalIdx) : first).trim();
      return {
        text: `${preservedLinkPrefix}\n\n${retry.trim()}`,
        preserved: true,
        reason: `ROUND_D3B omitted all ${firstLinks} Defender LINK block(s); merged preserved LINK 1..${firstLinks} from first draft with retry CHALLENGER'S UNSUPPORTED-L4 PREMISES`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }

    if (firstLinks >= 1 && (retryLinks === 0 || (firstLinks >= 2 && retryLinks < firstLinks))) {
      return {
        text: first,
        preserved: true,
        reason: `ROUND_D3B dropped Defender LINK blocks (${retryLinks}/${firstLinks}); preserving first draft for BAR.strike`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }

    if (firstHasChal && !retryHasChal) {
      const chalIdx = first.search(CHAL_UNSUP_HEAD_RE);
      const preservedChal = chalIdx >= 0 ? first.slice(chalIdx).trim() : '';
      if (preservedChal) {
        return {
          text: `${retry.trim()}\n\n${preservedChal}`,
          preserved: true,
          reason: "ROUND_D3B omitted CHALLENGER'S UNSUPPORTED-L4 PREMISES; appended preserved section from first draft",
          first_links: firstLinks,
          retry_links: retryLinks,
        };
      }
    }
  } else if (roundKey === 'C3') {
    if (firstLinks >= 1 && (retryLinks === 0 || (firstLinks >= 2 && retryLinks < firstLinks))) {
      return {
        text: first,
        preserved: true,
        reason: `ROUND_C3B dropped Challenger LINK blocks (${retryLinks}/${firstLinks}); preserving first draft for BAR.strike`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }
  }

  return {
    text: retry,
    preserved: false,
    reason: null,
    first_links: firstLinks,
    retry_links: retryLinks,
  };
}

/**
 * Dedicated checkpointed `*B` retry stage (`ROUND_D1B..ROUND_C4B`).
 * Executes ONLY the single retry LLM call, applies NEW-TS2-1 LINK preservation guard,
 * and runs post-retry `BAR.strike` so no serverless invocation ever stacks two
 * long-running LLM calls in one wall-clock budget.
 */
export async function stageSingleRoundRetry(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  roundKey: RoundKey,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error(`ROUND_${roundKey}B: seats not resolved`);
  const pending = cp.pending_round_retry;
  if (!pending || pending.round_key !== roundKey) {
    throw new Error(
      `ROUND_${roundKey}B: missing or mismatched pending_round_retry (got ${pending ? pending.round_key : 'null'})`,
    );
  }

  const seatCfg = pending.side === 'defender' ? cp.seats.defender : cp.seats.challenger;
  const maxTok = Math.max(Number(seatCfg.max_tokens || 0), 8192);
  const retryMsgs = [
    ...pending.call_messages,
    { role: 'assistant', content: pending.first_text },
    pending.retry_user_msg,
  ];

  const retryRes = await transports.llm.call({
    stage: `ROUND_${roundKey}B`,
    seat: seatCfg.seat,
    fam: seatCfg.fam,
    model: seatCfg.api_model,
    max_tokens: maxTok,
    cache_key: `${cp.run_token}:${pending.side}:${seatCfg.seat}`,
    conv_id: `${cp.run_token}:${pending.side}:${seatCfg.seat}`,
    messages: retryMsgs,
  });

  const guarded = guardRetryRoundReplacement(roundKey, pending.first_text, retryRes.text);
  if (guarded.preserved && guarded.reason) {
    console.warn(`[debate-engine-ts] ${guarded.reason}`);
  }
  let finalText = guarded.text;
  const callCosts = [
    ...cp.call_costs,
    toCallCostEntry(`ROUND_${roundKey}B`, seatCfg.seat, seatCfg.api_model, retryRes),
  ];

  // Strike any remaining unfixed barred moves after *B retry (`BAR.strike`)
  const postBar = runBarCheck(finalText, cp.rounds);
  if (!postBar.pass) {
    for (const h of postBar.hits) {
      if (h.sentence && finalText.includes(h.sentence)) {
        finalText = finalText.replace(h.sentence, BAR_MARK);
      }
    }
  }

  const hist = cp.conversation_history || { defender: [], challenger: [] };
  const nextSideHist = [
    ...pending.side_hist,
    { role: 'user', content: pending.user_prompt },
    { role: 'assistant', content: finalText },
  ];
  const updatedHist = {
    defender: pending.side === 'defender' ? nextSideHist : hist.defender,
    challenger: pending.side === 'challenger' ? nextSideHist : hist.challenger,
    defender_opening_user: roundKey === 'D1' ? pending.user_prompt : hist.defender_opening_user,
    challenger_opening_user: roundKey === 'C1' ? pending.user_prompt : hist.challenger_opening_user,
  };

  const rounds = { ...cp.rounds, [pending.map_key]: finalText };
  const verseSheets = { ...cp.verse_sheets, [roundKey]: pending.sheet_rows };
  const l2Sheets = {
    ...(cp.l2_sheets || {}),
    ...(pending.l2_sheet_text ? { [roundKey]: pending.l2_sheet_text } : {}),
  };
  const roundRecords: RoundRecord[] = [
    ...cp.round_records,
    {
      round_key: roundKey,
      side: pending.side,
      text: finalText,
      retried: true,
      resend_reasons: pending.resend_reasons,
      lay_only_suppressed: pending.lay_suppressed,
      lay_check: pending.lay_check,
      bar_check: pending.bar_check,
      pin_check: pending.pin_misses,
    },
  ];

  return {
    ...cp,
    rounds,
    verse_sheets: verseSheets,
    l2_sheets: l2Sheets,
    round_records: roundRecords,
    conversation_history: updatedHist,
    call_costs: callCosts,
    pending_round_retry: null,
    stage_cursor: pending.next_stage,
  };
}

/**
 * Legacy helper executing all 8 rounds sequentially via `stageSingleRound`
 * (and `stageSingleRoundRetry` whenever a `*B` retry stage is queued).
 */
export async function stageRoundsD1C4(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  let cur = cp;
  for (const spec of ROUND_SPECS) {
    cur = await stageSingleRound(cur, transports, spec.key);
    if (cur.stage_cursor === (`ROUND_${spec.key}B` as StageId)) {
      cur = await stageSingleRoundRetry(cur, transports, spec.key);
    }
  }
  return cur;
}

/**
 * Stage 7 (`SYNTHESIS`): calls `RS.synthesis` (`deepseek_debate`, `max_tokens >= 20000`,
 * falling back to enforcer/judge[0] only when `deepseek_debate` is absent in minimal mocks)
 * with verbatim Rev 50 `I.fref` + formatted 8-round transcript + `C4P` notes + `__SYNTH9`,
 * then runs deterministic `S-A..S-K` post-synthesis checks.
 */
export async function stageSynthesis(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const synthSeat = cp.seats?.synthesis || cp.seats?.enforcer || cp.seats?.judges[0];
  if (!synthSeat) throw new Error('SYNTHESIS: no model seat available');

  const initPrompts = getInitPromptsForCheckpoint(cp);
  const p6b = auditDefenderNewVerses({
    r1: cp.rounds.CR1,
    r2: cp.rounds.CR2,
    r3: cp.rounds.CR3,
    r4: cp.rounds.CR4,
  });
  const cr4Notes =
    p6b.rounds?.R4 && p6b.rounds.R4.new_count > 0 && p6b.audit_line
      ? `\n\n${p6b.audit_line}`
      : '';
  const userContent = buildSynthesisUserPrompt({
    topic: cp.request.topic,
    posline: initPrompts.posline,
    rounds: cp.rounds,
    cr4Notes,
  });

  const res = await transports.llm.call({
    stage: 'SYNTHESIS',
    seat: synthSeat.seat,
    fam: synthSeat.fam,
    model: synthSeat.api_model,
    max_tokens: Math.max(Number(synthSeat.max_tokens || 0), 20000),
    cache_key: `${cp.run_token}:synthesis:${synthSeat.seat}`,
    messages: [
      { role: 'system', content: initPrompts.fref },
      { role: 'user', content: userContent },
    ],
  });

  // Deterministic post-synthesis S-A..S-K checks
  const synthChecks: string[] = [];
  if (/\bunanswered\b/i.test(res.text)) {
    synthChecks.push('[AUDIT: SYNTHESIS CHECK (S-B) -- synthesis used forbidden word "unanswered" on close round.]');
  }
  if (/\b(?:DEFENDER WINS|CHALLENGER WINS|VERDICT:\s*(?:HELD|BROKEN|PARTIAL))\b/i.test(res.text)) {
    synthChecks.push('[AUDIT: SYNTHESIS CHECK (S-A) -- synthesis emitted a verdict phrase despite no-verdict rule.]');
  }

  const prevEnfState = cp.enforcer_state || {
    cec_log: [],
    jcc_log: [],
    acx_log: [],
    press_checks: [],
    m524_vq: [],
    sb_items: [],
    alt_tried: [],
    drv_removed: [],
    review_notes: [],
  };

  return {
    ...cp,
    synthesis: res.text,
    enforcer_state: {
      ...prevEnfState,
      review_notes: [...prevEnfState.review_notes, ...synthChecks],
    },
    call_costs: [
      ...cp.call_costs,
      toCallCostEntry('SYNTHESIS', synthSeat.seat, synthSeat.api_model, res),
    ],
    stage_cursor: 'GROUNDING',
  };
}

// ============================================================================
// NEW-TS1-10: Deterministic KJV Citation Scanner & 1611 Verifier
// ============================================================================

const CITATION_BOOK_PAT =
  '(?:[1-3]\\s+)?(?:Song of Solomon|Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)';

const FORWARD_CITE_RE = new RegExp(
  `\\b(${CITATION_BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?([^"\\u201c\\u201d\\n]{0,34})["\\u201c]([^"\\u201d\\n]{10,320})["\\u201d]`,
  'g',
);

const REVERSE_CITE_RE = new RegExp(
  `["\\u201c]([^"\\u201d\\n]{12,320})["\\u201d][ \\t]*\\**[ \\t]*(?:\\(\\s*|[-\\u2013\\u2014]+[ \\t]*\\**[ \\t]*)(${CITATION_BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?`,
  'g',
);

const NON_VERSE_LINE_HEAD_RE =
  /^\s*(?:[-*\u2022>]|\d+[.)])?\s*[*_`]*\s*(?:\[L[24]\]|STEP\s*:|ASSUMES\s*:|MEANS\s*:|RULING\b|CLAIM\s*:|DECIDES\b|PREMISE\s+COUNT\s*:|GAPS\s+LEFT\s+OPEN)/i;

const NON_VERSE_GAP_RE =
  /\b(?:means|meaning|gloss|lexicon|strong(?:'s|\u2019s)?|step|assumes|implies|argues|claims|says|asks|shows|proves|rebuts|[GH]0*\d{2,5})\b/i;

function isValidCiteGap(gap: string): boolean {
  if (NON_VERSE_GAP_RE.test(gap)) return false;
  const cleaned = String(gap || '')
    .replace(/\[(?:KJV|L[13])\]|\(KJV\)|\bKJV\b/gi, '')
    .replace(/\([^()\n]{1,20}\)/g, '')
    .replace(/\bmargin\b/gi, '');
  return /^[\s*_\])>:,;\u2013\u2014-]*(?:['\u2019]s)?[\s*_(]*$/.test(cleaned);
}

function stripNonVerseLineTail(line: string): string {
  // Truncate trailing non-verse analytical segments (`-- MEANS:`, `-- STEP:`, `-- ASSUMES:`, `[L2]`, `[L4]`)
  // EXCEPT when a line begins with `[L1]`, `[L3]`, `ROWS GIVE:`, or `PRESSED WITH:` where we still strip trailing `[L2]`/`[L4]`/`-- MEANS:`.
  let s = String(line || '');
  s = s.replace(/\s*(?:--|\u2014)\s*(?:MEANS|STEP|ASSUMES|DECIDES|FAILS|WHY\s+IT\s+FAILS)\s*:[\s\S]*$/i, '');
  s = s.replace(/\[L2\][\s\S]*?(?=\[L[13]\]|$)/gi, ' ');
  s = s.replace(/\[L4\][\s\S]*?(?=\[L[13]\]|$)/gi, ' ');
  return s;
}

function foldKjvCitation(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripKjvMarginNotes(s: unknown): string {
  return String(s == null ? '' : s).replace(/\[[^\]]*:[^\]]*\]/g, ' ');
}

function unGlossQuoteAgainstKjv(quote: string, citedKjv: string): string {
  const cv = ` ${foldKjvCitation(stripKjvMarginNotes(citedKjv))} `;
  return String(quote || '').replace(/\[([^\]]*)\]|\(([^)]*)\)/g, (_all, a, b) => {
    const inner = foldKjvCitation(a !== undefined ? a : b);
    return inner && cv.includes(` ${inner} `) ? ` ${inner} ` : ' ';
  });
}

function matchesKjvContiguousOrMargin(
  quote: string,
  citedKjv: string,
): 'MATCHES' | 'MATCHES (MARGIN)' | 'WORDING DIFFERS' {
  if (!citedKjv) return 'WORDING DIFFERS';
  const baseNoMargin = stripKjvMarginNotes(citedKjv);
  const quoteNoMargin = stripKjvMarginNotes(quote);
  const cv = ` ${foldKjvCitation(baseNoMargin)} `;
  const rawSegs = String(quoteNoMargin || '')
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjvCitation(unGlossQuoteAgainstKjv(seg, citedKjv)))
    .filter(Boolean);
  if (rawSegs.length === 0) return 'WORDING DIFFERS';

  const checkInOrder = (haystack: string, segs: string[]): boolean => {
    let pos = 0;
    for (const seg of segs) {
      const idx = haystack.indexOf(` ${seg} `, pos);
      if (idx < 0) return false;
      pos = idx + seg.length + 1;
    }
    return true;
  };

  if (checkInOrder(cv, rawSegs)) return 'MATCHES';

  // Fallback: check 1611 margin annotations `[key: alt]` (matches Quote Compare `inMargin`)
  const marginSegs = String(quote || '')
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjvCitation(seg))
    .filter(Boolean);
  for (const mm of String(citedKjv).matchAll(/\[([^\]:]*):([^\]]*)\]/g)) {
    const keyPart = mm[1];
    const altRaw = mm[2];
    const altClean = altRaw.replace(/^\s*(?:or|Heb|Gr|Chald|that is)\b[.,:]*\s*/i, '');
    if (
      checkInOrder(` ${foldKjvCitation(`${keyPart} ${altRaw}`)} `, marginSegs) ||
      checkInOrder(` ${foldKjvCitation(altRaw)} `, marginSegs) ||
      checkInOrder(` ${foldKjvCitation(altClean)} `, marginSegs)
    ) {
      return 'MATCHES (MARGIN)';
    }
    const kf = foldKjvCitation(keyPart);
    if (kf && cv.includes(` ${kf} `)) {
      const swapped = cv.replace(` ${kf} `, ` ${foldKjvCitation(altClean)} `);
      if (checkInOrder(swapped, marginSegs)) return 'MATCHES (MARGIN)';
    }
  }
  return 'WORDING DIFFERS';
}

export interface CitationScanAndVerifyResult {
  checked: number;
  matches: number;
  mismatches: number;
  not_checked: number;
  unique_refs_cited: number;
  unique_refs_checked: number;
  items: Array<Record<string, unknown>>;
  citation_block: string;
}

/**
 * Pure deterministic KJV citation scanner & 1611 verifier (`NEW-TS1-10`):
 * - Restricts quote scanning to `[L1]`/`[L3]` / `ROWS GIVE:` / `PRESSED WITH:` verse quotes,
 *   skipping `[L2]` lexicon glosses, `[L4]` inferences, and `STEP:`/`ASSUMES:`/`MEANS:` prose.
 * - Handles 1611 margin annotations (`[Heb. ...]`), italic brackets, and ellipsis-split fragments.
 * - Computes `not_checked` over unique cited refs (never `citedRefs.length - totalQuoteInstances`).
 * - Formats a clean `citation_block` for both neutral judge prompts and `debate_results`.
 */
export function scanAndVerifyCitations(
  rounds: DebateCheckpoint['rounds'],
  kjvRows: VerseRow[],
  citedRefs: VerseRef[],
  defenderNewVersesAudit?: string | null,
): CitationScanAndVerifyResult {
  const kjvMap = new Map<string, string>();
  for (const r of kjvRows || []) {
    const book = String(r.book || '').trim().replace(/^Psalm\b/i, 'Psalms');
    kjvMap.set(`${book} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text || ''));
  }

  const getKjvRange = (book: string, ch: number, v1: number, v2: number): string => {
    const parts: string[] = [];
    const end = v2 >= v1 ? Math.min(v1 + 11, v2) : v1;
    for (let v = v1; v <= end; v++) {
      const t = kjvMap.get(`${book} ${ch}:${v}`.toLowerCase());
      if (t) parts.push(t);
    }
    return parts.join(' ');
  };

  const roundEntries: Array<{ side: string; round: string; text: string }> = [
    { side: 'DEFENDER', round: 'CR1', text: rounds.CR1 || '' },
    { side: 'CHALLENGER', round: 'DR1', text: rounds.DR1 || '' },
    { side: 'DEFENDER', round: 'CR2', text: rounds.CR2 || '' },
    { side: 'CHALLENGER', round: 'DR2', text: rounds.DR2 || '' },
    { side: 'DEFENDER', round: 'CR3', text: rounds.CR3 || '' },
    { side: 'CHALLENGER', round: 'DR3', text: rounds.DR3 || '' },
    { side: 'DEFENDER', round: 'CR4', text: rounds.CR4 || '' },
    { side: 'CHALLENGER', round: 'DR4', text: rounds.DR4 || '' },
  ];

  const items: Array<Record<string, unknown>> = [];
  const checkedRefKeys = new Set<string>();
  const seenPairs = new Set<string>();
  let checked = 0;
  let matches = 0;

  for (const re of roundEntries) {
    if (!re.text.trim()) continue;
    for (const rawLine of re.text.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      if (NON_VERSE_LINE_HEAD_RE.test(trimmed)) continue;

      const isExplicitVerseLine =
        /\[L[13]\]|\b(?:ROWS\s+GIVE|PRESSED\s+WITH)\s*:/i.test(trimmed);
      // Skip lines whose sole layer tag is [L2] or [L4] without [L1]/[L3]/ROWS GIVE/PRESSED WITH
      if (!isExplicitVerseLine && /\[L[24]\]/i.test(trimmed)) continue;

      const scanLine = stripNonVerseLineTail(trimmed);
      if (!scanLine.trim()) continue;

      FORWARD_CITE_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = FORWARD_CITE_RE.exec(scanLine)) !== null) {
        const gap = m[5] || '';
        if (!isValidCiteGap(gap)) continue;
        const book = m[1].trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ');
        const ch = Number(m[2]);
        const v1 = Number(m[3]);
        const v2 = m[4] ? Number(m[4]) : v1;
        const quote = m[6].trim();
        const ref = `${book} ${ch}:${v1}${v2 > v1 ? `-${v2}` : ''}`;
        const kjv = getKjvRange(book, ch, v1, v2);
        if (!kjv) continue;

        const dedup = `${re.round}|${ref.toLowerCase()}|${foldKjvCitation(quote).slice(0, 60)}`;
        if (seenPairs.has(dedup)) continue;
        seenPairs.add(dedup);

        checked++;
        for (let v = v1; v <= Math.min(v1 + 11, v2); v++) {
          checkedRefKeys.add(`${book} ${ch}:${v}`.toLowerCase());
        }
        const status = matchesKjvContiguousOrMargin(quote, kjv);
        if (status.startsWith('MATCHES')) matches++;
        items.push({
          side: re.side,
          round: re.round,
          ref,
          quote: quote.slice(0, 160),
          status,
        });
      }

      if (isExplicitVerseLine) {
        REVERSE_CITE_RE.lastIndex = 0;
        while ((m = REVERSE_CITE_RE.exec(scanLine)) !== null) {
          const quote = m[1].trim();
          const book = m[2].trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ');
          const ch = Number(m[3]);
          const v1 = Number(m[4]);
          const v2 = m[5] ? Number(m[5]) : v1;
          const ref = `${book} ${ch}:${v1}${v2 > v1 ? `-${v2}` : ''}`;
          const kjv = getKjvRange(book, ch, v1, v2);
          if (!kjv) continue;

          const dedup = `${re.round}|${ref.toLowerCase()}|${foldKjvCitation(quote).slice(0, 60)}`;
          if (seenPairs.has(dedup)) continue;
          seenPairs.add(dedup);

          checked++;
          for (let v = v1; v <= Math.min(v1 + 11, v2); v++) {
            checkedRefKeys.add(`${book} ${ch}:${v}`.toLowerCase());
          }
          const status = matchesKjvContiguousOrMargin(quote, kjv);
          if (status.startsWith('MATCHES')) matches++;
          items.push({
            side: re.side,
            round: re.round,
            ref,
            quote: quote.slice(0, 160),
            status,
          });
        }
      }
    }
  }

  const uniqueCitedKeys = new Set(
    (citedRefs || []).map(r => `${String(r.book).replace(/^Psalm\b/i, 'Psalms')} ${r.chapter}:${r.verse}`.toLowerCase()),
  );
  let notChecked = 0;
  for (const k of uniqueCitedKeys) {
    if (!checkedRefKeys.has(k)) notChecked++;
  }
  const mismatches = checked - matches;
  const mismatchItems = items.filter(it => !String(it.status || '').startsWith('MATCHES'));
  const blockLines: string[] = [
    `KJV CITATION CHECK (1611 KJV): ${checked} verse quote(s) checked (${matches} match(es), ${mismatches} wording difference(s), ${notChecked} of ${uniqueCitedKeys.size} cited verse(s) cited by reference only without quote-check).`,
  ];
  if (mismatchItems.length > 0) {
    blockLines.push('WORDING DIFFERENCES:');
    for (const mi of mismatchItems.slice(0, 25)) {
      blockLines.push(
        `- [${String(mi.side)} ${String(mi.round)}] ${String(mi.ref)}: ${String(mi.status)} -- "${String(mi.quote)}"`,
      );
    }
  } else {
    blockLines.push('WORDING DIFFERENCES: (none)');
  }
  if (defenderNewVersesAudit && defenderNewVersesAudit.trim()) {
    blockLines.push(defenderNewVersesAudit.trim());
  }

  return {
    checked,
    matches,
    mismatches,
    not_checked: notChecked,
    unique_refs_cited: uniqueCitedKeys.size,
    unique_refs_checked: checkedRefKeys.size,
    items,
    citation_block: blockLines.join('\n'),
  };
}

/**
 * Stage 8 (`GROUNDING`): runs full deterministic KJV citation scan + `kjv_verses` verification
 * (`NEW-TS1-10`: `[L1]`/`[L3]`-only quote extraction, 1611 margin/ellipsis support, unique
 * `not_checked`, and `citation_block`), `P6b` defender new-verse audit, `L2C` CR4/DR4
 * verse-binding audit, and live L2 `original_words`/`lexicon_words`/`L2 Counts` verification.
 */
export async function stageGrounding(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const p6b = auditDefenderNewVerses({
    r1: cp.rounds.CR1,
    r2: cp.rounds.CR2,
    r3: cp.rounds.CR3,
    r4: cp.rounds.CR4,
  });

  const allTexts = [
    cp.rounds.CR1 || '',
    cp.rounds.DR1 || '',
    cp.rounds.CR2 || '',
    cp.rounds.DR2 || '',
    cp.rounds.CR3 || '',
    cp.rounds.DR3 || '',
    cp.rounds.CR4 || '',
    cp.rounds.DR4 || '',
    cp.synthesis || '',
  ];
  const citedRefs = extractVerseRefsFromTexts(allTexts, 200);
  const strongs = extractStrongsFromTexts(allTexts);

  const l2Cr4 = auditL2VerseBinding(cp.rounds.CR4 || '');
  const l2Dr4 = auditL2VerseBinding(cp.rounds.DR4 || '');

  let kjvRows: VerseRow[] = [];
  let owRows: Array<Record<string, unknown>> = [];
  let lxRows: Array<Record<string, unknown>> = [];
  let strongCountsRows: Array<Record<string, unknown>> = [];

  if (transports?.db) {
    const [kjv, ow, lx, sc] = await Promise.all([
      citedRefs.length && transports.db.readVersesByRefs
        ? transports.db.readVersesByRefs(citedRefs).catch(() => [])
        : Promise.resolve([]),
      citedRefs.length && transports.db.readOriginalWords
        ? transports.db.readOriginalWords(citedRefs).catch(() => [])
        : Promise.resolve([]),
      strongs.length && transports.db.readLexiconWords
        ? transports.db.readLexiconWords(strongs).catch(() => [])
        : Promise.resolve([]),
      strongs.length && transports.db.readStrongCounts
        ? transports.db.readStrongCounts(strongs).catch(() => [])
        : Promise.resolve([]),
    ]);
    kjvRows = kjv;
    owRows = ow;
    lxRows = lx;
    strongCountsRows = sc;
  }

  const cite = scanAndVerifyCitations(cp.rounds, kjvRows, citedRefs, p6b.audit_line);
  const l2WordsChecked = owRows.length + lxRows.length + l2Cr4.total_l2_tags + l2Dr4.total_l2_tags;

  return {
    ...cp,
    grounding_summary: {
      citations_found: Math.max(p6b.unique_total, citedRefs.length),
      defender_new_verses_audit: p6b.audit_line,
      l2_words_checked: l2WordsChecked,
    },
    grounding_full: {
      checked: cite.checked,
      matches: cite.matches,
      not_checked: cite.not_checked,
      items: cite.items,
      l2: {
        words_fetched: owRows.length,
        lexicon_fetched: lxRows.length,
        counts_checked: strongCountsRows.length,
        unbound_cr4: l2Cr4.unbound_count,
        unbound_dr4: l2Dr4.unbound_count,
      },
      citation_check: {
        checked: cite.checked,
        matches: cite.matches,
        mismatches: cite.mismatches,
        not_checked: cite.not_checked,
        unique_refs_cited: cite.unique_refs_cited,
        unique_refs_checked: cite.unique_refs_checked,
        defender_new_verses_audit: p6b.audit_line,
        l2_words_checked: l2WordsChecked,
        citation_block: cite.citation_block,
      },
    },
    stage_cursor: 'PRE_PANEL_ENFORCERS',
  };
}

// ============================================================================
// PRE-PANEL ENFORCERS (CLOSE ENFORCER DUAL-FAMILY + ASSUME/PRESS CHECK)
// ============================================================================

function harvestCloseEnforcerCandidates(
  rounds: DebateCheckpoint['rounds'],
): CloseEnforcerCandidate[] {
  const cands: CloseEnforcerCandidate[] = [];
  let seq = 0;
  // Harvest OPPONENT'S CONTRADICTIONS lines from DR4 (cecOracle)
  const dr4 = String(rounds.DR4 || '');
  const ocMatch = dr4.match(/OPPONENT'S CONTRADICTIONS[\s\S]{0,4000}/i);
  if (ocMatch) {
    const lineRe = /EARLIER\s*\[((?:CR|DR)[1-3])\]\s*["\u201c]([^"\u201d]{8,240})["\u201d][\s\S]{0,120}CLOSING\s*\[((?:CR|DR)4)\]\s*["\u201c]([^"\u201d]{8,240})["\u201d]/gi;
    let m: RegExpExecArray | null;
    while ((m = lineRe.exec(ocMatch[0])) !== null) {
      const er = m[1].toUpperCase();
      const side: 'DEFENDER' | 'CHALLENGER' = er.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER';
      cands.push({
        id: 'J' + ++seq,
        side,
        kind: 'LINK',
        n: '1',
        earlier_round: er,
        earlier_q: m[2].trim(),
        closing_round: m[3].toUpperCase(),
        closing_q: m[4].trim(),
        by: 'opponent contradiction list',
      });
    }
  }
  return cands;
}

interface ParsedCloseConLine {
  id: string;
  side: 'DEFENDER' | 'CHALLENGER';
  link: string;
  status: 'CONFIRMED' | 'REVERSED' | 'NOT A CONTRADICTION';
  earlier_round: string;
  earlier_q: string;
  closing_round: string;
  closing_q: string;
  note: string;
  raw_line: string;
}

function parseCloseEnforcerReply(text: string): ParsedCloseConLine[] {
  const out: ParsedCloseConLine[] = [];
  const lines = String(text || '').split(/\r?\n/);
  const re =
    /^CLOSE-CONTRADICTION:\s*(\S+)\s*--\s*(DEFENDER|CHALLENGER)\s*--\s*LINK\s+([A-Za-z0-9.: -]+?)\s*--\s*(CONFIRMED|REVERSED READING|REVERSED|NOT A CONTRADICTION)\s*--\s*EARLIER\s*\[([^\]]+)\]\s*["\u201c]([\s\S]*?)["\u201d]\s*--\s*CLOSING\s*\[([^\]]+)\]\s*["\u201c]([\s\S]*?)["\u201d](?:\s*--\s*([\s\S]*))?$/i;
  for (const ln of lines) {
    const t = ln.trim();
    const m = t.match(re);
    if (!m) continue;
    const rawSt = m[4].toUpperCase();
    const status = rawSt.startsWith('REVERSED')
      ? 'REVERSED'
      : rawSt === 'CONFIRMED'
        ? 'CONFIRMED'
        : 'NOT A CONTRADICTION';
    out.push({
      id: m[1],
      side: m[2].toUpperCase() as 'DEFENDER' | 'CHALLENGER',
      link: m[3].trim(),
      status,
      earlier_round: m[5].trim().toUpperCase(),
      earlier_q: m[6].trim(),
      closing_round: m[7].trim().toUpperCase(),
      closing_q: m[8].trim(),
      note: (m[9] || '').trim(),
      raw_line: t,
    });
  }
  return out;
}

export interface ParsedAssumeFact {
  side: 'DEFENDER' | 'CHALLENGER';
  premise_num: number;
  fact_num: number;
  fact: string;
  status: 'STATED' | 'NOT STATED' | 'INFERRED ACT';
  reason: string;
  raw_line: string;
}

export function parseAssumeAndPressReply(
  replyText: string,
  finishReason: string | null | undefined,
): {
  both_not_stated: Array<{ side: 'DEFENDER' | 'CHALLENGER'; premise_num: number; fact: string; names?: string[] }>;
  assume_facts: ParsedAssumeFact[];
  press_checks: Array<Record<string, unknown>>;
} {
  const bns: Array<{ side: 'DEFENDER' | 'CHALLENGER'; premise_num: number; fact: string; names?: string[] }> = [];
  const assumeFacts: ParsedAssumeFact[] = [];
  const pressChecks: Array<Record<string, unknown>> = [];
  const lines = String(replyText || '').split(/\r?\n/);

  const acRe =
    /^ASSUME-CHECK:\s*(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s*--\s*FACT\s+(\d+)\s*["\u201c]([\s\S]*?)["\u201d]\s*--\s*(STATED|NOT STATED|INFERRED ACT)\s*--([\s\S]*)$/i;
  const pcRe =
    /^PRESS-CHECK:\s*(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s*--\s*([^-]+?)\s*--\s*(FOOTED|NOT FOOTED)\s*--([\s\S]*)$/i;

  for (const ln of lines) {
    const t = ln.trim();
    const am = t.match(acRe);
    if (am) {
      const side = am[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER';
      const premise_num = Number(am[2]);
      const fact_num = Number(am[3]);
      const fact = am[4].trim();
      const status = am[5].toUpperCase() as 'STATED' | 'NOT STATED' | 'INFERRED ACT';
      const reason = am[6].trim();
      assumeFacts.push({
        side,
        premise_num,
        fact_num,
        fact,
        status,
        reason,
        raw_line: t,
      });
      if (status === 'NOT STATED') {
        const names = [...new Set((fact.match(/\b[A-Z][a-z]{2,}\b/g) || []))];
        bns.push({
          side,
          premise_num,
          fact,
          names,
        });
      }
      continue;
    }
    const pm = t.match(pcRe);
    if (pm) {
      pressChecks.push({
        side: pm[1].toUpperCase(),
        premise_num: Number(pm[2]),
        ref: pm[3].trim(),
        status: finishReason === 'length' ? 'NO READ' : pm[4].toUpperCase(),
        reason: pm[5].trim(),
      });
    }
  }
  return { both_not_stated: bns, assume_facts: assumeFacts, press_checks: pressChecks };
}

export interface SynthesisEnforcerItem {
  id: string;
  side: 'DEFENDER' | 'CHALLENGER';
  verb: string;
  sentence: string;
  own_give_ground: string;
}

const SYN_GIVE_GROUND_RE =
  /\b(defender|challenger)\b[^.;:]{0,60}?\b(withdr(?:ew|awn|aws)|conced(?:ed|es)|grant(?:ed|s)|dropp?(?:ed|s)|narrow(?:ed|s))\b/i;

const OWN_GIVE_GROUND_RE =
  /\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+)?(?:withdraw|concede|grant|drop|narrow)\b|\b(?:LINK\s+\d+\s*:\s*CONCEDED|NARROWED\s+TO)\b/i;

/**
 * Pure deterministic `E-SYN` synthesis give-ground claim extractor (matches live Rev 49 `LIB[3156]`,
 * `pkgACT ASK 275`): harvests up to 20 synthesis sentences attributing a withdrawal/concession/
 * grant/drop/narrowing to either side alongside that side's own give-ground sentences from the rounds.
 */
export function extractSynthesisGiveGroundClaims(
  synthesisText: string | null | undefined,
  rounds: DebateCheckpoint['rounds'],
): SynthesisEnforcerItem[] {
  const sy = String(synthesisText || '').trim();
  if (!sy) return [];

  const ownSideLines = (keys: Array<keyof DebateCheckpoint['rounds']>): string => {
    const hits: string[] = [];
    for (const k of keys) {
      const t = String(rounds[k] || '');
      for (const ln of t.split(/\r?\n/)) {
        const c = ln.replace(/[*_`]+/g, '').trim();
        if (c.length >= 12 && OWN_GIVE_GROUND_RE.test(c)) {
          hits.push(`[${String(k)}] ${c.slice(0, 260)}`);
          if (hits.length >= 12) return hits.join('\n');
        }
      }
    }
    return hits.join('\n') || '(none found)';
  };

  const ownDef = ownSideLines(['CR1', 'CR2', 'CR3', 'CR4']);
  const ownChal = ownSideLines(['DR1', 'DR2', 'DR3', 'DR4']);

  const out: SynthesisEnforcerItem[] = [];
  let si = 0;
  for (const sRaw of sy.split(/\n|(?<=[.!?])\s+(?=[A-Z*_"\u201c])/)) {
    const s = sRaw.trim();
    if (!s) continue;
    const m = s.match(SYN_GIVE_GROUND_RE);
    if (!m || m.index === undefined) continue;
    if (/\b(?:no|not|never|neither)\b/i.test(s.slice(0, m.index + m[0].length))) continue;

    // pkgACT ASK 275: nearest non-possessive side word owns the give-ground verb
    const pv = s.slice(m.index, m.index + m[0].length - m[2].length);
    const sw = [...pv.matchAll(/\b(defender|challenger)\b(['\u2019]s\b)?/gi)].filter(
      z => !z[2] || !pv.slice((z.index ?? 0) + z[0].length).trim(),
    );
    const sideWord = sw.length ? sw[sw.length - 1][1] : m[1];
    const side: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(sideWord) ? 'DEFENDER' : 'CHALLENGER';

    si++;
    if (si > 20) break;
    out.push({
      id: `Y${si}.1`,
      side,
      verb: m[2].toLowerCase(),
      sentence: s.slice(0, 700),
      own_give_ground: side === 'DEFENDER' ? ownDef : ownChal,
    });
  }
  return out;
}

const E_SYN_RULES =
  'RULE E-SYN (a sentence of the post-debate synthesis claiming a side withdrew, conceded, granted, dropped, or narrowed something). ' +
  'Compare THE SENTENCE against THAT SIDE\'S OWN SENTENCES THAT GIVE GROUND. ' +
  'AGREE with RIGHT: TRUE when that side\'s own sentences in the record actually give that ground; ' +
  'DISAGREE with RIGHT: OVERSTATED when the synthesis overstates or invents a concession/withdrawal not made by that side. ' +
  'Reply with exactly one line per answer id:\n' +
  'ENFORCER: <id> -- AGREE | DISAGREE | NO ANSWER -- RIGHT: TRUE | OVERSTATED -- <one sentence quoting the deciding words>';

/**
 * Stage 9 (`PRE_PANEL_ENFORCERS`): runs dual-family `Close Enforcer` (`enforcer` + `enforcer2`,
 * `pkgTWC` 2-of-2 consensus, Check C `BUG-45606-3`, `REV48-NEW45733-1 Part 1`, `NEW-TS1-3`
 * cache-keyed per-family sequential `def -> chal` warming), `Assume Check` (`REV50-1a/1b` +
 * `E-PRESS` + `NEW-TS1-9` per-fact `E-ASSUME` log rows), and neutral `E-SYN` Synthesis Enforcer
 * (`NEW-TS1-8`, `seat_role: 'synthesis'`) concurrently via `Promise.all`.
 */
export async function stagePrePanelEnforcers(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const enfSeat = cp.seats?.enforcer;
  const cecGate = evaluateCloseEnforcerGate({
    close_enforcer_llm: cp.flags.close_enforcer_llm,
    run_token: cp.run_token,
  });

  const acxBuild = runAssumeCheckBuild({
    init_seats: { run_token: cp.run_token },
    resolve_seats: { enforcer: enfSeat ? { api_model: enfSeat.api_model, max_tokens: enfSeat.max_tokens } : null },
    rounds: {
      gr1: cp.rounds.DR1,
      gr2: cp.rounds.DR2,
      dr3: cp.rounds.DR3,
      cr1: cp.rounds.CR1,
      cr2: cp.rounds.CR2,
      cr3: cp.rounds.CR3,
    },
  })[0];

  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const prevState = cp.enforcer_state || {
    cec_log: [],
    jcc_log: [],
    acx_log: [],
    press_checks: [],
    m524_vq: [],
    sb_items: [],
    alt_tried: [],
    drv_removed: [],
    review_notes: [],
  };
  const cecLog: EnforcerLogEntry[] = [...prevState.cec_log];
  const acxLog: EnforcerLogEntry[] = [...prevState.acx_log];
  const synClaims = extractSynthesisGiveGroundClaims(cp.synthesis, cp.rounds);

  const [cecResult, acxResult, synLogs] = await Promise.all([
    (async () => {
      if (cecGate.cec_skip || !enfSeat) {
        const rec = buildCloseEnforcerSkippedRecord(
          cp.run_token,
          cecGate.cec_skip ? cecGate.why : 'no enforcer seat configured',
        );
        for (const l of rec.cec_log) {
          const row: EnforcerLogEntry = {
            run_token: cp.run_token,
            seat: 'close enforcer',
            kind: 'enforcer_check',
            rule: l.rule,
            item: l.item,
            cure_status: l.cure_status,
            cure_reason: l.cure_reason,
          };
          newLogs.push(row);
          cecLog.push(row);
        }
        return rec.cec;
      }

      const enfSeat2 = cp.seats?.enforcer2 || null;
      const copy2Seat = enfSeat2 || enfSeat;
      const cands = harvestCloseEnforcerCandidates(cp.rounds);
      const defMsgs = buildCloseEnforcerMessages({
        side: 'DEFENDER',
        rounds: cp.rounds,
        candidates: cands.filter(c => c.side === 'DEFENDER'),
      });
      const chalMsgs = buildCloseEnforcerMessages({
        side: 'CHALLENGER',
        rounds: cp.rounds,
        candidates: cands.filter(c => c.side === 'CHALLENGER'),
      });

      // REV48-NEW45733-1 Part 3 + NEW-TS1-3: run copy1 & copy2 concurrently across families,
      // and sequentially `def -> chal` within each family with stable cache_key/conv_id
      // (`x-grok-conv-id` & `prompt_cache_key`) so `chal` hits the warmed prefix cache.
      const hasChalClose = Boolean(String(cp.rounds.DR4 || '').trim());
      const runFamilyClose = async (
        seatCfg: typeof enfSeat,
        isCopy2: boolean,
        temp: number,
      ) => {
        const tag = isCopy2 ? 'close_enforcer_c2' : 'close_enforcer';
        const cacheKey = `${cp.run_token}:${tag}:${seatCfg.seat}`;
        const maxTok = Math.max(Number(seatCfg.max_tokens || 0), 16000);
        const rDef = await transports.llm.call({
          stage: isCopy2 ? 'CLOSE_ENFORCER_COPY2' : 'CLOSE_ENFORCER',
          seat: seatCfg.seat,
          fam: seatCfg.fam,
          model: seatCfg.api_model,
          max_tokens: maxTok,
          temperature: temp,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: defMsgs,
        });
        const rChal = hasChalClose
          ? await transports.llm.call({
              stage: isCopy2 ? 'CLOSE_ENFORCER_CHAL_COPY2' : 'CLOSE_ENFORCER_CHAL',
              seat: seatCfg.seat,
              fam: seatCfg.fam,
              model: seatCfg.api_model,
              max_tokens: maxTok,
              temperature: temp,
              cache_key: cacheKey,
              conv_id: cacheKey,
              messages: chalMsgs,
            })
          : null;
        return { rDef, rChal };
      };

      const [fam1, fam2] = await Promise.all([
        runFamilyClose(enfSeat, false, 0),
        runFamilyClose(copy2Seat, true, enfSeat2 ? 0 : 0.6),
      ]);
      const rDef1 = fam1.rDef;
      const rChal1 = fam1.rChal;
      const rDef2 = fam2.rDef;
      const rChal2 = fam2.rChal;

      newCosts.push(
        toCallCostEntry('CLOSE_ENFORCER', enfSeat.seat, enfSeat.api_model, rDef1),
        toCallCostEntry('CLOSE_ENFORCER_COPY2', copy2Seat.seat, copy2Seat.api_model, rDef2),
      );
      if (rChal1) newCosts.push(toCallCostEntry('CLOSE_ENFORCER_CHAL', enfSeat.seat, enfSeat.api_model, rChal1));
      if (rChal2) newCosts.push(toCallCostEntry('CLOSE_ENFORCER_CHAL_COPY2', copy2Seat.seat, copy2Seat.api_model, rChal2));

      // Parse + Check C (BUG-45606-3) + REV48 Part 1 (VERSE -> REVERSED) + pkgTWC 2-of-2 consensus
      const filterAndRoute = (parsed: ParsedCloseConLine[]) => {
        const routed = routeVerseConfirmedToReversed(
          parsed.map(p => ({
            id: p.id,
            side: p.side,
            status: p.status,
            earlier_round: p.earlier_round,
            earlier_q: p.earlier_q,
            closing_q: p.closing_q,
            note: p.note,
          })),
          cands,
          { rounds: cp.rounds },
        );
        return parsed.map((p, idx) => {
          let st = routed[idx]?.status || p.status;
          let note = routed[idx]?.note || p.note;
          if (st === 'CONFIRMED') {
            const priorRounds =
              p.side === 'DEFENDER'
                ? [cp.rounds.CR2 || '', cp.rounds.CR3 || '']
                : [cp.rounds.DR2 || '', cp.rounds.DR3 || ''];
            const chkC = checkCloseClaimInPriorRounds(p.closing_q, priorRounds, {
              earlierRound: p.earlier_round,
              earlierQuote: p.earlier_q,
            });
            if (chkC.prior) {
              st = 'NOT A CONTRADICTION';
              note = `${note} (${chkC.verdict_note})`.trim();
            }
          }
          return { ...p, status: st, note };
        });
      };

      const copy1All = filterAndRoute([
        ...parseCloseEnforcerReply(rDef1.text),
        ...(rChal1 ? parseCloseEnforcerReply(rChal1.text) : []),
      ]);
      const copy2All = filterAndRoute([
        ...parseCloseEnforcerReply(rDef2.text),
        ...(rChal2 ? parseCloseEnforcerReply(rChal2.text) : []),
      ]);

      // pkgTWC 2-of-2 consensus
      const confirmed: unknown[] = [];
      const reversed: unknown[] = [];
      for (const r1 of copy1All) {
        if (r1.status === 'CONFIRMED') {
          const match2 = copy2All.find(
            r2 => r2.status === 'CONFIRMED' && r2.side === r1.side && r2.link === r1.link,
          );
          if (match2) confirmed.push(r1);
        } else if (r1.status === 'REVERSED') {
          const match2 = copy2All.find(
            r2 => (r2.status === 'REVERSED' || r2.status === 'CONFIRMED') && r2.id === r1.id && r2.side === r1.side,
          );
          if (match2) reversed.push(r1);
        }
      }

      for (const row of [...copy1All, ...copy2All]) {
        const entry: EnforcerLogEntry = {
          run_token: cp.run_token,
          seat: 'close enforcer',
          kind: 'enforcer_check',
          rule: 'E-CLOSECON',
          item: `${row.side} ${row.id} LINK ${row.link}`,
          response_line: row.raw_line,
          cure_status: String(row.status),
          cure_reason: row.note,
        };
        cecLog.push(entry);
        newLogs.push(entry);
      }

      return {
        skipped: false,
        why: '',
        confirmed,
        reversed,
        rows: [rDef1.text, rDef2.text, ...(rChal1 ? [rChal1.text] : []), ...(rChal2 ? [rChal2.text] : [])],
        no_answer: [],
        errors: [],
        model: enfSeat.api_model,
        model2: copy2Seat.api_model,
      };
    })(),
    (async () => {
      if (acxBuild.acx_skip || !enfSeat) {
        return {
          skipped: true,
          advisory_only: !cp.flags.assume_enforce,
          both_not_stated: [],
          press_checks: [],
          m524_vq: [],
        };
      }
      const acxCacheKey = `${cp.run_token}:assume_check:${enfSeat.seat}`;
      const r = await transports.llm.call({
        stage: 'ASSUME_CHECK',
        seat: enfSeat.seat,
        fam: enfSeat.fam,
        model: enfSeat.api_model,
        max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 8000),
        temperature: 0,
        cache_key: acxCacheKey,
        conv_id: acxCacheKey,
        messages: acxBuild.body.messages,
      });
      newCosts.push(toCallCostEntry('ASSUME_CHECK', enfSeat.seat, enfSeat.api_model, r));

      const parsed = parseAssumeAndPressReply(r.text, r.normalized_finish_reason || r.finish_reason);
      // NEW-TS1-9 part 2: emit 1 E-ASSUME row per parsed fact (STATED / NOT STATED / INFERRED ACT)
      if (parsed.assume_facts.length > 0) {
        parsed.assume_facts.forEach((af, idx) => {
          const acxEntry: EnforcerLogEntry = {
            run_token: cp.run_token,
            seat: 'assumption check',
            kind: 'enforcer_check',
            rule: 'E-ASSUME',
            item: `${af.side} P${af.premise_num} F${af.fact_num}`,
            flagged_line: af.fact,
            response_line: af.raw_line,
            cure_status: cp.flags.assume_enforce ? af.status : 'RECORD-ONLY',
            cure_reason: `${af.status} -- ${af.reason}${cp.flags.assume_enforce ? ' (ENFORCED pkgACX)' : ' (RECORD-ONLY TRIAL)'}`,
            full_reply: idx === 0 ? r.text : null,
          };
          newLogs.push(acxEntry);
          acxLog.push(acxEntry);
        });
      } else {
        const acxEntry: EnforcerLogEntry = {
          run_token: cp.run_token,
          seat: 'assumption check',
          kind: 'enforcer_check',
          rule: 'E-ASSUME',
          item: cp.flags.assume_enforce ? 'ITEM (ENFORCED)' : 'ITEM (TRIAL)',
          cure_status: 'RECORD-ONLY',
          cure_reason: cp.flags.assume_enforce ? 'ENFORCED (pkgACX)' : 'RECORD-ONLY TRIAL (Rev 45 Trim D-d2)',
          full_reply: r.text,
        };
        newLogs.push(acxEntry);
        acxLog.push(acxEntry);
      }

      for (const pc of parsed.press_checks) {
        const pEntry: EnforcerLogEntry = {
          run_token: cp.run_token,
          seat: 'assumption check',
          kind: 'enforcer_check',
          rule: 'E-PRESS',
          item: `${String(pc.side)} P${String(pc.premise_num)} ${String(pc.ref)}`,
          cure_status: String(pc.status),
          cure_reason: String(pc.reason || ''),
        };
        acxLog.push(pEntry);
        newLogs.push(pEntry);
      }

      const m524Vq = Array.isArray((acxBuild as unknown as { m524?: { vq?: string[] } }).m524?.vq)
        ? ((acxBuild as unknown as { m524: { vq: string[] } }).m524.vq)
        : [];
      return {
        skipped: false,
        advisory_only: !cp.flags.assume_enforce,
        both_not_stated: parsed.both_not_stated,
        press_checks: parsed.press_checks,
        m524_vq: m524Vq,
      };
    })(),
    // NEW-TS1-8: Neutral E-SYN Synthesis Enforcer (runs concurrently for zero latency penalty)
    (async (): Promise<EnforcerLogEntry[]> => {
      const nowIso = new Date().toISOString();
      if (!cp.synthesis || !cp.synthesis.trim()) return [];
      if (synClaims.length === 0 || !enfSeat) {
        return [
          {
            run_token: cp.run_token,
            seat: 'synthesis',
            seat_role: 'synthesis',
            judge_model: cp.seats?.synthesis?.api_model || null,
            kind: 'enforcer_check',
            rule: 'E-SYN',
            item: 'SYNTHESIS_CHECK',
            cure_status: 'RECORD-ONLY',
            cure_reason:
              synClaims.length === 0
                ? '0 give-ground attribution claims in synthesis; deterministic synthesis check clean'
                : 'no enforcer seat configured for E-SYN check',
            at: nowIso,
          },
        ];
      }
      const itemsText = synClaims
        .map(
          c =>
            `ITEM ${c.id.split('.')[0]} (E-SYN, synthesis claim about ${c.side.toLowerCase()}):\n` +
            `THE SENTENCE: ${c.sentence}\n` +
            `THAT SIDE'S OWN SENTENCES THAT GIVE GROUND:\n${c.own_give_ground}\n` +
            `ANSWER ID: ${c.id}`,
        )
        .join('\n\n');
      const synCacheKey = `${cp.run_token}:synthesis_enforcer:${enfSeat.seat}`;
      const synRes = await transports.llm.call({
        stage: 'SYNTHESIS_ENFORCER',
        seat: enfSeat.seat,
        fam: enfSeat.fam,
        model: enfSeat.api_model,
        max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 4000),
        temperature: 0,
        cache_key: synCacheKey,
        conv_id: synCacheKey,
        messages: [
          { role: 'system', content: JUDGE_ENFORCER_SYS },
          { role: 'user', content: `${E_SYN_RULES}\n\n${itemsText}` },
        ],
      });
      newCosts.push(toCallCostEntry('SYNTHESIS_ENFORCER', enfSeat.seat, enfSeat.api_model, synRes));
      const metas: EnforcerItemMeta[] = synClaims.map(c => ({
        id: c.id,
        seat: 'synthesis',
        rule: 'E-SYN',
      }));
      const parsedSyn = parseEs2Replies(
        [{ ids: metas }],
        [{ choices: [{ message: { content: synRes.text } }] }],
      );
      return synClaims.map((c, idx) => {
        const hit = parsedSyn.v2[c.id];
        return {
          run_token: cp.run_token,
          seat: 'synthesis',
          seat_role: 'synthesis',
          judge_model: cp.seats?.synthesis?.api_model || null,
          kind: 'enforcer_check',
          rule: 'E-SYN',
          item: `SYNTHESIS ${c.side.toLowerCase()} ${c.verb} (${c.id})`,
          flagged_line: c.sentence,
          response_line: hit ? `${c.id} -- ${hit.v} -- RIGHT: ${hit.right || 'TRUE'} -- ${hit.why}` : null,
          full_reply: idx === 0 ? synRes.text : null,
          cure_status: hit?.v === 'DISAGREE' ? 'RECORD-ONLY' : 'CURED',
          cure_reason: hit
            ? `${hit.v}${hit.right ? ` (RIGHT: ${hit.right})` : ''} -- ${hit.why}`
            : 'NO VERDICT from E-SYN enforcer (RECORD-ONLY)',
          at: nowIso,
        };
      });
    })(),
  ]);

  for (const sl of synLogs) newLogs.push(sl);

  const nextStage = cp.flags.regrade ? 'PANEL_BUILD' : 'EARLY_SAVE';
  return {
    ...cp,
    close_enforcer: cecResult,
    assume_check: acxResult,
    enforcer_state: {
      ...prevState,
      cec_log: cecLog,
      acx_log: acxLog,
      press_checks: acxResult.press_checks || [],
      m524_vq: acxResult.m524_vq || [],
    },
    call_costs: newCosts,
    enforcer_log: newLogs,
    stage_cursor: nextStage,
  };
}
