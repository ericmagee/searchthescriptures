/**
 * The declared keystone line of a round goes back to its own side once, before any reader sees the round
 * (core/frozen_keystone.ts; words of W3, words_frozen_keystone_d7.md, sections 2 and 3a, md5
 * 854586fc7e0141539429ec2f9bea4bc4, word for word). One short call; the round is not written again.
 */
import {
  checkKeystoneLine,
  saysItChangesTheKeystone,
  withHeadingSetByTheEngine,
  declaredKeystone,
  keystoneLinesOfTheOtherSide,
  keystoneWords,
  frozenKeystoneEnabled,
  retypedKeystoneLine,
  withMarkAfterNumber,
  withRetypedKeystoneLine,
  withReturnedKeystone,
} from '../core/frozen_keystone.ts';
import type { KeystoneSide } from '../core/frozen_keystone.ts';
import { injectDebaterPostureMessages } from '../core/debater_posture.ts';
import { ORDER7_V2_KEYSTONE_SYSTEM_PROMPT, resolveBadTestimonyDashboardConfig } from '../core/bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState } from '../core/bad_testimony_dashboard.ts';
import { getEffectiveReaderPosturePrompt } from '../core/bad_testimony_dashboard.ts';
import { callDashboardModelWithRetry, ensureOrder7PostureSigned } from './stages_dashboard.ts';
import { ROUND_STEP_DEADLINE_MS } from './stages_rounds.ts';
import { toCallCostEntry } from './transports.ts';
import type { CallCostEntry, DebateCheckpoint, KeystoneLineRecord, OrchestratorTransports, RoundKey, StageId, TopicAnswerReading } from './types.ts';

export const MARK_OPENING = 'Your DECLARED CHAIN does not bear the mark KEYSTONE: before its last link and before no other.';
export const ONE_SENTENCE_OPENING =
  'Your keystone holds more than one sentence. Write it as one claim sentence, then Footing: and the footing it exhibits, on the same line.';
/** A topic or a claim that has its own mark at the end gets no second one. */
const withStop = (s: string): string => (/[.?!]["\u201d]?$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
export const topicOpening = (topic: string): string =>
  `Your last link does not answer the topic. The topic is: ${withStop(topic)} Your last link must be your own answer to it: a claim that a verse could speak against.`;
/** The question is W3's (draft 7, 3a); the form of the answer is W2's (Wall 20642 C 2). */
export const topicQuestion = (topic: string, line: string): string =>
  [
    `The topic is: ${withStop(topic)} The side's keystone is: ${withStop(line)} Is this line the side's own answer to the topic? A line that hedges, leaves the topic undecided, or states only that scripture is true is NO. Quote the words of the line that answer it, or write NONE. On NO, one sentence says what of the topic the line leaves unanswered.`,
    'Return strict JSON and nothing else: {"items":[{"num":1,"answer":"YES|NO","quote":"<the words of the line, or NONE>","unanswered":"<on NO, the sentence; on YES, NONE>"}]}',
  ].join('\n');
export const CHAIN_CLOSING =
  'Write your DECLARED CHAIN section again, and nothing else. Change only what this page names; your other links stay word for word. The rest of your round is not asked for again.';
export const HEADING_OPENING = 'Your round does not bear the heading MY KEYSTONE, AS DECLARED:.';
export const DIFFERS_OPENING =
  'The line under MY KEYSTONE, AS DECLARED: differs from the line you declared in Round 1.';
export const RETYPE_CLOSING =
  'Return ONLY the heading MY KEYSTONE, AS DECLARED: and that one line, and nothing else. If the line differs again, the declared line and the line you return go to the readers, and a changed claim concedes your keystone.';

const MAP_KEY = { D1: 'CR1', C1: 'DR1', D2: 'CR2', C2: 'DR2', D3: 'CR3', C3: 'DR3', D4: 'CR4', C4: 'DR4' } as const;
const sideOf = (roundKey: RoundKey): 'defender' | 'challenger' => (roundKey[0] === 'D' ? 'defender' : 'challenger');
const upper = (s: 'defender' | 'challenger'): KeystoneSide => (s === 'defender' ? 'DEFENDER' : 'CHALLENGER');
const firstRound = (cp: DebateCheckpoint, side: 'defender' | 'challenger'): string =>
  String((side === 'defender' ? cp.rounds.CR1 : cp.rounds.DR1) || '');

const topicOf = (cp: DebateCheckpoint): string => String(cp.request?.topic || '').trim().replace(/\.$/, '');

/** The text of the round, everywhere a later step reads it. */
function withRoundText(cp: DebateCheckpoint, roundKey: RoundKey, text: string): DebateCheckpoint {
  const side = sideOf(roundKey);
  const was = String(cp.rounds[MAP_KEY[roundKey]] || '');
  if (was === text) return cp;
  const hist = cp.conversation_history;
  const swap = <T extends { role: string; content: string }>(h: T[]): T[] => {
    const i = h.map(m => m.role === 'assistant' && m.content === was).lastIndexOf(true);
    return i < 0 ? h : h.map((m, j) => (j === i ? { ...m, content: text } : m));
  };
  return {
    ...cp,
    rounds: { ...cp.rounds, [MAP_KEY[roundKey]]: text },
    round_records: cp.round_records.map(r => (r.round_key === roundKey ? { ...r, text } : r)),
    ...(hist ? { conversation_history: { ...hist, [side]: swap(hist[side]) } } : {}),
  };
}

const withRecord = (cp: DebateCheckpoint, rec: KeystoneLineRecord): DebateCheckpoint => ({
  ...cp,
  keystone_lines: [...(cp.keystone_lines || []).filter(r => r.round_key !== rec.round_key), rec],
});

const keystoneFaultOpenings = (faults: string[]): string[] => [
  ...(faults.some(f => f !== 'MORE_THAN_ONE_SENTENCE') ? [MARK_OPENING] : []),
  ...(faults.includes('MORE_THAN_ONE_SENTENCE') ? [ONE_SENTENCE_OPENING] : []),
];

/** The keystone lines of the other side that stood before this round. */
const others = (cp: DebateCheckpoint, roundKey: RoundKey): string[] => keystoneLinesOfTheOtherSide(cp.rounds as Record<string, string>, MAP_KEY[roundKey]);

/** The sides whose keystone gave no answer to the topic, also after the one return for it. */
export const sidesWithoutTopicAnswer = (cp: Pick<DebateCheckpoint, 'keystone_lines'>): KeystoneSide[] =>
  (cp.keystone_lines || []).filter(r => r.no_topic_answer).map(r => upper(sideOf(r.round_key)));

/** What the page of this round says; '' where the line stands as it should, or there is nothing to compare. */
export function keystoneLinePage(cp: DebateCheckpoint, roundKey: RoundKey, answersNoTopic = false): string {
  const side = sideOf(roundKey);
  const text = String(cp.rounds[MAP_KEY[roundKey]] || '');
  const declared = declaredKeystone(firstRound(cp, side), upper(side));
  if (roundKey[1] === '1') {
    const once = cp.pending_keystone_line?.chain_sent === true;
    const openings = [
      ...(once ? [] : keystoneFaultOpenings(declared.faults)),
      ...(answersNoTopic ? [topicOpening(topicOf(cp))] : []),
    ];
    return openings.length > 0 ? [...openings, CHAIN_CLOSING].join('\n') : '';
  }
  if (!declared.line) return '';
  const c = checkKeystoneLine(declared.line, text, others(cp, roundKey));
  if (c.state === 'SAME') return '';
  return [
    c.state === 'MISSING' ? HEADING_OPENING : DIFFERS_OPENING,
    `YOUR DECLARED LINE: ${c.declared}`,
    ...(c.state === 'DIFFERENT' ? [`THE LINE OF THIS ROUND: ${c.wrote}`] : []),
    RETYPE_CLOSING,
  ].join('\n');
}

/** After a round is whole: straight on, or first to its side. A debate begun before the setting is left as it is. */
export function afterRoundKeystoneLine(cp: DebateCheckpoint, roundKey: RoundKey): DebateCheckpoint {
  if (!frozenKeystoneEnabled() || cp.pending_round_retry || cp.flags?.regrade) return cp;
  const side = sideOf(roundKey);
  const first = `${roundKey[0]}1` as RoundKey;
  let out = cp;
  if (roundKey === first) out = withRoundText(cp, roundKey, withMarkAfterNumber(firstRound(cp, side)));
  else if (!cp.keystone_lines?.some(r => r.round_key === first)) return cp;
  // Every round 1 goes to the two readers of the keystone first; a later round only where its line differs.
  if (roundKey !== first) {
    const { claim, line } = declaredKeystone(firstRound(out, side), upper(side));
    if (!keystoneLinePage(out, roundKey)) return withRecord(out, { round_key: roundKey, state: 'SAME', declared: claim });
    // A side that says it narrows, changes or takes back its keystone has made no miss type: its own word stands (2c).
    const { wrote } = checkKeystoneLine(line, String(out.rounds[MAP_KEY[roundKey]] || ''), others(out, roundKey));
    if (wrote && saysItChangesTheKeystone(claim, wrote)) return withRecord(out, { round_key: roundKey, state: 'OWN_WORD_STANDS', declared: claim, wrote });
  }
  return { ...out, pending_keystone_line: { round_key: roundKey, next_stage: cp.stage_cursor }, stage_cursor: 'KEYSTONE_LINE' as StageId };
}

/** The two keystone readers on one question: is the last declared line the side's own answer to the topic? */
async function askWhetherItAnswersTheTopic(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  line: string,
  stepDeadlineMs: number,
): Promise<{ cp: DebateCheckpoint; readings: TopicAnswerReading[] }> {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const addedCosts: CallCostEntry[] = [];
  const posture = await ensureOrder7PostureSigned({
    cp, transports, cfg, addedCosts, stepDeadlineMs,
    prevDash: { order7_posture: cp.keystone_reader_posture } as BadTestimonyDashboardState,
  });
  const readings = await Promise.all(
    (['terra-C', 'terra-D'] as const).map(async (seat): Promise<TopicAnswerReading> => {
      const mine = seat === 'terra-C' ? 'terra_c' : 'terra_d';
      const { parsedObj } = await callDashboardModelWithRetry(
        cp,
        transports,
        {
          role: 'ORDER7_KEYSTONE',
          stage: `KEYSTONE_ANSWERS_TOPIC_${seat.toUpperCase().replace('-', '_')}`,
          seat,
          model: cfg.order7Model,
          fam: cfg.order7Fam,
          maxTokens: cfg.order7MaxCompletionTokens,
          temperature: null,
          timeoutMs: Math.min(cfg.order7TimeoutMs, 180_000),
          stream: false,
          systemPrompt: ORDER7_V2_KEYSTONE_SYSTEM_PROMPT.split('\n').slice(0, 2).join('\n'),
          userPrompt: topicQuestion(topicOf(cp), line),
          requiredArrayKey: 'items',
          postureTurns: { prompt: getEffectiveReaderPosturePrompt(), reply: posture[`${mine}_reply`], accepted: posture[`${mine}_accepted`] },
        },
        addedCosts,
        stepDeadlineMs,
      );
      const it = ((parsedObj?.items as Array<Record<string, unknown>> | undefined) || [])[0] || {};
      const answer = String(it.answer || '').trim().toUpperCase();
      return {
        seat,
        line,
        answer: answer === 'YES' || answer === 'NO' ? answer : 'NO_ANSWER',
        quote: String(it.quote || '').trim(),
        unanswered: String(it.unanswered || '').trim(),
      };
    }),
  );
  return { cp: { ...cp, keystone_reader_posture: posture, call_costs: [...cp.call_costs, ...addedCosts] }, readings };
}

export async function stageKeystoneLine(cpIn: DebateCheckpoint, transports: OrchestratorTransports): Promise<DebateCheckpoint> {
  let cp = cpIn;
  const pending = cp.pending_keystone_line;
  if (!pending || !cp.seats) throw new Error('KEYSTONE_LINE: no round waits for its keystone line');
  const { round_key: roundKey } = pending;
  const side = sideOf(roundKey);
  const seat = cp.seats[side];
  const text = String(cp.rounds[MAP_KEY[roundKey]] || '');
  const declared = declaredKeystone(firstRound(cp, side), upper(side));
  const isFirst = roundKey[1] === '1';
  const theirs = isFirst ? [] : others(cp, roundKey);
  const before = isFirst ? null : checkKeystoneLine(declared.line, text, theirs);
  /** Round 1, read again after a return that changed its keystone. */
  const earlier = pending.chain_sent || pending.topic_sent ? cp.keystone_lines?.find(r => r.round_key === roundKey) : undefined;
  const on = (c: DebateCheckpoint): DebateCheckpoint => ({ ...c, pending_keystone_line: null, stage_cursor: pending.next_stage });
  const stepDeadlineMs = Date.now() + ROUND_STEP_DEADLINE_MS;
  let readings: TopicAnswerReading[] = [];
  if (isFirst && declared.line) {
    try {
      ({ cp, readings } = await askWhetherItAnswersTheTopic(cp, transports, declared.claim, stepDeadlineMs));
    } catch (e) {
      // Without two readings nothing goes back on this ground.
      readings = [{ seat: 'BOTH', answer: 'NO_ANSWER', quote: '', unanswered: String((e as Error)?.message || e).slice(0, 300) }];
    }
  }
  const base = {
    round_key: roundKey,
    ...(before?.wrote ? { wrote: before.wrote } : {}),
    ...(earlier?.wrote ? { wrote: earlier.wrote } : {}),
    ...(readings.length > 0 || earlier?.answers_topic ? { answers_topic: [...(earlier?.answers_topic || []), ...readings] } : {}),
  };
  const answersNot = readings.length === 2 && readings.every(r => r.answer === 'NO');
  const page = keystoneLinePage(cp, roundKey, answersNot && !pending.topic_sent);
  if (!page) {
    return on(withRecord(cp, {
      ...base, state: earlier?.state ?? 'SAME', declared: declared.claim,
      ...(answersNot ? { no_topic_answer: true } : {}), ...(earlier?.note ? { note: earlier.note } : {}),
    }));
  }

  /** A heading that is missing still is set by the engine, and nothing is conceded for that alone (2b2). */
  const headed = (c: DebateCheckpoint): DebateCheckpoint =>
    before?.state === 'MISSING' ? withRoundText(c, roundKey, withHeadingSetByTheEngine(declared.claim, text)) : c;
  let reply = '';
  let paid: DebateCheckpoint;
  try {
    const res = await transports.llm.call({
      stage: 'KEYSTONE_LINE',
      seat: seat.seat,
      fam: seat.fam,
      model: seat.api_model,
      max_tokens: Math.max(Number(seat.max_tokens || 0), 8192),
      cache_key: `${cp.run_token}:${side}:${seat.seat}`,
      conv_id: `${cp.run_token}:${side}:${seat.seat}`,
      messages: injectDebaterPostureMessages(
        [...(cp.conversation_history?.[side] || [{ role: 'assistant', content: text }]), { role: 'user', content: page }],
        cp.debater_posture_exchanges?.[side],
      ),
      stepDeadlineMs,
    });
    reply = res.text;
    paid = { ...cp, call_costs: [...cp.call_costs, toCallCostEntry('KEYSTONE_LINE', seat.seat, seat.api_model, res)] };
    cp = paid;
    // An empty reply, or one cut by its length, is a call that failed, as in the other steps of the engine.
    const finish = String(res.normalized_finish_reason || res.finish_reason || '').toLowerCase();
    if (!String(reply || '').trim() || finish === 'length' || finish === 'max_tokens') {
      throw new Error(`the reply was ${String(reply || '').trim() ? 'cut by its length' : 'empty'} (finish_reason=${finish || 'unknown'})`);
    }
  } catch (e) {
    // A call that failed is no word of the side: nothing is held against it.
    return on(withRecord(headed(cp), { ...base, state: 'NOT_ASKED', declared: declared.claim, note: String((e as Error)?.message || e).slice(0, 300) }));
  }

  if (isFirst) {
    const mended = withReturnedKeystone(text, reply, upper(side));
    const next = mended == null ? paid : withRoundText(paid, roundKey, mended);
    const now = declaredKeystone(firstRound(next, side), upper(side));
    const changed = keystoneWords(now.claim) !== keystoneWords(declared.claim);
    const done = withRecord(next, {
      ...base, declared: now.claim, wrote: earlier?.wrote ?? declared.claim,
      state: now.faults.length === 0 && (changed || declared.faults.length > 0 || earlier?.state === 'RETYPED') ? 'RETYPED' : 'STANDS_AS_SENT',
      // The same sentence again is no answer either; nobody is asked about it twice.
      ...(answersNot && !changed ? { no_topic_answer: true } : {}),
      ...(mended == null ? { note: 'the reply held no DECLARED CHAIN' } : {}),
    });
    // Another keystone than the one the readers read goes to them again: it may answer the topic now, or no longer.
    return changed && now.claim
      ? { ...done, pending_keystone_line: { ...pending, chain_sent: true, topic_sent: pending.topic_sent || answersNot }, stage_cursor: 'KEYSTONE_LINE' as StageId }
      : on(done);
  }
  const retyped = retypedKeystoneLine(declared.line, reply, theirs);
  const right = checkKeystoneLine(declared.line, `MY KEYSTONE, AS DECLARED: ${retyped}`).state === 'SAME';
  // A reply that is no such line comes into no round: the line the side wrote first stands for the readers.
  // The side's last word stands in the round, right or not: the readers get that line beside the declared one.
  return on(withRecord(retyped ? withRoundText(paid, roundKey, withRetypedKeystoneLine(declared.line, text, retyped, theirs)) : headed(paid), {
    ...base, declared: declared.claim, state: right ? 'RETYPED' : retyped || before?.state === 'DIFFERENT' ? 'DIFFERENT_AGAIN' : 'MISSING_AGAIN', ...(right || !retyped ? {} : { wrote_again: retyped }),
  }));
}
