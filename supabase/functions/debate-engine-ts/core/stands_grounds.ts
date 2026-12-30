/**
 * A link graded "STANDS" is tried on every ground of "UNFOOTED_L4", as a link that fails is (Walls 21738, 21756 C): the sentence of each seat on the
 * page of the grades, and one return where a ground is passed over. After that return the grade stands as cast. Nothing here changes a grade.
 */
import { decisionStatementsEnabled, statementOf } from './decision_statements.ts';
import { givenFactOnFor } from './given_fact.ts';
import { challengerStandsGroundsLine, challengerStandsGroundsOn, challengerStandsGroundsWords } from './stands_grounds_challenger.ts';
import { defenderStandsGroundsLine, defenderStandsGroundsOn, defenderStandsGroundsWords } from './stands_grounds_defender.ts';
import type { LedgerLinkEntry } from './verdict_ledger.ts';

/** The words speak of the statement of a link, so without that field there are none. */
const seatsOn = () => (!decisionStatementsEnabled() ? [] : [
  ...(defenderStandsGroundsOn() ? [{ side: 'DEFENDER', words: defenderStandsGroundsWords, line: defenderStandsGroundsLine }] : []),
  ...(challengerStandsGroundsOn() ? [{ side: 'CHALLENGER', words: challengerStandsGroundsWords, line: challengerStandsGroundsLine }] : []),
]);
/** After "... and its statement." in the rule on the links. */
export const standsGroundsWords = (): string => seatsOn().map(s => ` ${s.words(givenFactOnFor(s.side))}`).join('');

const ALL = /\(a\)\s*(?:-|\u2013|to|through)\s*\(c\)/i;
const named = (said: string, letter: string): boolean => ALL.test(said) || new RegExp(`(?:^|[^a-z0-9])${letter}\\)|\\bground\\s+${letter}\\b`, 'i').test(said);
/** What is said on (c), up to the next ground: "takes none", or words quoted. */
const shownOnC = (said: string): boolean =>
  said.split(/(?:\(|\bground\s+)c\b\)?/i).slice(1).some(part => {
    const own = part.split(/\([ab]\)/i)[0];
    return /\btak(?:es|ing)\s+(?:none|no\b)/i.test(own) || /["\u201c]\s*[^"\u201c\u201d]*\w\s+\w[^"\u201c\u201d]*["\u201d]|(?:^|[\s(:])['\u2018][^'\u2018]*\w\s+\w.*?['\u2019](?!\w)/.test(own);
  });
const list = (g: string[]): string => `${g.length > 1 ? 'grounds' : 'ground'} ${g.length > 1 ? `${g.slice(0, -1).join(', ')} and ${g.at(-1)}` : g[0]}`;

export const standsGroundsReturns = (links: readonly LedgerLinkEntry[] | null | undefined): Array<{ id: string; line: string }> => {
  const on = seatsOn();
  return (links || []).flatMap(l => {
    const seat = on.find(s => s.side === l?.side);
    if (!seat || l.status !== 'STANDS') return [];
    const said = `${statementOf(l) ?? ''}\n${l.reason ?? ''}`.replace(/[*_`]/g, '');
    const c = givenFactOnFor(l.side);
    const lacks = ['a', 'b', ...(c ? ['c'] : [])].filter(g => !named(said, g));
    if (lacks.length === 0 && (!c || shownOnC(said))) return [];
    if (lacks.length > 0 && c && !lacks.includes('c') && !shownOnC(said)) lacks.push('c');
    const id = l.id.trim().toUpperCase();
    return [{ id, line: seat.line(id, lacks.length > 0 ? list(lacks.map(g => `(${g})`)) : '') }];
  });
};

/** For the log after the one return: the links that "STANDS" and still pass over a ground. Empty where there is none. */
export const standsGroundsLeft = (defects: ReadonlyArray<{ item_id: string; code: string }> | null | undefined): string => {
  const ids = (defects || []).filter(d => d.code === 'STANDS_GROUNDS_RETURN').map(d => d.item_id);
  return ids.length > 0 ? `; a ground passed over on "STANDS": ${ids.join(', ')}` : '';
};
