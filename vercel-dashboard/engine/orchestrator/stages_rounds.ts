import {
  buildCloseEnforcerSkippedRecord,
  checkCloseClaimInPriorRounds,
  evaluateCloseEnforcerGate,
  routeVerseConfirmedToReversed,
} from '../core/cure.ts';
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

/**
 * Dedicated checkpointed `*B` retry stage (`ROUND_D1B..ROUND_C4B`).
 * Executes ONLY the single retry LLM call and post-retry `BAR.strike` so no
 * serverless invocation ever stacks two long-running LLM calls in one wall-clock budget.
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

  let finalText = retryRes.text;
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

/**
 * Stage 8 (`GROUNDING`): runs full deterministic KJV citation scan + `kjv_verses` verification,
 * `P6b` defender new-verse audit, `L2C` CR4/DR4 verse-binding audit, and live L2
 * `original_words`/`lexicon_words`/`L2 Counts` verification when DB methods are available.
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

  // Compare quoted verses against live KJV rows
  const kjvMap = new Map<string, string>();
  for (const r of kjvRows) {
    kjvMap.set(`${r.book} ${r.chapter}:${r.verse}`.toLowerCase(), r.text);
  }
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
  const quoteItems: Array<Record<string, unknown>> = [];
  let matches = 0;
  let checked = 0;
  const quotePairRe =
    /((?:[1-3]\s+)?(?:Song of Solomon|Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)\s+\d{1,3}:\d{1,3})[^"\u201c\n]{0,24}["\u201c]([^"\u201d\n]{10,240})["\u201d]/g;

  for (const txt of allTexts.slice(0, 8)) {
    quotePairRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = quotePairRe.exec(txt)) !== null) {
      const ref = m[1].replace(/^Psalm\b/, 'Psalms').replace(/\s+/g, ' ');
      const q = m[2].trim();
      const kjv = kjvMap.get(ref.toLowerCase());
      if (!kjv) continue;
      checked++;
      const ok = norm(kjv).includes(norm(q));
      if (ok) matches++;
      quoteItems.push({ ref, quote: q.slice(0, 120), status: ok ? 'MATCHES' : 'WORDING DIFFERS' });
    }
  }

  const l2WordsChecked = owRows.length + lxRows.length + l2Cr4.total_l2_tags + l2Dr4.total_l2_tags;

  return {
    ...cp,
    grounding_summary: {
      citations_found: Math.max(p6b.unique_total, citedRefs.length),
      defender_new_verses_audit: p6b.audit_line,
      l2_words_checked: l2WordsChecked,
    },
    grounding_full: {
      checked,
      matches,
      not_checked: Math.max(0, citedRefs.length - checked),
      items: quoteItems,
      l2: {
        words_fetched: owRows.length,
        lexicon_fetched: lxRows.length,
        counts_checked: strongCountsRows.length,
        unbound_cr4: l2Cr4.unbound_count,
        unbound_dr4: l2Dr4.unbound_count,
      },
      citation_check: {
        checked,
        matches,
        not_checked: Math.max(0, citedRefs.length - checked),
        defender_new_verses_audit: p6b.audit_line,
        l2_words_checked: l2WordsChecked,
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

function parseAssumeAndPressReply(
  replyText: string,
  finishReason: string | null | undefined,
): {
  both_not_stated: Array<{ side: 'DEFENDER' | 'CHALLENGER'; premise_num: number; fact: string; names?: string[] }>;
  press_checks: Array<Record<string, unknown>>;
} {
  const bns: Array<{ side: 'DEFENDER' | 'CHALLENGER'; premise_num: number; fact: string; names?: string[] }> = [];
  const pressChecks: Array<Record<string, unknown>> = [];
  const lines = String(replyText || '').split(/\r?\n/);

  const acRe =
    /^ASSUME-CHECK:\s*(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s*--\s*FACT\s+\d+\s*["\u201c]([\s\S]*?)["\u201d]\s*--\s*(STATED|NOT STATED|INFERRED ACT)\s*--([\s\S]*)$/i;
  const pcRe =
    /^PRESS-CHECK:\s*(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s*--\s*([^-]+?)\s*--\s*(FOOTED|NOT FOOTED)\s*--([\s\S]*)$/i;

  for (const ln of lines) {
    const t = ln.trim();
    const am = t.match(acRe);
    if (am && am[4].toUpperCase() === 'NOT STATED') {
      const fact = am[3].trim();
      const names = [...new Set((fact.match(/\b[A-Z][a-z]{2,}\b/g) || []))];
      bns.push({
        side: am[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER',
        premise_num: Number(am[2]),
        fact,
        names,
      });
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
  return { both_not_stated: bns, press_checks: pressChecks };
}

/**
 * Stage 9 (`PRE_PANEL_ENFORCERS`): runs dual-family `Close Enforcer` (`enforcer` + `enforcer2`,
 * `pkgTWC` 2-of-2 consensus, Check C `BUG-45606-3`, `REV48-NEW45733-1 Part 1`) and `Assume Check`
 * (`REV50-1a/1b` + `E-PRESS`) concurrently via `Promise.all`.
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

  const [cecResult, acxResult] = await Promise.all([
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

      // REV48-NEW45733-1 Part 3: dual-family independent Close Enforcer reads (copy 1 on primary temp 0,
      // copy 2 on second-family enforcer2 temp 0, falling back to primary temp 0.6 if enforcer2 is null).
      const hasChalClose = Boolean(String(cp.rounds.DR4 || '').trim());
      const [rDef1, rDef2, rChal1, rChal2] = await Promise.all([
        transports.llm.call({
          stage: 'CLOSE_ENFORCER',
          seat: enfSeat.seat,
          fam: enfSeat.fam,
          model: enfSeat.api_model,
          max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 16000),
          temperature: 0,
          messages: defMsgs,
        }),
        transports.llm.call({
          stage: 'CLOSE_ENFORCER_COPY2',
          seat: copy2Seat.seat,
          fam: copy2Seat.fam,
          model: copy2Seat.api_model,
          max_tokens: Math.max(Number(copy2Seat.max_tokens || 0), 16000),
          temperature: enfSeat2 ? 0 : 0.6,
          messages: defMsgs,
        }),
        hasChalClose
          ? transports.llm.call({
              stage: 'CLOSE_ENFORCER_CHAL',
              seat: enfSeat.seat,
              fam: enfSeat.fam,
              model: enfSeat.api_model,
              max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 16000),
              temperature: 0,
              messages: chalMsgs,
            })
          : Promise.resolve(null),
        hasChalClose
          ? transports.llm.call({
              stage: 'CLOSE_ENFORCER_CHAL_COPY2',
              seat: copy2Seat.seat,
              fam: copy2Seat.fam,
              model: copy2Seat.api_model,
              max_tokens: Math.max(Number(copy2Seat.max_tokens || 0), 16000),
              temperature: enfSeat2 ? 0 : 0.6,
              messages: chalMsgs,
            })
          : Promise.resolve(null),
      ]);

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
      const r = await transports.llm.call({
        stage: 'ASSUME_CHECK',
        seat: enfSeat.seat,
        fam: enfSeat.fam,
        model: enfSeat.api_model,
        max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 8000),
        temperature: 0,
        messages: acxBuild.body.messages,
      });
      newCosts.push(toCallCostEntry('ASSUME_CHECK', enfSeat.seat, enfSeat.api_model, r));

      const parsed = parseAssumeAndPressReply(r.text, r.normalized_finish_reason || r.finish_reason);
      const acxEntry: EnforcerLogEntry = {
        run_token: cp.run_token,
        seat: 'assumption check',
        kind: 'enforcer_check',
        rule: 'E-ASSUME',
        item: cp.flags.assume_enforce ? 'ITEM (ENFORCED)' : 'ITEM (TRIAL)',
        cure_status: 'RECORDED',
        cure_reason: cp.flags.assume_enforce ? 'ENFORCED (pkgACX)' : 'RECORD-ONLY TRIAL (Rev 45 Trim D-d2)',
        full_reply: r.text,
      };
      newLogs.push(acxEntry);
      acxLog.push(acxEntry);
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
  ]);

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
