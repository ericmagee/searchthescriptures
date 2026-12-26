/**
 * The Reconsideration page with the whole answer beside each grade (Walls 19052, 19055 B, 19060 B 6 and B 7, 19062 C).
 * Code prints the MEANS line, the answers and the link under each item, and checks that the judge's quotes stand in them.
 * It sets no grade. A quote that is missing is asked for once; after that the first grade stands. One rule for both sides.
 */
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import { extractMeansHeaderQuote } from './panel_artifacts.ts';
import type { CanonicalChecklist, LedgerSide } from './verdict_ledger.ts';
import { TAKES_BACK_VERB } from './entry_reply.ts';
import { judgesNewSignedWordsEnabled } from './signed_words.ts';
import { belongsTo, isRuleLine, wordsWithdrawn } from './withdrawn_answer.ts';

type Rounds = Record<string, string | null | undefined>;

const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name] ?? '').trim());
export const reconShownEnabled = (): boolean => isOn('RECON_ANSWERS_SHOWN_ENABLED');
/** A judge lifts CONCEDED or UNFOOTED_L4 only with that side's own words (Wall 19150 A). It works on the page above. */
export const liftNeedsQuoteEnabled = (): boolean => isOn('LIFT_NEEDS_QUOTE_ENABLED');

/** Word for word from Walls 19052 and 19055 B 1. It stands in place of the page's line on HOLD. */
export const RECON_SHOWN_WORDS = `ACCEPT and HOLD are shown in the same way, from the words printed under the item.
MISSES: quote the MEANS line, name the part of it that is not met, and quote every sentence of the answer that takes that part up, with the words of the verse that rule against it. Where no sentence takes it up, write NO SENTENCE. A MISSES grade that rests on an excerpt of the answer is never valid.
MEETS: quote the MEANS line, and for each part of it the sentence of the answer that meets it.
UNFOOTED_L4: quote each lower layer shown in the block, and the link the side gives from it to the step. "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." Where two or more are shown, each with its link, ground (a) does not stand. On ground (b), CIRCULAR FOOTING, quote the circular step, set that side's own answer to the topic aside, and say whether the quoted rows still support the step. If they do, the link is not UNFOOTED_L4.
CONCEDED, or a change away from it: quote the side's own words, with the round, that give the link up, or that still hold it.
A broken link: quote the side's whole answer at the pressed verse, and for each step of it the words of the verse, with its meaning as shown in the rounds, that the step cannot agree with. A step left unmet makes the collision UNDERDETERMINED at most.
NEVER grade "MISSES" or a collision break by treating the opposing side's contested [L4] reading as bare [L1] text, and apply the identical scrutiny to Defender and Challenger alike.`;

/** Word for word from Wall 19150 A; the second sentence stands signed in Commitment 2. */
export const LIFT_WORDS =
  "To change CONCEDED or UNFOOTED_L4 to STANDS, quote that side's own words that carry the Round 1 sentence without the part it dropped, or that answer the fault you named. Without them your earlier grade stands. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.";

type Kind = 'link' | 'answer_check' | 'collision';
interface Asked {
  item_id: string;
  kind: Kind;
  judge_grade: string;
  enforcer_grade: string;
  /** The enforcer's own reason; the words it quotes for a circular step are printed with their block. */
  ref?: { reason?: string };
}
export interface ReconPrint extends Omit<Asked, 'ref'> {
  /** The side whose words the item is about; at a collision, each side whose answers are printed. */
  sides: LedgerSide[];
  means: Array<{ side: LedgerSide; verse: string; text: string }>;
  blocks: Array<{ side: LedgerSide; round: string; text: string }>;
  /** To STANDS from CONCEDED or UNFOOTED_L4: that side's own words are asked for. */
  lift: boolean;
}

const refsOf = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => r.key);
const plain = (s: string): string =>
  s.replace(/\[(?:[CD]R[1-4]|L[1-4])\]/gi, ' ').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
const prefix = (side: LedgerSide): string => (side === 'DEFENDER' ? 'CR' : 'DR');
const upper = (s: string): string => s.trim().toUpperCase();

const BLOCK_START = /\n(?=\s*(?:#{1,6}\s|[*_\-\u2022]*\s*ANSWER\s*:|[*_\-\u2022]*\s*LINK\s+\d+|[*_\-\u2022\s]*MEANS\b|[-*\s_]*\[L1\]))/i;
const HEAD_ONLY = /^\s*(?:#|\**ANSWER|\**LINK|[-*\s_]*MEANS)/i;
const ANSWER_HEAD = /^\s*#{1,6}\s|^\W*ANSWER\s*:|^\W*(?:\d+[.)]\s*)?Answers?\s+to\s/i;

/** The blocks of a round, each head kept with the body below it: every set of layers under the head of an answer stands in its block. */
function blocksOfRound(text: string): string[] {
  const out: string[] = [];
  let head = '';
  for (const piece of text.split(BLOCK_START).filter(x => !isRuleLine(x))) {
    if (!head && belongsTo(piece, out[out.length - 1])) {
      out[out.length - 1] += `\n${piece.trimEnd()}`;
      continue;
    }
    const headOnly = !/\[L1\]/i.test(piece) && HEAD_ONLY.test(piece) && piece.trim().split('\n').filter(x => x.trim()).length <= 1;
    if (headOnly) {
      head += `${head ? '\n' : ''}${piece}`;
      continue;
    }
    out.push((head ? `${head}\n${piece}` : piece).trim());
    head = '';
  }
  if (head) out.push(head.trim());
  return out;
}

/** Every block of Rounds 2 to 4 in which a side answers a verse: its head names it, its [L1] is it, or its MEANS quotes the press. */
export function answerBlocks(rounds: Rounds, side: LedgerSide, verse: string, means = ''): Array<{ side: LedgerSide; round: string; text: string }> {
  const target = refsOf(verse)[0];
  if (!target) return [];
  const press = plain(means);
  return [2, 3, 4].flatMap(n =>
    blocksOfRound(String(rounds[`${prefix(side)}${n}`] || '')).filter(text => {
      const lines = text.split('\n');
      const names = (keep: (l: string) => boolean): boolean => refsOf(lines.filter(keep).join('\n')).includes(target);
      if (names(l => ANSWER_HEAD.test(l))) return true;
      if (n === 2) return false;
      if (names(l => /^\W*\[L1\]/i.test(l))) return true;
      return lines.some(l => {
        const q = plain(extractMeansHeaderQuote(l.replace(/[*_`#]+/g, '').trim(), side) || '');
        return press.length > 0 && q.length >= 12 && (press.includes(q) || q.includes(press));
      });
    }).map(text => ({ side, round: `${prefix(side)}${n}`, text })),
  );
}

/** A link's block ends at the next head of its own rank or above, and at the list of the other side's premises. */
function ownPart(section: string): string {
  const lines = section.trim().split('\n');
  const rank = lines[0].match(/^#+/)?.[0].length ?? 2;
  const end = lines.findIndex((l, i) => i > 0 && ((l.match(/^#+(?=\s)/)?.[0].length ?? 9) <= rank || /^\W*(?:CHALLENGER|DEFENDER|OPPONENT)['\u2019]?S\s+UNSUPPORTED/i.test(l)));
  return (end < 0 ? lines : lines.slice(0, end)).join('\n').trim();
}

/** The block of Round 3 that states a link; for the Challenger's keystone its own line of Round 1. */
export function linkBlocks(rounds: Rounds, checklist: CanonicalChecklist, id: string): Array<{ side: LedgerSide; round: string; text: string }> {
  const side: LedgerSide = /^D/i.test(id) ? 'DEFENDER' : 'CHALLENGER';
  const p = prefix(side);
  const claim = [...checklist.defender_links, ...checklist.challenger_links].find(l => upper(l.id) === upper(id))?.claim || '';
  const found = upper(id) === 'CK' ? [] : String(rounds[`${p}3`] || '').split(/\n(?=\s*(?:#{1,6}\s*)?\**LINK\s+\d+)/).filter(s => {
    const m = s.trim().match(/^(?:#{1,6}\s*)?\**LINK\s+(\d+)([^\n]*)/i);
    if (!m) return false;
    const premise = side === 'CHALLENGER' ? m[2].match(/premise\s+(\d+)/i) : null;
    return (premise ? premise[1] : m[1]) === id.trim().slice(1);
  });
  if (found.length > 0) return found.map(s => ({ side, round: `${p}3`, text: ownPart(s) }));
  return claim ? [{ side, round: `${p}1`, text: claim }] : [];
}

const roundsOf = (side: LedgerSide, rounds: Rounds): Array<{ round: string; text: string }> =>
  [1, 2, 3, 4].map(n => ({ round: `${prefix(side)}${n}`, text: String(rounds[`${prefix(side)}${n}`] || '') }));

const OWN_WORDS_BACK = `withdr[ae]w(?:n|s|al)?|I\\s+(?:(?:also|now|therefore)\\s+)?${TAKES_BACK_VERB}`;
const WITHDRAWS = new RegExp(`\\b(?:${OWN_WORDS_BACK})\\b`, 'i');
const TAKES_BACK = new RegExp(`\\b(?:${OWN_WORDS_BACK}|no\\s+longer|g[ai]ve(?:n|s)?\\s+up)\\b`, 'i');
const unquoted = (s: string): string => s.replace(/["\u201C][^"\u201C\u201D]*["\u201D]/g, ' ');
/**
 * The words of a round that lay something: its paragraphs, each read with its head and the lead of its list, that speak of
 * no withdrawal, and of the others the lines of a set of layers that say none themselves (Wall 19448 B 1).
 */
function withoutWithdrawals(paragraphs: string[]): string {
  let head = '';
  let lead = '';
  return paragraphs.flatMap(x => {
    if (/^\s*#{1,6}\s/.test(x)) head = x.trim().split('\n')[0];
    const above = TAKES_BACK.test(unquoted(`${head}\n${lead}`));
    // A row of [L1] to [L3] whose verse ends in a colon opens no list (Wall 19462, LOW 2).
    const row = /^[-*\u2022\s_>]*\[L[1-3]\]/i.test(x.trim().split('\n').pop()!);
    if (!/^\s*(?:[-*\u2022]\s|\d+[.)]\s)/.test(x)) lead = (!row && /:\W*$/.test(x)) || /^\W*[A-Z][A-Z\s]+\W*$/.test(x) ? x : '';
    if (above || TAKES_BACK.test(unquoted(lead))) return [];
    if (!TAKES_BACK.test(unquoted(x))) return [x];
    return x.split('\n').filter(l => /^[-*\u2022\s]*\[L[1-4]\]/i.test(l) && !WITHDRAWS.test(unquoted(l)));
  }).join('\n\n');
}

/** The round in which that side took back quoted words that it had laid in an earlier round (Wall 19387 D 1). */
function takenBackIn(quote: string, side: LedgerSide, rounds: Rounds): string | null {
  const inner = [...quote.matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)].map(m => m[1]);
  const parts = (inner.length > 0 ? inner : [quote]).flatMap(q => q.split(/\[?\.\.\.\]?|\u2026/)).map(plain).filter(Boolean);
  const all = roundsOf(side, rounds);
  const laid = all.findIndex(r => stands(quote, [r.text]));
  if (laid < 0) return null;
  const long = (s: string): boolean => s.split(' ').length >= 4;
  let back: string | null = null;
  // The last word of that side decides: words laid again later stand; a withdrawal said again lays nothing (Wall 19443 A 3).
  for (const r of all.slice(laid + 1)) {
    const paragraphs = r.text.split(/\n\s*\n/);
    const gone = paragraphs.flatMap((x, i) => wordsWithdrawn(x, paragraphs[i + 1]).map(plain));
    const hit = (q: string): boolean => gone.some(w => ` ${w} `.includes(` ${q} `) || (long(w) && ` ${q} `.includes(` ${w} `)));
    if (parts.every(hit) || parts.some(q => long(q) && hit(q))) back = r.round;
    else if (back && stands(quote, [withoutWithdrawals(paragraphs)])) back = null;
  }
  return back;
}

/** The blocks of that side's rounds that hold words an enforcer quotes for a circular step, where no printed block holds them. */
function quotedBlocks(rounds: Rounds, side: LedgerSide, reason: string, printed: ReconPrint['blocks']): ReconPrint['blocks'] {
  if (!/\bCIRCULAR\b/i.test(reason)) return [];
  const out: ReconPrint['blocks'] = [];
  for (const m of reason.matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)) {
    if (plain(m[1]).split(' ').length < 4 || stands(m[1], [...printed, ...out].map(b => b.text)) || takenBackIn(m[1], side, rounds)) continue;
    for (const r of roundsOf(side, rounds)) {
      const text = blocksOfRound(r.text).find(t => stands(m[1], [t]));
      if (!text) continue;
      out.push({ side, round: r.round, text });
      break;
    }
  }
  return out;
}

/** What stands under each item of the page. */
export function reconPrints(rounds: Rounds, checklist: CanonicalChecklist | null | undefined, asked: Asked[], noGround: string[] = []): ReconPrint[] {
  if (!reconShownEnabled() || !checklist) return [];
  return asked.map(({ item_id, kind, judge_grade, enforcer_grade, ref }) => {
    const item = { item_id, kind, judge_grade, enforcer_grade };
    if (kind === 'link') {
      // A strike without its ground (NO GROUND QUOTED) binds no grade, so nothing has to answer it.
      const lift = liftNeedsQuoteEnabled() && /^(?:CONCEDED|UNFOOTED_L4)$/.test(upper(judge_grade)) && upper(enforcer_grade) === 'STANDS' && !noGround.some(id => upper(id) === upper(item_id));
      const side = /^D/i.test(item_id) ? 'DEFENDER' as const : 'CHALLENGER' as const;
      const own = linkBlocks(rounds, checklist, item_id);
      const quoted = upper(enforcer_grade) === 'UNFOOTED_L4' ? quotedBlocks(rounds, side, ref?.reason || '', own) : [];
      return { ...item, lift, sides: [side], means: [], blocks: [...own, ...quoted] };
    }
    let sides: LedgerSide[] = [];
    let verses: string[] = [];
    if (kind === 'answer_check') {
      const press = checklist.pressed_verses.find(p => upper(p.id) === upper(item_id));
      if (press) {
        sides = [press.side];
        verses = refsOf(press.verse).slice(0, 1);
      }
    } else {
      const c = checklist.collisions.find(x => upper(x.id) === upper(item_id));
      if (c) {
        const broken = (s: LedgerSide): boolean => [judge_grade, enforcer_grade].some(g => upper(g) === `${s}_LINK_BROKEN`);
        sides = (['DEFENDER', 'CHALLENGER'] as const).filter(s => c.target_side === s || broken(s));
        verses = [...new Set((c.verses?.length ? c.verses : [c.verse || '']).flatMap(refsOf))];
      }
    }
    const means: ReconPrint['means'] = [];
    const blocks: ReconPrint['blocks'] = [];
    for (const side of sides) {
      for (const verse of verses) {
        const presses = checklist.pressed_verses.filter(p => p.side === side && refsOf(p.verse)[0] === verse);
        for (const p of presses) if (p.means) means.push({ side, verse: p.verse, text: p.means });
        const name = verse.replace(/\b[a-z]/g, m => m.toUpperCase());
        for (const b of presses.length > 0 ? presses.flatMap(p => answerBlocks(rounds, side, p.verse, p.means)) : answerBlocks(rounds, side, name)) {
          if (!blocks.some(x => x.round === b.round && x.text === b.text)) blocks.push(b);
        }
      }
    }
    return { ...item, lift: false, sides, means, blocks };
  });
}

/** The lines under each item; a block that already stands on the page is named and not printed again. */
export function formatReconPrints(prints: ReconPrint[]): Map<string, string> {
  const printed: Array<{ name: string; round: string; text: string }> = [];
  return new Map(prints.map(p => {
    const what = p.kind === 'link' ? 'LINK' : 'ANSWER';
    const lines = p.means.map(m => `MEANS (${m.verse}, pressed on the ${m.side}): ${m.text}`);
    for (const b of p.blocks) {
      const before = printed.find(x => x.round === b.round && x.text.includes(b.text));
      if (before) {
        const line = `${what} (${b.side}), [${b.round}]: printed above in BLOCK ${before.name}`;
        if (!lines.includes(line)) lines.push(line);
        continue;
      }
      const name = String(printed.length + 1);
      printed.push({ name, round: b.round, text: b.text });
      lines.push(`BLOCK ${name}, ${what} (${b.side}), [${b.round}]:\n${b.text}`);
    }
    if (p.blocks.length === 0) lines.push(`${what}: (none found)`);
    return [upper(p.item_id), lines.join('\n')];
  }));
}

const FORMS: Record<Kind, string> = {
  answer_check: 'for an answer check: "shown":[{"means":"<the MEANS line>","part":"<the part of it>","words":"[ROUND] \\"...\\"|NO SENTENCE","verse":"Book Ch:V \\"...\\""}]',
  link: 'for a link: "shown":[{"layer":"[L1]|[L2]|[L3]|CIRCULAR STEP|OWN WORDS","words":"[ROUND] \\"...\\"","link":"\\"...\\"|NO LINK"}]',
  collision: 'for a broken link: "shown":[{"step":"[ROUND] \\"...\\"","verse":"Book Ch:V \\"...\\""}]',
};
/** Under the new signed words a verse that a ruled meaning takes away has its own entry (Wall 19728 C, P2-2). */
const TAKEN_AWAY_FORM = ', and one entry more for each verse taken away under Commitment 7: {"layer":"TAKEN AWAY","words":"[ROUND] \\"...\\"","verse":"Book Ch:V, [L1]|[L3]"}';
const asksFooting = (p: ReconPrint): boolean => p.kind === 'link' && [p.judge_grade, p.enforcer_grade].map(upper).includes('UNFOOTED_L4');
export function reconShownForms(prints: ReconPrint[]): string {
  const takenAway = judgesNewSignedWordsEnabled() && prints.some(asksFooting) ? TAKEN_AWAY_FORM : '';
  const kinds = (['answer_check', 'link', 'collision'] as const).filter(k => prints.some(p => p.kind === k));
  return `In each reply, before \`layers\`, ${kinds.map(k => FORMS[k] + (k === 'link' ? takenAway : '')).join('; ')}.`;
}

export type ReconShown = Record<string, string>;
export function parseReconShown(raw: unknown): ReconShown[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(x => x && typeof x === 'object').map(x =>
    Object.fromEntries(Object.entries(x as Record<string, unknown>).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v.trim()]] : []))));
}

const NO_SENTENCE = /^["'\s]*NO SENTENCE\b/i;
const NO_LINK = /^["'\s]*NO LINK\b/i;
/** A quote stands in a text when every piece of it does; an ellipsis parts it. */
function stands(quote: string, texts: string[]): boolean {
  const all = texts.map(t => ` ${plain(t)} `);
  const holds = (parts: string[]): boolean => {
    const words = parts.flatMap(q => q.split(/\[?\.\.\.\]?|\u2026/)).map(plain).filter(Boolean);
    return words.length > 0 && words.every(w => all.some(t => t.includes(` ${w} `)));
  };
  return holds([quote]) || holds([...quote.matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)].map(m => m[1]));
}

/**
 * What still stands of a block once verses are taken away (W4, Wall 19752 B; AG, Wall 19754 B). A block can hold several sets of layers: a set
 * opens at an [L1] line that does not follow another one, and it falls only when every [L1] verse in it is taken away. In a set that is left, the
 * words of a verse taken away do not stand either, also where they are quoted without its name.
 */
function stillStanding(block: string, goneL1: string[], gone: string[]): string[] {
  const sets: Array<{ l1: string[]; lines: string[] }> = [{ l1: [], lines: [] }];
  let afterL1 = false;
  for (const line of block.split('\n').filter(l => l.trim())) {
    const isL1 = /^[\s>*_\-\u2022]*\[L1\]/i.test(line);
    if (isL1 && !afterL1) sets.push({ l1: [], lines: [] });
    const set = sets[sets.length - 1];
    if (isL1) set.l1.push(...refsOf(line.split(/\[L[2-4]\]/i)[0]));
    set.lines.push(line);
    afterL1 = isL1;
  }
  return sets.filter(s => s.l1.length === 0 || !s.l1.every(v => goneL1.includes(v))).flatMap(s => {
    const texts = [''];
    for (const line of s.lines) {
      const parts = /^[\s>*_\-\u2022]*\[L[13]\]/i.test(line) ? line.split(/["\u201C\u201D]/) : [line];
      const nameFirst = refsOf(parts[0]).length > 0;
      parts.forEach((part, i) => {
        const itsVerse = i % 2 === 1 ? refsOf((nameFirst ? parts[i - 1] : parts[i + 1]) || '') : [];
        if (itsVerse.some(v => gone.includes(v))) texts.push('');
        else texts[texts.length - 1] += `${i % 2 === 1 ? '"' : ' '}${part}${i % 2 === 1 ? '"' : ''}`;
      });
      texts[texts.length - 1] += '\n';
    }
    return texts;
  });
}

/** What the judge has not shown for the grade it ends on. */
export function reconShownFaults(p: ReconPrint, finalGrade: string, shown: ReconShown[], rounds: Rounds): string[] {
  const grade = upper(finalGrade);
  const own = p.blocks.map(b => b.text);
  const faults = new Set<string>();
  if (p.kind === 'answer_check') {
    if (grade !== 'MEETS' && grade !== 'MISSES') return [];
    const means = p.means.map(m => m.text);
    if (shown.length === 0) faults.add('`shown` is not given');
    for (const s of shown) {
      if (means.length > 0 && !stands(s.means || '', means)) faults.add('the MEANS line is not quoted');
      if (means.length > 0 && !stands(s.part || '', means)) faults.add('no part of the MEANS line is named');
      if (NO_SENTENCE.test(s.words || '')) {
        if (grade === 'MEETS') faults.add('MEETS is given, and no sentence of the answer is quoted');
        continue;
      }
      if (!stands(s.words || '', own)) faults.add(`the quoted words do not stand in the answer: "${(s.words || '').slice(0, 80)}"`);
      if (grade === 'MISSES' && !refsOf(s.verse || '')[0]) faults.add('the words of the verse that rule against the sentence are not quoted');
    }
  } else if (p.kind === 'link') {
    const grades = [p.judge_grade, p.enforcer_grade].map(upper);
    const at = (re: RegExp) => shown.filter(s => re.test(s.layer || ''));
    if (grades.includes('UNFOOTED_L4')) {
      const circular = at(/CIRCULAR/i);
      const said = roundsOf(p.sides[0], rounds).map(r => r.text);
      // The ground may stand in another round of that side than the block printed (Wall 19377 C 1).
      for (const s of circular) {
        const back = takenBackIn(s.words || '', p.sides[0], rounds);
        if (!stands(s.words || '', said)) faults.add('the circular step is not quoted from the rounds of that side');
        else if (back) faults.add(`that side withdrew the quoted step in [${back}]`);
      }
      for (const layer of circular.length > 0 ? [] : ['L1', 'L2', 'L3'].filter(l => own.some(t => t.includes(`[${l}]`)))) {
        const given = at(new RegExp(`\\b${layer}\\b`, 'i'));
        if (!given.some(s => stands(s.words || '', own))) faults.add(`the [${layer}] of the block is not quoted`);
        else if (!given.some(s => NO_LINK.test(s.link || '') || stands(s.link || '', own))) faults.add(`the link from [${layer}] to the step is not quoted, and NO LINK is not written`);
      }
      const gone = judgesNewSignedWordsEnabled() ? at(/TAKEN\s*AWAY/i) : [];
      const everyRound = [...roundsOf('DEFENDER', rounds), ...roundsOf('CHALLENGER', rounds)].map(r => r.text);
      for (const s of gone) {
        if (!stands(s.words || '', everyRound)) faults.add('the words that take the verse away are not quoted from the rounds');
        if (!refsOf(s.verse || '')[0] || !/\bL[13]\b/i.test(s.verse || '')) faults.add('the verse taken away and its layer are not named');
      }
      const goneVerses = gone.flatMap(s => refsOf(s.verse || ''));
      const goneL1 = gone.filter(s => /\bL1\b/i.test(s.verse || '')).flatMap(s => refsOf(s.verse || ''));
      const left = gone.length > 0 ? own.flatMap(t => stillStanding(t, goneL1, goneVerses)) : own;
      const counts = (s: ReconShown): boolean => !gone.includes(s) && !refsOf(s.words || '').some(v => goneVerses.includes(v)) && stands(s.words || '', left);
      // Ground (a) falls only where two or more are shown, each with its link (Wall 19167 C).
      if (p.lift && grade === 'STANDS' && upper(p.judge_grade) === 'UNFOOTED_L4' && circular.length === 0) {
        const linked = ['L1', 'L2', 'L3'].filter(l =>
          at(new RegExp(`\\b${l}\\b`, 'i')).some(s => counts(s) && !NO_LINK.test(s.link || '') && stands(s.link || '', own)));
        if (linked.length < 2) faults.add('STANDS is given, and fewer than two of the lower layers are quoted, each with its link to the step');
      }
    }
    if (grades.includes('CONCEDED') || (p.lift && grade === 'STANDS')) {
      const said = roundsOf(p.sides[0], rounds).map(r => r.text);
      if (!at(/OWN/i).some(s => stands(s.words || '', said))) faults.add("the side's own words are not quoted");
    }
  } else if (/_LINK_BROKEN$/.test(grade)) {
    const side = grade.replace('_LINK_BROKEN', '');
    const answer = p.blocks.filter(b => b.side === side).map(b => b.text);
    if (shown.length === 0) faults.add('`shown` is not given');
    for (const s of shown) {
      if (answer.length > 0 && !stands(s.step || '', answer)) faults.add(`the step does not stand in the answer: "${(s.step || '').slice(0, 80)}"`);
      if (!refsOf(s.verse || '')[0]) faults.add('the words of the verse that the step cannot agree with are not quoted');
    }
  }
  return [...faults];
}

/** For the review: each NO SENTENCE with the MEANS line and the answer beside it. */
export function noSentenceNote(p: ReconPrint, shown: ReconShown[]): string {
  if (!shown.some(s => NO_SENTENCE.test(s.words || ''))) return '';
  const parts = shown.filter(s => NO_SENTENCE.test(s.words || '')).map(s => s.part || '').join(' ; ');
  return `NO SENTENCE, on the part: ${parts} | ${p.means.map(m => `MEANS: ${m.text}`).join(' | ')} | ${p.blocks.map(b => `ANSWER [${b.round}]: ${b.text}`).join(' | ')}`;
}
