/**
 * Issue 9 (Wall 20394 A, plan Wall 20397): the account of a judge's audit.
 * Every violation that either audit reader names ends in one state: ANSWERED, SENT TO THE JUDGE, or
 * NOT CHECKED with its reason. It only tells what became of each one. It sends nothing, grades nothing
 * and changes no list of violations.
 */
import {
  P6_POINT_FOR_FLAG,
  dedupP6AgainstCodeViolations,
  p6ViolationSide,
  parseP6AuditReply,
  secondAdminStatementEnabled,
  type BadTestimonySide,
  type P6MatchFate,
  type Phase2P6SeatAuditRecord,
  type Phase2PageNumberedItem,
  type Phase2ViolationStatement,
} from './bad_testimony_dashboard.ts';
import { displayModelName } from './model_display_names.ts';
import type { JudgeStatementEntry } from './verdict_ledger.ts';

export type AuditReaderTag = 'GLM' | 'LUNA';

export interface AuditNamedEntry {
  reader: AuditReaderTag;
  kind: string;
  id: string;
  side: BadTestimonySide | null;
  /** The number of the violation on the judge's list that carries it. */
  violation_num?: number;
  /** Why it was not put to the judge. */
  not_checked?: string;
  /** Whose statement was sent, and why not the first admin's; only where the second admin's may be sent. */
  statement_sent?: string;
}

export interface AuditAccount {
  entries: AuditNamedEntry[];
  /** A reader whose reply could not be used: what it names is not known. */
  lost?: Array<{ reader: AuditReaderTag; reason: string }>;
}

/** What one reader said, as it stood before the layers rule took anything out. */
export interface AuditReaderSaid {
  reader: AuditReaderTag;
  name: string;
  /** The reply as an object, or null where it could not be read. */
  obj: Record<string, unknown> | null;
  /** The reply as the matching used it, or null where it was not taken. */
  taken: ReturnType<typeof parseP6AuditReply>;
  lost?: string | null;
  /** Decisions left without layers, such as `violations[0]`, `items[1]` or `unequal`. */
  noLayers: string[];
  /** Statements that stand only in the reply to the send-back for layers. */
  late: unknown[];
}

const GLOBAL_KINDS = ['unequal', 'outside', 'taken_as_given'] as const;
const POINT_KINDS = Object.keys(P6_POINT_FOR_FLAG);
const isPointKind = (k: string): boolean => Object.hasOwn(P6_POINT_FOR_FLAG, k);
const isYes = (v: unknown): boolean => String(v ?? '').trim().toUpperCase() === 'YES';
const isRow = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const rowsOf = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const sentenceCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Statements of the send-back reply that the first reply does not hold. */
export function auditStatementsOnlyInSendBack(
  first: Record<string, unknown> | null,
  sendBack: Record<string, unknown> | null,
): unknown[] {
  const key = (r: Record<string, unknown>): string =>
    `${String(r.kind || '').trim().toLowerCase()}|${String(r.id || '').trim().toUpperCase()}`;
  const known = new Set(rowsOf(first?.violations).filter(isRow).map(key));
  return rowsOf(sendBack?.violations).filter(r => isRow(r) && Boolean(r.kind) && !known.has(key(r)));
}

export function buildAuditAccount(params: {
  glm: AuditReaderSaid;
  luna: AuditReaderSaid;
  /** One for each statement of GLM that the matching walked, in order. */
  fates: P6MatchFate[];
  /** One for each statement of Luna, in order; empty where her statements are never sent. */
  secondFates?: P6MatchFate[];
  codeViolations: Phase2ViolationStatement[];
  /** The list the judge is given, with its final numbers; `sentP6[i]` stands behind the code violations. */
  sentP6: Phase2ViolationStatement[];
  sealedStatement?: JudgeStatementEntry[] | null;
  pageItems?: Phase2PageNumberedItem[] | null;
}): AuditAccount {
  const { glm, luna, fates, codeViolations, sentP6 } = params;
  const entries: AuditNamedEntry[] = [];
  const both = [glm, luna];
  const anyLost = both.filter(r => !r.taken);

  const sideOf = (kind: string, id: string): BadTestimonySide | null =>
    p6ViolationSide(id, isPointKind(kind) ? P6_POINT_FOR_FLAG[kind] : null, params.sealedStatement, params.pageItems);

  // Did this reader answer YES on this point, in what it said or in what was taken of it.
  const says = (o: { items?: unknown; [k: string]: unknown } | null, kind: string, side: BadTestimonySide | null): boolean => {
    if (!o) return false;
    if (!isPointKind(kind)) return isYes(o[kind]);
    return rowsOf(o.items).some(raw => {
      if (!isRow(raw) || !isYes(raw[kind])) return false;
      const it = parseP6AuditReply({ items: [raw], violations: [] })?.items[0];
      return Boolean(it && it.side === side && it.point === P6_POINT_FOR_FLAG[kind]);
    });
  };
  const takenSays = (r: AuditReaderSaid, kind: string, side: BadTestimonySide | null): boolean =>
    says(r.taken as unknown as Record<string, unknown> | null, kind, side);

  /** Where a reader's YES on this kind stands: its side and point, as the reader gave them. */
  const placesOfYes = (o: Record<string, unknown> | null, kind: string): string[] =>
    rowsOf(o?.items)
      .filter((raw): raw is Record<string, unknown> => isRow(raw) && isYes(raw[kind]))
      .map(raw => `${String(raw.side || '').trim()} ${String(raw.point || '').trim()}`.trim())
      .filter(Boolean);
  /** The number of a statement speaks of one side and the reader's YES stands at another side or point. */
  const misplaced = (own: AuditReaderSaid, kind: string, side: BadTestimonySide | null): boolean =>
    isPointKind(kind) && !says(own.obj, kind, side) && placesOfYes(own.obj, kind).length > 0;

  /** Null where both readers answered YES on this point and both answers were taken. */
  const whyNotAgreed = (own: AuditReaderSaid, other: AuditReaderSaid, kind: string, side: BadTestimonySide | null): string | null => {
    if (takenSays(own, kind, side) && takenSays(other, kind, side)) return null;
    if (misplaced(own, kind, side)) {
      return `its number speaks of the ${side === 'DEFENDER' ? 'Defender' : 'Challenger'}'s ${P6_POINT_FOR_FLAG[kind].toLowerCase()} point, and the reader's YES stands at ${placesOfYes(own.obj, kind).join(' and ')}`;
    }
    if (!says(own.obj, kind, side)) return 'the reader wrote this statement but did not answer YES on that point';
    if (!says(other.obj, kind, side)) return `${own.name} alone names it, and a violation is sent only where both readers answer YES on it`;
    const left = both.filter(r => !takenSays(r, kind, side)).map(r => r.name);
    return `both readers answer YES on it, but the answer of ${left.join(' and of ')} was left without its layers and was not entered`;
  };

  const sentNumber = (v: Phase2ViolationStatement): number | undefined => {
    const at = sentP6.indexOf(v);
    if (at >= 0) return codeViolations.length + at + 1;
    const same = codeViolations.findIndex(c => dedupP6AgainstCodeViolations([v], [c]).length === 0);
    return same >= 0 ? same + 1 : undefined;
  };

  const usedOf: Record<AuditReaderTag, AuditNamedEntry[]> = { GLM: [], LUNA: [] };
  const add = (r: AuditReaderSaid, kind: string, id: string, side: BadTestimonySide | null, end: { num?: number; why?: string; by?: string }): void => {
    const e: AuditNamedEntry = {
      reader: r.reader,
      kind,
      id,
      side,
      ...(end.num !== undefined ? { violation_num: end.num } : { not_checked: end.why || 'the reason was not kept' }),
      ...(end.num !== undefined && end.by ? { statement_sent: end.by } : {}),
    };
    entries.push(e);
    usedOf[r.reader].push(e);
  };

  const walk = (r: AuditReaderSaid, other: AuditReaderSaid, endOf: (kind: string, side: BadTestimonySide | null) => { num?: number; why?: string }): void => {
    const missing = new Set(r.noLayers);
    rowsOf(r.obj?.violations).forEach((raw, i) => {
      if (!isRow(raw)) {
        add(r, 'no kind given', '', null, { why: 'it is no statement of violation' });
        return;
      }
      const kind = String(raw.kind || '').trim().toLowerCase();
      const id = String(raw.id || '').trim();
      const side = sideOf(kind, id);
      const read = parseP6AuditReply({ items: [{}], violations: [raw] })?.violations[0];
      if (missing.has(`violations[${i}]`)) add(r, kind, id, side, { why: 'it was left without its four layers after one send-back' });
      else if (!read) {
        const known = isPointKind(kind) || (GLOBAL_KINDS as readonly string[]).includes(kind);
        add(r, kind || 'no kind given', id, side, {
          why: !known ? 'its kind is none of the kinds asked for' : !String(raw.sentence || '').trim() ? 'it gives no sentence of the signed Commitments' : 'it gives no reason',
        });
      } else if (!r.taken) add(r, kind, id, side, { why: `the reply of ${r.name} was not taken (${r.lost || 'it could not be read'})` });
      else if (!other.taken) add(r, kind, id, side, { why: `the reply of ${other.name} could not be read, and a violation is sent only where both readers answer YES on it` });
      else add(r, kind, id, side, endOf(kind, side));
    });
    for (const raw of r.late) {
      if (!isRow(raw)) continue;
      const kind = String(raw.kind || '').trim().toLowerCase();
      const id = String(raw.id || '').trim();
      add(r, kind, id, sideOf(kind, id), { why: 'it stands only in the reply to the send-back for layers, which asks for layers alone' });
    }
    // A point answered YES with no statement written for it.
    const covered = (kind: string, side: BadTestimonySide | null): boolean =>
      usedOf[r.reader].some(e => e.kind === kind && (side === null || e.side === null || e.side === side || misplaced(r, kind, e.side)));
    for (const raw of rowsOf(r.obj?.items)) {
      if (!isRow(raw)) continue;
      const it = parseP6AuditReply({ items: [raw], violations: [] })?.items[0];
      for (const kind of POINT_KINDS) {
        if (!isYes(raw[kind]) || (it && covered(kind, it.side))) continue;
        add(r, kind, it ? `${it.side} ${it.point}` : '', it?.side ?? null, {
          why: it ? 'the reader answered YES on this point and wrote no statement of violation' : 'the reader answered YES and did not say on which side or point',
        });
      }
    }
    for (const kind of GLOBAL_KINDS) {
      if (isYes(r.obj?.[kind]) && !covered(kind, null)) {
        add(r, kind, '', null, { why: 'the reader answered YES on this point and wrote no statement of violation' });
      }
    }
  };

  const whyFailed = (why: P6MatchFate['why']): string =>
    ({
      NO_LAYERS: 'it was left without its four layers',
      NO_SIDE: 'its number does not tell which side it speaks of',
      NO_COMMITMENT: 'the sentence quoted as the broken rule is no sentence of the signed Commitments',
      NO_JUDGE_WORDS: "the words quoted as the judge's own do not stand in the judge's reply",
    } as Record<string, string>)[why || ''] || 'the reason was not kept';
  const secondMaySpeak = secondAdminStatementEnabled();
  const byFirst = (num: number | undefined): string | undefined =>
    secondMaySpeak && num !== undefined && num > codeViolations.length ? `The statement of ${glm.name} was sent.` : undefined;

  // GLM first: the engine sends GLM's statement where it can be sent, so what became of it settles Luna's as well.
  let at = 0;
  walk(glm, luna, (kind, side) => {
    const f = fates[at++];
    if (!f) return {};
    if (f.violation) {
      const num = sentNumber(f.violation);
      return num !== undefined ? { num, by: byFirst(num) } : {};
    }
    if (f.why === 'NOT_AGREED') return { why: whyNotAgreed(glm, luna, kind, side) ?? undefined };
    return { why: whyFailed(f.why) };
  });
  let secondAt = 0;
  const secondSent: Array<{ kind: string; side: BadTestimonySide | null; num: number }> = [];
  walk(luna, glm, (kind, side) => {
    const own = params.secondFates?.[secondAt++];
    if (isPointKind(kind) && !side) return { why: 'its number does not tell which side it speaks of' };
    const alone = whyNotAgreed(luna, glm, kind, side);
    if (alone) return { why: alone };
    const twins = usedOf.GLM.filter(e => e.kind === kind && (!isPointKind(kind) || e.side === side));
    const sent = twins.find(e => e.violation_num !== undefined);
    if (sent) return { num: sent.violation_num, by: byFirst(sent.violation_num) };
    const why = twins[0]?.not_checked;
    if (secondMaySpeak && own) {
      const first = `that of ${glm.name} could not be: ${why ?? 'none was written'}`;
      const num = own.violation ? sentNumber(own.violation) : undefined;
      if (num !== undefined) {
        secondSent.push({ kind, side, num });
        return { num, ...(num > codeViolations.length ? { by: `The statement of ${luna.name} was sent; ${first}.` } : {}) };
      }
      if (own.why === 'OTHER_SIDE') {
        return { why: `both readers answer YES on it, but the question is asked of the whole sheet and no statement of ${glm.name} names the same side, so this one was not sent; ${first}` };
      }
      return { why: `both readers answer YES on it, and this statement could not be sent: ${whyFailed(own.why)}; ${first}` };
    }
    return { why: `both readers answer YES on it, and the engine sends the statement of ${glm.name}: ${why ?? 'none was written'}` };
  });

  // The first admin's entries on a point that the second admin's statement carried point to that violation too.
  for (const s of secondSent) {
    for (const e of usedOf.GLM) {
      if (e.kind !== s.kind || e.side !== s.side || e.violation_num !== undefined) continue;
      if (s.num > codeViolations.length) e.statement_sent = `The statement of ${luna.name} was sent; that of ${glm.name} could not be: ${e.not_checked}.`;
      e.violation_num = s.num;
      delete e.not_checked;
    }
  }

  return {
    entries,
    ...(anyLost.length > 0 ? { lost: anyLost.map(r => ({ reader: r.reader, reason: r.lost || 'it could not be read' })) } : {}),
  };
}

type AuditState = 'ANSWERED' | 'SENT TO THE JUDGE' | 'NOT CHECKED';

function stateOfViolation(v: Phase2ViolationStatement | undefined): { state: AuditState; says: string } {
  if (!v) return { state: 'NOT CHECKED', says: "it is missing from the judge's list." };
  if (v.judge_action === 'NOT REACHED (TRANSPORT ERROR)') {
    return { state: 'NOT CHECKED', says: `the call that carried VIOLATION ${v.num} to the judge failed.` };
  }
  const counted =
    v.source === 'CODE'
      ? `It is VIOLATION ${v.num}, proved by code.`
      : v.oversight_verdict === 'UPHELD'
        ? `It is VIOLATION ${v.num}, upheld by Final Oversight.`
        : v.oversight_verdict === 'NOT UPHELD'
          ? 'It is not counted: Final Oversight did not uphold it.'
          : 'It is not counted: Final Oversight gave no review of it.';
  if (v.judge_action === 'CORRECTED IT') return { state: 'ANSWERED', says: `the judge corrected it. ${counted}` };
  if (v.judge_action === 'TOOK BACK ITS POINT') return { state: 'ANSWERED', says: `the judge took back its point. ${counted}` };
  if (v.judge_action === 'ANSWERED') return { state: 'ANSWERED', says: `the judge answered it. ${counted}` };
  return { state: 'SENT TO THE JUDGE', says: `the judge gave no answer. ${counted}` };
}

const oneLine = (s: string, max: number): string => s.replace(/\s+/g, ' ').trim().slice(0, max);

/** The lines of the report, printed there only; empty where nothing was named and nothing was lost. */
export function formatAuditAccount(
  record: Phase2P6SeatAuditRecord | null | undefined,
  violations: Phase2ViolationStatement[],
): string {
  const account = record?.account;
  const nameOf = (r: AuditReaderTag): string => displayModelName((r === 'GLM' ? record?.glm : record?.luna)?.model) || r;
  const sideWord = (s: BadTestimonySide | null): string => (s === 'DEFENDER' ? ' (Defender)' : s === 'CHALLENGER' ? ' (Challenger)' : '');
  const lines: string[] = [];
  const count: Record<AuditState, number> = { ANSWERED: 0, 'SENT TO THE JUDGE': 0, 'NOT CHECKED': 0 };
  for (const e of account?.entries || []) {
    const end =
      e.violation_num !== undefined
        ? stateOfViolation(violations.find(v => v.num === e.violation_num))
        : { state: 'NOT CHECKED' as const, says: `${e.not_checked}.` };
    count[end.state]++;
    lines.push(`- ${nameOf(e.reader)}, ${oneLine(e.id, 60) || 'no number given'}${sideWord(e.side)}, ${oneLine(e.kind, 40)}: ${end.state}. ${sentenceCase(end.says)}${e.statement_sent ? ` ${e.statement_sent}` : ''}`);
  }
  for (const l of account?.lost || []) {
    lines.push(`- ${nameOf(l.reader)}: NOT CHECKED. Its reply was not taken (${oneLine(l.reason, 160)}).`);
  }
  const named = new Set((account?.entries || []).map(e => e.violation_num));
  for (const v of violations || []) {
    if (v.judge_action !== 'NOT REACHED (TRANSPORT ERROR)' || named.has(v.num)) continue;
    lines.push(`- Proved by code, ${oneLine(v.item_id || 'no number given', 60)}, ${oneLine(v.kind, 40)}: NOT CHECKED. ${sentenceCase(stateOfViolation(v).says)}`);
  }
  if (lines.length === 0) return '';
  const ofSide = (side: BadTestimonySide | null): number => (account?.entries || []).filter(e => e.side === side).length;
  return [
    `NAMED BY THE AUDIT: ${account?.entries.length ?? 0} (Defender ${ofSide('DEFENDER')}, Challenger ${ofSide('CHALLENGER')}, side not told ${ofSide(null)}) | ANSWERED: ${count.ANSWERED} | SENT, NOT ANSWERED: ${count['SENT TO THE JUDGE']} | NOT CHECKED: ${count['NOT CHECKED']}`,
    ...lines,
  ].join('\n');
}
