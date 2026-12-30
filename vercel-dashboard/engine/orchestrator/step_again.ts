/** The forfeit check on a step taken back: the Central Enforcer and Final Oversight answer the same page, each alone. */
import { normalizeOverlapText } from '../core/bad_testimony_dashboard.ts';
import { checkEnforcerLine } from '../core/panel_pipeline.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import { enforcerLinksForm } from '../core/readers_layers_rule.ts';
import { formatStepAgainItem, laterLineFault, parseStepAgainReply, stepAgainItems, stepAgainSides, stepAgainWords } from '../core/step_again.ts';
import type { StepAgainAnswer, StepAgainItem, StepSearch, TakenBack } from '../core/step_again.ts';
import { buildEnforcerSystemPrefix, injectEnforcerPostureTurns } from '../prompts/panel_prompts.ts';
import {
  buildCheckpointKjvMap,
  buildForfeitFormatRetryPrompt,
  extractForfeitContentTokens,
  extractForfeitVerseKeys,
  FORFEIT_PRIOR_WITHDRAWAL_RE,
  FORFEIT_RECAP_OR_DISAVOW_RE,
  getPhase2CommitmentFlagsForRoundsCp,
  hydrateForfeitVerses,
  mergeRoundEnforcerSeatsUsed,
  splitForfeitSentences,
} from './stages_rounds.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  EnforcerLogEntry,
  MidDebateForfeitFinding,
  MidDebateForfeitRecord,
  ModelSeatConfig,
  OrchestratorTransports,
  StepAgainDisputed,
} from './types.ts';

type Phase = 'R2' | 'R3' | 'R4';
export interface StepAgainResult {
  forfeit: MidDebateForfeitRecord | null;
  disputed: StepAgainDisputed[];
  /** For the record: the concessions that were not asked. */
  notes: string[];
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
}

/** The record of a forfeit: one side loses the debate; where both forfeit, none wins it. */
export function forfeitOf(stage: string, findings: MidDebateForfeitFinding[], at: string): MidDebateForfeitRecord {
  const sides = [...new Set(findings.map(f => f.side))].sort() as Array<'DEFENDER' | 'CHALLENGER'>;
  const both = sides.length === 2;
  const def = sides.includes('DEFENDER');
  return {
    offending_sides: sides, stage, findings, at,
    framework_verdict: both ? 'PARTIAL' : def ? 'BROKEN' : 'HELD',
    outcome: both ? 'UNDERDETERMINED' : def ? 'CHALLENGER PREVAILS' : 'DEFENDER PREVAILS',
    panel_split: both ? 'FORFEIT (BOTH SIDES)' : 'FORFEIT (CONCEDED GROUND)',
  };
}

/** The search of the live check (stages_rounds.ts), without its stop at the first line. */
const SEARCH: StepSearch = {
  lines: splitForfeitSentences,
  givesUp: quote => FORFEIT_PRIOR_WITHDRAWAL_RE.test(quote) || /\b(?:is\s+conceded|give\s+up|do\s+not\s+rest\s+on)\b/i.test(quote),
  recital: line => FORFEIT_RECAP_OR_DISAVOW_RE.test(line) || /\b(?:opponent|challenger|defender)\s+(?:claimed|argued|said|pressed|cited|wrote)\b/i.test(line),
  matches: (quote, line) => {
    const [verses, tokens] = [extractForfeitVerseKeys(quote), extractForfeitContentTokens(quote)];
    const [lineVerses, lineTokens] = [extractForfeitVerseKeys(line), extractForfeitContentTokens(line)];
    const sameVerse = [...verses].some(v => lineVerses.has(v));
    const sameWords = [...tokens].filter(t => lineTokens.has(t)).length;
    return (
      sameWords >= 3 ||
      (sameVerse && (sameWords >= 1 || /\b(?:proves?|establishes?|shows?|confirms?|rests?\s+on|carries?|grounds?|demonstrates?)\b/i.test(line)))
    );
  },
};

/** What each side took back or conceded: the enforcer's list after Rounds 2 and 3, and the closing enforcer. Nothing follows a close. */
export function takenBackSoFar(cp: DebateCheckpoint, phase: Phase): TakenBack[] {
  const out: TakenBack[] = [];
  const add = (side: unknown, round: unknown, kind: unknown, quote: unknown): void => {
    const [s, r, q] = [String(side || '').toUpperCase(), String(round || '').toUpperCase(), String(quote || '').trim()];
    if ((s !== 'DEFENDER' && s !== 'CHALLENGER') || !new RegExp(`^${s === 'DEFENDER' ? 'CR' : 'DR'}[1-4]$`).test(r) || q.length < 10) return;
    if (kind === 'WITHDRAWAL' || kind === 'CONCESSION') out.push({ side: s, round: r, kind, quote: q });
  };
  const kindOf = (q: string): string => (/\bconced|\bsurrender/i.test(q) ? 'CONCESSION' : 'WITHDRAWAL');
  const lists = [cp.mid_debate_grants?.after_r2, phase === 'R2' ? null : cp.mid_debate_grants?.after_r3];
  for (const l of lists) if (l?.skipped === false) for (const e of l.entries || []) add(e.side, e.round, e.kind, e.quote);
  if (phase !== 'R4') return out;
  if (cp.close_enforcer?.skipped !== true && Array.isArray(cp.close_enforcer?.confirmed)) {
    for (const c of cp.close_enforcer.confirmed as unknown[] as Array<Record<string, unknown> | null>) {
      const q = String(c?.earlier_q || c?.quote || c?.prior_q || '');
      if (c && FORFEIT_PRIOR_WITHDRAWAL_RE.test(q)) add(c.side, c.earlier_round || c.round, kindOf(q), q);
    }
  }
  return out;
}

export function stepAgainPage(stageLabel: string, items: StepAgainItem[]): string {
  const links = enforcerLinksForm();
  const layers = links
    ? '[L1] <one Book Ch:V> "<exact KJV words>" | [L2] <the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [LINKS] L1: <the link from [L1] to the inference> L2: <the link from [L2] to the inference> L3: <the link from [L3] to the inference> | [L4] <inference; L4 field length MAX is 130 char.>'
    : '[L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>';
  return (
    `CONCEDED-GROUND FORFEIT CHECK (${stageLabel}): Check each item below STRICTLY against the DEBATE ROUNDS record above (suspend all outside training knowledge).\n` +
    `${stepAgainWords(items.map(i => i.side))}\n` +
    `Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L3] holds at most 6 supporting KJV verses (6 verses MAX); [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.\n` +
    'Reply with ONE line per item in exact form, one of these two:\n' +
    `FORFEIT: <id> -- CONFIRMED -- LINE [<round>] "<that line, whole>" -- ${layers}\n` +
    `FORFEIT: <id> -- NOT CONFIRMED -- ${layers}` +
    `${links ? links.slice(links.lastIndexOf('\n')) : ''}\n\n` +
    items.map(formatStepAgainItem).join('\n\n')
  );
}

/** One enforcer's answers. `failed` says why there are none. */
interface Reader {
  seat: string;
  answers: Map<string, StepAgainAnswer>;
  /** By item: what a whole answer still lacks after its one return. */
  faults: Map<string, string>;
  failed: string;
}

/** `also`: what the two Dashboard readers found, asked apart, since they read after this check has run. */
export async function runStepAgainCheck(
  cp: DebateCheckpoint,
  phase: Phase,
  transports: OrchestratorTransports | undefined,
  also?: { taken: TakenBack[]; stepDeadlineMs: number },
): Promise<StepAgainResult> {
  const out: StepAgainResult = { forfeit: null, disputed: [], notes: [], logs: [], costs: [] };
  const sides = stepAgainSides();
  const { items, left_out } = stepAgainItems(cp.rounds || {}, (also?.taken || takenBackSoFar(cp, phase)).filter(t => sides.includes(t.side)), Number(phase[1]), SEARCH);
  const at = new Date().toISOString();
  const stageLabel = `FORFEIT_CHECK_${phase}${also ? '_READERS' : ''}`;
  if (left_out.length > 0) {
    out.notes.push(
      `[AUDIT: ${stageLabel} -- ${left_out.length} CONCESSION${left_out.length === 1 ? '' : 'S'} NOT ASKED: the words give nothing up, and the search found no later line. ${left_out.map(t => `${t.side} [${t.round}] "${t.quote}"`).join('; ')}]`,
    );
  }
  if (items.length === 0) return out;

  const primary = cp.seats?.enforcer || null;
  const judges = new Set([...(cp.seats?.judges || []).map(j => j.seat), ...(cp.panel_judgments || []).filter(j => !j.removed).map(j => j.seat)]);
  const second = cp.seats?.enforcer2 || null;
  const oversight = second?.api_model && second.seat !== primary?.seat && !judges.has(second.seat) ? second : null;
  const note = (i: StepAgainItem, seat: string, status: EnforcerLogEntry['cure_status'], reason: string, line?: string, reply?: string): void => {
    out.logs.push({
      run_token: cp.run_token, seat, kind: 'enforcer_check', rule: 'E-FORFEIT', item: `${i.side} ${i.id} [${i.round}] ${i.kind}`,
      flagged_line: line || i.quote, ...(reply ? { response_line: reply } : {}), cure_status: status, cure_reason: reason, at,
    });
  };
  if (!transports || !primary?.api_model || !oversight) {
    for (const i of items) note(i, primary?.seat || 'enforcer', 'RECORD-ONLY', `NO FORFEIT (${stageLabel}): the check needs both the Central Enforcer and Final Oversight, and one is missing`);
    return out;
  }

  const page = stepAgainPage(stageLabel, items);
  const roundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const kjvMap = buildCheckpointKjvMap(cp);
  const system = buildEnforcerSystemPrefix(cp.rounds, getPhase2CommitmentFlagsForRoundsCp(cp));

  const ask = async (seat: ModelSeatConfig, stage: string, cacheKey: string): Promise<Reader> => {
    const reader: Reader = { seat: seat.seat, answers: new Map(), faults: new Map(), failed: '' };
    const messages = injectEnforcerPostureTurns([{ role: 'system', content: system }, { role: 'user', content: page }], cp.enforcer_posture_exchanges?.[seat.seat]);
    const call = async (name: string, msgs: typeof messages): Promise<string> => {
      const t0 = Date.now();
      try {
        const res = await transports.llm.call({
          stage: name, seat: seat.seat, fam: seat.fam, model: seat.api_model, max_tokens: Number(seat.max_tokens || 16000), temperature: 0, cache_key: cacheKey, messages: msgs,
          ...(also ? { timeout_ms: Math.max(1_000, also.stepDeadlineMs - Date.now()), stepDeadlineMs: also.stepDeadlineMs } : {}),
        });
        out.costs.push(toCallCostEntry(name, seat.seat, seat.api_model, res));
        return String(res.text || '');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const partial = (err as { call_cost?: CallCostEntry } | null)?.call_cost;
        out.costs.push(partial && typeof partial === 'object' ? partial : toFailedCallCostEntry(name, seat.seat, seat.api_model, Date.now() - t0, msg));
        reader.failed = msg.slice(0, 300) || 'the call failed';
        return '';
      }
    };
    const faultOf = (i: StepAgainItem, a: StepAgainAnswer | undefined): string => {
      if (!a) return '';
      const layers = checkEnforcerLine(a.why, 'E-FORFEIT', roundsText, kjvMap, { verdict: 'DISAGREE', flaggedLine: a.line?.line || i.quote });
      return [laterLineFault(cp.rounds || {}, i, a), layers.ok ? '' : layers.reason].filter(Boolean).join('; ');
    };
    const first = await call(stage, messages);
    if (reader.failed) return reader;
    await hydrateForfeitVerses(first, kjvMap, transports);
    reader.answers = parseStepAgainReply(first);
    const held = items.flatMap(i => {
      const a = reader.answers.get(i.id);
      const reason = faultOf(i, a);
      return a && reason ? [{ id: i.id, raw: a.raw, reason }] : [];
    });
    if (held.length > 0) {
      const again = await call(`${stage}_SENDBACK`, [...messages, { role: 'assistant', content: first }, { role: 'user', content: buildForfeitFormatRetryPrompt(held) }]);
      // The first answer stands where the return is lost, and a return never turns NOT CONFIRMED into CONFIRMED.
      reader.failed = '';
      await hydrateForfeitVerses(again, kjvMap, transports);
      const back = parseStepAgainReply(again);
      for (const h of held) {
        const [was, now] = [reader.answers.get(h.id), back.get(h.id)];
        if (now && !(was?.decision === 'NOT CONFIRMED' && now.decision === 'CONFIRMED')) reader.answers.set(h.id, now);
      }
    }
    for (const i of items) {
      const reason = faultOf(i, reader.answers.get(i.id));
      if (reason) reader.faults.set(i.id, reason);
    }
    return reader;
  };

  const readers = await Promise.all([
    ask(primary, stageLabel, phase === 'R4' ? `${cp.run_token}:judge_enforcer:${primary.seat}` : `${cp.run_token}:${stageLabel.toLowerCase()}:${primary.seat}`),
    ask(oversight, `${stageLabel}_OVERSIGHT`, `${cp.run_token}:ergo_oversight:${oversight.seat}`),
  ]);

  const findings: MidDebateForfeitFinding[] = [];
  for (const i of items) {
    // An answer that names no line of that side after the words, or lacks its layers, confirms nothing.
    const said = readers.map(r => {
      const a = r.answers.get(i.id);
      const fault = r.faults.get(i.id) || '';
      return { seat: r.seat, a, answer: `${a?.decision || ''} -- ${a?.why || ''}`, yes: !!a && a.decision === 'CONFIRMED' && !fault && !!a.line, why: `${fault ? `(${a?.decision}, but not whole: ${fault}) ` : ''}${a?.why || ''}` };
    });
    const lost = readers.filter(r => r.failed || !r.answers.has(i.id)).map(r => `${r.seat}: ${r.failed || 'gave no answer to this item'}`);
    const yes = said.filter(x => x.yes);
    if (lost.length > 0) {
      note(i, primary.seat, 'RECORD-ONLY', `NO FORFEIT (${stageLabel}): the check is not complete. ${lost.join('; ')}`, yes[0]?.a?.line?.line, yes[0]?.a?.raw);
      continue;
    }
    if (yes.length === 2) {
      const [x, y] = yes;
      note(i, primary.seat, 'UNCURED', `CONFIRMED WHOLE-DEBATE FORFEIT (${i.side}, ${stageLabel}): ${x.seat} and ${y.seat} each CONFIRMED it alone -- ${x.why}`, x.a!.line!.line, x.a!.raw);
      findings.push({
        side: i.side, stage: stageLabel, prior_round: i.round, prior_concession_quote: i.quote,
        later_round: x.a!.line!.round, later_reliance_quote: x.a!.line!.line,
        enforcer_seat: x.seat, enforcer_why: x.why, oversight_seat: y.seat, oversight_why: `LINE [${y.a!.line!.round}] "${y.a!.line!.line}" -- ${y.why}`,
      });
    } else if (yes.length === 1) {
      const [x] = yes;
      const other = said.find(z => !z.yes)!;
      note(i, x.seat, 'RECORD-ONLY', `DISPUTED (${stageLabel}): ${x.seat} CONFIRMED, ${other.seat} did not. It concedes nothing. ${other.why}`, x.a!.line!.line, x.a!.raw);
      out.disputed.push({
        side: i.side, stage: stageLabel, prior_kind: i.kind, prior_round: i.round, prior_quote: i.quote, later_round: x.a!.line!.round, later_quote: x.a!.line!.line,
        confirmed_by: x.seat, first: said[0].answer, second: said[1].answer,
      });
    } else {
      note(i, primary.seat, 'RECORD-ONLY', `NOT CONFIRMED (${stageLabel}) by ${said.map(x => x.seat).join(' and ')}: ${said[0].why}`, undefined, said[0].a?.raw);
    }
  }
  if (findings.length === 0) return out;

  out.forfeit = forfeitOf(stageLabel, findings, at);
  return out;
}

/**
 * After the two Dashboard readers: a step that both found withdrawn, a cure included, and that the check before them did not
 * hold (Wall 20438, 3). Both enforcers confirm: the debate ends here, before the judges.
 */
export async function forfeitAfterReaders(done: DebateCheckpoint, transports: OrchestratorTransports, stepDeadlineMs: number): Promise<DebateCheckpoint> {
  // A concession that the check before them left out was not asked, so it does not stand in the way here.
  const asked = stepAgainItems(done.rounds || {}, takenBackSoFar(done, 'R4'), 4, SEARCH).items.map(t => ({ round: t.round, words: normalizeOverlapText(t.quote) }));
  const taken: TakenBack[] = [];
  for (const state of Object.values(done.bad_testimony_dashboard?.steps_taken_back || {})) {
    for (const e of [...state.entered, ...state.disputed, ...state.cures]) {
      const words = normalizeOverlapText(e.quote);
      if (e.first.kind !== 'WITHDRAWN' || e.second.kind !== 'WITHDRAWN') continue;
      if (asked.some(a => a.round === e.round && (words.includes(a.words) || a.words.includes(words)))) continue;
      taken.push({ side: state.side, round: e.round, kind: 'WITHDRAWAL', quote: e.quote });
    }
  }
  if (taken.length === 0) return done;
  const r = await runStepAgainCheck(done, 'R4', transports, { taken, stepDeadlineMs });
  const costs = [...done.call_costs, ...r.costs];
  const next: DebateCheckpoint = {
    ...done,
    call_costs: costs,
    enforcer_seats_used: mergeRoundEnforcerSeatsUsed(done.enforcer_seats_used, r.costs),
    enforcer_log: [...(done.enforcer_log || []), ...r.logs],
    ...(r.disputed.length > 0 ? { step_again_disputed: [...(done.step_again_disputed || []), ...r.disputed] } : {}),
  };
  return r.forfeit ? { ...next, mid_debate_forfeit: r.forfeit, stage_cursor: 'PERSIST_AND_DRIVE' } : next;
}
