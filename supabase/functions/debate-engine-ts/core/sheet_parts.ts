/**
 * Judge sheet in parts (words W1 draft 5, `fairjudge/w1/sheet_in_parts/parts_words_w1_d5.md`, git 97ba24680).
 * The sheet of one judge is asked for in several replies of one conversation and joined into one sheet.
 * Own switch `JUDGE_SHEET_IN_PARTS_ENABLED`, default OFF. No grade is filled in or changed by code.
 */
import { normalizeForVerbatimMatch } from './factual_appeal.ts';
import { needsNoLayers } from './answer_check_condition.ts';
import { statementText } from './decision_statements.ts';
import { breakRowsOn, givenGroundKept } from './miss_ground_field.ts';
import { layersLeftBlank } from './readers_layers_rule.ts';
import {
  countSubstantiveLowerLayers,
  isSubstantiveLayerValue,
  readSheetEntry,
  readSheetReplyItems,
  readTempStatementEnv,
  underChecklistItem,
  type CanonicalChecklist,
  type LedgerSide,
  type SheetPartChange,
  type SheetRawEntry,
  type UnfinishedSheetItem,
} from './verdict_ledger.ts';

export const SHEET_PART_MAX_LINKS = 4;
export const SHEET_PART_MAX_ITEMS = 15;

export function judgeSheetInPartsEnabled(envOverride?: Record<string, string | undefined>): boolean {
  const envRaw = readTempStatementEnv('JUDGE_SHEET_IN_PARTS_ENABLED', envOverride);
  return envRaw != null && /^(?:1|true|yes|on)$/i.test(envRaw.trim());
}

/**
 * The models asked in parts, where `JUDGE_SHEET_IN_PARTS_MODELS` names them (parts of model names, by comma).
 * Not set: every judge. A judge whose model is not named is asked for the whole sheet as before.
 */
export function sheetInPartsForModel(model: string, envOverride?: Record<string, string | undefined>): boolean {
  const names = String(readTempStatementEnv('JUDGE_SHEET_IN_PARTS_MODELS', envOverride) ?? '')
    .split(',')
    .map(n => n.trim().toLowerCase())
    .filter(Boolean);
  return names.length === 0 || names.some(n => String(model || '').toLowerCase().includes(n));
}

export interface SheetPart {
  kind: 'links' | 'collisions';
  items: UnfinishedSheetItem[];
}

export interface SheetPartsState {
  parts: SheetPart[];
  collisions_first: boolean;
  index: number;
  /** `PART`: the part itself. `SHORT`: its ungraded items once more. `RULINGS`: a ruling and its grade that differ. */
  ask: 'PART' | 'SHORT' | 'RULINGS';
  /** The present ask had no reply once. */
  call_failed: boolean;
  /** Messages before the first part. Null: the judge's own conversation as it stands. */
  base: Array<{ role: string; content: string }> | null;
  tail: Array<{ role: string; content: string }>;
  entries: Record<string, SheetRawEntry>;
  concede_answers: unknown[];
  statement_answers: unknown[];
  changes: SheetPartChange[];
  notes: string[];
  rulings_asked_ids: string[];
  /** Asked with the last part (`decision_statements.ts`). */
  result_statement?: string;
}

const upper = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/**
 * The cut (section 1): a part holds one to four links of ONE side with all their answer checks, in checklist order,
 * at most fifteen items; a link with more is a part by itself. The sides take turns; the side with more parts begins,
 * the Defender when they are equal. The collisions are parts of their own, last, or first when weigh first is ON.
 */
export function planSheetParts(checklist: CanonicalChecklist, collisionsFirst: boolean): SheetPart[] {
  const partsOf = (side: LedgerSide): SheetPart[] => {
    const checks = (checklist.pressed_verses || [])
      .filter(pv => pv.side === side)
      .map(pv => ({
        target: upper(pv.target_link),
        item: { kind: 'answer_check', id: upper(pv.id), side, verse: pv.verse } as UnfinishedSheetItem,
      }));
    const links = (side === 'DEFENDER' ? checklist.defender_links : checklist.challenger_links) || [];
    const linkIds = new Set(links.map(l => upper(l.id)));
    const units = [
      ...links.map(l => ({
        links: [{ kind: 'link', id: upper(l.id), side } as UnfinishedSheetItem],
        checks: checks.filter(c => c.target === upper(l.id)).map(c => c.item),
      })),
      // An answer check that names no link of this side is still asked for.
      ...checks.filter(c => !linkIds.has(c.target)).map(c => ({ links: [] as UnfinishedSheetItem[], checks: [c.item] })),
    ];
    const packs: Array<{ links: UnfinishedSheetItem[]; checks: UnfinishedSheetItem[] }> = [];
    for (const u of units) {
      const last = packs[packs.length - 1];
      const fits =
        last &&
        last.links.length + u.links.length <= SHEET_PART_MAX_LINKS &&
        last.links.length + last.checks.length + u.links.length + u.checks.length <= SHEET_PART_MAX_ITEMS;
      if (fits) {
        last.links.push(...u.links);
        last.checks.push(...u.checks);
      } else packs.push({ links: [...u.links], checks: [...u.checks] });
    }
    const order = new Map(checks.map((c, i) => [c.item.id, i]));
    return packs.map(p => ({
      kind: 'links',
      items: [...p.links, ...p.checks.sort((a, b) => order.get(a.id)! - order.get(b.id)!)],
    }));
  };
  const def = partsOf('DEFENDER');
  const chal = partsOf('CHALLENGER');
  const [first, second] = chal.length > def.length ? [chal, def] : [def, chal];
  const linkParts: SheetPart[] = [];
  for (let i = 0; i < first.length; i++) {
    linkParts.push(first[i]);
    if (second[i]) linkParts.push(second[i]);
  }
  const cols = (checklist.collisions || []).map(
    c => ({ kind: 'collision', id: upper(c.id), side: c.target_side || null, verse: c.verse }) as UnfinishedSheetItem,
  );
  const colParts: SheetPart[] = [];
  for (let i = 0; i < cols.length; i += SHEET_PART_MAX_ITEMS) {
    colParts.push({ kind: 'collisions', items: cols.slice(i, i + SHEET_PART_MAX_ITEMS) });
  }
  return collisionsFirst ? [...colParts, ...linkParts] : [...linkParts, ...colParts];
}

/** Null where the sheet has fewer than two parts: it is then asked for whole, as today. */
export function startSheetParts(
  checklist: CanonicalChecklist,
  collisionsFirst: boolean,
  base: SheetPartsState['base'] = null,
): SheetPartsState | null {
  const parts = planSheetParts(checklist, collisionsFirst);
  if (parts.length < 2) return null;
  return {
    parts,
    collisions_first: collisionsFirst,
    index: 0,
    ask: 'PART',
    call_failed: false,
    base,
    tail: [],
    entries: {},
    concede_answers: [],
    statement_answers: [],
    changes: [],
    notes: [],
    rulings_asked_ids: [],
  };
}

export const ungradedOfPart = (state: SheetPartsState): UnfinishedSheetItem[] =>
  state.parts[state.index].items.filter(i => !state.entries[i.id]);

/** The words quoted in `why`: each piece of three words or more between quotation marks. */
function quotedPieces(why: string): string[] {
  const text = normalizeForVerbatimMatch(why);
  const quoted = [
    ...[...text.matchAll(/"([^"]+)"/g)].map(m => m[1]),
    ...[...text.replace(/"[^"]*"/g, ' ').matchAll(/(?:^|[\s(:])'(.+?)'(?=[\s.,;:)!?]|$)/g)].map(m => m[1]),
  ];
  return quoted
    .flatMap(q => q.split(/\[?\.\.\.\]?|\u2026/))
    .map(q => q.trim().replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, ''))
    .filter(q => q.split(/\s+/).filter(Boolean).length >= 3);
}

function takeChanges(
  state: SheetPartsState,
  changed: Record<string, unknown>,
  checklist: CanonicalChecklist,
  rounds: Record<string, string | null | undefined>,
): Pick<SheetPartsState, 'entries' | 'changes' | 'notes'> {
  const entries = { ...state.entries };
  const changes = [...state.changes];
  const notes = [...state.notes];
  const record = normalizeForVerbatimMatch(Object.values(rounds || {}).join('\n')).toLowerCase();
  const items = new Map(state.parts.flatMap(p => p.items).map(i => [`${i.kind}|${i.id}`, i]));
  if (Array.isArray(changed.collisions) && changed.collisions.length > 0) {
    notes.push('CHANGE NOT TAKEN: `changed` holds links and answer checks only; a collision was given in it');
  }
  for (const [key, kind] of [['links', 'link'], ['answer_checks', 'answer_check']] as const) {
    const list = Array.isArray(changed[key]) ? (changed[key] as unknown[]) : [];
    const byId = new Map<string, SheetRawEntry[]>();
    for (const x of list) {
      if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
      const id = upper((x as SheetRawEntry).id);
      byId.set(id, [...(byId.get(id) || []), x as SheetRawEntry]);
    }
    for (const [id, given] of byId) {
      const item = items.get(`${kind}|${id}`);
      if (!item) {
        notes.push(`CHANGE NOT TAKEN: ${id || '(no id)'} is not an item of the checklist`);
        continue;
      }
      const fresh = given.map(x => underChecklistItem(item, x));
      const read = fresh.map(x => readSheetEntry(item, x, checklist));
      const last = read[read.length - 1];
      const why = String(fresh[fresh.length - 1].why ?? '').trim();
      const from = entries[id] ? (readSheetEntry(item, entries[id], checklist)?.grade ?? '') : '';
      const pieces = quotedPieces(why);
      const notWhole = !last
        ? null
        : needsNoLayers(kind, last.grade)
          ? statementText(last.layers?.statement)
            ? null
            : 'the new entry is not whole: its statement is missing'
          : !isSubstantiveLayerValue(last.layers?.l1) ||
              !isSubstantiveLayerValue(last.layers?.l4, false) ||
              countSubstantiveLowerLayers(last.layers) < 2 ||
              layersLeftBlank(last.layers).length > 0
            ? 'the new entry is not whole: its layers are missing'
            : null;
      const reason = !from
        ? 'the item had no earlier grade'
        : !last || new Set(read.map(r => r?.grade ?? '')).size !== 1
          ? 'the new entry has no one grade that can be read'
          : notWhole
            ? notWhole
            : pieces.length === 0
              ? '`why` quotes no words of the record'
              : pieces.some(p => !record.includes(p.toLowerCase()))
                ? 'the words quoted in `why` do not stand in the record'
                : null;
      if (!reason && last!.grade === from) {
        notes.push(`${id} was given again with the same grade; the earlier entry stays`);
        continue;
      }
      changes.push({ kind, id, from, to: last?.grade ?? '', why, taken: !reason, ...(reason ? { reason } : {}) });
      if (!reason) entries[id] = fresh[fresh.length - 1];
    }
  }
  return { entries, changes, notes };
}

/** Takes one reply. The index and the next ask are set by `nextSheetAsk`. */
export function takeSheetPartReply(
  state: SheetPartsState,
  rawReply: string,
  asked: UnfinishedSheetItem[],
  checklist: CanonicalChecklist,
  rounds: Record<string, string | null | undefined>,
): SheetPartsState {
  const got = readSheetReplyItems(rawReply, asked, checklist);
  const label = `PART ${state.index + 1}${state.ask === 'PART' ? '' : ` ${state.ask}`}`;
  const notes = [...state.notes];
  if (got.not_asked_ids.length > 0) notes.push(`${label}: not asked for, not taken: ${got.not_asked_ids.join(', ')}`);
  if (got.note) notes.push(`${label}: ${got.note}`);

  const part = state.parts[state.index];
  const linkIds = new Set(part.items.filter(i => i.kind === 'link').map(i => i.id));
  const lastAsk = !state.collisions_first && part.kind === 'collisions';
  const answerLink = (x: unknown): string =>
    upper((x as SheetRawEntry)?.id ?? (x as SheetRawEntry)?.link_id).replace(/^LINK\s+/, '');
  const statementPoint = (x: unknown): string =>
    `${upper((x as SheetRawEntry)?.side).slice(0, 3)}|${upper((x as SheetRawEntry)?.point).slice(0, 4)}`;
  // The first answer given stays. A links part gives the answers of its own links; the last part gives the rest.
  const addAnswers = (have: unknown[], given: unknown[], keyOf: (x: unknown) => string): unknown[] => {
    const seen = new Set(have.map(keyOf));
    const out = [...have];
    for (const x of given) {
      if (!x || typeof x !== 'object' || Array.isArray(x) || seen.has(keyOf(x))) continue;
      if (!lastAsk && !linkIds.has(answerLink(x))) continue;
      seen.add(keyOf(x));
      out.push(x);
    }
    return out;
  };
  // A collision that was graded already is asked for again with its rulings. Where the break stays, the rows given first stand beside those given now.
  const withRowsGivenFirst = (id: string, x: SheetRawEntry): SheetRawEntry => {
    const item = part.items.find(i => i.id === id), first = state.entries[id];
    if (!item || !first) return x;
    const grade = readSheetEntry(item, x, checklist)?.grade;
    return breakRowsOn(grade) && readSheetEntry(item, first, checklist)?.grade === grade ? { ...x, ...givenGroundKept(first, x) } : x;
  };
  const next: SheetPartsState = {
    ...state,
    call_failed: false,
    entries: { ...state.entries, ...Object.fromEntries(Object.entries(got.entries).map(([id, x]) => [id, withRowsGivenFirst(id, x)])) },
    concede_answers: addAnswers(state.concede_answers, got.concede_answers, answerLink),
    statement_answers: addAnswers(state.statement_answers, got.statement_answers, statementPoint),
    notes,
    ...(state.index === state.parts.length - 1 && got.result_statement ? { result_statement: got.result_statement } : {}),
  };
  return lastAsk && state.ask === 'PART' && got.changed
    ? { ...next, ...takeChanges(next, got.changed, checklist, rounds) }
    : next;
}

/** The joined sheet, in checklist order, in the form of a whole reply. */
export function joinSheetParts(state: SheetPartsState, checklist: CanonicalChecklist): string {
  const at = (ids: unknown[]): SheetRawEntry[] => ids.map(id => state.entries[upper(id)]).filter(Boolean);
  return JSON.stringify({
    ...(state.concede_answers.length > 0 ? { concede_answers: state.concede_answers } : {}),
    ...(state.statement_answers.length > 0 ? { statement_answers: state.statement_answers } : {}),
    links: at([...(checklist.defender_links || []), ...(checklist.challenger_links || [])].map(l => l.id)),
    answer_checks: at((checklist.pressed_verses || []).map(v => v.id)),
    collisions: at((checklist.collisions || []).map(c => c.id)),
    ...(state.result_statement ? { result_statement: state.result_statement } : {}),
  });
}
