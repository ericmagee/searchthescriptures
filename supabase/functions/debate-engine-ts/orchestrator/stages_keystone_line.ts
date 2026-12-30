/**
 * The declared keystone line of a round goes back to its own side once, before any reader sees the round
 * (core/frozen_keystone.ts; words of W3, words_frozen_keystone_d7.md, sections 2 and 3a, md5
 * 854586fc7e0141539429ec2f9bea4bc4, word for word). One short call; the round is not written again.
 */
import {
  checkKeystoneLine,
  saysItChangesTheKeystone,
  withHeadingSetByTheEngine,
  declaredFooting,
  declaredKeystone,
  keystoneLinesOfTheOtherSide,
  keystoneWords,
  nullKeystones,
  frozenKeystoneEnabled,
  retypedKeystoneLine,
  withMarkAfterNumber,
  withRetypedKeystoneLine,
  withReturnedKeystone,
} from '../core/frozen_keystone.ts';
import type { KeystoneSide } from '../core/frozen_keystone.ts';
import { ACT_FORM, actQuestion, actsAreAsked, declaredActOf, quoteStandsInLine, type ActApproval } from '../core/declared_act.ts';
import { injectDebaterPostureMessages } from '../core/debater_posture.ts';
import { addedTextsOf, setIn, type AddedTexts } from '../core/debater_added_texts.ts';
import { extractDashboardJsonObject } from '../core/bad_testimony_dashboard.ts';
import { injectEnforcerPostureTurns } from '../prompts/panel_prompts.ts';
import { resolveEnforcerFailoverChain, seatMaxTokens } from './stages_panel.ts';
import { ROUND_STEP_DEADLINE_MS } from './stages_rounds.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type { DebateCheckpoint, KeystoneApproval, KeystoneLineRecord, OrchestratorTransports, RoundKey, StageId } from './types.ts';

export const MARK_OPENING = 'Your DECLARED CHAIN does not bear the mark KEYSTONE: before its last link and before no other.';
export const ONE_SENTENCE_OPENING =
  'Your keystone holds more than one sentence. Write it as one claim sentence, then Footing: and the footing it exhibits, on the same line.';
/** A topic or a claim that has its own mark at the end gets no second one. */
const withStop = (s: string): string => (/[.?!]["\u201d]?$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
/** The page back to a side whose keystone was not approved (W3, Wall 20746, 3). */
export const notApprovedOpening = (topic: string, undecided: string): string =>
  [
    'The Central Enforcer did not approve your keystone: it takes no firm position on the topic.',
    `The topic is: ${withStop(topic)}`,
    ...(undecided ? [`What it leaves undecided: "${withStop(undecided)}"`] : []),
    'If the line you return is not approved, your keystone is NULL and your side cannot win.',
  ].join(' ');
const notApproved = (own: AddedTexts, topic: string, undecided: string): string =>
  setIn(own.KEYSTONE_NOT_APPROVED, {
    TOPIC: withStop(topic),
    UNDECIDED: undecided ? setIn(own.KEYSTONE_UNDECIDED, { UNDECIDED: withStop(undecided) }) : '',
  });
/** The page back to a side that declared no keystone (W4, W3 and W1, Wall 20771, 3 b). */
export const NONE_DECLARED_OPENING =
  'You declared no keystone: your DECLARED CHAIN is missing, or its last link has no words. If the chain you return has no keystone, your keystone is NULL and your side cannot win.';
/** The question and the form of its answer: W3, Walls 20746 (2) and 20748 (1), with the sentence of W4, Wall 20749 A 1. */
export const approvalQuestion = (topic: string, line: string, footing: string, act?: { line: string; footing: string } | null): string =>
  [
    `The topic is: ${withStop(topic)} One side's keystone line is: ${withStop(line)} The footing the side declared with it: ${withStop(footing || 'NONE DECLARED')} You check only that the line takes a FIRM position on the topic, not whether the position is right. A line takes a firm position where it gives its own answer to the topic in plain words. A line that hedges, says "may", "perhaps" or "it seems", leaves the topic open, or states only that scripture is true takes no firm position. A line that is firm on another matter, from which an answer to the topic could only be drawn, does not answer the topic. A line that names its claim as an inference, or marks it [L4], is not less firm for that. Quote the words of the line that take the position, or write NONE. Write one statement that says why the line is or is not a firm position on this topic. On NOT APPROVED, say what of the topic the line leaves undecided. Under \`layers\` give what the declared footing names, as the side gives it; where no footing is declared, write NONE DECLARED. The layers show what the line claims. You do not judge the footing or the claim, and you add no verse of your own.`,
    ...(act ? [actQuestion(act.line, act.footing)] : []),
    'Return strict JSON and nothing else: {"items":[{"num":1,"answer":"APPROVED|NOT APPROVED","quote":"[the words of the line, or NONE]","statement":"[one sentence]","undecided":"[on NOT APPROVED, the sentence; on APPROVED, NONE]","layers":{"l1":"...","l2":"...","l3":"...","links":"...","l4":"..."}}' + (act ? `,${ACT_FORM}` : '') + ']}',
  ].join('\n');
export const CHAIN_CLOSING =
  'Write your DECLARED CHAIN section again, and nothing else. Change only what this page names; your other links stay word for word. The rest of your round is not asked for again.';
/** Where the whole chain is missing there are no other links to keep (W3, Wall 20770, 3). */
export const WHOLE_CHAIN_CLOSING = CHAIN_CLOSING.replace(' Change only what this page names; your other links stay word for word.', '');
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

const keystoneFaultOpenings = (own: AddedTexts, faults: string[]): string[] => [
  ...(faults.some(f => f !== 'MORE_THAN_ONE_SENTENCE') ? [own.KEYSTONE_MARK] : []),
  ...(faults.includes('MORE_THAN_ONE_SENTENCE') ? [own.KEYSTONE_ONE_SENTENCE] : []),
];

/** The keystone lines of the other side that stood before this round. */
const others = (cp: DebateCheckpoint, roundKey: RoundKey): string[] => keystoneLinesOfTheOtherSide(cp.rounds as Record<string, string>, MAP_KEY[roundKey]);

/** What the page of this round says; '' where the line stands as it should, or there is nothing to compare. */
export function keystoneLinePage(cp: DebateCheckpoint, roundKey: RoundKey, refused?: KeystoneApproval): string {
  const side = sideOf(roundKey);
  const own = addedTextsOf(side, String(cp.request?.[side]?.profile || ''));
  const text = String(cp.rounds[MAP_KEY[roundKey]] || '');
  const declared = declaredKeystone(firstRound(cp, side), upper(side));
  if (roundKey[1] === '1') {
    const once = cp.pending_keystone_line?.chain_sent === true;
    if (!keystoneWords(declared.claim)) return text.trim() ? [own.KEYSTONE_NONE_DECLARED, declared.link ? own.KEYSTONE_CHAIN_AGAIN : own.KEYSTONE_WHOLE_CHAIN_AGAIN].join('\n') : '';
    const openings = [
      ...(once ? [] : keystoneFaultOpenings(own, declared.faults)),
      ...(refused ? [notApproved(own, topicOf(cp), refused.undecided)] : []),
    ];
    return openings.length > 0 ? [...openings, own.KEYSTONE_CHAIN_AGAIN].join('\n') : '';
  }
  if (!declared.line) return '';
  const c = checkKeystoneLine(declared.line, text, others(cp, roundKey));
  if (c.state === 'SAME') return '';
  return [
    c.state === 'MISSING' ? own.KEYSTONE_HEADING : own.KEYSTONE_DIFFERS,
    setIn(own.KEYSTONE_DECLARED_LINE, { LINE: c.declared }),
    ...(c.state === 'DIFFERENT' ? [setIn(own.KEYSTONE_LINE_OF_THIS_ROUND, { LINE: String(c.wrote) })] : []),
    own.KEYSTONE_RETYPE,
  ].join('\n');
}

/** After a round is whole: straight on, or first to its side. A debate begun before the setting is left as it is. */
export function afterRoundKeystoneLine(cp: DebateCheckpoint, roundKey: RoundKey): DebateCheckpoint {
  if (!frozenKeystoneEnabled() || cp.pending_round_retry || cp.flags?.regrade) return cp;
  const side = sideOf(roundKey);
  const first = `${roundKey[0]}1` as RoundKey;
  let out = cp;
  if (roundKey === first) out = withRoundText(cp, roundKey, withMarkAfterNumber(firstRound(cp, side)));
  // A keystone that is NULL is not evaluated: its line is not compared, and nothing goes back for it.
  else if (!cp.keystone_lines?.some(r => r.round_key === first) || nullKeystones(cp).some(k => k.side === upper(side))) return cp;
  // Every round 1 goes to the Central Enforcer first; a later round goes back only where its line differs.
  if (roundKey !== first) {
    const { claim, line } = declaredKeystone(firstRound(out, side), upper(side));
    if (!keystoneLinePage(out, roundKey)) return withRecord(out, { round_key: roundKey, state: 'SAME', declared: claim });
    // A side that says it narrows, changes or takes back its keystone has made no miss type: its own word stands (2c).
    const { wrote } = checkKeystoneLine(line, String(out.rounds[MAP_KEY[roundKey]] || ''), others(out, roundKey));
    if (wrote && saysItChangesTheKeystone(claim, wrote)) return withRecord(out, { round_key: roundKey, state: 'OWN_WORD_STANDS', declared: claim, wrote });
  }
  return { ...out, pending_keystone_line: { round_key: roundKey, next_stage: cp.stage_cursor }, stage_cursor: 'KEYSTONE_LINE' as StageId };
}

const str = (v: unknown): string => String(v ?? '').trim();
/** Each item is read by its own number: a second item, or its absence, changes nothing of the first. */
function itemOf(text: string, num: 1 | 2): Record<string, unknown> | undefined {
  const items = extractDashboardJsonObject(text)?.items;
  const all = (Array.isArray(items) ? items : []).filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object');
  return all.find(x => Number(x.num) === num) ?? (num === 1 && all[0] && Number(all[0].num) !== 2 ? all[0] : undefined);
}

/** One answer as given; null where it cannot be read. `whole` is false where a layer is left blank. */
export function readApproval(text: string, seat: string, line: string): { approval: KeystoneApproval; whole: boolean } | null {
  const it = itemOf(text, 1);
  const answer = str(it?.answer).toUpperCase().replace(/[\s_]+/g, ' ').replace(/\.$/, '');
  const statement = str(it?.statement);
  if (!it || (answer !== 'APPROVED' && answer !== 'NOT APPROVED') || !keystoneWords(statement)) return null;
  const layers = declaredLayers(it);
  const none = (v: string): string => (/^none\b.{0,12}$/i.test(v) ? '' : v);
  return {
    approval: { seat, answer, line, quote: str(it.quote), statement, undecided: none(str(it.undecided)), ...(Object.keys(layers).length > 0 ? { layers } : {}) },
    whole: ['l1', 'l2', 'l3', 'l4'].every(k => layers[k]),
  };
}

function declaredLayers(it: Record<string, unknown>): Record<string, string> {
  // "layers": "NONE DECLARED" says it of each layer.
  const none4 = typeof it.layers === 'string' && /^none\s+declared\b/i.test(it.layers.trim());
  const given = (none4 ? { l1: it.layers, l2: it.layers, l3: it.layers, l4: it.layers } : it.layers && typeof it.layers === 'object' ? it.layers : {}) as Record<string, unknown>;
  return Object.fromEntries(
    ['l1', 'l2', 'l3', 'links', 'l4'].map(k => [k, typeof given[k] === 'object' && given[k] ? JSON.stringify(given[k]) : str(given[k])]).filter(([, v]) => v),
  );
}

/** The answer on the declared act; null where it cannot be read, or approves words that do not stand in the line. */
export function readActApproval(text: string, seat: string, act: { link: string; line: string }): ActApproval | null {
  const it = itemOf(text, 2);
  const answer = str(it?.answer).toUpperCase().replace(/[\s_]+/g, ' ').replace(/\.$/, '');
  const statement = str(it?.statement);
  const quote = str(it?.quote).replace(/^["\u201c]+|["\u201d]+$/g, '').trim();
  if (!it || (answer !== 'APPROVED' && answer !== 'NOT APPROVED') || !keystoneWords(statement)) return null;
  if (answer === 'APPROVED' && !quoteStandsInLine(quote, act.line)) return null;
  const layers = declaredLayers(it);
  return { seat, answer, link: act.link, line: act.line, quote, statement, ...(Object.keys(layers).length > 0 ? { layers } : {}) };
}

/** Two calls and the one return to the side stand in one step. */
const APPROVAL_TIMEOUT_MS = 240_000;

/**
 * The Central Enforcer approves the keystone of either side (operator, 17:15 and 17:17 CST 12-28, Walls 20741 and
 * 20743). An answer that failed, was cut or cannot be read is asked for once more; then nothing is held against the side.
 */
async function askForApproval(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  line: string,
  footing: string,
  stepDeadlineMs: number,
  act: { link: string; line: string; footing: string } | null,
): Promise<{ cp: DebateCheckpoint; approval: KeystoneApproval; act?: ActApproval }> {
  const seat = resolveEnforcerFailoverChain(cp)[0];
  if (!seat) return { cp, approval: { seat: 'NONE', answer: 'NOT ASKED', line, quote: '', statement: 'No Central Enforcer is seated.', undecided: '' } };
  const messages = injectEnforcerPostureTurns(
    [
      { role: 'system', content: 'You are the CENTRAL ENFORCER (`E-CENTRAL-REF`).' },
      { role: 'user', content: approvalQuestion(topicOf(cp), line, footing, act) },
    ],
    cp.enforcer_posture_exchanges?.[seat.seat],
  );
  const costs = [...cp.call_costs];
  let best: KeystoneApproval | null = null;
  let whole = false;
  let onAct: ActApproval | null = null;
  let why = '';
  for (const stage of ['KEYSTONE_APPROVAL', 'KEYSTONE_APPROVAL_RETRY']) {
    const t0 = Date.now();
    try {
      const res = await transports.llm.call({
        stage, seat: seat.seat, fam: seat.fam, model: seat.api_model, max_tokens: seatMaxTokens(seat), timeout_ms: APPROVAL_TIMEOUT_MS, stepDeadlineMs,
        cache_key: `${cp.run_token}:keystone-approval:${seat.seat}`, conv_id: `${cp.run_token}:keystone-approval:${seat.seat}`, messages,
      });
      costs.push(toCallCostEntry(stage, seat.seat, seat.api_model, res));
      const finish = String(res.normalized_finish_reason || res.finish_reason || '').toLowerCase();
      const cut = finish === 'length' || finish === 'max_tokens';
      const read = cut ? null : readApproval(String(res.text || ''), seat.seat, line);
      // An answer that is whole stands; the second call, made for the act alone, does not decide the keystone again.
      if (!whole) best = read?.approval ?? best;
      whole = whole || read?.whole === true;
      if (act && !onAct && !cut) onAct = readActApproval(String(res.text || ''), seat.seat, act);
      if (whole && (!act || onAct)) break;
      if (!read) why = `the answer could not be read (finish_reason=${finish || 'unknown'})`;
    } catch (e) {
      why = String((e as Error)?.message || e).slice(0, 300);
      costs.push(toFailedCallCostEntry(stage, seat.seat, seat.api_model, Date.now() - t0, why));
    }
  }
  return {
    cp: { ...cp, call_costs: costs },
    approval: best ?? { seat: seat.seat, answer: 'NOT ASKED', line, quote: '', statement: `Asked twice without an answer: ${why}.`, undecided: '' },
    ...(act ? { act: onAct ?? { seat: seat.seat, answer: 'NOT ASKED', link: act.link, line: act.line, quote: '', statement: 'Asked twice without an answer that could be read.' } } : {}),
  };
}

/** What the record holds of a side that declared no keystone, also after its return: a last link without words is taken out with it. */
const noneDeclared = (link: string | null): Partial<KeystoneLineRecord> => ({
  none_declared: true,
  ...(link ? { null_link: link } : {}),
  approvals: [{ seat: 'NONE', answer: 'NO KEYSTONE DECLARED', line: '', quote: '', statement: 'No line stood to be read, also after the one return.', undecided: '' }],
});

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
  let approval: KeystoneApproval | undefined;
  /** The declared act is read once: again only where the line itself is another one after a return. */
  const declaredAct = isFirst && actsAreAsked() ? declaredActOf(text, upper(side)) : null;
  const read = declaredAct && earlier?.act && earlier.act.answer !== 'NOT ASKED' && earlier.act.link === declaredAct.link && earlier.act.line === declaredAct.line ? earlier.act : undefined;
  let act = read;
  if (isFirst && keystoneWords(declared.claim)) {
    const asked = await askForApproval(cp, transports, declared.claim, declaredFooting(text, upper(side)), stepDeadlineMs, read ? null : declaredAct);
    ({ cp, approval } = asked);
    act = asked.act ?? act;
  }
  const base = {
    round_key: roundKey,
    ...(before?.wrote ? { wrote: before.wrote } : {}),
    ...(earlier?.wrote ? { wrote: earlier.wrote } : {}),
    ...(act ? { act } : {}),
    ...(approval || earlier?.approvals ? { approvals: [...(earlier?.approvals || []), ...(approval ? [approval] : [])] } : {}),
  };
  /** There is no line to read, so nobody is asked (W1, Wall 20765 A). */
  const none = isFirst && !approval;
  const refused = approval?.answer === 'NOT APPROVED' ? approval : undefined;
  const page = keystoneLinePage(cp, roundKey, pending.topic_sent ? undefined : refused);
  if (!page) {
    return on(withRecord(cp, {
      ...base, state: earlier?.state ?? (none ? 'NOT_ASKED' : 'SAME'), declared: declared.claim,
      ...(refused && declared.link ? { null_link: declared.link } : {}), ...(earlier?.note ? { note: earlier.note } : {}),
    }));
  }

  /** A heading that is missing still is set by the engine, and nothing is conceded for that alone (2b2). */
  const headed = (c: DebateCheckpoint): DebateCheckpoint =>
    before?.state === 'MISSING' ? withRoundText(c, roundKey, withHeadingSetByTheEngine(declared.claim, text)) : c;
  let reply = '';
  let failed = '';
  // A return of round 1 may end in NULL, so a call that failed there is made once more.
  for (let left = isFirst ? 2 : 1; left > 0; left--) {
    failed = '';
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
          addedTextsOf(side, String(cp.request?.[side]?.profile || '')).POSTURE,
        ),
        stepDeadlineMs,
      });
      reply = String(res.text || '');
      cp = { ...cp, call_costs: [...cp.call_costs, toCallCostEntry('KEYSTONE_LINE', seat.seat, seat.api_model, res)] };
      // An empty reply, or one cut by its length, is a call that failed, as in the other steps of the engine.
      const finish = String(res.normalized_finish_reason || res.finish_reason || '').toLowerCase();
      if (reply.trim() && finish !== 'length' && finish !== 'max_tokens') break;
      failed = `the reply was ${reply.trim() ? 'cut by its length' : 'empty'} (finish_reason=${finish || 'unknown'})`;
    } catch (e) {
      failed = String((e as Error)?.message || e).slice(0, 300) || 'the call failed';
    }
  }
  // A call that failed is no word of the side: nothing is held against it.
  if (failed) return on(withRecord(headed(cp), { ...base, state: 'NOT_ASKED', declared: declared.claim, note: failed }));
  const paid = cp;

  if (isFirst) {
    const mended = withReturnedKeystone(text, reply, upper(side));
    const next = mended == null ? paid : withRoundText(paid, roundKey, mended);
    const now = declaredKeystone(firstRound(next, side), upper(side));
    const changed = keystoneWords(now.claim) !== keystoneWords(declared.claim);
    const done = withRecord(next, {
      ...base, declared: now.claim, wrote: earlier?.wrote ?? declared.claim,
      state: now.faults.length === 0 && (changed || declared.faults.length > 0 || earlier?.state === 'RETYPED') ? 'RETYPED' : 'STANDS_AS_SENT',
      // The same sentence again is no answer either; nobody is asked about it twice.
      ...(refused && !changed && now.link ? { null_link: now.link } : {}),
      ...(none && !changed ? noneDeclared(now.link) : {}),
      ...(mended == null ? { note: 'the reply held no DECLARED CHAIN' } : {}),
    });
    // Another keystone than the one the enforcer read goes to it again: it may take a position now, or no longer.
    return changed && now.claim
      ? { ...done, pending_keystone_line: { ...pending, chain_sent: true, topic_sent: pending.topic_sent || Boolean(refused) }, stage_cursor: 'KEYSTONE_LINE' as StageId }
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
