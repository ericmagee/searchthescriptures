/**
 * The keystone readers on Rounds 2, 3 and the Close of one side, whole (W3, words_frozen_keystone_d7.md, 3b): does a
 * sentence of these rounds narrow the declared sentence of the keystone, change it or take a part of it back? Only
 * with KEYSTONE_FROZEN_ENABLED. What enters: a sentence of the side's own that both readers name in the same round,
 * each with its four layers. A sentence that one reader names is printed as disputed and concedes nothing.
 */
import {
  ORDER7_LINKS_RULE_LINE,
  ORDER7_V2_KEYSTONE_SYSTEM_PROMPT,
  hasValidOrder7Layers,
  normalizeOverlapText,
  parseOrder7LayersObj,
  quotesContainEachOther,
  quotesOtherSideWhole,
} from './bad_testimony_dashboard.ts';
import type {
  BadTestimonyRoundKey,
  BadTestimonySide,
  Order7DisputedLineRecord,
  Order7FourLayers,
  Order7NotEnteredNoLayersRecord,
  Order7OwnWordsLineRecord,
} from './bad_testimony_dashboard.ts';
import { declaredKeystone, keystoneHeadingRows, keystoneLinesOfTheOtherSide, keystoneWords, sameLine, withoutKeystoneHeading } from './frozen_keystone.ts';
import { FROZEN_BLOCK } from './frozen_keystone_words.ts';
import { noChangeWithStep } from './withdrawn_step.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';

export type LaterRounds = Record<string, string | null | undefined>;
export type KeystoneAct = 'NARROWS' | 'CHANGES' | 'TAKES BACK';

export interface KeystoneChange {
  num: number;
  round: BadTestimonyRoundKey;
  quote: string;
  act: KeystoneAct;
  layers: Order7FourLayers;
}

export const laterRoundsOf = (side: BadTestimonySide): BadTestimonyRoundKey[] =>
  side === 'DEFENDER' ? ['CR2', 'CR3', 'CR4'] : ['DR2', 'DR3', 'DR4'];

export const WHOLE_ROUNDS_SYSTEM = ORDER7_V2_KEYSTONE_SYSTEM_PROMPT.split('\n').slice(0, 2).join('\n');

export const WHOLE_ROUNDS_QUESTION =
  "Does a sentence of these rounds narrow the declared sentence, change it or take a part of it back? Quote each such sentence word for word with its round, or write NONE. Words quoted from the other side are not that side's own words.";

const replyForm = (side: BadTestimonySide): string =>
  `L4 field length MAX is 130 char. Return strict JSON and nothing else: {"changes":[{"num":1,"round":"<${laterRoundsOf(side).join('|')}>","quote":"<the later sentence, word for word>","act":"NARROWS|CHANGES|TAKES BACK","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<why the quoted sentence narrows, changes or takes back the declared keystone sentence>"}}]}; where there is none: {"changes":"NONE"}`;

/** The page of one side; '' where the side declared no keystone or wrote no later round. */
export function wholeRoundsPage(side: BadTestimonySide, rounds: LaterRounds): string {
  const declared = declaredKeystone(rounds[side === 'DEFENDER' ? 'CR1' : 'DR1'], side);
  const keys = laterRoundsOf(side).filter(k => String(rounds[k] || '').trim());
  if (!declared.claim || keys.length === 0) return '';
  const written = keys.flatMap(k => keystoneHeadingRows(declared.line, rounds[k], keystoneLinesOfTheOtherSide(rounds, k)).map(r => `[${k}] ${r.line}`));
  return [
    `DECLARED: ${declared.claim}`,
    ...(written.length > 0 ? ['THE LINES UNDER MY KEYSTONE, AS DECLARED:', ...written] : []),
    '',
    ...keys.flatMap(k => [`ROUND ${k[2]} OF ${side}, WHOLE: [${k}]`, String(rounds[k]).trim(), '']),
    noChangeWithStep(FROZEN_BLOCK),
    WHOLE_ROUNDS_QUESTION,
    `${ORDER7_LINKS_RULE_LINE} ${CHAPTER2_LAYER4_RULE_VERBATIM} ${replyForm(side)}`,
  ].join('\n');
}

const actOf = (raw: unknown): KeystoneAct => {
  const s = String(raw || '').toUpperCase();
  return s.startsWith('NARROW') ? 'NARROWS' : s.startsWith('TAKE') ? 'TAKES BACK' : 'CHANGES';
};

export function parseKeystoneChanges(obj: Record<string, unknown> | null | undefined): KeystoneChange[] {
  const list = Array.isArray(obj?.changes) ? (obj.changes as unknown[]) : [];
  return list
    .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
    .map((x, i) => ({
      num: i + 1,
      round: String(x.round || '').toUpperCase().match(/[CD]R[1-4]/)?.[0] as BadTestimonyRoundKey,
      quote: String(x.quote || '').trim(),
      act: actOf(x.act),
      layers: parseOrder7LayersObj(x.layers),
    }))
    .filter(x => normalizeOverlapText(x.quote) && !/^none$/i.test(x.quote));
}

/** Why a named sentence cannot enter; '' where it can. The layers are not looked at here. */
export function quoteFault(c: KeystoneChange, side: BadTestimonySide, rounds: LaterRounds): string {
  const words = normalizeOverlapText(c.quote);
  if (!laterRoundsOf(side).includes(c.round)) return 'NO LATER ROUND OF THAT SIDE';
  if (words.split(' ').length < 3 || !normalizeOverlapText(String(rounds[c.round] || '')).includes(words)) return 'NOT IN THAT ROUND';
  if (quotesOtherSideWhole(c.quote, c.round, side, rounds)) return "THE OTHER SIDE'S WORDS";
  if (standsOnlyInQuotationMarks(words, String(rounds[c.round] || '')) && otherSideWroteBefore(words, c.round, side, rounds)) return "THE OTHER SIDE'S WORDS";
  const declared = declaredKeystone(rounds[side === 'DEFENDER' ? 'CR1' : 'DR1'], side);
  return repeatsTheDeclaredSentence(c.quote, String(rounds[c.round] || ''), declared) ? 'THE DECLARED SENTENCE ITSELF' : '';
}

/** True where each place of the words in the round is inside quotation marks (They wrote: "...") or on a line quoted with ">". */
function standsOnlyInQuotationMarks(words: string, round: string): boolean {
  let quoted = false;
  const rest = round
    .split(/\r?\n/)
    .map(l => (/^\s*>/.test(l) && normalizeOverlapText(l).includes(words) ? `"${l.replace(/["\u201c\u201d]/g, '')}"` : l))
    .map(l => l.replace(/\u201c([^\u201c\u201d]*)\u201d|"([^"]*)"/g, (whole, a?: string, b?: string) => {
      if (!normalizeOverlapText(a ?? b ?? '').includes(words)) return whole;
      quoted = true;
      return ' | ';
    }))
    .join('\n');
  return quoted && !normalizeOverlapText(rest).includes(words);
}

function otherSideWroteBefore(words: string, round: BadTestimonyRoundKey, side: BadTestimonySide, rounds: LaterRounds): boolean {
  const order: BadTestimonyRoundKey[] = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'];
  return order.slice(0, order.indexOf(round)).some(k => k.startsWith(side === 'DEFENDER' ? 'DR' : 'CR') && normalizeOverlapText(String(rounds[k] || '')).includes(words));
}

/**
 * A quotation with the whole declared sentence in it repeats it only where nothing else is left (W4, Wall 20718 D 1).
 * A quotation of a part of it repeats it where the round has those words inside the whole sentence and nowhere else:
 * a side that wrote only half of its keystone in that round has changed it.
 */
function repeatsTheDeclaredSentence(quote: string, round: string, declared: { claim: string; line: string }): boolean {
  const pad = (x: string): string => ` ${keystoneWords(x)} `;
  const [bare, claim] = [withoutKeystoneHeading(quote), pad(declared.claim)];
  if (!claim.trim()) return false;
  if (pad(bare).includes(claim)) return sameLine(declared.line, bare);
  return claim.includes(pad(bare)) && !pad(round).split(claim).join(' | ').includes(pad(bare));
}

/** What goes back to a reader once: a quotation that is not in its round, or layers that are missing. */
export const changesToSendBack = (list: KeystoneChange[], side: BadTestimonySide, rounds: LaterRounds): KeystoneChange[] =>
  list.filter(c => /^NO/.test(quoteFault(c, side, rounds)) || !hasValidOrder7Layers(c.layers));

export const sendBackPage = (bad: KeystoneChange[], page: string): string =>
  [
    page,
    '',
    `The following numbered entries are missing required \`layers\` or \`links\`, or their \`quote\` does not stand in the round they name: ${bad.map(c => c.num).join(', ')}.`,
    ORDER7_LINKS_RULE_LINE,
    'For entries missing `layers` or `links`, return complete `layers` with `links` without changing your answer. For entries whose `quote` does not stand word for word in the round named, copy the exact words and round tag from the text above, or drop the entry if no such sentence stands there.',
    ...bad.map(c => `${c.num}. [${c.round || 'NO ROUND'}] "${c.quote}"`),
  ].join('\n');

/** The entries sent back in the place of the first ones. An entry not given again stands as it was: without its layers it enters nothing. */
export function withMendedChanges(list: KeystoneChange[], bad: KeystoneChange[], obj: Record<string, unknown> | null | undefined): KeystoneChange[] {
  const raw = (Array.isArray(obj?.changes) ? (obj.changes as unknown[]) : []).filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object');
  const byNumber = (x: Record<string, unknown>): KeystoneChange | undefined => bad.find(b => b.num === Number(x.num));
  // Without the numbers asked for, the place in the answer names the entry only where every entry was answered.
  // By place only where the reply has no number at all, or counts its own answers from 1 (W4, Wall 20749 C).
  const byPlace = raw.length === bad.length && !raw.every(byNumber) && (raw.every(x => x.num == null) || raw.every((x, i) => Number(x.num) === i + 1));
  const given = new Map<number, KeystoneChange>();
  raw.forEach((x, i) => {
    const asked = byPlace ? bad[i] : byNumber(x);
    if (!asked || given.has(asked.num)) return;
    // An answer that gives the layers alone keeps the round, the quotation and the act of its entry.
    const said = Object.fromEntries(['round', 'quote', 'act'].filter(k => String(x[k] ?? '').trim()).map(k => [k, x[k]]));
    const [c] = parseKeystoneChanges({ changes: [{ round: asked.round, quote: asked.quote, act: asked.act, layers: x.layers, ...said }] });
    if (c) given.set(asked.num, { ...c, num: asked.num });
  });
  return list.map(c => (bad.includes(c) ? (given.get(c.num) ?? c) : c));
}

export interface WholeRoundsJoin {
  entered: Order7OwnWordsLineRecord[];
  disputed: Order7DisputedLineRecord[];
  notEntered: Order7NotEnteredNoLayersRecord[];
  warnings: string[];
}

const NO_LAYERS: Order7FourLayers = { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NOT LAID' };

/** The two readers side by side. The numbers of the lines are given later (`numbered`). */
export function joinKeystoneChanges(
  side: BadTestimonySide,
  keystoneId: string,
  rounds: LaterRounds,
  first: KeystoneChange[],
  second: KeystoneChange[],
): WholeRoundsJoin {
  const out: WholeRoundsJoin = { entered: [], disputed: [], notEntered: [], warnings: [] };
  const sound = (list: KeystoneChange[], reader: string): KeystoneChange[] =>
    list.filter(c => {
      const fault = quoteFault(c, side, rounds);
      if (fault) out.warnings.push(`Frozen keystone (${side}, ${reader}, entry ${c.num}): not taken, ${fault}: "${c.quote.slice(0, 120)}"`);
      return !fault;
    });
  const [cs, ds] = [sound(first, 'terra-C'), sound(second, 'terra-D')];
  const used = new Set<KeystoneChange>();
  const base = (c: KeystoneChange, line = c.quote) => ({ side, keystone_id: keystoneId, line_num: 0, round: c.round, line });
  const known = (c: KeystoneChange): boolean =>
    [...out.entered, ...out.disputed, ...out.notEntered].some(l => l.round === c.round && quotesContainEachOther(l.line, c.quote));
  for (const c of cs) {
    const d = ds.find(x => !used.has(x) && x.round === c.round && quotesContainEachOther(x.quote, c.quote));
    if (!d) continue;
    used.add(c).add(d);
    if (known(c)) continue;
    // The longer quotation holds the shorter one: the line is printed as the side wrote it.
    const line = c.quote.length >= d.quote.length ? c.quote : d.quote;
    const [cOk, dOk] = [hasValidOrder7Layers(c.layers), hasValidOrder7Layers(d.layers)];
    if (cOk && dOk) out.entered.push({ ...base(c, line), terra_c_layers: c.layers, terra_d_layers: d.layers });
    else
      out.notEntered.push({
        ...base(c, line),
        readers: [...(cOk ? [] : (['First reading'] as const)), ...(dOk ? [] : (['Second reading'] as const))],
        reason: 'NOT ENTERED: NO LAYERS',
      });
  }
  for (const [list, isFirst] of [[cs, true], [ds, false]] as const) {
    for (const x of list) {
      if (used.has(x) || known(x)) continue;
      out.disputed.push({
        ...base(x),
        terra_c_joined: isFirst,
        terra_d_joined: !isFirst,
        terra_c_layers: isFirst ? x.layers : NO_LAYERS,
        terra_d_layers: isFirst ? NO_LAYERS : x.layers,
      });
    }
  }
  return out;
}

/**
 * Each line gets the number it has on the page where it stands there already, or the next free one.
 * `next` is the last number in use before, and the return value is the last one after.
 */
export function numberWholeRoundLines(
  join: WholeRoundsJoin,
  pageLines: Array<{ num: number; round: BadTestimonyRoundKey; quote: string }>,
  next: number,
): number {
  let last = next;
  for (const l of [...join.entered, ...join.disputed, ...join.notEntered]) {
    const there = pageLines.find(p => p.round === l.round && quotesContainEachOther(p.quote, l.line));
    l.line_num = there ? there.num : ++last;
  }
  return last;
}
