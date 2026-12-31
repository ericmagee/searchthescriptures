/**
 * A judge's whole sheet that falls for one wrong closing mark (Wall 18698 B, 18699 A, 18700 A). On 12-25 Spark 1.3 lost
 * its seat because one `}` too many stood after its first concede answer, in the first reply and again in the second.
 *
 * Code takes out or adds closing marks only, `}` and `]`, never inside a quote, and only near the fault. The mended sheet
 * is used only if one content alone comes out, every key stands where the form has it, and every checklist item is graded
 * (in the reply to a return: every item that was asked for).
 * In every other case the judge is asked, and the send-back names the place.
 *
 * A stray word (Wall 20816 C, 20838 2): on 12-28 one word stood between two marks of a sheet, outside every quote, and
 * the seat was lost. Where the closing marks alone do not mend the sheet, code takes such a word out and reads again.
 * The record keeps the word and its place.
 */
import { anyGrantFootingOn } from './grant_footing.ts';
import { decisionStatementsEnabled } from './decision_statements.ts';
import { findUngradedChecklistItems, parseJudgeLedgerJson } from './verdict_ledger.ts';
import type { CanonicalChecklist, LedgerDefect, ParseJudgeLedgerOptions, VerdictLedger } from './verdict_ledger.ts';

type Env = Record<string, string | undefined>;
const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String(((globalThis as { process?: { env?: Env } }).process?.env || {})[name] ?? '').trim());
export const sheetMendEnabled = (): boolean => isOn('JUDGE_SHEET_CLOSING_MARKS_MENDED_ENABLED');
/** The first sheet of a judge that can be read is asked for what it lacks, once, also where the first return went to a sheet that could not be read. */
export const firstReadableSheetReturnEnabled = (): boolean => isOn('FIRST_READABLE_SHEET_RETURN_ENABLED');
/** A mended reply to a return is measured by the items that the return asked for (Wall 22226 C, 22227, 1). */
export const returnMendedByItemsAskedEnabled = (): boolean => isOn('RETURN_MENDED_BY_ITEMS_ASKED_ENABLED');
export const faultPlaceNamedEnabled = (): boolean => isOn('JUDGE_SHEET_FAULT_PLACE_NAMED_ENABLED');

const LISTS = ['concede_answers', 'statement_answers', 'violation_answers', 'links', 'answer_checks', 'collisions', 'statement', 'dashboard_acknowledgment'];
/** The keys of a row under `shown`, the one list of objects that an item holds. */
const SHOWN = ['row', 'words', 'link'];
/**
 * The fields of an item that hold objects of their own, and the keys of each, as the forms of the sheet have them. A form that gains such a
 * field gains its line here: without it no slip on that sheet is mended (Spark 1.3, 12-30: one `}` too many after `rows_answered`).
 */
const INNER: Record<string, readonly string[]> = {
  weighed: ['side', 'pressed_verse', 'round', 'row', 'words'],
  rows_answered: ['rows', 'answer'],
  same_test: ['line', 'weakens', 'why'],
  miss_ground: ['link_words', 'case', 'press_words', 'answer_words', 'withdrawal', 'not_shown'],
  shown: [...SHOWN, 'layer', 'part', 'means', 'verse'],
};
/** The keystone statement in an item of `links`: the keys of one entry, and those of its footing. */
const ENTRY = ['line', 'words', 'footing'];
/** One line that an OVERRIDE lifts, in an item of `concede_answers`. */
const LINE_ITEM = ['num', 'line', 'fact', 'ground', 'shown', 'layers'];
/** The lists whose items hold a `statement` of their own, beside the layers (`decision_statements.ts`). */
const WITH_STATEMENT = ['links', 'answer_checks', 'collisions', 'concede_answers', 'statement_answers'];
const LAYER = /^l[1-4]$/;
const MOST_MARKS = 2;
/** The same slip can stand in a sheet several times: with one mark for each place, up to so many places. */
const MOST_PLACES = 8;
/** About three seconds on the longest stored sheet; past it the judge is asked. */
const MOST_READINGS = 1500;
/** More stray words than this are no slip: the judge is asked. */
const MOST_STRAY_WORDS = 3;

export interface SheetFault {
  /** SYNTAX: no JSON here. PLACE: JSON, but a key stands where the form of the sheet does not have it. */
  kind: 'SYNTAX' | 'PLACE';
  pos: number;
  list: string | null;
  item: string | null;
  /** Where the item that holds the fault, or the last one before it, begins. */
  from: number;
}

type Kind = 'ROOT' | 'LIST' | 'ITEM' | 'COUNTS' | 'COUNT' | 'LAYERS' | 'LINKS' | 'ENTRIES' | 'ENTRY' | 'FOOTING' | 'OTHER';
interface Frame { open: '{' | '['; kind: Kind; wants: 'KEY' | 'COLON' | 'VALUE' | 'NEXT'; key: string; keys: Set<string>; empty: boolean; /** The field that holds it. */ field: string }

const STRING = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
const PLAIN = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;

function keyFits(f: Frame, key: string, list: string | null): boolean {
  if (f.keys.has(key)) return false;
  if (f.kind === 'ROOT') return LISTS.includes(key) || (key === 'result_statement' && decisionStatementsEnabled());
  if (f.kind === 'LAYERS') return LAYER.test(key) || key === 'links';
  if (f.kind === 'FOOTING' && anyGrantFootingOn()) return LAYER.test(key);
  if (f.kind === 'LINKS' || f.kind === 'FOOTING') return /^l[1-3]$/.test(key);
  if (f.kind === 'ENTRY') return ENTRY.includes(key);
  if (f.kind === 'COUNT') return LINE_ITEM.includes(key);
  if (f.kind === 'OTHER') return (INNER[f.field] || SHOWN).includes(key);
  if (key === 'statement' && f.kind === 'ITEM' && decisionStatementsEnabled()) return WITH_STATEMENT.includes(list || '');
  if (key === 'counts') return list === 'concede_answers';
  if (key === 'keystone_lines') return list === 'links';
  if (key === 'footing' || (list === 'links' && ENTRY.includes(key))) return false;
  return !LAYER.test(key) && !LISTS.includes(key) && !SHOWN.slice(0, 1).includes(key);
}

/** The first fault of a sheet, or null. `ends` collects where each value and closing mark near the fault ends. */
export function firstFault(text: string, ends?: Array<{ end: number; mark: boolean; item: number }>): SheetFault | null {
  const stack: Frame[] = [];
  let i = 0;
  let list: string | null = null;
  let item: string | null = null;
  let from = 0;
  let done = false;
  const fault = (kind: SheetFault['kind'], pos: number): SheetFault => ({ kind, pos, list, item, from });
  const valueEnded = (end: number, mark: boolean): void => {
    ends?.push({ end, mark, item: from });
    if (stack.length === 0) done = true;
    else stack[stack.length - 1].wants = 'NEXT';
  };
  for (;;) {
    while (i < text.length && /\s/.test(text[i])) i++;
    if (i >= text.length) return done ? null : fault('SYNTAX', i);
    if (done) return fault('SYNTAX', i);
    const c = text[i];
    const f = stack[stack.length - 1];
    if (c === '}' || c === ']') {
      const fits = f && f.open === (c === '}' ? '{' : '[') && (f.wants === 'NEXT' || (f.empty && f.wants === (c === '}' ? 'KEY' : 'VALUE')));
      if (!fits) return fault('SYNTAX', i);
      if (f.kind === 'ITEM' && !['id', 'num', 'point'].some(k => f.keys.has(k))) return fault('PLACE', i);
      if ((f.kind === 'ENTRY' || f.kind === 'COUNT') && !f.keys.has('line')) return fault('PLACE', i);
      stack.pop();
      i++;
      valueEnded(i, true);
      continue;
    }
    if (f?.wants === 'NEXT') {
      if (c !== ',') return fault('SYNTAX', i);
      f.wants = f.open === '{' ? 'KEY' : 'VALUE';
      f.empty = false;
      i++;
      continue;
    }
    if (f?.wants === 'COLON') {
      if (c !== ':') return fault('SYNTAX', i);
      f.wants = 'VALUE';
      i++;
      continue;
    }
    if (f?.wants === 'KEY') {
      STRING.lastIndex = i;
      const m = STRING.exec(text);
      if (!m) return fault('SYNTAX', i);
      const key = JSON.parse(m[0]) as string;
      if (!keyFits(f, key, list)) return fault('PLACE', i);
      f.keys.add(key);
      f.key = key;
      f.empty = false;
      f.wants = 'COLON';
      i += m[0].length;
      if (f.kind === 'ROOT') [list, item] = [key, null];
      continue;
    }
    // A value.
    const outer = f?.kind;
    if (outer === 'ROOT' && (c === '"') !== (f.key === 'result_statement')) return fault('SYNTAX', i);
    if (outer === 'ROOT' && c !== '[' && c !== '"') return fault('SYNTAX', i);
    if ((outer === 'LIST' || outer === 'ENTRIES' || outer === 'COUNTS') && c !== '{') return fault('SYNTAX', i);
    if (c === '{' || c === '[') {
      const kind: Kind = !f ? 'ROOT' : outer === 'ROOT' ? 'LIST' : outer === 'LIST' ? 'ITEM'
        : outer === 'ITEM' && f.key === 'counts' && c === '[' ? 'COUNTS' : outer === 'COUNTS' ? 'COUNT'
        : (outer === 'ITEM' || outer === 'COUNT') && f.key === 'layers' && c === '{' ? 'LAYERS' : outer === 'LAYERS' && f.key === 'links' && c === '{' ? 'LINKS'
        : outer === 'ITEM' && f.key === 'keystone_lines' && c === '[' ? 'ENTRIES' : outer === 'ENTRIES' ? 'ENTRY'
        : outer === 'ENTRY' && f.key === 'footing' && c === '{' ? 'FOOTING' : 'OTHER';
      if (!f && c !== '{') return fault('SYNTAX', i);
      if (kind === 'ITEM') [from, item] = [i, null];
      if (f) f.empty = false;
      stack.push({ open: c, kind, wants: c === '{' ? 'KEY' : 'VALUE', key: '', keys: new Set(), empty: true, field: f ? (f.open === '{' ? f.key : f.field) : '' });
      i++;
      continue;
    }
    const re = c === '"' ? STRING : PLAIN;
    re.lastIndex = i;
    const m = re.exec(text);
    if (!m || !f) return fault('SYNTAX', i);
    if (outer === 'ITEM' && /^(?:id|num)$/.test(f.key)) item = m[0].replace(/"/g, '');
    f.empty = false;
    i += m[0].length;
    valueEnded(i, false);
  }
}

export interface MarkMended { change: 'TAKEN OUT' | 'ADDED'; /** A closing mark, or the stray word that was taken out. */ mark: string; list: string | null; item: string | null; after: string }

const tenBefore = (text: string, pos: number): string => text.slice(Math.max(0, pos - 10), pos);

type Mending = { text: string; marks: MarkMended[] };

/** Every sheet that one closing mark taken out or added near its first fault gives; `f` is null where it has none. */
function oneMarkSet(s: Mending): { f: SheetFault | null; tries: Mending[] } {
  const ends: Array<{ end: number; mark: boolean; item: number }> = [];
  const f = firstFault(s.text, ends);
  if (!f) return { f, tries: [] };
  const where = { list: f.list, item: f.item };
  const near = ends.filter(e => e.end > f.from);
  const out = [...near.filter(e => e.mark).map(e => e.end - 1), ...(/[}\]]/.test(s.text[f.pos] || '') ? [f.pos] : [])];
  const make = (text: string, mark: MarkMended): Mending => ({ text, marks: [...s.marks, mark] });
  return { f, tries: [
    ...out.map(p => make(s.text.slice(0, p) + s.text.slice(p + 1), { change: 'TAKEN OUT', mark: s.text[p] as '}', ...where, after: tenBefore(s.text, p) })),
    ...near.flatMap(({ end }) => (['}', ']'] as const).map(mark =>
      make(s.text.slice(0, end) + mark + s.text.slice(end), { change: 'ADDED', mark, ...where, after: tenBefore(s.text, end) }))),
  ] };
}

/**
 * The mendings with the fewest marks that read whole, or null past the limit of readings. `onward`: each mark must bring
 * the reading past the place it mends, so a slip that stands in several places is mended place by place.
 */
function fewestMarks(text: string, most: number, onward: boolean): Mending[] | null {
  let states: Mending[] = [{ text, marks: [] }];
  let readings = 0;
  for (let n = 0; n < most && states.length > 0; n++) {
    const whole = new Map<string, Mending>();
    const next = new Map<string, Mending>();
    for (const s of states) {
      const { f, tries } = oneMarkSet(s);
      if (!f) return null;
      for (const t of tries) {
        if (++readings > MOST_READINGS) return null;
        const left = firstFault(t.text);
        if (!left) whole.set(JSON.stringify(JSON.parse(t.text)), t);
        else if (onward ? left.pos > f.pos + 1 : left.kind === 'SYNTAX') next.set(t.text, t);
      }
    }
    if (whole.size > 0) return [...whole.values()];
    states = [...next.values()];
  }
  return [];
}

/** The sheet with its closing marks set right, or null where no mending, or more than one, reads whole. */
export function mendClosingMarks(text: string): Mending | null {
  const few = fewestMarks(text, MOST_MARKS, false);
  // Null: the readings ran out on a long sheet. One mark for each place needs far fewer (Spark 1.3 on 12-25, the slip in P5 and in P8).
  const whole = few && few.length > 0 ? few : fewestMarks(text, MOST_PLACES, true);
  return whole?.length === 1 ? whole[0] : null;
}

/**
 * The sheet without the words that stand outside every quote where a value or a mark has just ended, or null where there
 * is none, or too many. A word in the place of a value (`"grade": STANDS`, `[STANDS]`) is no stray word and stays.
 */
function withoutStrayWords(text: string): Mending | null {
  const token = /"(?:[^"\\]|\\[\s\S])*"|[^\s"{}[\],:]+|[{}[\],:]/g;
  const marks: MarkMended[] = [];
  let out = '';
  let from = 0;
  let last = '';
  for (let m = token.exec(text); m; m = token.exec(text)) {
    const t = m[0];
    const word = /\p{L}/u.test(t) && t[0] !== '"' && !/^(?:true|false|null)$/.test(t);
    if (!word || /^[:{[]?$/.test(last)) {
      last = t;
      continue;
    }
    if (marks.length === MOST_STRAY_WORDS) return null;
    out += text.slice(from, m.index);
    from = m.index + t.length;
    const f = firstFault(out);
    marks.push({ change: 'TAKEN OUT', mark: t, list: f?.list ?? null, item: f?.item ?? null, after: tenBefore(out.trimEnd(), out.trimEnd().length) });
  }
  return marks.length > 0 ? { text: out + text.slice(from), marks } : null;
}

/** The sheet with its closing marks set right, or else with its stray words out and then its closing marks set right. */
export function mendSheet(text: string): Mending | null {
  const marksOnly = mendClosingMarks(text);
  if (marksOnly) return marksOnly;
  const bare = withoutStrayWords(text);
  if (!bare || !firstFault(bare.text)) return bare;
  const mended = mendClosingMarks(bare.text);
  return mended && { text: mended.text, marks: [...bare.marks, ...mended.marks] };
}

/** The JSON of a reply, cut out as `parseJudgeLedgerJson` cuts it. */
function sheetBody(raw: string): string | null {
  let s = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) s = fence[1].trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  return a < 0 || b <= a ? null : s.slice(a, b + 1);
}

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/** Whether a mended reply answers every item that its return asked for. An item of a kind not known here counts as not answered. */
function answersAllAsked(text: string, checklist: CanonicalChecklist, asked: readonly LedgerDefect[]): boolean {
  const obj = JSON.parse(text) as Record<string, unknown>;
  const list = (name: string): Array<Record<string, unknown>> => (Array.isArray(obj[name]) ? obj[name] as Array<Record<string, unknown>> : []);
  const read = parseJudgeLedgerJson(JSON.stringify({ links: list('links'), answer_checks: list('answer_checks'), collisions: list('collisions') }), checklist, { noDefaultGradeOnInvalid: true });
  if (!read || asked.length === 0) return false;
  const open = new Set(findUngradedChecklistItems(read, checklist).map(i => i.id));
  const known = new Set(findUngradedChecklistItems(null, checklist).map(i => i.id));
  const graded = (id: string): boolean => known.has(up(id)) && !open.has(up(id));
  const ofStatement = (id: string): boolean => list('statement_answers').some(a => up(a.id) === id || `${up(a.side)}_${up(a.point)}` === id);
  return asked.every(d => {
    const id = up(d.item_id);
    if (d.phase2_part === 'B3' || d.reason.startsWith('[CONCEDE_ANSWER:')) return list('concede_answers').some(a => up(a.id) === id && /^(?:AGREE|OVERRIDE)$/.test(up(a.answer)));
    // A grade that parts from the judge's own statement is set right at either of the two.
    if (d.phase2_part === 'S4' || d.reason.startsWith('[STATEMENT_ANSWER:')) return id.split('_VS_').some(x => graded(x) || ofStatement(x));
    if (graded(id)) return true;
    // An entry of the keystone statement can come back alone, or, for a grant without footing, the press that it leads to.
    if (d.phase2_part !== 'KEYSTONE_STATEMENT' && d.code !== 'GRANT_FOOTING_RETURN') return false;
    return list('links').some(l => up(l.id) === id && Array.isArray(l.keystone_lines) && l.keystone_lines.length > 0) || (d.code === 'GRANT_FOOTING_RETURN' && (d.also_ids || []).some(graded));
  });
}

/**
 * The whole sheet of a reply: as given, or mended (then `text` is the mended sheet), or null. `asked`: what a return asked for; a mended reply
 * that answers all of it is taken though it leaves other items out, and then `askedOnly` says that nothing else in it counts.
 */
export function readWholeSheet(
  raw: string,
  checklist: CanonicalChecklist | null | undefined,
  opts?: ParseJudgeLedgerOptions,
  asked?: readonly LedgerDefect[],
): { ledger: VerdictLedger | null; text: string; marks: MarkMended[]; askedOnly?: true } {
  const ledger = parseJudgeLedgerJson(raw, checklist, opts);
  const asGiven = { ledger, text: raw, marks: [] };
  if (ledger || !checklist || !sheetMendEnabled()) return asGiven;
  const body = sheetBody(raw);
  const mended = body && mendSheet(body);
  if (!mended) return asGiven;
  const read = parseJudgeLedgerJson(mended.text, checklist, opts);
  if (read && findUngradedChecklistItems(read, checklist).length === 0) return { ledger: read, text: mended.text, marks: mended.marks };
  if (!asked || !returnMendedByItemsAskedEnabled() || !answersAllAsked(mended.text, checklist, asked)) return asGiven;
  return { ledger: read, text: mended.text, marks: mended.marks, askedOnly: true };
}

const isMark = (m: MarkMended): boolean => /^[}\]]$/.test(m.mark);
export const mendedLine = (marks: MarkMended[]): string =>
  ([['CLOSING MARK MENDED BY CODE', marks.filter(isMark)], ['STRAY WORD TAKEN OUT BY CODE', marks.filter(m => !isMark(m))]] as const)
    .filter(([, some]) => some.length > 0)
    .map(([head, some]) => `${head}: ${some.map(m => `${m.mark} ${m.change} at ${m.list ?? 'the sheet'}${m.item ? `, item ${m.item}` : ''}, after ${m.after}`).join(' ; ')}`)
    .join(' | ');

/** What the send-back says of a sheet that cannot be read: the place, or the words as before. */
export function unreadableSheetReason(raw: string, before: string): string {
  const body = faultPlaceNamedEnabled() ? sheetBody(raw) : null;
  const f = body ? firstFault(body) : null;
  if (!body || !f) return before;
  return `Your sheet could not be read as JSON. The first fault is in "${f.list ?? 'the sheet'}"${f.item ? `, item ${f.item}` : ''}, directly after these characters: ${tenBefore(body, f.pos)}`;
}
