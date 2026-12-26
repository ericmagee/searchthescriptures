/**
 * The OVERRIDE of a concede, from the seat's answer to what comes of it: Wall 18545 B, 18549, 18552, 18553 A.
 * One status is written on each OVERRIDE, and every page and count reads that status.
 */
import {
  checkReaderPostureReply,
  getEffectiveReaderPosturePrompt,
  extractSideAnswerToTopicInOwnWords,
} from '../core/bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState, ConcedeAnswerDefect } from '../core/bad_testimony_dashboard.ts';
import {
  checkOverrideGround,
  formatOverrideFormDefectSendBackLine,
  formatOverrideGroundNotShownSendBackLine,
  modelName,
  normalizeOverrideGround,
  OVERRIDE_GROUND_NOT_CHECKED_LABEL,
  OVERRIDE_GROUND_NOT_SHOWN_LABEL,
  OVERRIDE_GROUND_SHOWN_LABEL,
  OVERRIDE_KIND_UNCHECKED_LABEL,
  OVERRIDE_SEND_BACK_UNANSWERED_LABEL,
  validateKeystoneOverrideFormV2,
  versesOfOverride,
} from '../core/override_ground_checker.ts';
import type { OverridePostureTurnCache, OverrideRole } from '../core/override_ground_checker.ts';
import { extractAllCanonicalKjvRefs, overrideKeystoneFactEnabled, overrideTwoApproversEnabled } from '../core/panel_pipeline.ts';
import type { EnteredConcededLinkRef, JudgeConcedeAnswer, LedgerDefect } from '../core/verdict_ledger.ts';
import { concedesThatStand, normalizeOverrideFact } from '../core/verdict_ledger.ts';
import { approvedKey, concedeRepairsEnabled } from '../core/concede_repairs.ts';
import type { ApprovedGround } from '../core/concede_repairs.ts';
import { approvedGroundsIn, approveOverrides, NO_TIME } from './override_approval.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type { CallCostEntry, DebateCheckpoint, JudgeSeatOutcome, LlmCallRequest, LlmCallResponse, LlmTransport, OrchestratorTransports, VerseRow } from './types.ts';

const idOf = (s: unknown): string => String(s || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
const flat = (s: string): string => s.toLowerCase().replace(/^\s*\[[a-z0-9]+\]/, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** The lines entered on a link: those that name a fact, and those that name none. */
export function enteredLinesOf(
  ec: EnteredConcededLinkRef,
  dash: BadTestimonyDashboardState | null | undefined,
): { withFact: Array<{ line: string; row: string; facts: string[] }>; withoutFact: string[] } {
  const o7 = dash?.order7_keystone?.[ec.side];
  const onKeystone = o7?.status === 'COMPLETED' && (ec.source === 'KEYSTONE_SELF_CONCEDE' || (ec.page_line_nums || []).length > 0);
  const here = <T extends { keystone_id: string }>(xs: T[] | undefined): T[] =>
    onKeystone ? (xs || []).filter(x => idOf(x.keystone_id) === idOf(ec.id)) : [];
  const counted = new Set(ec.line_nums || []);
  return {
    withFact: here(o7?.joined_lines).map(j => ({ line: `[${j.round}] ${j.line}`, row: j.row_ref, facts: j.facts })),
    withoutFact: [
      ...here(o7?.own_words_lines).map(o => `[${o.round}] ${o.line}`),
      ...(dash?.phase2_ledger || []).filter(e => e.side === ec.side && counted.has(e.num)).map(e => `[${e.round}] ${e.quote}`),
    ],
  };
}

/** The facts that an entry names, each once. */
export function factsOf(ec: EnteredConcededLinkRef, dash: BadTestimonyDashboardState | null | undefined): string[] {
  const facts = enteredLinesOf(ec, dash).withFact.flatMap(l => l.facts).map(f => f.trim()).filter(Boolean);
  return facts.filter((f, i) => facts.findIndex(g => normalizeOverrideFact(g) === normalizeOverrideFact(f)) === i);
}

/** The entries as a sheet is counted by them: each with the facts it names, while its overrides are checked. */
export function withFacts(
  entered: EnteredConcededLinkRef[],
  dash: BadTestimonyDashboardState | null | undefined,
): EnteredConcededLinkRef[] {
  if (!overrideKeystoneFactEnabled()) return entered;
  if (overrideTwoApproversEnabled()) return entered.map(ec => ({ ...ec, two_approvers: true }));
  return entered.map(ec => {
    const facts = factsOf(ec, dash);
    return facts.length > 0 ? { ...ec, facts } : ec;
  });
}

export interface OverrideCheckParams {
  cp: DebateCheckpoint;
  dash: BadTestimonyDashboardState | null | undefined;
  answers: JudgeConcedeAnswer[] | undefined;
  /** The answers before the send-back: a ground already shown and given again is not checked twice. */
  before?: JudgeConcedeAnswer[];
  /** Grounds that both approvers found shown in this debate: the same ground on the same line needs no new approval. */
  approved?: ApprovedGround[];
  role: OverrideRole;
  model: string;
  stage: string;
  transports: OrchestratorTransports;
  costs: CallCostEntry[];
  stepDeadlineMs?: number;
  /** The step made for the checks that waited: they are asked now, and none waits again. */
  waited?: boolean;
}

/** A check starts only with this much of the step left; else it waits for the next one. */
const CHECK_TIME_MS = 120_000;
const ranOut = (why: string | undefined): boolean => why === NO_TIME || /step_deadline_exceeded/i.test(why || '');

/** Checks each OVERRIDE that has no status yet. A defect is an answer that goes back to its seat. */
export async function checkOverrides(p: OverrideCheckParams): Promise<{ answers: JudgeConcedeAnswer[]; defects: ConcedeAnswerDefect[] }> {
  const answers = p.answers || [];
  if (!overrideKeystoneFactEnabled()) return { answers, defects: [] };
  if (overrideTwoApproversEnabled()) return approveOverrides(p);
  const entered = new Map((p.dash?.phase2_entered_conceded || []).map(ec => [idOf(ec.id), ec]));
  const postures: OverridePostureTurnCache = new Map();
  const defects: ConcedeAnswerDefect[] = [];
  const out = await Promise.all(
    answers.map(async (ca): Promise<JudgeConcedeAnswer> => {
      const ec = entered.get(idOf(ca.id));
      const asksNow = p.waited === true && ca.override_waits?.for === 'CHECK';
      if (ca.answer !== 'OVERRIDE' || (ca.override_ground_status && !asksNow) || !ec) return ca;
      const sentBefore = Boolean(p.before) || ca.override_waits?.sent_back === true;
      ca = { ...ca, override_waits: undefined, override_ground_note: undefined };
      const { withFact, withoutFact } = enteredLinesOf(ec, p.dash);
      const facts = factsOf(ec, p.dash);
      if (facts.length === 0) return { ...ca, override_ground_status: OVERRIDE_KIND_UNCHECKED_LABEL };
      const same = (x: JudgeConcedeAnswer): string => JSON.stringify([x.fact, x.ground, x.shown, x.lines]);
      const shownBefore = (p.before || []).find(
        b => idOf(b.id) === idOf(ca.id) && b.override_ground_status === OVERRIDE_GROUND_SHOWN_LABEL && same(b) === same(ca),
      );
      const by = { override_entered_by: `${modelName(p.dash?.config?.order7Model || '')}, two readings` };
      if (shownBefore) {
        return { ...ca, ...by, override_ground_status: shownBefore.override_ground_status, override_ground_checks: shownBefore.override_ground_checks };
      }

      const refs = (ca.shown || []).flatMap(s => extractAllCanonicalKjvRefs(s.row));
      const db = p.transports.db;
      const read = (): Promise<VerseRow[]> => db.readVersesByRefs!(refs);
      let rows: VerseRow[] = [];
      try {
        if (refs.length > 0) rows = await read().catch(read);
      } catch (err) {
        const why = `the verses could not be read: ${err instanceof Error ? err.message : String(err)}`;
        return { ...ca, ...by, override_ground_status: OVERRIDE_GROUND_NOT_CHECKED_LABEL, override_ground_note: why };
      }
      const form = validateKeystoneOverrideFormV2({
        fact: ca.fact,
        ground: ca.ground,
        shown: ca.shown,
        expectedFacts: facts,
        enteredLines: withFact.map(l => l.line),
        rounds: p.cp.rounds,
        extraLaidRefs: withFact.map(l => l.row),
        kjvTextByRef: Object.fromEntries(rows.map(r => [`${r.book} ${r.chapter}:${r.verse}`, String(r.text || '')])),
      });
      // Lines of both kinds on one keystone: the seat's answer has to take up each line that names no fact as well.
      const given = (ca.lines || []).map(flat).filter(l => l.length >= 12);
      const passedOver = withoutFact.filter(l => !given.some(g => flat(l).includes(g) || g.includes(flat(l))));
      const lacks = [
        ...form.defects.map(d => d.reason),
        ...passedOver.map(l => `The OVERRIDE stands only where it stands for every line, and \`lines\` leaves out: ${l}`),
      ];
      const sendBack = (reason: string, send_line: string): void => {
        defects.push({ link_id: idOf(ca.id), code: 'OVERRIDE_GROUND_NOT_SHOWN', reason, send_line });
      };
      if (lacks.length > 0) {
        sendBack(lacks.join(' '), formatOverrideFormDefectSendBackLine({ linkId: idOf(ca.id), reasons: lacks, role: p.role }));
        return { ...ca, ...by, override_ground_status: OVERRIDE_GROUND_NOT_SHOWN_LABEL, override_ground_note: lacks.join(' ') };
      }

      const waits: JudgeConcedeAnswer = {
        ...ca,
        ...by,
        override_ground_status: OVERRIDE_GROUND_NOT_CHECKED_LABEL,
        override_ground_note: NO_TIME,
        override_waits: { for: 'CHECK', sent_back: sentBefore },
      };
      if (!p.waited && p.stepDeadlineMs && Date.now() > p.stepDeadlineMs - CHECK_TIME_MS) return waits;

      const ground = normalizeOverrideGround(ca.ground)!;
      const shown = (ca.shown || []).map(s => {
        const names = extractAllCanonicalKjvRefs(s.row);
        const tag = /\b[CD]R[1-4]\b/.exec(s.row)?.[0];
        const line = withFact.find(l => flat(l.line).includes(flat(s.words)))?.line || withFact[0].line;
        const row = ground === 'LINE' ? `[${tag || line.slice(1, 4)}]` : names.length === 1 ? `${names[0].book} ${names[0].chapter}:${names[0].verse}` : s.row.trim();
        return { ...s, row };
      });
      const { status, checks } = await checkOverrideGround(
        {
          runToken: p.cp.run_token,
          stage: `${p.stage}_OVERRIDE_CHECK`,
          llm: p.transports.llm,
          posturePrompt: getEffectiveReaderPosturePrompt(true, []),
          isPostureAccepted: raw => checkReaderPostureReply(raw).placed,
          postures,
          stepDeadlineMs: p.stepDeadlineMs,
          onCall: (stage, seat, model, ms, res, error) =>
            p.costs.push(res ? toCallCostEntry(stage, seat, model, res) : toFailedCallCostEntry(stage, seat, model, ms, error || '')),
        },
        {
          topic: p.cp.request.topic,
          side: ec.side,
          sideAnswer: extractSideAnswerToTopicInOwnWords(ec.side, p.cp.rounds, p.cp.canonical_checklist),
          otherSideAnswer: extractSideAnswerToTopicInOwnWords(ec.side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER', p.cp.rounds, p.cp.canonical_checklist),
          enteredLine: withFact.map(l => l.line).join('\n'),
          facts,
          ground,
          shown,
          ...versesOfOverride(withFact.map(l => l.row), ground, shown),
        },
        db,
      );
      if (!p.waited && status === OVERRIDE_GROUND_NOT_CHECKED_LABEL && checks.some(c => ranOut(c.reason))) return waits;
      if (status === OVERRIDE_GROUND_NOT_SHOWN_LABEL) {
        sendBack(
          checks.map(c => c.layers?.l4).filter(Boolean).join(' '),
          formatOverrideGroundNotShownSendBackLine({ linkId: idOf(ca.id), ground, facts, checks, role: p.role }),
        );
      }
      const sameModel = p.model.split('/').pop();
      return {
        ...ca,
        ...by,
        override_ground_status: status,
        override_ground_checks: checks.map(c => ({
          ...c,
          checker_name: `${modelName(c.checker_model)} (${c.checker_seat}${sameModel === c.checker_model ? ', same model, separate instance' : ''})`,
        })),
      };
    }),
  );
  return { answers: out, defects };
}

/** The links whose OVERRIDE went back to the seat. */
export const overridesSentBack = (defects: Array<ConcedeAnswerDefect | LedgerDefect> | undefined): string[] =>
  (defects || []).filter(d => d.code === 'OVERRIDE_GROUND_NOT_SHOWN').map(d => idOf('link_id' in d ? d.link_id : d.item_id));

/** The send-back that found no time waits with its line for the next step; one that failed otherwise has no answer. */
export function overridesNotReached(
  answers: JudgeConcedeAnswer[],
  defects: ConcedeAnswerDefect[],
  why: string,
): JudgeConcedeAnswer[] {
  const lines = new Map(defects.map(d => [idOf(d.link_id), d.send_line]));
  if (!ranOut(why)) return overridesUnanswered(answers, [...lines.keys()], why)!;
  return answers.map(ca =>
    lines.has(idOf(ca.id)) && ca.override_ground_status === OVERRIDE_GROUND_NOT_SHOWN_LABEL
      ? { ...ca, override_waits: { for: 'SEND_BACK', send_line: lines.get(idOf(ca.id)) } }
      : ca,
  );
}

export const anOverrideWaits = (answers: JudgeConcedeAnswer[] | null | undefined): boolean =>
  (answers || []).some(ca => Boolean(ca.override_waits));

/** Whether a check or a send-back waits, on a counted seat's sheet or on an enforcer's. */
export const overrideChecksWait = (cp: DebateCheckpoint): boolean =>
  overrideKeystoneFactEnabled() &&
  ([cp.panel_judgments, cp.active_alt_pass?.outcomes, cp.alt1_judgments, cp.alt2_judgments, cp.alt3_judgments].some(list =>
    (list || []).some(j => !j.removed && anOverrideWaits(j.verdict_ledger?.concede_answers)),
  ) ||
    anOverrideWaits(cp.bad_testimony_dashboard?.phase2_central_concede_answers) ||
    anOverrideWaits(cp.bad_testimony_dashboard?.phase2_oversight_concede_answers));

/** The steps before which a judge is shown the approved grounds: after the Central Enforcer, and before the count. */
const GROUND_STEPS = new Set(['SENDBACK_REREAD_GATE', 'FACTUAL_APPEAL', 'SCORE_PANEL']);

/** Every ground of this debate that both approvers found shown, by a judge or by an enforcer. */
export function approvedGroundsOf(cp: DebateCheckpoint): ApprovedGround[] {
  const dash = cp.bad_testimony_dashboard;
  const seats = [cp.panel_judgments, cp.alt1_judgments, cp.alt2_judgments, cp.alt3_judgments].flatMap(list => list || []);
  return approvedGroundsIn(
    [
      ...seats.filter(j => !j.removed).flatMap(j => j.verdict_ledger?.concede_answers || []),
      ...(dash?.phase2_central_concede_answers || []),
      ...(dash?.phase2_oversight_concede_answers || []),
    ].filter(ca => !ca.not_entered_no_layers),
    dash,
  );
}

/** The approved grounds that this judge is still to see: on a link whose concede stands on its sheet, not its own, each once. */
export function groundsToShow(j: JudgeSeatOutcome, approved: ApprovedGround[], dash: OverrideCheckParams['dash']): ApprovedGround[] {
  if (j.removed || !j.verdict_ledger || (j.step2_pending_defects || []).length > 0 || anOverrideWaits(j.verdict_ledger.concede_answers)) return [];
  const answers = j.verdict_ledger.concede_answers || [];
  const held = concedesThatStand(withFacts(dash?.phase2_entered_conceded || [], dash), answers);
  const own = new Set(approvedGroundsIn(answers, dash).map(approvedKey));
  const shown = new Set(j.approved_grounds_shown || []);
  return approved.filter(g => held.has(g.link_id) && !own.has(approvedKey(g)) && !shown.has(approvedKey(g)));
}

/** Whether an approved ground is to be shown to a judge before the next step (Wall 19359 B 2, 19363 A 2, 19376 B 1). */
export function approvedGroundWaits(cp: DebateCheckpoint): boolean {
  if (!concedeRepairsEnabled() || !overrideKeystoneFactEnabled() || !overrideTwoApproversEnabled()) return false;
  if (!GROUND_STEPS.has(cp.stage_cursor) || !cp.central_enforcer_ref || cp.wave_bj_phase === 'RECON_DONE') return false;
  const approved = approvedGroundsOf(cp);
  if (approved.length === 0) return false;
  return [cp.panel_judgments, cp.alt1_judgments, cp.alt2_judgments, cp.alt3_judgments].some(list =>
    (list || []).some(j => groundsToShow(j, approved, cp.bad_testimony_dashboard).length > 0),
  );
}

/** An OVERRIDE sent back and not answered: the concede stands, and the page says that no answer came. */
export function overridesUnanswered(
  answers: JudgeConcedeAnswer[] | undefined,
  sentBack: string[],
  why: string,
): JudgeConcedeAnswer[] | undefined {
  return answers?.map(ca =>
    sentBack.includes(idOf(ca.id)) && ca.override_ground_status === OVERRIDE_GROUND_NOT_SHOWN_LABEL
      ? { ...ca, override_ground_status: OVERRIDE_SEND_BACK_UNANSWERED_LABEL, override_ground_note: why }
      : ca,
  );
}

/**
 * The send-back call. Where an OVERRIDE went back with it, it is asked once more if the call fails or its reply answers
 * none of those links; any other send-back is asked once, as before.
 */
export async function callSendBack(
  llm: LlmTransport,
  req: LlmCallRequest,
  costs: CallCostEntry[],
  sentBack: string[],
  answered: (text: string) => JudgeConcedeAnswer[],
): Promise<LlmCallResponse> {
  if (sentBack.length === 0) return llm.call(req);
  const at = Date.now();
  let first: LlmCallResponse | null = null;
  try {
    first = await llm.call(req);
    if (sentBack.every(id => answered(first!.text).some(ca => idOf(ca.id) === id))) return first;
  } catch (err) {
    costs.push(toFailedCallCostEntry(req.stage, req.seat, req.model, Date.now() - at, err instanceof Error ? err.message : String(err)));
  }
  try {
    const second = await llm.call({ ...req, stage: `${req.stage}_AGAIN` });
    if (first) costs.push(toCallCostEntry(req.stage, req.seat, req.model, first));
    return second;
  } catch (err) {
    if (!first) throw err;
    costs.push(toFailedCallCostEntry(`${req.stage}_AGAIN`, req.seat, req.model, Date.now() - at, err instanceof Error ? err.message : String(err)));
    return first;
  }
}

export interface WaitingSeat {
  answers: JudgeConcedeAnswer[];
  role: OverrideRole;
  seat: string;
  fam: LlmCallRequest['fam'];
  model: string;
  max_tokens: number;
  conv_id: string;
  thread: Array<{ role: string; content: string }>;
  /** The request that carries the send-back lines, in the seat's own form. */
  promptOf: (defects: ConcedeAnswerDefect[]) => string;
  readAnswers: (text: string) => JudgeConcedeAnswer[];
}

/** The checks and send-backs that waited, for one seat, in a step of their own. `defects` is what the seat was sent. */
export async function settleWaitingOverrides(
  p: Pick<OverrideCheckParams, 'cp' | 'dash' | 'transports' | 'costs' | 'stepDeadlineMs'>,
  s: WaitingSeat,
  sendBack = true,
): Promise<{ answers: JudgeConcedeAnswer[]; thread: WaitingSeat['thread']; defects: ConcedeAnswerDefect[] }> {
  const stage = 'PANEL_WAITED';
  const check = { ...p, role: s.role, model: s.model, stage, waited: true };
  const asked = new Set(s.answers.filter(ca => ca.override_waits?.sent_back).map(ca => idOf(ca.id)));
  const waitedLines = s.answers
    .filter(ca => ca.override_waits?.for === 'SEND_BACK')
    .map((ca): ConcedeAnswerDefect => ({
      link_id: idOf(ca.id),
      code: 'OVERRIDE_GROUND_NOT_SHOWN',
      reason: ca.override_ground_note || '',
      send_line: ca.override_waits!.send_line,
    }));
  const first = await checkOverrides({ ...check, answers: s.answers });
  const settled = first.answers.map(ca => (ca.override_waits ? { ...ca, override_waits: undefined } : ca));
  const defects = [...waitedLines, ...first.defects.filter(d => !asked.has(idOf(d.link_id)))];
  if (defects.length === 0 || !sendBack) return { answers: settled, thread: s.thread, defects };

  const ids = defects.map(d => idOf(d.link_id));
  const messages = [...s.thread, { role: 'user', content: s.promptOf(defects) }] as LlmCallRequest['messages'];
  const at = Date.now();
  try {
    const res = await callSendBack(
      p.transports.llm,
      {
        stage: `${stage}_SENDBACK`,
        seat: s.seat,
        fam: s.fam,
        model: s.model,
        max_tokens: s.max_tokens,
        timeout_ms: 420_000,
        stepDeadlineMs: p.stepDeadlineMs ? p.stepDeadlineMs - CHECK_TIME_MS : undefined,
        cache_key: s.conv_id,
        conv_id: s.conv_id,
        messages,
      },
      p.costs,
      ids,
      s.readAnswers,
    );
    p.costs.push(toCallCostEntry(`${stage}_SENDBACK`, s.seat, s.model, res));
    const given = new Map(s.readAnswers(res.text).map(ca => [idOf(ca.id), ca]));
    const answers = settled.map(ca => {
      const g = ids.includes(idOf(ca.id)) ? given.get(idOf(ca.id)) : undefined;
      return g ? { ...g, id: ca.id } : ca;
    });
    const second = await checkOverrides({
      ...check,
      stage: `${stage}_SECOND`,
      answers: overridesUnanswered(answers, ids, 'the reply gives no answer for this link'),
      before: settled,
    });
    return { answers: second.answers, thread: [...(messages as WaitingSeat['thread']), { role: 'assistant', content: res.text }], defects };
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    p.costs.push(toFailedCallCostEntry(`${stage}_SENDBACK`, s.seat, s.model, Date.now() - at, why));
    return { answers: overridesUnanswered(settled, ids, why)!, thread: s.thread, defects };
  }
}
