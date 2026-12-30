/** The two approvers of an OVERRIDE, line by line, and what follows from their answers (Wall 19170 C, 19176 B). */
import { approvedActsOf, withDeclaredActs } from '../core/declared_act.ts';
import { refusedLineOf } from '../core/entry_reply.ts';
import {
  checkReaderPostureReply,
  CLASS_RULE_HEAD,
  classRuleOf,
  collectPageNumberedItems,
  countedLinesOf,
  extractEnclosingBlock,
  extractSideAnswerToTopicInOwnWords,
  getEffectiveReaderPosturePrompt,
} from '../core/bad_testimony_dashboard.ts';
import type { ConcedeAnswerDefect } from '../core/bad_testimony_dashboard.ts';
import { JUDGE_L4_MAX_CHARS, L4_MAX_CHARS } from '../core/cure.ts';
import {
  countLifted,
  itemDefects,
  itemOf,
  laterAnswerTo,
  lineQuestion,
  numbersOfCase,
  overrideLinesRule,
  placesLeftOut,
  wholeLine,
  shortLine,
  withStatement,
} from '../core/override_approval.ts';
import type { EnteredLine } from '../core/override_approval.ts';
import {
  askChecker,
  closingSentences,
  factQuestion,
  modelName,
  normalizeOverrideGround,
  OVERRIDE_GROUND_NOT_CHECKED_LABEL,
  OVERRIDE_GROUND_NOT_SHOWN_LABEL,
  OVERRIDE_GROUND_SHOWN_LABEL,
  readOverrideRows,
  refOf,
  refsIn,
  terraAs,
  versesOfOverride,
} from '../core/override_ground_checker.ts';
import type { Asked, OverrideCheckCalls, OverrideQuestion } from '../core/override_ground_checker.ts';
import { extractAllCanonicalKjvRefs } from '../core/panel_pipeline.ts';
import { blocksOfLink, underTags } from '../core/side_blocks.ts';
import { hasFourValidLayers } from '../core/verdict_ledger.ts';
import { openEntriesBefore } from '../core/withdrawn_step_entry.ts';
import type { EnteredConcededLinkRef, JudgeConcedeAnswer, OverrideGroundCheckRecord, OverrideLineItem } from '../core/verdict_ledger.ts';
import type { OverrideCheckParams } from './override_check.ts';
import { concedeRepairsEnabled, overrideRuleNow, sameGround } from '../core/concede_repairs.ts';
import type { ApprovedGround } from '../core/concede_repairs.ts';
import { resolveEnforcerFailoverChain } from './stages_panel.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type { VerseRow } from './types.ts';

const idOf = (s: unknown): string => String(s || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
const ROUND_OF = (tag: string): number => Number(tag.slice(-1)) || 99;
/** Asked together, both approvers answer within this time; GLM is the slower. Else the check waits for its own step. */
const APPROVAL_TIME_MS = 330_000;
export const NO_TIME = 'no time was left in the step';
const ranOut = (why: string | undefined): boolean => why === NO_TIME || /step_deadline_exceeded/i.test(why || '');

interface EntryOf { ec: EnteredConcededLinkRef; keystone: EnteredLine[]; taken: EnteredLine[]; counted: EnteredLine[]; total: number }
/** Every line entered on a link: its concede falls only with all of its own words and all that was taken back. */
const linesOf = (e: EntryOf): EnteredLine[] => [...e.keystone, ...e.taken, ...e.counted];

/** What is entered on a link: the lines of a keystone's own words, and the lines that make its side's count. */
export function entryOf(ec: EnteredConcededLinkRef, dash: OverrideCheckParams['dash']): EntryOf {
  const page = dash ? collectPageNumberedItems(dash) : { all_items: [], bt_page_num_by_ledger_num: undefined };
  const byCount = ec.source === 'COUNT' || (ec.line_nums || []).length > 0;
  const ownWords = ec.source === 'KEYSTONE_SELF_CONCEDE' || (ec.page_line_nums || []).length > 0;
  const o7 = dash?.order7_keystone?.[ec.side];
  const mine = <T extends { keystone_id: string }>(xs: T[] | undefined): T[] =>
    o7?.status === 'COMPLETED' ? (xs || []).filter(x => idOf(x.keystone_id) === idOf(ec.id)) : [];
  const keystone = new Map<number, EnteredLine>();
  if (ownWords) {
    for (const j of mine(o7?.joined_lines)) {
      const at = keystone.get(j.line_num);
      if (at) at.facts.push(...j.facts.filter(f => !at.facts.includes(f)));
      else keystone.set(j.line_num, { kind: 'FACT', num: j.line_num, round: j.round, places: [{ round: j.round, quote: j.line }], facts: [...j.facts], row: j.row_ref });
    }
    for (const o of mine(o7?.own_words_lines)) {
      if (!keystone.has(o.line_num)) keystone.set(o.line_num, { kind: 'OWN_WORDS', num: o.line_num, round: o.round, places: [{ round: o.round, quote: o.line }], facts: [] });
    }
    for (const n of ec.page_line_nums || []) {
      const it = keystone.has(n) ? undefined : page.all_items.find(i => i.num === n);
      if (it) keystone.set(n, { kind: 'OWN_WORDS', num: n, round: /\b[CD]R[1-4]\b/.exec(it.text)?.[0] || '', places: [{ round: '', quote: it.text }], facts: [] });
    }
  }
  const counted = byCount
    ? countedLinesOf(dash?.phase2_ledger, ec.side)
        .map((e): EnteredLine => {
          const laid = e.laid_sightings?.length
            ? e.laid_sightings.map(s => ({ round: s.round as string, quote: s.quote }))
            : (e.laid_quotes || []).map((q, i) => ({ round: (e.laid_in_rounds?.[i] || e.round) as string, quote: q }));
          return {
            kind: 'COUNT', num: page.bt_page_num_by_ledger_num?.get(e.num) ?? e.num, round: e.round, facts: [],
            places: laid.length > 0 ? laid : [{ round: e.round, quote: e.quote }],
            ledger_num: e.num, cls: e.class, reason: e.card?.establishment, count: Math.floor(e.count), shown_after: e.entered_after_round,
            answered: e.response_quote ? `${e.response_round ? `[${e.response_round}] ` : ''}${e.response_quote}` : undefined,
            ...(refusedLineOf(e) ? { refused: refusedLineOf(e) } : {}),
          };
        })
    : [];
  // A step taken back: one line for each withdrawal, with every laying that the two readers quote.
  const taken = new Map<number, EnteredLine>();
  for (const s of dash?.steps_taken_back?.[ec.side]?.entered || []) {
    if (idOf(s.link_id) !== idOf(ec.id) || taken.has(s.num)) continue;
    const steps = [s.first, s.second].flatMap(r => {
      const m = /^["'\s]*\[?((?:CR|DR)[1-4])\]?\s*:?\s*([\s\S]*)$/i.exec(r.step);
      return m ? [{ round: m[1].toUpperCase(), quote: m[2].replace(/^["\u201c]|["\u201d]$/g, '').trim() }] : [{ round: '', quote: r.step }];
    });
    taken.set(s.num, {
      kind: 'WITHDRAWN_STEP', num: s.num, round: s.round, places: [{ round: s.round, quote: s.quote }], facts: [],
      steps: steps.filter((x, i) => steps.findIndex(y => y.round === x.round && y.quote === x.quote) === i),
      open_entries: openEntriesBefore(dash?.phase2_ledger, ec.side, s.round).map(e => `[${e.round}] "${e.quote}"`),
    });
  }
  return { ec, keystone: [...keystone.values()], taken: [...taken.values()], counted, total: counted.reduce((n, l) => n + (l.count || 0), 0) };
}

/** The two places of a line, each with those who may fill it: the second is asked only where the first gives no answer. */
function approversOf(p: OverrideCheckParams, line: EnteredLine): Array<{ place: string; asked: Asked[] }> {
  const cfg = p.dash?.config;
  const admin: Asked[] =
    line.kind !== 'COUNT' && line.kind !== 'WITHDRAWN_STEP'
      ? [terraAs('terra-A')]
      : [
          {
            seat: 'btd_admin', fam: cfg?.adminFam || 'zai', model: cfg?.adminModel || 'glm-5.3-flashx-legal', max_tokens: 65_536, posture_max_tokens: 16_384,
            timeout_ms: 300_000, temperature: cfg?.adminTemperature ?? 0, stream: (cfg?.adminFam || 'zai') === 'zai',
          },
          { seat: 'btd_backup', fam: cfg?.backupFam || 'openai', model: cfg?.backupModel || 'gpt-6-luna', max_tokens: 32_768, posture_max_tokens: 8_192, timeout_ms: 180_000 },
        ];
  // An enforcer does not approve its own override, at either place: the other enforcer takes the second (Walls 19385 B 4, 19387 D 4, 19449 ARK-2).
  const seats = p.cp.seats;
  const bare = (m: string | undefined): string => String(m || '').trim().toLowerCase().split('/').pop()!.replace(/\./g, '-');
  const notItself = (m: string | undefined): boolean => p.role === 'judge' || bare(m) !== bare(p.model);
  const chain = [p.role === 'central_enforcer' ? seats?.enforcer2 : p.role === 'final_oversight' ? seats?.enforcer : null, ...resolveEnforcerFailoverChain(p.cp), seats?.enforcer, seats?.enforcer2];
  // One model does not give both approvals: the Enforcer's place takes a model that cannot sit at the other; where only such
  // a one is left, it leaves the other place to the rest (Walls 19482 C 4, 19579 B 3).
  const first = admin.filter(a => notItself(a.model));
  const free = chain.filter(m => m?.api_model && notItself(m.api_model));
  const enf = free.find(m => !first.some(a => bare(a.model) === bare(m!.api_model))) || free.find(m => first.some(a => bare(a.model) !== bare(m!.api_model)));
  return [
    { place: 'Dashboard admin', asked: first.filter(a => bare(a.model) !== bare(enf?.api_model)) },
    { place: 'Enforcer', asked: enf ? [{ seat: enf.seat, fam: enf.fam, model: enf.api_model, max_tokens: 32_768, posture_max_tokens: 8_192, timeout_ms: 300_000 }] : [] },
  ];
}

/** The keystone of a side, whole, as the page prints it. */
const keystoneOf = (p: OverrideCheckParams, side: string): string => p.dash?.keystone_grants_entries?.find(k => k.side === side)?.keystone_line || '';

const core = (i: OverrideLineItem): string => JSON.stringify([i.line, i.fact, i.ground, i.shown, i.layers]);

/** Whether the concede falls: every line of a keystone's own words lifted, and a count brought to two or fewer. */
function falls(ca: JudgeConcedeAnswer, e: EntryOf, answers: JudgeConcedeAnswer[], entries: Map<string, EntryOf>): boolean {
  const lifted = (x: JudgeConcedeAnswer, l: EnteredLine, all: EnteredLine[]): OverrideLineItem | undefined => {
    const i = itemOf(x.counts || [], l, all);
    return i?.outcome === 'APPROVED' ? i : undefined;
  };
  const all = linesOf(e);
  if (all.length === 0 || ![...e.keystone, ...e.taken].every(l => lifted(ca, l, all))) return false;
  if (e.counted.length === 0) return true;
  if (!e.counted.some(l => lifted(ca, l, all))) return false;
  return e.total - takenOff(e, answers, entries, i => i.outcome === 'APPROVED') <= 2;
}
/** What the overrides of one judge take off the count of a side; a line lifted in two answers is taken off once. */
function takenOff(e: EntryOf, answers: JudgeConcedeAnswer[], entries: Map<string, EntryOf>, by: (i: OverrideLineItem) => boolean): number {
  return e.counted.reduce((sum, l) => {
    const each = answers.map(x => {
      const own = entries.get(idOf(x.id));
      const i = x.answer === 'OVERRIDE' && own?.ec.side === e.ec.side ? itemOf(x.counts || [], l, linesOf(own)) : undefined;
      return i && by(i) ? countLifted(i, l) : 0;
    });
    return sum + Math.max(0, ...each);
  }, 0);
}

/** Every line that one of these answers lifted with both approvals, the first ground on each line (Wall 19359 B 2). */
export function approvedGroundsIn(answers: JudgeConcedeAnswer[], dash: OverrideCheckParams['dash']): ApprovedGround[] {
  const out = new Map<string, ApprovedGround>();
  for (const ec of dash?.phase2_entered_conceded || []) {
    const e = entryOf(ec, dash);
    const all = linesOf(e);
    for (const line of all) {
      const key = `${idOf(ec.id)}|${line.kind}|${line.num}`;
      for (const ca of answers) {
        const item = ca.answer === 'OVERRIDE' && idOf(ca.id) === idOf(ec.id) ? itemOf(ca.counts || [], line, all) : undefined;
        if (item?.outcome === 'APPROVED' && !out.has(key)) out.set(key, { link_id: idOf(ec.id), num: line.num, kind: line.kind, line: wholeLine(line).replace(/\n/g, ' '), item });
      }
    }
  }
  return [...out.values()];
}

export async function approveOverrides(p: OverrideCheckParams): Promise<{ answers: JudgeConcedeAnswer[]; defects: ConcedeAnswerDefect[] }> {
  const given = p.answers || [];
  const entries = new Map((p.dash?.phase2_entered_conceded || []).map(ec => [idOf(ec.id), entryOf(ec, p.dash)]));
  const open = (ca: JudgeConcedeAnswer): boolean =>
    ca.answer === 'OVERRIDE' && entries.has(idOf(ca.id)) && (!ca.override_ground_status || (p.waited === true && ca.override_waits?.for === 'CHECK'));
  if (!given.some(open)) return { answers: given, defects: [] };
  // An item approved before the send-back stays approved also where the second answer does not repeat it.
  const answers = given.map(ca => {
    if (!open(ca) || !p.before) return ca;
    const all = linesOf(entries.get(idOf(ca.id))!);
    const kept = all.flatMap(l => {
      const old = itemOf(p.before!.find(b => idOf(b.id) === idOf(ca.id) && b.answer === 'OVERRIDE')?.counts || [], l, all);
      return old?.outcome === 'APPROVED' && !itemOf(ca.counts || [], l, all) ? [old] : [];
    });
    return kept.length > 0 ? { ...ca, counts: [...(ca.counts || []), ...kept] } : ca;
  });
  const defects: ConcedeAnswerDefect[] = [];
  const db = p.transports.db;
  const rounds = p.cp.rounds as Record<string, string | null | undefined>;
  const maxL4 = p.role === 'judge' ? JUDGE_L4_MAX_CHARS : L4_MAX_CHARS;

  // The verses that the items and their lines name, read once.
  const todo = answers.filter(open).flatMap(ca => {
    const e = entries.get(idOf(ca.id))!;
    return linesOf(e).flatMap(line => {
      const item = itemOf(ca.counts || [], line, linesOf(e));
      return item ? [{ ca, e, line, item, blocks: line.places.map(q => `[${q.round}] ${extractEnclosingBlock(String(rounds[q.round] || ''), q.quote) || q.quote}`) }] : [];
    });
  });
  // The verses of the item's own layers are laid too, so that the approver has layers to give; without any verse, the first [L1] of that link (Wall 19744 A 1).
  const versesIn = (t: (typeof todo)[number]): string => [...(t.item.shown || []).map(s => s.row), ...t.blocks, ...(t.line.steps || []).map(s => s.quote), ...(['l1', 'l2', 'l3'] as const).map(k => String(t.item.layers?.[k] || ''))].join('\n');
  const firstL1 = (t: (typeof todo)[number]): string => {
    const list = p.cp.canonical_checklist;
    const link = (t.e.ec.side === 'DEFENDER' ? list?.defender_links : list?.challenger_links)?.find(l => idOf(l.id) === idOf(t.ca.id));
    const l1 = link ? blocksOfLink(rounds, link).flatMap(b => underTags(b.text)).filter(x => x.tag === 'L1') : [];
    return l1.map(x => x.content).find(x => refsIn(x).length > 0) || '';
  };
  const refs = [...new Map(todo.flatMap(t => [...refsIn([versesIn(t), t.line.row || ''].join('\n')), ...refsIn(firstL1(t)).slice(0, 1)]).map(r => [refOf(r), r])).values()];
  let laid: VerseRow[] = [];
  let unread = '';
  try {
    const read = (): Promise<VerseRow[]> => db.readVersesByRefs!(refs);
    if (refs.length > 0) laid = await read().catch(read);
  } catch (err) {
    unread = `the verses could not be read: ${err instanceof Error ? err.message : String(err)}`;
  }
  const kjvTextByRef = Object.fromEntries(laid.filter(r => r.text).map(r => [refOf(r as unknown as Record<string, unknown>), String(r.text)]));

  // 1. The form of each item. An item approved before the send-back, and given again unchanged, is not asked again.
  const lacks = new Map<OverrideLineItem, string[]>();
  const settled = new Map<OverrideLineItem, OverrideLineItem>();
  for (const t of todo) {
    const before = [...(p.before || []), ...answers].flatMap(x => (idOf(x.id) === idOf(t.ca.id) ? x.counts || [] : [])).find(i => i.outcome === 'APPROVED' && core(i) === core(t.item));
    if (before) settled.set(t.item, { ...t.item, outcome: 'APPROVED', checks: before.checks });
    else if (!unread) {
      const keystone = keystoneOf(p, t.e.ec.side);
      const layersOk = hasFourValidLayers(t.item.layers, { requireLinks: true }) && String(t.item.layers?.l4 || '').trim().length <= maxL4;
      const given = concedeRepairsEnabled() && layersOk
        ? p.approved?.find(a => a.link_id === idOf(t.ca.id) && a.kind === t.line.kind && a.num === t.line.num && sameGround(a.item, t.item) && placesLeftOut(a.item as OverrideLineItem, t.line) === placesLeftOut(t.item, t.line))
        : undefined;
      if (given) {
        settled.set(t.item, { ...t.item, outcome: 'APPROVED', checks: (given.item as OverrideLineItem).checks });
        continue;
      }
      const d = itemDefects(t.item, t.line, { rounds, keystone, kjvTextByRef, layersOk, maxL4, acts: approvedActsOf(p.cp) });
      if (d.length > 0) lacks.set(t.item, d);
    }
  }
  /** What an answer lacks before anyone is asked: an item for a line of the keystone, or enough of them for the count. */
  const lacksOf = (ca: JudgeConcedeAnswer): string[] => {
    const e = entries.get(idOf(ca.id))!;
    const all = linesOf(e);
    const out = todo.filter(t => t.ca === ca && lacks.has(t.item)).map(t => `${shortLine(t.line)}: ${lacks.get(t.item)!.join(' ')}`);
    out.push(...[...e.keystone, ...e.taken].filter(l => !itemOf(ca.counts || [], l, all)).map(l => `\`counts\` has no item for ${shortLine(l)}.`));
    if (e.counted.length > 0) {
      const left = e.total - takenOff(e, answers, entries, () => true);
      if (!e.counted.some(l => itemOf(ca.counts || [], l, all))) out.push('`counts` has no item for a line that makes the count.');
      else if (left > 2) {
        const short = e.counted.map(l => [itemOf(ca.counts || [], l, all), l] as const).map(([i, l]) => (i ? placesLeftOut(i, l) : '')).filter(Boolean);
        out.push([`With every item of \`counts\` taken off, the count of ${e.ec.side} is ${left}, which is more than two.`, ...short].join(' '));
      }
    }
    return out;
  };
  const faults = new Map(answers.filter(open).map(ca => [ca, unread ? [] : lacksOf(ca)]));

  // 2. The two approvers, every line at once, where the answer is whole in form.
  const toAsk = todo.filter(t => !settled.has(t.item) && faults.get(t.ca)!.length === 0);
  const noTime = !p.waited && Boolean(p.stepDeadlineMs) && Date.now() > p.stepDeadlineMs! - APPROVAL_TIME_MS;
  if (toAsk.length > 0 && !noTime && !unread) {
    const calls: OverrideCheckCalls = {
      runToken: p.cp.run_token,
      stage: `${p.stage}_OVERRIDE_CHECK`,
      llm: p.transports.llm,
      posturePrompt: getEffectiveReaderPosturePrompt(true, []),
      isPostureAccepted: raw => checkReaderPostureReply(raw).placed,
      postures: new Map(),
      stepDeadlineMs: p.stepDeadlineMs,
      onCall: (stage, seat, model, ms, res, error) =>
        p.costs.push(res ? toCallCostEntry(stage, seat, model, res) : toFailedCallCostEntry(stage, seat, model, ms, error || '')),
    };
    const answerOf = (side: 'DEFENDER' | 'CHALLENGER'): string => extractSideAnswerToTopicInOwnWords(side, p.cp.rounds, p.cp.canonical_checklist);
    const questionOf = async (t: (typeof todo)[number]): Promise<OverrideQuestion> => {
      const side = t.e.ec.side;
      const head = { topic: p.cp.request.topic, side, sideAnswer: answerOf(side), otherSideAnswer: answerOf(side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER') };
      if (t.line.kind === 'FACT') {
        const ground = normalizeOverrideGround(t.item.ground)!;
        const enteredLine = `[${t.line.round}] ${t.line.places[0].quote}`;
        const shown = (t.item.shown || []).map(s => {
          const names = extractAllCanonicalKjvRefs(s.row);
          const row = ground === 'LINE' ? `[${t.line.round}]` : names.length === 1 ? `${names[0].book} ${names[0].chapter}:${names[0].verse}` : s.row.trim();
          return { ...s, row };
        });
        const o = { ...head, enteredLine, facts: t.line.facts, ground, shown, ...versesOfOverride([t.line.row || ''], ground, shown) };
        return factQuestion(o, await readOverrideRows(o.verses, db));
      }
      const readOf = (s: string): string[] => [...new Set(refsIn(s).map(refOf))].filter(r => kjvTextByRef[r]);
      const own1 = readOf(versesIn(t));
      const named = own1.length > 0 ? own1 : readOf(firstL1(t)).slice(0, 1);
      const own = Object.keys(rounds).filter(k => k.startsWith(side === 'DEFENDER' ? 'CR' : 'DR') && rounds[k]).sort();
      const shownAfter = t.line.shown_after || 0;
      const answered = t.line.kind === 'COUNT' ? laterAnswerTo(t.line, own.filter(k => ROUND_OF(k) > shownAfter).map(k => [k, String(rounds[k])])) : '';
      // The rule of these two classes reads the rounds before the entry; the others are read from the block.
      const before = /^CLASS [24]$/.test(t.line.cls || '') ? own.filter(k => ROUND_OF(k) <= shownAfter).map(k => (String(rounds[k]).trimStart().startsWith(`[${k}]`) ? String(rounds[k]) : `[${k}]\n${rounds[k]}`)) : [];
      const keystone = keystoneOf(p, side) || head.sideAnswer;
      const numbers = numbersOfCase(t.line, t.item, t.blocks);
      const rows = named.length > 0 || numbers.length > 0 ? await readOverrideRows(named, db, numbers) : { kjv: [], original_words: [], lexicon_words: [] };
      const list = p.cp.canonical_checklist;
      const link = (side === 'DEFENDER' ? list?.defender_links : list?.challenger_links)?.find(l => idOf(l.id) === idOf(t.ca.id));
      const step_blocks = [...new Set((t.line.steps || []).map(s => `[${s.round}] ${extractEnclosingBlock(String(rounds[s.round] || ''), s.quote) || s.quote}`))];
      return lineQuestion({ ...head, acts: approvedActsOf(p.cp), keystone, line: t.line, item: t.item, blocks: t.blocks, answered, before, verses: named, ...(link ? { link: `${idOf(link.id)}: ${link.claim}` } : {}), step_blocks }, rows);
    };
    const judgeModel = p.model.split('/').pop();
    // One line lifted in two answers with the same item is asked once.
    const asked = new Map<string, Promise<OverrideGroundCheckRecord[]>>();
    await Promise.all(
      toAsk.map(async t => {
        const key = `${t.line.kind}|${t.line.num}|${core(t.item)}`;
        const ask = async (): Promise<OverrideGroundCheckRecord[]> => {
          const places = approversOf(p, t.line);
          const named = (c: OverrideGroundCheckRecord, place: string): OverrideGroundCheckRecord => ({
            ...c,
            checker_name: `${place}, ${modelName(c.checker_model)}${judgeModel === c.checker_model ? ' (same model as this seat, separate instance)' : ''}`,
          });
          let q: OverrideQuestion;
          try {
            q = withStatement(await questionOf(t));
          } catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            return places.map(({ place, asked: a }) => named({ checker_seat: a[0]?.seat || place, checker_model: a[0]?.model || 'NONE', answer: 'NOT CHECKED', reason }, place));
          }
          return Promise.all(
            places.map(async ({ place, asked: who }, at) => {
              let last: OverrideGroundCheckRecord = { checker_seat: place, checker_model: 'NONE', answer: 'NOT CHECKED', reason: 'no model is seated' };
              const lost: NonNullable<OverrideGroundCheckRecord['replies_not_taken']> = [];
              for (const w of who) {
                last = await askChecker(calls, w, q);
                lost.push(...(last.replies_not_taken || []));
                if (last.answer !== 'NOT CHECKED') break;
              }
              // A vote that waited for its second step keeps what was not taken in the first (Wall 19399, ARK-1).
              const kept = [...(t.item.checks?.[at]?.replies_not_taken || []), ...lost];
              // The last vote of each model whose form was never whole; a model that answers in the end has its vote counted.
              const votes = new Map(kept.filter(x => x.vote && (last.answer === 'NOT CHECKED' || x.checker_seat !== last.checker_seat)).map(x => [x.checker_seat, x]));
              const notTaken = [...votes.values()].map(x => `VOTE NOT TAKEN, its form was not whole: ${modelName(x.checker_model)}: ${x.vote === 'SHOWN' ? 'APPROVED' : 'REFUSED'}${x.lacks ? `, missing: ${x.lacks.join('; ')}` : ''}`);
              return named(kept.length > 0 ? { ...last, replies_not_taken: kept, ...(notTaken.length > 0 ? { votes_not_taken: notTaken } : {}) } : last, place);
            }),
          );
        };
        if (!asked.has(key)) asked.set(key, ask());
        const checks = await asked.get(key)!;
        const outcome = checks.some(c => c.answer === 'NOT SHOWN') ? 'REFUSED' : checks.length === 2 && checks.every(c => c.answer === 'SHOWN') ? 'APPROVED' : 'NO ANSWER';
        settled.set(t.item, { ...t.item, outcome, checks });
      }),
    );
  }

  // 3. What follows. One refusal or a fault of form goes back once; without two approvals the concede stands.
  const enteredBy = (e: EntryOf): string =>
    [
      ...(e.keystone.length > 0 ? [`${modelName(p.dash?.config?.order7Model || '')}, two readings`] : []),
      ...(e.taken.length + e.counted.length > 0 ? [`${modelName(p.dash?.config?.adminModel || '')} and ${modelName(p.dash?.config?.backupModel || '')}`] : []),
    ].join('; ');
  const handled = new Set<string>();
  let out = answers.map((ca): JudgeConcedeAnswer => {
    if (!open(ca)) return ca;
    handled.add(idOf(ca.id));
    const e = entries.get(idOf(ca.id))!;
    const fault = faults.get(ca)!;
    const counts = (ca.counts || []).map((i): OverrideLineItem => settled.get(i) || { ...i, outcome: 'NO ANSWER', ...(lacks.has(i) ? { note: lacks.get(i)!.join(' ') } : {}) });
    const next: JudgeConcedeAnswer = { ...ca, counts, override_entered_by: enteredBy(e), override_waits: undefined, override_ground_note: undefined, override_ground_status: OVERRIDE_GROUND_NOT_SHOWN_LABEL };
    if (fault.length > 0) return { ...next, override_ground_note: fault.join(' ') };
    const mine = toAsk.filter(t => t.ca === ca);
    const late = mine.length > 0 && (noTime || (!p.waited && mine.some(t => settled.get(t.item)?.checks?.some(c => c.answer === 'NOT CHECKED' && ranOut(c.reason)))));
    if (late && !unread) {
      const sent_back = Boolean(p.before) || ca.override_waits?.sent_back === true;
      return { ...next, override_ground_status: OVERRIDE_GROUND_NOT_CHECKED_LABEL, override_ground_note: NO_TIME, override_waits: { for: 'CHECK', sent_back } };
    }
    return counts.some(i => i.outcome === 'REFUSED') ? next : { ...next, override_ground_status: OVERRIDE_GROUND_NOT_CHECKED_LABEL, ...(unread ? { override_ground_note: unread } : {}) };
  });
  // The count is one count for all the overrides of this seat, so each is read again with what the others lifted.
  out = out.map(ca => {
    const e = entries.get(idOf(ca.id));
    if (ca.answer !== 'OVERRIDE' || !e || ca.override_waits || !falls(ca, e, out, entries)) return ca;
    return { ...ca, override_ground_status: OVERRIDE_GROUND_SHOWN_LABEL, override_ground_note: undefined };
  });
  for (const ca of out) {
    if (!handled.has(idOf(ca.id)) || ca.override_ground_status !== OVERRIDE_GROUND_NOT_SHOWN_LABEL) continue;
    const id = idOf(ca.id);
    const again = `Give your answer again, AGREE or OVERRIDE, by this rule: ${overrideRuleNow(overrideLinesRule(p.role, true))}\n${closingSentences(p.role)}`;
    if (ca.override_ground_note) {
      defects.push({ link_id: id, code: 'OVERRIDE_GROUND_NOT_SHOWN', reason: ca.override_ground_note, send_line: `LINK ${id}: your OVERRIDE is not complete. ${ca.override_ground_note} ${again}` });
      continue;
    }
    const all = linesOf(entries.get(id)!);
    const refused = all.flatMap(l => {
      const i = itemOf(ca.counts || [], l, all);
      if (i?.outcome !== 'REFUSED') return [];
      const said = i.checks!.filter(c => c.answer === 'NOT SHOWN').map(c => `${c.checker_name!.split(',')[0]}: [L1] ${c.layers!.l1} [L2] ${c.layers!.l2} [L3] ${c.layers!.l3} [L4] ${c.layers!.l4} STATEMENT: ${c.statement}`);
      return [`${shortLine(l)}: the ground is not shown. ${said.join(' ')}`];
    });
    const classes = [...new Set(all.filter(l => l.kind === 'COUNT' && itemOf(ca.counts || [], l, all)?.outcome === 'REFUSED').map(l => l.cls!))].sort();
    const rules = classes.length > 0 ? `${[CLASS_RULE_HEAD, ...classes.map(c => withDeclaredActs(classRuleOf(c), approvedActsOf(p.cp)))].join('\n')}\n` : '';
    defects.push({ link_id: id, code: 'OVERRIDE_GROUND_NOT_SHOWN', reason: refused.join(' '), send_line: `LINK ${id}: your OVERRIDE is not approved. ${refused.join('\n')}\n${rules}${again}` });
  }
  return { answers: out, defects };
}
