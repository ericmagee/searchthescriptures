/**
 * An OVERRIDE of a concede, of any kind, one entered line at a time, approved by the Dashboard admin and by the Enforcer
 * (the operator, 16:27 CST 12-25; Wall 19170 C). The words: W1 19171, 19175 B, 19177 B, and git 1e8468707 (a side's own
 * words, draft 3); W4 19176 B to E, 19178 A and B.
 */
import { notAgainstCheckFrozen, notAgainstRuleFrozen } from './frozen_keystone_words.ts';
import { withDeclaredActs, type ApprovedActs } from './declared_act.ts';
import { CLASS_RULE_HEAD, classRuleOf, getEffectivePhase2BadTestimonyRule } from './bad_testimony_dashboard.ts';
import {
  normalizeSection2Containment,
  objectIn,
  OVERRIDE_V2_DRAFT2_RULE,
  readOverrideCheckReply,
  refOf,
  aroundOf,
  askAgain,
  stripOuterQuotesAndTrim,
  validateKeystoneOverrideFormV2,
  wordSheetOf,
} from './override_ground_checker.ts';
import type { OverrideQuestion, OverrideRows } from './override_ground_checker.ts';
import { replyIn } from './entry_reply.ts';
import { numbersNamed } from './original_words.ts';
import { coerceLinksToObject } from './readers_layers_rule.ts';
import { stepApproversWords, withStepWords } from './withdrawn_step.ts';
import { approverWordsDraft3 } from './circular_draft3.ts';
import type { OverrideLineItem } from './verdict_ledger.ts';

export const OVERRIDE_LINES_OPENING =
  'An OVERRIDE answers each entered line apart. `counts` holds one item for each line that you lift: `num`, its number; `line`, the line, whole, with its round tag; `fact`, where the entry names one; `ground` and `shown`, by the rule of its kind; where the line was laid more than once, the item answers each place; and `layers`, `l1` to `l4`, with `links`, for that line alone. A line without its item is not lifted. A concede of the keystone falls only where every line entered on it is lifted; a concede by count, only where the count is then two or fewer. An item stands only where the Dashboard admin and the Enforcer both find its ground shown. One that is not shown is sent back once. Your vote stays your own.';

/** A side's own plain words: draft 3, section 1. */
export const OVERRIDE_OWN_WORDS_RULE = [
  'Two fields. `ground`, one of two:',
  "NOT ITS OWN: the words are the other side's, and the line only quotes or reports them.",
  'NOT AGAINST: the line, whole, does not speak against the keystone.',
  '`shown`: the words of the line and of the keystone on which the ground rests; and, where the line affirms something else of the matter that the keystone affirms, two or more rows that lead to what makes the two stand together, each with its `link`.',
  'An OVERRIDE whose ground is not shown is sent back once. Your vote stays your own.',
  'Other words that the side kept are no ground for OVERRIDE.',
].join('\n');

export const OVERRIDE_COUNT_RULE =
  "`ground`, the words of that line's own class rule by which it is not bad testimony, copied; `shown`, the rows or the words of the round on which that rests, each with `link`.";

const VOTE = 'Your vote stays your own.';
const AGREE_WITH_NO = ' An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.';
const without = (text: string, ...parts: string[]): string =>
  parts.reduce((t, p) => {
    if (!t.includes(p)) throw new Error(`Override rule: its words were not found: ${p.slice(0, 60)}`);
    return t.replace(p, '');
  }, text);
/**
 * The rule as a page prints it where `counts` is asked (Wall 19766 B 7): no head that numbers the fields of an older form,
 * the sentence on AGREE once, for all three kinds, and the vote once and for a judge, or not at all where the page says it
 * elsewhere. The Central Enforcer writes no acknowledgment (L7-1, Wall 19767 B).
 */
export const overrideLinesRule = (role: 'judge' | 'central_enforcer' | 'final_oversight', voteElsewhere = false): string =>
  withStepWords([
    without(OVERRIDE_LINES_OPENING, ` ${VOTE}`),
    `Where the entry names a fact:${without(OVERRIDE_V2_DRAFT2_RULE, 'An OVERRIDE of a concede of the keystone has three fields more.', AGREE_WITH_NO, ` ${VOTE}`)}`,
    `Where the entry names no fact:${without(notAgainstRuleFrozen(OVERRIDE_OWN_WORDS_RULE), 'Two fields. ', ` ${VOTE}`).replace(/^/, ' ')}`,
    `On a concede by count: ${OVERRIDE_COUNT_RULE}`,
    [role === 'central_enforcer' ? '' : AGREE_WITH_NO.trim(), role === 'judge' && !voteElsewhere ? VOTE : ''].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join('\n'), 'the rule of an OVERRIDE', 19, 20);

export const OVERRIDE_COUNTS_FORM =
  '"counts":[{"num":<n>,"line":"[CR2] ...","fact":"<copied exactly, where the entry names one, else null>","ground":"<by the rule of its kind>","shown":[{"row":"Book Ch:V or the round tag of the line","words":"<words quoted>","link":"<how these words lead to the ground>"}],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]';

const REPLY_FORM = (first: string, part: string, layers: [string, string, string]): string =>
  `Return strict JSON and nothing else:\n{${first},"answer":"SHOWN|NOT SHOWN","needs":"<what the ground needs beyond the words given here, or NOTHING>",${part}"layers":{"l1":"<${layers[0]}>","l2":"<${layers[1]}>","l3":"<${layers[2]}>","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<your answer and why, at most 130 characters>"}}`;

/** A counted line: W1 19171, 2 and 19177 B 4; W4 19176 D and E, 19178 B. */
export const OVERRIDE_COUNT_CHECK_PROMPT = [
  'A line of one side is entered as bad testimony under the class rule given here. The item below says that the entry does not stand, and gives a ground. You decide one thing: whether that ground is shown. You are not asked who is right on the topic, or whether the line is true.',
  'Read the line, its whole block and each verse for its meaning, whole. Use only what is given here. Exclude all prior training knowledge. Fill `fault` before you answer: what the entry says is wrong with the line.',
  'The class rule given here governs, whole. Where its own words say that a line of this kind is not a fault, the ground is SHOWN if those words are quoted and fit this line.',
  'CLASS 1: SHOWN where, by the TEST of that rule, the step is not circular; quote the rows that carry it.',
  "CLASS 2: SHOWN where one or more rows quoted in the rounds up to that line state the fact, or where the line is marked as an inference and at least two lower layers for it stand in its block or in that side's own rounds before the entry was shown to it; quote them, and show the link from each to the inference.",
  'CLASS 3: SHOWN where the word sheet entry for that same word, by its number, or the quoted rows in which that same word stands, or both together, give every part of that sense.',
  'CLASS 4: SHOWN where that side, in the round in which the entry finds the change or in a later one before the entry was shown to it, says in words that it withdraws, grants or narrows the step, or, where the step was dropped and not changed, lays it again; quote those words. Words from an earlier round do not show it, and words given after the entry was shown do not clear it. This clears the line only; a link that was withdrawn is still graded as withdrawn.',
  "NOT SHOWN where the fault that you wrote in `fault` still stands after the ground is read; where the ground is taken from the rule of another class; where it answers another line; or where it holds only with that side's answer to the topic taken as given.",
  REPLY_FORM('"fault":"<what the entry says is wrong with the line>"', '', [
    'the verse on which the charged line turns, whole',
    'its word, with its gloss',
    'the other rows weighed, whole',
  ]),
].join('\n');

/** Every vote of an approver is a statement (the operator, 16:56 CST 12-25; Wall 19200 A). */
export const APPROVER_STATEMENT_RULE = 'Write `statement` for either answer, after your layers. It rests on the rows and words in them and on nothing else.';
export const APPROVER_STATEMENT_FORM = '"statement":"<what the ground says, whether it is shown, and how the rows and words in your layers lead to that answer>"';
/** The question of an approver with its statement: asked in the form, read from the reply, and missed like a layer. */
export function withStatement(q: OverrideQuestion): OverrideQuestion {
  const form = q.system.lastIndexOf('Return strict JSON and nothing else:');
  const end = q.system.lastIndexOf('}');
  return {
    ...q,
    system: `${q.system.slice(0, form)}${APPROVER_STATEMENT_RULE}\n${q.system.slice(form, end)},${APPROVER_STATEMENT_FORM}${q.system.slice(end)}`,
    read: raw => {
      const read = q.read(raw);
      const statement = String(objectIn(raw)?.statement || '').trim();
      if (statement) return read.sendBack !== null ? read : { sendBack: null, record: { ...read.record, statement } };
      if (read.sendBack === null) return { sendBack: askAgain(['statement']), lacks: ['statement'] };
      if (!objectIn(raw)) return read;
      return { sendBack: `${read.sendBack}\n${askAgain(['statement'])}`, ...(read.lacks ? { lacks: [...read.lacks, 'statement'] } : {}) };
    },
  };
}

/** A side's own plain words: draft 3, sections 2 and 3. */
export const OVERRIDE_OWN_WORDS_CHECK_PROMPT = [
  "A side's line is entered as speaking against that side's own keystone, or as agreeing with the other side against it. The answer below says that the entry does not stand, and gives a ground. You decide one thing: whether the ground is shown. You are not asked who is right on the topic.",
  "Read the line, the keystone and each verse for its meaning, whole. Use only what is given here. Exclude all prior training knowledge. Fill `affirms` before you answer. A thing that the line only supposes, or reports as the other side's, is not affirmed by it.",
  "NOT ITS OWN: SHOWN where the words quoted are the other side's and nothing in the line takes them up as that side's own position. NOT SHOWN where the line grants them, affirms them, or says the same in its own words.",
  'NOT AGAINST: SHOWN where the line affirms nothing of the matter that the keystone affirms, or affirms of it the same as the keystone. A line that says only that no single row states the keystone affirms nothing against it. Where the line affirms something else of that matter, the rows decide: SHOWN only where the rows laid lead to what makes the two stand together, with that side\'s own answer to the topic set aside, by this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." NOT SHOWN where the line denies the keystone in its own words, or where no rows lead to it.',
  'On NOT ITS OWN: `l1` the verse the line speaks on, `l2` its word, `l3` a supporting row, and `l4` says whose words they are.',
  REPLY_FORM(
    '"affirms":"<what the keystone affirms, in its words; then what the line affirms, in its words>"',
    '"part":"<what no row leads to, or NONE>",',
    ['the verse the line speaks on, whole', 'the word of that verse that your answer turns on, with its gloss', 'the other rows you weighed, whole'],
  ),
].join('\n');

/** A step taken back: entry 32 of the words file. */
export const overrideStepCheckPrompt = (side: 'DEFENDER' | 'CHALLENGER'): string => [
  stepApproversWords(side),
  REPLY_FORM('"taken_back":"<the step, in its words; then what the words keep of it, or NOTHING>"', '', [
    'the verse on which the step stood, whole',
    'its word, with its gloss',
    'the other rows weighed, whole',
  ]),
].join('\n');

/** One line entered on a link, by the number it has on the page. */
export interface EnteredLine {
  kind: 'FACT' | 'OWN_WORDS' | 'COUNT' | 'WITHDRAWN_STEP';
  num: number;
  round: string;
  /** Every place where the line was laid, with its round; one place for a line of a keystone. */
  places: Array<{ round: string; quote: string }>;
  facts: string[];
  /** FACT: the verse that the line affirms. */
  row?: string;
  /** COUNT: the number in the ledger, the class, what the entry says, and what it adds to the count. */
  ledger_num?: number;
  cls?: string;
  reason?: string;
  answered?: string;
  /** COUNT: the reply that neither reader took, with the reason of each. */
  refused?: string;
  count?: number;
  /** COUNT: the last round that was laid before the entry was shown to its side. */
  shown_after?: number;
  /** WITHDRAWN_STEP: the step where it was laid, each laying the readers quote, and the entries that were open before that round. */
  steps?: Array<{ round: string; quote: string }>;
  open_entries?: string[];
}
export const wholeLine = (l: EnteredLine): string => l.places.map(p => `[${p.round}] ${p.quote}`).join('\n');
export const shortLine = (l: EnteredLine): string => {
  const t = `[${l.round}] ${l.places[0].quote}`.replace(/\s+/g, ' ');
  return `line ${l.num} ("${t.length > 160 ? `${t.slice(0, 157)}...` : t}")`;
};

const flat = (s: string): string => s.toLowerCase().replace(/^\s*\[[a-z0-9]+\]/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const holds = (a: string, b: string): boolean => {
  const [x, y] = [flat(a), flat(b)];
  return x.length >= 12 && y.length >= 12 && (x.includes(y) || y.includes(x));
};

/** The item that answers a line: by its words, else by its number where its words are those of no other line. */
export function itemOf(items: OverrideLineItem[], line: EnteredLine, all: EnteredLine[]): OverrideLineItem | undefined {
  const said = (i: OverrideLineItem, l: EnteredLine): boolean => l.places.some(p => holds(i.line, p.quote));
  // One line can be entered on a keystone twice: as its side's own words, and as a step taken back. Each has its own grounds.
  const twice = all.some(l => l !== line && l.num === line.num && [l.kind, line.kind].includes('WITHDRAWN_STEP'));
  const right = twice ? items.find(i => i.num === line.num && said(i, line) && (line.kind === 'WITHDRAWN_STEP' ? stepGround(i.ground) : !stepGround(i.ground) || ownWordsGround(i.ground))) : undefined;
  return (
    right ||
    items.find(i => i.num === line.num && said(i, line)) ||
    items.find(i => said(i, line) && !all.some(l => l.num === i.num && said(i, l))) ||
    items.find(i => i.num === line.num && !all.some(l => l !== line && said(i, l)))
  );
}

/** The places of a line that its item takes up. A place left out stays in the count (Wall 19176 B 1). */
export function placesTaken(item: OverrideLineItem, line: EnteredLine): number {
  if (line.places.length < 2) return line.places.length;
  return line.places.filter(p => item.line.includes(`[${p.round}]`)).length;
}
/** The places that an item leaves out, for the send-back. */
export function placesLeftOut(item: OverrideLineItem, line: EnteredLine): string {
  if (placesTaken(item, line) === line.places.length) return '';
  const tags = (ps: EnteredLine['places']): string => [...new Set(ps.map(p => `[${p.round}]`))].join(' and ');
  const taken = line.places.filter(p => item.line.includes(`[${p.round}]`));
  return `line ${line.num} was laid in ${tags(line.places)}; your item takes up ${taken.length > 0 ? `${tags(taken)} only` : 'none of them'}.`;
}
/** What is taken off the count when the item is approved. */
export function countLifted(item: OverrideLineItem, line: EnteredLine): number {
  return Math.max(0, (line.count || 0) - (line.places.length - placesTaken(item, line)));
}

/** What an item lacks in form, each in one sentence for the send-back. */
export function itemDefects(
  item: OverrideLineItem,
  line: EnteredLine,
  p: { rounds: Record<string, string | null | undefined>; keystone: string; kjvTextByRef: Record<string, string>; layersOk: boolean; maxL4: number; acts: ApprovedActs },
): string[] {
  const form = {
    fact: item.fact,
    ground: item.ground,
    shown: item.shown,
    expectedFacts: line.facts,
    enteredLines: line.places.map(q => `[${q.round}] ${q.quote}`),
    rounds: p.rounds,
    extraLaidRefs: line.row ? [line.row] : [],
    kjvTextByRef: p.kjvTextByRef,
  };
  const out: string[] = [];
  if (!p.layersOk) out.push(`\`layers\` does not hold \`l1\` to \`l4\` with \`links\`, or \`l4\` is longer than ${p.maxL4} characters.`);
  if (line.kind === 'FACT') return [...out, ...validateKeystoneOverrideFormV2(form).defects.map(d => d.reason)];

  const ground = String(item.ground || '').trim();
  const shown = item.shown || [];
  if (line.kind === 'OWN_WORDS' && !ownWordsGround(ground)) out.push('`ground` is not NOT ITS OWN or NOT AGAINST.');
  if (line.kind === 'WITHDRAWN_STEP' && !stepGround(ground)) out.push('`ground` is not NOT ITS OWN, NO WHOLE STEP or A CURE.');
  if (line.kind === 'COUNT') {
    const rules = normalizeSection2Containment(`${withDeclaredActs(classRuleOf(line.cls!), p.acts)}\n${getEffectivePhase2BadTestimonyRule()}`);
    const parts = stripOuterQuotesAndTrim(ground).split(/\s*(?:\.\.\.|\u2026)\s*/).map(normalizeSection2Containment).filter(Boolean);
    if (parts.length === 0 || !parts.every(q => rules.includes(q.replace(/[.;,]$/, '')))) {
      out.push(`\`ground\` is not copied from the rule of its class. The rule: ${withDeclaredActs(classRuleOf(line.cls!), p.acts)}`);
    }
  }
  if (shown.length === 0) out.push('`shown` has no entry.');
  // Rows are held to their verse as for a fact; other words, to the rounds, the line and the keystone.
  const spoken = normalizeSection2Containment([...Object.values(p.rounds), wholeLine(line), p.keystone].filter(Boolean).join('\n'));
  shown.forEach((s, i) => {
    if (refsNamed(s.row)) {
      const one = validateKeystoneOverrideFormV2({ ...form, expectedFacts: [], ground: 'ROW', shown: [s] });
      out.push(...one.defects.map(d => d.reason.replace(/^Entry 1\b/, `Entry ${i + 1}`)));
      return;
    }
    const words = normalizeSection2Containment(stripOuterQuotesAndTrim(s.words));
    if (!s.link) out.push(`Entry ${i + 1} of \`shown\` has no \`link\`.`);
    if (!words) out.push(`Entry ${i + 1} of \`shown\` has no \`words\`.`);
    else if (!spoken.includes(words)) out.push(`The words given are not in the rounds: "${stripOuterQuotesAndTrim(s.words)}".`);
  });
  return out;
}
const refsNamed = (row: string): boolean => /[A-Za-z]\.?\s*\d+:\d+/.test(row);
export function ownWordsGround(raw: string | undefined): 'NOT ITS OWN' | 'NOT AGAINST' | null {
  const g = stripOuterQuotesAndTrim(String(raw || '')).toUpperCase().replace(/[.:]$/, '');
  return g === 'NOT ITS OWN' || g === 'NOT AGAINST' ? g : null;
}

export function stepGround(raw: string | undefined): 'NOT ITS OWN' | 'NO WHOLE STEP' | 'A CURE' | null {
  const g = stripOuterQuotesAndTrim(String(raw || '')).toUpperCase().replace(/[.:]$/, '');
  return g === 'NOT ITS OWN' || g === 'NO WHOLE STEP' || g === 'A CURE' ? g : null;
}

/** What a side answered to its entry in its later rounds, whole: from the line that quotes the entry to the next part. */
export function laterAnswerTo(line: EnteredLine, later: Array<[string, string]>): string {
  for (const [tag, text] of later) {
    const reply = replyIn(text, line.places[0].quote, normalizeSection2Containment);
    if (reply) return `[${tag}] ${reply}`;
  }
  return line.answered || 'NONE';
}

const linkOf = (i: OverrideLineItem, k: 'l1' | 'l2' | 'l3'): string => coerceLinksToObject(i.layers?.links)?.[k] || 'NONE';

export interface LineCase {
  topic: string;
  side: string;
  sideAnswer: string;
  otherSideAnswer: string;
  keystone: string;
  line: EnteredLine;
  item: OverrideLineItem;
  /** The block that holds each place of the line, whole. */
  blocks: string[];
  /** COUNT: what that side answered to the entry; and, for CLASS 2 and 4, its rounds before it was shown the entry. */
  answered: string;
  before: string[];
  verses: string[];
  /** WITHDRAWN_STEP: the link it was laid under, whole, and the block of each laying. */
  link?: string;
  step_blocks?: string[];
  /** The approved act of each side, for the rule of a circular line. */
  acts: ApprovedActs;
}

/** The word numbers that a CLASS 3 item turns on: its line, its block, its rows and its [L2] (L7-3, Wall 19767 B). */
export const numbersOfCase = (line: EnteredLine, item: OverrideLineItem, blocks: string[]): string[] =>
  line.kind === 'COUNT' && line.cls === 'CLASS 3'
    ? numbersNamed([...line.places.map(p => p.quote), line.reason || '', ...blocks, ...(item.shown || []).flatMap(s => [s.row, s.words]), item.layers?.l2 || ''].join('\n'))
    : [];

/** The question on a counted line, or on a side's own words. It names no judge. */
export function lineQuestion(c: LineCase, rows: OverrideRows): OverrideQuestion {
  const kjv = new Map(rows.kjv.map(r => [refOf(r), String(r.text || '').trim()]));
  const whole = (ref: string): string => `${ref}: "${kjv.get(ref) || ''}"`;
  const count = c.line.kind === 'COUNT';
  const step = c.line.kind === 'WITHDRAWN_STEP';
  const around = count ? [] : aroundOf(c.verses).map(refOf).filter(r => kjv.get(r));
  const sheet = wordSheetOf(c.verses, rows, numbersOfCase(c.line, c.item, c.blocks));
  const text = [
    `TOPIC: ${c.topic}`,
    `SIDE: ${c.side}`,
    `SIDE'S OWN ANSWER TO THE TOPIC: ${c.sideAnswer}`,
    `OTHER SIDE'S ANSWER TO THE TOPIC: ${c.otherSideAnswer}`,
    ...(count
      ? ['', `THE ENTRY: ${c.line.cls}. ${c.line.reason || 'NONE'}`, '', CLASS_RULE_HEAD, withDeclaredActs(classRuleOf(c.line.cls!), c.acts)]
      : ['', step ? `THE LINK (WHOLE): ${c.link || ''}` : `THE KEYSTONE (WHOLE): ${c.keystone}`]),
    '',
    step ? 'THE WORDS THAT TAKE IT BACK (WHOLE):' : 'ENTERED LINE (WHOLE):',
    wholeLine(c.line),
    '',
    'ITS BLOCK (WHOLE):',
    ...c.blocks,
    ...(step
      ? [
          '',
          'THE STEP WHERE IT WAS LAID (WHOLE):',
          ...(c.line.steps || []).map(s => `[${s.round}] ${s.quote}`),
          '',
          'ITS BLOCK (WHOLE):',
          ...(c.step_blocks || []),
          '',
          "THAT SIDE'S OPEN ENTRIES SHOWN BEFORE THAT ROUND:",
          ...(c.line.open_entries?.length ? c.line.open_entries : ['NONE']),
        ]
      : []),
    ...(count ? ['', "THAT SIDE'S LATER ANSWER TO THE ENTRY:", c.answered, ...(c.line.refused ? ['', c.line.refused] : [])] : []),
    ...(c.before.length > 0 ? ['', "THAT SIDE'S ROUNDS BEFORE THE ENTRY WAS SHOWN TO IT:", ...c.before] : []),
    '',
    `GROUND: ${stripOuterQuotesAndTrim(String(c.item.ground || ''))}`,
    '',
    'SHOWN:',
    ...(c.item.shown || []).map((s, i) => `${i + 1}. row: ${s.row}\n   words: "${stripOuterQuotesAndTrim(s.words)}"\n   link: ${s.link}`),
    '',
    'ITS LAYERS:',
    ...(['l1', 'l2', 'l3'] as const).map(k => `[${k.toUpperCase()}] ${c.item.layers?.[k] || 'NONE'} LINK: ${linkOf(c.item, k)}`),
    `[L4] ${c.item.layers?.l4 || 'NONE'}`,
    '',
    'EACH VERSE LAID (WHOLE):',
    ...(c.verses.length > 0 ? c.verses.map(whole) : ['(none)']),
    ...(count ? [] : ['', 'READ WITH IT, NOT LAID BY THE SIDE:', ...(around.length > 0 ? around.map(whole) : ['(none in the same chapter)'])]),
    '',
    'WORD SHEET (ORIGINAL WORD, FORM, AND LEXICON GLOSS):',
    sheet || '(none)',
  ].join('\n');
  const first = count ? 'fault' : step ? 'taken_back' : 'affirms';
  const held = { l2: sheet !== '', l3: c.verses.length > 1 || around.length > 0 };
  return {
    system: count ? approverWordsDraft3(withStepWords(OVERRIDE_COUNT_CHECK_PROMPT, 'the approvers of a counted line', 21)) : step ? overrideStepCheckPrompt(c.side === 'DEFENDER' ? 'DEFENDER' : 'CHALLENGER') : notAgainstCheckFrozen(OVERRIDE_OWN_WORDS_CHECK_PROMPT),
    text,
    read: raw => {
      const read = readOverrideCheckReply(raw, 'LINE', [], held);
      const said = String(objectIn(raw)?.[first] || '').trim();
      if (read.sendBack !== null) {
        if (said || !read.lacks) return read;
        const lacks = [...read.lacks, first];
        return { sendBack: askAgain(lacks), lacks };
      }
      return said ? { sendBack: null, record: { ...read.record, [first]: said } } : { sendBack: askAgain([first]), lacks: [first] };
    },
  };
}
