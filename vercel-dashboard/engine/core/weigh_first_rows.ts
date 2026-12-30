/**
 * WEIGH FIRST, the rows of the newest answers (words of W3, draft 3, Wall 20679 B; W4 20684 B, AG 20686 C).
 * At a collision a judge writes, before its layers and grade, the rows that each side laid at each pressed verse. What
 * is lacking goes back once; after that it is recorded, and the grade stands as given. Code changes no grade.
 * Each seat has its own words and its own switch, in its own file; with no seat on, every page stays byte for byte.
 */
import { CHALLENGER_WEIGH_FIRST, challengerWeighFirstOn } from './weigh_first_challenger.ts';
import { DEFENDER_WEIGH_FIRST, defenderWeighFirstOn } from './weigh_first_defender.ts';
import { collisionSideForCheck } from './undecided_presses.ts';
import { extractAllCanonicalKjvRefs, extractLaidRowsAtVerse } from './panel_pipeline.ts';
import { expandVerseRangesInText, normalizeKjvWordsForSubstring } from './verdict_ledger.ts';
import type { CanonicalChecklist, LedgerCollisionEntry, LedgerDefect, LedgerSide } from './verdict_ledger.ts';

type Env = Record<string, string | undefined>;
type Rounds = Record<string, string | null | undefined>;
type Texts = Map<string, string> | Record<string, string> | null;
const on = (v: unknown): boolean => /^(?:1|true|yes|on)$/i.test(String(v ?? '').trim());

/** A seat's own switch. It never runs beside the older JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED. */
export function weighFirstSwitchOn(name: string, env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  if (!on(e[name])) return false;
  if (on(e.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED)) throw new Error(`${name} and JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED are both on: only one of them may run.`);
  return true;
}
const seatsOn = (): Array<{ side: LedgerSide; words: string }> => [
  ...(defenderWeighFirstOn() ? [{ side: 'DEFENDER' as LedgerSide, words: DEFENDER_WEIGH_FIRST }] : []),
  ...(challengerWeighFirstOn() ? [{ side: 'CHALLENGER' as LedgerSide, words: CHALLENGER_WEIGH_FIRST }] : []),
];
export const weighFirstRowsEnabled = (): boolean => seatsOn().length > 0;
export const weighFirstLines = (indent: string): string[] => seatsOn().map(s => `${indent}${s.words}`);
const seatWeighs = (side: LedgerSide | null): boolean => seatsOn().some(s => s.side === side);

const WEIGHED_FORM = '"weighed":[{"side":"DEFENDER|CHALLENGER","pressed_verse":"Book Ch:V","round":"CR4","row":"Book Ch:V","words":"..."}],';
/** The reply form: `weighed` in each collision, after its verse and so before `layers` and `grade`. */
export function withWeighedForm(form: string): string {
  if (!weighFirstRowsEnabled()) return form;
  const at = form.indexOf('"collisions":[');
  const verse = '"verse":"Book Ch:V",';
  if (at < 0 || !form.slice(at).includes(verse)) throw new Error('WEIGH FIRST: the form of a collision was not found.');
  return form.slice(0, at) + form.slice(at).split(verse).join(verse + WEIGHED_FORM);
}

export interface WeighedRow {
  side: LedgerSide;
  pressed_verse: string;
  round: string;
  row: string;
  words: string;
}
export const ROWS_NOT_WEIGHED_LABEL = 'ROWS NOT WEIGHED' as const;
export const isRowsNotWeighedDefect = (d: { code?: string } | null | undefined): boolean => d?.code === 'ROWS_NOT_WEIGHED';

export function parseWeighed(raw: unknown): WeighedRow[] | undefined {
  if (!weighFirstRowsEnabled() || !Array.isArray(raw)) return undefined;
  const said = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  return raw.flatMap(x => {
    if (!x || typeof x !== 'object') return [];
    const e = x as Record<string, unknown>;
    const s = said(e.side).toUpperCase();
    const side: LedgerSide | null = s.startsWith('CHAL') ? 'CHALLENGER' : s.startsWith('DEF') ? 'DEFENDER' : null;
    return side ? [{ side, pressed_verse: said(e.pressed_verse), round: said(e.round), row: said(e.row), words: said(e.words) }] : [];
  });
}

const SIDES: LedgerSide[] = ['DEFENDER', 'CHALLENGER'];
const refsOf = (t: unknown) => extractAllCanonicalKjvRefs(expandVerseRangesInText(String(t ?? '')));
const keysOf = (t: unknown): string[] => refsOf(t).map(r => r.key);

const NAMED = /((?:[1-4]\s+)?[A-Z][a-z]+\.?(?:\s+of\s+[A-Z][a-z]+)?)\s+(\d+):(\d+)(?:\s*[-\u2013\u2014]\s*(\d+)(?![\d:]))?/g;
// "Luke 1:13, 1:36", "Luke 1:13, 36" and "7:5 and 7:10"; the number of the next book ("and 1 Kings 8:19") is no verse.
const NEXT = /^\s*(?:[,;]\s*(?:and\s+)?|and\s+|&\s*)(?:(\d+):)?(\d+)(?:\s*[-\u2013\u2014]\s*(\d+)(?![\d:]))?(?![\d:]|\s+[A-Z])/;
/** Each verse, or run of verses, that a sentence names, as the keys of its verses. A run is one naming. */
export function namedRows(text: unknown): Array<{ said: string; keys: string[] }> {
  const s = String(text ?? '');
  const out: Array<{ said: string; keys: string[] }> = [];
  for (const m of s.matchAll(NAMED)) {
    let ch = m[2];
    let rest = s.slice(m.index! + m[0].length);
    const add = (from: string, to?: string) => {
      const last = to && +to >= +from && +to - +from <= 60 ? +to : +from;
      const keys = Array.from({ length: last - +from + 1 }, (_, i) => extractAllCanonicalKjvRefs(`${m[1]} ${ch}:${+from + i}`)[0]?.key).filter((k): k is string => !!k);
      if (keys.length > 0) out.push({ said: `${m[1]} ${ch}:${from}${last > +from ? `-${last}` : ''}`, keys });
    };
    add(m[3], m[4]);
    for (let n = NEXT.exec(rest); n; n = NEXT.exec(rest)) {
      ch = n[1] || ch;
      add(n[2], n[3]);
      rest = rest.slice(n[0].length);
    }
  }
  return out;
}
const textAt = (texts: Texts | undefined, key: string): string =>
  String((texts instanceof Map ? texts.get(key) : texts?.[key]) ?? '').trim();

/** The rounds in which a side laid rows at a verse, the newest first, each with its rows. The pressed verse is not a row of its own answer. */
export function laidByRound(rounds: Rounds, side: LedgerSide, verse: string): Array<{ round: string; rows: string[] }> {
  const p = side === 'DEFENDER' ? 'CR' : 'DR';
  return [4, 3, 2, 1].flatMap(n => {
    const round = `${p}${n}`;
    const rows = extractLaidRowsAtVerse({ [round]: rounds[round] }, side, verse).laid;
    return rows.length > 0 ? [{ round, rows }] : [];
  });
}

const versesOf = (c: { verse?: string; verses?: string[] | null }): string[] => {
  const all = Array.isArray(c.verses) && c.verses.length > 0 ? c.verses : [c.verse || ''];
  return [...new Set(all.map(v => String(v || '').trim()).filter(Boolean))];
};

/** The rows of the newest answers, once for each pressed verse and side, each with its words. Printed before the rules of the sheet. */
export function rowsLaidBlock(rounds: Rounds, checklist: CanonicalChecklist | null | undefined, texts?: Texts): string {
  if (!weighFirstRowsEnabled()) return '';
  const verses = [...new Set((checklist?.collisions || []).filter(c => seatWeighs(collisionSideForCheck(c, checklist))).flatMap(versesOf))];
  return verses
    .flatMap(verse =>
      SIDES.flatMap(side => {
        const newest = laidByRound(rounds, side, verse)[0];
        if (!newest) return [];
        const lines = String(rounds[newest.round] || '').split('\n');
        return [
          [
            `ROWS LAID AT ${verse}, NEWEST ANSWER, ${side}: [${newest.round}]`,
            ...newest.rows.map(row => {
              const key = keysOf(row)[0] || '';
              return `- ${row}: ${textAt(texts, key) ? `"${textAt(texts, key)}"` : lines.find(l => keysOf(l).includes(key))?.trim() || ''}`;
            }),
          ].join('\n'),
        ];
      }),
    )
    .join('\n\n');
}

/** What a collision lacks: an entry for a side at a pressed verse, or a row named outside `weighed`. */
export function weighedLacks(c: LedgerCollisionEntry, rounds: Rounds, checklist?: CanonicalChecklist | null, texts?: Texts): string[] {
  const listed = checklist?.collisions?.find(x => x.id.trim().toUpperCase() === c.id.trim().toUpperCase());
  const verses = versesOf(listed || c);
  const good = new Set<string>();
  const lacks: string[] = [];
  const entries = c.weighed || [];
  for (const verse of verses) {
    const pressed = keysOf(verse);
    for (const side of SIDES) {
      const laid = laidByRound(rounds, side, verse);
      if (laid.length === 0) continue;
      const mine = entries.filter(e => e.side === side && keysOf(e.pressed_verse).some(k => pressed.includes(k)));
      let whole = 0;
      for (const e of mine) {
        const row = keysOf(e.row)[0];
        const tag = e.round.toUpperCase().match(/[CD]R[1-4]/)?.[0] || laid[0].round;
        if (!row || !laid.some(l => l.round === tag && l.rows.some(r => keysOf(r).includes(row)))) continue;
        const words = normalizeKjvWordsForSubstring(e.words);
        const sources = [textAt(texts, row), String(rounds[tag] || '')].map(normalizeKjvWordsForSubstring);
        if (!/\s/.test(words) || !sources.some(s => s.includes(words))) continue;
        good.add(row);
        whole++;
      }
      if (whole === 0) lacks.push(`\`weighed\` holds no entry, with the words of its row, for ${side} at ${verse}`);
    }
  }
  const pressedAll = new Set(verses.flatMap(keysOf));
  // A break gives each answered verse of its own `layers` (ROWS OF A BREAK), also one laid at another verse.
  if (/_LINK_BROKEN$/.test(String(c.grade))) for (const l of ['l1', 'l2', 'l3'] as const) for (const r of namedRows(c.layers?.[l])) for (const k of r.keys) good.add(k);
  for (const field of ['reason', 'why_not_fit'] as const) {
    const seen = new Set<string>();
    for (const r of namedRows(c[field])) {
      if (seen.has(r.said) || r.keys.some(k => pressedAll.has(k) || good.has(k))) continue;
      seen.add(r.said);
      lacks.push(`\`${field}\` names ${r.said}, which is not in \`weighed\``);
    }
  }
  return lacks;
}

/** The one return. The words around the lacks are the builder's; the last sentence is the live one. */
export function weighFirstRowsDefects(c: LedgerCollisionEntry, rounds: Rounds, checklist?: CanonicalChecklist | null, texts?: Texts): LedgerDefect[] {
  if (!seatWeighs(collisionSideForCheck(c, checklist))) return [];
  const lacks = weighedLacks(c, rounds, checklist, texts);
  if (lacks.length === 0) return [];
  const line = `COLLISION ${c.id}: ${lacks.join('; ')}. Give this collision once more, whole, with \`weighed\` first. This return asks for no particular grade.`;
  return [{ item_id: c.id, code: 'ROWS_NOT_WEIGHED', reason: line, send_line: line }];
}
