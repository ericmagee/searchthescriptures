/**
 * Data integrity of the layers (operator, 19:15 CST 12-24: "It's not real until you have those 2 supporting layers").
 * Words: W1, `fairjudge/w1/integrity/integrity_words_w1_d4.md`, git a47ee1092, parts C, D, G and H, copied by script.
 * Second version: it works only together with `FOUR_LAYERS_REQUIRED_ENABLED`, and on the operator's own yes.
 */
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';
import { LAYERS_STRUCTURE_RULE, namesOriginalWord, numbersNamed } from './original_words.ts';
import { normalizeForVerbatimMatch } from './factual_appeal.ts';
import { fourLayersRequired, isSubstantiveLinkValue } from './readers_layers_rule.ts';
import { buildPressedWitnessLedger, extractNormalizedVerseRefs } from './panel_artifacts.ts';
import { ownLinkNum } from './verdict_ledger.ts';
import type { CanonicalChecklist, CanonicalLink, LedgerDefect, LedgerLinkEntry, LedgerSide } from './verdict_ledger.ts';

export function dataIntegrityEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return fourLayersRequired(e) && /^(?:1|true|yes|on)$/i.test(String(e.LAYERS_DATA_INTEGRITY_ENABLED ?? '').trim());
}

/** Wall 18497 A 3, 18500 item 4: the record holds no original word for the Apocrypha. */
export const NO_L2_FOR_APOCRYPHA =
  'Where the [L1] is an Apocrypha verse, no [L2] is asked for, since the record holds no original word there.';

/** C 1: ground (a) for UNFOOTED_L4, both sides alike. */
export const INTEGRITY_GROUND_A =
  "(a) the [L4] fails one of two tests. STRUCTURE: [L1], [L2] and [L3] are all given for it, in the block that states it, in another block of the same side for that link (its section, or an ANSWER that names the link), or in the block its PROVEN IN names. " +
  NO_L2_FOR_APOCRYPHA +
  " INTEGRITY: at least two of them support it. A layer supports the [L4] when its quoted words, by the link that side shows from them, lead to it. A layer whose words do not bear on the [L4] is not counted: quote those words in `reason` and say what they do support. An [L4] that two layers support stands, though no row states it. The book's rule: \"Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference.\"; or";
/** C 2: the field `rests_on`. */
export const RESTS_ON_SPEC =
  "`rests_on`: two or more lower layers of THAT SIDE for this link. For each: `tag` (L1, L2 or L3), `words` (copied letter for letter from a block of that side for that link, or from the block its PROVEN IN names) and `leads_to` (one sentence: how those words lead to the [L4]). A link for which you cannot name two is graded UNFOOTED_L4; on CK, write NOT SHOWN in `rests_on` and keep the grade the CK rules give. A link that is CONCEDED or dropped has no `rests_on`.";

/** Wall 18518 d: what "given" and "support" mean, for the judges' first request, which does not hold ground (a). */
export const GIVEN_AND_SUPPORT =
  'A lower layer is given for an [L4] when it stands in the block that states it, in another block of the same side for that link (its section, or an ANSWER that names the link), or in the block its PROVEN IN names. A layer supports the [L4] when its quoted words, by the link that side shows from them, lead to it. ' +
  NO_L2_FOR_APOCRYPHA;

/** Its place in the reply form, before the grade. */
export const RESTS_ON_FORM = '"rests_on":[{"tag":"L1","words":"...","leads_to":"..."},{"tag":"L3","words":"...","leads_to":"..."}]';

/** The two live forms of ground (a). */
const GROUND_A_NOW: ReadonlyArray<string> = [
  '(a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it; or',
  `(a) the [L4] fails this rule: "${CHAPTER2_LAYER4_RULE_VERBATIM}"; or`,
];

/** D: the debaters' page, the same for both sides, save each side's own lines. H: the open entries. */
const DEBATERS_WORDS: ReadonlyArray<readonly [string, string]> = [
  // 1 the floor, both sides (REV50 burdens)
  [
    "An [L4] counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse, or [L3] supporting scripture(s). It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). Not all three registers are required; which two the claim leans on is the claim's own, but two is the floor. An [L4] that exhibits fewer than two prior layers floats free:",
    "An [L4] counts as evidence only if it passes two tests. STRUCTURE: an [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse and [L3] supporting scripture(s) are all given for it, in its block, in another block of yours for the same link, or in the block it names by PROVEN IN. No layer is skipped. " + NO_L2_FOR_APOCRYPHA + " INTEGRITY: at least two of the three support it: the chain is shown from the quoted words of each to the inference (precept upon precept, line upon line). Which two it is argued from is the claim's own. An [L4] that fails either test floats free:",
  ],
  // 2 a judge's own inference
  [
    "it counts only when the judge exhibits two lower layers ([L1]-[L3]) for it, as submitted evidence must",
    "it counts only when the judge gives all three lower layers ([L1]-[L3]) for it and at least two of them support it, as submitted evidence must",
  ],
  // 3 declared links, Challenger
  [
    "it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference, showing the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free.",
    "it counts as evidence only if it passes two tests. STRUCTURE: an [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse and [L3] supporting scripture(s) are all given for it, in its block, in another block of yours for the same link, or in the block it names by PROVEN IN. No layer is skipped. " + NO_L2_FOR_APOCRYPHA + " INTEGRITY: at least two of the three support it: the chain is shown from the quoted words of each to the inference (precept upon precept, line upon line). A link that fails either test floats free.",
  ],
  // 4 declared links, Defender
  [
    "it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference. It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free,",
    "it counts as evidence only if it passes two tests. STRUCTURE: an [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse and [L3] supporting scripture(s) are all given for it, in its block, in another block of yours for the same link, or in the block it names by PROVEN IN. No layer is skipped. " + NO_L2_FOR_APOCRYPHA + " INTEGRITY: at least two of the three support it: the chain is shown from the quoted words of each to the inference (precept upon precept, line upon line). A link that fails either test floats free,",
  ],
  // 5 a pressed verse
  [
    "give at least one more layer kind in place ([L2] or [L3]), or write PROVEN IN",
    "give its [L2] and its [L3] in place, or write PROVEN IN",
  ],
  // 6 a pressed verse, proof by reference
  [
    "in a block carrying two layer kinds;",
    "in a block carrying all three lower layers;",
  ],
  // 5b a press without them
  [
    "A press without its MEANS sentence and a second layer is UNPROVEN",
    "A press without its MEANS sentence, or with neither its own [L2] and [L3] nor PROVEN IN, is UNPROVEN",
  ],
  // 5c the press form itself
  [
    "-- [L2] <Hebrew or Greek word> (<its meaning>) | [L3] <another reference> \"<its KJV quote>\" | PROVEN IN [<round>].",
    "-- [L2] <Hebrew or Greek word of that verse> (<its meaning>) -- [L3] <another reference> \"<its KJV quote>\"; or, in place of those two, -- PROVEN IN [<round>].",
  ],
  // 30 the Defender's own links
  [
    "on its own quoted prior-layer rows ([L1], [L2], or [L3])",
    "on its own quoted prior-layer rows ([L1], [L2] and [L3])",
  ],
  // 7b what floats free
  [
    "(rests on no exhibited prior-layer footing)",
    "(a lower layer is not given for it, or fewer than two support it)",
  ],
  // 7 LINK n: SUPPORTED
  [
    "exhibit its layer footing: at least two of: the [L1] verse, the [L2] lexical ground, the [L3] cross-reference the inference rests on, and the chain from that footing to the premise",
    "exhibit its layer footing: the [L1] verse, the [L2] lexical ground and the [L3] cross-reference, all three, and the chain from at least two of them to the premise",
  ],
  // 8 the floor in the link rounds
  [
    "Two exhibited prior layers is the floor.",
    "All three are given, and at least two support the premise: that is the floor.",
  ],
  // 9 LAYER RULES
  [
    "[L4]=inference (footed on at least two lower layers)",
    "[L4]=inference (all three lower layers given, at least two of them supporting it)",
  ],
  // 10 PROVEN STRUCTURE
  [
    "[L4] is an inference: it stands only on two lower layer kinds and the chain from them.",
    "[L4] is an inference: all three lower layers are given for it, and it stands only when at least two of them support it, with the chain from them.",
  ],
  // 11 the Oracle's form
  [
    "[L4] the inference, which stands only on two lower layer kinds and the chain from them.",
    "[L4] the inference, for which all three lower layers are given, and which stands only when at least two of them support it, with the chain from them.",
  ],
  // 12 the Oracle tests the opponent
  [
    "its [L4], whether the inference rests on two of those layers.",
    "its [L4], whether all three of those layers are given and at least two of them support the inference.",
  ],
  // 13 inline footing
  [
    "must exhibit rows from at least two lower layer kinds ([L1], [L2], or [L3]) inline in that same answer and trace the link from them. Never label a claim an inference without exhibiting rows of those two kinds right there.",
    "must exhibit its [L1], [L2] and [L3] inline in that same answer, or write PROVEN IN [<round>], and trace the link from at least two of them. Never label a claim an inference without doing so right there.",
  ],
  // 14 PROVE YOUR POSITIONS
  [
    "and at least one more layer, either a Hebrew or Greek word from that [L1] verse with its meaning [L2] or supporting scripture(s) quoted with reference [L3].",
    "a Hebrew or Greek word from that [L1] verse with its meaning [L2], and supporting scripture(s) quoted with reference [L3].",
  ],
  // 15 the same, on a link's [L4]
  [
    "its [L4], footed on two lower layers, and need not",
    "its [L4], with all three lower layers given and at least two of them supporting it, and need not",
  ],
  // 16 when a defender link is broken
  [
    "or when its [L4] does not exhibit two lower layers and the chain from them.",
    "or when its [L4] fails STRUCTURE (a lower layer is not given for it) or INTEGRITY (fewer than two of them support it, by the chain shown).",
  ],
  // 17 an earlier verse
  [
    "as [L4] with two lower layers shown.",
    "as [L4] with its three lower layers shown and at least two of them supporting it.",
  ],
  // 18 a premise with no footing
  [
    "or an [L4] that shows the two lower layers it stands on.",
    "or an [L4] that shows its three lower layers and the two or more that support it.",
  ],
  // 22 the students' report
  [
    "[L4] inference explicitly named and footed on at least two prior layers.",
    "[L4] inference explicitly named, with all three lower layers given and at least two of them supporting it.",
  ],
  // 23 the promised-son answer
  [
    "footed on those two lower layers ([L1] + [L3])",
    "which shows those three lower layers and is argued from two of them ([L1] + [L3])",
  ],
  // 24 the Oracle's chain
  [
    "Foot every link on at least two exhibited layers (a quoted stating verse and a lexical or cross-reference ground)",
    "Give every link its three lower layers and argue it from at least two of them, shown,",
  ],
  // 25 every link of your own
  [
    "Keep every link of your own footed on two exhibited layers:",
    "Give every link of your own its three lower layers, with at least two of them supporting it:",
  ],
  // 26 when a link may be conceded
  [
    "when that specific link lacks two exhibited lower layers",
    "when a lower layer of that specific link, or a second layer that supports it, cannot be supplied from the record or the rows served to you",
  ],
  // 27 scored conceded
  [
    "fewer than two exhibited layers is scored CONCEDED.",
    "a link that fails STRUCTURE or INTEGRITY is scored CONCEDED.",
  ],
  // H1
  [
    "If the line already stood on two lower layers (for a circular line, layers that carry it with your own answer to the topic set aside), quote them from your round:",
    "If all three lower layers were already given for the line and at least two of them support it (for a circular line, with your own answer to the topic set aside), quote them from your round:",
  ],
  // H2
  [
    "Where a line you hold stood on two lower layers, quote them,",
    "Where a line you hold had its three lower layers, with at least two of them supporting it, quote them,",
  ],
  // H3
  [
    "The two lower layers are [L1], [L2] or [L3] of the record, quoted whole,",
    "Give its [L1], [L2] and [L3] of the record, quoted whole, and argue it from at least two of them,",
  ],
  // Wall 18459 item 4, W4 YES at 18460: three places of the debaters' page
  [
    "L4 must have two supporting layers.",
    "No layer can be skipped or omitted, and L4 must have two supporting layers.",
  ],
];

/** G 2: form (ii) of the circular step. G 3: Final Oversight, in the words that stand beside the newer ground (a). */
const JUDGES_WORDS: ReadonlyArray<readonly [string, string]> = [
  [
    "A link that rests on another link with that link's own two lower layers shown is not circular",
    "A link that rests on another link with that link's own three lower layers given, at least two of them supporting it, is not circular",
  ],
  [
    'when grounded in fewer than two prior layers ([L1]-[L3]) or circular footing under (b)',
    'when the [L4] fails the rule quoted in (a) or has circular footing under (b)',
  ],
  [
    'when the block exhibits >=2 prior layers ([L1]-[L3]) and no circular step under (b) is quoted',
    'when the [L4] meets the rule quoted in (a) and no circular step under (b) is quoted',
  ],
  // The students' report (Wall 18497 B 3 c)
  [
    'with no layer footing or fewer than two lower layers exhibited',
    'with a lower layer not given or fewer than two that support it',
  ],
  // The Central Enforcer's test of a debater's link, left as it was until the debaters' page asks for the same.
  ['`[L2]` Hebrew/Greek when at issue', '`[L2]` Hebrew/Greek'],
  [
    '`[L2]` the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID',
    '`[L2]` the Hebrew or Greek of that verse, as laid in the record or on the served sheet',
  ],
  // The statement, the answer to a CHARGE and the check of the signed points (Wall 18517 item 2 a, b, c, e)
  [
    'UNFOOTED, it shows fewer than two lower layers;',
    'UNFOOTED, a lower layer is not given for its [L4], or fewer than two of them support it;',
  ],
  [
    "OWN WORDS, that side's own words grant, withdraw or speak against it; or NONE.",
    `OWN WORDS, that side's own words grant, withdraw or speak against it; or NONE. ${NO_L2_FOR_APOCRYPHA}`,
  ],
  [
    'names that step as inference and names the two lower layers it stands on; where it shows fewer than two, `l4` reads UNFOOTED',
    'names that step as inference, names the lower layers given for it and says which two or more support it; where a lower layer is not given for it, or fewer than two support it, `l4` reads UNFOOTED',
  ],
  [
    'and the link that holds the step, other than CK, is graded UNFOOTED_L4.',
    `and the link that holds the step, other than CK, is graded UNFOOTED_L4. ${NO_L2_FOR_APOCRYPHA}`,
  ],
  [
    'does its [L4] describe a circular step, fewer than two lower layers, a changed step',
    'does its [L4] describe a circular step, a lower layer not given, fewer than two that support it, a changed step',
  ],
  [
    "or that side's own words against the link, while `fault` reads NONE or another fault?",
    `or that side's own words against the link, while \`fault\` reads NONE or another fault? ${NO_L2_FOR_APOCRYPHA}`,
  ],
];
export const INTEGRITY_ROWS = [...DEBATERS_WORDS, ...JUDGES_WORDS];
const ACKNOWLEDGMENT_START = 'THE ACKNOWLEDGMENT (`dashboard_acknowledgment`), written before the statement and before any grade.';

/** The words of a request while data integrity is asked for. G 1: the book's sentence on the steps before its rule. */
export function integrityWords(text: string): string {
  let out = String(text ?? '');
  for (const a of GROUND_A_NOW) out = out.split(a).join(INTEGRITY_GROUND_A);
  for (const [from, to] of INTEGRITY_ROWS) {
    // Where the new words hold the old ones, what is already changed stays as it is.
    if (out.includes(from)) out = out.split(to).map(p => p.split(from).join(to)).join(to);
  }
  if (!out.includes(INTEGRITY_GROUND_A) && !out.includes(GIVEN_AND_SUPPORT)) {
    out = out.replace(ACKNOWLEDGMENT_START, () => `${GIVEN_AND_SUPPORT} ${ACKNOWLEDGMENT_START}`);
  }
  const both = `${LAYERS_STRUCTURE_RULE} ${CHAPTER2_LAYER4_RULE_VERBATIM}`;
  return out.split(both).join(CHAPTER2_LAYER4_RULE_VERBATIM).split(CHAPTER2_LAYER4_RULE_VERBATIM).join(both);
}

/** The books of the Apocrypha: the record holds no original word there, so no [L2] can be asked for (Wall 18497 A 3). */
const APOCRYPHA =
  /^(?:[12] (?:esd|macc)|baruch|bar |bel and the dragon|judith|jdt|letter of jeremiah|prayer of (?:azariah|manass)|rest of esther|sirach|susanna|tob|wisdom)/;

/** Whether every verse that a text names is of the Apocrypha. */
export function isApocryphaVerse(text: string): boolean {
  const refs = extractNormalizedVerseRefs(text);
  return refs.length > 0 && refs.every(r => APOCRYPHA.test(r.keys[0]));
}

/** The lower layers asked for where the verses of the [L1] are these. */
const layersAsked = (l1: string): string[] => (isApocryphaVerse(l1) ? ['L1', 'L3'] : ['L1', 'L2', 'L3']);

/** Whether some block of a round holds the verse with all its lower layers, for a press PROVEN IN that round. */
export function blockHoldsThreeLayers(roundText: string, ref: string, citesVerse: (block: string) => boolean): boolean {
  return roundText
    .split(/\n(?=\s*(?:#{1,6}\s|[*_]*(?:[-\u2022]\s*)?ANSWER\s*:|\d+\.\s))/)
    .some(b => layersAsked(ref).every(t => filledLayer([{ round: '', text: b }], t)) && citesVerse(b));
}

/** The layers that a pressed verse still needs on its own line. */
export const pressLacks = (line: string, ref: string): string[] =>
  layersAsked(ref).filter(t => t !== 'L1' && !filledLayer([{ round: '', text: line }], t));

export interface RestsOnEntry {
  tag: string;
  words: string;
  leads_to: string;
}

export function parseRestsOn(raw: unknown): RestsOnEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  const out = raw
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map(x => ({ tag: text(x.tag).toUpperCase().replace(/[^L1-3]/g, ''), words: text(x.words), leads_to: text(x.leads_to) }))
    .filter(e => e.tag || e.words || e.leads_to);
  return out.length > 0 ? out : undefined;
}

export const restsOnText = (entries: RestsOnEntry[] | undefined): string =>
  (entries || []).map(e => `[${e.tag || '?'}] ${e.words}${e.leads_to ? ` (${e.leads_to})` : ''}`).join(' ; ');

type Rounds = Record<string, string | null | undefined>;
type Block = { round: string; links: Set<string>; verses: Set<string>; text: string };

const roundsOf = (side: LedgerSide): string[] => ['1', '2', '3', '4'].map(n => `${side === 'DEFENDER' ? 'CR' : 'DR'}${n}`);
const plainLine = (l: string): string => l.replace(/[*_`]+/g, '').trim();
const versesOf = (t: string): Set<string> => new Set(extractNormalizedVerseRefs(t).flatMap(r => r.keys).filter(k => /\d:\d+$/.test(k)));
/** Lists in which a side sets out the other side's words. */
const OPPONENTS_WORDS = /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+(?:GRANTS|CONTRADICTIONS)|(?:DEFENDER|CHALLENGER)\b.*\b(?:GRANTS|AUDIT)\b)/i;

/**
 * The links of its own that a line names. A Challenger's links are numbered in his first two rounds by his own
 * chain and after that by the premise of the link round, so his names count from the third round on.
 */
function ownLinksNamed(line: string, side: LedgerSide, round: string, isHeading = false): string[] {
  const p = side === 'DEFENDER' ? 'D' : 'C';
  const linkRound = Number(round[2]) >= 3;
  if (side === 'CHALLENGER' && !linkRound) return [];
  const out = [...line.matchAll(new RegExp(`\\b${p}(\\d{1,2}|K)\\b`, 'g'))].map(m => `${p}${m[1]}`);
  const range = line.match(new RegExp(`\\b${p}(\\d{1,2})\\s*(?:to|through|-|\\u2013)\\s*${p}(\\d{1,2})\\b`));
  if (range) for (let k = Number(range[1]); k <= Math.min(Number(range[2]), 12); k++) out.push(`${p}${k}`);
  if (linkRound || isHeading) {
    for (const m of line.matchAll(/\bLINK\s+(\d{1,2})((?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))*)/gi)) {
      const n = ownLinkNum(side, Number(m[1]), m[2]);
      if (n) out.push(`${p}${n}`);
    }
  }
  return out;
}

/** The blocks of a side: a heading or an ANSWER line opens one, and a paragraph that names a link belongs to it too. */
function blocksOfSide(rounds: Rounds, side: LedgerSide): Block[] {
  const out: Block[] = [];
  for (const round of roundsOf(side)) {
    const open: Array<{ level: number; links: string[]; skip: boolean }> = [];
    let block: Block = { round, links: new Set(), verses: new Set(), text: '' };
    const close = (links: string[]) => {
      if (block.text.trim()) out.push(block);
      block = { round, links: new Set(links), verses: new Set(), text: '' };
    };
    for (const raw of String(rounds[round] || '').split(/\r?\n/)) {
      const line = plainLine(raw);
      const h = raw.match(/^\s*(#{1,6})\s+/);
      if (h || OPPONENTS_WORDS.test(line)) {
        const level = h ? h[1].length : 6;
        while (open.length > 0 && open[open.length - 1].level >= level) open.pop();
        const head = line.replace(/^#+\s*/, '');
        const above = open[open.length - 1];
        const named = ownLinksNamed(head, side, round, true);
        open.push({ level, links: named.length > 0 ? named : above?.links || [], skip: OPPONENTS_WORDS.test(head) || !!above?.skip });
        close(open[open.length - 1].links);
      } else if (/^(?:[-\u2022]\s*)?ANSWER\s*:/i.test(line)) {
        const named = ownLinksNamed(line, side, round);
        close(named.length > 0 ? named : open[open.length - 1]?.links || []);
      } else if (!line && block.links.size === 0 && (!/\[L[1-3]\]/.test(block.text) || /\[L4\]/.test(block.text))) {
        // The layers of one claim may stand in paragraphs of their own: they stay together until its [L4].
        close([]);
        continue;
      } else if (block.links.size === 0) {
        const named = ownLinksNamed(line, side, round);
        if (named.length > 0) for (const id of named) block.links.add(id);
      }
      if (!open[open.length - 1]?.skip) block.text += `${raw}\n`;
    }
    close([]);
  }
  for (const b of out) b.verses = versesOf(plainLine(b.text));
  return out;
}

/**
 * The blocks of a side for one of its links: those that name it; in the first two rounds, where a link seldom has a
 * heading, also the blocks at a verse that the declared link or a block of its own names; and the round that its
 * PROVEN IN names, at the verse beside it.
 */
export function blocksOfLink(rounds: Rounds, link: CanonicalLink): Block[] {
  const all = blocksOfSide(rounds, link.side);
  const id = link.id.trim().toUpperCase();
  if (id === 'CK') return all;
  const own = all.filter(b => b.links.has(id));
  const verses = versesOf(link.claim);
  for (const b of own) for (const v of b.verses) verses.add(v);
  const proven = new Set<string>();
  for (const b of own) {
    for (const m of b.text.matchAll(/PROVEN\s+IN\s*\[?\s*((?:CR|DR)[1-4])/gi)) proven.add(m[1].toUpperCase());
  }
  const near = (b: Block) => (Number(b.round[2]) <= 2 || proven.has(b.round)) && [...b.verses].some(v => verses.has(v));
  return [{ round: 'DECLARED', links: new Set([id]), verses, text: link.claim }, ...all.filter(b => b.links.has(id) || near(b))];
}

const loose = (t: string): string =>
  ` ${normalizeForVerbatimMatch(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** The pieces of a quotation: what stands in quotation marks, or the whole without its tag and reference. */
function quotedPieces(words: string): string[] {
  const t = normalizeForVerbatimMatch(words);
  const quoted = [...t.matchAll(/"([^"]{3,})"/g)].map(m => m[1]);
  const whole = t.replace(/^\s*\[?L[123]\]?\s*:?\s*/i, '').replace(/^(?:[1-4]\s+)?[A-Z][A-Za-z ]+\d+:\d+(?:[-,\u2013]\d+)*\s*[:,]?\s*/, '');
  return (quoted.length > 0 ? quoted : [whole])
    .flatMap(p => p.split(/\.{3,}|\u2026|\[[^\]]*\]/))
    .map(loose)
    .filter(p => p.trim().length > 1);
}

/** What stands under each [L..] tag of a text, up to the next tag or heading, with the words before the tag on its line. */
function underTags(text: string): Array<{ tag: string; before: string; content: string }> {
  const plainText = text.split('\n').map(plainLine).join('\n');
  const tags = [...plainText.matchAll(/\[(L[1-4])\]/g)];
  return tags.map((m, i) => ({
    tag: m[1],
    before: plainText.slice(plainText.lastIndexOf('\n', m.index) + 1, m.index),
    content: plainText.slice(m.index! + 4, tags[i + 1]?.index).split(/\n(?=#{1,6}\s)/)[0].replace(/^[\s:.,;|-]+|[\s;|]+$/g, ''),
  }));
}
const layerText = (blocks: Array<Pick<Block, 'text'>>, tag: string): string =>
  blocks.flatMap(b => underTags(b.text)).filter(x => x.tag === tag).map(x => x.content).join('\n');

const wordCount = (t: string): number => t.trim().split(/\s+/).filter(Boolean).length;

/** Whether words stand in a text, a quotation by at least three words running. */
function quotationStandsIn(words: string, text: string): boolean {
  const pieces = quotedPieces(words);
  const hay = loose(text);
  return pieces.some(p => wordCount(p) >= 3) && pieces.every(p => hay.includes(p));
}

const quotationsOf = (t: string): string[] => [...normalizeForVerbatimMatch(t).matchAll(/"([^"]{3,})"/g)].map(m => m[1]);

/** What a link concludes: its declared claim, the last sentence of each of its [L4] texts, and one that opens with "So" or "Therefore". */
const conclusionsOf = (blocks: Block[]): string[] =>
  blocks.flatMap(b =>
    b.round === 'DECLARED'
      ? [loose(b.text)]
      : underTags(b.text)
          .filter(x => x.tag === 'L4')
          .flatMap(x => {
            const sentences = x.content.split(/\n\s*\n/)[0].split(/(?<=[.?!]["\u201d]?)\s+(?=["\u201c]?\p{Lu})/u);
            return sentences.filter((t, i) => i === sentences.length - 1 || /^(?:so|therefore|thus|hence|wherefore)\b/i.test(t));
          })
          .map(loose),
  );

/** An [L2] word is known by its number, or by its spelling without accents. */
export function wordStandsIn(words: string, text: string): boolean {
  const numbers = numbersNamed(words);
  if (numbers.length > 0) return numbers.some(n => numbersNamed(text).includes(n));
  if (namesOriginalWord(words, [...versesOf(text)]) === false) return false;
  const word = loose(words.replace(/^\s*\[?L2\]?\s*:?\s*/i, '')).trim().split(' ')[0];
  return word.length >= 2 && loose(text).includes(` ${word} `);
}

/**
 * Whether the words of a layer stand under that same tag in the blocks. Where the tag gives the verse and the verse is
 * quoted elsewhere in the blocks, the words may stand there, but never in an [L4] alone.
 */
export function standsUnder(tag: string, words: string, blocks: Array<Pick<Block, 'text'>>): boolean {
  const layer = layerText(blocks, tag);
  if (tag === 'L2') return wordStandsIn(words, `${layer}`);
  if (quotationStandsIn(words, layer)) return true;
  const named = versesOf(words);
  const given = versesOf(layer);
  return named.size > 0 && [...named].every(v => given.has(v)) && quotationStandsIn(words, ['L1', 'L3'].map(t => layerText(blocks, t)).join('\n'));
}

/**
 * The first line of the blocks on which a layer is filled in. The text under the tag names a verse for [L1] and [L3], and
 * a Hebrew or Greek word for [L2]; an [L1] may quote the verse that its own line names before the tag.
 */
function filledLayer(blocks: Array<Pick<Block, 'round' | 'text'>>, tag: string): { round: string; line: string } | null {
  for (const b of blocks) {
    const keys = tag === 'L2' ? [...versesOf(plainLine(b.text))] : [];
    for (const x of underTags(b.text)) {
      if (x.tag !== tag) continue;
      const parts = x.content.split(/\n\s*\n/);
      const content = /:\s*$/.test(parts[0]) ? parts.slice(0, 2).join('\n') : parts[0];
      if (content.length < 2 || /^(?:NOT\s+LAID|NONE|NO\s+VERSE|N\/A)\b/i.test(content)) continue;
      const filled =
        tag === 'L2'
          ? (namesOriginalWord(content, keys) ?? !SAYS_NO_WORD.test(content))
          : versesOf(content).size > 0 || (tag === 'L1' && versesOf(x.before).size > 0 && /"[^"]*"/.test(normalizeForVerbatimMatch(content)));
      if (filled) return { round: b.round, line: `[${tag}] ${content.split('\n')[0]}`.slice(0, 300) };
    }
  }
  return null;
}

/** The lower layers for which none of the blocks gives anything; no [L2] where every [L1] is of the Apocrypha. */
const layersMissing = (blocks: Array<Pick<Block, 'round' | 'text'>>, l1Of = blocks): string[] =>
  layersAsked(layerText(l1Of, 'L1')).filter(t => !filledLayer(blocks, t));

/** An [L2] in plain English that gives no word, read only where the words of the verse could not be fetched. */
const SAYS_NO_WORD = /^(?:\W*)(?:not|no|none|nothing|see|same|as)\b/i;

const NOT_GIVEN = /\b(?:no|not|never|none|without|missing|lacks?|lacking|absent|omits?|omitted|blank|empty)\b/i;

/** C 3: what a judge's grade of one link leaves unshown. The grade itself is never changed by code. */
export function integrityLacks(entry: LedgerLinkEntry, rounds: Rounds, link: CanonicalLink): Array<Pick<LedgerDefect, 'code' | 'reason'>> {
  if (entry.status !== 'STANDS' && entry.status !== 'NARROWED_SPARED' && entry.status !== 'UNFOOTED_L4') return [];
  const id = entry.id;
  const blocks = blocksOfLink(rounds, link);
  const text = blocks.map(b => b.text).join('\n');

  if (entry.status !== 'UNFOOTED_L4') {
    const rests = entry.rests_on || [];
    const lack = (reason: string) => ({ code: 'RESTS_ON_NOT_SHOWN' as const, reason: `${id}: ${reason}` });
    if (new Set(rests.map(e => e.tag).filter(t => /^L[123]$/.test(t))).size < 2) {
      return [lack(`\`rests_on\` must name two or more different lower layers of the ${entry.side} for this link; it names ${rests.length === 0 ? 'none' : rests.map(e => `[${e.tag || '?'}]`).join(', ')}`)];
    }
    const other = blocksOfSide(rounds, entry.side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');
    const out: Array<ReturnType<typeof lack>> = [];
    const missing = layersMissing(blocks);
    if (missing.length > 0) {
      out.push(lack(`no block of the ${entry.side} for this link gives ${missing.map(t => `[${t}]`).join(' or ')}: there is no Layer 4 without all three`));
    }
    const words = rests.map(e => loose(e.words)).filter(w => w.trim());
    if (words.length > 1 && new Set(words).size === 1) out.push(lack('`rests_on` gives the same words for every layer it names'));
    for (const e of rests) {
      if (!e.words) out.push(lack(`\`rests_on\` [${e.tag}] has no \`words\``));
      else if (/^L[123]$/.test(e.tag) && !standsUnder(e.tag, e.words, blocks)) {
        const elsewhere = ['L1', 'L2', 'L3', 'L4'].find(t => t !== e.tag && quotationStandsIn(e.words, layerText(blocks, t)));
        const where = elsewhere ? `; they stand there under [${elsewhere}]` : ['L1', 'L2', 'L3', 'L4'].some(t => standsUnder(t, e.words, other)) ? '; they stand in a block of the other side' : '';
        out.push(lack(`the \`words\` given for [${e.tag}], "${e.words.replace(/"/g, "'").slice(0, 160)}", stand under no [${e.tag}] of the ${entry.side} for this link${where}`));
      }
      if (!isSubstantiveLinkValue(e.leads_to)) out.push(lack(`\`rests_on\` [${e.tag}] has no \`leads_to\``));
    }
    return out;
  }

  const reason = entry.reason || '';
  const lack = (r: string) => ({ code: 'UNFOOTED_REASON_NOT_SHOWN' as const, reason: `${id}: ${r}` });
  // The two tests are named in capitals; "the structure of the step is circular" names neither.
  const structure = /\bSTRUCTURE\b/.test(reason);
  const integrity = /\bINTEGRITY\b/.test(reason);
  const quotes = (part: string): boolean =>
    quotationsOf(part).some(q => quotationStandsIn(q, text) || (wordCount(q) < 3 && wordStandsIn(q, layerText(blocks, 'L2')))) ||
    numbersNamed(part).some(n => numbersNamed(text).includes(n));
  if (!structure && !integrity) {
    if (/\bcircular/i.test(reason)) {
      if (!quotes(reason)) return [lack(`the \`reason\` says that a step is circular and quotes no words of a block of the ${entry.side} for this link`)];
      const conclusions = conclusionsOf(blocks);
      return quotationsOf(reason).every(q => quotedPieces(q).every(p => conclusions.some(c => c.includes(p))))
        ? [lack(`the \`reason\` says that a step is circular and quotes only the conclusion of the link, not the ground that takes the matter in dispute as given`)]
        : [];
    }
    return [lack('the `reason` for UNFOOTED_L4 names neither STRUCTURE, nor INTEGRITY, nor a circular step')];
  }
  const out: Array<ReturnType<typeof lack>> = [];
  if (structure) {
    const part = reason.slice(reason.search(/\bSTRUCTURE\b/)).split(/\bINTEGRITY\b/)[0];
    const tagsIn = (t: string): string[] => [...new Set([...t.matchAll(/\[?\bL(?:ayer\s*)?([123])\b\]?/gi)].map(m => `L${m[1]}`))];
    const missing = [...new Set(part.split(/[.;,]/).filter(c => NOT_GIVEN.test(c)).flatMap(tagsIn))];
    const tags = missing.length > 0 ? missing : tagsIn(part);
    const own = blocks.filter(b => b.links.has(id.trim().toUpperCase()));
    const asked = layersAsked(layerText(own, 'L1') || layerText(blocks, 'L1'));
    if (tags.length === 0) out.push(lack('the `reason` says that STRUCTURE fails and names no layer that is missing'));
    for (const t of tags) {
      const found = filledLayer(own, t);
      if (!asked.includes(t)) out.push(lack(`the \`reason\` says that [${t}] is not given. ${NO_L2_FOR_APOCRYPHA}`));
      else if (found) out.push(lack(`the \`reason\` says that [${t}] is not given, and a block of the ${entry.side} for this link holds it (${found.round}): ${found.line}`));
    }
  }
  if (integrity) {
    if (!quotes(reason.slice(reason.search(/\bINTEGRITY\b/)))) {
      out.push(lack(`the \`reason\` says that INTEGRITY fails and quotes no words of a layer of the ${entry.side} for this link`));
    }
  }
  return out;
}

export function validateDataIntegrity(
  links: LedgerLinkEntry[],
  rounds: Rounds,
  checklist: CanonicalChecklist | null | undefined,
): LedgerDefect[] {
  const known = new Map([...(checklist?.defender_links || []), ...(checklist?.challenger_links || [])].map(l => [l.id.trim().toUpperCase(), l]));
  return links.flatMap(entry => {
    const link = known.get(entry.id.trim().toUpperCase());
    return link ? integrityLacks(entry, rounds, link).map(d => ({ ...d, item_id: entry.id })) : [];
  });
}

/** A claim or a press of a round that stands without a layer it needs. `where` is the side's own line. */
export interface ShortClaim {
  kind: 'CLAIM' | 'PRESS';
  where: string;
  missing: string[];
}

const CLAIM_LINE = /^(?:[-\u2022>|]\s*)?(?:\d+[.)]\s*)?(?:\[L[1-3]\].*)?\[L4\]/;

/** The rounds of the side that wrote this one. */
export const ownRounds = (rounds: Rounds, round: string): string[] =>
  roundsOf(round.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER').map(k => String(rounds[k] || ''));

/** The text of a round in the pieces that a claim is laid out in: a heading opens one, and so does an [L1] after an [L4]. */
function layoutsOf(text: string): string[] {
  const out: string[] = [];
  let lines: string[] = [];
  let claimed = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = plainLine(raw);
    if (/^\s*(?:#{1,6}\s|-{3,}\s*$)/.test(raw) || /^LINK\s+\d/i.test(line) || (claimed && /^(?:[-\u2022>|]\s*)?\[L1\]/.test(line))) {
      out.push(lines.join('\n'));
      lines = [];
      claimed = false;
    }
    if (CLAIM_LINE.test(line)) claimed = true;
    lines.push(raw);
  }
  return [...out, lines.join('\n')].filter(t => t.trim());
}

/**
 * The [L4] lines of one round for which a lower layer is not filled in: not where the claim is laid out, not in another
 * block of the same side for a link that it names, and not in a block at the same verse of a round that it names. And
 * the presses of that round that are UNPROVEN. Code reads what is missing, not whether a layer that is there is true.
 */
export function claimsLeftShort(rounds: Rounds, round: string): ShortClaim[] {
  const side: LedgerSide = round.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER';
  const own = blocksOfSide(rounds, side).filter(b => Number(b.round[2]) <= Number(round[2]));
  const out: ShortClaim[] = [];
  let heading: string[] = [];
  for (const text of layoutsOf(String(rounds[round] || ''))) {
    const lines = text.split('\n').map(plainLine).filter(Boolean);
    if (/^\s*#{1,6}\s/.test(text) || /^LINK\s+\d/i.test(lines[0])) heading = ownLinksNamed(lines[0].replace(/^#+\s*/, ''), side, round, true);
    if (OPPONENTS_WORDS.test(lines[0].replace(/^#+\s*/, ''))) continue;
    const claims = lines.filter(l => CLAIM_LINE.test(l) && l.slice(l.indexOf('[L4]') + 4).replace(/^[\s:.-]+/, '').length >= 3);
    const here = [{ round, text }];
    if (claims.length === 0) continue;
    const links = new Set([...heading, ...claims.flatMap(l => ownLinksNamed(l, side, round, true))]);
    const named = new Set([...text.matchAll(/\[((?:CR|DR)[1-4])\]/g)].map(m => m[1]));
    const verses = versesOf(plainLine(text));
    const more = own.filter(b => [...b.links].some(id => links.has(id)) || (named.has(b.round) && [...b.verses].some(v => verses.has(v))));
    const missing = layersMissing([...here, ...more], underTags(text).some(x => x.tag === 'L1') ? here : more);
    if (missing.length > 0) for (const l of claims) out.push({ kind: 'CLAIM', where: l.slice(l.indexOf('[L4]')), missing });
  }
  const pressed: LedgerSide | null = round === 'DR2' ? 'DEFENDER' : round === 'CR3' ? 'CHALLENGER' : null;
  if (pressed) {
    for (const e of buildPressedWitnessLedger(rounds, {}).entries) {
      if (e.side !== pressed || e.status !== 'UNPROVEN') continue;
      const line = plainLine(e.line);
      out.push({ kind: 'PRESS', where: line, missing: pressLacks(line, e.ref) });
    }
  }
  return out;
}

/** What goes back once to the side that wrote the round, the same words for both sides. */
export function claimsSendBackNote(short: ShortClaim[]): string {
  const list = (kind: ShortClaim['kind']): string =>
    short
      .filter(x => x.kind === kind)
      .map(x => `- missing ${x.missing.map(t => `[${t}]`).join(' and ')}: ${x.where.slice(0, 160)}`)
      .join('\n');
  const claims = list('CLAIM');
  const presses = list('PRESS');
  return [
    'LAYERS CHECK -- computed by the system from your draft, not by a model. No layer can be skipped or omitted, and L4 must have two supporting layers.',
    claims &&
      `For each [L4] below give the missing layer in its block, in another block of yours for the same link, or in the block it names by PROVEN IN:\n${claims}`,
    short.some(x => x.kind === 'PRESS' && isApocryphaVerse(x.where)) && NO_L2_FOR_APOCRYPHA,
    presses && `For each pressed verse below give its [L2] and its [L3] in place, or write PROVEN IN and a round that holds it in a block carrying all three lower layers:\n${presses}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** For the judges: the claims that still lack a layer after the one send-back, side by side. A press says it by its own mark. */
export function claimsLeftShortBlock(records: Array<{ round_key: string; side: string; claims_short?: ShortClaim[] }>): string {
  const of = (side: string): string[] =>
    records
      .filter(r => r.side === side)
      .flatMap(r =>
        (r.claims_short || [])
          .filter(x => x.kind === 'CLAIM')
          .map(x => `- [${r.round_key.replace(/^D/, 'CR').replace(/^C(?=\d)/, 'DR')}] without ${x.missing.map(t => `[${t}]`).join(' and ')}: ${x.where.slice(0, 160)}`),
      );
  const defender = of('defender');
  const challenger = of('challenger');
  if (defender.length + challenger.length === 0) return '';
  return [
    'CLAIMS LEFT WITHOUT A LAYER (computed; each went back once to the side that wrote it):',
    `THE DEFENDER:\n${defender.join('\n') || '(none)'}`,
    `THE CHALLENGER:\n${challenger.join('\n') || '(none)'}`,
  ].join('\n\n');
}
