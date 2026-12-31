/** The one return on a grant that the statement of a keystone leaves without footing, and the joining of statements given in two replies. After that return the grade stands as cast. */
import { grantFootingOn, grantFootingWords, grantOfLine, lineTakesBack, notOnThePoint } from './grant_footing.ts';
import { keystoneLines, type KeystoneEntry } from './keystone_statement.ts';
import { pressesOnChallengerLinks } from './missed_press_challenger.ts';
import { pressesOnDefenderLinks } from './missed_press_defender.ts';
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import { extractAnswerBlocksForVerse, stripOtherSideQuotesForAnswerMatch, type CanonicalChecklist, type LedgerSide } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
const up = (s: unknown): string => String(s ?? '').trim().toUpperCase();
const flat = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** The presses on the keystone of a side. */
export const pressesOnKeystone = (checklist: CanonicalChecklist | null | undefined, side: LedgerSide, id: string) =>
  (side === 'DEFENDER' ? pressesOnDefenderLinks(checklist) : pressesOnChallengerLinks(checklist)).filter(p => p.link === up(id));

/** A heading, an ANSWER or a LINK opens a block, as the engine cuts the answers. */
const HEAD = /\n(?=\s*(?:#{1,6}\s+|[*_\-\u2022]*\s*ANSWER\s*:|[*_\-\u2022]*\s*LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:))/i;
interface Block { round: string; text: string }
const blocksOf = (rounds: Rounds, round: string): Block[] => String(rounds[round] ?? '').split(HEAD).map(text => ({ round, text: text.trim() })).filter(b => b.text);
const holding = (rounds: Rounds, round: string, words: string): Block | undefined => (flat(words) ? blocksOf(rounds, round).find(b => ` ${flat(b.text)} `.includes(` ${flat(words)} `)) : undefined);

/** The block of the grant, then each block of that side which it quotes by its round or names as LINK n of the same round. */
function blocksOfGrant(rounds: Rounds, side: LedgerSide, g: { round: string; sentence: string }): Block[] {
  const own = holding(rounds, g.round, g.sentence) ?? blocksOf(rounds, g.round).find(b => g.sentence.split(/["\u201C\u201D]/).some(p => flat(p).split(' ').length > 3 && flat(b.text).includes(flat(p))));
  if (!own) return [];
  const out = [own];
  const letter = side === 'DEFENDER' ? 'CR' : 'DR';
  for (const m of own.text.matchAll(new RegExp(`\\[(${letter}[1-4])\\][^"\\u201C\\n]{0,20}["\\u201C]([^"\\u201D\\n]+)["\\u201D]`, 'g'))) {
    const b = holding(rounds, m[1], m[2]);
    if (b) out.push(b);
  }
  for (const m of own.text.matchAll(/\b(?:under|at|in)\s+(LINK\s+\d+)\b/gi)) {
    const b = blocksOf(rounds, own.round).find(x => new RegExp(`^[\\s#*_]*${m[1].replace(/\s+/g, '\\s+')}\\b`, 'i').test(x.text));
    if (b) out.push(b);
  }
  return out;
}

const refsOf = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => `${r.book} ${r.chapter}:${r.verse}`);
/** A block answers a press where its first line, its row [L1] or a line that opens on the press names the verse; one that only lays the verse for another point does not. */
const answersAt = (text: string, verse: string): boolean => {
  const at = refsOf(verse);
  return text.split(/\r?\n/).some((line, i) => (i === 0 || /^[\s*_`\-\u2022>]*(?:\[L1\]|Pressed\b|MEANS\b)/i.test(line)) && refsOf(line.split(/["\u201C]/)[0]).some(r => at.includes(r)));
};

/** Words that the blocks above hold may be taken back elsewhere: those blocks of the side are printed with them (Wall 22020 C). */
const blocksThatTakeBack = (rounds: Rounds, side: LedgerSide): Block[] =>
  ['2', '3', '4'].flatMap(n => blocksOf(rounds, `${side === 'DEFENDER' ? 'CR' : 'DR'}${n}`)).filter(b => b.text.split(/\r?\n/).some(line => lineTakesBack(line, side)));

export interface GrantReturn { id: string; grant: string; reads: string; line: string; also: string[] }

/** Each printed grant whose entry reads NO FOOTING or NONE, on a keystone with a pressed verse. A block that several of them need is printed once. */
export function grantFootingReturns(
  links: ReadonlyArray<{ id: string; keystone_lines?: KeystoneEntry[] }> | null | undefined,
  checklist: CanonicalChecklist | null | undefined,
  rounds: Rounds,
): GrantReturn[] {
  if ((!grantFootingOn('DEFENDER') && !grantFootingOn('CHALLENGER')) || !checklist?.defender_links || !checklist.challenger_links) return [];
  return keystoneLines(rounds, checklist).flatMap(k => {
    if (!grantFootingOn(k.side)) return [];
    const presses = pressesOnKeystone(checklist, k.side, k.id);
    const given = links?.find(l => up(l.id) === up(k.id))?.keystone_lines || [];
    if (presses.length === 0) return [];
    const rounds2to4: Rounds = Object.fromEntries(['CR2', 'CR3', 'CR4', 'DR2', 'DR3', 'DR4'].map(r => [r, rounds[r]]));
    const answers = [...new Set(presses.map(p => p.verse))].flatMap(v =>
      ['2', '3', '4'].flatMap(n => {
        const round = `${k.side === 'DEFENDER' ? 'CR' : 'DR'}${n}`;
        return extractAnswerBlocksForVerse({ [round]: rounds2to4[round] }, k.side, v).filter(text => answersAt(text, v)).map(text => ({ round, text: text.trim() }));
      }),
    );
    const takenBack = blocksThatTakeBack(rounds, k.side);
    const printed: string[] = [];
    // An answer comes without the words of the other side that it quotes: the block itself is looked up and printed whole, as that side wrote it (Wall 22022, 1).
    const keyOfBlock = (b: Block): string => `${b.round}|${flat(stripOtherSideQuotesForAnswerMatch(b.text, k.side))}`;
    const print = (b: Block): string => {
      const key = keyOfBlock(b);
      if (printed.includes(key)) return '';
      printed.push(key);
      return `\n[${b.round}], block ${printed.length}:\n${blocksOf(rounds, b.round).find(x => keyOfBlock(x) === key)?.text ?? b.text}`;
    };
    const number = (b: Block): number => printed.indexOf(keyOfBlock(b)) + 1;
    return k.grants.flatMap(g => {
      const e = given.filter(x => grantOfLine(x.line) === g.id).at(-1);
      if (!e || notOnThePoint(e.words)) return [];
      const none = /^["'\s]*NONE\b/i.test(e.words);
      if (!none && e.footing) return [];
      const need = [...blocksOfGrant(rounds, k.side, g), ...answers, ...takenBack];
      const before = printed.length;
      const fresh = need.map(print).join('');
      const old = [...new Set(need.map(number))].filter(n => n <= before).sort((a, b) => a - b);
      const blocks = `${old.length > 0 ? `block ${old.join(', ')} above${fresh ? ', and' : ''}` : ''}${fresh ? `${fresh}\n[END]` : ''}`;
      const reads = none ? 'NONE' : 'NO FOOTING';
      return [{ id: up(k.id), grant: g.id, reads, line: grantFootingWords(k.side).line({ keystone: up(k.id), reads, id: g.id, round: `[${g.round}]`, blocks }), also: presses.map(p => p.id) }];
    });
  });
}

const keyOf = (e: KeystoneEntry): string => grantOfLine(e.line) || refsOf(e.line).join(';') || up(e.line);
/** A return asks for the entry of one grant: what the reply leaves out stands as it was given. */
export function joinKeystoneEntries(was: readonly KeystoneEntry[] | undefined, now: readonly KeystoneEntry[]): KeystoneEntry[] {
  const out = new Map((was || []).map(e => [keyOf(e), e]));
  for (const e of now) out.set(keyOf(e), e);
  return [...out.values()];
}

/** For the log after the one return: the grants that still stand without footing. Empty where there is none. */
export const grantFootingLeft = (defects: ReadonlyArray<{ item_id: string; code: string; reason: string }> | null | undefined): string => {
  const left = (defects || []).filter(d => d.code === 'GRANT_FOOTING_RETURN').map(d => `${d.item_id} ${/ on (G\d+)\./.exec(d.reason)?.[1] ?? ''}`.trim());
  return left.length > 0 ? `; a grant without footing on: ${left.join(', ')}` : '';
};
