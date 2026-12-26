/**
 * The stage of the appeal (`core/testimony_appeal.ts`): after the last reading of the Dashboard admins and before the
 * judges' page is built. Each pass makes one round of calls, all at once, and the stage comes again until nothing is open:
 * both sides are asked, a faulty appeal goes back once, then two hearers of two makers answer each appeal alone. A call that
 * fails twice brings in a spare. Whatever fails here, the entries stand and the debate goes on.
 */
import {
  buildCheckpointKjvAndLexiconMaps,
  buildStudentBadTestimonyReportJson,
  checkReaderPostureReply,
  getEffectiveReaderPosturePrompt,
} from '../core/bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState, BadTestimonySide } from '../core/bad_testimony_dashboard.ts';
import { injectDebaterPostureMessages } from '../core/debater_posture.ts';
import { ask, modelName, signedPosture } from '../core/override_ground_checker.ts';
import type { Asked, OverrideCheckCalls } from '../core/override_ground_checker.ts';
import { extractAllCanonicalKjvRefs } from '../core/panel_pipeline.ts';
import {
  afterAppeals, appealRequest, appealsHeard, faultsToSend, HEARER_SEND_BACK_CLOSE, hearerQuestion, readAppealReply,
  readHearerReply, rule, sidesThatMayAppeal, testimonyAppealEnabled,
} from '../core/testimony_appeal.ts';
import type { Appeal, AppealRecord, HearerPlace, SideAppeal } from '../core/testimony_appeal.ts';
import { resolveEnforcerFailoverChain } from './stages_panel.ts';
import { getInitPromptsForCheckpoint, ROUND_STEP_DEADLINE_MS } from './stages_rounds.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type { DebateCheckpoint, ModelSeatConfig, OrchestratorTransports } from './types.ts';

const STAGE = 'TESTIMONY_APPEAL' as const;
const FAILS = 2;
const HEARER_TIME_MS = 300_000;

/** The appeal is the next stage where the judges' page would be, and an entry counts or concedes. */
export function withAppealNext(cp: DebateCheckpoint): DebateCheckpoint {
  const state = cp.bad_testimony_dashboard;
  const due = testimonyAppealEnabled() && cp.stage_cursor === 'PANEL_BUILD' && !state?.appeal && Boolean(cp.seats) && sidesThatMayAppeal(state).length > 0;
  return due ? { ...cp, stage_cursor: STAGE } : cp;
}

const textsOf = (cp: DebateCheckpoint): { kjv: Map<string, string>; lexicon: Map<string, string> } => {
  const { kjvMap, lexiconMap } = buildCheckpointKjvAndLexiconMaps(cp);
  return { kjv: kjvMap, lexicon: lexiconMap };
};
const bare = (m: string | undefined): string => String(m || '').trim().toLowerCase().split('/').pop()!.replace(/\./g, '-');
const makerOf = (m: ModelSeatConfig): string => (m.api_model.includes('/') ? m.api_model.split('/')[0] : m.fam).toLowerCase();
const wasCut = (r: { text: string; finish_reason?: string | null; normalized_finish_reason?: string | null }): boolean =>
  /length|max_tokens/i.test(`${r.finish_reason || ''} ${r.normalized_finish_reason || ''}`) || /\[TRUNCATED:/i.test(r.text);

/** Those who may hear: Sol 6.2 and Ember 1.1 first, then the spares. No debater, no reader who made the entry, no judge. */
export function hearersOf(cp: DebateCheckpoint): ModelSeatConfig[] {
  const cfg = cp.bad_testimony_dashboard?.config;
  const barred = new Set([cp.seats?.defender?.api_model, cp.seats?.challenger?.api_model, cfg?.adminModel, cfg?.backupModel, ...(cp.seats?.judges || []).map(j => j.api_model)].map(bare).filter(Boolean));
  return resolveEnforcerFailoverChain(cp).filter(m => !barred.has(bare(m.api_model)));
}

async function askSide(cp: DebateCheckpoint, transports: OrchestratorTransports, state: BadTestimonyDashboardState, side: BadTestimonySide, s: SideAppeal, costs: DebateCheckpoint['call_costs']): Promise<SideAppeal> {
  const defends = side === 'DEFENDER';
  const seat = defends ? cp.seats!.defender : cp.seats!.challenger;
  const prompts = getInitPromptsForCheckpoint(cp);
  const messages = injectDebaterPostureMessages(
    [
      { role: 'system', content: defends ? prompts.dsys : prompts.csys },
      { role: 'user', content: appealRequest(state, side, cp.rounds, textsOf(cp)) },
      ...(s.sent_back ? [{ role: 'assistant', content: s.replies[0] }, { role: 'user', content: s.sent_back.join('\n') }] : []),
    ],
    defends ? cp.debater_posture_exchanges?.defender : cp.debater_posture_exchanges?.challenger,
  );
  const stage = `${STAGE}_${side}${s.sent_back ? '_AGAIN' : ''}`;
  const at = Date.now();
  let text = '';
  try {
    const res = await transports.llm.call({
      stage, seat: seat.seat, fam: seat.fam, model: seat.api_model, max_tokens: Math.max(Number(seat.max_tokens || 0), 8192),
      cache_key: `${cp.run_token}:${side.toLowerCase()}:${seat.seat}`, conv_id: `${cp.run_token}:${side.toLowerCase()}:${seat.seat}:appeal`,
      messages, stepDeadlineMs: at + ROUND_STEP_DEADLINE_MS,
    });
    costs.push(toCallCostEntry(stage, seat.seat, seat.api_model, res));
    if (!wasCut(res)) text = String(res.text || '').trim();
  } catch (err) {
    costs.push(toFailedCallCostEntry(stage, seat.seat, seat.api_model, Date.now() - at, err instanceof Error ? err.message : String(err)));
  }
  const read = (raw: string) => readAppealReply(raw, state, side, cp.rounds);
  const closed = (first: string, second: string | null, replies: string[]): SideAppeal => ({ ...s, replies, ...appealsHeard(read(first), second === null ? null : read(second)), done: true });
  if (!text) {
    const fails = (s.fails || 0) + 1;
    if (fails < FAILS) return { ...s, fails };
    return s.sent_back ? { ...closed(s.replies[0], null, s.replies), fails } : { ...s, fails, not_heard: ['no reply came from its side'], done: true };
  }
  if (s.sent_back) return closed(s.replies[0], text, [...s.replies, text]);
  const first = read(text);
  if (first.no_appeal) return { ...s, replies: [text], no_appeal: true, done: true };
  const faults = faultsToSend(first);
  return faults.length > 0 ? { ...s, replies: [text], sent_back: faults } : closed(text, null, [text]);
}

async function versesOf(a: Appeal, state: BadTestimonyDashboardState, side: BadTestimonySide, cp: DebateCheckpoint, transports: OrchestratorTransports): Promise<string[]> {
  const { given } = hearerQuestion(a, state, side, cp.rounds, [], textsOf(cp));
  const refs = [...new Map(extractAllCanonicalKjvRefs(given).map(r => [`${r.book} ${r.chapter}:${r.verse}`, r])).values()];
  try {
    const rows = refs.length > 0 && transports.db.readVersesByRefs ? await transports.db.readVersesByRefs(refs) : [];
    return rows.filter(r => r?.text).map(r => `${r.book} ${r.chapter}:${r.verse} "${String(r.text).trim()}"`);
  } catch {
    return [];
  }
}

/** One pass over the two places of an appeal. The places are filled one after the other, so that two makers sit. */
async function hear(a: Appeal, side: BadTestimonySide, cp: DebateCheckpoint, transports: OrchestratorTransports, state: BadTestimonyDashboardState, calls: OverrideCheckCalls): Promise<Appeal> {
  const q = hearerQuestion(a, state, side, cp.rounds, await versesOf(a, state, side, cp, transports), textsOf(cp));
  const all = hearersOf(cp);
  const places: [HearerPlace, HearerPlace] = [{ sat: [], fails: 0, ...a.places?.[0] }, { sat: [], fails: 0, ...a.places?.[1] }];
  const sitting = (p: HearerPlace): ModelSeatConfig | undefined => all.find(m => m.seat === p.sat[p.sat.length - 1]);
  places.forEach((p, n) => {
    if (p.hearing || (p.sat.length > 0 && p.fails < FAILS)) return;
    const other = places[1 - n];
    const beside = sitting(other);
    const next = all.find(m => !p.sat.includes(m.seat) && !other.sat.includes(m.seat) && (!beside || makerOf(m) !== makerOf(beside)));
    if (next) Object.assign(p, { sat: [...p.sat, next.seat], fails: 0, raw: undefined, rows: undefined, lacks: undefined });
    else p.hearing = { model: modelName(sitting(p)?.api_model || 'no hearer'), seat: p.sat[p.sat.length - 1] || '', not_taken: 'no hearer was left', no_spare: true };
  });
  await Promise.all(places.map(async p => {
    const who = sitting(p);
    if (p.hearing || !who) return;
    const asked: Asked = { seat: who.seat, fam: who.fam, model: who.api_model, max_tokens: 32_768, posture_max_tokens: 8_192, timeout_ms: HEARER_TIME_MS };
    const posture = await signedPosture(calls, asked);
    const again = p.lacks && p.raw ? [{ role: 'assistant' as const, content: p.raw }, { role: 'user' as const, content: [...p.lacks, HEARER_SEND_BACK_CLOSE].join('\n') }] : [];
    const { text, cut } = await ask(calls, asked, `${STAGE}_HEARING${again.length > 0 ? '_AGAIN' : ''}`, [
      { role: 'system', content: posture.length > 0 ? q.system : `${calls.posturePrompt}\n\n${q.system}` },
      ...posture,
      { role: 'user', content: q.user },
      ...again,
    ], true);
    if (!text.trim() || cut) { p.fails += 1; return; }
    const read = readHearerReply(text, q, p.rows);
    const said = { model: modelName(who.api_model), seat: who.seat };
    if (read.items) p.hearing = { ...said, items: read.items };
    else if (p.lacks) p.hearing = { ...said, not_taken: `no whole decision came with its statement and layers (${read.lacks.join(' ')})` };
    else Object.assign(p, { raw: text, rows: read.rows, lacks: read.lacks, fails: 0 });
  }));
  const heard = places.map(p => p.hearing).filter(h => h !== undefined);
  return heard.length === 2 ? rule({ ...a, hearings: heard }) : { ...a, places };
}

export async function stageTestimonyAppeal(cp: DebateCheckpoint, transports: OrchestratorTransports): Promise<DebateCheckpoint> {
  const state = cp.bad_testimony_dashboard!;
  const costs: DebateCheckpoint['call_costs'] = [];
  const next = (appeal: AppealRecord, over?: BadTestimonyDashboardState): DebateCheckpoint => ({
    ...cp,
    bad_testimony_dashboard: over || { ...state, appeal },
    call_costs: [...cp.call_costs, ...costs],
    stage_cursor: over || appeal.done ? 'PANEL_BUILD' : STAGE,
  });
  const record: AppealRecord = state.appeal || { sides: {}, struck_entries: [], struck_keystone_lines: [] };
  try {
    const sides = sidesThatMayAppeal(state);
    const of = (s: BadTestimonySide): SideAppeal => record.sides[s] || { replies: [], appeals: [] };
    if (sides.some(s => !of(s).done)) {
      const asked = await Promise.all(sides.map(async s => [s, of(s).done ? of(s) : await askSide(cp, transports, state, s, of(s), costs)] as const));
      return next({ ...record, sides: Object.fromEntries(asked) });
    }
    if (sides.some(s => of(s).appeals.some(a => !a.outcome))) {
      const calls: OverrideCheckCalls = {
        runToken: cp.run_token, stage: STAGE, llm: transports.llm, posturePrompt: getEffectiveReaderPosturePrompt(true, []),
        isPostureAccepted: raw => checkReaderPostureReply(raw).placed, postures: new Map(), stepDeadlineMs: Date.now() + ROUND_STEP_DEADLINE_MS,
        onCall: (stage, seat, model, ms, res, error) => costs.push(res ? toCallCostEntry(stage, seat, model, res) : toFailedCallCostEntry(stage, seat, model, ms, error || '')),
      };
      const heard = await Promise.all(sides.map(async s => [s, { ...of(s), appeals: await Promise.all(of(s).appeals.map(a => (a.outcome ? a : hear(a, s, cp, transports, state, calls)))) }] as const));
      return next({ ...record, sides: Object.fromEntries(heard) });
    }
    const after = afterAppeals(state, record, cp.rounds);
    if (state.config?.studentViewEnabled) {
      const { kjvMap, lexiconMap } = buildCheckpointKjvAndLexiconMaps({ ...cp, bad_testimony_dashboard: after });
      after.student_report = buildStudentBadTestimonyReportJson(after, [], cp.rounds, kjvMap, lexiconMap);
    }
    return next(record, after);
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    return next({ ...record, done: true }, { ...state, appeal: { ...record, done: true }, warnings: [...(state.warnings || []), `THE APPEAL WAS NOT FINISHED, EVERY ENTRY STANDS: ${why}`] });
  }
}
