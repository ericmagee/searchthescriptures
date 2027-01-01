/**
 * A FACT OF TWO PARTS in the sort of Order 7 (Walls 21591, 21594, 21597, 21598): a fact that a person carries seed, a house
 * or a line is sorted by whether that person is of the house or line, and the same missing ground counts the same however
 * the fact is worded. Each seat has its own setting. While both are off, the page and the sort are as before, letter for letter.
 */
import type { BadTestimonySide, Order7SortItem } from './bad_testimony_dashboard.ts';

type EnvMap = Record<string, string | undefined>;
const envNow = (): EnvMap => (globalThis as { process?: { env?: EnvMap } }).process?.env || {};
const isOn = (v: unknown): boolean => /^(?:1|true|yes|on)$/i.test(String(v ?? '').trim());
export const TWO_PART_FACT_SWITCH: Record<BadTestimonySide, string> = {
  DEFENDER: 'TWO_PART_FACT_DEFENDER_ENABLED',
  CHALLENGER: 'TWO_PART_FACT_CHALLENGER_ENABLED',
};
export const twoPartFactOnFor = (side: BadTestimonySide, env: EnvMap = envNow()): boolean => isOn(env[TWO_PART_FACT_SWITCH[side]]);

/** The sort after Round 3 stands before the check of the quotations. With this on, it lays the verses that this side quoted in its rounds, whole from the King James text (BUG-TS93-3). */
export const ROUND3_SORT_ROWS_SWITCH: Record<BadTestimonySide, string> = {
  DEFENDER: 'ROUND3_SORT_ROWS_DEFENDER_ENABLED',
  CHALLENGER: 'ROUND3_SORT_ROWS_CHALLENGER_ENABLED',
};
export const round3SortRowsOnFor = (side: BadTestimonySide, env: EnvMap = envNow()): boolean => isOn(env[ROUND3_SORT_ROWS_SWITCH[side]]);

/** A sort made before the check of the quotations may hold verses taken from the rounds of a side alone. It is looked at again after the place of that check: the same page asks nobody, a changed page is asked once more, and where the check never came no split is taken, as before (Walls 22279 B, 22282). */
export const rowsFromRoundsAlone = (facts: ReadonlyArray<{ side: BadTestimonySide }>, env: EnvMap = envNow()): boolean =>
  facts.some(f => twoPartFactOnFor(f.side, env) && round3SortRowsOnFor(f.side, env));

export const twoPartFactEnabled = (env: EnvMap = envNow()): boolean => twoPartFactOnFor('DEFENDER', env) || twoPartFactOnFor('CHALLENGER', env);

/** W1's words, version 2 (Wall 21598 B, with A 1, A 3 and A 4 of 21594), and STATED by one row or several (Wall 21604 B), and the fact on no one person (Wall 21606 A). */
export const STATED_FIRST_PART = 'For a fact of two parts, below, only its first part is asked.';
export const TWO_PART_FACT_RULE =
  "A FACT OF TWO PARTS: a fact that a person carries seed, flesh, a house or a line, or that it passes through that person or reaches that person. The person may be named, or told by a relation, such as a mother or a husband, where the rows laid name who that is. The first part is that this person is of that house, tribe or line, or of its seed. The second part is how it reaches the one the topic asks about. Sort the fact by its first part alone, `LINE` or `STATED`, give the person's name in `person`, and write `split` YES. The one the topic asks about, the one the house or line is named after, and one it is said to pass beside are never that person. A fact on a man, a woman or a people in general tells no one person, and is `OTHER`.";
const STATED_END = 'a row laid under it says of that same person what the fact says.';
export const STATED_LINE_UPON_LINE = 'the rows laid under it, one row or several joined line upon line, say of that same person what the fact says.';
const OTHER_OLD = 'the one the topic asks about is OTHER, whoever it passes through.';
const OTHER_NEW = 'the one the topic asks about is OTHER where no person, named or told by a relation, carries it.';
const PERSON_FIELD = '"person":"<the named person, or NONE>",';

export function withTwoPartFact(prompt: string): string {
  if (!twoPartFactEnabled()) return prompt;
  for (const part of [STATED_END, OTHER_OLD, PERSON_FIELD]) {
    if (prompt.split(part).length !== 2) throw new Error(`TWO_PART_FACT: the sort page does not hold once: ${part}`);
  }
  return prompt
    .replace(STATED_END, () => `${STATED_LINE_UPON_LINE} ${STATED_FIRST_PART}\n${TWO_PART_FACT_RULE}`)
    .replace(OTHER_OLD, () => OTHER_NEW)
    .replace(PERSON_FIELD, () => `${PERSON_FIELD}"split":"YES|NO",`);
}

// ---------------------------------------------------------------------------------------------------------------------
// The persons of a fact
// ---------------------------------------------------------------------------------------------------------------------
/** Capital words that name no person who could carry a line. */
const NO_PERSON = new Set(
  ('A An And As At Behold But By For From He Her Hers His How If In Into Is It Its No NONE None Not Now O Of On One Or Our She So Some Such That The Their Then There These They This Those Thou Through Thus Thy To Unto Was What When Where Which Who Whom Whose Why With Yes You ' +
    'God Lord LORD GOD Holy Ghost Spirit Father Son Scripture Scriptures Gospel Greek Hebrew King James KJV Bible L1 L2 L3 L4').split(' '),
);
const CHRIST = ['Christ', 'Jesus', 'Messiah', 'Messias', 'Emmanuel', 'Immanuel'];
const plain = (s: unknown): string => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const namesIn = (text: string): string[] => {
  const t = plain(text).replace(/\b(?:[1-3] )?[A-Z][a-z]+ \d{1,3}(?::\d{1,3})?/g, ' ');
  return [...new Set((t.match(/\b[A-Z][A-Za-z]+(?:-[a-z]+)?/g) || []).filter(n => !NO_PERSON.has(n)))];
};
/** The one the topic asks about, under each of his names. */
const topicPersons = (topic: string): string[] => {
  const named = namesIn(topic).filter(n => !/^(?:Did|Does|Do|Has|Had|Have|Were|Are|Can|Could|Should|Would|Will)$/.test(n));
  return named.some(n => CHRIST.includes(n)) ? CHRIST : named;
};
const HOUSE = '(?:seed|house|household|line|lineage|loins|tribe|family|stock|root|stem|branch|descent|genealogy|throne)';
const CARRIES = '(?:carr(?:y|ies|ied|ying)|bears?|bore|bearing|brings?|brought|convey(?:s|ed)?|transmit(?:s|ted)?|suppl(?:y|ies|ied))';
const BESIDE = "(?:beside|besides|apart from|other than|without|not (?:through|by|of|from))(?: (?:the|a|an|his|her|its|their|any|my|thy))?(?: (?:mother|husband|wife|virgin)(?:,)?)?";

/** "son of David" and "house of David" name the house; so does "David's flesh", where the fact names no other house. */
const OWNED = `(?:${HOUSE}|sons?|daughters?|child|children|flesh)`;

/** How a fact speaks of one person: as one who may carry the line, or only as the owner of the house or as one passed by. */
function carriesIn(fact: string, person: string, otherOwner: boolean, houseIsAnothers = false): boolean {
  const f = plain(fact);
  for (const m of f.matchAll(new RegExp(`\\b${person}\\b('s|')?`, 'g'))) {
    const before = f.slice(0, m.index);
    const after = f.slice(m.index! + m[0].length);
    if (new RegExp(`\\b${BESIDE} $`, 'i').test(before)) continue;
    const owns = m[1] ? new RegExp(`^ (?:own )?(?:(?:flesh |royal )?${HOUSE}${otherOwner ? '' : '|flesh'})\\b`, 'i').exec(after) : null;
    // "Mary's seed carries David's line": the one whose seed does the carrying is no mere owner, where the line is another's.
    if (owns && !houseIsAnothers && !((otherOwner || /flesh$/i.test(owns[0])) && new RegExp(`^ ${CARRIES}\\b`, 'i').test(after.slice(owns[0].length)))) continue;
    if (!m[1] && !houseIsAnothers && new RegExp(`\\b${OWNED} (?:in the flesh |after the flesh )?(?:of|from) $`, 'i').test(before)) continue;
    if (!m[1] && /\b(?:descend\w*|comes?|came|coming|sprang|sprung|springs?) (?:down )?(?:from|of|out of) $/i.test(before)) continue;
    return true;
  }
  return false;
}
const isOwner = (fact: string, person: string): boolean =>
  new RegExp(`\\b${person}(?:'s|') (?:own )?(?:flesh |royal )?${HOUSE}\\b|\\b${HOUSE} (?:in the flesh |after the flesh )?(?:of|from) ${person}\\b`, 'i').test(plain(fact));

/** The rows themselves name a house, a seed or a throne after this one, as David. */
const namesTheHouse = (rows: QuotedRow[], person: string): boolean => rows.some(r => isOwner(r.text, person));

const RELATION = '(?:mother|husband|wife|virgin)';
/** The relations by which a fact tells a person who may carry the line. */
const relationsIn = (fact: string, passedByToo = false): string[] =>
  [...new Set([...plain(fact).matchAll(new RegExp(`\\b${RELATION}\\b`, 'gi'))]
    .filter(m => passedByToo || !new RegExp(`\\b${BESIDE} $`, 'i').test(plain(fact).slice(0, m.index)))
    .map(m => m[0].toLowerCase()))];

// ---------------------------------------------------------------------------------------------------------------------
// The rows that a side quoted, laid under its facts before the sort
// ---------------------------------------------------------------------------------------------------------------------
export interface QuotedRow { ref: string; text: string }
/** `null`: the rows of this side could not be read. */
export type QuotedRows = Partial<Record<BadTestimonySide, QuotedRow[] | null>>;

/** The verses whose words this side quoted and the check of the quotations found right, each once, in the order of the debate. */
export function refsQuotedBy(items: ReadonlyArray<Record<string, unknown>> | null | undefined, side: BadTestimonySide): string[] {
  return [...new Set((items || []).filter(i => i.side === side && /^MATCHES\b/.test(String(i.status ?? ''))).map(i => String(i.ref ?? '').trim()).filter(Boolean))];
}

type Rounds = Record<string, string | null | undefined> | null | undefined;
const roundsOf = (rounds: Rounds, side: BadTestimonySide): string =>
  Object.entries(rounds || {}).filter(([k]) => (side === 'DEFENDER' ? /^CR\d/ : /^DR\d/).test(k)).map(([, t]) => String(t ?? '')).join('\n');
const wordsOf = (s: string): string[] => plain(s).toLowerCase().replace(/[^a-z' ]+/g, ' ').split(' ').filter(w => /[a-z]/.test(w));

/** The verses that this side laid with no quotation marks, "[L3] Luke 4:22 And all bare him witness, ...", each with the six words that follow it. They count only once `standsIn` has found those words in the verse. */
export function versesWithoutMarks(rounds: Rounds, side: BadTestimonySide): Array<{ ref: string; words: string[] }> {
  return [...roundsOf(rounds, side).matchAll(/\b((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3})\*{0,2}[:,]?\*{0,2} +(?=(\[?[A-Za-z][^\n]{1,160}))/g)]
    .map(m => ({ ref: m[1], words: wordsOf(m[2]).slice(0, 6) }))
    .filter(x => x.words.length === 6);
}
export const standsIn = (words: string[], verse: string): boolean => ` ${wordsOf(verse).join(' ')} `.includes(` ${words.join(' ')} `);

/** The verses that this side quoted in its rounds by "Matthew 13:55 (" or "Matthew 13:55: " and the words, a form that the check of the quotations can pass over. */
export function refsQuotedInRounds(rounds: Rounds, side: BadTestimonySide): string[] {
  const text = roundsOf(rounds, side);
  return [...new Set([...text.matchAll(/\b((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3}(?:\s?[-\u2013]\s?\d{1,3})?)\*{0,2}[:,]?\*{0,2}\s*\(?\s*["\u201c]/g)].map(m => m[1]))];
}

const holds = (row: QuotedRow, word: string): boolean => new RegExp(`\\b${word}\\b`).test(plain(row.text));
/** Who a row names by this relation: "his mother Mary", "Mary his mother", "Joseph the husband of Mary", "the virgin's name [was] Mary". */
function namedBy(rows: QuotedRow[], relation: string): string[] {
  const out = rows.flatMap(r => {
    const t = plain(r.text);
    return [
      ...[...t.matchAll(new RegExp(`\\b${relation}(?:'s name \\[?was\\]?)?,? ([A-Z][a-z]+)`, 'g'))].map(m => m[1]),
      ...[...t.matchAll(new RegExp(`\\b([A-Z][a-z]+),? (?:his|her|thy|the|my) ${relation}\\b`, 'g'))].map(m => m[1]),
    ];
  });
  return [...new Set(out.filter(n => !NO_PERSON.has(n)))];
}

/** The rows laid under one fact: those that name the person the fact names or tells by a relation, not the owner of the house nor the one of the topic. */
export function rowsForFact(topic: string, fact: string, rows: QuotedRow[]): QuotedRow[] {
  const subject = topicPersons(topic);
  const named = namesIn(fact).filter(n => !subject.includes(n));
  const persons = named.filter(n => !namesTheHouse(rows, n) && !(isOwner(fact, n) && named.some(o => !isOwner(fact, o))));
  const all = relationsIn(fact, true).flatMap(r => namedBy(rows, r)).filter(n => !subject.includes(n) && !namesTheHouse(rows, n));
  // A mother or a husband of the one of the topic, not those of other rows that side quoted: the name stands in one row with his.
  const near = all.filter(n => rows.some(r => holds(r, n) && subject.some(x => holds(r, x))));
  const told = near.length ? near : all;
  const names = [...new Set([...persons, ...told])];
  // Where a row tells the person together with the one of the topic, a step of a descent that does not name that one tells another man of the same name (Luke 3:30).
  const beside = (r: QuotedRow): boolean => subject.some(x => holds(r, x));
  const another = (r: QuotedRow, n: string): boolean => DESCENT.test(r.text) && !beside(r) && rows.some(o => o !== r && holds(o, n) && beside(o));
  return withDescent(rows.filter(r => names.some(n => holds(r, n) && !another(r, n))), rows);
}

const DESCENT = /\bbegat\b|\bthe son\]? of\b/i;
/** A descent told over several verses (Wall 21605, 4): from a row laid, the verse just before and just after it, while that side quoted it and it states a descent. Nothing is joined by a name. */
function withDescent(laid: QuotedRow[], rows: QuotedRow[]): QuotedRow[] {
  const at = new Map(rows.map(r => [r.ref, r]));
  const out = [...laid];
  for (const start of laid.filter(r => DESCENT.test(r.text))) {
    const m = /^(.+ \d+:)(\d+)$/.exec(start.ref);
    if (!m) continue;
    for (const step of [-1, 1]) {
      for (let v = Number(m[2]) + step; ; v += step) {
        const next = at.get(`${m[1]}${v}`);
        if (!next || !DESCENT.test(next.text)) break;
        if (!out.includes(next)) out.push(next);
      }
    }
  }
  return out;
}

/** The form that was put to the readers in the test of the words (Wall 21602, 21603). */
export const QUOTED_ROWS_LABEL = 'ROWS THAT SIDE QUOTED:';
export function layQuotedRows<F extends { side: BadTestimonySide; fact: string; rows_laid: string }>(topic: string, facts: F[], quoted: QuotedRows): F[] {
  return facts.map(f => {
    const more = twoPartFactOnFor(f.side) ? rowsForFact(topic, f.fact, quoted[f.side] || []) : [];
    return more.length ? { ...f, rows_laid: [f.rows_laid, `${QUOTED_ROWS_LABEL} ${more.map(r => `${r.ref} "${r.text}"`).join('; ')}`].filter(Boolean).join(' | ') } : f;
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// What the code takes of a split
// ---------------------------------------------------------------------------------------------------------------------
/** The person a reader gives, by name alone: "Mary, the mother of Jesus" is Mary. */
export const personOf = (item: Pick<Order7SortItem, 'person'> | null | undefined): string => {
  const names = namesIn(item?.person ?? '').map(n => (/^[A-Z]+$/.test(n) ? n[0] + n.slice(1).toLowerCase() : n));
  return names.find(n => !CHRIST.includes(n)) ?? names[0] ?? '';
};
export const samePerson = (a: Pick<Order7SortItem, 'person'>, b: Pick<Order7SortItem, 'person'>): boolean =>
  personOf(a) !== '' && personOf(a).toLowerCase() === personOf(b).toLowerCase();

/** Refusal reason when the check of the quotations (or King James text) was not available to lay quoted rows. */
export const QUOTED_ROWS_UNAVAILABLE_WHY = 'the rows that side quoted could not be laid';

/** Why a split is not taken, or null where it is. */
export function splitRefusal(topic: string, fact: { side: BadTestimonySide; fact: string }, person: string, quoted: QuotedRows): string | null {
  if (!twoPartFactOnFor(fact.side)) return 'the setting of this side is off';
  const rows = quoted[fact.side];
  if (!rows) return QUOTED_ROWS_UNAVAILABLE_WHY;
  if (!person) return 'no person is named';
  if (topicPersons(topic).some(n => n.toLowerCase() === person.toLowerCase())) return `${person} is the one the topic asks about`;
  const named = namesIn(fact.fact);
  if (named.includes(person)) {
    const owners = named.filter(n => n !== person && isOwner(fact.fact, n));
    if (carriesIn(fact.fact, person, owners.length > 0, owners.some(n => namesTheHouse(rows, n)) && !namesTheHouse(rows, person))) return null;
    return `${person} stands in the fact only as the one the house or line is named after, or as one it passes beside`;
  }
  const laid = relationsIn(fact.fact).length > 0 ? rowsForFact(topic, fact.fact, rows) : [];
  const told = laid.some(r => holds(r, person)) && !namesTheHouse(rows, person);
  return told ? null : `${person} is neither named in the fact nor told by a relation that a row laid gives this name`;
}

/** A split read as LINE that is not taken reads OTHER, as before, and is recorded. */
export function takeSplits(
  topic: string,
  items: Order7SortItem[],
  facts: Array<{ num: number; side: BadTestimonySide; fact: string }>,
  quoted: QuotedRows,
  reader: string,
  warnings: string[],
): Order7SortItem[] {
  if (!twoPartFactEnabled()) return items;
  return items.map(it => {
    const f = facts.find(x => x.num === it.num);
    if (!f || !it.split || it.sort !== 'LINE') return it;
    const why = splitRefusal(topic, f, personOf(it), quoted);
    if (!why) return it;
    warnings.push(`Order 7 SORT (${f.side}, fact ${f.num}, ${reader}): the split is not taken and reads OTHER: ${why}.`);
    return { ...it, sort: 'OTHER' as const, split_refused: { sort: it.sort, why } };
  });
}
